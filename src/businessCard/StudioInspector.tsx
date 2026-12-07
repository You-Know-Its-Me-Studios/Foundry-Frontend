import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeSlash,
  Image as ImageIcon,
  LockSimple,
  TextB,
  TextItalic,
  Trash
} from "@/components/icons";
import { GRADIENT_PRESETS, STUDIO_FONTS } from "./cardTemplates";
import styles from "./CanvasCardStudio.module.css";

export interface SelectionState {
  kind: "none" | "text" | "shape" | "image";
  shapeType: string;
  fill: string;
  fillTransparent: boolean;
  stroke: string;
  strokeWidth: number;
  dashed: boolean;
  rx: number;
  opacity: number;
  shadow: boolean;
  locked: boolean;
  left: number;
  top: number;
  width: number;
  height: number;
  angle: number;
  fontFamily: string;
  fontSize: number;
  fontWeight: string;
  fontStyle: string;
  underline: boolean;
  textAlign: string;
  charSpacing: number;
  lineHeight: number;
}

export interface BackgroundState {
  mode: "solid" | "gradient";
  color: string;
  gradStart: string;
  gradEnd: string;
  gradAngle: number;
  hasBgImage: boolean;
}

export interface LayerItem {
  index: number;
  label: string;
  kind: "text" | "shape" | "image";
  visible: boolean;
  locked: boolean;
  selected: boolean;
}

export type AlignMode = "left" | "centerH" | "right" | "top" | "centerV" | "bottom";

const BG_SWATCHES = ["#FFFFFF", "#F7F5F0", "#E6EAF0", "#101726", "#0B0F1A", "#111215", "#1A2232", "#142620"];

