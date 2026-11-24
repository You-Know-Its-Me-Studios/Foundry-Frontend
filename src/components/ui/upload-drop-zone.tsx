import { useRef, useState, type ButtonHTMLAttributes, type DragEvent } from "react";
import { CloudArrowUp } from "@phosphor-icons/react";

/** Inline drag-and-drop upload zone paired with a browse button. Dropping files uploads
 * immediately without an extra modal step; clicking the button opens the upload picker. */
export function UploadDropZone({
  disabled = false,
  label = "Upload File(s)",
  dropLabel = "Drag & drop files here, or",
  buttonClassName = "button subtle",
  compact = false,
  controlProps,
  onBrowse,
  onDropFiles
}: {
  disabled?: boolean;
  label?: string;
  dropLabel?: string;
  buttonClassName?: string;
  compact?: boolean;
  controlProps?: ButtonHTMLAttributes<HTMLButtonElement>;
  onBrowse: () => void;
  onDropFiles: (files: File[]) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);

  const hasFiles = (event: DragEvent) =>
    Array.from(event.dataTransfer.types || []).includes("Files");

  return (
    <div
      className={`inline-upload-dropzone${compact ? " is-compact" : ""}${dragging ? " is-dragging" : ""}${disabled ? " is-disabled" : ""}`}
      data-dragging={dragging ? "true" : undefined}
      onDragEnter={event => {
        if (disabled || !hasFiles(event)) return;
        event.preventDefault();
        dragDepth.current += 1;
        setDragging(true);
      }}
      onDragOver={event => {
        if (disabled || !hasFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={event => {
        if (disabled || !hasFiles(event)) return;
        event.preventDefault();
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDragging(false);
      }}
      onDrop={event => {
        if (disabled) return;
        event.preventDefault();
        dragDepth.current = 0;
        setDragging(false);
        const files = Array.from(event.dataTransfer.files || []);
        if (files.length) onDropFiles(files);
      }}
    >
      <CloudArrowUp size={compact ? 18 : 22} aria-hidden="true" />
      <span className="inline-upload-dropzone-text">
        {dragging ? "Drop files to upload" : dropLabel}
      </span>
      <button
        type="button"
        {...controlProps}
        className={buttonClassName}
        disabled={disabled}
        onClick={onBrowse}
      >
        {label}
      </button>
    </div>
  );
}
