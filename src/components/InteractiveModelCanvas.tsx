import { useEffect, useRef, useState } from "react";
import { ArrowCounterClockwise, Pause, Play } from "@/components/icons";
import {
  applyWireframeMode,
  formatModelStats,
  mountThreeModelTurntable,
  type ModelStats,
  type ModelTurntableRig
} from "./threeModelTurntable";
import "./InteractiveAssetPreview.css";

type Backdrop = "studio" | "dark" | "light";

function friendlyModelError(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  if (/draco/i.test(text))
    return "This model uses Draco compression, which the browser preview cannot decode.";
  if (/ktx|basis/i.test(text))
    return "This model uses KTX2 textures, which the browser preview cannot decode.";
  if (/external gltf|failed to (load|fetch)|404|blob:|\.bin|\.png|\.jpe?g/i.test(text))
    return "This glTF file references external files. Sellers should upload a single self-contained .glb file.";
  return "This 3D preview could not be loaded.";
}

/**
 * Interactive Three.js 3D turntable for Marketplace Try-in-Browser previews (.glb / self-contained .gltf).
 * Loaded lazily so Three.js only downloads on product pages with 3D model previews.
 */
export default function InteractiveModelCanvas({
  url,
  title
}: {
  url: string;
  title: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<ModelTurntableRig | undefined>(undefined);

  const [stats, setStats] = useState<ModelStats>();
  const [error, setError] = useState("");
  const [turning, setTurning] = useState(
    () => !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
  const [wireframe, setWireframe] = useState(false);
  const [backdrop, setBackdrop] = useState<Backdrop>("studio");
  const [clipIndex, setClipIndex] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    setStats(undefined);
    setError("");
    setClipIndex("");
    setWireframe(false);

    return mountThreeModelTurntable({
      host,
      url,
      ariaLabel: `Interactive 3D preview of ${title}. Drag to orbit, scroll to zoom.`,
      autoRotateSpeed: 2.2,
      webglUnavailableMessage: "3D preview needs WebGL, which is unavailable in this browser.",
      formatError: friendlyModelError,
      onRigChange: next => {
        rigRef.current = next;
      },
      onStats: setStats,
      onError: setError
    });
  }, [url, title, attempt]);

  useEffect(() => {
    if (rigRef.current) rigRef.current.controls.autoRotate = turning;
  }, [turning, stats]);

  useEffect(() => {
    if (rigRef.current?.root) applyWireframeMode(rigRef.current.root, wireframe);
  }, [wireframe, stats]);

  useEffect(() => {
    const current = rigRef.current;
    if (!current?.mixer || !stats) return;
    current.mixer.stopAllAction();
    if (clipIndex === "") return;
    const chosen = stats.clips[Number(clipIndex)];
    if (chosen) current.mixer.clipAction(chosen).play();
  }, [clipIndex, stats]);

  const resetView = () => {
    const current = rigRef.current;
    if (!current) return;
    current.camera.position.set(...current.home.position);
    current.controls.target.set(...current.home.target);
  };

  return (
    <>
      <div
        ref={hostRef}
        hidden={Boolean(error)}
        className={`interactive-preview-stage interactive-model-stage is-backdrop-${backdrop}`}
      />
      {error ? (
        <div className="interactive-audio-panel" role="status">
          <p>{error}</p>
          <div>
            <button
              type="button"
              className="button subtle small"
              onClick={() => {
                setError("");
                setAttempt(value => value + 1);
              }}
            >
              Retry 3D Preview
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="interactive-preview-toolbar">
            <button
              type="button"
              className="button subtle small"
              aria-pressed={turning}
              onClick={() => setTurning(value => !value)}
            >
              {turning ? <Pause size={15} weight="fill" /> : <Play size={15} weight="fill" />}
              Turntable
            </button>
            <button
              type="button"
              className="button subtle small"
              aria-pressed={wireframe}
              disabled={!stats}
              onClick={() => setWireframe(value => !value)}
            >
              Wireframe
            </button>
            <button type="button" className="button subtle small" onClick={resetView}>
              <ArrowCounterClockwise size={15} />
              Reset View
            </button>
            <div className="interactive-preview-pill-group" role="group" aria-label="3D Backdrop">
              {(["studio", "dark", "light"] as const).map(mode => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={backdrop === mode}
                  onClick={() => setBackdrop(mode)}
                >
                  {mode === "studio" ? "Studio" : mode === "dark" ? "Dark" : "Light"}
                </button>
              ))}
            </div>
            {!!stats?.clips.length && (
              <select
                aria-label="Model Animation"
                value={clipIndex}
                onChange={event => setClipIndex(event.target.value)}
              >
                <option value="">No Animation</option>
                {stats.clips.map((item, index) => (
                  <option key={`${item.name}:${index}`} value={String(index)}>
                    {item.name || `Animation ${index + 1}`}
                  </option>
                ))}
              </select>
            )}
          </div>
          <p className="interactive-preview-meta" role="status">
            {stats
              ? `${formatModelStats(stats)} · Drag to orbit, scroll to zoom`
              : "Loading 3D model…"}
          </p>
        </>
      )}
    </>
  );
}
