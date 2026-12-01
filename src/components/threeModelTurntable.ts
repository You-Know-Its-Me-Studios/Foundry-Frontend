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
import { mediaCrossOrigin } from "../services/mediaPresentation";

export type ModelView = { position: [number, number, number]; target: [number, number, number] };

export type ModelStats = {
  triangles: number;
  meshes: number;
  materials: number;
  clips: AnimationClip[];
};

export type ModelTurntableRig = {
  camera: PerspectiveCamera;
  controls: OrbitControls;
  home: ModelView;
  mixer?: AnimationMixer;
  root?: Object3D;
};

const ALLOWED_DATA_URI =
  /^data:(?:application\/(?:octet-stream|gltf-buffer)|image\/(?:png|jpeg|webp|gif))(?:;|,)/i;

export function disposeSceneObject(root: Object3D) {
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

export function applyWireframeMode(root: Object3D, enabled: boolean) {
  root.traverse(node => {
    if (!(node instanceof Mesh)) return;
    const list: Material[] = Array.isArray(node.material) ? node.material : [node.material];
    for (const mat of list) {
      if (mat && "wireframe" in mat)
        (mat as Material & { wireframe: boolean }).wireframe = enabled;
    }
  });
}

export function formatModelStats(stats: ModelStats) {
  return `${stats.triangles.toLocaleString()} triangles · ${stats.meshes.toLocaleString()} ${stats.meshes === 1 ? "mesh" : "meshes"} · ${stats.materials.toLocaleString()} ${stats.materials === 1 ? "material" : "materials"}${stats.clips.length ? ` · ${stats.clips.length} ${stats.clips.length === 1 ? "animation" : "animations"}` : ""}`;
}

export function mountThreeModelTurntable(options: {
  host: HTMLDivElement;
  url: string;
  ariaLabel: string;
  autoRotateSpeed?: number;
  webglUnavailableMessage: string;
  formatError: (error: unknown) => string;
  onRigChange: (rig: ModelTurntableRig | undefined) => void;
  onStats: (stats: ModelStats) => void;
  onError: (message: string) => void;
}): () => void {
  const {
    host,
    url,
    ariaLabel,
    autoRotateSpeed = 2.2,
    webglUnavailableMessage,
    formatError,
    onRigChange,
    onStats,
    onError
  } = options;

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    onError(webglUnavailableMessage);
    return () => {};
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
  let rig: ModelTurntableRig | undefined;

  const setRig = (next: ModelTurntableRig | undefined) => {
    rig = next;
    onRigChange(next);
  };

  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    abort.abort();
    observer.disconnect();
    renderer.setAnimationLoop(null);
    controls.dispose();
    if (rig?.root) disposeSceneObject(rig.root);
    scene.environment = null;
    envTarget.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    setRig(undefined);
  };

  scene.environment = envTarget.texture;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.setAttribute("role", "img");
  renderer.domElement.setAttribute("aria-label", ariaLabel);
  host.appendChild(renderer.domElement);

  controls.enableDamping = true;
  controls.autoRotateSpeed = autoRotateSpeed;
  const home: ModelView = { position: [0, 0, 3], target: [0, 0, 0] };
  setRig({ camera, controls, home });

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
    rig?.mixer?.update((now - previous) / 1000);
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

      setRig({
        camera,
        controls,
        home,
        root,
        mixer: model.animations.length ? new AnimationMixer(root) : undefined
      });
      onStats({
        triangles: Math.round(triangles),
        meshes,
        materials: materials.size,
        clips: model.animations
      });
    } catch (error) {
      if (!abort.signal.aborted) {
        cleanup();
        onError(formatError(error));
      }
    }
  })();

  return cleanup;
}
