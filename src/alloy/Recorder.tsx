import {
  MediaRecorderWidget,
  canRecord,
  recordingFile,
  type RecordingKind
} from "../components/MediaRecorderWidget";

export { canRecord, recordingFile, type RecordingKind };

/** Records a voice note or a short screen clip inside Alloy, letting the member review before attaching. */
export function Recorder({
  kind,
  attach,
  close
}: {
  kind: RecordingKind;
  attach: (file: File) => Promise<unknown>;
  close: () => void;
}) {
  return (
    <MediaRecorderWidget
      kind={kind}
      onUpload={attach}
      onClose={close}
      closeOnUpload
      submittingLabel="Attaching…"
    />
  );
}
