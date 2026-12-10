import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent
} from "react";
import {
  Canvas,
  Circle,
  FabricImage,
  FabricObject,
  Gradient,
  Line,
  Path,
  Rect,
  Shadow,
  StaticCanvas,
  Textbox,
  Triangle
} from "fabric";
import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowsClockwise,
  Check,
  Circle as CircleIcon,
  CloudArrowUp,
  Cube,
  Eye,
  EyeSlash,
  GridFour,
  Image as ImageIcon,
  Minus,
  Sparkle,
  SquaresFour,
  TextT
} from "@/components/icons";
import { displayWebsite, type StarterCardTemplate } from "./CardArt";
import {
  buildBackTemplateJson,
  buildFrontTemplateJson,
  CARD_EXPORT_MULTIPLIER,
  CARD_SAFE_PX,
  cardDimensions,
  generateQrDataUrl,
  getPreset,
  STUDIO_TEMPLATE_PRESETS,
  VECTOR_ICON_SHAPES,
  type CardOrientation,
  type StudioTemplateId
} from "./cardTemplates";
import { snapMovingObject, type ActiveSnapGuides } from "./cardSnapping";
import { Card3DPreviewModal } from "./Card3DPreviewModal";
import { buildBusinessCardPrintPdf } from "./exportCardPdf";
import {
  StudioInspector,
  type AlignMode,
  type BackgroundState,
  type LayerItem,
  type SelectionState
} from "./StudioInspector";
import type { CardCanvasLayout, RecipientBusinessCard } from "../services/businessCard";
import styles from "./CanvasCardStudio.module.css";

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

const DEFAULT_SELECTION: SelectionState = {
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

const DEFAULT_BG: BackgroundState = {
  mode: "solid",
  color: "#101726",
  gradStart: "#101726",
  gradEnd: "#1D2645",
  gradAngle: 135,
  hasBgImage: false
};

function toHex(value: unknown, fallback: string): string {
  if (typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value.trim())) {
    return value.trim().toUpperCase();
  }
  return fallback;
}

function isLightHexColor(hex: string): boolean {
  const clean = toHex(hex, "#101726").slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 155;
}

function gradientCoords(angleDeg: number, width: number, height: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const cx = width / 2;
  const cy = height / 2;
  const half = Math.sqrt(width * width + height * height) / 2;
  const dx = Math.cos(rad) * half;
  const dy = Math.sin(rad) * half;
  return { x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy };
}

