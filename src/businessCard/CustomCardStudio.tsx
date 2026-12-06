import { Field } from "../components/ui";
import { UploadField } from "../components/ui/upload-field";
import {
  CARD_EDGE_STRIPES,
  CARD_EDGE_STRIPE_LABELS,
  CARD_FINISHES,
  CARD_FINISH_LABELS,
  CARD_FONTS,
  CARD_FONT_LABELS,
  CARD_FRAMES,
  CARD_FRAME_LABELS,
  CARD_LAYOUTS,
  CARD_LAYOUT_LABELS,
  CARD_LOGO_FINISHES,
  CARD_LOGO_FINISH_LABELS,
  CARD_MARK_MODES,
  CARD_MARK_MODE_LABELS,
  CARD_MOTIFS,
  CARD_MOTIF_LABELS,
  STARTER_CARD_TEMPLATES,
  STARTER_CUSTOM_PRESETS,
  CARD_TEMPLATE_LABELS,
  type CustomCardDesign
} from "./CardArt";
import styles from "./BusinessCardSettings.module.css";

const COLOR_PRESETS: { name: string; bgStart: string; bgEnd: string; textColor: string; accentColor: string }[] = [
  { name: "Obsidian Indigo", bgStart: "#141B2D", bgEnd: "#070A12", textColor: "#EFF4FF", accentColor: "#6B80FF" },
  { name: "Cool Porcelain", bgStart: "#F7F9FD", bgEnd: "#DCE4F2", textColor: "#0E1528", accentColor: "#4648E6" },
  { name: "Emerald Noir", bgStart: "#0B1D19", bgEnd: "#050D0B", textColor: "#ECFDF5", accentColor: "#34D399" },
  { name: "Champagne Carbon", bgStart: "#121722", bgEnd: "#07090E", textColor: "#FAF8F2", accentColor: "#E6C474" },
  { name: "Warm Alabaster", bgStart: "#FAF6F0", bgEnd: "#E6DDD0", textColor: "#1D1916", accentColor: "#B45309" },
  { name: "Crimson Velvet", bgStart: "#240C14", bgEnd: "#0D0408", textColor: "#FFF1F2", accentColor: "#F43F5E" },
  { name: "Raw Titanium", bgStart: "#D4DDE9", bgEnd: "#9FAEC4", textColor: "#0D1525", accentColor: "#0A756B" },
  { name: "Midnight Cyan", bgStart: "#0A1726", bgEnd: "#040A12", textColor: "#F0F9FF", accentColor: "#38BDF8" }
];

function SegmentedPills<T extends string>({
  label,
  options,
  labels,
  value,
  onChange
}: {
  label: string;
  options: readonly T[];
  labels: Record<T, string>;
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className={styles.studioGroup}>
      <span className={styles.studioLabel}>{label}</span>
      <div className={styles.pillRow} role="radiogroup" aria-label={label}>
        {options.map(option => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={value === option}
            className={styles.studioPill}
            data-active={value === option || undefined}
            onClick={() => onChange(option)}
          >
            {labels[option]}
          </button>
        ))}
      </div>
    </div>
  );
}

function ColorSwatchField({
  label,
  value,
  error,
  fieldKey,
  onChange
}: {
  label: string;
  value: string;
  error?: string;
  fieldKey: string;
  onChange: (next: string) => void;
}) {
  return (
    <Field label={label} error={error}>
      <div className={styles.colorInputRow}>
        <input
          type="color"
          className={styles.colorPicker}
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#141B2D"}
          aria-label={`${label} picker`}
          onChange={event => onChange(event.target.value.toUpperCase())}
        />
        <input
          type="text"
          value={value}
          maxLength={7}
          data-card-field={fieldKey}
          className={styles.hexInput}
          onChange={event => onChange(event.target.value.toUpperCase())}
        />
      </div>
    </Field>
  );
}

