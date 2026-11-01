export const FLOOR_STRANDS = 36;
export const STRANDS = 56;
export const SEGMENTS = 640;
export const DUST = 2400;
export const CORNER = 0.1;
export const TOP = 1.3;

// The accepted floor's original flow domain and sampling distance stay fixed.
const FLOOR_DOMAIN = 8.377857860833577;
export const FLOOR_FRACTION = 6.288355450387063 / FLOOR_DOMAIN;
type Point = {
  r: number;
  y: number;
  angle: number;
  distance: number;
  time: number;
};

/** Hero 29's collar and power curve, extended vertically without reframing the floor. */
export function wallRadius(height: number) {
  const h =
    0.084 + ((Math.max(CORNER, height) - CORNER) / (TOP - CORNER)) * 0.916;
  const collar = 0.14 * (1 + 0.16 * Math.exp(-(h - 0.084) / 0.07));
  const flare = 0.44 * Math.pow(Math.max(0, (h - 0.12) / 0.88), 2.45);
  return collar + flare + 0.0076 * Math.exp(-(height - CORNER) / 0.07);
}

function sample(
  points: Point[],
  count: number,
  metric: "distance" | "time",
  domain: number,
) {
  const result = new Float32Array(count * 4),
    end = points.at(-1)!;
  let cursor = 1;
  for (let i = 0; i < count; i++) {
    const at = Math.min(end[metric], (i / (count - 1)) * domain);
    while (cursor < points.length - 1 && points[cursor][metric] < at) cursor++;
    const before = points[cursor - 1],
      after = points[cursor];
    const ratio =
      (at - before[metric]) /
      Math.max(0.000001, after[metric] - before[metric]);
    result.set(
      [
        before.r + (after.r - before.r) * ratio,
        before.y + (after.y - before.y) * ratio,
        before.angle + (after.angle - before.angle) * ratio,
        (before.time + (after.time - before.time) * ratio) / end.time,
      ],
      i * 4,
    );
  }
  return result;
}

export function makeProfile() {
  const floor: Point[] = [];
  function appendFloor(r: number, y: number, ground: boolean) {
    const previous = floor.at(-1);
    const length = previous ? Math.hypot(r - previous.r, y - previous.y) : 0;
    const radius = previous ? (r + previous.r) / 2 : r;
    const turn = (length / radius) * (ground ? 4.2 : 1.85);
    const distance =
      (previous?.distance || 0) + Math.hypot(length, radius * turn);
    floor.push({
      r,
      y,
      angle: (previous?.angle || 0) + turn,
      distance,
      time: distance,
    });
  }
  for (let i = 0; i <= 2400; i++)
    appendFloor(1.65 - (1.38 * i) / 2400, 0, true);
  for (let i = 1; i <= 600; i++) {
    const angle = -Math.PI / 2 - ((Math.PI / 2) * i) / 600;
    appendFloor(
      0.27 + 0.1 * Math.cos(angle),
      0.1 + 0.1 * Math.sin(angle),
      false,
    );
  }
  const floorPath = sample(floor, SEGMENTS + 1, "distance", FLOOR_DOMAIN);
  const floorTravel = sample(floor, 1024, "distance", FLOOR_DOMAIN);
  // Preserve the existing floor's brightness-wave phase, not a new 0–1 normalization.
  for (let i = 3; i < floorPath.length; i += 4) floorPath[i] *= FLOOR_FRACTION;
  for (let i = 3; i < floorTravel.length; i += 4)
    floorTravel[i] *= FLOOR_FRACTION;

  const wall: Point[] = [{ ...floor.at(-1)!, distance: 0, time: 0 }];
  for (let i = 1; i <= 4400; i++) {
    const y = CORNER + ((TOP - CORNER) * i) / 4400,
      r = wallRadius(y),
      previous = wall.at(-1)!;
    const length = Math.hypot(r - previous.r, y - previous.y);
    const radius = (r + previous.r) / 2;
    const turn =
      (length / ((TOP - CORNER) / 0.916) / 0.14) * Math.pow(0.14 / radius, 0.3);
    wall.push({
      r,
      y,
      angle: previous.angle + turn,
      distance: previous.distance + Math.hypot(length, radius * turn),
      time: previous.time + length / 0.5,
    });
  }
  return {
    floor: {
      path: floorPath,
      travel: floorTravel,
      segments: Math.ceil(SEGMENTS * FLOOR_FRACTION),
    },
    wall: {
      path: sample(wall, SEGMENTS + 1, "distance", wall.at(-1)!.distance),
      travel: sample(wall, 1024, "time", wall.at(-1)!.time),
    },
  };
}

export function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}
