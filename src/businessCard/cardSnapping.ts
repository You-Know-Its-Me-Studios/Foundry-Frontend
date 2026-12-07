import type { Canvas, FabricObject } from "fabric";
import { CARD_SAFE_PX } from "./cardTemplates";

export interface ActiveSnapGuides {
  /** Vertical guide line positions as percentages (0..100) of canvas width. */
  vLines: number[];
  /** Horizontal guide line positions as percentages (0..100) of canvas height. */
  hLines: number[];
}

const SNAP_THRESHOLD = 7;

/**
 * Magnetically snaps a moving Fabric object to the card center, safe-zone inner margins,
 * and sibling object edges/centers. Returns percentage coordinates for live snap-guide lines.
 */
export function snapMovingObject(
  canvas: Canvas,
  target: FabricObject,
  canvasWidth: number,
  canvasHeight: number
): ActiveSnapGuides {
  const rect = target.getBoundingRect();
  const xTargets = new Set<number>([CARD_SAFE_PX, canvasWidth / 2, canvasWidth - CARD_SAFE_PX]);
  const yTargets = new Set<number>([CARD_SAFE_PX, canvasHeight / 2, canvasHeight - CARD_SAFE_PX]);

  for (const sibling of canvas.getObjects()) {
    if (sibling === target || !sibling.visible) continue;
    const s = sibling.getBoundingRect();
    xTargets.add(s.left);
    xTargets.add(s.left + s.width / 2);
    xTargets.add(s.left + s.width);
    yTargets.add(s.top);
    yTargets.add(s.top + s.height / 2);
    yTargets.add(s.top + s.height);
  }

  const objXs = [rect.left, rect.left + rect.width / 2, rect.left + rect.width];
  const objYs = [rect.top, rect.top + rect.height / 2, rect.top + rect.height];

  let bestDx: number | null = null;
  let snappedX: number | null = null;
  for (const tx of xTargets) {
    for (const ox of objXs) {
      const dx = tx - ox;
      if (Math.abs(dx) <= SNAP_THRESHOLD && (bestDx === null || Math.abs(dx) < Math.abs(bestDx))) {
        bestDx = dx;
        snappedX = tx;
      }
    }
  }

  let bestDy: number | null = null;
  let snappedY: number | null = null;
  for (const ty of yTargets) {
    for (const oy of objYs) {
      const dy = ty - oy;
      if (Math.abs(dy) <= SNAP_THRESHOLD && (bestDy === null || Math.abs(dy) < Math.abs(bestDy))) {
        bestDy = dy;
        snappedY = ty;
      }
    }
  }

  if (bestDx !== null) {
    target.set("left", (target.left ?? 0) + bestDx);
  }
  if (bestDy !== null) {
    target.set("top", (target.top ?? 0) + bestDy);
  }
  if (bestDx !== null || bestDy !== null) {
    target.setCoords();
  }

  return {
    vLines: snappedX !== null ? [(snappedX / canvasWidth) * 100] : [],
    hLines: snappedY !== null ? [(snappedY / canvasHeight) * 100] : []
  };
}
