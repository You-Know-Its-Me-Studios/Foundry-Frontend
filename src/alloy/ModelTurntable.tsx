import { useEffect, useRef, useState } from "react";
import { ArrowCounterClockwise, Pause, Play } from "@/components/icons";
import {
  formatModelStats,
  mountThreeModelTurntable,
  type ModelStats,
  type ModelTurntableRig,
  type ModelView
} from "../components/threeModelTurntable";
import { Select } from "./ui";
import styles from "./WorkbenchMedia.module.css";

export type { ModelView };

/** Why a model could not be shown, in words a member can act on. */
export function modelLoadMessage(error: unknown) {
  const text = error instanceof Error ? error.message : String(error);
  if (/draco/i.test(text))
    return "This model uses Draco compression, which this viewer cannot open. Export it without Draco, or download it.";
  if (/ktx|basis/i.test(text))
    return "This model uses KTX2 textures, which this viewer cannot open. Export it with PNG or JPEG textures, or download it.";
  if (/external gltf|failed to (load|fetch)|404|blob:|\.bin|\.png|\.jpe?g/i.test(text))
    return "This .gltf file points to separate files. Export a single .glb with everything embedded, or download it.";
  return "This model could not be opened. Download it to view it in your own tools.";
}

/** A turntable for one .glb or self-contained .gltf file. Everything runs in the browser. */
export default function ModelTurntable({
  url,
  title,
  view,
  failed,
  saveView
}: {
  url: string;
  title: string;
  /** A saved camera view to move to, as stored on an observation. */
  view?: ModelView;
  failed: (message: string) => void;
  saveView?: (view: ModelView) => void;
}) {
  const stage = useRef<HTMLDivElement>(null),
    reportFailure = useRef(failed);
  reportFailure.current = failed;
  const rig = useRef<ModelTurntableRig | undefined>(undefined);
  const [stats, setStats] = useState<ModelStats>(),
    [turning, setTurning] = useState(
      () => !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ),
    [clip, setClip] = useState("");
  useEffect(() => {
    const host = stage.current;
    if (!host) return;
    setStats(undefined);
    setClip("");
    return mountThreeModelTurntable({
      host,
      url,
      ariaLabel: `3D view of ${title}. Drag to orbit, scroll to zoom.`,
      autoRotateSpeed: 2.4,
      webglUnavailableMessage:
        "3D preview needs WebGL, which this browser has turned off. Download the model instead.",
      formatError: modelLoadMessage,
      onRigChange: next => {
        rig.current = next;
      },
      onStats: setStats,
      onError: message => reportFailure.current(message)
    });
  }, [url, title]);
  useEffect(() => {
    if (rig.current) rig.current.controls.autoRotate = turning;
  }, [turning, stats]);
  useEffect(() => {
    const current = rig.current;
    if (!current?.mixer || !stats) return;
    current.mixer.stopAllAction();
    const chosen = stats.clips.find(item => item.name === clip);
    if (chosen) current.mixer.clipAction(chosen).play();
  }, [clip, stats]);
  useEffect(() => {
    const current = rig.current;
    if (!current || !view || !stats) return;
    setTurning(false);
    current.camera.position.set(...view.position);
    current.controls.target.set(...view.target);
  }, [view, stats]);
  const reset = () => {
    const current = rig.current;
    if (!current) return;
    current.camera.position.set(...current.home.position);
    current.controls.target.set(...current.home.target);
  };
  return (
    <div className={styles.modelViewer}>
      <div ref={stage} className={styles.modelStage} />
      <div className={styles.modelControls}>
        <button
          type="button"
          className="alloy-secondary"
          aria-pressed={turning}
          onClick={() => setTurning(!turning)}
        >
          {turning ? <Pause size={17} weight="fill" /> : <Play size={17} weight="fill" />}
          Turntable
        </button>
        <button type="button" className="alloy-secondary" onClick={reset}>
          <ArrowCounterClockwise size={17} />
          Reset View
        </button>
        {!!stats?.clips.length && (
          <Select
            aria-label="Animation"
            value={clip}
            onChange={event => setClip(event.target.value)}
          >
            <option value="">No Animation</option>
            {stats.clips.map((item, index) => (
              <option key={`${item.name}:${index}`} value={item.name}>
                {item.name || `Animation ${index + 1}`}
              </option>
            ))}
          </Select>
        )}
        {saveView && stats && (
          <button
            type="button"
            className="alloy-secondary"
            onClick={() => {
              const current = rig.current;
              if (!current) return;
              const round = (value: number) => Math.round(value * 1000) / 1000;
              saveView({
                position: [
                  round(current.camera.position.x),
                  round(current.camera.position.y),
                  round(current.camera.position.z)
                ],
                target: [
                  round(current.controls.target.x),
                  round(current.controls.target.y),
                  round(current.controls.target.z)
                ]
              });
            }}
          >
            Add an Observation From This View
          </button>
        )}
      </div>
      <p className="alloy-muted" role="status">
        {stats ? formatModelStats(stats) : "Loading Model…"}
      </p>
    </div>
  );
}
