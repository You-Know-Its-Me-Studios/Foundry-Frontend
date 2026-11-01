import * as THREE from "three";
import { stages, type StageIndex } from "../stages";
import {
  DUST,
  SEGMENTS,
  STRANDS,
  makeProfile,
  seededRandom,
  wallRadius,
} from "./profile";
import {
  ribbonVertex,
  ribbonFragment,
  dustVertex,
  dustFragment,
  screenVertex,
  downsampleFragment,
  blurFragment,
  compositeFragment,
} from "./shaders";

export type Vortex = {
  select: (stage: StageIndex) => void;
  pause: (value: boolean) => void;
  dispose: () => void;
};
type Options = {
  surface: HTMLElement;
  labelElements: readonly (HTMLElement | null)[];
  project: (points: Float32Array) => void;
  ready: () => void;
  unavailable: () => void;
};

/** Home-only renderer. React owns content/controls; this module owns the GPU and animation clock. */
export function createVortex(mount: HTMLElement, options: Options): Vortex {
  const canvas = document.createElement("canvas");
  canvas.className = "foundry-vortex-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    powerPreference: "high-performance",
  });
  if (!context) throw new Error("WebGL2 is unavailable.");
  const renderer = new THREE.WebGLRenderer({
    canvas,
    context,
    antialias: false,
    alpha: false,
  });
  mount.append(canvas);
  const resources: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(resource: T) => {
    resources.push(resource);
    return resource;
  };
  const cleanups: (() => void)[] = [];
  let released = false;
  function release() {
    if (released) return;
    released = true;
    for (const cleanup of cleanups) cleanup();
    for (const resource of resources) resource.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }
  try {
    const camera = new THREE.PerspectiveCamera(26, 1, 0.01, 20);
    camera.position.set(0, 0.64, 3.2);
    camera.lookAt(0, 0.46, 0);
    const scene = new THREE.Scene(),
      screen = new THREE.Scene(),
      screenCamera = new THREE.Camera();
    const random = seededRandom(8291),
      profile = makeProfile();
    function texture(data: Float32Array, width: number) {
      const value = keep(
        new THREE.DataTexture(
          data,
          width,
          1,
          THREE.RGBAFormat,
          THREE.FloatType,
        ),
      );
      value.minFilter = value.magFilter = THREE.NearestFilter;
      value.generateMipmaps = false;
      value.needsUpdate = true;
      return value;
    }
    const path = texture(profile.path, SEGMENTS + 1),
      travel = texture(profile.travel, 1024);
    const pulses = Array.from(
      { length: 6 },
      () => new THREE.Vector4(0, -100, 0, 0),
    );
    const uniforms = {
      uPath: { value: path },
      uTravel: { value: travel },
      uTime: { value: 0 },
      uFocus: { value: stages[0].height as number },
      uPixelRatio: { value: 1 },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uOffset: { value: new THREE.Vector2(0.34, 0) },
      uPointer: { value: new THREE.Vector3(0, 0.5, 0) },
      uPulses: { value: pulses },
    };
    const geometry = keep(new THREE.BufferGeometry()),
      vertices = STRANDS * (SEGMENTS + 1) * 2;
    const samples = new Float32Array(vertices * 3),
      seeds = new Float32Array(vertices * 2),
      indices = new Uint32Array(STRANDS * SEGMENTS * 6);
    for (let strand = 0; strand < STRANDS; strand++) {
      const phase = (strand / STRANDS) * Math.PI * 2 + (random() - 0.5) * 0.035,
        seed = random();
      for (let segment = 0; segment <= SEGMENTS; segment++) {
        const vertex = (strand * (SEGMENTS + 1) + segment) * 2;
        samples.set([segment, -1, strand, segment, 1, strand], vertex * 3);
        seeds.set([phase, seed, phase, seed], vertex * 2);
        if (segment < SEGMENTS)
          indices.set(
            [
              vertex,
              vertex + 2,
              vertex + 1,
              vertex + 1,
              vertex + 2,
              vertex + 3,
            ],
            (strand * SEGMENTS + segment) * 6,
          );
      }
    }
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(vertices * 3), 3),
    );
    geometry.setAttribute("aSample", new THREE.BufferAttribute(samples, 3));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 2));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    const luminous: THREE.ShaderMaterialParameters = {
      glslVersion: THREE.GLSL3,
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
    };
    const lines = new THREE.Mesh(
      geometry,
      keep(
        new THREE.ShaderMaterial({
          ...luminous,
          vertexShader: ribbonVertex,
          fragmentShader: ribbonFragment,
        }),
      ),
    );
    lines.frustumCulled = false;
    scene.add(lines);
    const dustGeometry = keep(new THREE.BufferGeometry()),
      dustSeeds = new Float32Array(DUST * 4);
    for (let index = 0; index < DUST; index++)
      dustSeeds.set([random(), random(), random(), random()], index * 4);
    dustGeometry.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(DUST * 3), 3),
    );
    dustGeometry.setAttribute("aDust", new THREE.BufferAttribute(dustSeeds, 4));
    const dust = new THREE.Points(
      dustGeometry,
      keep(
        new THREE.ShaderMaterial({
          ...luminous,
          vertexShader: dustVertex,
          fragmentShader: dustFragment,
        }),
      ),
    );
    dust.frustumCulled = false;
    scene.add(dust);

    const targetType = renderer.extensions.has("EXT_color_buffer_float")
      ? THREE.HalfFloatType
      : THREE.UnsignedByteType;
    const target = () =>
      keep(
        new THREE.WebGLRenderTarget(1, 1, {
          type: targetType,
          depthBuffer: false,
          stencilBuffer: false,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          generateMipmaps: false,
        }),
      );
    const source = target(),
      levels = Array.from({ length: 4 }, target),
      scratch = Array.from({ length: 4 }, target);
    const down = keep(
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: screenVertex,
        fragmentShader: downsampleFragment,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uSource: { value: source.texture },
          uTexel: { value: new THREE.Vector2() },
        },
      }),
    );
    const blur = keep(
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: screenVertex,
        fragmentShader: blurFragment,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uSource: { value: source.texture },
          uDirection: { value: new THREE.Vector2() },
        },
      }),
    );
    const composite = keep(
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: screenVertex,
        fragmentShader: compositeFragment,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uScene: { value: source.texture },
          uBloom0: { value: levels[0].texture },
          uBloom1: { value: levels[1].texture },
          uBloom2: { value: levels[2].texture },
          uBloom3: { value: levels[3].texture },
        },
      }),
    );
    const quad = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), composite);
    quad.frustumCulled = false;
    screen.add(quad);
    renderer.setClearColor(0x000000, 1);
    renderer.autoClear = true;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)"),
      compact = window.matchMedia("(max-width: 759px)"),
      pointerGoal = new THREE.Vector3(0, 0.5, 0);
    const raycaster = new THREE.Raycaster(),
      pointerNdc = new THREE.Vector2(),
      pointerWorld = new THREE.Vector3(),
      plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const projected = new THREE.Vector3(),
      anchors = new Float32Array(8);
    let width = 1,
      height = 1,
      selected: StageIndex = 0,
      inView = false,
      paused = false,
      disposed = false,
      failed = false;
    let frame = 0,
      previousTime = 0,
      elapsed = 0,
      pulseIndex = 0,
      announcedReady = false;
    cleanups.push(() => {
      disposed = true;
      cancelAnimationFrame(frame);
    });
    const canRun = () => !disposed && !failed && inView && !document.hidden;
    function fail() {
      if (!failed && !disposed) {
        failed = true;
        cancelAnimationFrame(frame);
        frame = 0;
        options.unavailable();
      }
    }
    renderer.debug.onShaderError = fail;
    function render() {
      if (!canRun()) return;
      try {
        renderer.setRenderTarget(source);
        renderer.render(scene, camera);
        let previous = source;
        for (let level = 0; level < levels.length; level++) {
          down.uniforms.uSource.value = previous.texture;
          down.uniforms.uTexel.value.set(
            1 / previous.width,
            1 / previous.height,
          );
          quad.material = down;
          renderer.setRenderTarget(levels[level]);
          renderer.render(screen, screenCamera);
          blur.uniforms.uSource.value = levels[level].texture;
          blur.uniforms.uDirection.value.set(1 / levels[level].width, 0);
          quad.material = blur;
          renderer.setRenderTarget(scratch[level]);
          renderer.render(screen, screenCamera);
          blur.uniforms.uSource.value = scratch[level].texture;
          blur.uniforms.uDirection.value.set(0, 1 / levels[level].height);
          renderer.setRenderTarget(levels[level]);
          renderer.render(screen, screenCamera);
          previous = levels[level];
        }
        quad.material = composite;
        renderer.setRenderTarget(null);
        renderer.render(screen, screenCamera);
        if (!announcedReady && !failed) {
          announcedReady = true;
          options.ready();
        }
      } catch {
        fail();
      }
    }
    function tick(now: number) {
      frame = 0;
      if (!canRun()) return;
      const delta = previousTime
        ? Math.min((now - previousTime) / 1000, 0.05)
        : 0;
      previousTime = now;
      elapsed += delta;
      uniforms.uTime.value = elapsed;
      const blend = 1 - Math.exp(-delta * 7);
      uniforms.uFocus.value +=
        (stages[selected].height - uniforms.uFocus.value) * blend;
      uniforms.uPointer.value.lerp(pointerGoal, blend);
      render();
      if (canRun() && !motion.matches && !paused)
        frame = requestAnimationFrame(tick);
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = 0;
      previousTime = 0;
      if (!canRun()) return;
      if (motion.matches || paused) {
        uniforms.uFocus.value = stages[selected].height;
        uniforms.uPointer.value.z = 0;
        render();
      } else frame = requestAnimationFrame(tick);
    }
    function resize() {
      if (disposed) return;
      width = Math.max(1, mount.clientWidth);
      height = Math.max(1, mount.clientHeight);
      const mobile = compact.matches,
        ratio = Math.min(
          window.devicePixelRatio || 1,
          mobile ? 1 : 1.5,
          Math.sqrt(2600000 / (width * height)),
        );
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      uniforms.uResolution.value.set(
        Math.round(width * ratio),
        Math.round(height * ratio),
      );
      uniforms.uPixelRatio.value = ratio;
      uniforms.uOffset.value.set(mobile ? 0 : 0.34, mobile ? -0.02 : 0);
      camera.fov = mobile ? 32 : 26;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      if (!mobile) {
        const labelWidth = Math.max(
          0,
          ...options.labelElements.map((element) => element?.offsetWidth || 0),
        );
        projected
          .set(wallRadius(stages[0].height), stages[0].height, 0.025)
          .project(camera);
        uniforms.uOffset.value.x = Math.min(
          0.34,
          ((width - labelWidth - 44) / width) * 2 - 1 - projected.x,
        );
      }
      source.setSize(Math.round(width * ratio), Math.round(height * ratio));
      for (let level = 0; level < levels.length; level++) {
        const divisor = 2 ** (level + 1);
        const w = Math.max(1, Math.round(source.width / divisor)),
          h = Math.max(1, Math.round(source.height / divisor));
        levels[level].setSize(w, h);
        scratch[level].setSize(w, h);
      }
      for (let stage = 0; stage < stages.length; stage++) {
        projected
          .set(wallRadius(stages[stage].height), stages[stage].height, 0.025)
          .project(camera);
        anchors[stage * 2] =
          ((projected.x + uniforms.uOffset.value.x + 1) / 2) * width + 20;
        anchors[stage * 2 + 1] =
          ((1 - projected.y - uniforms.uOffset.value.y) / 2) * height;
      }
      options.project(anchors);
      schedule();
    }
    function point(event: PointerEvent) {
      if (motion.matches || paused || event.pointerType === "touch") return;
      const bounds = mount.getBoundingClientRect(),
        x = event.clientX - bounds.left,
        y = event.clientY - bounds.top;
      if (
        x < 0 ||
        x > width ||
        y < 0 ||
        y > height ||
        (!compact.matches && x < width * 0.36)
      ) {
        pointerGoal.z = 0;
        return;
      }
      pointerNdc.set(
        (x / width) * 2 - 1 - uniforms.uOffset.value.x,
        1 - (y / height) * 2 - uniforms.uOffset.value.y,
      );
      raycaster.setFromCamera(pointerNdc, camera);
      if (raycaster.ray.intersectPlane(plane, pointerWorld))
        pointerGoal.set(
          pointerWorld.x,
          THREE.MathUtils.clamp(pointerWorld.y, 0, 1),
          1,
        );
    }
    function leave() {
      pointerGoal.z = 0;
    }
    function click(event: PointerEvent) {
      if (
        !canRun() ||
        motion.matches ||
        paused ||
        (event.target as Element).closest("button,a,input")
      )
        return;
      point(event);
      if (!pointerGoal.z || event.pointerType === "touch") return;
      pulses[pulseIndex].set(pointerGoal.y, elapsed, 0.9, 0);
      pulseIndex = (pulseIndex + 1) % pulses.length;
    }
    function contextLost(event: Event) {
      event.preventDefault();
      fail();
    }
    const resizeObserver = new ResizeObserver(resize),
      visibility = new IntersectionObserver((entries) => {
        inView = entries[0]?.isIntersecting || false;
        schedule();
      });
    cleanups.push(() => {
      resizeObserver.disconnect();
      visibility.disconnect();
    });
    resizeObserver.observe(mount);
    options.labelElements.forEach((element) => {
      if (element) resizeObserver.observe(element);
    });
    visibility.observe(mount);
    document.addEventListener("visibilitychange", schedule);
    motion.addEventListener("change", schedule);
    options.surface.addEventListener("pointermove", point, { passive: true });
    options.surface.addEventListener("pointerleave", leave);
    options.surface.addEventListener("pointerdown", click);
    canvas.addEventListener("webglcontextlost", contextLost);
    cleanups.push(() => {
      document.removeEventListener("visibilitychange", schedule);
      motion.removeEventListener("change", schedule);
      options.surface.removeEventListener("pointermove", point);
      options.surface.removeEventListener("pointerleave", leave);
      options.surface.removeEventListener("pointerdown", click);
      canvas.removeEventListener("webglcontextlost", contextLost);
    });
    resize();
    return {
      select(stage) {
        selected = stage;
        if (motion.matches || paused) schedule();
      },
      pause(value) {
        paused = value;
        schedule();
      },
      dispose: release,
    };
  } catch (error) {
    release();
    throw error;
  }
}
