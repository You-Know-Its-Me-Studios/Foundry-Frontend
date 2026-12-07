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
  Line,
  Rect,
  StaticCanvas,
  Textbox
} from "fabric";
import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowDown,
  ArrowUp,
  ArrowsClockwise,
  Circle as CircleIcon,
  Copy,
  Eye,
  EyeSlash,
  GridFour,
  Image as ImageIcon,
  Minus,
  SquaresFour,
  TextB,
  TextItalic,
  TextT,
  Trash
} from "@/components/icons";
import type { StarterCardTemplate } from "./CardArt";
import {
  buildBackTemplateJson,
  buildFrontTemplateJson,
  CARD_CANVAS_HEIGHT,
  CARD_CANVAS_WIDTH,
  CARD_EXPORT_MULTIPLIER,
  generateQrDataUrl,
  getPreset,
  STUDIO_FONTS,
  STUDIO_TEMPLATE_PRESETS
} from "./cardTemplates";
import { buildBusinessCardPrintPdf } from "./exportCardPdf";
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

interface SelectionState {
  kind: "none" | "text" | "shape" | "image";
  fill: string;
  stroke: string;
  strokeWidth: number;
  opacity: number;
  fontFamily: string;
  fontSize: number;
  fontWeight: string;
  fontStyle: string;
  textAlign: string;
}

const DEFAULT_SELECTION: SelectionState = {
  kind: "none",
  fill: "#F4F7FF",
  stroke: "#6C82FF",
  strokeWidth: 0,
  opacity: 1,
  fontFamily: "IBM Plex Sans",
  fontSize: 22,
  fontWeight: "400",
  fontStyle: "normal",
  textAlign: "left"
};

const BG_SWATCHES = ["#101726", "#0B0F1A", "#111215", "#1A2232", "#F7F5F0", "#FFFFFF", "#E6EAF0", "#1C2A24"];

function toHex(value: unknown, fallback: string): string {
  if (typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value.trim())) {
    return value.trim().toUpperCase();
  }
  return fallback;
}

async function readImageFileAsDataUrl(file: File, maxDim = 600): Promise<string> {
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
  return {
    kind: isText ? "text" : isImage ? "image" : "shape",
    fill: toHex(obj.fill, isText ? "#F4F7FF" : "#6C82FF"),
    stroke: toHex(obj.stroke, "#6C82FF"),
    strokeWidth: typeof obj.strokeWidth === "number" ? obj.strokeWidth : 0,
    opacity: typeof obj.opacity === "number" ? obj.opacity : 1,
    fontFamily: isText && typeof tb.fontFamily === "string" ? tb.fontFamily : "IBM Plex Sans",
    fontSize: isText && typeof tb.fontSize === "number" ? Math.round(tb.fontSize) : 22,
    fontWeight: isText ? String(tb.fontWeight || "400") : "400",
    fontStyle: isText ? String(tb.fontStyle || "normal") : "normal",
    textAlign: isText ? String(tb.textAlign || "left") : "left"
  };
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
  }
