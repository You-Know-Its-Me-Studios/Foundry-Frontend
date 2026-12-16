import { BuiltWithEditor } from "../../components/MarketTrust";
import { categoryOptions } from "../../components/ProfileFeatures";
import { Field } from "../../components/ui";
import { enumLabel, type ProjectCategory } from "../../domain/labels";
import type { Evidence, Project, ProjectInput } from "../../domain/models";
import { ChipPicker } from "./ChipPicker";
import {
  AI_TOOL_CHOICES,
  PLATFORM_CHOICES,
  REVIEW_RULES,
  splitList,
  STACK_CHOICES,
  STAGES,
  toolNames
} from "./helpers";
import { ProjectEvidenceSection } from "./ProjectEvidenceSection";

interface ProjectBasicsSectionProps {
  input: ProjectInput;
  showTemplates: boolean;
  savedId?: string;
  recruiting: boolean;
  aiUsage: "none" | "assisted" | "generated";
  galleryUploadKey: string;
  clips: Evidence[];
  links: Evidence[];
  technicalNotes: Evidence[];
  onChange: (patch: Partial<ProjectInput>) => void;
  onBuiltWithChange: (builtWith: NonNullable<ProjectInput["builtWith"]>) => void;
  onAddEvidence: (mediaId?: string, title?: string) => void;
  onSetEvidence: (id: string, patch: Partial<Evidence>) => void;
}

