import { useEffect, useRef, useState, type MouseEvent } from "react";
import { ArrowCounterClockwise, Check, PushPin, Trash } from "@/components/icons";
import { Modal } from "../components/ui";

interface AnnotationPin {
  xRatio: number;
  yRatio: number;
  label: string;
}

export interface ScreenshotAnnotatorModalProps {
  file: File;
  onCancel: () => void;
  onSave: (annotatedFile: File) => void;
}

function drawPinsOnCanvas(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  pins: AnnotationPin[]
) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  const scale = Math.max(1, Math.min(w, h) / 720);
  const radius = Math.round(14 * scale);
  const fontSize = Math.round(13 * scale);

  pins.forEach((pin, idx) => {
    const cx = pin.xRatio * w;
    const cy = pin.yRatio * h;

    // Outer white halo + solid red numbered circle.
    ctx.beginPath();
    ctx.arc(cx, cy, radius + Math.round(2 * scale), 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = "#dc2626";
    ctx.fill();

    ctx.font = `700 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(idx + 1), cx, cy + 1);

    const text = pin.label.trim();
    if (text) {
      const padX = Math.round(8 * scale);
      const padY = Math.round(5 * scale);
      const textWidth = ctx.measureText(text).width;
      const boxW = textWidth + padX * 2;
      const boxH = fontSize + padY * 2;
      const boxX = Math.min(w - boxW - 6, Math.max(6, cx + radius + Math.round(8 * scale)));
      const boxY = Math.min(h - boxH - 6, Math.max(6, cy - boxH / 2));

      ctx.fillStyle = "rgba(15, 20, 30, 0.9)";
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.strokeStyle = "#dc2626";
      ctx.lineWidth = Math.max(1.5, 1.5 * scale);
      ctx.strokeRect(boxX, boxY, boxW, boxH);

      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(text, boxX + padX, boxY + boxH / 2);
    }
  });
}

export function ScreenshotAnnotatorModal({
  file,
  onCancel,
  onSave
}: ScreenshotAnnotatorModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [pins, setPins] = useState<AnnotationPin[]>([]);
  const [nextLabel, setNextLabel] = useState("");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      imageRef.current = img;
      const canvas = canvasRef.current;
      if (canvas) {
        const maxDim = 1600;
        const ratio = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        canvas.width = Math.max(1, Math.round((img.naturalWidth || 800) * ratio));
        canvas.height = Math.max(1, Math.round((img.naturalHeight || 600) * ratio));
      }
      setReady(true);
    };
    img.onerror = () => {
      setLoadError("Could not decode image for annotation. You can still upload the original file.");
    };
    img.src = objectUrl;

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  useEffect(() => {
    if (!ready || !canvasRef.current || !imageRef.current) return;
    const ctx = canvasRef.current.getContext("2d");
    if (!ctx) return;
    drawPinsOnCanvas(ctx, imageRef.current, pins);
  }, [ready, pins]);

  function handleCanvasClick(event: MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas || pins.length >= 20) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const xRatio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const yRatio = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    setPins(prev => [...prev, { xRatio, yRatio, label: nextLabel.trim().slice(0, 48) }]);
    setNextLabel("");
  }

  async function handleSaveAnnotated() {
    const canvas = canvasRef.current;
    if (!canvas || !ready || pins.length === 0) {
      onSave(file);
      return;
    }
    setExporting(true);
    try {
      const blob = await new Promise<Blob | null>(resolve =>
        canvas.toBlob(result => resolve(result), "image/png", 0.92)
      );
      if (!blob) {
        onSave(file);
        return;
      }
      const baseName = file.name.replace(/\.[^.]+$/, "") || "screenshot";
      const annotated = new File([blob], `${baseName}-annotated.png`, { type: "image/png" });
      onSave(annotated);
    } finally {
      setExporting(false);
    }
  }

  return (
    <Modal title="Pin & Annotate Screenshot" onClose={onCancel}>
      <div className="testing-stack">
        <p className="testing-muted">
          Click anywhere on the screenshot to drop numbered red callout pins showing the exact bug or UI glitch. Add an optional short tag before clicking.
        </p>

        {loadError ? (
          <div className="testing-banner is-warning">
            <p>{loadError}</p>
          </div>
        ) : (
          <>
            <div className="testing-row">
              <input
                type="text"
                value={nextLabel}
                onChange={e => setNextLabel(e.target.value)}
                placeholder="Optional label for next pin (e.g. Clipped button)"
                maxLength={48}
                style={{ flex: "1 1 220px" }}
              />
              <button
                type="button"
                className="button subtle small"
                disabled={pins.length === 0}
                onClick={() => setPins(prev => prev.slice(0, -1))}
              >
                <ArrowCounterClockwise size={14} aria-hidden="true" />
                Undo Pin
              </button>
              <button
                type="button"
                className="button subtle small"
                disabled={pins.length === 0}
                onClick={() => setPins([])}
              >
                <Trash size={14} aria-hidden="true" />
                Clear ({pins.length})
              </button>
            </div>

            <div className="testing-annotator-stage">
              <canvas
                ref={canvasRef}
                className="testing-annotator-canvas"
                onClick={handleCanvasClick}
                aria-label="Click screenshot to add numbered callout pin"
              />
            </div>

            {pins.length > 0 && (
              <div className="testing-row">
                {pins.map((p, idx) => (
                  <span key={`${idx}-${p.xRatio}`} className="testing-chip is-error testing-num">
                    <PushPin size={12} aria-hidden="true" />#{idx + 1}
                    {p.label ? ` · ${p.label}` : ""}
                  </span>
                ))}
              </div>
            )}
          </>
        )}

        <div className="testing-row">
          <button
            type="button"
            className="button"
            disabled={exporting}
            onClick={() => void handleSaveAnnotated()}
          >
            <Check size={14} aria-hidden="true" />
            {exporting
              ? "Baking Screenshot..."
              : pins.length > 0
                ? `Upload Annotated (${pins.length} Pin${pins.length === 1 ? "" : "s"})`
                : "Upload Original"}
          </button>
          <button type="button" className="button subtle" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </Modal>
  );
}