>(function CanvasCardStudio(
  { activeTemplate, card, shareUrl, initialLayout, onSelectTemplate, onLayoutChange },
  ref
) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasElRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<Canvas | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeSide, setActiveSide] = useState<CardSide>("front");
  const activeSideRef = useRef<CardSide>("front");
  const [showGuides, setShowGuides] = useState(true);
  const [bgColor, setBgColor] = useState("#101726");
  const [selection, setSelection] = useState<SelectionState>(DEFAULT_SELECTION);
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [historyCounts, setHistoryCounts] = useState({ undo: 0, redo: 0 });

  const sidesRef = useRef<{ front: Record<string, unknown>; back: Record<string, unknown> }>({
    front: initialLayout?.front ?? buildFrontTemplateJson(getPreset(activeTemplate), card),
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
      onLayoutChangeRef.current({
        version: 1,
        front: sidesRef.current.front,
        back: sidesRef.current.back
      });
    },
    [pushHistory]
  );

  const loadJsonIntoCanvas = useCallback(
    async (json: Record<string, unknown>, side: CardSide, resetHistory = false) => {
      const canvas = fabricRef.current;
      if (!canvas) return;
      loadingRef.current = true;
      try {
        canvas.discardActiveObject();
        await canvas.loadFromJSON(json);
        canvas.renderAll();
        setBgColor(toHex(canvas.backgroundColor, "#101726"));
        setSelection(DEFAULT_SELECTION);
        const normalized = canvas.toJSON() as Record<string, unknown>;
        sidesRef.current[side] = normalized;
        if (resetHistory) {
          historyRef.current[side] = { stack: [normalized], index: 0 };
        }
        syncHistoryCounts(side);
      } finally {
        loadingRef.current = false;
      }
    },
    [syncHistoryCounts]
  );

  // Initialize Fabric.js Canvas once on mount + attach ResizeObserver & keyboard shortcuts
  useEffect(() => {
    const el = canvasElRef.current;
    if (!el) return;

    const canvas = new Canvas(el, {
      width: CARD_CANVAS_WIDTH,
      height: CARD_CANVAS_HEIGHT,
      preserveObjectStacking: true,
      selection: true
    });
    fabricRef.current = canvas;

    const refreshSelection = () => {
      setSelection(readSelectionState(canvas.getActiveObject()));
    };
    const handleMutation = () => {
      if (loadingRef.current) return;
      refreshSelection();
      commitCurrentCanvas(true);
    };

    canvas.on("selection:created", refreshSelection);
    canvas.on("selection:updated", refreshSelection);
    canvas.on("selection:cleared", () => setSelection(DEFAULT_SELECTION));
    canvas.on("object:modified", handleMutation);
    canvas.on("text:changed", () => {
      if (!loadingRef.current) commitCurrentCanvas(false);
    });

    const resize = () => {
      const stage = stageRef.current;
      if (!stage) return;
      const available = Math.max(240, stage.clientWidth - 36);
      const displayW = Math.min(CARD_CANVAS_WIDTH, available);
      const displayH = Math.round(displayW * (CARD_CANVAS_HEIGHT / CARD_CANVAS_WIDTH));
      canvas.setDimensions({ width: `${displayW}px`, height: `${displayH}px` }, { cssOnly: true });
    };
    resize();
    const rafId = window.requestAnimationFrame(resize);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    if (ro && stageRef.current) ro.observe(stageRef.current);

    // Hydrate initial front & back layouts
    let cancelled = false;
    void (async () => {
      const preset = getPreset(activeTemplate);
      if (!initialLayout?.back) {
        sidesRef.current.back = await buildBackTemplateJson(preset, card, shareUrl);
      }
      if (cancelled) return;
      await loadJsonIntoCanvas(sidesRef.current.front, "front", true);
      historyRef.current.back = { stack: [sidesRef.current.back], index: 0 };
    })();

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      fabricRef.current = null;
      void canvas.dispose();
    };
    // Mount once for the studio lifecycle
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

  const handleUndo = useCallback(async () => {
    const side = activeSideRef.current;
    const h = historyRef.current[side];
    if (h.index <= 0) return;
    h.index -= 1;
    await loadJsonIntoCanvas(h.stack[h.index], side, false);
    onLayoutChangeRef.current({ version: 1, front: sidesRef.current.front, back: sidesRef.current.back });
  }, [loadJsonIntoCanvas]);

  const handleRedo = useCallback(async () => {
    const side = activeSideRef.current;
    const h = historyRef.current[side];
    if (h.index >= h.stack.length - 1) return;
    h.index += 1;
    await loadJsonIntoCanvas(h.stack[h.index], side, false);
    onLayoutChangeRef.current({ version: 1, front: sidesRef.current.front, back: sidesRef.current.back });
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

  // Keyboard shortcuts: Delete/Backspace + Ctrl/Cmd+Z / Shift+Z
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

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) void handleRedo();
        else void handleUndo();
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && canvas.getActiveObjects().length > 0) {
        e.preventDefault();
        deleteSelected();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteSelected, handleRedo, handleUndo]);

  const applyTemplate = async (templateId: StarterCardTemplate) => {
    const preset = getPreset(templateId);
    onSelectTemplate(templateId);
    const frontJson = buildFrontTemplateJson(preset, card);
    const backJson = await buildBackTemplateJson(preset, card, shareUrl);
    sidesRef.current = { front: frontJson, back: backJson };
    historyRef.current.front = { stack: [frontJson], index: 0 };
    historyRef.current.back = { stack: [backJson], index: 0 };
    await loadJsonIntoCanvas(sidesRef.current[activeSideRef.current], activeSideRef.current, true);
    onLayoutChangeRef.current({ version: 1, front: sidesRef.current.front, back: sidesRef.current.back });
    setStatusMsg(`Loaded ${preset.label} template.`);
  };

  const addText = (heading: boolean) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const isLightBg = bgColor === "#F7F5F0" || bgColor === "#FFFFFF" || bgColor === "#E6EAF0";
    const tb = new Textbox(heading ? "Heading" : "Double-click to edit", {
      originX: "left",
      originY: "top",
      left: 120,
      top: heading ? 120 : 210,
      width: 340,
      fontFamily: heading ? "IBM Plex Sans Condensed" : "IBM Plex Sans",
      fontSize: heading ? 36 : 18,
      fontWeight: heading ? "700" : "400",
      fill: isLightBg ? "#171A21" : "#F4F7FF"
    });
    canvas.add(tb);
    canvas.setActiveObject(tb);
    canvas.renderAll();
    setSelection(readSelectionState(tb));
    commitCurrentCanvas(true);
  };

  const addRect = () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const rect = new Rect({
      originX: "left",
      originY: "top",
      left: 260,
      top: 175,
      width: 180,
      height: 80,
      fill: "#6C82FF",
      rx: 8,
      ry: 8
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
      left: 325,
      top: 175,
      radius: 48,
      fill: "#DFB864"
    });
    canvas.add(circle);
    canvas.setActiveObject(circle);
    canvas.renderAll();
    setSelection(readSelectionState(circle));
    commitCurrentCanvas(true);
  };

  const addDividerLine = () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const line = new Line([120, 225, 420, 225], {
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

  const addQrCode = async () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const qrTarget = shareUrl || card.website || "https://joinfoundry.xyz";
    const dataUrl = await generateQrDataUrl(qrTarget, "#0D111A", "#FFFFFF");
    const img = await FabricImage.fromURL(dataUrl);
    img.set({
      originX: "left",
      originY: "top",
      left: 520,
      top: 145,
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
    if (!file || !fabricRef.current) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, 600);
      const img = await FabricImage.fromURL(dataUrl);
      const maxW = 220;
      const maxH = 160;
      const scale = Math.min(maxW / (img.width || maxW), maxH / (img.height || maxH), 1);
      img.set({
        originX: "left",
        originY: "top",
        left: Math.round((CARD_CANVAS_WIDTH - (img.width || 100) * scale) / 2),
        top: Math.round((CARD_CANVAS_HEIGHT - (img.height || 100) * scale) / 2),
        scaleX: scale,
        scaleY: scale
      });
      fabricRef.current.add(img);
      fabricRef.current.setActiveObject(img);
      fabricRef.current.renderAll();
      setSelection(readSelectionState(img));
      commitCurrentCanvas(true);
      setStatusMsg(`Added ${file.name} to card.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Could not load image.");
    }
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

  const updateBackground = (hex: string) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    setBgColor(hex);
    canvas.backgroundColor = hex;
    canvas.renderAll();
    commitCurrentCanvas(true);
  };

  const centerSelected = (axis: "h" | "v") => {
    const canvas = fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;
    const bounds = obj.getBoundingRect();
    if (axis === "h") {
      obj.set("left", (obj.left ?? 0) + (CARD_CANVAS_WIDTH / 2 - (bounds.left + bounds.width / 2)));
    } else {
      obj.set("top", (obj.top ?? 0) + (CARD_CANVAS_HEIGHT / 2 - (bounds.top + bounds.height / 2)));
    }
    obj.setCoords();
    canvas.renderAll();
    commitCurrentCanvas(true);
  };

  const duplicateSelected = async () => {
    const canvas = fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;
    const cloned = await obj.clone();
    cloned.set({
      left: (obj.left ?? 40) + 18,
      top: (obj.top ?? 40) + 18
    });
    canvas.add(cloned);
    canvas.setActiveObject(cloned);
    canvas.renderAll();
    setSelection(readSelectionState(cloned));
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

    const offscreen = new StaticCanvas(undefined, {
      width: CARD_CANVAS_WIDTH,
      height: CARD_CANVAS_HEIGHT
    });
    try {
      await offscreen.loadFromJSON(sidesRef.current[side]);
      offscreen.renderAll();
      return offscreen.toDataURL({ format: "png", multiplier: CARD_EXPORT_MULTIPLIER });
    } finally {
      await offscreen.dispose();
    }
  }, []);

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
          title
        });
      },
      getLayoutSnapshot: () => {
        commitCurrentCanvas(false);
        return {
          version: 1,
          front: sidesRef.current.front,
          back: sidesRef.current.back
        };
      }
    }),
    [commitCurrentCanvas, renderSideToPngDataUrl]
  );

  return (
    <section className={styles.studio} aria-label="Business Card Canvas Studio">
      <div className={styles.topBar}>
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
            Back Side (QR)
          </button>
        </div>

        <div className={styles.topActions}>
          <button
            type="button"
            className={styles.toolBtn}
            onClick={() => void handleUndo()}
            disabled={historyCounts.undo === 0}
            title="Undo (Ctrl+Z)"
          >
            <ArrowCounterClockwise size={15} aria-hidden="true" />
            Undo
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            onClick={() => void handleRedo()}
            disabled={historyCounts.redo === 0}
            title="Redo (Ctrl+Shift+Z)"
          >
            <ArrowClockwise size={15} aria-hidden="true" />
            Redo
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            data-active={showGuides}
            onClick={() => setShowGuides((v) => !v)}
          >
            {showGuides ? <Eye size={15} aria-hidden="true" /> : <EyeSlash size={15} aria-hidden="true" />}
            Print Guides
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            onClick={() => void applyTemplate(activeTemplate)}
            title="Rebuild front & back from your current Contact Details below"
          >
            <ArrowsClockwise size={15} aria-hidden="true" />
            Sync Contact Details
          </button>
        </div>
      </div>

      <div className={styles.toolbar} role="toolbar" aria-label="Insert card elements">
        <button type="button" className={styles.toolBtn} onClick={() => addText(true)}>
          <TextT size={15} aria-hidden="true" />
          + Heading
        </button>
        <button type="button" className={styles.toolBtn} onClick={() => addText(false)}>
          <TextT size={14} aria-hidden="true" />
          + Text
        </button>
        <button type="button" className={styles.toolBtn} onClick={addRect}>
          <SquaresFour size={15} aria-hidden="true" />
          + Box
        </button>
        <button type="button" className={styles.toolBtn} onClick={addCircle}>
          <CircleIcon size={15} aria-hidden="true" />
          + Circle
        </button>
        <button type="button" className={styles.toolBtn} onClick={addDividerLine}>
          <Minus size={15} aria-hidden="true" />
          + Line
        </button>
        <span className={styles.toolDivider} aria-hidden="true" />
        <button type="button" className={styles.toolBtn} onClick={() => fileInputRef.current?.click()}>
          <ImageIcon size={15} aria-hidden="true" />
          + Logo / Image
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          style={{ display: "none" }}
          onChange={(e) => void handleImageUpload(e)}
        />
        <button type="button" className={styles.toolBtn} onClick={() => void addQrCode()}>
          <GridFour size={15} aria-hidden="true" />
          + Live QR Code
        </button>
      </div>

      <div className={styles.workspace}>
        <div className={styles.stageColumn}>
          <div className={styles.stageFrame} ref={stageRef}>
            <div className={styles.canvasWrap}>
              <canvas ref={canvasElRef} aria-label={`Interactive ${activeSide} business card canvas`} />
              {showGuides && (
                <div className={styles.guideOverlay} aria-hidden="true">
                  <div className={styles.trimGuide} />
                  <div className={styles.safeGuide} />
                </div>
              )}
            </div>
          </div>

          <div className={styles.guideLegend}>
            <span>Drag, resize, rotate, or double-click any text to edit inline. Exports at 300 DPI (3.75&quot; &times; 2.25&quot; with bleed).</span>
            <div className={styles.legendPills}>
              <span className={styles.legendSwatch}>
                <span className={styles.swatchTrim} /> Trim edge (3.5&quot; &times; 2&quot;)
              </span>
              <span className={styles.legendSwatch}>
                <span className={styles.swatchSafe} /> Keep text inside safe zone
              </span>
            </div>
          </div>
          {statusMsg && (
            <p className="muted small" role="status" style={{ margin: 0 }}>
              {statusMsg}
            </p>
          )}
        </div>

        <aside className={styles.inspector} aria-label="Selected element properties">
          {selection.kind === "none" ? (
            <>
              <h3 className={styles.inspectorTitle}>Card Background ({activeSide})</h3>
              <div className={styles.controlGroup}>
                <label htmlFor="studio-bg-color">Background Color</label>
                <div className={styles.controlRow}>
                  <input
                    id="studio-bg-color"
                    type="color"
                    className={styles.colorInput}
                    value={bgColor}
                    onChange={(e) => updateBackground(e.target.value)}
                  />
                  <input
                    type="text"
                    className={styles.compactInput}
                    value={bgColor}
                    maxLength={7}
                    onChange={(e) => {
                      const v = e.target.value.toUpperCase();
                      setBgColor(v);
                      if (/^#[0-9A-F]{6}$/.test(v)) updateBackground(v);
                    }}
                  />
                </div>
              </div>
              <div className={styles.swatches}>
                {BG_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    className={styles.swatchBtn}
                    style={{ background: hex }}
                    title={hex}
                    aria-label={`Set background to ${hex}`}
                    onClick={() => updateBackground(hex)}
                  />
                ))}
              </div>
              <p className="muted small" style={{ margin: 0 }}>
                Click any text, shape, logo, or QR code on the card to style, align, reorder, or delete it.
              </p>
            </>
          ) : (
            <>
              <h3 className={styles.inspectorTitle}>
                {selection.kind === "text" ? "Text Style" : selection.kind === "image" ? "Image / QR" : "Shape Style"}
              </h3>

              {selection.kind === "text" && (
                <>
                  <div className={styles.controlGroup}>
                    <label htmlFor="studio-font">Font</label>
                    <select
                      id="studio-font"
                      className={styles.compactSelect}
                      value={selection.fontFamily}
                      onChange={(e) => updateSelected({ fontFamily: e.target.value })}
                    >
                      {STUDIO_FONTS.map((font) => (
                        <option key={font} value={font}>
                          {font}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.controlGroup}>
                    <label htmlFor="studio-font-size">Size ({selection.fontSize}px)</label>
                    <input
                      id="studio-font-size"
                      type="range"
                      min={10}
                      max={72}
                      value={selection.fontSize}
                      onChange={(e) => updateSelected({ fontSize: Number(e.target.value) })}
                    />
                  </div>

                  <div className={styles.controlRow}>
                    <button
                      type="button"
                      className={styles.toolBtn}
                      data-active={selection.fontWeight === "700" || selection.fontWeight === "bold"}
                      onClick={() =>
                        updateSelected({
                          fontWeight: selection.fontWeight === "700" || selection.fontWeight === "bold" ? "400" : "700"
                        })
                      }
                      aria-label="Bold"
                    >
                      <TextB size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={styles.toolBtn}
                      data-active={selection.fontStyle === "italic"}
                      onClick={() => updateSelected({ fontStyle: selection.fontStyle === "italic" ? "normal" : "italic" })}
                      aria-label="Italic"
                    >
                      <TextItalic size={15} aria-hidden="true" />
                    </button>
                    {(["left", "center", "right"] as const).map((align) => (
                      <button
                        key={align}
                        type="button"
                        className={styles.toolBtn}
                        data-active={selection.textAlign === align}
                        onClick={() => updateSelected({ textAlign: align })}
                      >
                        {align[0].toUpperCase()}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {selection.kind !== "image" && (
                <div className={styles.controlGroup}>
                  <label htmlFor="studio-fill-color">{selection.kind === "text" ? "Text Color" : "Fill Color"}</label>
                  <div className={styles.controlRow}>
                    <input
                      id="studio-fill-color"
                      type="color"
                      className={styles.colorInput}
                      value={selection.fill}
                      onChange={(e) => updateSelected({ fill: e.target.value })}
                    />
                    <input
                      type="text"
                      className={styles.compactInput}
                      value={selection.fill}
                      maxLength={7}
                      onChange={(e) => {
                        const v = e.target.value.toUpperCase();
                        if (/^#[0-9A-F]{6}$/.test(v)) updateSelected({ fill: v });
                      }}
                    />
                  </div>
                </div>
              )}

              {selection.kind === "shape" && (
                <div className={styles.controlGroup}>
                  <label htmlFor="studio-stroke-color">Border / Line Color</label>
                  <div className={styles.controlRow}>
                    <input
                      id="studio-stroke-color"
                      type="color"
                      className={styles.colorInput}
                      value={selection.stroke}
                      onChange={(e) => updateSelected({ stroke: e.target.value, strokeWidth: Math.max(1, selection.strokeWidth) })}
                    />
                    <input
                      type="number"
                      min={0}
                      max={16}
                      className={styles.compactInput}
                      value={selection.strokeWidth}
                      onChange={(e) => updateSelected({ strokeWidth: Math.max(0, Number(e.target.value) || 0) })}
                    />
                  </div>
                </div>
              )}

              <div className={styles.controlGroup}>
                <label htmlFor="studio-opacity">Opacity ({Math.round(selection.opacity * 100)}%)</label>
                <input
                  id="studio-opacity"
                  type="range"
                  min={10}
                  max={100}
                  value={Math.round(selection.opacity * 100)}
                  onChange={(e) => updateSelected({ opacity: Number(e.target.value) / 100 })}
                />
              </div>

              <div className={styles.controlGroup}>
                <label>Align &amp; Layers</label>
                <div className={styles.controlRow}>
                  <button type="button" className={styles.toolBtn} onClick={() => centerSelected("h")}>
                    Center H
                  </button>
                  <button type="button" className={styles.toolBtn} onClick={() => centerSelected("v")}>
                    Center V
                  </button>
                  <button type="button" className={styles.toolBtn} onClick={() => reorderSelected("up")} title="Bring Forward">
                    <ArrowUp size={14} aria-hidden="true" />
                  </button>
                  <button type="button" className={styles.toolBtn} onClick={() => reorderSelected("down")} title="Send Backward">
                    <ArrowDown size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className={styles.controlRow}>
                <button type="button" className={styles.toolBtn} onClick={() => void duplicateSelected()}>
                  <Copy size={14} aria-hidden="true" />
                  Duplicate
                </button>
                <button type="button" className={styles.toolBtn} onClick={deleteSelected}>
                  <Trash size={14} aria-hidden="true" />
                  Delete
                </button>
              </div>
            </>
          )}
        </aside>
      </div>

      <div className={styles.templatesBar}>
        <div className={styles.templatesHeader}>
          <strong style={{ fontSize: 13 }}>Starter Templates</strong>
          <span className="muted small">Click a preset to start clean with your details, then customize freely.</span>
        </div>
        <div className={styles.templatesGrid}>
          {STUDIO_TEMPLATE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={styles.templateChip}
              data-selected={activeTemplate === preset.id}
              onClick={() => void applyTemplate(preset.id)}
            >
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