export function ProjectBasicsSection({
  input,
  showTemplates,
  savedId,
  recruiting,
  aiUsage,
  galleryUploadKey,
  clips,
  links,
  technicalNotes,
  onChange,
  onBuiltWithChange,
  onAddEvidence,
  onSetEvidence
}: ProjectBasicsSectionProps) {
  return (
    <>
      {showTemplates && (
        <section className="project-editor-section" aria-label="Starter structure templates">
          <h2>Start From a Structure</h2>
          <p className="small muted">
            Pick a starter template to pre-fill basic fields, or start blank.
          </p>
          <div className="project-option-cards">
            <button
              type="button"
              className="project-option-card"
              onClick={() =>
                onChange({
                  category: "game",
                  stage: "prototype",
                  platforms: input.platforms || "Web / PC",
                  nextMilestone:
                    input.nextMilestone ||
                    "Playable vertical slice with core loop, controls, and test build."
                })
              }
            >
              <strong>Game feature</strong>
              <span>Playable vertical slice with core loop, controls, and test build.</span>
            </button>
            <button
              type="button"
              className="project-option-card"
              onClick={() =>
                onChange({
                  category: "software",
                  stage: "active development",
                  platforms: input.platforms || "Web / CLI",
                  nextMilestone:
                    input.nextMilestone ||
                    "Working end-to-end milestone with test suite and usage notes."
                })
              }
            >
              <strong>Software milestone</strong>
              <span>Working end-to-end milestone with test suite and usage notes.</span>
            </button>
            <button
              type="button"
              className="project-option-card"
              onClick={() =>
                onChange({
                  name: "",
                  tagline: "",
                  overview: "",
                  nextMilestone: ""
                })
              }
            >
              <strong>Start blank</strong>
            </button>
          </div>
        </section>
      )}
      <section className="project-editor-section">
        <h2>What Are You Building?</h2>
        <div className="form-row">
          <Field label="Project Name" name="name" required>
            <input
              value={input.name}
              onChange={e => onChange({ name: e.target.value })}
              maxLength={80}
              placeholder="Your project’s name"
            />
          </Field>
          <Field label="Stage">
            <select
              value={input.stage}
              onChange={e => onChange({ stage: e.target.value as Project["stage"] })}
            >
              {!STAGES.some(([value]) => value === input.stage) && (
                <option value={input.stage}>{enumLabel(input.stage)}</option>
              )}
              {STAGES.map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field
          label="One-Sentence Pitch"
          name="tagline"
          required
          hint="For example: an offline field notebook for environmental researchers."
        >
          <input
            value={input.tagline}
            onChange={e => onChange({ tagline: e.target.value })}
            maxLength={200}
          />
        </Field>
        <ChipPicker
          label="Category"
          name="categories"
          required
          choices={categoryOptions}
          value={input.categories}
          onChange={values =>
            onChange({
              categories: values as ProjectCategory[],
              category: values.includes("games") ? "game" : "software",
              preview:
                input.preview === "product"
                  ? "product"
                  : values.includes("games")
                    ? "image"
                    : "software"
            })
          }
        />
        <Field
          label="Overview"
          name="overview"
          required={recruiting}
          hint={
            recruiting
              ? "At least 40 characters: what you are building and what a collaborator would work on."
              : "Optional for a showcase."
          }
        >
          <textarea
            value={input.overview}
            onChange={e => onChange({ overview: e.target.value })}
            rows={5}
          />
        </Field>
        <ProjectEvidenceSection
          input={input}
          savedId={savedId}
          galleryUploadKey={galleryUploadKey}
          clips={clips}
          links={links}
          technicalNotes={technicalNotes}
          onChange={onChange}
          onAddEvidence={onAddEvidence}
          onSetEvidence={onSetEvidence}
        />
        <BuiltWithEditor value={input.builtWith || []} onChange={onBuiltWithChange} />
      </section>
      <section className="project-editor-section">
        <h2>Stack, Platforms &amp; AI Disclosure</h2>
        <ChipPicker
          label="Tech Stack / Engine"
          name="stack"
          required={recruiting}
          choices={STACK_CHOICES.map(item => ({ value: item, label: item }))}
          other={toolNames}
          value={input.stack}
          onChange={stack => onChange({ stack })}
        />
        <ChipPicker
          label="Platforms"
          name="platforms"
          required={recruiting}
          choices={PLATFORM_CHOICES.map(item => ({ value: item, label: item }))}
          value={splitList(input.platforms)}
          onChange={platforms => onChange({ platforms: platforms.join(", ") })}
        />
        <fieldset className="project-access-choice" data-field="aiUsage">
          <legend className="field-label">
            AI Disclosure{recruiting && <span aria-hidden="true"> *</span>}
          </legend>
          <div className="project-option-cards" role="radiogroup" aria-label="AI Disclosure">
            {(
              [
                ["none", "No AI", "Human-made work. No AI tools or prompts required."],
                ["assisted", "AI-Assisted", "People create and review; AI tools help with drafts or tasks."],
                ["generated", "AI-Generated", "Substantial code, art, or media is generated with AI tools."]
              ] as const
            ).map(([choice, title, desc]) => (
              <label
                key={choice}
                className="project-option-card"
                data-selected={aiUsage === choice || undefined}
              >
                <input
                  type="radio"
                  name="project-ai-usage"
                  checked={aiUsage === choice}
                  onChange={() =>
                    onChange(
                      choice === "none"
                        ? { aiUsage: "none", aiTools: "", aiResponsibilities: "", humanReview: "" }
                        : { aiUsage: choice }
                    )
                  }
                />
                <strong>{title}</strong>
                <span>{desc}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {aiUsage !== "none" && (
          <>
            <ChipPicker
              label="AI Tools Used"
              name="aiTools"
              required={recruiting}
              choices={AI_TOOL_CHOICES.map(item => ({ value: item, label: item }))}
              other={toolNames}
              value={splitList(input.aiTools).filter(t => !/^none$/i.test(t))}
              onChange={tools => onChange({ aiTools: tools.join(", ") })}
            />
            <Field
              label="Human Review Rule (Optional)"
              name="humanReview"
              hint="Optional note on how AI-assisted contributions are reviewed."
            >
              <div
                className="project-option-cards is-stacked"
                role="group"
                aria-label="Review Rule Presets"
              >
                {REVIEW_RULES.filter(([label]) => label !== "Human-Only Work").map(
                  ([label, text]) => (
                    <button
                      key={label}
                      type="button"
                      className="project-option-card"
                      aria-pressed={input.humanReview === text}
                      onClick={() => onChange({ humanReview: text })}
                    >
                      <strong>{label}</strong>
                      <span>{text}</span>
                    </button>
                  )
                )}
              </div>
              <input
                value={input.humanReview}
                aria-label="Human Review Rule"
                maxLength={500}
                placeholder="Optional: explain how changes are reviewed before shipping"
                onChange={e => onChange({ humanReview: e.target.value })}
              />
            </Field>
          </>
        )}
      </section>
    </>
  );
}
