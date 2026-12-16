import type { ChangeEvent, Dispatch, MutableRefObject, SetStateAction } from "react";
import { Canvas, Circle, FabricImage, Gradient, Line, Path, Rect, Textbox, Triangle } from "fabric";
import type { StarterCardTemplate } from "../CardArt";
import {
  buildBackTemplateJson,
  buildFrontTemplateJson,
  cardDimensions,
  generateQrDataUrl,
  getPreset,
  type CardOrientation,
  type StudioTemplateId
} from "../cardTemplates";
import type { BackgroundState, SelectionState } from "../StudioInspector";
import type { CardCanvasLayout, RecipientBusinessCard } from "../../services/businessCard";
import {
  gradientCoords,
  isLightHexColor,
  readImageFileAsDataUrl,
  readSelectionState,
  type CardSide
} from "./fabricHelpers";

export interface ElementActionsContext {
  fabricRef: MutableRefObject<Canvas | null>;
  orientationRef: MutableRefObject<CardOrientation>;
  activeSideRef: MutableRefObject<CardSide>;
  sidesRef: MutableRefObject<{ front: Record<string, unknown>; back: Record<string, unknown> }>;
  historyRef: MutableRefObject<Record<CardSide, { stack: Record<string, unknown>[]; index: number }>>;
  backgroundRef: MutableRefObject<BackgroundState>;
  cardRef: MutableRefObject<RecipientBusinessCard>;
  shareUrlRef: MutableRefObject<string | null>;
  onSelectTemplateRef: MutableRefObject<(template: StarterCardTemplate) => void>;
  onLayoutChangeRef: MutableRefObject<(layout: CardCanvasLayout) => void>;
  setSelectedPreset: Dispatch<SetStateAction<StudioTemplateId>>;
  setSelection: Dispatch<SetStateAction<SelectionState>>;
  setBackground: Dispatch<SetStateAction<BackgroundState>>;
  setStatusMsg: Dispatch<SetStateAction<string>>;
  commitCurrentCanvas: (recordHistory?: boolean) => void;
  loadJsonIntoCanvas: (json: Record<string, unknown>, side: CardSide, resetHistory?: boolean) => Promise<void>;
}

