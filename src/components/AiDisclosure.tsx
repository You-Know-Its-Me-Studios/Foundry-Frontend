import type { AiAuthorshipDisclosure, AiComponentLevel } from "../domain/marketplace";

export const DEFAULT_AI_DISCLOSURE: AiAuthorshipDisclosure = {
  visuals: "none",
  audioVoice: "none",
  textCode: "none",
  liveGeneration: false,
  devAssistanceOnly: false,
  humanReviewScope: "",
  provenance: "creator-declared"
};

const LEVEL_LABELS: Record<AiComponentLevel, string> = {
  none: "No AI used",
  assisted: "AI-assisted, human-edited",
  generated: "AI-generated in shipped work"
};

export function AiDisclosureEditor({
  value,
  onChange,
  variant = "foundry"
}: {
  value?: AiAuthorshipDisclosure | null;
  onChange: (next: AiAuthorshipDisclosure) => void;
  variant?: "foundry" | "play";
}) {
  const current: AiAuthorshipDisclosure = { ...DEFAULT_AI_DISCLOSURE, ...(value || {}) };
  const update = (patch: Partial<AiAuthorshipDisclosure>) =>
    onChange({ ...current, ...patch, provenance: "creator-declared" });
  const fieldClass = variant === "play" ? "play-field" : "field";
  const checkClass = variant === "play" ? "play-check" : "checkbox-label";

  return (
    <div className={variant === "play" ? "play-ai-disclosure-editor" : "ai-disclosure-editor"}>
      <p className={variant === "play" ? "play-muted" : "small muted"}>
        Disclose AI involvement by shipped component. Displayed on your listing as{" "}
        <strong>Creator-declared</strong> so buyers can filter and evaluate accurately.
      </p>
      <div className={variant === "play" ? "play-grid-3" : "grid three"}>
        <label className={fieldClass}>
          <span>Shipped Visuals / Art</span>
          <select
            value={current.visuals}
            onChange={e => update({ visuals: e.target.value as AiComponentLevel })}
          >
            <option value="none">{LEVEL_LABELS.none}</option>
            <option value="assisted">{LEVEL_LABELS.assisted}</option>
            <option value="generated">{LEVEL_LABELS.generated}</option>
          </select>
        </label>
        <label className={fieldClass}>
          <span>Shipped Audio / Voice</span>
          <select
            value={current.audioVoice}
            onChange={e => update({ audioVoice: e.target.value as AiComponentLevel })}
          >
            <option value="none">{LEVEL_LABELS.none}</option>
            <option value="assisted">{LEVEL_LABELS.assisted}</option>
            <option value="generated">{LEVEL_LABELS.generated}</option>
          </select>
        </label>
        <label className={fieldClass}>
          <span>Shipped Text / Code</span>
          <select
            value={current.textCode}
            onChange={e => update({ textCode: e.target.value as AiComponentLevel })}
          >
            <option value="none">{LEVEL_LABELS.none}</option>
            <option value="assisted">{LEVEL_LABELS.assisted}</option>
            <option value="generated">{LEVEL_LABELS.generated}</option>
          </select>
        </label>
      </div>
      <label className={checkClass}>
        <input
          type="checkbox"
          checked={current.liveGeneration}
          onChange={e => update({ liveGeneration: e.target.checked })}
        />
        <span>Generates AI content live at runtime (live text, art, audio, or agent output)</span>
      </label>
      <label className={checkClass}>
        <input
          type="checkbox"
          checked={current.devAssistanceOnly}
          onChange={e => update({ devAssistanceOnly: e.target.checked })}
        />
        <span>Used AI for development-only tooling/brainstorming (not shipped as generated assets)</span>
      </label>
      <label className={fieldClass}>
        <span>Human Editing &amp; Review Scope (optional)</span>
        <input
          type="text"
          maxLength={500}
          value={current.humanReviewScope || ""}
          placeholder="e.g., All code reviewed and tested by creator; all art hand-drawn."
          onChange={e => update({ humanReviewScope: e.target.value })}
        />
      </label>
    </div>
  );
}

export function AiDisclosureSummary({
  value,
  variant = "foundry"
}: {
  value?: AiAuthorshipDisclosure | null;
  variant?: "foundry" | "play";
}) {
  if (!value) {
    return (
      <section className={variant === "play" ? "play-section" : "commerce-product-notices"}>
        <h3>AI Authorship Disclosure</h3>
        <p className={variant === "play" ? "play-muted" : "small muted"}>
          No component-level AI authorship declaration has been submitted by the creator yet.
        </p>
      </section>
    );
  }
  const allNone =
    value.visuals === "none" &&
    value.audioVoice === "none" &&
    value.textCode === "none" &&
    !value.liveGeneration;

  return (
    <section
      className={variant === "play" ? "play-section" : "commerce-product-notices"}
      aria-label="AI Authorship Disclosure"
    >
      <h3>
        AI Authorship Disclosure{" "}
        <small className={variant === "play" ? "play-muted" : "small muted"}>
          (Creator-declared)
        </small>
      </h3>
      {allNone && !value.devAssistanceOnly ? (
        <p>Creator declared no AI generation or assistance in the shipped work.</p>
      ) : (
        <ul className={variant === "play" ? "play-list" : undefined}>
          <li>
            <strong>Visuals / Art:</strong> {LEVEL_LABELS[value.visuals]}
          </li>
          <li>
            <strong>Audio / Voice:</strong> {LEVEL_LABELS[value.audioVoice]}
          </li>
          <li>
            <strong>Text / Code:</strong> {LEVEL_LABELS[value.textCode]}
          </li>
          <li>
            <strong>Live runtime AI generation:</strong> {value.liveGeneration ? "Yes" : "No"}
          </li>
          {value.devAssistanceOnly && (
            <li>
              <strong>Dev-only tooling assistance:</strong> Used during development only
            </li>
          )}
        </ul>
      )}
      {value.humanReviewScope && (
        <p className={variant === "play" ? "play-muted" : "small muted"}>
          <strong>Human review:</strong> {value.humanReviewScope}
        </p>
      )}
    </section>
  );
}
