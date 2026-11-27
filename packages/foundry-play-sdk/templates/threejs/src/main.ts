import * as THREE from "three";
import { FoundryPlay } from "@foundry-play/sdk";

async function start() {
  const sdk = await FoundryPlay.init();
  const hints = sdk.system.getHints();

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, hints.maxDpr));
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0a1a);
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.z = 3.2;

  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0xc6ff2e, roughness: 0.35 }),
  );
  scene.add(cube);
  const light = new THREE.DirectionalLight(0xffffff, 2.2);
  light.position.set(2, 3, 4);
  scene.add(light, new THREE.AmbientLight(0xb9a5f2, 0.8));

  const resize = () => {
    camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  new ResizeObserver(resize).observe(document.body);

  let paused = false;
  let rafId = 0;
  let last = performance.now();
  const loop = (now: number) => {
    if (paused) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    cube.rotation.x += dt * 0.8;
    cube.rotation.y += dt * 1.1;
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(loop);
  };

  sdk.lifecycle.onPause(() => {
    paused = true;
    cancelAnimationFrame(rafId);
    void sdk.saves.flush();
  });
  sdk.lifecycle.onResume(() => {
    if (!paused) return;
    paused = false;
    last = performance.now();
    rafId = requestAnimationFrame(loop);
  });

  sdk.lifecycle.ready();
  sdk.lifecycle.gameplayStart();
  rafId = requestAnimationFrame(loop);
}

void start();
