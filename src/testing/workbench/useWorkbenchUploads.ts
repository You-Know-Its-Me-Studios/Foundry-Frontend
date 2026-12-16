import { useEffect, useRef, useState } from "react";
import { useApp } from "../../app/state";
import type { RecordingKind } from "../../components/MediaRecorderWidget";
import {
  createSafeObjectUrl,
  isFailedProofState,
  isPendingProofState,
  type AttachedProof,
  type ScenarioDraftState
} from "./draft";

export function useWorkbenchUploads({
  claimId,
  attachedMedia,
  setAttachedMedia,
  setScenarioDrafts,
  setValidationError
}: {
  claimId: string;
  attachedMedia: AttachedProof[];
  setAttachedMedia: React.Dispatch<React.SetStateAction<AttachedProof[]>>;
  setScenarioDrafts: React.Dispatch<React.SetStateAction<ScenarioDraftState[]>>;
  setValidationError: React.Dispatch<React.SetStateAction<string>>;
}) {
  const { services, toast } = useApp();
  const localUrlsRef = useRef<Set<string>>(new Set());
  const [annotatingFile, setAnnotatingFile] = useState<{ file: File; taskIdx?: number } | null>(null);
  const [activeRecorder, setActiveRecorder] = useState<RecordingKind | null>(null);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [uploadingTaskIndex, setUploadingTaskIndex] = useState<number | null>(null);

  useEffect(() => {
    const urls = localUrlsRef.current;
    return () => {
      for (const objectUrl of urls) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          /* ignore */
        }
      }
      urls.clear();
    };
  }, []);

  const pendingMediaIdsKey = attachedMedia
    .filter(item => isPendingProofState(item.inspectionState))
    .map(item => item.id)
    .join(",");

  useEffect(() => {
    if (!pendingMediaIdsKey) return;
    const ids = pendingMediaIdsKey.split(",").filter(Boolean);
    let alive = true;
    const controller = new AbortController();
    let timer: number | undefined;
    let attempts = 0;

    const poll = async () => {
      if (!alive || attempts >= 40) return;
      attempts += 1;
      const results = await Promise.all(
        ids.map(async mediaId => {
          try {
            const status = await services.media.status(mediaId, controller.signal);
            return { mediaId, status };
          } catch {
            return null;
          }
        })
      );
      if (!alive) return;
      const byId = new Map(
        results
          .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
          .map(e => [e.mediaId, e.status])
      );
      const stillPending = ids.some(id => {
        const fresh = byId.get(id);
        return !fresh || isPendingProofState(fresh.inspectionState);
      });
      if (byId.size > 0) {
        setAttachedMedia(prev =>
          prev.map(item => {
            const fresh = byId.get(item.id);
            if (!fresh) return item;
            return {
              ...item,
              mime: fresh.mime || item.mime,
              name: fresh.name || item.name,
              inspectionState: fresh.inspectionState ?? item.inspectionState,
              validationError: fresh.validationError
            };
          })
        );
      }
      if (alive && stillPending && attempts < 40) {
        timer = window.setTimeout(() => void poll(), 400);
      }
    };

    timer = window.setTimeout(() => void poll(), 250);
    return () => {
      alive = false;
      if (timer !== undefined) window.clearTimeout(timer);
      controller.abort();
    };
  }, [pendingMediaIdsKey, services.media, setAttachedMedia]);

  const hasPendingProof = attachedMedia.some(item => isPendingProofState(item.inspectionState));
  const hasFailedProof = attachedMedia.some(item => isFailedProofState(item.inspectionState));

  async function handleUploadProofFile(file: File) {
    const localUrl = createSafeObjectUrl(file);
    if (localUrl) localUrlsRef.current.add(localUrl);
    try {
      const uploaded = await services.media.upload(file, {
        destination: {
          key: `testing-claim:${claimId}`,
          label: "Test Proof",
          href: `/testing/claims/${claimId}`,
          silent: true
        }
      });
      setAttachedMedia(prev => [
        ...prev,
        {
          id: uploaded.id,
          mime: uploaded.mime || file.type || "image/png",
          name: uploaded.name || file.name,
          inspectionState: uploaded.inspectionState,
          validationError: uploaded.validationError,
          localUrl
        }
      ]);
      return uploaded;
    } catch (err) {
      if (localUrl) {
        localUrlsRef.current.delete(localUrl);
        try {
          URL.revokeObjectURL(localUrl);
        } catch {
          /* ignore */
        }
      }
      throw err;
    }
  }

  async function handleFileInput(files: FileList | null) {
    if (!files || !files.length || uploadingFiles) return;
    setUploadingFiles(true);
    setValidationError("");
    try {
      for (const file of Array.from(files)) {
        await handleUploadProofFile(file);
      }
      toast("Proof file uploaded.");
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : "Could not upload proof file.");
    } finally {
      setUploadingFiles(false);
    }
  }

  async function handleTaskEvidenceUpload(taskIdx: number, files: FileList | null) {
    if (!files || !files.length || uploadingTaskIndex !== null) return;
    setUploadingTaskIndex(taskIdx);
    setValidationError("");
    try {
      const addedIds: string[] = [];
      for (const file of Array.from(files)) {
        const uploaded = await handleUploadProofFile(file);
        addedIds.push(uploaded.id);
      }
      setScenarioDrafts(prev =>
        prev.map((item, i) =>
          i === taskIdx
            ? { ...item, evidenceMediaIds: [...new Set([...item.evidenceMediaIds, ...addedIds])] }
            : item
        )
      );
      toast("Task proof uploaded.");
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : "Could not upload task proof.");
    } finally {
      setUploadingTaskIndex(null);
    }
  }

  function removeProofMedia(mediaId: string) {
    const target = attachedMedia.find(entry => entry.id === mediaId);
    if (target?.localUrl) {
      localUrlsRef.current.delete(target.localUrl);
      try {
        URL.revokeObjectURL(target.localUrl);
      } catch {
        /* ignore */
      }
    }
    setAttachedMedia(prev => prev.filter(entry => entry.id !== mediaId));
    setScenarioDrafts(prev =>
      prev.map(item => ({
        ...item,
        evidenceMediaIds: item.evidenceMediaIds.filter(id => id !== mediaId)
      }))
    );
  }

  async function handleSaveAnnotatedScreenshot(file: File) {
    const targetTaskIdx = annotatingFile?.taskIdx;
    setAnnotatingFile(null);
    setValidationError("");
    if (targetTaskIdx !== undefined) {
      setUploadingTaskIndex(targetTaskIdx);
      try {
        const uploaded = await handleUploadProofFile(file);
        setScenarioDrafts(prev =>
          prev.map((item, i) =>
            i === targetTaskIdx
              ? { ...item, evidenceMediaIds: [...new Set([...item.evidenceMediaIds, uploaded.id])] }
              : item
          )
        );
        toast("Annotated task screenshot uploaded.");
      } catch (err) {
        setValidationError(err instanceof Error ? err.message : "Could not upload screenshot.");
      } finally {
        setUploadingTaskIndex(null);
      }
      return;
    }

    setUploadingFiles(true);
    try {
      await handleUploadProofFile(file);
      toast("Annotated screenshot uploaded.");
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : "Could not upload screenshot.");
    } finally {
      setUploadingFiles(false);
    }
  }

  return {
    annotatingFile,
    setAnnotatingFile,
    activeRecorder,
    setActiveRecorder,
    uploadingFiles,
    uploadingTaskIndex,
    hasPendingProof,
    hasFailedProof,
    handleUploadProofFile,
    handleFileInput,
    handleTaskEvidenceUpload,
    removeProofMedia,
    handleSaveAnnotatedScreenshot
  };
}
