import { useId } from "react";
import type { AiAuthorshipDisclosure, AiComponentLevel } from "../domain/marketplace";
import "./ai-disclosure.css";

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
  variant?: "foundry" | "glint";
}) {
  const id = useId();
  const current: AiAuthorshipDisclosure = { ...DEFAULT_AI_DISCLOSURE, ...(value || {}) };
  const update = (patch: Partial<AiAuthorshipDisclosure>) =>
    onChange({ ...current, ...patch, provenance: "creator-declared" });
  const fieldClass = variant === "glint" ? "glint-field" : "field";
  const checkClass = variant === "glint" ? "glint-check" : "checkbox-label";
  const componentsHeadingId = `${id}-components`;
  const otherHeadingId = `${id}-other`;

  return (
    <div
      className={
        variant === "glint" ? "ai-disclosure-editor glint-ai-disclosure-editor" : "ai-disclosure-editor"
      }
    >
      <p className={`ai-disclosure-intro ${variant === "glint" ? "ai-disclosure-muted" : "small muted"}`}>
        Declare how AI was used in what you ship. Shown on your listing as{" "}
        <strong>Creator-declared</strong>.
      </p>
      <div className="ai-disclosure-block" role="group" aria-labelledby={componentsHeadingId}>
        <p id={componentsHeadingId} className="ai-disclosure-heading">
          Shipped components
        </p>
        <div className="ai-disclosure-grid">
          <label className={fieldClass}>
            <span>Visuals / Art</span>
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
            <span>Audio / Voice</span>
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
            <span>Text / Code</span>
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
      </div>
      <div className="ai-disclosure-block" role="group" aria-labelledby={otherHeadingId}>
        <p id={otherHeadingId} className="ai-disclosure-heading">
          Other AI use
        </p>
        <div className="ai-disclosure-checks">
          <label className={checkClass}>
            <input
              type="checkbox"
              checked={current.liveGeneration}
              onChange={e => update({ liveGeneration: e.target.checked })}
            />
            <span>Generates AI content live at runtime (text, art, audio, or agent output)</span>
          </label>
          <label className={checkClass}>
            <input
              type="checkbox"
              checked={current.devAssistanceOnly}
              onChange={e => update({ devAssistanceOnly: e.target.checked })}
            />
            <span>Used AI for development tooling or brainstorming only (not shipped)</span>
          </label>
        </div>
      </div>
      <div className="ai-disclosure-block ai-disclosure-note">
        <label className={fieldClass}>
          <span className="ai-disclosure-heading">Human review (optional)</span>
          <input
            type="text"
            maxLength={500}
            value={current.humanReviewScope || ""}
            placeholder="e.g., All code reviewed and tested by creator; all art hand-drawn."
            onChange={e => update({ humanReviewScope: e.target.value })}
          />
        </label>
      </div>
    </div>
  );
}

export function AiDisclosureSummary({
  value,
  aiTagged = false,
  variant = "foundry"
}: {
  value?: AiAuthorshipDisclosure | null;
  aiTagged?: boolean;
  variant?: "foundry" | "glint";
}) {
  if (!value) {
    return (
      <section className={variant === "glint" ? "ai-disclosure-summary" : "commerce-product-notices"}>
        <h3>AI Authorship Disclosure</h3>
        <p className={variant === "glint" ? "ai-disclosure-muted" : "small muted"}>
          {aiTagged
            ? "Marked AI-generated in the content rating. The creator hasn't added a component-level breakdown yet."
            : "The creator hasn't added an AI disclosure yet."}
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
      className={variant === "glint" ? "ai-disclosure-summary" : "commerce-product-notices"}
      aria-label="AI Authorship Disclosure"
    >
      <h3>
        AI Authorship Disclosure{" "}
        <small className={variant === "glint" ? "ai-disclosure-muted" : "small muted"}>
          (Creator-declared)
        </small>
      </h3>
      {allNone && !value.devAssistanceOnly ? (
        <p>The creator reported no AI was used in the shipped work.</p>
      ) : (
        <ul className={variant === "glint" ? "ai-disclosure-list" : undefined}>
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
              <strong>AI in development:</strong> Used during development only
            </li>
          )}
        </ul>
      )}
      {value.humanReviewScope && (
        <p className={variant === "glint" ? "ai-disclosure-muted" : "small muted"}>
          <strong>Human review:</strong> {value.humanReviewScope}
        </p>
      )}
    </section>
  );
}
