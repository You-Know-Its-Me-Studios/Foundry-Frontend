import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, FabricObject, StaticCanvas, Textbox } from "fabric";
import {
  buildBackTemplateJson,
  buildFrontTemplateJson,
  CARD_EXPORT_MULTIPLIER,
  cardDimensions,
  getPreset,
  type CardOrientation,
  type StudioTemplateId
} from "../cardTemplates";
import { snapMovingObject, type ActiveSnapGuides } from "../cardSnapping";
import { buildBusinessCardPrintPdf } from "../exportCardPdf";
import type { BackgroundState, LayerItem, SelectionState } from "../StudioInspector";
import type { CardCanvasLayout } from "../../services/businessCard";
import { createElementActions } from "./elementActions";
import {
  DEFAULT_BG,
  DEFAULT_SELECTION,
  layerLabelFor,
  readBackgroundState,
  readSelectionState,
  type CanvasCardStudioProps,
  type CardSide
} from "./fabricHelpers";
import { createSelectionLayerActions } from "./selectionLayerActions";

export function useCanvasEngine({
  activeTemplate,
  card,
  shareUrl,
  initialLayout,
  onSelectTemplate,
  onLayoutChange
}: CanvasCardStudioProps) {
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
  const backgroundRef = useRef<BackgroundState>(background);
  backgroundRef.current = background;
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
  const onSelectTemplateRef = useRef(onSelectTemplate);
  onSelectTemplateRef.current = onSelectTemplate;
  const cardRef = useRef(card);
  cardRef.current = card;
  const shareUrlRef = useRef(shareUrl);
  shareUrlRef.current = shareUrl;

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

  const elementActions = useMemo(
    () =>
      createElementActions({
        fabricRef,
        orientationRef,
        activeSideRef,
        sidesRef,
        historyRef,
        backgroundRef,
        cardRef,
        shareUrlRef,
        onSelectTemplateRef,
        onLayoutChangeRef,
        setSelectedPreset,
        setSelection,
        setBackground,
        setStatusMsg,
        commitCurrentCanvas,
        loadJsonIntoCanvas
      }),
    [commitCurrentCanvas, loadJsonIntoCanvas]
  );

  const selectionActions = useMemo(
    () =>
      createSelectionLayerActions({
        fabricRef,
        orientationRef,
        setSelection,
        syncLayers,
        commitCurrentCanvas
      }),
    [commitCurrentCanvas, syncLayers]
  );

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
        void selectionActions.duplicateSelected();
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
        selectionActions.deleteSelected();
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
  }, [commitCurrentCanvas, handleRedo, handleUndo, selectionActions]);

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

  const exportPrintPdf = useCallback(
    async (includeBack: boolean, title?: string) => {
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
    [commitCurrentCanvas, renderSideToPngDataUrl]
  );

  const getLayoutSnapshot = useCallback((): CardCanvasLayout => {
    commitCurrentCanvas(false);
    return {
      version: 1,
      orientation: orientationRef.current,
      front: sidesRef.current.front,
      back: sidesRef.current.back
    };
  }, [commitCurrentCanvas]);

  return {
    stageRef,
    canvasElRef,
    logoInputRef,
    bgImageInputRef,
    orientation,
    selectedPreset,
    activeSide,
    showGuides,
    setShowGuides,
    showGrid,
    setShowGrid,
    snapEnabled,
    setSnapEnabled,
    showIconsTray,
    setShowIconsTray,
    snapGuides,
    background,
    selection,
    layers,
    statusMsg,
    historyCounts,
    preview3D,
    setPreview3D,
    switchSide,
    switchOrientation,
    handleUndo,
    handleRedo,
    renderSideToPngDataUrl,
    open3DPreview,
    exportPrintPdf,
    getLayoutSnapshot,
    ...elementActions,
    ...selectionActions
  };
}

export type CanvasEngine = ReturnType<typeof useCanvasEngine>;