export function createElementActions(ctx: ElementActionsContext) {
  const applyTemplate = async (templateId: StudioTemplateId) => {
    const preset = getPreset(templateId);
    ctx.setSelectedPreset(templateId);
    if (templateId !== "blank") ctx.onSelectTemplateRef.current(templateId);
    const frontJson = buildFrontTemplateJson(preset, ctx.cardRef.current, ctx.orientationRef.current);
    const backJson = await buildBackTemplateJson(
      preset,
      ctx.cardRef.current,
      ctx.shareUrlRef.current,
      ctx.orientationRef.current
    );
    ctx.sidesRef.current = { front: frontJson, back: backJson };
    ctx.historyRef.current.front = { stack: [frontJson], index: 0 };
    ctx.historyRef.current.back = { stack: [backJson], index: 0 };
    await ctx.loadJsonIntoCanvas(ctx.sidesRef.current[ctx.activeSideRef.current], ctx.activeSideRef.current, true);
    ctx.onLayoutChangeRef.current({
      version: 1,
      orientation: ctx.orientationRef.current,
      front: ctx.sidesRef.current.front,
      back: ctx.sidesRef.current.back
    });
    ctx.setStatusMsg(templateId === "blank" ? "Blank canvas loaded." : `Loaded ${preset.label} template.`);
  };

  const defaultInkColor = () => {
    const background = ctx.backgroundRef.current;
    const refHex = background.mode === "solid" ? background.color : background.gradStart;
    return isLightHexColor(refHex) ? "#111827" : "#F4F7FF";
  };

  const addText = (text: string, opts?: { heading?: boolean; fontSize?: number; width?: number }) => {
    const canvas = ctx.fabricRef.current;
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
    ctx.setSelection(readSelectionState(tb));
    ctx.commitCurrentCanvas(true);
  };

  const addRect = (pill = false) => {
    const canvas = ctx.fabricRef.current;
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
    ctx.setSelection(readSelectionState(rect));
    ctx.commitCurrentCanvas(true);
  };

  const addCircle = () => {
    const canvas = ctx.fabricRef.current;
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
    ctx.setSelection(readSelectionState(circle));
    ctx.commitCurrentCanvas(true);
  };

  const addTriangle = () => {
    const canvas = ctx.fabricRef.current;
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
    ctx.setSelection(readSelectionState(tri));
    ctx.commitCurrentCanvas(true);
  };

  const addDividerLine = () => {
    const canvas = ctx.fabricRef.current;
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
    ctx.setSelection(readSelectionState(line));
    ctx.commitCurrentCanvas(true);
  };

  const addVectorIcon = (pathData: string, label: string) => {
    const canvas = ctx.fabricRef.current;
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
    ctx.setSelection(readSelectionState(icon));
    ctx.commitCurrentCanvas(true);
    ctx.setStatusMsg(`Added ${label} icon.`);
  };

  const addQrCode = async () => {
    const canvas = ctx.fabricRef.current;
    if (!canvas || canvas.disposed) return;
    const shareUrl = ctx.shareUrlRef.current;
    const qrTarget = shareUrl || ctx.cardRef.current.website || "https://joinfoundry.xyz";
    const dataUrl = await generateQrDataUrl(qrTarget, "#0D111A", "#FFFFFF");
    const img = await FabricImage.fromURL(dataUrl);
    if (ctx.fabricRef.current !== canvas || canvas.disposed) return;
    const dims = cardDimensions(ctx.orientationRef.current);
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
    ctx.setSelection(readSelectionState(img));
    ctx.commitCurrentCanvas(true);
    ctx.setStatusMsg(
      shareUrl
        ? "Added live QR code for your digital card."
        : "Added QR code (save your card to lock in your personal share URL)."
    );
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const canvas = ctx.fabricRef.current;
    if (!file || !canvas || canvas.disposed) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, 720);
      const img = await FabricImage.fromURL(dataUrl);
      if (ctx.fabricRef.current !== canvas || canvas.disposed) return;
      const dims = cardDimensions(ctx.orientationRef.current);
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
      ctx.setSelection(readSelectionState(img));
      ctx.commitCurrentCanvas(true);
      ctx.setStatusMsg(`Added ${file.name} to card.`);
    } catch (err) {
      ctx.setStatusMsg(err instanceof Error ? err.message : "Could not load image.");
    }
  };

  const handleBgImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const canvas = ctx.fabricRef.current;
    if (!file || !canvas || canvas.disposed) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, 960);
      const img = await FabricImage.fromURL(dataUrl);
      if (ctx.fabricRef.current !== canvas || canvas.disposed) return;
      const dims = cardDimensions(ctx.orientationRef.current);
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
      ctx.setBackground((prev) => ({ ...prev, hasBgImage: true }));
      ctx.commitCurrentCanvas(true);
      ctx.setStatusMsg(`Applied ${file.name} as full-bleed background.`);
    } catch (err) {
      ctx.setStatusMsg(err instanceof Error ? err.message : "Could not load background image.");
    }
  };

  const clearBgImage = () => {
    const canvas = ctx.fabricRef.current;
    if (!canvas) return;
    canvas.backgroundImage = undefined;
    canvas.renderAll();
    ctx.setBackground((prev) => ({ ...prev, hasBgImage: false }));
    ctx.commitCurrentCanvas(true);
  };

  const setSolidBg = (hex: string) => {
    const canvas = ctx.fabricRef.current;
    if (!canvas) return;
    canvas.backgroundColor = hex;
    canvas.renderAll();
    ctx.setBackground((prev) => ({ ...prev, mode: "solid", color: hex.toUpperCase() }));
    ctx.commitCurrentCanvas(true);
  };

  const setGradientBg = (start: string, end: string, angle: number) => {
    const canvas = ctx.fabricRef.current;
    if (!canvas) return;
    const dims = cardDimensions(ctx.orientationRef.current);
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
    ctx.setBackground((prev) => ({
      ...prev,
      mode: "gradient",
      gradStart: start.toUpperCase(),
      gradEnd: end.toUpperCase(),
      gradAngle: angle
    }));
    ctx.commitCurrentCanvas(true);
  };

  const applyBgBothSides = () => {
    const canvas = ctx.fabricRef.current;
    if (!canvas) return;
    const currentJson = canvas.toJSON() as Record<string, unknown>;
    const otherSide: CardSide = ctx.activeSideRef.current === "front" ? "back" : "front";
    ctx.sidesRef.current[otherSide] = {
      ...ctx.sidesRef.current[otherSide],
      background: currentJson.background,
      ...(currentJson.backgroundImage ? { backgroundImage: currentJson.backgroundImage } : { backgroundImage: undefined })
    };
    ctx.commitCurrentCanvas(true);
    ctx.setStatusMsg("Matched card background across both Front and Back.");
  };

  const clearSide = async () => {
    const canvas = ctx.fabricRef.current;
    if (!canvas) return;
    const background = ctx.backgroundRef.current;
    const json = {
      version: "7.0.0",
      background: background.mode === "solid" ? background.color : "#FFFFFF",
      objects: []
    };
    await ctx.loadJsonIntoCanvas(json, ctx.activeSideRef.current, false);
    ctx.commitCurrentCanvas(true);
    ctx.setStatusMsg(`Cleared ${ctx.activeSideRef.current} side.`);
  };

  return {
    applyTemplate,
    defaultInkColor,
    addText,
    addRect,
    addCircle,
    addTriangle,
    addDividerLine,
    addVectorIcon,
    addQrCode,
    handleImageUpload,
    handleBgImageUpload,
    clearBgImage,
    setSolidBg,
    setGradientBg,
    applyBgBothSides,
    clearSide
  };
}
