/** Original continuous floor / rounded elbow / funnel profile, sampled by arc length. */
export const STRANDS = 36;
export const SEGMENTS = 640;
export const DUST = 2400;
export function wallRadius(height: number) {
  return 0.17 + 0.34 * Math.pow(Math.max(0, (height - 0.1) / 0.9), 2.65);
}
export function makeProfile() {
  const raw: { r: number; y: number; angle: number; distance: number }[] = [];
  function append(r: number, y: number, ground: boolean) {
    const previous = raw.at(-1);
    const length = previous ? Math.hypot(r - previous.r, y - previous.y) : 0;
    const radius = previous ? (r + previous.r) / 2 : r;
    const turn = (length / radius) * (ground ? 4.2 : 1.85);
    raw.push({
      r,
      y,
      angle: (previous?.angle || 0) + turn,
      distance: (previous?.distance || 0) + Math.hypot(length, radius * turn),
    });
  }
  for (let i = 0; i <= 2400; i++) append(1.65 - (1.38 * i) / 2400, 0, true);
  for (let i = 1; i <= 600; i++) {
    const angle = -Math.PI / 2 - ((Math.PI / 2) * i) / 600;
    append(0.27 + 0.1 * Math.cos(angle), 0.1 + 0.1 * Math.sin(angle), false);
  }
  for (let i = 1; i <= 4400; i++) {
    const height = 0.1 + (0.9 * i) / 4400;
    append(wallRadius(height), height, false);
  }
  function sample(count: number) {
    const result = new Float32Array(count * 4),
      total = raw.at(-1)!.distance;
    let cursor = 1;
    for (let i = 0; i < count; i++) {
      const at = (i / (count - 1)) * total;
      while (cursor < raw.length - 1 && raw[cursor].distance < at) cursor++;
      const before = raw[cursor - 1],
        after = raw[cursor],
        ratio =
          (at - before.distance) /
          Math.max(0.000001, after.distance - before.distance);
      result.set(
        [
          before.r + (after.r - before.r) * ratio,
          before.y + (after.y - before.y) * ratio,
          before.angle + (after.angle - before.angle) * ratio,
          i / (count - 1),
        ],
        i * 4,
      );
    }
    return result;
  }
  return { path: sample(SEGMENTS + 1), travel: sample(1024) };
}
export function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}
