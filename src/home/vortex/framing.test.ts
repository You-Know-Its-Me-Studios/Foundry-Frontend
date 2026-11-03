import { expect, it } from "vitest";
import * as THREE from "three";
import { desktopVortexOffset, vortexFraming } from "./framing";

it("preserves the accepted live projection across desktop framing sizes", () => {
  for (const [width, height, viewport] of [
    [1398, 890, 1440],
    [1058, 800, 1100],
    [1560, 1020, 1920],
    [738, 800, 780],
  ]) {
    const camera = new THREE.PerspectiveCamera(
      vortexFraming.desktopFov,
      width / height,
      0.01,
      20,
    );
    camera.position.set(...vortexFraming.position);
    camera.lookAt(...vortexFraming.target);
    camera.updateMatrixWorld();
    const point = new THREE.Vector3(
      0.17 + 0.57 * (0.69 / 0.9) ** 2.4,
      0.79,
      0.025,
    ).project(camera);
    const edge = Math.min(252, Math.max(160, viewport * 0.18));
    const previousOffset = Math.min(
      0.34,
      ((width - edge - 44) / width) * 2 - 1 - point.x,
    );
    expect(desktopVortexOffset(width, height, viewport)).toBeCloseTo(
      previousOffset,
      12,
    );
  }
});
