import { useState, type MouseEvent } from "react";
import { ArrowsClockwise } from "@/components/icons";
import { Modal } from "../components/ui";
import type { CardOrientation } from "./cardTemplates";

/**
 * Interactive 3D finished-card preview modal: crops out the 0.125" print bleed so you inspect
 * the exact trimmed 3.5" x 2" (or 2" x 3.5") front and back card with tilt + click-to-flip.
 */
export function Card3DPreviewModal({
  frontUrl,
  backUrl,
  orientation,
  onClose
}: {
  frontUrl: string;
  backUrl: string;
  orientation: CardOrientation;
  onClose: () => void;
}) {
  const [flipped, setFlipped] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  const isVertical = orientation === "vertical";
  const cardW = isVertical ? 260 : 455;

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - box.left) / Math.max(1, box.width);
    const py = (e.clientY - box.top) / Math.max(1, box.height);
    setTilt({
      rx: (0.5 - py) * 18,
      ry: (px - 0.5) * 22,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100)
    });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });

  // Scale image slightly so the 0.125" outer bleed (3.33% H / 5.56% V) is cropped cleanly to finished trim size.
  const imgStyle: React.CSSProperties = {
    width: isVertical ? "112.5%" : "107.15%",
    height: isVertical ? "107.15%" : "112.5%",
    position: "absolute",
    left: "50%",
    top: "50%",
    transform: "translate(-50%, -50%)",
    objectFit: "cover",
    pointerEvents: "none",
    userSelect: "none"
  };

  return (
    <Modal title="3D Print Preview (Trimmed Card)" onClose={onClose}>
      <div style={{ display: "grid", gap: 16, justifyItems: "center", paddingBlock: 6 }}>
        <p className="muted small" style={{ margin: 0, textAlign: "center" }}>
          Move your cursor to tilt the card or click to flip between Front and Back. Outer 0.125&quot; bleed is trimmed.
        </p>

        <div
          style={{
            perspective: 1100,
            padding: 16,
            cursor: "pointer"
          }}
          onMouseMove={onMove}
          onMouseLeave={resetTilt}
          onClick={() => setFlipped((v) => !v)}
          role="button"
          tabIndex={0}
          aria-label="Flip 3D business card preview"
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setFlipped((v) => !v);
            }
          }}
        >
          <div
            style={{
              width: `min(${cardW}px, 78vw)`,
              aspectRatio: isVertical ? "2 / 3.5" : "3.5 / 2",
              position: "relative",
              transformStyle: "preserve-3d",
              transition: "transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)",
              transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry + (flipped ? 180 : 0)}deg)`
            }}
          >
            {/* Front Face */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: 10,
                overflow: "hidden",
                backfaceVisibility: "hidden",
                boxShadow: "0 24px 52px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255,255,255,0.08)"
              }}
            >
              <img src={frontUrl} alt="Front of finished card" style={imgStyle} />
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.16), transparent 55%)`,
                  pointerEvents: "none"
                }}
              />
            </div>

            {/* Back Face */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: 10,
                overflow: "hidden",
                backfaceVisibility: "hidden",
                transform: "rotateY(180deg)",
                boxShadow: "0 24px 52px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255,255,255,0.08)"
              }}
            >
              <img src={backUrl} alt="Back of finished card" style={imgStyle} />
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: `radial-gradient(circle at ${100 - tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.16), transparent 55%)`,
                  pointerEvents: "none"
                }}
              />
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button type="button" className="button subtle small" onClick={() => setFlipped((v) => !v)}>
            <ArrowsClockwise size={15} aria-hidden="true" />
            Show {flipped ? "Front Side" : "Back Side"}
          </button>
          <span className="muted small">
            {isVertical ? '2" × 3.5" Vertical' : '3.5" × 2" Horizontal'} · {flipped ? "Back" : "Front"}
          </span>
        </div>
      </div>
    </Modal>
  );
}
