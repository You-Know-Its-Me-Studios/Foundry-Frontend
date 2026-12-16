import { Canvas, FabricObject, Gradient, Rect, Textbox } from "fabric";
import type { StarterCardTemplate } from "../CardArt";
import type { BackgroundState, SelectionState } from "../StudioInspector";
import type { CardCanvasLayout, RecipientBusinessCard } from "../../services/businessCard";

// Fabric.js v7 defaults object origin to center/center; anchor business card layouts to top-left
// so coordinates match standard print bleed, safe-zone, and template geometry.
FabricObject.ownDefaults.originX = "left";
FabricObject.ownDefaults.originY = "top";

export type CardSide = "front" | "back";

export interface CanvasStudioHandle {
  exportSidePngDataUrl: (side: CardSide) => Promise<string>;
  exportPrintPdf: (includeBack: boolean, title?: string) => Promise<Blob>;
  getLayoutSnapshot: () => CardCanvasLayout;
}

export interface CanvasCardStudioProps {
  activeTemplate: StarterCardTemplate;
  card: RecipientBusinessCard;
  shareUrl: string | null;
  initialLayout?: CardCanvasLayout;
  onSelectTemplate: (template: StarterCardTemplate) => void;
  onLayoutChange: (layout: CardCanvasLayout) => void;
  saveAction?: {
    dirty: boolean;
    saved: boolean;
    pending: boolean;
    onSave: () => void;
  };
}

export const DEFAULT_SELECTION: SelectionState = {
  kind: "none",
  shapeType: "",
  fill: "#F4F7FF",
  fillTransparent: false,
  stroke: "#6C82FF",
  strokeWidth: 0,
  dashed: false,
  rx: 0,
  opacity: 1,
  shadow: false,
  locked: false,
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  angle: 0,
  fontFamily: "IBM Plex Sans",
  fontSize: 22,
  fontWeight: "400",
  fontStyle: "normal",
  underline: false,
  textAlign: "left",
  charSpacing: 0,
  lineHeight: 1.35
};

export const DEFAULT_BG: BackgroundState = {
  mode: "solid",
  color: "#101726",
  gradStart: "#101726",
  gradEnd: "#1D2645",
  gradAngle: 135,
  hasBgImage: false
};

export function toHex(value: unknown, fallback: string): string {
  if (typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value.trim())) {
    return value.trim().toUpperCase();
  }
  return fallback;
}

export function isLightHexColor(hex: string): boolean {
  const clean = toHex(hex, "#101726").slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 155;
}

export function gradientCoords(angleDeg: number, width: number, height: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const cx = width / 2;
  const cy = height / 2;
  const half = Math.sqrt(width * width + height * height) / 2;
  const dx = Math.cos(rad) * half;
  const dy = Math.sin(rad) * half;
  return { x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy };
}

export async function readImageFileAsDataUrl(file: File, maxDim = 900): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read image."));
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Unsupported image format."));
    el.src = rawUrl;
  });
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || maxDim) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || maxDim) * scale));
  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const ctx = off.getContext("2d");
  if (!ctx) return rawUrl;
  ctx.drawImage(img, 0, 0, w, h);
  return off.toDataURL("image/png");
}

export function readSelectionState(obj: FabricObject | undefined): SelectionState {
  if (!obj) return DEFAULT_SELECTION;
  const type = String(obj.type || "").toLowerCase();
  const isText = type === "textbox" || type === "i-text" || type === "text";
  const isImage = type === "image";
  const tb = obj as Textbox;
  const rect = obj as Rect;
  const bounds = obj.getBoundingRect();
  const fillRaw = obj.fill;
  const fillTransparent = fillRaw === "transparent" || fillRaw === "" || fillRaw === null;
  return {
    kind: isText ? "text" : isImage ? "image" : "shape",
    shapeType: type,
    fill: toHex(fillRaw, isText ? "#F4F7FF" : "#6C82FF"),
    fillTransparent,
    stroke: toHex(obj.stroke, "#6C82FF"),
    strokeWidth: typeof obj.strokeWidth === "number" ? obj.strokeWidth : 0,
    dashed: Array.isArray(obj.strokeDashArray) && obj.strokeDashArray.length > 0,
    rx: type === "rect" && typeof rect.rx === "number" ? Math.round(rect.rx) : 0,
    opacity: typeof obj.opacity === "number" ? obj.opacity : 1,
    shadow: Boolean(obj.shadow),
    locked: Boolean(obj.lockMovementX && obj.lockMovementY),
    left: Math.round(obj.left ?? 0),
    top: Math.round(obj.top ?? 0),
    width: Math.round(bounds.width),
    height: Math.round(bounds.height),
    angle: Math.round(obj.angle ?? 0),
    fontFamily: isText && typeof tb.fontFamily === "string" ? tb.fontFamily : "IBM Plex Sans",
    fontSize: isText && typeof tb.fontSize === "number" ? Math.round(tb.fontSize) : 22,
    fontWeight: isText ? String(tb.fontWeight || "400") : "400",
    fontStyle: isText ? String(tb.fontStyle || "normal") : "normal",
    underline: isText ? Boolean(tb.underline) : false,
    textAlign: isText ? String(tb.textAlign || "left") : "left",
    charSpacing: isText && typeof tb.charSpacing === "number" ? Math.round(tb.charSpacing) : 0,
    lineHeight: isText && typeof tb.lineHeight === "number" ? tb.lineHeight : 1.35
  };
}

export function readBackgroundState(canvas: Canvas, prev: BackgroundState): BackgroundState {
  const bg = canvas.backgroundColor;
  const hasBgImage = Boolean(canvas.backgroundImage);
  if (typeof bg === "string") {
    return { ...prev, mode: "solid", color: toHex(bg, prev.color), hasBgImage };
  }
  if (bg && typeof bg === "object" && "colorStops" in bg) {
    const stops = (bg as Gradient<"linear">).colorStops ?? [];
    const start = toHex(stops[0]?.color, prev.gradStart);
    const end = toHex(stops[stops.length - 1]?.color, prev.gradEnd);
    return { ...prev, mode: "gradient", gradStart: start, gradEnd: end, hasBgImage };
  }
  return { ...prev, hasBgImage };
}

export function layerLabelFor(obj: FabricObject, idx: number): string {
  const type = String(obj.type || "").toLowerCase();
  if (type === "textbox" || type === "i-text" || type === "text") {
    const text = String((obj as Textbox).text || "").replace(/\s+/g, " ").trim();
    return text ? `Text: ${text.slice(0, 22)}` : `Text ${idx + 1}`;
  }
  if (type === "image") return `Image / QR ${idx + 1}`;
  if (type === "rect") return `Box ${idx + 1}`;
  if (type === "circle") return `Circle ${idx + 1}`;
  if (type === "triangle") return `Triangle ${idx + 1}`;
  if (type === "line") return `Line ${idx + 1}`;
  if (type === "path") return `Icon ${idx + 1}`;
  return `Layer ${idx + 1}`;
}
