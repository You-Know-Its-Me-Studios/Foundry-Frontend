export const vortexMobileQuery = "(max-width: 760px)";

// One projection contract for the live scene and its generated first-frame stills.
export const vortexFraming = {
  position: [0, 0.64, 3.2] as const,
  target: [0, 0.46, 0] as const,
  desktopFov: 26,
  mobileFov: 32,
  desktopOffset: 0.34,
  mobileOffsetY: -0.02,
  mobileStretch: 1.18,
};

// The accepted floor reference projected at aspect 1; perspective scales x by h/w.
const edgeX = 0.17 + 0.57 * (0.69 / 0.9) ** 2.4;
const depth =
  ((0.79 - 0.64) * -0.18 + (0.025 - 3.2) * -3.2) / Math.hypot(0.18, 3.2);
const floorEdge =
  edgeX / (depth * Math.tan((vortexFraming.desktopFov * Math.PI) / 360));

export function desktopVortexOffset(
  width: number,
  height: number,
  viewport: number,
) {
  const edgeSpace = Math.min(252, Math.max(160, viewport * 0.18));
  return Math.min(
    vortexFraming.desktopOffset,
    1 - (2 * (edgeSpace + 44) + floorEdge * height) / width,
  );
}

export const vortexStillCenter = `min(67%, calc(100% - clamp(160px, 18vw, 252px) - 44px - ${floorEdge / 2} * 100cqh))`;