export function StudioInspector({
  activeSide,
  selection,
  background,
  layers,
  onUpdateSelected,
  onUpdateTransform,
  onToggleUppercase,
  onToggleShadow,
  onToggleLock,
  onFlipSelected,
  onFitSelectedToCard,
  onAlignSelected,
  onReorderSelected,
  onDuplicateSelected,
  onDeleteSelected,
  onSetSolidBg,
  onSetGradientBg,
  onUploadBgImage,
  onClearBgImage,
  onApplyBgBothSides,
  onClearSide,
  onSelectLayer,
  onToggleLayerVisible,
  onToggleLayerLock,
  onMoveLayer,
  onDeleteLayer
}: {
  activeSide: "front" | "back";
  selection: SelectionState;
  background: BackgroundState;
  layers: LayerItem[];
  onUpdateSelected: (patch: Record<string, unknown>) => void;
  onUpdateTransform: (patch: Partial<{ left: number; top: number; width: number; height: number; angle: number }>) => void;
  onToggleUppercase: () => void;
  onToggleShadow: (enabled: boolean) => void;
  onToggleLock: () => void;
  onFlipSelected: (axis: "x" | "y") => void;
  onFitSelectedToCard: () => void;
  onAlignSelected: (mode: AlignMode) => void;
  onReorderSelected: (dir: "up" | "down") => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onSetSolidBg: (hex: string) => void;
  onSetGradientBg: (start: string, end: string, angle: number) => void;
  onUploadBgImage: () => void;
  onClearBgImage: () => void;
  onApplyBgBothSides: () => void;
  onClearSide: () => void;
  onSelectLayer: (index: number) => void;
  onToggleLayerVisible: (index: number) => void;
  onToggleLayerLock: (index: number) => void;
  onMoveLayer: (index: number, dir: "up" | "down") => void;
  onDeleteLayer: (index: number) => void;
}) {
  const [tab, setTab] = useState<"style" | "layers">("style");

  return (
    <aside className={styles.inspector} aria-label="Studio properties and layers">
      <div className={styles.inspectorTabs} role="tablist" aria-label="Inspector sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "style"}
          className={styles.inspectorTab}
          data-active={tab === "style"}
          onClick={() => setTab("style")}
        >
          Style
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "layers"}
          className={styles.inspectorTab}
          data-active={tab === "layers"}
          onClick={() => setTab("layers")}
        >
          Layers ({layers.length})
        </button>
      </div>

      {tab === "layers" ? (
        <div className={styles.layersList}>
          {layers.length === 0 ? (
            <p className="muted small" style={{ margin: 0 }}>
              This side is blank. Add text, shapes, icons, a logo, or a QR code from the toolbar.
            </p>
          ) : (
            [...layers].reverse().map((layer) => (
              <div
                key={layer.index}
                className={styles.layerRow}
                data-selected={layer.selected}
              >
                <button
                  type="button"
                  className={styles.layerSelectBtn}
                  onClick={() => onSelectLayer(layer.index)}
                  title={layer.label}
                >
                  {layer.label}
                </button>
                <div className={styles.layerActions}>
                  <button
                    type="button"
                    className={styles.iconMiniBtn}
                    title="Move layer up"
                    onClick={() => onMoveLayer(layer.index, "up")}
                  >
                    <ArrowUp size={12} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={styles.iconMiniBtn}
                    title="Move layer down"
                    onClick={() => onMoveLayer(layer.index, "down")}
                  >
                    <ArrowDown size={12} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={styles.iconMiniBtn}
                    data-active={!layer.visible}
                    title={layer.visible ? "Hide layer" : "Show layer"}
                    onClick={() => onToggleLayerVisible(layer.index)}
                  >
                    {layer.visible ? <Eye size={12} aria-hidden="true" /> : <EyeSlash size={12} aria-hidden="true" />}
                  </button>
                  <button
                    type="button"
                    className={styles.iconMiniBtn}
                    data-active={layer.locked}
                    title={layer.locked ? "Unlock layer" : "Lock layer"}
                    onClick={() => onToggleLayerLock(layer.index)}
                  >
                    <LockSimple size={12} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={styles.iconMiniBtn}
                    title="Delete layer"
                    onClick={() => onDeleteLayer(layer.index)}
                  >
                    <Trash size={12} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : selection.kind === "none" ? (
        <div className={styles.inspectorBody}>
          <h3 className={styles.inspectorTitle}>Background ({activeSide})</h3>

          <div className={styles.controlRow}>
            <button
              type="button"
              className={styles.toolBtn}
              data-active={background.mode === "solid"}
              onClick={() => onSetSolidBg(background.color)}
            >
              Solid
            </button>
            <button
              type="button"
              className={styles.toolBtn}
              data-active={background.mode === "gradient"}
              onClick={() => onSetGradientBg(background.gradStart, background.gradEnd, background.gradAngle)}
            >
              Gradient
            </button>
          </div>

          {background.mode === "solid" ? (
            <>
              <div className={styles.controlGroup}>
                <label htmlFor="studio-bg-color">Color</label>
                <div className={styles.controlRow}>
                  <input
                    id="studio-bg-color"
                    type="color"
                    className={styles.colorInput}
                    value={background.color}
                    onChange={(e) => onSetSolidBg(e.target.value)}
                  />
                  <input
                    type="text"
                    className={styles.compactInput}
                    value={background.color}
                    maxLength={7}
                    onChange={(e) => {
                      const v = e.target.value.toUpperCase();
                      if (/^#[0-9A-F]{6}$/.test(v)) onSetSolidBg(v);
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
                    onClick={() => onSetSolidBg(hex)}
                  />
                ))}
              </div>
            </>
          ) : (
            <>
              <div className={styles.controlGroup}>
                <label>Start &amp; End Colors</label>
                <div className={styles.controlRow}>
                  <input
                    type="color"
                    className={styles.colorInput}
                    aria-label="Gradient start color"
                    value={background.gradStart}
                    onChange={(e) => onSetGradientBg(e.target.value, background.gradEnd, background.gradAngle)}
                  />
                  <input
                    type="color"
                    className={styles.colorInput}
                    aria-label="Gradient end color"
                    value={background.gradEnd}
                    onChange={(e) => onSetGradientBg(background.gradStart, e.target.value, background.gradAngle)}
                  />
                  <span className="muted small">{background.gradAngle}°</span>
                </div>
              </div>
              <div className={styles.controlGroup}>
                <label htmlFor="studio-grad-angle">Angle ({background.gradAngle}°)</label>
                <input
                  id="studio-grad-angle"
                  type="range"
                  min={0}
                  max={360}
                  step={5}
                  value={background.gradAngle}
                  onChange={(e) => onSetGradientBg(background.gradStart, background.gradEnd, Number(e.target.value))}
                />
              </div>
              <div className={styles.swatches}>
                {GRADIENT_PRESETS.map((g) => (
                  <button
                    key={g.label}
                    type="button"
                    className={styles.swatchBtn}
                    style={{ background: `linear-gradient(${g.angle}deg, ${g.start}, ${g.end})` }}
                    title={g.label}
                    aria-label={`Apply ${g.label} gradient`}
                    onClick={() => onSetGradientBg(g.start, g.end, g.angle)}
                  />
                ))}
              </div>
            </>
          )}

          <div className={styles.controlGroup}>
            <label>Background Image</label>
            <div className={styles.controlRow}>
              <button type="button" className={styles.toolBtn} onClick={onUploadBgImage}>
                <ImageIcon size={14} aria-hidden="true" />
                {background.hasBgImage ? "Replace Photo" : "Upload Photo"}
              </button>
              {background.hasBgImage && (
                <button type="button" className={styles.toolBtn} onClick={onClearBgImage}>
                  Remove
                </button>
              )}
            </div>
          </div>

          <div className={styles.controlRow}>
            <button type="button" className={styles.toolBtn} onClick={onApplyBgBothSides}>
              Match Both Sides
            </button>
            <button type="button" className={styles.toolBtn} onClick={onClearSide}>
              Clear {activeSide}
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.inspectorBody}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <h3 className={styles.inspectorTitle}>
              {selection.kind === "text" ? "Text" : selection.kind === "image" ? "Image / QR" : "Shape"}
            </h3>
            <button
              type="button"
              className={styles.toolBtn}
              data-active={selection.locked}
              onClick={onToggleLock}
              title={selection.locked ? "Unlock element" : "Lock position"}
            >
              <LockSimple size={13} aria-hidden="true" />
              {selection.locked ? "Locked" : "Lock"}
            </button>
          </div>

          {selection.kind === "text" && (
            <>
              <div className={styles.controlGroup}>
                <label htmlFor="studio-font">Font</label>
                <select
                  id="studio-font"
                  className={styles.compactSelect}
                  value={selection.fontFamily}
                  onChange={(e) => onUpdateSelected({ fontFamily: e.target.value })}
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
                <div className={styles.controlRow}>
                  <input
                    id="studio-font-size"
                    type="range"
                    min={8}
                    max={96}
                    style={{ flex: 1 }}
                    value={selection.fontSize}
                    onChange={(e) => onUpdateSelected({ fontSize: Number(e.target.value) })}
                  />
                  <input
                    type="number"
                    min={8}
                    max={140}
                    className={styles.numInput}
                    value={selection.fontSize}
                    onChange={(e) => onUpdateSelected({ fontSize: Math.max(8, Number(e.target.value) || 14) })}
                  />
                </div>
              </div>

              <div className={styles.controlRow}>
                <button
                  type="button"
                  className={styles.toolBtn}
                  data-active={selection.fontWeight === "700" || selection.fontWeight === "bold"}
                  onClick={() =>
                    onUpdateSelected({
                      fontWeight: selection.fontWeight === "700" || selection.fontWeight === "bold" ? "400" : "700"
                    })
                  }
                  aria-label="Bold"
                >
                  <TextB size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={styles.toolBtn}
                  data-active={selection.fontStyle === "italic"}
                  onClick={() => onUpdateSelected({ fontStyle: selection.fontStyle === "italic" ? "normal" : "italic" })}
                  aria-label="Italic"
                >
                  <TextItalic size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={styles.toolBtn}
                  data-active={selection.underline}
                  onClick={() => onUpdateSelected({ underline: !selection.underline })}
                  aria-label="Underline"
                >
                  <span style={{ textDecoration: "underline", fontWeight: 700 }}>U</span>
                </button>
                <button type="button" className={styles.toolBtn} onClick={onToggleUppercase} title="Toggle UPPERCASE">
                  AA
                </button>
                {(["left", "center", "right"] as const).map((align) => (
                  <button
                    key={align}
                    type="button"
                    className={styles.toolBtn}
                    data-active={selection.textAlign === align}
                    onClick={() => onUpdateSelected({ textAlign: align })}
                  >
                    {align[0].toUpperCase()}
                  </button>
                ))}
              </div>

              <div className={styles.twoCol}>
                <div className={styles.controlGroup}>
                  <label htmlFor="studio-tracking">Tracking ({selection.charSpacing})</label>
                  <input
                    id="studio-tracking"
                    type="range"
                    min={-40}
                    max={400}
                    step={10}
                    value={selection.charSpacing}
                    onChange={(e) => onUpdateSelected({ charSpacing: Number(e.target.value) })}
                  />
                </div>
                <div className={styles.controlGroup}>
                  <label htmlFor="studio-leading">Leading ({selection.lineHeight.toFixed(2)})</label>
                  <input
                    id="studio-leading"
                    type="range"
                    min={0.9}
                    max={2.2}
                    step={0.05}
                    value={selection.lineHeight}
                    onChange={(e) => onUpdateSelected({ lineHeight: Number(e.target.value) })}
                  />
                </div>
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
                  onChange={(e) => onUpdateSelected({ fill: e.target.value })}
                />
                <input
                  type="text"
                  className={styles.compactInput}
                  style={{ flex: 1 }}
                  value={selection.fillTransparent ? "NONE" : selection.fill}
                  maxLength={7}
                  onChange={(e) => {
                    const v = e.target.value.toUpperCase();
                    if (/^#[0-9A-F]{6}$/.test(v)) onUpdateSelected({ fill: v });
                  }}
                />
                {selection.kind === "shape" && (
                  <button
                    type="button"
                    className={styles.toolBtn}
                    data-active={selection.fillTransparent}
                    onClick={() => onUpdateSelected({ fill: selection.fillTransparent ? selection.fill : "transparent" })}
                  >
                    Hollow
                  </button>
                )}
              </div>
            </div>
          )}

          {selection.kind === "shape" && (
            <>
              <div className={styles.controlGroup}>
                <label htmlFor="studio-stroke-color">Border / Stroke</label>
                <div className={styles.controlRow}>
                  <input
                    id="studio-stroke-color"
                    type="color"
                    className={styles.colorInput}
                    value={selection.stroke}
                    onChange={(e) =>
                      onUpdateSelected({ stroke: e.target.value, strokeWidth: Math.max(1, selection.strokeWidth) })
                    }
                  />
                  <input
                    type="number"
                    min={0}
                    max={20}
                    className={styles.numInput}
                    value={selection.strokeWidth}
                    onChange={(e) => onUpdateSelected({ strokeWidth: Math.max(0, Number(e.target.value) || 0) })}
                  />
                  <button
                    type="button"
                    className={styles.toolBtn}
                    data-active={selection.dashed}
                    onClick={() => onUpdateSelected({ strokeDashArray: selection.dashed ? null : [8, 6] })}
                  >
                    Dashed
                  </button>
                </div>
              </div>

              {selection.shapeType === "rect" && (
                <div className={styles.controlGroup}>
                  <label htmlFor="studio-radius">Corner Radius ({selection.rx}px)</label>
                  <input
                    id="studio-radius"
                    type="range"
                    min={0}
                    max={60}
                    value={selection.rx}
                    onChange={(e) => {
                      const r = Number(e.target.value);
                      onUpdateSelected({ rx: r, ry: r });
                    }}
                  />
                </div>
              )}
            </>
          )}

          {selection.kind === "image" && (
            <div className={styles.controlRow}>
              <button type="button" className={styles.toolBtn} onClick={() => onFlipSelected("x")}>
                Flip H
              </button>
              <button type="button" className={styles.toolBtn} onClick={() => onFlipSelected("y")}>
                Flip V
              </button>
              <button type="button" className={styles.toolBtn} onClick={onFitSelectedToCard}>
                Fit Bleed
              </button>
            </div>
          )}

          <div className={styles.controlRow}>
            <div className={styles.controlGroup} style={{ flex: 1 }}>
              <label htmlFor="studio-opacity">Opacity ({Math.round(selection.opacity * 100)}%)</label>
              <input
                id="studio-opacity"
                type="range"
                min={5}
                max={100}
                value={Math.round(selection.opacity * 100)}
                onChange={(e) => onUpdateSelected({ opacity: Number(e.target.value) / 100 })}
              />
            </div>
            <button
              type="button"
              className={styles.toolBtn}
              data-active={selection.shadow}
              onClick={() => onToggleShadow(!selection.shadow)}
            >
              Shadow
            </button>
          </div>

          <div className={styles.controlGroup}>
            <label>Position, Size &amp; Angle</label>
            <div className={styles.transformGrid}>
              <label className={styles.miniField}>
                <span>X</span>
                <input
                  type="number"
                  className={styles.numInput}
                  value={selection.left}
                  onChange={(e) => onUpdateTransform({ left: Number(e.target.value) || 0 })}
                />
              </label>
              <label className={styles.miniField}>
                <span>Y</span>
                <input
                  type="number"
                  className={styles.numInput}
                  value={selection.top}
                  onChange={(e) => onUpdateTransform({ top: Number(e.target.value) || 0 })}
                />
              </label>
              <label className={styles.miniField}>
                <span>W</span>
                <input
                  type="number"
                  min={4}
                  className={styles.numInput}
                  value={selection.width}
                  onChange={(e) => onUpdateTransform({ width: Math.max(4, Number(e.target.value) || 4) })}
                />
              </label>
              <label className={styles.miniField}>
                <span>H</span>
                <input
                  type="number"
                  min={4}
                  className={styles.numInput}
                  value={selection.height}
                  onChange={(e) => onUpdateTransform({ height: Math.max(4, Number(e.target.value) || 4) })}
                />
              </label>
              <label className={styles.miniField}>
                <span>°</span>
                <input
                  type="number"
                  min={-360}
                  max={360}
                  className={styles.numInput}
                  value={selection.angle}
                  onChange={(e) => onUpdateTransform({ angle: Number(e.target.value) || 0 })}
                />
              </label>
            </div>
          </div>

          <div className={styles.controlGroup}>
            <label>Align to Safe Zone &amp; Card</label>
            <div className={styles.alignGrid}>
              <button type="button" className={styles.toolBtn} onClick={() => onAlignSelected("left")}>Left</button>
              <button type="button" className={styles.toolBtn} onClick={() => onAlignSelected("centerH")}>Center</button>
              <button type="button" className={styles.toolBtn} onClick={() => onAlignSelected("right")}>Right</button>
              <button type="button" className={styles.toolBtn} onClick={() => onAlignSelected("top")}>Top</button>
              <button type="button" className={styles.toolBtn} onClick={() => onAlignSelected("centerV")}>Middle</button>
              <button type="button" className={styles.toolBtn} onClick={() => onAlignSelected("bottom")}>Bottom</button>
            </div>
          </div>

          <div className={styles.controlRow}>
            <button type="button" className={styles.toolBtn} onClick={() => onReorderSelected("up")} title="Bring Forward">
              <ArrowUp size={13} aria-hidden="true" />
              Up
            </button>
            <button type="button" className={styles.toolBtn} onClick={() => onReorderSelected("down")} title="Send Backward">
              <ArrowDown size={13} aria-hidden="true" />
              Down
            </button>
            <button type="button" className={styles.toolBtn} onClick={onDuplicateSelected} title="Duplicate (Ctrl+D)">
              <Copy size={13} aria-hidden="true" />
            </button>
            <button type="button" className={styles.toolBtn} onClick={onDeleteSelected} title="Delete">
              <Trash size={13} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
