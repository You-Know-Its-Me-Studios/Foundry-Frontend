import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { Canvas, Shadow, Textbox } from "fabric";
import { CARD_SAFE_PX, cardDimensions, type CardOrientation } from "../cardTemplates";
import type { AlignMode, SelectionState } from "../StudioInspector";
import { DEFAULT_SELECTION, readSelectionState } from "./fabricHelpers";

export interface SelectionLayerActionsContext {
  fabricRef: MutableRefObject<Canvas | null>;
  orientationRef: MutableRefObject<CardOrientation>;
  setSelection: Dispatch<SetStateAction<SelectionState>>;
  syncLayers: () => void;
  commitCurrentCanvas: (recordHistory?: boolean) => void;
}

export function createSelectionLayerActions(ctx: SelectionLayerActionsContext) {
  const deleteSelected = () => {
    const canvas = ctx.fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObjects();
    if (!active.length) return;
    for (const obj of active) canvas.remove(obj);
    canvas.discardActiveObject();
    canvas.renderAll();
    ctx.setSelection(DEFAULT_SELECTION);
    ctx.commitCurrentCanvas(true);
  };

  const duplicateSelected = async () => {
    const canvas = ctx.fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || canvas.disposed || !obj) return;
    const cloned = await obj.clone();
    if (ctx.fabricRef.current !== canvas || canvas.disposed) return;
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
    ctx.setSelection(readSelectionState(cloned));
    ctx.commitCurrentCanvas(true);
  };

  const updateSelected = (patch: Record<string, unknown>) => {
    const canvas = ctx.fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;
    obj.set(patch);
    canvas.renderAll();
    ctx.setSelection(readSelectionState(obj));
    ctx.commitCurrentCanvas(true);
  };

  const updateTransform = (
    patch: Partial<{ left: number; top: number; width: number; height: number; angle: number }>
  ) => {
    const canvas = ctx.fabricRef.current;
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
    ctx.setSelection(readSelectionState(obj));
    ctx.commitCurrentCanvas(true);
  };

  const toggleUppercase = () => {
    const canvas = ctx.fabricRef.current;
    const obj = canvas?.getActiveObject() as Textbox | undefined;
    if (!canvas || !obj || typeof obj.text !== "string") return;
    const isAllUpper = obj.text === obj.text.toUpperCase() && obj.text !== obj.text.toLowerCase();
    obj.set(
      "text",
      isAllUpper
        ? obj.text.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase())
        : obj.text.toUpperCase()
    );
    canvas.renderAll();
    ctx.commitCurrentCanvas(true);
  };

  const toggleShadow = (enabled: boolean) => {
    const canvas = ctx.fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;
    obj.set(
      "shadow",
      enabled ? new Shadow({ color: "rgba(0,0,0,0.45)", blur: 12, offsetX: 0, offsetY: 4 }) : null
    );
    canvas.renderAll();
    ctx.setSelection(readSelectionState(obj));
    ctx.commitCurrentCanvas(true);
  };

  const toggleLock = () => {
    const canvas = ctx.fabricRef.current;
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
    ctx.setSelection(readSelectionState(obj));
    ctx.commitCurrentCanvas(true);
  };

  const flipSelected = (axis: "x" | "y") => {
    const canvas = ctx.fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;
    if (axis === "x") obj.set("flipX", !obj.flipX);
    else obj.set("flipY", !obj.flipY);
    canvas.renderAll();
    ctx.commitCurrentCanvas(true);
  };

  const fitSelectedToCard = () => {
    const canvas = ctx.fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;
    const dims = cardDimensions(ctx.orientationRef.current);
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
    ctx.setSelection(readSelectionState(obj));
    ctx.commitCurrentCanvas(true);
  };

  const alignSelected = (mode: AlignMode) => {
    const canvas = ctx.fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;
    const dims = cardDimensions(ctx.orientationRef.current);
    const bounds = obj.getBoundingRect();
    if (mode === "left") obj.set("left", (obj.left ?? 0) + (CARD_SAFE_PX - bounds.left));
    if (mode === "centerH") obj.set("left", (obj.left ?? 0) + (dims.width / 2 - (bounds.left + bounds.width / 2)));
    if (mode === "right") obj.set("left", (obj.left ?? 0) + (dims.width - CARD_SAFE_PX - (bounds.left + bounds.width)));
    if (mode === "top") obj.set("top", (obj.top ?? 0) + (CARD_SAFE_PX - bounds.top));
    if (mode === "centerV") obj.set("top", (obj.top ?? 0) + (dims.height / 2 - (bounds.top + bounds.height / 2)));
    if (mode === "bottom") obj.set("top", (obj.top ?? 0) + (dims.height - CARD_SAFE_PX - (bounds.top + bounds.height)));
    obj.setCoords();
    canvas.renderAll();
    ctx.setSelection(readSelectionState(obj));
    ctx.commitCurrentCanvas(true);
  };

  const reorderSelected = (dir: "up" | "down") => {
    const canvas = ctx.fabricRef.current;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;
    if (dir === "up") canvas.bringObjectForward(obj);
    else canvas.sendObjectBackwards(obj);
    canvas.renderAll();
    ctx.commitCurrentCanvas(true);
  };

  // Layers panel actions
  const selectLayer = (index: number) => {
    const canvas = ctx.fabricRef.current;
    const obj = canvas?.getObjects()[index];
    if (!canvas || !obj) return;
    canvas.setActiveObject(obj);
    canvas.renderAll();
    ctx.setSelection(readSelectionState(obj));
    ctx.syncLayers();
  };

  const toggleLayerVisible = (index: number) => {
    const canvas = ctx.fabricRef.current;
    const obj = canvas?.getObjects()[index];
    if (!canvas || !obj) return;
    obj.set("visible", obj.visible === false);
    if (obj.visible === false && canvas.getActiveObject() === obj) canvas.discardActiveObject();
    canvas.renderAll();
    ctx.commitCurrentCanvas(true);
  };

  const toggleLayerLock = (index: number) => {
    const canvas = ctx.fabricRef.current;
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
    if (canvas.getActiveObject() === obj) ctx.setSelection(readSelectionState(obj));
    ctx.commitCurrentCanvas(true);
  };

  const moveLayer = (index: number, dir: "up" | "down") => {
    const canvas = ctx.fabricRef.current;
    const obj = canvas?.getObjects()[index];
    if (!canvas || !obj) return;
    if (dir === "up") canvas.bringObjectForward(obj);
    else canvas.sendObjectBackwards(obj);
    canvas.renderAll();
    ctx.commitCurrentCanvas(true);
  };

  const deleteLayer = (index: number) => {
    const canvas = ctx.fabricRef.current;
    const obj = canvas?.getObjects()[index];
    if (!canvas || !obj) return;
    canvas.remove(obj);
    if (canvas.getActiveObject() === obj) {
      canvas.discardActiveObject();
      ctx.setSelection(DEFAULT_SELECTION);
    }
    canvas.renderAll();
    ctx.commitCurrentCanvas(true);
  };

  return {
    deleteSelected,
    duplicateSelected,
    updateSelected,
    updateTransform,
    toggleUppercase,
    toggleShadow,
    toggleLock,
    flipSelected,
    fitSelectedToCard,
    alignSelected,
    reorderSelected,
    selectLayer,
    toggleLayerVisible,
    toggleLayerLock,
    moveLayer,
    deleteLayer
  };
}
