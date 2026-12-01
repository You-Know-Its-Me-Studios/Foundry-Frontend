import { useEffect, useRef, useState } from "react";
import {
  AnimationMixer,
  Box3,
  Line,
  LoadingManager,
  Mesh,
  PMREMGenerator,
  PerspectiveCamera,
  Points,
  Scene,
  Texture,
  Vector3,
  WebGLRenderer,
  type AnimationClip,
  type Material,
  type Object3D
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { ArrowCounterClockwise, Pause, Play } from "@/components/icons";
import { mediaCrossOrigin } from "../services/mediaPresentation";
import "./InteractiveAssetPreview.css";

type ModelStats = {
  triangles: number;
  meshes: number;
  materials: number;
  clips: AnimationClip[];
};

type Backdrop = "studio" | "dark" | "light";

const ALLOWED_DATA_URI =
  /^data:(?:application\/(?:octet-stream|gltf-buffer)|image\/(?:png|jpeg|webp|gif))(?:;|,)/i;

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

function disposeSceneObject(root: Object3D) {
  root.traverse(node => {
    if (!(node instanceof Mesh || node instanceof Line || node instanceof Points)) return;
    node.geometry?.dispose();
    const list = Array.isArray(node.material) ? node.material : [node.material];
    for (const mat of list) {
      if (!mat) continue;
      for (const value of Object.values(mat)) if (value instanceof Texture) value.dispose();
      mat.dispose();
    }
  });
}

function applyWireframeMode(root: Object3D, enabled: boolean) {
  root.traverse(node => {
    if (!(node instanceof Mesh)) return;
    const list: Material[] = Array.isArray(node.material) ? node.material : [node.material];
    for (const mat of list) {
      if (mat && "wireframe" in mat)
        (mat as Material & { wireframe: boolean }).wireframe = enabled;
    }
  });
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
  const rigRef = useRef<{
    camera: PerspectiveCamera;
    controls: OrbitControls;
    home: { position: [number, number, number]; target: [number, number, number] };
    mixer?: AnimationMixer;
    root?: Object3D;
  }>(undefined);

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

    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setError("3D preview needs WebGL, which is unavailable in this browser.");
      return;
    }

    const scene = new Scene();
    const camera = new PerspectiveCamera(40, 1, 0.01, 1000);
    const controls = new OrbitControls(camera, renderer.domElement);
    const pmrem = new PMREMGenerator(renderer);
    const roomEnvironment = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnvironment, 0.04);
    roomEnvironment.dispose();
    const abort = new AbortController();
    let previous = performance.now();
    let disposed = false;

    const cleanup = () => {
      if (disposed) return;
      disposed = true;
      abort.abort();
      observer.disconnect();
      renderer.setAnimationLoop(null);
      controls.dispose();
      if (rigRef.current?.root) disposeSceneObject(rigRef.current.root);
      scene.environment = null;
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      rigRef.current = undefined;
    };

    scene.environment = envTarget.texture;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.setAttribute("role", "img");
    renderer.domElement.setAttribute(
      "aria-label",
      `Interactive 3D preview of ${title}. Drag to orbit, scroll to zoom.`
    );
    host.appendChild(renderer.domElement);

    controls.enableDamping = true;
    controls.autoRotateSpeed = 2.2;
    const home = {
      position: [0, 0, 3] as [number, number, number],
      target: [0, 0, 0] as [number, number, number]
    };
    rigRef.current = { camera, controls, home };

    const resize = () => {
      const width = host.clientWidth || 1;
      const height = host.clientHeight || 1;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    renderer.setAnimationLoop(() => {
      const now = performance.now();
      rigRef.current?.mixer?.update((now - previous) / 1000);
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
        if (!response.ok) throw new Error("The 3D model could not be loaded.");
        const sameOriginBlobPrefix =
          typeof window !== "undefined" ? `blob:${window.location.origin}/` : "";
        let blockedExternal = false;
        const manager = new LoadingManager();
        manager.setURLModifier(resourceUrl => {
          if (
            ALLOWED_DATA_URI.test(resourceUrl) ||
            (sameOriginBlobPrefix && resourceUrl.startsWith(sameOriginBlobPrefix))
          ) {
            return resourceUrl;
          }
          blockedExternal = true;
          throw new Error("External glTF file references are blocked in browser preview.");
        });
        const loader = new GLTFLoader(manager);
        loader.setMeshoptDecoder(MeshoptDecoder);
        const model = await loader.parseAsync(await response.arrayBuffer(), "");
        if (abort.signal.aborted) {
          disposeSceneObject(model.scene);
          return;
        }
        if (blockedExternal) {
          disposeSceneObject(model.scene);
          throw new Error("External glTF file references are blocked in browser preview.");
        }

        const root = model.scene;
        const box = new Box3().setFromObject(root);
        scene.add(root);

        if (!box.isEmpty()) {
          const size = box.getSize(new Vector3());
          const center = box.getCenter(new Vector3());
          const radius = Math.max(size.x, size.y, size.z, 0.001);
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
        }
        camera.position.set(...home.position);
        controls.target.set(...home.target);

        let triangles = 0;
        let meshes = 0;
        const materials = new Set<unknown>();
        root.traverse(node => {
          if (!(node instanceof Mesh)) return;
          meshes++;
          const geometry = node.geometry;
          triangles +=
            (geometry.index ? geometry.index.count : geometry.attributes.position?.count || 0) / 3;
          for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
            if (material) materials.add(material);
          }
        });

        rigRef.current = {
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
      } catch (err) {
        if (!abort.signal.aborted) {
          cleanup();
          setError(friendlyModelError(err));
        }
      }
    })();

    return cleanup;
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
              ? `${stats.triangles.toLocaleString()} triangles · ${stats.meshes.toLocaleString()} ${stats.meshes === 1 ? "mesh" : "meshes"} · ${stats.materials.toLocaleString()} ${stats.materials === 1 ? "material" : "materials"}${stats.clips.length ? ` · ${stats.clips.length} ${stats.clips.length === 1 ? "animation" : "animations"}` : ""} · Drag to orbit, scroll to zoom`
              : "Loading 3D model…"}
          </p>
        </>
      )}
    </>
  );
}
