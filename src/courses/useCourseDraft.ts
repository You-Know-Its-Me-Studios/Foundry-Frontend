import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "../app/state";
import { subscribeSessionControl } from "../services/application";
import { courseServices } from "../services/courses";
import type { Course, CourseData, CourseDraft, CourseChecklist } from "../domain/courses";
import { courseFormError, hasCourseToolContent } from "./courseFormErrors";

type Sent = { requestId: string; revision: number; data: CourseData };
type Recovery = {
  schema: 2;
  profileId: string;
  courseId: string;
  baseRevision: number;
  data: CourseData;
  sent?: Sent;
  updatedAt: string;
};
type State = {
  course?: Course;
  draft?: CourseDraft;
  form?: CourseData;
  checklist?: CourseChecklist;
  hasDraft?: boolean;
  saved: string;
  loading: boolean;
  saving: boolean;
  error?: Error;
  conflict?: boolean;
  remoteDraft?: CourseDraft;
  recoveryNotice?: string;
  recoveryError?: string;
  lastSavedAt?: string;
};
const prefix = "foundry:course-authoring:v2:";
let recoveryEpoch = 0;
const revoked = new Map<string, number>();
subscribeSessionControl((applications, profileId) => {
  if (!applications.includes("foundry")) return [];
  if (profileId) revoked.set(profileId, (revoked.get(profileId) || 0) + 1);
  else recoveryEpoch++;
  if (typeof localStorage !== "undefined") {
    try {
      for (const key of Object.keys(localStorage))
        if (key.startsWith(profileId ? `${prefix}${profileId}:` : prefix))
          localStorage.removeItem(key);
    } catch {
      /* Account isolation also invalidates every mounted writer below. */
    }
  }
  return [];
});
const errorCode = (error: unknown) =>
  error && typeof error === "object" && "code" in error ? String(error.code) : "";
// Empty optional tool rows are editing affordances, not authored draft data.
const encode = (data: CourseData) =>
  JSON.stringify({ ...data, tools: data.tools.filter(hasCourseToolContent) });
function confirmedForm(saved: CourseData, visible: CourseData): CourseData {
  let index = 0;
  return {
    ...saved,
    tools: visible.tools
      .map(tool => (hasCourseToolContent(tool) ? saved.tools[index++] : tool))
      .filter((tool): tool is CourseData["tools"][number] => !!tool)
  };
}
function recoveredData(value: unknown): value is CourseData {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    item.schemaVersion === 2 &&
    [
      "title",
      "summary",
      "description",
      "updateMessage",
      "prerequisites",
      "validationInstruction",
      "attribution",
      "finishedResult"
    ].every(key => typeof item[key] === "string") &&
    [
      "categories",
      "disciplines",
      "materialIds",
      "downloadIds",
      "outlineOrder",
      "outcomes",
      "tools",
      "aiUses",
      "sections",
      "lessons",
      "exercises",
      "assessments"
    ].every(key => Array.isArray(item[key])) &&
    !!item.pricing &&
    typeof item.pricing === "object" &&
    !!item.downloadNames &&
    typeof item.downloadNames === "object" &&
    (item.lessons as unknown[]).every(
      lesson =>
        !!lesson &&
        typeof lesson === "object" &&
        typeof (lesson as { id?: unknown }).id === "string" &&
        typeof (lesson as { title?: unknown }).title === "string" &&
        !!(lesson as { body?: { type?: string } }).body &&
        (lesson as { body: { type?: string } }).body.type === "doc"
    )
  );
}

