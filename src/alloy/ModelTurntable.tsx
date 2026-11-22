import { useEffect, useRef, useState } from "react";
import {
  AnimationMixer,
  Box3,
  Mesh,
  PMREMGenerator,
  PerspectiveCamera,
  Scene,
  Texture,
  Vector3,
  WebGLRenderer,
  type AnimationClip,
  type Object3D
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { ArrowCounterClockwise, Pause, Play } from "@phosphor-icons/react";
import { mediaCrossOrigin } from "../services/mediaPresentation";
import { Select } from "./ui";
import styles from "./WorkbenchMedia.module.css";
import "./alloy.css";

export type ModelView = { position: [number, number, number]; target: [number, number, number] };
type Stats = { triangles: number; meshes: number; materials: number; clips: AnimationClip[] };

/** Why a model could not be shown, in words a member can act on. */
export function modelLoadMessage(error: unknown) {
  const text = error instanceof Error ? error.message : String(error);
  if (/draco/i.test(text))
    return "This model uses Draco compression, which this viewer cannot open. Export it without Draco, or download it.";
  if (/ktx|basis/i.test(text))
    return "This model uses KTX2 textures, which this viewer cannot open. Export it with PNG or JPEG textures, or download it.";
  if (/failed to (load|fetch)|404|blob:|\.bin|\.png|\.jpe?g/i.test(text))
    return "This .gltf file points to separate files. Export a single .glb with everything embedded, or download it.";
  return "This model could not be opened. Download it to view it in your own tools.";
}

function disposeAll(root: Object3D) {
  root.traverse(node => {
    if (!(node instanceof Mesh)) return;
    node.geometry.dispose();
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      for (const value of Object.values(material)) if (value instanceof Texture) value.dispose();
      material.dispose();
    }
  });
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
  const rig = useRef<
    | {
        camera: PerspectiveCamera;
        controls: OrbitControls;
        home: ModelView;
        mixer?: AnimationMixer;
        root?: Object3D;
      }
    | undefined
  >(undefined);
  const [stats, setStats] = useState<Stats>(),
    [turning, setTurning] = useState(
      () => !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ),
    [clip, setClip] = useState("");
  useEffect(() => {
    const host = stage.current;
    if (!host) return;
    setStats(undefined);
    setClip("");
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      reportFailure.current(
        "3D preview needs WebGL, which this browser has turned off. Download the model instead."
      );
      return;
    }
    const scene = new Scene(),
      camera = new PerspectiveCamera(40, 1, 0.01, 1000),
      controls = new OrbitControls(camera, renderer.domElement),
      environment = new PMREMGenerator(renderer),
      abort = new AbortController();
    let previous = performance.now();
    scene.environment = environment.fromScene(new RoomEnvironment(), 0.04).texture;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.setAttribute("role", "img");
    renderer.domElement.setAttribute(
      "aria-label",
      `3D view of ${title}. Drag to orbit, scroll to zoom.`
    );
    host.append(renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotateSpeed = 2.4;
    const home: ModelView = { position: [0, 0, 3], target: [0, 0, 0] };
    rig.current = { camera, controls, home };
    const resize = () => {
      const width = host.clientWidth || 1,
        height = host.clientHeight || 1;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    renderer.setAnimationLoop(() => {
      const now = performance.now();
      rig.current?.mixer?.update((now - previous) / 1000);
      previous = now;
      controls.update();
      renderer.render(scene, camera);
    });
    void (async () => {
      try {
        const response = await fetch(url, {
          credentials: mediaCrossOrigin(url) ? "include" : "omit",
          signal: abort.signal
        });
        if (!response.ok) throw new Error("The model file could not be loaded.");
        const loader = new GLTFLoader();
        loader.setMeshoptDecoder(MeshoptDecoder);
        const model = await loader.parseAsync(await response.arrayBuffer(), "");
        if (abort.signal.aborted) return;
        const root = model.scene,
          box = new Box3().setFromObject(root),
          size = box.getSize(new Vector3()),
          center = box.getCenter(new Vector3()),
          radius = Math.max(size.x, size.y, size.z, 0.001);
        scene.add(root);
        const distance = (radius / (2 * Math.tan((camera.fov * Math.PI) / 360))) * 1.6;
        home.target = [center.x, center.y, center.z];
        home.position = [
          center.x + distance * 0.6,
          center.y + distance * 0.35,
          center.z + distance
        ];
        camera.near = radius / 100;
        camera.far = radius * 100;
        camera.updateProjectionMatrix();
        camera.position.set(...home.position);
        controls.target.set(...home.target);
        let triangles = 0,
          meshes = 0;
        const materials = new Set<unknown>();
        root.traverse(node => {
          if (!(node instanceof Mesh)) return;
          meshes++;
          const geometry = node.geometry;
          triangles +=
            (geometry.index ? geometry.index.count : geometry.attributes.position?.count || 0) / 3;
          for (const material of Array.isArray(node.material) ? node.material : [node.material])
            materials.add(material);
        });
        rig.current = {
          camera,
          controls,
          home,
          root,
          mixer: model.animations.length ? new AnimationMixer(root) : undefined
        };
        setStats({
          triangles: Math.round(triangles),
          meshes,
          materials: materials.size,
          clips: model.animations
        });
      } catch (error) {
        if (!abort.signal.aborted) reportFailure.current(modelLoadMessage(error));
      }
    })();
    return () => {
      abort.abort();
      observer.disconnect();
      renderer.setAnimationLoop(null);
      controls.dispose();
      if (rig.current?.root) disposeAll(rig.current.root);
      scene.environment?.dispose();
      environment.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      rig.current = undefined;
    };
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
        {stats
          ? `${stats.triangles.toLocaleString()} triangles · ${stats.meshes.toLocaleString()} ${stats.meshes === 1 ? "mesh" : "meshes"} · ${stats.materials.toLocaleString()} ${stats.materials === 1 ? "material" : "materials"}${stats.clips.length ? ` · ${stats.clips.length} ${stats.clips.length === 1 ? "animation" : "animations"}` : ""}`
          : "Loading Model…"}
      </p>
    </div>
  );
}