export function CustomCardStudio({
  design,
  errors,
  onChange
}: {
  design: CustomCardDesign;
  errors: Record<string, string>;
  onChange: (patch: Partial<CustomCardDesign>) => void;
}) {
  return (
    <section className={`operational-section ${styles.studioSection}`}>
      <div className={styles.studioHeader}>
        <div>
          <h2>Custom Card Studio</h2>
          <p className="muted small">
            Build a completely unbranded custom card. Fork any starter preset or craft your own material, colors, layout, embossed emblem, and studio logo.
          </p>
        </div>
      </div>

      {/* Start from a starter preset */}
      <div className={styles.studioGroup}>
        <span className={styles.studioLabel}>Load Starting Preset</span>
        <div className={styles.pillRow}>
          {STARTER_CARD_TEMPLATES.map(tpl => (
            <button
              key={tpl}
              type="button"
              className={styles.studioPill}
              onClick={() =>
                onChange({
                  ...STARTER_CUSTOM_PRESETS[tpl],
                  markMode: design.markMode,
                  monogramText: design.monogramText,
                  logoMediaId: design.logoMediaId
                })
              }
            >
              {CARD_TEMPLATE_LABELS[tpl]}
            </button>
          ))}
        </div>
      </div>

      {/* Tactile surface finish */}
      <SegmentedPills
        label="Material & Tactile Finish"
        options={CARD_FINISHES}
        labels={CARD_FINISH_LABELS}
        value={design.finish}
        onChange={finish => onChange({ finish })}
      />

      {/* Curated quick color palettes */}
      <div className={styles.studioGroup}>
        <span className={styles.studioLabel}>Quick Color Palettes</span>
        <div className={styles.paletteGrid}>
          {COLOR_PRESETS.map(preset => (
            <button
              key={preset.name}
              type="button"
              className={styles.paletteChip}
              onClick={() =>
                onChange({
                  bgStart: preset.bgStart,
                  bgEnd: preset.bgEnd,
                  textColor: preset.textColor,
                  accentColor: preset.accentColor
                })
              }
            >
              <span className={styles.paletteSwatches} aria-hidden="true">
                <span style={{ background: preset.bgStart }} />
                <span style={{ background: preset.bgEnd }} />
                <span style={{ background: preset.accentColor }} />
              </span>
              <span>{preset.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Custom colors & gradient angle */}
      <div className={styles.colorGrid}>
        <ColorSwatchField label="Background Start" value={design.bgStart} error={errors["custom.bgStart"]} fieldKey="custom.bgStart" onChange={bgStart => onChange({ bgStart })} />
        <ColorSwatchField label="Background End" value={design.bgEnd} error={errors["custom.bgEnd"]} fieldKey="custom.bgEnd" onChange={bgEnd => onChange({ bgEnd })} />
        <ColorSwatchField label="Text Ink" value={design.textColor} error={errors["custom.textColor"]} fieldKey="custom.textColor" onChange={textColor => onChange({ textColor })} />
        <ColorSwatchField label="Accent / Foil" value={design.accentColor} error={errors["custom.accentColor"]} fieldKey="custom.accentColor" onChange={accentColor => onChange({ accentColor })} />
      </div>

      <div className={styles.angleRow}>
        <label className={styles.angleLabel}>
          <span>Gradient Angle</span>
          <strong>{design.bgAngle}°</strong>
        </label>
        <input
          type="range"
          min={0}
          max={360}
          step={5}
          value={design.bgAngle}
          data-card-field="custom.bgAngle"
          className={styles.angleSlider}
          onChange={event => onChange({ bgAngle: Number(event.target.value) })}
        />
      </div>

      {/* Layout, Typography, Frame, Motif, Edge Stripe */}
      <SegmentedPills label="Layout" options={CARD_LAYOUTS} labels={CARD_LAYOUT_LABELS} value={design.layout} onChange={layout => onChange({ layout })} />
      <SegmentedPills label="Typography" options={CARD_FONTS} labels={CARD_FONT_LABELS} value={design.font} onChange={font => onChange({ font })} />
      <SegmentedPills label="Border Frame" options={CARD_FRAMES} labels={CARD_FRAME_LABELS} value={design.frame} onChange={frame => onChange({ frame })} />
      <SegmentedPills label="Backdrop Motif" options={CARD_MOTIFS} labels={CARD_MOTIF_LABELS} value={design.motif} onChange={motif => onChange({ motif })} />
      <SegmentedPills
        label="Edge-Paint Accent"
        options={CARD_EDGE_STRIPES}
        labels={CARD_EDGE_STRIPE_LABELS}
        value={design.edgeStripe}
        onChange={edgeStripe => onChange({ edgeStripe })}
      />

      {/* Emblem / Monogram / Custom Studio Logo */}
      <SegmentedPills
        label="Emblem / Personal Mark"
        options={CARD_MARK_MODES}
        labels={CARD_MARK_MODE_LABELS}
        value={design.markMode}
        onChange={markMode => onChange({ markMode })}
      />

      {design.markMode === "custom" && (
        <div className={styles.monogramRow}>
          <Field label="Custom Monogram (up to 3 letters)" error={errors["custom.monogramText"]}>
            <input
              type="text"
              maxLength={3}
              value={design.monogramText}
              placeholder="JB"
              data-card-field="custom.monogramText"
              onChange={event => onChange({ monogramText: event.target.value.toUpperCase().slice(0, 3) })}
            />
          </Field>
        </div>
      )}

      {design.markMode === "logo" && (
        <div className={styles.logoPanel}>
          <UploadField
            destinationKey="business-card:logo"
            label="Studio Logo or Emblem"
            actionLabel="Upload Logo Image"
            existingLabel="Choose Logo From My Files"
            imageOnly
            single
            initialMediaId={design.logoMediaId}
            error={errors["custom.logoMediaId"]}
            onStored={mediaId => onChange({ logoMediaId: mediaId })}
            onRemove={() => onChange({ logoMediaId: undefined })}
          />
          <SegmentedPills
            label="Logo Surface Treatment"
            options={CARD_LOGO_FINISHES}
            labels={CARD_LOGO_FINISH_LABELS}
            value={design.logoFinish}
            onChange={logoFinish => onChange({ logoFinish })}
          />
        </div>
      )}
    </section>
  );
}
