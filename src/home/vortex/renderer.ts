import * as THREE from "three";
import type { StageIndex } from "../stages";
import {
  DUST,
  FLOOR_STRANDS,
  SEGMENTS,
  STRANDS,
  TOP,
  WALL_DUST,
  makeProfile,
  seededRandom,
  wallRadius,
} from "./profile";
import { createStrandLighting } from "./lighting";
import {
  desktopVortexOffset,
  vortexFraming,
  vortexMobileQuery,
} from "./framing";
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
  dispose: () => void;
};
type Options = {
  surface: HTMLElement;
  connectors: readonly (HTMLElement | null)[];
  onStage: (stage: StageIndex) => void;
  ready: (canvas: HTMLCanvasElement) => void;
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
    const camera = new THREE.PerspectiveCamera(
      vortexFraming.desktopFov,
      1,
      0.01,
      20,
    );
    camera.position.set(...vortexFraming.position);
    camera.lookAt(...vortexFraming.target);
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
    const floorPath = texture(profile.floor.path, SEGMENTS + 1);
    const wallPath = texture(profile.wall.path, SEGMENTS + 1);
    const floorTravel = texture(profile.floor.travel, 1024);
    const wallTravel = texture(profile.wall.travel, 1024);
    const floorPhases = new Float32Array(FLOOR_STRANDS);
    const floorSeeds = new Float32Array(FLOOR_STRANDS);
    for (let strand = 0; strand < FLOOR_STRANDS; strand++) {
      floorPhases[strand] =
        (strand / FLOOR_STRANDS) * Math.PI * 2 + (random() - 0.5) * 0.035;
      floorSeeds[strand] = random();
    }
    const wallRandom = seededRandom(11);
    const wallPhases = new Float32Array(STRANDS),
      wallSeeds = new Float32Array(STRANDS);
    const wallRadii = new Float32Array(STRANDS),
      wallPitches = new Float32Array(STRANDS);
    for (let strand = 0; strand < STRANDS; strand++) {
      wallPhases[strand] =
        (strand / STRANDS) * Math.PI * 2 +
        (((wallRandom() - 0.5) * Math.PI * 2) / STRANDS) * 0.8;
      wallRadii[strand] = (wallRandom() - 0.5) * 0.06;
      wallPitches[strand] = (wallRandom() - 0.5) * 0.08;
      wallSeeds[strand] = wallRandom();
    }
    const lighting = createStrandLighting(wallPhases, wallSeeds);
    keep(lighting.texture);
    const pulses = Array.from(
      { length: 6 },
      () => new THREE.Vector4(0, -100, 0, 0),
    );
    const uniforms = {
      uTime: { value: 0 },
      uLightHead: { value: 0 },
      uFocus: { value: new THREE.Vector4() },
      uBandHeights: { value: new THREE.Vector4() },
      uBandWidths: { value: new THREE.Vector4(0.03, 0.03, 0.03, 0.03) },
      uBandEnabled: { value: 0 },
      uWallHover: { value: 0 },
      uWallStretch: { value: 1 },
      uPixelRatio: { value: 1 },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uOffset: { value: new THREE.Vector2(0.34, 0) },
      uPointer: { value: new THREE.Vector3(0, 0.5, 0) },
      uPulses: { value: pulses },
    };
    const luminous: THREE.ShaderMaterialParameters = {
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
    };
    function ribbons(floor: boolean) {
      const count = floor ? FLOOR_STRANDS : STRANDS,
        segments = floor ? profile.floor.segments : SEGMENTS;
      const vertices = count * (segments + 1) * 2;
      const samples = new Float32Array(vertices * 3),
        seeds = new Float32Array(vertices * 4);
      const indices = new Uint32Array(count * segments * 6);
      for (let strand = 0; strand < count; strand++) {
        const phase = floor ? floorPhases[strand] : wallPhases[strand];
        const seed = floor ? floorSeeds[strand] : wallSeeds[strand];
        const radius = floor ? 0 : wallRadii[strand],
          pitch = floor ? 0 : wallPitches[strand];
        for (let segment = 0; segment <= segments; segment++) {
          const vertex = (strand * (segments + 1) + segment) * 2;
          samples.set([segment, -1, strand, segment, 1, strand], vertex * 3);
          seeds.set(
            [phase, seed, radius, pitch, phase, seed, radius, pitch],
            vertex * 4,
          );
          if (segment < segments)
            indices.set(
              [
                vertex,
                vertex + 2,
                vertex + 1,
                vertex + 1,
                vertex + 2,
                vertex + 3,
              ],
              (strand * segments + segment) * 6,
            );
        }
      }
      const geometry = keep(new THREE.BufferGeometry());
      geometry.setAttribute(
        "position",
        new THREE.BufferAttribute(new Float32Array(vertices * 3), 3),
      );
      geometry.setAttribute("aSample", new THREE.BufferAttribute(samples, 3));
      geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));
      geometry.setIndex(new THREE.BufferAttribute(indices, 1));
      const mesh = new THREE.Mesh(
        geometry,
        keep(
          new THREE.ShaderMaterial({
            ...luminous,
            uniforms: {
              ...uniforms,
              uFloor: { value: floor ? 1 : 0 },
              uPath: { value: floor ? floorPath : wallPath },
              uLight: { value: lighting.texture },
            },
            vertexShader: ribbonVertex,
            fragmentShader: ribbonFragment,
          }),
        ),
      );
      mesh.frustumCulled = false;
      scene.add(mesh);
    }
    ribbons(true);
    ribbons(false);
    let wallDustSeeds: Float32Array | undefined,
      wallDepartures: THREE.BufferAttribute | undefined;
    function particles(floor: boolean) {
      // Keep both populations independent of changes to the disc's inner radius.
      const count = floor ? DUST : WALL_DUST;
      const seeds = new Float32Array(count * 4),
        next = floor ? random : seededRandom(29);
      const departures = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        seeds.set([next(), next(), next(), next()], i * 4);
        departures[i * 3] = -100;
      }
      const geometry = keep(new THREE.BufferGeometry());
      geometry.setAttribute(
        "position",
        new THREE.BufferAttribute(new Float32Array(count * 3), 3),
      );
      geometry.setAttribute("aDust", new THREE.BufferAttribute(seeds, 4));
      const departureAttribute = new THREE.BufferAttribute(departures, 3);
      geometry.setAttribute("aDeparture", departureAttribute);
      if (!floor) {
        departureAttribute.setUsage(THREE.DynamicDrawUsage);
        wallDustSeeds = seeds;
        wallDepartures = departureAttribute;
      }
      const points = new THREE.Points(
        geometry,
        keep(
          new THREE.ShaderMaterial({
            ...luminous,
            uniforms: {
              ...uniforms,
              uFloor: { value: floor ? 1 : 0 },
              uTravel: { value: floor ? floorTravel : wallTravel },
            },
            vertexShader: dustVertex,
            fragmentShader: dustFragment,
          }),
        ),
      );
      points.frustumCulled = false;
      scene.add(points);
    }
    particles(true);
    particles(false);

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
      compact = window.matchMedia(vortexMobileQuery),
      pointerGoal = new THREE.Vector3(0, 0.5, 0);
    const raycaster = new THREE.Raycaster(),
      pointerNdc = new THREE.Vector2(),
      pointerWorld = new THREE.Vector3(),
      plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    let width = 0,
      height = 0,
      pixelRatio = 0,
      viewportWidth = 0,
      mobileLayout: boolean | undefined,
      wallHoverGoal = 0,
      selected: StageIndex = 0,
      inView = false,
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
      if (disposed || failed || !width || !height) return;
      if (context!.isContextLost()) {
        fail();
        return;
      }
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
        if (context!.isContextLost()) {
          fail();
          return;
        }
        if (!announcedReady && !failed) {
          announcedReady = true;
          options.ready(canvas);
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
      uniforms.uLightHead.value = lighting.advance(delta, elapsed);
      for (let stage = 1; stage < 4; stage++) {
        const weight = uniforms.uFocus.value.getComponent(stage);
        uniforms.uFocus.value.setComponent(
          stage,
          weight +
            ((selected === stage ? 1 : 0) - weight) *
              (1 - Math.exp(-delta / 0.28)),
        );
      }
      uniforms.uPointer.value.lerp(pointerGoal, blend);
      uniforms.uWallHover.value +=
        (wallHoverGoal - uniforms.uWallHover.value) * blend;
      releaseHoveredParticles();
      render();
      if (canRun() && !motion.matches) frame = requestAnimationFrame(tick);
    }
    function releaseHoveredParticles() {
      if (
        !wallDustSeeds ||
        !wallDepartures ||
        !pointerGoal.z ||
        wallHoverGoal <= 0.01 ||
        uniforms.uWallHover.value <= 0.01
      )
        return;
      const departures = wallDepartures.array,
        path = profile.wall.travel;
      let changed = false;
      for (let i = 0; i < WALL_DUST; i++) {
        const seed = i * 4,
          entry = i * 3,
          lifetime = 2.2 + wallDustSeeds[seed + 3] * 1.6;
        if (elapsed - departures[entry] < lifetime + 0.25) continue;
        const progress =
            wallDustSeeds[seed] -
            elapsed * 0.055 * (0.25 + 0.2 * wallDustSeeds[seed + 2]),
          t = progress - Math.floor(progress),
          at = t * 1023,
          low = Math.floor(at),
          fraction = at - low;
        const sourceHeight =
          (path[low * 4 + 1] +
            (path[Math.min(low + 1, 1023) * 4 + 1] - path[low * 4 + 1]) *
              fraction) *
          uniforms.uWallStretch.value;
        if (
          Math.abs(sourceHeight - uniforms.uPointer.value.y) > 0.065 ||
          sourceHeight <= 0.04
        )
          continue;
        // Capture the existing wall deformation at departure. Released particles
        // then finish their own flight instead of chasing or retracting with the pointer.
        let swell =
          0.15 *
          uniforms.uWallHover.value *
          Math.exp(
            -Math.pow((sourceHeight - uniforms.uPointer.value.y) / 0.17, 2),
          );
        for (const pulse of pulses) {
          const age = elapsed - pulse.y;
          if (age >= 0 && age < 7) {
            const q = (sourceHeight - pulse.x - 0.3 * age) / 0.2;
            swell +=
              0.15 *
              pulse.z *
              THREE.MathUtils.smoothstep(age, 0, 0.45) *
              Math.exp(-age / 1.8) *
              Math.exp(-q * q);
          }
        }
        departures[entry] = elapsed;
        departures[entry + 1] = t;
        departures[entry + 2] =
          1 + swell * THREE.MathUtils.smoothstep(sourceHeight, 0.1, 0.2);
        changed = true;
      }
      if (changed) wallDepartures.needsUpdate = true;
    }
    function schedule() {
      if (!canRun()) {
        cancelAnimationFrame(frame);
        frame = 0;
        previousTime = 0;
        return;
      }
      if (motion.matches) {
        cancelAnimationFrame(frame);
        frame = 0;
        previousTime = 0;
        if (wallDepartures) {
          for (let i = 0; i < WALL_DUST; i++)
            wallDepartures.array[i * 3] = -100;
          wallDepartures.needsUpdate = true;
        }
        uniforms.uFocus.value.set(
          0,
          selected === 1 ? 1 : 0,
          selected === 2 ? 1 : 0,
          selected === 3 ? 1 : 0,
        );
        uniforms.uPointer.value.z = 0;
        uniforms.uWallHover.value = 0;
        render();
      } else if (!frame) {
        previousTime = 0;
        frame = requestAnimationFrame(tick);
      }
    }
    function resize() {
      if (disposed || failed) return;
      const nextWidth = mount.clientWidth,
        nextHeight = mount.clientHeight,
        nextViewport = window.innerWidth;
      if (!nextWidth || !nextHeight) return;
      const mobile = compact.matches,
        ratio = Math.min(
          window.devicePixelRatio || 1,
          mobile ? 1 : 1.5,
          Math.sqrt(2600000 / (nextWidth * nextHeight)),
        );
      if (
        width === nextWidth &&
        height === nextHeight &&
        pixelRatio === ratio &&
        viewportWidth === nextViewport &&
        mobileLayout === mobile
      ) {
        alignBands();
        return;
      }
      width = nextWidth;
      height = nextHeight;
      pixelRatio = ratio;
      viewportWidth = nextViewport;
      mobileLayout = mobile;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      renderer.getDrawingBufferSize(uniforms.uResolution.value);
      uniforms.uPixelRatio.value = ratio;
      uniforms.uWallStretch.value = mobile ? vortexFraming.mobileStretch : 1;
      uniforms.uOffset.value.set(
        mobile ? 0 : desktopVortexOffset(width, height, viewportWidth),
        mobile ? vortexFraming.mobileOffsetY : 0,
      );
      camera.fov = mobile ? vortexFraming.mobileFov : vortexFraming.desktopFov;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      source.setSize(
        uniforms.uResolution.value.x,
        uniforms.uResolution.value.y,
      );
      for (let level = 0; level < levels.length; level++) {
        const divisor = 2 ** (level + 1);
        const w = Math.max(1, Math.round(source.width / divisor)),
          h = Math.max(1, Math.round(source.height / divisor));
        levels[level].setSize(w, h);
        scratch[level].setSize(w, h);
      }
      alignBands();
      // Resizing clears the drawing buffer. Fill it at the existing animation
      // time before the browser can paint the resized visible canvas.
      render();
      schedule();
    }
    const bandNdc = new THREE.Vector2(),
      bandPoint = new THREE.Vector3();
    function bandHeight(y: number, bounds: DOMRect) {
      bandNdc.set(
        -uniforms.uOffset.value.x,
        1 - ((y - bounds.top) / bounds.height) * 2 - uniforms.uOffset.value.y,
      );
      raycaster.setFromCamera(bandNdc, camera);
      return raycaster.ray.intersectPlane(plane, bandPoint)
        ? bandPoint.y
        : undefined;
    }
    function alignBands() {
      const bounds = mount.getBoundingClientRect();
      if (!bounds.height) return;
      options.connectors.forEach((connector, index) => {
        if (!connector) return;
        const rect = connector.getBoundingClientRect(),
          center = rect.top + rect.height / 2;
        const height = bandHeight(center, bounds),
          edge = bandHeight(center + 24, bounds);
        if (height !== undefined && edge !== undefined) {
          uniforms.uBandHeights.value.setComponent(index, height);
          uniforms.uBandWidths.value.setComponent(
            index,
            Math.abs(edge - height),
          );
        }
      });
    }
    let alignmentFrame = 0;
    function queueAlignment() {
      if (disposed || failed) return;
      cancelAnimationFrame(alignmentFrame);
      alignmentFrame = requestAnimationFrame(() => {
        if (disposed || failed) return;
        alignBands();
        if (motion.matches) schedule();
      });
    }
    const alignmentObserver = new ResizeObserver(queueAlignment);
    options.connectors.forEach((connector) => {
      if (connector) {
        alignmentObserver.observe(connector);
        if (connector.parentElement?.parentElement)
          alignmentObserver.observe(connector.parentElement.parentElement);
      }
    });
    alignmentObserver.observe(options.surface);
    window.addEventListener("scroll", queueAlignment, {
      passive: true,
      capture: true,
    });
    void document.fonts.ready.then(() => {
      if (!disposed) queueAlignment();
    });
    cleanups.push(() => {
      alignmentObserver.disconnect();
      cancelAnimationFrame(alignmentFrame);
      window.removeEventListener("scroll", queueAlignment, true);
    });
    function point(event: PointerEvent) {
      if (disposed || failed || motion.matches || event.pointerType === "touch")
        return;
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
        leave();
        return;
      }
      pointerNdc.set(
        (x / width) * 2 - 1 - uniforms.uOffset.value.x,
        1 - (y / height) * 2 - uniforms.uOffset.value.y,
      );
      raycaster.setFromCamera(pointerNdc, camera);
      if (raycaster.ray.intersectPlane(plane, pointerWorld)) {
        const wallHeight = pointerWorld.y / uniforms.uWallStretch.value,
          radius = wallRadius(wallHeight) * 1.04;
        // Only the wall's silhouette accepts pointer input. The surrounding disc
        // cannot select a stage or start a pulse, even where it fills the canvas.
        if (
          wallHeight <= 0.025 ||
          wallHeight >= TOP ||
          Math.abs(pointerWorld.x) >= radius
        ) {
          leave();
          return;
        }
        pointerGoal.set(pointerWorld.x, pointerWorld.y, 1);
        wallHoverGoal =
          (1 -
            THREE.MathUtils.smoothstep(
              Math.abs(pointerWorld.x),
              radius * 0.85,
              radius,
            )) *
          THREE.MathUtils.smoothstep(wallHeight, 0.025, 0.09) *
          (1 - THREE.MathUtils.smoothstep(wallHeight, TOP * 0.85, TOP));
        if (wallHoverGoal > 0.5) {
          let nearest: StageIndex = 0;
          for (let index = 1; index < 4; index++) {
            if (
              Math.abs(
                pointerWorld.y -
                  uniforms.uBandHeights.value.getComponent(index),
              ) <
              Math.abs(
                pointerWorld.y -
                  uniforms.uBandHeights.value.getComponent(nearest),
              )
            )
              nearest = index as StageIndex;
          }
          if (nearest !== selected) {
            selectStage(nearest);
            options.onStage(nearest);
          }
        }
      } else leave();
    }
    function leave() {
      pointerGoal.z = 0;
      wallHoverGoal = 0;
    }
    function click(event: PointerEvent) {
      if (
        !canRun() ||
        motion.matches ||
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
        if (disposed || failed) return;
        inView = entries[0]?.isIntersecting || false;
        schedule();
      });
    cleanups.push(() => {
      resizeObserver.disconnect();
      visibility.disconnect();
    });
    resizeObserver.observe(mount);
    visibility.observe(mount);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", schedule);
    motion.addEventListener("change", schedule);
    options.surface.addEventListener("pointermove", point, { passive: true });
    options.surface.addEventListener("pointerleave", leave);
    options.surface.addEventListener("pointerdown", click);
    canvas.addEventListener("webglcontextlost", contextLost);
    cleanups.push(() => {
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", schedule);
      motion.removeEventListener("change", schedule);
      options.surface.removeEventListener("pointermove", point);
      options.surface.removeEventListener("pointerleave", leave);
      options.surface.removeEventListener("pointerdown", click);
      canvas.removeEventListener("webglcontextlost", contextLost);
    });
    function selectStage(stage: StageIndex) {
      if (disposed || failed) return;
      selected = stage;
      uniforms.uBandEnabled.value = stage === 0 ? 0 : 1;
      if (stage === 0) uniforms.uFocus.value.set(0, 0, 0, 0);
      alignBands();
      if (motion.matches) schedule();
    }
    resize();
    return {
      select: selectStage,
      dispose: release,
    };
  } catch (error) {
    release();
    throw error;
  }
}
