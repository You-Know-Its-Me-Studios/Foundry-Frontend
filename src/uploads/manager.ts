import {
  fileReady,
  inspectionPending,
  inspectionBlocked,
  inspectionFailed,
  inspectionNeedsReview,
  inspectionThreat,
  fileInspectionMessage,
  type InspectedFile
} from "../domain/file-inspection";
import type { Application } from "../domain/application";
import type { UploadDestination } from "../domain/uploads";
import { subscribeSessionControl } from "../services/application";

export type UploadStatus =
  | "Queued"
  | "Uploading"
  | "Processing"
  | "Uploaded"
  | "Failed"
  | "Cancelled"
  | "Inspection Failed"
  | "Review Required"
  | "Threat Detected";
export const uploadStatusLabel = (status: UploadStatus) =>
  status === "Cancelled" ? "Canceled" : status;
export type UploadResult = InspectedFile & {
  id: string;
  name?: string;
  size?: number;
  processingAvailable?: boolean;
};
export type UploadEntry = {
  id: string;
  application: Application;
  profileId: string;
  name: string;
  size: number;
  loaded: number;
  total: number;
  status: UploadStatus;
  destination: UploadDestination;
  result?: unknown;
  error?: string;
  sequence: number;
  consumed?: boolean;
};
export type Transfer = {
  signal: AbortSignal;
  clientId: string;
  progress: (loaded: number, total: number) => void;
  processing: () => void;
};
type Job = {
  entry: UploadEntry;
  file: File;
  controller: AbortController;
  perform: (transfer: Transfer) => Promise<unknown>;
  inspect?: (value: unknown, signal: AbortSignal, retry?: boolean) => Promise<UploadResult>;
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
  delivered: boolean;
  inspecting?: boolean;
  recheck?: boolean;
  inspectionRetry?: boolean;
  hidden?: boolean;
  generation: number;
  timer?: ReturnType<typeof setTimeout>;
};
type Recipient = {
  application: Application;
  profileId: string;
  key: string;
  receive: (value: unknown, file: File, id: string, entry: UploadEntry) => void;
};
export type UploadPicker = {
  owner: string;
  application: Application;
  profileId: string;
  destination: string;
  accept?: string;
  hint?: string;
  initialFiles?: File[];
  choose: (files: File[]) => void | Promise<unknown>;
};
const cancelled = () => new DOMException("Upload canceled.", "AbortError");
class UploadManager {
  private jobs = new Map<string, Job>();
  private listeners = new Set<() => void>();
  private recipients = new Set<Recipient>();
  private snapshot: UploadEntry[] = [];
  private sequence = 0;
  private latestDestination = new Map<string, number>();
  private active = 0;
  private dialog = false;
  private picker?: UploadPicker;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  getSnapshot = () => this.snapshot;
  isOpen = () => this.dialog;
  open = () => {
    this.picker = undefined;
    this.dialog = true;
    this.publish();
  };
  openPicker = (picker: UploadPicker) => {
    this.picker = picker;
    this.dialog = true;
    this.publish();
  };
  takeInitialFiles = (picker: UploadPicker) => {
    if (this.picker !== picker) return [];
    const files = picker.initialFiles || [];
    picker.initialFiles = undefined;
    return files;
  };
  getPicker = (application: Application, profileId: string) =>
    this.picker?.application === application && this.picker.profileId === profileId
      ? this.picker
      : undefined;
  clearPicker = (owner: string) => {
    if (this.picker?.owner === owner) {
      this.picker = undefined;
      this.publish();
    }
  };
  close = () => {
    this.picker = undefined;
    this.dialog = false;
    this.publish();
  };
  private publish() {
    this.snapshot = [...this.jobs.values()]
      .filter(job => !job.hidden)
      .map(job => ({ ...job.entry }));
    this.listeners.forEach(listener => listener());
  }
  enqueue<T>(
    file: File,
    application: Application,
    profileId: string,
    destination: UploadDestination,
    perform: (transfer: Transfer) => Promise<T>,
    inspect?: (value: T, signal: AbortSignal, retry?: boolean) => Promise<UploadResult>
  ) {
    const id = crypto.randomUUID();
    const promise = new Promise<T>((resolve, reject) => {
      const entry: UploadEntry = {
        id,
        application,
        profileId,
        name: file.name,
        size: file.size,
        loaded: 0,
        total: file.size,
        status: "Queued",
        destination,
        sequence: ++this.sequence
      };
      if (destination.replace)
        this.latestDestination.set(
          `${application}:${profileId}:${destination.key}`,
          entry.sequence
        );
      this.jobs.set(id, {
        entry,
        file,
        controller: new AbortController(),
        perform,
        inspect: inspect ? (value, signal, retry) => inspect(value as T, signal, retry) : undefined,
        resolve: value => resolve(value as T),
        reject,
        delivered: false,
        generation: 0
      });
    });
    if (!destination.silent) this.dialog = true;
    this.publish();
    this.pump();
    return promise;
  }
  private pump() {
    while (this.active + [...this.jobs.values()].filter(job => job.inspecting).length < 2) {
      const job = [...this.jobs.values()].find(value => value.entry.status === "Queued");
      if (!job) break;
      this.active++;
      void this.run(job).finally(() => {
        this.active--;
        this.pump();
      });
    }
  }
  private deliver(job: Job) {
    if (job.delivered || job.entry.result === undefined || job.entry.status !== "Uploaded") return;
    if (
      job.entry.destination.replace &&
      this.latestDestination.get(
        `${job.entry.application}:${job.entry.profileId}:${job.entry.destination.key}`
      ) !== job.entry.sequence
    ) {
      job.delivered = true;
      return;
    }
    const target = [...this.recipients].find(
      recipient =>
        recipient.application === job.entry.application &&
        recipient.profileId === job.entry.profileId &&
        recipient.key === job.entry.destination.key
    );
    if (target) {
      try {
        target.receive(job.entry.result, job.file, job.entry.id, job.entry);
        job.delivered = true;
        job.entry.consumed = true;
        if (job.hidden) this.jobs.delete(job.entry.id);
        this.publish();
      } catch (error) {
        job.entry.error =
          error instanceof Error
            ? error.message
            : "The file uploaded, but could not be added to its destination. Reopen the destination to try again.";
        this.publish();
      }
    }
  }
  receive(recipient: Recipient) {
    this.recipients.add(recipient);
    for (const job of this.jobs.values()) this.deliver(job);
    return () => {
      this.recipients.delete(recipient);
    };
  }
  private async run(job: Job) {
    const generation = ++job.generation;
    if (job.recheck) {
      const retry = job.inspectionRetry;
      job.recheck = false;
      job.inspectionRetry = false;
      job.controller = new AbortController();
      job.entry.status = "Processing";
      job.inspecting = true;
      this.publish();
      await this.watch(job, generation, 0, retry);
      return;
    }
    job.entry.status = "Uploading";
    job.entry.error = undefined;
    job.controller = new AbortController();
    this.publish();
    try {
      const value = await job.perform({
        signal: job.controller.signal,
        clientId: job.entry.id,
        progress: (loaded, total) => {
          if (job.generation !== generation || job.controller.signal.aborted) return;
          job.entry.loaded = Math.max(0, Math.min(loaded, total));
          job.entry.total = total;
          this.publish();
        },
        processing: () => {
          if (!job.controller.signal.aborted) {
            job.entry.status = "Processing";
            this.publish();
          }
        }
      });
      if (job.generation !== generation || job.controller.signal.aborted) return;
      const record = value as UploadResult;
      if (
        ![
          "stored",
          "clean",
          "quarantined",
          "scanning",
          "preparing",
          "inspecting",
          "inspection_passed",
          "inspection_failed",
          "threat_detected",
          "review_required",
          "rejected"
        ].includes(record?.state || "")
      )
        throw new Error("The server has not finalized this upload. Retry to recover its result.");
      job.entry.result = value;
      job.resolve(value);
      if (inspectionBlocked(record)) {
        this.block(job, record);
        this.publish();
      } else if (inspectionPending(record)) {
        job.entry.status = "Processing";
        job.inspecting = true;
        this.publish();
        void this.watch(job, generation, 0);
      } else if (fileReady(record)) {
        job.entry.status = "Uploaded";
        job.entry.loaded = job.entry.total;
        this.publish();
        this.deliver(job);
      } else {
        job.entry.status = "Failed";
        job.entry.error =
          "The file status could not be confirmed. Your upload is saved; check its status again.";
        this.publish();
      }
      window.dispatchEvent(
        new CustomEvent("foundry-files-changed", {
          detail: { application: job.entry.application, profileId: job.entry.profileId }
        })
      );
    } catch (error) {
      if (job.generation !== generation) return;
      const isCancelled = job.controller.signal.aborted;
      job.entry.status = isCancelled ? "Cancelled" : "Failed";
      job.entry.error = isCancelled
        ? undefined
        : error instanceof Error
          ? error.message
          : "The upload failed. Retry this file.";
      job.reject(isCancelled ? cancelled() : error);
      this.publish();
    }
  }
  private block(job: Job, result: UploadResult) {
    job.entry.status = inspectionThreat(result)
      ? "Threat Detected"
      : inspectionNeedsReview(result)
        ? "Review Required"
        : inspectionFailed(result)
          ? "Inspection Failed"
          : "Failed";
    job.entry.error = fileInspectionMessage(result);
  }
  private async watch(job: Job, generation: number, attempt: number, retry = false) {
    if (
      !job.inspect ||
      job.controller.signal.aborted ||
      job.generation !== generation ||
      job.entry.result === undefined
    )
      return;
    try {
      const result = await job.inspect(job.entry.result, job.controller.signal, retry);
      if (job.generation !== generation || job.controller.signal.aborted) return;
      job.entry.result = { ...(job.entry.result as object), ...result };
      if (fileReady(result)) {
        job.entry.status = "Uploaded";
        job.entry.error = undefined;
        this.publish();
        this.deliver(job);
        window.dispatchEvent(
          new CustomEvent("foundry-files-changed", {
            detail: { application: job.entry.application, profileId: job.entry.profileId }
          })
        );
        return;
      }
      if (inspectionBlocked(result)) {
        this.block(job, result);
        this.publish();
        window.dispatchEvent(
          new CustomEvent("foundry-files-changed", {
            detail: { application: job.entry.application, profileId: job.entry.profileId }
          })
        );
        return;
      }
      if (result.processingAvailable === false || attempt >= 160) {
        job.entry.status = "Failed";
        job.entry.error =
          result.processingAvailable === false
            ? "Inspection is unavailable. Your upload is saved; check its status again later."
            : "Inspection has not completed. Your upload is saved; check its status again.";
        this.publish();
        return;
      }
      job.entry.error = result.validationError;
      this.publish();
      job.timer = setTimeout(
        () => void this.watch(job, generation, attempt + 1),
        Math.min(15000, 3000 + attempt * 1000)
      );
    } catch (error) {
      if (!job.controller.signal.aborted && job.generation === generation) {
        job.entry.status = "Failed";
        job.entry.error =
          error instanceof Error
            ? error.message
            : "Inspection status could not be refreshed. Your upload is saved.";
        this.publish();
      }
    } finally {
      if (job.generation === generation && job.entry.status !== "Processing") {
        job.inspecting = false;
        this.pump();
      }
    }
  }
  cancel(id: string, resume = true) {
    const job = this.jobs.get(id);
    if (
      !job ||
      [
        "Uploaded",
        "Failed",
        "Cancelled",
        "Inspection Failed",
        "Review Required",
        "Threat Detected"
      ].includes(job.entry.status)
    )
      return;
    job.controller.abort();
    clearTimeout(job.timer);
    job.entry.status = "Cancelled";
    job.reject(cancelled());
    job.generation++;
    job.inspecting = false;
    this.publish();
    if (resume) this.pump();
  }
  cancelMany(ids: string[]) {
    ids.forEach(id => this.cancel(id, false));
    this.pump();
  }
  cancelAll(application: Application, profileId: string) {
    this.cancelMany(
      [...this.jobs.values()]
        .filter(job => job.entry.application === application && job.entry.profileId === profileId)
        .map(job => job.entry.id)
    );
  }
  retry(id: string) {
    const job = this.jobs.get(id);
    if (
      !job ||
      ["Queued", "Uploading", "Review Required", "Threat Detected"].includes(job.entry.status)
    )
      return;
    if (job.entry.result && job.inspect) {
      job.controller.abort();
      job.generation++;
      clearTimeout(job.timer);
      job.inspecting = false;
      job.recheck = true;
      job.inspectionRetry = inspectionFailed(job.entry.result as UploadResult);
      job.entry.status = "Queued";
      this.publish();
      this.pump();
    } else if (["Failed", "Cancelled"].includes(job.entry.status)) {
      job.entry.status = "Queued";
      this.publish();
      this.pump();
    }
  }
  supersede(application: Application, profileId: string, key: string) {
    this.latestDestination.set(`${application}:${profileId}:${key}`, ++this.sequence);
    this.publish();
  }
  clearCompleted(application: Application, profileId: string) {
    for (const [id, job] of this.jobs)
      if (
        job.entry.application === application &&
        job.entry.profileId === profileId &&
        job.entry.status === "Uploaded"
      ) {
        if (job.delivered) this.jobs.delete(id);
        else job.hidden = true;
      }
    this.publish();
  }
  acknowledge(id: string) {
    const job = this.jobs.get(id);
    if (job) {
      job.delivered = true;
      job.entry.consumed = true;
      this.publish();
    }
  }
  originalFile(id: string) {
    return this.jobs.get(id)?.file;
  }
  forDestination(application: Application, profileId: string | null, destination: string) {
    return [...this.jobs.values()]
      .filter(
        job =>
          job.entry.application === application &&
          job.entry.profileId === profileId &&
          job.entry.destination.key === destination &&
          (!job.entry.destination.replace ||
            this.latestDestination.get(`${application}:${profileId}:${destination}`) ===
              job.entry.sequence)
      )
      .map(job => ({ ...job.entry }));
  }
  clearSession(application: Application, profileId?: string) {
    for (const [id, job] of this.jobs)
      if (
        job.entry.application === application &&
        (!profileId || job.entry.profileId === profileId)
      ) {
        job.controller.abort();
        clearTimeout(job.timer);
        job.reject(cancelled());
        this.jobs.delete(id);
      }
    for (const key of this.latestDestination.keys())
      if (key.startsWith(`${application}:${profileId ? `${profileId}:` : ""}`))
        this.latestDestination.delete(key);
    if (
      this.picker?.application === application &&
      (!profileId || this.picker.profileId === profileId)
    )
      this.picker = undefined;
    this.publish();
    this.pump();
  }
}
export const uploadManager = new UploadManager();
subscribeSessionControl((applications, profileId) => {
  applications.forEach(application => uploadManager.clearSession(application, profileId));
  return [];
});
