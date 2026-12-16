import { Check, Microphone, MonitorPlay, PushPin } from "@/components/icons";
import {
  MediaRecorderWidget,
  canRecord,
  type RecordingKind
} from "../../components/MediaRecorderWidget";
import type { ClaimWorkbenchResponse } from "../../services/testing";
import { SubmissionMediaCard } from "../shared";
import type { AttachedProof } from "./draft";

interface ProofEvidencePanelProps {
  targetKind: ClaimWorkbenchResponse["request"]["targetKind"];
  mediaRequirementMet: boolean;
  activeRecorder: RecordingKind | null;
  setActiveRecorder: React.Dispatch<React.SetStateAction<RecordingKind | null>>;
  uploadingFiles: boolean;
  attachedMedia: AttachedProof[];
  onFileInput: (files: FileList | null) => void;
  onPickAnnotateFile: (file: File) => void;
  onUploadProofFile: (file: File) => Promise<unknown>;
  onRemoveProofMedia: (mediaId: string) => void;
}

export function ProofEvidencePanel({
  targetKind,
  mediaRequirementMet,
  activeRecorder,
  setActiveRecorder,
  uploadingFiles,
  attachedMedia,
  onFileInput,
  onPickAnnotateFile,
  onUploadProofFile,
  onRemoveProofMedia
}: ProofEvidencePanelProps) {
  return (
    <section className="testing-panel" aria-labelledby="workbench-proof-heading">
      <div className="testing-row-between">
        <div>
          <h2 id="workbench-proof-heading">2. Proof-of-Work Clips &amp; Screenshots</h2>
          <p className="testing-muted">
            {targetKind === "glint"
              ? "Optional alongside verified Glint playtime, recommended for visual or audio bugs."
              : "Required: record at least 1 screen/voice clip OR upload at least 2 unique screenshots. Reusing files from previous tests is blocked."}
          </p>
        </div>
        {mediaRequirementMet && (
          <span className="testing-chip is-success">
            <Check size={13} aria-hidden="true" />
            Proof Requirement Met
          </span>
        )}
      </div>

      <div className="testing-row">
        {canRecord("screen") && (
          <button
            type="button"
            className="button subtle small"
            onClick={() => setActiveRecorder(prev => (prev === "screen" ? null : "screen"))}
          >
            <MonitorPlay size={15} aria-hidden="true" />
            Record Screen + Mic (60s)
          </button>
        )}
        {canRecord("voice") && (
          <button
            type="button"
            className="button subtle small"
            onClick={() => setActiveRecorder(prev => (prev === "voice" ? null : "voice"))}
          >
            <Microphone size={15} aria-hidden="true" />
            Record Voice Note (180s)
          </button>
        )}
        <label className="button subtle small" style={{ cursor: "pointer" }}>
          <span>{uploadingFiles ? "Uploading..." : "Upload Screenshots / Clips"}</span>
          <input
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,image/gif,video/webm,video/mp4,audio/webm"
            disabled={uploadingFiles}
            onChange={e => {
              onFileInput(e.target.files);
              e.target.value = "";
            }}
            style={{ display: "none" }}
          />
        </label>
        <label className="button subtle small" style={{ cursor: "pointer" }}>
          <PushPin size={14} aria-hidden="true" />
          <span>Pin &amp; Upload Screenshot</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={uploadingFiles}
            onChange={e => {
              const picked = e.target.files?.[0];
              if (picked) onPickAnnotateFile(picked);
              e.target.value = "";
            }}
            style={{ display: "none" }}
          />
        </label>
      </div>

      {activeRecorder && (
        <MediaRecorderWidget
          kind={activeRecorder}
          onUpload={async file => {
            await onUploadProofFile(file);
          }}
          onClose={() => setActiveRecorder(null)}
          closeOnUpload
          submitLabel={`Upload ${activeRecorder === "screen" ? "Screen Clip" : "Voice Note"}`}
        />
      )}

      {attachedMedia.length > 0 && (
        <div className="testing-media-grid">
          {attachedMedia.map(item => (
            <SubmissionMediaCard
              key={item.id}
              mediaId={item.id}
              knownMime={item.mime}
              knownName={item.name}
              inspectionState={item.inspectionState}
              validationError={item.validationError}
              localUrl={item.localUrl}
              onRemove={() => onRemoveProofMedia(item.id)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