async function readImageFileAsDataUrl(file: File, maxDim = 900): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => (typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read image.")));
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

function readSelectionState(obj: FabricObject | undefined): SelectionState {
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

function readBackgroundState(canvas: Canvas, prev: BackgroundState): BackgroundState {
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

function layerLabelFor(obj: FabricObject, idx: number): string {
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

export const CanvasCardStudio = forwardRef<
  CanvasStudioHandle,
  {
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
>(function CanvasCardStudio(
  { activeTemplate, card, shareUrl, initialLayout, onSelectTemplate, onLayoutChange, saveAction },
  ref
) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasElRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<Canvas | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const bgImageInputRef = useRef<HTMLInputElement>(null);
  const clipboardRef = useRef<FabricObject | null>(null);

  const initialOrientation: CardOrientation = initialLayout?.orientation === "vertical" ? "vertical" : "horizontal";
  const [orientation, setOrientation] = useState<CardOrientation>(initialOrientation);
  const orientationRef = useRef<CardOrientation>(initialOrientation);

  const [selectedPreset, setSelectedPreset] = useState<StudioTemplateId>(
    initialLayout && Array.isArray(initialLayout.front?.objects) && initialLayout.front.objects.length === 0
      ? "blank"
      : activeTemplate
  );
  const [activeSide, setActiveSide] = useState<CardSide>("front");
  const activeSideRef = useRef<CardSide>("front");

  const [showGuides, setShowGuides] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const snapEnabledRef = useRef(true);
  snapEnabledRef.current = snapEnabled;

  const [showIconsTray, setShowIconsTray] = useState(false);
  const [snapGuides, setSnapGuides] = useState<ActiveSnapGuides>({ vLines: [], hLines: [] });
  const [background, setBackground] = useState<BackgroundState>(DEFAULT_BG);
  const [selection, setSelection] = useState<SelectionState>(DEFAULT_SELECTION);
  const [layers, setLayers] = useState<LayerItem[]>([]);
  const [statusMsg, setStatusMsg] = useState("");
  const [historyCounts, setHistoryCounts] = useState({ undo: 0, redo: 0 });
  const [preview3D, setPreview3D] = useState<{ frontUrl: string; backUrl: string } | null>(null);

  const sidesRef = useRef<{ front: Record<string, unknown>; back: Record<string, unknown> }>({
    front: initialLayout?.front ?? buildFrontTemplateJson(getPreset(activeTemplate), card, initialOrientation),
    back: initialLayout?.back ?? { version: "7.0.0", background: getPreset(activeTemplate).bg, objects: [] }
  });
  const historyRef = useRef<Record<CardSide, { stack: Record<string, unknown>[]; index: number }>>({
    front: { stack: [], index: -1 },
    back: { stack: [], index: -1 }
  });
  const loadingRef = useRef(false);
  const onLayoutChangeRef = useRef(onLayoutChange);
  onLayoutChangeRef.current = onLayoutChange;

  const syncHistoryCounts = useCallback((side: CardSide) => {
    const h = historyRef.current[side];
    setHistoryCounts({
      undo: Math.max(0, h.index),
      redo: Math.max(0, h.stack.length - 1 - h.index)
    });
  }, []);

  const syncLayers = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    const next: LayerItem[] = canvas.getObjects().map((obj, index) => {
      const type = String(obj.type || "").toLowerCase();
      const kind = type === "textbox" || type === "i-text" || type === "text" ? "text" : type === "image" ? "image" : "shape";
      return {
        index,
        label: layerLabelFor(obj, index),
        kind,
        visible: obj.visible !== false,
        locked: Boolean(obj.lockMovementX && obj.lockMovementY),
        selected: obj === active
      };
    });
    setLayers(next);
  }, []);

  const pushHistory = useCallback(
    (side: CardSide, snapshot: Record<string, unknown>) => {
      const h = historyRef.current[side];
      const nextStack = h.stack.slice(0, h.index + 1);
      nextStack.push(snapshot);
      if (nextStack.length > 40) nextStack.shift();
      historyRef.current[side] = { stack: nextStack, index: nextStack.length - 1 };
      if (side === activeSideRef.current) syncHistoryCounts(side);
    },
    [syncHistoryCounts]
  );

  const commitCurrentCanvas = useCallback(
    (recordHistory = true) => {
      const canvas = fabricRef.current;
      if (!canvas || loadingRef.current) return;
      const side = activeSideRef.current;
      const json = canvas.toJSON() as Record<string, unknown>;
      sidesRef.current[side] = json;
      if (recordHistory) pushHistory(side, json);
      syncLayers();
      onLayoutChangeRef.current({
        version: 1,
        orientation: orientationRef.current,
        front: sidesRef.current.front,
        back: sidesRef.current.back
      });
    },
    [pushHistory, syncLayers]
  );

  const fitDisplayDimensions = useCallback(() => {
    const canvas = fabricRef.current;
    const stage = stageRef.current;
    if (!canvas || canvas.disposed || !stage) return;
    const { width, height } = cardDimensions(orientationRef.current);
    const pad = stage.clientWidth < 480 ? 20 : 40;
    const availableW = Math.max(220, stage.clientWidth - pad);
    const maxDisplayW = orientationRef.current === "vertical" ? 360 : width;
    const displayW = Math.min(maxDisplayW, availableW);
    const displayH = Math.round(displayW * (height / width));
    canvas.setDimensions({ width: `${displayW}px`, height: `${displayH}px` }, { cssOnly: true });
  }, []);

  const loadJsonIntoCanvas = useCallback(
    async (json: Record<string, unknown>, side: CardSide, resetHistory = false) => {
      const canvas = fabricRef.current;
      if (!canvas || canvas.disposed) return;
      loadingRef.current = true;
      try {
        canvas.discardActiveObject();
        await canvas.loadFromJSON(json);
        if (fabricRef.current !== canvas || canvas.disposed) return;
        canvas.renderAll();
        setBackground((prev) => readBackgroundState(canvas, prev));
        setSelection(DEFAULT_SELECTION);
        const normalized = canvas.toJSON() as Record<string, unknown>;
        sidesRef.current[side] = normalized;
        if (resetHistory) {
          historyRef.current[side] = { stack: [normalized], index: 0 };
        }
        syncHistoryCounts(side);
        syncLayers();
      } catch (error) {
        // Ignore disposal races when the studio unmounts or remounts mid-loadFromJSON.
        if (fabricRef.current !== canvas || canvas.disposed) return;
        throw error;
      } finally {
        if (fabricRef.current === canvas) {
          loadingRef.current = false;
        }
      }
    },
    [syncHistoryCounts, syncLayers]
  );

  // Initialize Fabric.js Canvas once on mount
  useEffect(() => {
    const el = canvasElRef.current;
    if (!el) return;
    const { width, height } = cardDimensions(orientationRef.current);

    const canvas = new Canvas(el, {
      width,
      height,
      preserveObjectStacking: true,
      selection: true
    });
    fabricRef.current = canvas;

    const refreshSelection = () => {
      setSelection(readSelectionState(canvas.getActiveObject()));
      syncLayers();
    };
    const handleMutation = () => {
      setSnapGuides({ vLines: [], hLines: [] });
      if (loadingRef.current) return;
      refreshSelection();
      commitCurrentCanvas(true);
    };

    canvas.on("selection:created", refreshSelection);
    canvas.on("selection:updated", refreshSelection);
    canvas.on("selection:cleared", () => {
      setSelection(DEFAULT_SELECTION);
      syncLayers();
    });
    canvas.on("object:moving", (ev) => {
      if (!snapEnabledRef.current || !ev.target) {
        setSnapGuides({ vLines: [], hLines: [] });
        return;
      }
      const dims = cardDimensions(orientationRef.current);
      const guides = snapMovingObject(canvas, ev.target, dims.width, dims.height);
      setSnapGuides(guides);
    });
    canvas.on("object:modified", handleMutation);
    canvas.on("mouse:up", () => setSnapGuides({ vLines: [], hLines: [] }));
    canvas.on("text:changed", () => {
      if (!loadingRef.current) commitCurrentCanvas(false);
    });

    fitDisplayDimensions();
    const rafId = window.requestAnimationFrame(fitDisplayDimensions);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fitDisplayDimensions) : null;
    if (ro && stageRef.current) ro.observe(stageRef.current);

    let cancelled = false;
    void (async () => {
      const preset = getPreset(activeTemplate);
      if (!initialLayout?.back) {
        sidesRef.current.back = await buildBackTemplateJson(preset, card, shareUrl, orientationRef.current);
      }
      if (cancelled || fabricRef.current !== canvas || canvas.disposed) return;
      await loadJsonIntoCanvas(sidesRef.current.front, "front", true);
      if (cancelled || fabricRef.current !== canvas || canvas.disposed) return;
      historyRef.current.back = { stack: [sidesRef.current.back], index: 0 };
    })();

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      fabricRef.current = null;
      void canvas.dispose().catch(() => {});
    };
    // Mount once for studio lifecycle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchSide = async (nextSide: CardSide) => {
    if (nextSide === activeSideRef.current) return;
    commitCurrentCanvas(false);
    activeSideRef.current = nextSide;
    setActiveSide(nextSide);
    const hasHistory = historyRef.current[nextSide].stack.length > 0;
    await loadJsonIntoCanvas(sidesRef.current[nextSide], nextSide, !hasHistory);
  };

  const switchOrientation = async (next: CardOrientation) => {
    if (next === orientationRef.current || !fabricRef.current) return;
    orientationRef.current = next;
    setOrientation(next);
    const dims = cardDimensions(next);
    fabricRef.current.setDimensions({ width: dims.width, height: dims.height }, { backstoreOnly: true });
    fitDisplayDimensions();
    const preset = getPreset(selectedPreset);
    const frontJson = buildFrontTemplateJson(preset, card, next);
    const backJson = await buildBackTemplateJson(preset, card, shareUrl, next);
    sidesRef.current = { front: frontJson, back: backJson };
    historyRef.current.front = { stack: [frontJson], index: 0 };
    historyRef.current.back = { stack: [backJson], index: 0 };
    await loadJsonIntoCanvas(sidesRef.current[activeSideRef.current], activeSideRef.current, true);
    onLayoutChangeRef.current({ version: 1, orientation: next, front: frontJson, back: backJson });
    setStatusMsg(`Switched card to ${next === "vertical" ? 'Vertical (2" × 3.5")' : 'Horizontal (3.5" × 2")'}.`);
  };

  const handleUndo = useCallback(async () => {
    const side = activeSideRef.current;
    const h = historyRef.current[side];
    if (h.index <= 0) return;
    h.index -= 1;
    await loadJsonIntoCanvas(h.stack[h.index], side, false);
    onLayoutChangeRef.current({
      version: 1,
      orientation: orientationRef.current,
      front: sidesRef.current.front,
      back: sidesRef.current.back
    });
  }, [loadJsonIntoCanvas]);

  const handleRedo = useCallback(async () => {
    const side = activeSideRef.current;
    const h = historyRef.current[side];
    if (h.index >= h.stack.length - 1) return;
    h.index += 1;
    await loadJsonIntoCanvas(h.stack[h.index], side, false);
    onLayoutChangeRef.current({
      version: 1,
      orientation: orientationRef.current,
      front: sidesRef.current.front,
      back: sidesRef.current.back
    });
  }, [loadJsonIntoCanvas]);

  const deleteSelected = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObjects();
    if (!active.length) return;
    for (const obj of active) canvas.remove(obj);
    canvas.discardActiveObject();
    canvas.renderAll();
    setSelection(DEFAULT_SELECTION);
    commitCurrentCanvas(true);
  }, [commitCurrentCanvas]);

  const duplicateSelected = useCallback(async () => {
    const canvas = fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || canvas.disposed || !obj) return;
    const cloned = await obj.clone();
    if (fabricRef.current !== canvas || canvas.disposed) return;
    cloned.set({
      originX: "left",
      originY: "top",
      left: (obj.left ?? 40) + 18,
      top: (obj.top ?? 40) + 18,
      lockMovementX: false,
      lockMovementY: false
    });
    canvas.add(cloned);
    canvas.setActiveObject(cloned);
    canvas.renderAll();
    setSelection(readSelectionState(cloned));
    commitCurrentCanvas(true);
  }, [commitCurrentCanvas]);

  // Pro keyboard shortcuts: Undo/Redo, Duplicate, Copy/Paste, Delete, Arrow Nudge (1px / 10px with Shift)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) {
        return;
      }
      const canvas = fabricRef.current;
      if (!canvas) return;
      const activeObj = canvas.getActiveObject() as Textbox | undefined;
      if (activeObj && "isEditing" in activeObj && activeObj.isEditing) return;

      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (mod && key === "z") {
        e.preventDefault();
        if (e.shiftKey) void handleRedo();
        else void handleUndo();
        return;
      }
      if (mod && key === "y") {
        e.preventDefault();
        void handleRedo();
        return;
      }
      if (mod && key === "d" && activeObj) {
        e.preventDefault();
        void duplicateSelected();
        return;
      }
      if (mod && key === "c" && activeObj) {
        e.preventDefault();
        void activeObj.clone().then((cloned) => {
          clipboardRef.current = cloned;
        });
        return;
      }
      if (mod && key === "v" && clipboardRef.current) {
        e.preventDefault();
        void clipboardRef.current.clone().then((cloned) => {
          if (fabricRef.current !== canvas || canvas.disposed) return;
          cloned.set({
            originX: "left",
            originY: "top",
            left: (cloned.left ?? 60) + 16,
            top: (cloned.top ?? 60) + 16
          });
          canvas.add(cloned);
          canvas.setActiveObject(cloned);
          canvas.renderAll();
          setSelection(readSelectionState(cloned));
          commitCurrentCanvas(true);
        });
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && canvas.getActiveObjects().length > 0) {
        e.preventDefault();
        deleteSelected();
        return;
      }
      if (activeObj && !activeObj.lockMovementX && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        if (e.key === "ArrowLeft") activeObj.set("left", (activeObj.left ?? 0) - step);
        if (e.key === "ArrowRight") activeObj.set("left", (activeObj.left ?? 0) + step);
        if (e.key === "ArrowUp") activeObj.set("top", (activeObj.top ?? 0) - step);
        if (e.key === "ArrowDown") activeObj.set("top", (activeObj.top ?? 0) + step);
        activeObj.setCoords();
        canvas.renderAll();
        setSelection(readSelectionState(activeObj));
        commitCurrentCanvas(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commitCurrentCanvas, deleteSelected, duplicateSelected, handleRedo, handleUndo]);

  const applyTemplate = async (templateId: StudioTemplateId) => {
    const preset = getPreset(templateId);
    setSelectedPreset(templateId);
    if (templateId !== "blank") onSelectTemplate(templateId);
    const frontJson = buildFrontTemplateJson(preset, card, orientationRef.current);
    const backJson = await buildBackTemplateJson(preset, card, shareUrl, orientationRef.current);
    sidesRef.current = { front: frontJson, back: backJson };
    historyRef.current.front = { stack: [frontJson], index: 0 };
    historyRef.current.back = { stack: [backJson], index: 0 };
    await loadJsonIntoCanvas(sidesRef.current[activeSideRef.current], activeSideRef.current, true);
    onLayoutChangeRef.current({
      version: 1,
      orientation: orientationRef.current,
      front: sidesRef.current.front,
      back: sidesRef.current.back
    });
    setStatusMsg(templateId === "blank" ? "Blank canvas loaded." : `Loaded ${preset.label} template.`);
  };

  const defaultInkColor = () => {
    const refHex = background.mode === "solid" ? background.color : background.gradStart;
    return isLightHexColor(refHex) ? "#111827" : "#F4F7FF";
  };

  const addText = (text: string, opts?: { heading?: boolean; fontSize?: number; width?: number }) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const isHeading = Boolean(opts?.heading);
    const tb = new Textbox(text, {
      originX: "left",
      originY: "top",
      left: 72,
      top: isHeading ? 88 : 180,
      width: opts?.width ?? (isHeading ? 360 : 300),
      fontFamily: isHeading ? "IBM Plex Sans Condensed" : "IBM Plex Sans",
      fontSize: opts?.fontSize ?? (isHeading ? 38 : 18),
      fontWeight: isHeading ? "700" : "400",
      fill: defaultInkColor()
    });
    canvas.add(tb);
    canvas.setActiveObject(tb);
    canvas.renderAll();
    setSelection(readSelectionState(tb));
    commitCurrentCanvas(true);
  };

  const addRect = (pill = false) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const rect = new Rect({
      originX: "left",
      originY: "top",
      left: 220,
      top: 165,
      width: pill ? 160 : 180,
      height: pill ? 42 : 84,
      fill: "#6C82FF",
      rx: pill ? 21 : 8,
      ry: pill ? 21 : 8
    });
    canvas.add(rect);
    canvas.setActiveObject(rect);
    canvas.renderAll();
    setSelection(readSelectionState(rect));
    commitCurrentCanvas(true);
  };

  const addCircle = () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const circle = new Circle({
      originX: "left",
      originY: "top",
      left: 280,
      top: 165,
      radius: 46,
      fill: "#DFB864"
    });
    canvas.add(circle);
    canvas.setActiveObject(circle);
    canvas.renderAll();
    setSelection(readSelectionState(circle));
    commitCurrentCanvas(true);
  };

  const addTriangle = () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const tri = new Triangle({
      originX: "left",
      originY: "top",
      left: 290,
      top: 160,
      width: 96,
      height: 86,
      fill: "#38BDF8"
    });
    canvas.add(tri);
    canvas.setActiveObject(tri);
    canvas.renderAll();
    setSelection(readSelectionState(tri));
    commitCurrentCanvas(true);
  };

  const addDividerLine = () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const line = new Line([90, 220, 390, 220], {
      originX: "left",
      originY: "top",
      stroke: "#6C82FF",
      strokeWidth: 3
    });
    canvas.add(line);
    canvas.setActiveObject(line);
    canvas.renderAll();
    setSelection(readSelectionState(line));
    commitCurrentCanvas(true);
  };

  const addVectorIcon = (pathData: string, label: string) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const ink = defaultInkColor();
    const icon = new Path(pathData, {
      originX: "left",
      originY: "top",
      left: 110,
      top: 190,
      fill: "transparent",
      stroke: ink,
      strokeWidth: 1.8,
      scaleX: 1.35,
      scaleY: 1.35
    });
    canvas.add(icon);
    canvas.setActiveObject(icon);
    canvas.renderAll();
    setSelection(readSelectionState(icon));
    commitCurrentCanvas(true);
    setStatusMsg(`Added ${label} icon.`);
  };

  const addQrCode = async () => {
    const canvas = fabricRef.current;
    if (!canvas || canvas.disposed) return;
    const qrTarget = shareUrl || card.website || "https://joinfoundry.xyz";
    const dataUrl = await generateQrDataUrl(qrTarget, "#0D111A", "#FFFFFF");
    const img = await FabricImage.fromURL(dataUrl);
    if (fabricRef.current !== canvas || canvas.disposed) return;
    const dims = cardDimensions(orientationRef.current);
    img.set({
      originX: "left",
      originY: "top",
      left: Math.round(dims.width - 210),
      top: Math.round((dims.height - 150) / 2),
      scaleX: 150 / (img.width || 360),
      scaleY: 150 / (img.height || 360)
    });
    canvas.add(img);
    canvas.setActiveObject(img);
    canvas.renderAll();
    setSelection(readSelectionState(img));
    commitCurrentCanvas(true);
    setStatusMsg(shareUrl ? "Added live QR code for your digital card." : "Added QR code (save your card to lock in your personal share URL).");
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const canvas = fabricRef.current;
    if (!file || !canvas || canvas.disposed) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, 720);
      const img = await FabricImage.fromURL(dataUrl);
      if (fabricRef.current !== canvas || canvas.disposed) return;
      const dims = cardDimensions(orientationRef.current);
      const maxW = 240;
      const maxH = 180;
      const scale = Math.min(maxW / (img.width || maxW), maxH / (img.height || maxH), 1);
      img.set({
        originX: "left",
        originY: "top",
        left: Math.round((dims.width - (img.width || 100) * scale) / 2),
        top: Math.round((dims.height - (img.height || 100) * scale) / 2),
        scaleX: scale,
        scaleY: scale
      });
      canvas.add(img);
      canvas.setActiveObject(img);
      canvas.renderAll();
      setSelection(readSelectionState(img));
      commitCurrentCanvas(true);
      setStatusMsg(`Added ${file.name} to card.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Could not load image.");
    }
  };

  const handleBgImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const canvas = fabricRef.current;
    if (!file || !canvas || canvas.disposed) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, 960);
      const img = await FabricImage.fromURL(dataUrl);
      if (fabricRef.current !== canvas || canvas.disposed) return;
      const dims = cardDimensions(orientationRef.current);
      const scale = Math.max(dims.width / (img.width || dims.width), dims.height / (img.height || dims.height));
      img.set({
        originX: "left",
        originY: "top",
        left: Math.round((dims.width - (img.width || dims.width) * scale) / 2),
        top: Math.round((dims.height - (img.height || dims.height) * scale) / 2),
        scaleX: scale,
        scaleY: scale
      });
      canvas.backgroundImage = img;
      canvas.renderAll();
      setBackground((prev) => ({ ...prev, hasBgImage: true }));
      commitCurrentCanvas(true);
      setStatusMsg(`Applied ${file.name} as full-bleed background.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Could not load background image.");
    }
  };

  const clearBgImage = () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    canvas.backgroundImage = undefined;
    canvas.renderAll();
    setBackground((prev) => ({ ...prev, hasBgImage: false }));
    commitCurrentCanvas(true);
  };

  const setSolidBg = (hex: string) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    canvas.backgroundColor = hex;
    canvas.renderAll();
    setBackground((prev) => ({ ...prev, mode: "solid", color: hex.toUpperCase() }));
    commitCurrentCanvas(true);
  };

  const setGradientBg = (start: string, end: string, angle: number) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const dims = cardDimensions(orientationRef.current);
    const coords = gradientCoords(angle, dims.width, dims.height);
    canvas.backgroundColor = new Gradient({
      type: "linear",
      gradientUnits: "pixels",
      coords,
      colorStops: [
        { offset: 0, color: start },
        { offset: 1, color: end }
      ]
    });
    canvas.renderAll();
    setBackground((prev) => ({
      ...prev,
      mode: "gradient",
      gradStart: start.toUpperCase(),
      gradEnd: end.toUpperCase(),
      gradAngle: angle
    }));
    commitCurrentCanvas(true);
  };

  const applyBgBothSides = () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const currentJson = canvas.toJSON() as Record<string, unknown>;
    const otherSide: CardSide = activeSideRef.current === "front" ? "back" : "front";
    sidesRef.current[otherSide] = {
      ...sidesRef.current[otherSide],
      background: currentJson.background,
      ...(currentJson.backgroundImage ? { backgroundImage: currentJson.backgroundImage } : { backgroundImage: undefined })
    };
    commitCurrentCanvas(true);
    setStatusMsg("Matched card background across both Front and Back.");
  };

  const clearSide = async () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const json = {
      version: "7.0.0",
      background: background.mode === "solid" ? background.color : "#FFFFFF",
      objects: []
    };
    await loadJsonIntoCanvas(json, activeSideRef.current, false);
    commitCurrentCanvas(true);
    setStatusMsg(`Cleared ${activeSideRef.current} side.`);
  };

  const updateSelected = (patch: Record<string, unknown>) => {
    const canvas = fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;
    obj.set(patch);
    canvas.renderAll();
    setSelection(readSelectionState(obj));
    commitCurrentCanvas(true);
  };

  const updateTransform = (patch: Partial<{ left: number; top: number; width: number; height: number; angle: number }>) => {
    const canvas = fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;
    if (patch.left !== undefined) obj.set("left", patch.left);
    if (patch.top !== undefined) obj.set("top", patch.top);
    if (patch.angle !== undefined) obj.set("angle", patch.angle);
    const bounds = obj.getBoundingRect();
    if (patch.width !== undefined && bounds.width > 0) {
      const type = String(obj.type || "").toLowerCase();
      if (type === "textbox") {
        obj.set("width", Math.max(20, patch.width));
      } else {
        obj.set("scaleX", (obj.scaleX ?? 1) * (patch.width / bounds.width));
      }
    }
    if (patch.height !== undefined && bounds.height > 0) {
      obj.set("scaleY", (obj.scaleY ?? 1) * (patch.height / bounds.height));
    }
    obj.setCoords();
    canvas.renderAll();
    setSelection(readSelectionState(obj));
    commitCurrentCanvas(true);
  };

  const toggleUppercase = () => {
    const canvas = fabricRef.current;
    const obj = canvas?.getActiveObject() as Textbox | undefined;
    if (!canvas || !obj || typeof obj.text !== "string") return;
    const isAllUpper = obj.text === obj.text.toUpperCase() && obj.text !== obj.text.toLowerCase();
    obj.set("text", isAllUpper ? obj.text.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()) : obj.text.toUpperCase());
    canvas.renderAll();
    commitCurrentCanvas(true);
  };

  const toggleShadow = (enabled: boolean) => {
    const canvas = fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;
    obj.set(
      "shadow",
      enabled ? new Shadow({ color: "rgba(0,0,0,0.45)", blur: 12, offsetX: 0, offsetY: 4 }) : null
    );
    canvas.renderAll();
    setSelection(readSelectionState(obj));
    commitCurrentCanvas(true);
  };

  const toggleLock = () => {
    const canvas = fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;
    const nextLocked = !(obj.lockMovementX && obj.lockMovementY);
    obj.set({
      lockMovementX: nextLocked,
      lockMovementY: nextLocked,
      lockScalingX: nextLocked,
      lockScalingY: nextLocked,
      lockRotation: nextLocked
    });
    canvas.renderAll();
    setSelection(readSelectionState(obj));
    commitCurrentCanvas(true);
  };

  const flipSelected = (axis: "x" | "y") => {
    const canvas = fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;
    if (axis === "x") obj.set("flipX", !obj.flipX);
    else obj.set("flipY", !obj.flipY);
    canvas.renderAll();
    commitCurrentCanvas(true);
  };

  const fitSelectedToCard = () => {
    const canvas = fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;
    const dims = cardDimensions(orientationRef.current);
    const scale = Math.max(dims.width / (obj.width || dims.width), dims.height / (obj.height || dims.height));
    obj.set({
      originX: "left",
      originY: "top",
      left: Math.round((dims.width - (obj.width || dims.width) * scale) / 2),
      top: Math.round((dims.height - (obj.height || dims.height) * scale) / 2),
      scaleX: scale,
      scaleY: scale
    });
    obj.setCoords();
    canvas.renderAll();
    setSelection(readSelectionState(obj));
    commitCurrentCanvas(true);
  };

  const alignSelected = (mode: AlignMode) => {
    const canvas = fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;
    const dims = cardDimensions(orientationRef.current);
    const bounds = obj.getBoundingRect();
    if (mode === "left") obj.set("left", (obj.left ?? 0) + (CARD_SAFE_PX - bounds.left));
    if (mode === "centerH") obj.set("left", (obj.left ?? 0) + (dims.width / 2 - (bounds.left + bounds.width / 2)));
    if (mode === "right") obj.set("left", (obj.left ?? 0) + (dims.width - CARD_SAFE_PX - (bounds.left + bounds.width)));
    if (mode === "top") obj.set("top", (obj.top ?? 0) + (CARD_SAFE_PX - bounds.top));
    if (mode === "centerV") obj.set("top", (obj.top ?? 0) + (dims.height / 2 - (bounds.top + bounds.height / 2)));
    if (mode === "bottom") obj.set("top", (obj.top ?? 0) + (dims.height - CARD_SAFE_PX - (bounds.top + bounds.height)));
    obj.setCoords();
    canvas.renderAll();
    setSelection(readSelectionState(obj));
    commitCurrentCanvas(true);
  };

  const reorderSelected = (dir: "up" | "down") => {
    const canvas = fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;
    if (dir === "up") canvas.bringObjectForward(obj);
    else canvas.sendObjectBackwards(obj);
    canvas.renderAll();
    commitCurrentCanvas(true);
  };

  // Layers panel actions
  const selectLayer = (index: number) => {
    const canvas = fabricRef.current;
    const obj = canvas?.getObjects()[index];
    if (!canvas || !obj) return;
    canvas.setActiveObject(obj);
    canvas.renderAll();
    setSelection(readSelectionState(obj));
    syncLayers();
  };

  const toggleLayerVisible = (index: number) => {
    const canvas = fabricRef.current;
    const obj = canvas?.getObjects()[index];
    if (!canvas || !obj) return;
    obj.set("visible", obj.visible === false);
    if (obj.visible === false && canvas.getActiveObject() === obj) canvas.discardActiveObject();
    canvas.renderAll();
    commitCurrentCanvas(true);
  };

  const toggleLayerLock = (index: number) => {
    const canvas = fabricRef.current;
    const obj = canvas?.getObjects()[index];
    if (!canvas || !obj) return;
    const nextLocked = !(obj.lockMovementX && obj.lockMovementY);
    obj.set({
      lockMovementX: nextLocked,
      lockMovementY: nextLocked,
      lockScalingX: nextLocked,
      lockScalingY: nextLocked,
      lockRotation: nextLocked
    });
    canvas.renderAll();
    if (canvas.getActiveObject() === obj) setSelection(readSelectionState(obj));
    commitCurrentCanvas(true);
  };

  const moveLayer = (index: number, dir: "up" | "down") => {
    const canvas = fabricRef.current;
    const obj = canvas?.getObjects()[index];
    if (!canvas || !obj) return;
    if (dir === "up") canvas.bringObjectForward(obj);
    else canvas.sendObjectBackwards(obj);
    canvas.renderAll();
    commitCurrentCanvas(true);
  };

  const deleteLayer = (index: number) => {
    const canvas = fabricRef.current;
    const obj = canvas?.getObjects()[index];
    if (!canvas || !obj) return;
    canvas.remove(obj);
    if (canvas.getActiveObject() === obj) {
      canvas.discardActiveObject();
      setSelection(DEFAULT_SELECTION);
    }
    canvas.renderAll();
    commitCurrentCanvas(true);
  };

  const renderSideToPngDataUrl = useCallback(async (side: CardSide): Promise<string> => {
    const live = fabricRef.current;
    if (live && side === activeSideRef.current) {
      const prevActive = live.getActiveObject();
      live.discardActiveObject();
      live.renderAll();
      const dataUrl = live.toDataURL({ format: "png", multiplier: CARD_EXPORT_MULTIPLIER });
      if (prevActive) {
        live.setActiveObject(prevActive);
        live.renderAll();
      }
      return dataUrl;
    }

    const dims = cardDimensions(orientationRef.current);
    const offscreen = new StaticCanvas(undefined, { width: dims.width, height: dims.height });
    try {
      await offscreen.loadFromJSON(sidesRef.current[side]);
      offscreen.renderAll();
      return offscreen.toDataURL({ format: "png", multiplier: CARD_EXPORT_MULTIPLIER });
    } finally {
      await offscreen.dispose();
    }
  }, []);

  const open3DPreview = async () => {
    commitCurrentCanvas(false);
    const [frontUrl, backUrl] = await Promise.all([
      renderSideToPngDataUrl("front"),
      renderSideToPngDataUrl("back")
    ]);
    setPreview3D({ frontUrl, backUrl });
  };

  useImperativeHandle(
    ref,
    () => ({
      exportSidePngDataUrl: renderSideToPngDataUrl,
      exportPrintPdf: async (includeBack: boolean, title?: string) => {
        commitCurrentCanvas(false);
        const frontPng = await renderSideToPngDataUrl("front");
        const backPng = includeBack ? await renderSideToPngDataUrl("back") : null;
        return buildBusinessCardPrintPdf({
          frontPngDataUrl: frontPng,
          backPngDataUrl: backPng,
          orientation: orientationRef.current,
          title
        });
      },
      getLayoutSnapshot: () => {
        commitCurrentCanvas(false);
        return {
          version: 1,
          orientation: orientationRef.current,
          front: sidesRef.current.front,
          back: sidesRef.current.back
        };
      }
    }),
    [commitCurrentCanvas, renderSideToPngDataUrl]
  );

  const quickFields: Array<{ label: string; value: string; heading?: boolean }> = [
    { label: "+ Name", value: card.name.trim() || "Your Name", heading: true },
    ...(card.title ? [{ label: "+ Title", value: card.title }] : []),
    ...(card.company ? [{ label: "+ Company", value: card.company }] : []),
    ...(card.email ? [{ label: "+ Email", value: card.email }] : []),
    ...(card.phone ? [{ label: "+ Phone", value: card.phone }] : []),
    ...(card.website ? [{ label: "+ Website", value: displayWebsite(card.website) }] : [])
  ];

  const isVertical = orientation === "vertical";

  return (
    <section className={styles.studio} aria-label="Business Card Canvas Studio">
      {preview3D && (
        <Card3DPreviewModal
          frontUrl={preview3D.frontUrl}
          backUrl={preview3D.backUrl}
          orientation={orientation}
          onClose={() => setPreview3D(null)}
        />
      )}

      <div className={styles.topBar}>
        <div className={styles.topLeft}>
          <div className={styles.sideTabs} role="tablist" aria-label="Card side">
            <button
              type="button"
              role="tab"
              aria-selected={activeSide === "front"}
              className={styles.sideTab}
              data-active={activeSide === "front"}
              onClick={() => void switchSide("front")}
            >
              Front Side
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSide === "back"}
              className={styles.sideTab}
              data-active={activeSide === "back"}
              onClick={() => void switchSide("back")}
            >
              Back Side
            </button>
          </div>

          <div className={styles.sideTabs} role="group" aria-label="Card orientation">
            <button
              type="button"
              className={styles.sideTab}
              data-active={orientation === "horizontal"}
              onClick={() => void switchOrientation("horizontal")}
              title='Standard 3.5" × 2" Horizontal'
            >
              Horizontal
            </button>
            <button
              type="button"
              className={styles.sideTab}
              data-active={orientation === "vertical"}
              onClick={() => void switchOrientation("vertical")}
              title='Vertical 2" × 3.5"'
            >
              Vertical
            </button>
          </div>
        </div>

        <div className={styles.topActions}>
          <button
            type="button"
            className={styles.toolBtn}
            onClick={() => void handleUndo()}
            disabled={historyCounts.undo === 0}
            title="Undo (Ctrl+Z)"
          >
            <ArrowCounterClockwise size={14} aria-hidden="true" />
            Undo
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            onClick={() => void handleRedo()}
            disabled={historyCounts.redo === 0}
            title="Redo (Ctrl+Shift+Z)"
          >
            <ArrowClockwise size={14} aria-hidden="true" />
            Redo
          </button>
          <button type="button" className={styles.toolBtn} data-active={snapEnabled} onClick={() => setSnapEnabled((v) => !v)}>
            Snap
          </button>
          <button type="button" className={styles.toolBtn} data-active={showGrid} onClick={() => setShowGrid((v) => !v)}>
            Grid
          </button>
          <button type="button" className={styles.toolBtn} data-active={showGuides} onClick={() => setShowGuides((v) => !v)}>
            {showGuides ? <Eye size={14} aria-hidden="true" /> : <EyeSlash size={14} aria-hidden="true" />}
            Guides
          </button>
          <button type="button" className={styles.toolBtn} onClick={() => void open3DPreview()}>
            <Cube size={14} aria-hidden="true" />
            3D Preview
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            onClick={() => void applyTemplate(selectedPreset === "blank" ? "obsidian-press" : selectedPreset)}
            title="Rebuild front & back from your Contact Details below"
          >
            <ArrowsClockwise size={14} aria-hidden="true" />
            Sync Info
          </button>
          {saveAction && (
            <button
              type="button"
              className={`${styles.toolBtn} ${styles.saveToolBtn}`}
              data-dirty={saveAction.dirty || !saveAction.saved ? "true" : "false"}
              disabled={saveAction.pending || (!saveAction.dirty && saveAction.saved)}
              onClick={saveAction.onSave}
              title={saveAction.dirty || !saveAction.saved ? "Save business card changes" : "All changes saved"}
            >
              {saveAction.dirty || !saveAction.saved ? (
                <CloudArrowUp size={14} aria-hidden="true" />
              ) : (
                <Check size={14} aria-hidden="true" />
              )}
              {saveAction.pending
                ? "Saving…"
                : saveAction.dirty || !saveAction.saved
                  ? "Save Card"
                  : "Saved"}
            </button>
          )}
        </div>
      </div>

      <div className={styles.toolbar} role="toolbar" aria-label="Insert card elements">
        <button type="button" className={styles.toolBtn} onClick={() => addText("Heading", { heading: true })}>
          <TextT size={14} aria-hidden="true" />
          + Heading
        </button>
        <button type="button" className={styles.toolBtn} onClick={() => addText("Text")}>
          <TextT size={13} aria-hidden="true" />
          + Text
        </button>
        <span className={styles.toolDivider} aria-hidden="true" />
        <button type="button" className={styles.toolBtn} onClick={() => addRect(false)}>
          <SquaresFour size={14} aria-hidden="true" />
          + Box
        </button>
        <button type="button" className={styles.toolBtn} onClick={() => addRect(true)}>
          + Pill
        </button>
        <button type="button" className={styles.toolBtn} onClick={addCircle}>
          <CircleIcon size={14} aria-hidden="true" />
          + Circle
        </button>
        <button type="button" className={styles.toolBtn} onClick={addTriangle}>
          + Triangle
        </button>
        <button type="button" className={styles.toolBtn} onClick={addDividerLine}>
          <Minus size={14} aria-hidden="true" />
          + Line
        </button>
        <button
          type="button"
          className={styles.toolBtn}
          data-active={showIconsTray}
          onClick={() => setShowIconsTray((v) => !v)}
        >
          <Sparkle size={14} aria-hidden="true" />
          + Icons
        </button>
        <span className={styles.toolDivider} aria-hidden="true" />
        <button type="button" className={styles.toolBtn} onClick={() => logoInputRef.current?.click()}>
          <ImageIcon size={14} aria-hidden="true" />
          + Logo / Image
        </button>
        <input
          ref={logoInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          style={{ display: "none" }}
          onChange={(e) => void handleImageUpload(e)}
        />
        <input
          ref={bgImageInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          style={{ display: "none" }}
          onChange={(e) => void handleBgImageUpload(e)}
        />
        <button type="button" className={styles.toolBtn} onClick={() => void addQrCode()}>
          <GridFour size={14} aria-hidden="true" />
          + Live QR Code
        </button>
      </div>

      {showIconsTray && (
        <div className={styles.subToolbar} role="group" aria-label="Insert vector icon">
          <span className={styles.subLabel}>Vector Icons:</span>
          {VECTOR_ICON_SHAPES.map((ic) => (
            <button key={ic.id} type="button" className={styles.toolBtn} onClick={() => addVectorIcon(ic.path, ic.label)}>
              + {ic.label}
            </button>
          ))}
        </div>
      )}

      <div className={styles.subToolbar} role="group" aria-label="Quick insert your contact details">
        <span className={styles.subLabel}>Your Details:</span>
        {quickFields.map((item) => (
          <button
            key={item.label}
            type="button"
            className={styles.toolBtn}
            onClick={() => addText(item.value, { heading: item.heading, fontSize: item.heading ? 36 : 18 })}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className={styles.workspace}>
        <div className={styles.stageColumn}>
          <div className={styles.stageFrame} ref={stageRef}>
            <div className={styles.canvasWrap}>
              <canvas ref={canvasElRef} aria-label={`${activeSide} business card canvas`} />
              {showGrid && <div className={styles.gridOverlay} data-vertical={isVertical} aria-hidden="true" />}
              {showGuides && (
                <div className={styles.guideOverlay} aria-hidden="true">
                  <div className={styles.trimGuide} data-vertical={isVertical} />
                  <div className={styles.safeGuide} data-vertical={isVertical} />
                </div>
              )}
              {snapGuides.vLines.map((pct, i) => (
                <div key={`v-${i}`} className={styles.snapLineV} style={{ left: `${pct}%` }} aria-hidden="true" />
              ))}
              {snapGuides.hLines.map((pct, i) => (
                <div key={`h-${i}`} className={styles.snapLineH} style={{ top: `${pct}%` }} aria-hidden="true" />
              ))}
            </div>
          </div>

          <div className={styles.guideLegend}>
            <span>
              300 DPI · {isVertical ? '2.25" × 3.75"' : '3.75" × 2.25"'} with bleed
            </span>
            <div className={styles.legendPills}>
              <span className={styles.legendSwatch}>
                <span className={styles.swatchTrim} /> Trim ({isVertical ? '2" × 3.5"' : '3.5" × 2"'})
              </span>
              <span className={styles.legendSwatch}>
                <span className={styles.swatchSafe} /> Safe zone
              </span>
            </div>
          </div>
          {statusMsg && (
            <p className="muted small" role="status" style={{ margin: 0 }}>
              {statusMsg}
            </p>
          )}
        </div>

        <StudioInspector
          activeSide={activeSide}
          selection={selection}
          background={background}
          layers={layers}
          onUpdateSelected={updateSelected}
          onUpdateTransform={updateTransform}
          onToggleUppercase={toggleUppercase}
          onToggleShadow={toggleShadow}
          onToggleLock={toggleLock}
          onFlipSelected={flipSelected}
          onFitSelectedToCard={fitSelectedToCard}
          onAlignSelected={alignSelected}
          onReorderSelected={reorderSelected}
          onDuplicateSelected={() => void duplicateSelected()}
          onDeleteSelected={deleteSelected}
          onSetSolidBg={setSolidBg}
          onSetGradientBg={setGradientBg}
          onUploadBgImage={() => bgImageInputRef.current?.click()}
          onClearBgImage={clearBgImage}
          onApplyBgBothSides={applyBgBothSides}
          onClearSide={() => void clearSide()}
          onSelectLayer={selectLayer}
          onToggleLayerVisible={toggleLayerVisible}
          onToggleLayerLock={toggleLayerLock}
          onMoveLayer={moveLayer}
          onDeleteLayer={deleteLayer}
        />
      </div>

      <div className={styles.templatesBar}>
        <div className={styles.templatesHeader}>
          <strong style={{ fontSize: 13 }}>Templates</strong>
        </div>
        <div className={styles.templatesGrid}>
          {STUDIO_TEMPLATE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={styles.templateChip}
              data-selected={selectedPreset === preset.id}
              onClick={() => void applyTemplate(preset.id)}
            >
              {preset.id === "blank" ? (
                <div className={styles.templateBlankPreview}>+ Blank</div>
              ) : (
                <div className={styles.templatePreview} style={{ background: preset.bg }}>
                  <span
                    style={{
                      position: "absolute",
                      left: preset.edgeBar === "left" ? 0 : 8,
                      top: preset.edgeBar === "top" ? 0 : 8,
                      width: preset.edgeBar === "left" ? 6 : preset.edgeBar === "top" ? "100%" : 24,
                      height: preset.edgeBar === "left" ? "100%" : preset.edgeBar === "top" ? 5 : 3,
                      background: preset.accent
                    }}
                  />
                  <span
                    style={{
                      position: "absolute",
                      left: 14,
                      bottom: 10,
                      width: "52%",
                      height: 4,
                      borderRadius: 2,
                      background: preset.text,
                      opacity: 0.85
                    }}
                  />
                </div>
              )}
              <span className={styles.templateMeta}>
                <span>{preset.label}</span>
                <span className={styles.templateTag}>{preset.tag}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
});
