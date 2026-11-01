import * as THREE from "three";

const COLUMNS = 248,
  FLOW = 0.055,
  RATE = 240 * FLOW;
/** A short travelling-light history, shared by the wall strands without React updates. */
export function createStrandLighting(
  phases: Float32Array,
  seeds: Float32Array,
) {
  const data = new Float32Array(COLUMNS * phases.length * 4);
  const texture = new THREE.DataTexture(
    data,
    COLUMNS,
    phases.length,
    THREE.RGBAFormat,
    THREE.FloatType,
  );
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  let head = 0;
  const slot = (column: number) => ((column % COLUMNS) + COLUMNS) % COLUMNS;
  function write(column: number, time: number) {
    for (let strand = 0; strand < phases.length; strand++) {
      const phase =
        0.5 *
        (0.35 * Math.sin(2 * phases[strand] + 0.4) +
          0.65 * (seeds[strand] - 0.5));
      const pulse = 0.5 + 0.5 * Math.cos(Math.PI * 2 * (0.35 * time + phase));
      data[(COLUMNS * strand + slot(column)) * 4] =
        0.28 +
        0.95 *
          pulse ** 3 *
          (0.8 + 0.2 * Math.sin(0.29 * time + 5 * seeds[strand]));
    }
  }
  for (let column = 0; column < COLUMNS; column++)
    write(-column, -column / RATE);
  texture.needsUpdate = true;
  return {
    texture,
    advance(delta: number, time: number) {
      const previous = head;
      head += delta * RATE;
      for (
        let column = Math.floor(previous) + 1;
        column <= Math.floor(head);
        column++
      )
        write(column, time - (head - column) / RATE);
      if (Math.floor(previous) !== Math.floor(head)) texture.needsUpdate = true;
      return slot(head);
    },
  };
}