export function useCourseDraft(id: string) {
  const { data } = useApp(),
    profileId = data.session.profileId || "";
  const session = useRef({ global: recoveryEpoch, profile: revoked.get(profileId) || 0 });
  const key = `${prefix}${profileId}:${id}`;
  const [state, setState] = useState<State>({ saved: "", loading: true, saving: false });
  const current = useRef(state),
    generation = useRef(0),
    alive = useRef(true),
    flight = useRef<Promise<CourseDraft> | undefined>(undefined),
    uncertain = useRef<Sent | undefined>(undefined);
  const publish = useCallback((patch: Partial<State>) => {
    current.current = { ...current.current, ...patch };
    if (alive.current) setState(current.current);
  }, []);
  const retain = useCallback(() => {
    const value = current.current;
    if (
      !profileId ||
      !value.form ||
      !value.draft ||
      value.course?.ownerId !== profileId ||
      session.current.global !== recoveryEpoch ||
      session.current.profile !== (revoked.get(profileId) || 0)
    )
      return;
    try {
      if (encode(value.form) === value.saved && !uncertain.current) localStorage.removeItem(key);
      else
        localStorage.setItem(
          key,
          JSON.stringify({
            schema: 2,
            profileId,
            courseId: id,
            baseRevision: value.draft.revision,
            data: value.form,
            ...(uncertain.current ? { sent: uncertain.current } : {}),
            updatedAt: new Date().toISOString()
          } satisfies Recovery)
        );
      if (value.recoveryError) publish({ recoveryError: undefined });
    } catch {
      publish({
        recoveryError:
          "Browser recovery is unavailable. Keep this page open until your changes are saved."
      });
    }
  }, [id, key, profileId, publish]);
  const load = useCallback(
    async (discardRecovery = false) => {
      const run = ++generation.current;
      flight.current = undefined;
      publish({
        ...(current.current.course && current.current.course.ownerId !== profileId
          ? { form: undefined, course: undefined, draft: undefined, saved: "" }
          : {}),
        loading: !current.current.form || current.current.course?.ownerId !== profileId,
        saving: false,
        error: undefined
      });
      try {
        const managed = await courseServices.manage(id);
        if (run !== generation.current) return;
        if (managed.course.ownerId !== profileId)
          throw new Error("This course is not available to this account.");
        let form = managed.draft.data,
          record: Recovery | undefined,
          invalidRecovery = false;
        try {
          if (discardRecovery) localStorage.removeItem(key);
          const raw = discardRecovery ? null : localStorage.getItem(key);
          const saved = raw ? (JSON.parse(raw) as Partial<Recovery>) : undefined;
          if (
            saved?.schema === 2 &&
            saved.profileId === profileId &&
            saved.courseId === id &&
            Number.isSafeInteger(saved.baseRevision) &&
            recoveredData(saved.data)
          )
            record = saved as Recovery;
          else if (raw) {
            invalidRecovery = true;
            publish({
              recoveryError:
                "A browser recovery copy could not be opened. The server-saved draft is available; the recovery copy has been kept on this device."
            });
          }
        } catch {
          publish({
            recoveryError:
              "This browser could not read its recovery copy. The saved draft is still available."
          });
        }
        const dirtyRecovery = !!record && encode(record.data) !== encode(form);
        const conflict =
          dirtyRecovery && !record!.sent && record!.baseRevision !== managed.draft.revision;
        uncertain.current = dirtyRecovery ? record?.sent : undefined;
        if (dirtyRecovery) form = record!.data;
        publish({
          ...managed,
          form,
          saved: encode(managed.draft.data),
          loading: false,
          saving: false,
          conflict,
          remoteDraft: conflict ? managed.draft : undefined,
          lastSavedAt: managed.draft.updatedAt,
          recoveryNotice: dirtyRecovery
            ? conflict
              ? "Recovered work differs from a newer saved draft. Review it before saving."
              : "Your unsaved work was recovered on this device."
            : undefined
        });
        if (!invalidRecovery) retain();
      } catch (error) {
        if (run === generation.current) publish({ error: error as Error, loading: false });
        throw error;
      }
    },
    [id, key, profileId, publish, retain]
  );
  useEffect(() => {
    alive.current = true;
    const draftGeneration = generation;
    void load().catch(() => undefined);
    return () => {
      alive.current = false;
      draftGeneration.current++;
      flight.current = undefined;
    };
  }, [load]);
  const update = useCallback(
    (fn: (data: CourseData) => CourseData) => {
      const value = current.current;
      if (!value.form) return;
      publish({
        form: fn(value.form),
        ...(errorCode(value.error) === "VALIDATION" ? { error: undefined } : {})
      });
      retain();
    },
    [publish, retain]
  );
  const save = useCallback(async (): Promise<CourseDraft> => {
    if (flight.current) return flight.current;
    const snapshot = current.current,
      run = generation.current;
    if (!snapshot.draft || !snapshot.form) throw new Error("Open the course draft before saving.");
    if (snapshot.conflict)
      throw new Error("Review the newer saved draft before saving recovered work.");
    const pending = uncertain.current || {
      requestId: crypto.randomUUID(),
      revision: snapshot.draft.revision,
      data: structuredClone(snapshot.form)
    };
    const encoded = encode(pending.data);
    if (!uncertain.current && encoded === snapshot.saved) return snapshot.draft;
    uncertain.current = pending;
    publish({ saving: true, error: undefined });
    retain();
    const work = courseServices
      .save(id, pending.revision, pending.data, pending.requestId)
      .then(saved => {
        if (run === generation.current) {
          uncertain.current = undefined;
          const savedEncoding = encode(saved.data);
          publish({
            draft: saved,
            hasDraft: true,
            saved: savedEncoding,
            form:
              current.current.form && encode(current.current.form) === encoded
                ? confirmedForm(saved.data, current.current.form)
                : current.current.form,
            saving: false,
            lastSavedAt: saved.updatedAt,
            course: current.current.course
              ? {
                  ...current.current.course,
                  title: saved.data.title,
                  summary: saved.data.summary,
                  thumbnailId: saved.data.thumbnailId,
                  draftRevision: saved.revision
                }
              : undefined
          });
          retain();
        }
        return saved;
      })
      .catch(async error => {
        const failure = courseFormError(error, pending.data);
        if (run === generation.current) {
          const code = errorCode(error);
          if (["VALIDATION", "CONFLICT", "PERMISSION", "NOT_FOUND"].includes(code))
            uncertain.current = undefined;
          publish({
            error: failure,
            saving: false,
            conflict: code === "CONFLICT" || current.current.conflict
          });
          retain();
          if (code === "CONFLICT") {
            try {
              const managed = await courseServices.manage(id);
              if (run === generation.current) publish({ remoteDraft: managed.draft });
            } catch {
              /* Keep the conflict and local work visible when the remote copy cannot be loaded. */
            }
          }
        }
        throw failure;
      })
      .finally(() => {
        if (flight.current === work) flight.current = undefined;
      });
    flight.current = work;
    return work;
  }, [id, publish, retain]);
  const flush = useCallback(async () => {
    const run = generation.current;
    let saved: CourseDraft | undefined;
    for (let attempts = 0; attempts < 4; attempts++) {
      saved = await save();
      if (run !== generation.current) throw new DOMException("The course changed.", "AbortError");
      if (current.current.form && encode(current.current.form) === current.current.saved)
        return saved;
    }
    throw new Error(
      "Your latest edits are still waiting to save. Keep editing or choose Save Draft again."
    );
  }, [save]);
  const persist = useCallback(
    async (change: (data: CourseData) => CourseData) => {
      update(change);
      await flush();
    },
    [update, flush]
  );
  const resolveRecovery = async (choice: "saved" | "local") => {
    const remote = current.current.remoteDraft;
    if (!remote) {
      await load(choice === "saved");
      return;
    }
    uncertain.current = undefined;
    publish({
      draft: remote,
      saved: encode(remote.data),
      form: choice === "saved" ? remote.data : current.current.form,
      conflict: false,
      remoteDraft: undefined,
      error: undefined,
      recoveryNotice:
        choice === "local"
          ? "Recovered work is ready to save over the reviewed revision."
          : "The saved draft is open."
    });
    retain();
    if (choice === "local") await flush();
  };
  useEffect(() => {
    if (
      !state.form ||
      state.loading ||
      state.saving ||
      state.error ||
      state.conflict ||
      encode(state.form) === state.saved
    )
      return;
    const timer = setTimeout(() => {
      void save().catch(() => undefined);
    }, 1500);
    return () => clearTimeout(timer);
  }, [state.form, state.saved, state.loading, state.saving, state.error, state.conflict, save]);
  useEffect(() => {
    const retry = () => {
      if (
        !current.current.conflict &&
        current.current.form &&
        encode(current.current.form) !== current.current.saved
      )
        void save().catch(() => undefined);
    };
    const warn = (event: BeforeUnloadEvent) => {
      if (current.current.form && encode(current.current.form) !== current.current.saved) {
        retain();
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("online", retry);
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("online", retry);
      window.removeEventListener("beforeunload", warn);
    };
  }, [save, retain]);
  const forgetRecovery = () => {
    generation.current++;
    uncertain.current = undefined;
    try {
      localStorage.removeItem(key);
    } catch {
      /* Deletion already completed; stale recovery cannot reopen a deleted course. */
    }
  };
  return {
    ...state,
    forgetRecovery,
    dirty: !!state.form && encode(state.form) !== state.saved,
    hasUnsaved: () =>
      !!current.current.form && encode(current.current.form) !== current.current.saved,
    update,
    save,
    flush,
    persist,
    resolveRecovery,
    reload: load
  };
}
