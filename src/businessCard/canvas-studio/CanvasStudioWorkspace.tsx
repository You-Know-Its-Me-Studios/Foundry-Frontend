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
import { displayWebsite } from "../CardArt";
import { STUDIO_TEMPLATE_PRESETS, VECTOR_ICON_SHAPES } from "../cardTemplates";
import { Card3DPreviewModal } from "../Card3DPreviewModal";
import { StudioInspector } from "../StudioInspector";
import type { RecipientBusinessCard } from "../../services/businessCard";
import styles from "../CanvasCardStudio.module.css";
import type { CanvasCardStudioProps } from "./fabricHelpers";
import type { CanvasEngine } from "./useCanvasEngine";

export interface CanvasStudioWorkspaceProps {
  engine: CanvasEngine;
  card: RecipientBusinessCard;
  saveAction?: CanvasCardStudioProps["saveAction"];
}

export function CanvasStudioWorkspace({ engine, card, saveAction }: CanvasStudioWorkspaceProps) {
  const quickFields: Array<{ label: string; value: string; heading?: boolean }> = [
    { label: "+ Name", value: card.name.trim() || "Your Name", heading: true },
    ...(card.title ? [{ label: "+ Title", value: card.title }] : []),
    ...(card.company ? [{ label: "+ Company", value: card.company }] : []),
    ...(card.email ? [{ label: "+ Email", value: card.email }] : []),
    ...(card.phone ? [{ label: "+ Phone", value: card.phone }] : []),
    ...(card.website ? [{ label: "+ Website", value: displayWebsite(card.website) }] : [])
  ];

  const isVertical = engine.orientation === "vertical";

  return (
    <section className={styles.studio} aria-label="Business Card Canvas Studio">
      {engine.preview3D && (
        <Card3DPreviewModal
          frontUrl={engine.preview3D.frontUrl}
          backUrl={engine.preview3D.backUrl}
          orientation={engine.orientation}
          onClose={() => engine.setPreview3D(null)}
        />
      )}

      <div className={styles.topBar}>
        <div className={styles.topLeft}>
          <div className={styles.sideTabs} role="tablist" aria-label="Card side">
            <button
              type="button"
              role="tab"
              aria-selected={engine.activeSide === "front"}
              className={styles.sideTab}
              data-active={engine.activeSide === "front"}
              onClick={() => void engine.switchSide("front")}
            >
              Front Side
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={engine.activeSide === "back"}
              className={styles.sideTab}
              data-active={engine.activeSide === "back"}
              onClick={() => void engine.switchSide("back")}
            >
              Back Side
            </button>
          </div>

          <div className={styles.sideTabs} role="group" aria-label="Card orientation">
            <button
              type="button"
              className={styles.sideTab}
              data-active={engine.orientation === "horizontal"}
              onClick={() => void engine.switchOrientation("horizontal")}
              title='Standard 3.5" × 2" Horizontal'
            >
              Horizontal
            </button>
            <button
              type="button"
              className={styles.sideTab}
              data-active={engine.orientation === "vertical"}
              onClick={() => void engine.switchOrientation("vertical")}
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
            onClick={() => void engine.handleUndo()}
            disabled={engine.historyCounts.undo === 0}
            title="Undo (Ctrl+Z)"
          >
            <ArrowCounterClockwise size={14} aria-hidden="true" />
            Undo
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            onClick={() => void engine.handleRedo()}
            disabled={engine.historyCounts.redo === 0}
            title="Redo (Ctrl+Shift+Z)"
          >
            <ArrowClockwise size={14} aria-hidden="true" />
            Redo
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            data-active={engine.snapEnabled}
            onClick={() => engine.setSnapEnabled((v) => !v)}
          >
            Snap
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            data-active={engine.showGrid}
            onClick={() => engine.setShowGrid((v) => !v)}
          >
            Grid
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            data-active={engine.showGuides}
            onClick={() => engine.setShowGuides((v) => !v)}
          >
            {engine.showGuides ? <Eye size={14} aria-hidden="true" /> : <EyeSlash size={14} aria-hidden="true" />}
            Guides
          </button>
          <button type="button" className={styles.toolBtn} onClick={() => void engine.open3DPreview()}>
            <Cube size={14} aria-hidden="true" />
            3D Preview
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            onClick={() => void engine.applyTemplate(engine.selectedPreset === "blank" ? "obsidian-press" : engine.selectedPreset)}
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
        <button type="button" className={styles.toolBtn} onClick={() => engine.addText("Heading", { heading: true })}>
          <TextT size={14} aria-hidden="true" />
          + Heading
        </button>
        <button type="button" className={styles.toolBtn} onClick={() => engine.addText("Text")}>
          <TextT size={13} aria-hidden="true" />
          + Text
        </button>
        <span className={styles.toolDivider} aria-hidden="true" />
        <button type="button" className={styles.toolBtn} onClick={() => engine.addRect(false)}>
          <SquaresFour size={14} aria-hidden="true" />
          + Box
        </button>
        <button type="button" className={styles.toolBtn} onClick={() => engine.addRect(true)}>
          + Pill
        </button>
        <button type="button" className={styles.toolBtn} onClick={engine.addCircle}>
          <CircleIcon size={14} aria-hidden="true" />
          + Circle
        </button>
        <button type="button" className={styles.toolBtn} onClick={engine.addTriangle}>
          + Triangle
        </button>
        <button type="button" className={styles.toolBtn} onClick={engine.addDividerLine}>
          <Minus size={14} aria-hidden="true" />
          + Line
        </button>
        <button
          type="button"
          className={styles.toolBtn}
          data-active={engine.showIconsTray}
          onClick={() => engine.setShowIconsTray((v) => !v)}
        >
          <Sparkle size={14} aria-hidden="true" />
          + Icons
        </button>
        <span className={styles.toolDivider} aria-hidden="true" />
        <button type="button" className={styles.toolBtn} onClick={() => engine.logoInputRef.current?.click()}>
          <ImageIcon size={14} aria-hidden="true" />
          + Logo / Image
        </button>
        <input
          ref={engine.logoInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          style={{ display: "none" }}
          onChange={(e) => void engine.handleImageUpload(e)}
        />
        <input
          ref={engine.bgImageInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          style={{ display: "none" }}
          onChange={(e) => void engine.handleBgImageUpload(e)}
        />
        <button type="button" className={styles.toolBtn} onClick={() => void engine.addQrCode()}>
          <GridFour size={14} aria-hidden="true" />
          + Live QR Code
        </button>
      </div>

      {engine.showIconsTray && (
        <div className={styles.subToolbar} role="group" aria-label="Insert vector icon">
          <span className={styles.subLabel}>Vector Icons:</span>
          {VECTOR_ICON_SHAPES.map((ic) => (
            <button
              key={ic.id}
              type="button"
              className={styles.toolBtn}
              onClick={() => engine.addVectorIcon(ic.path, ic.label)}
            >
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
            onClick={() => engine.addText(item.value, { heading: item.heading, fontSize: item.heading ? 36 : 18 })}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className={styles.workspace}>
        <div className={styles.stageColumn}>
          <div className={styles.stageFrame} ref={engine.stageRef}>
            <div className={styles.canvasWrap}>
              <canvas ref={engine.canvasElRef} aria-label={`${engine.activeSide} business card canvas`} />
              {engine.showGrid && <div className={styles.gridOverlay} data-vertical={isVertical} aria-hidden="true" />}
              {engine.showGuides && (
                <div className={styles.guideOverlay} aria-hidden="true">
                  <div className={styles.trimGuide} data-vertical={isVertical} />
                  <div className={styles.safeGuide} data-vertical={isVertical} />
                </div>
              )}
              {engine.snapGuides.vLines.map((pct, i) => (
                <div key={`v-${i}`} className={styles.snapLineV} style={{ left: `${pct}%` }} aria-hidden="true" />
              ))}
              {engine.snapGuides.hLines.map((pct, i) => (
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
          {engine.statusMsg && (
            <p className="muted small" role="status" style={{ margin: 0 }}>
              {engine.statusMsg}
            </p>
          )}
        </div>

        <StudioInspector
          activeSide={engine.activeSide}
          selection={engine.selection}
          background={engine.background}
          layers={engine.layers}
          onUpdateSelected={engine.updateSelected}
          onUpdateTransform={engine.updateTransform}
          onToggleUppercase={engine.toggleUppercase}
          onToggleShadow={engine.toggleShadow}
          onToggleLock={engine.toggleLock}
          onFlipSelected={engine.flipSelected}
          onFitSelectedToCard={engine.fitSelectedToCard}
          onAlignSelected={engine.alignSelected}
          onReorderSelected={engine.reorderSelected}
          onDuplicateSelected={() => void engine.duplicateSelected()}
          onDeleteSelected={engine.deleteSelected}
          onSetSolidBg={engine.setSolidBg}
          onSetGradientBg={engine.setGradientBg}
          onUploadBgImage={() => engine.bgImageInputRef.current?.click()}
          onClearBgImage={engine.clearBgImage}
          onApplyBgBothSides={engine.applyBgBothSides}
          onClearSide={() => void engine.clearSide()}
          onSelectLayer={engine.selectLayer}
          onToggleLayerVisible={engine.toggleLayerVisible}
          onToggleLayerLock={engine.toggleLayerLock}
          onMoveLayer={engine.moveLayer}
          onDeleteLayer={engine.deleteLayer}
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
              data-selected={engine.selectedPreset === preset.id}
              onClick={() => void engine.applyTemplate(preset.id)}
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
}
