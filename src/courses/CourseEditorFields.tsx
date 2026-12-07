import { createContext, useContext, useId, useLayoutEffect, useRef, useState } from "react";
import { CaretDown, X } from "@/components/icons";
import { FoundryRichTextEditor } from "../components/FoundryRichTextEditor";
import { CompanionProductsEditor } from "../components/MarketTrust";
import { Field, Modal } from "../components/ui";
import { MultiSelect } from "../components/ProfileMultiSelect";
import type { CourseData, CourseFile } from "../domain/courses";
import { CourseImageGalleryEditor } from "./CourseImageGalleryEditor";
import { CourseMediaPicker, type CourseUploadContext } from "./CourseFiles";
import type { courseServices } from "../services/courses";
import "./course-page-editor.css";
export type CourseOptions = Awaited<ReturnType<typeof courseServices.options>>;
export type EditorFields = {
  data: CourseData;
  change: (fn: (data: CourseData) => CourseData) => void;
  files: CourseFile[];
  options: CourseOptions;
  error: (path: string) => string | undefined;
};
export const CourseEditorPendingContext = createContext(false);
export function TextField({
  label,
  path,
  value,
  change,
  area = false,
  hint,
  error,
  required = false,
  maxLength
}: {
  label: string;
  path: string;
  value: string;
  change: (value: string) => void;
  area?: boolean;
  hint?: string;
  error?: string;
  required?: boolean;
  maxLength?: number;
}) {
  const disabled = useContext(CourseEditorPendingContext);
  const plain = ["outcomes", "summary", "updateMessage"].includes(path);
  return (
    <div data-course-path={path}>
      <Field label={label} error={error} hint={hint} required={required}>
        {area ? (
          plain ? (
            <textarea
              rows={3}
              value={value}
              maxLength={maxLength}
              required={required}
              onChange={event => change(event.target.value)}
              aria-required={required || undefined}
            />
          ) : (
            <FoundryRichTextEditor
              value={value}
              onChange={change}
              label={label}
              required={required}
              error={error}
              disabled={disabled}
            />
          )
        ) : (
          <input
            value={value}
            maxLength={maxLength}
            required={required}
            onChange={event => change(event.target.value)}
            aria-required={required || undefined}
          />
        )}
      </Field>
    </div>
  );
}
export function CheckField({
  label,
  path,
  checked,
  change,
  error,
  required = false
}: {
  label: string;
  path: string;
  checked: boolean;
  change: (value: boolean) => void;
  error?: string;
  required?: boolean;
}) {
  const errorId = useId();
  return (
    <div data-course-path={path} className="course-checkbox">
      <label>
        <input
          type="checkbox"
          checked={checked}
          aria-required={required || undefined}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={event => change(event.target.checked)}
        />
        <span>
          {label}
          {required && (
            <span className="required" aria-hidden="true">
              {" "}
              *
            </span>
          )}
        </span>
      </label>
      {error && (
        <p id={errorId} className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
function AutoGrowField({
  label,
  path,
  value,
  change,
  required = false,
  error,
  rows = 2,
  maxLength,
  hint
}: {
  label: string;
  path: string;
  value: string;
  change: (value: string) => void;
  required?: boolean;
  error?: string;
  rows?: number;
  maxLength?: number;
  hint?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null),
    disabled = useContext(CourseEditorPendingContext);
  useLayoutEffect(() => {
    const resize = () => {
      if (ref.current) {
        ref.current.style.height = "auto";
        ref.current.style.height = `${ref.current.scrollHeight + 2}px`;
      }
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [value]);
  return (
    <div data-course-path={path}>
      <Field label={label} required={required} error={error} hint={hint}>
        <textarea
          ref={ref}
          className="course-page-autogrow"
          rows={rows}
          value={value}
          maxLength={maxLength}
          disabled={disabled}
          onChange={event => change(event.target.value)}
        />
      </Field>
    </div>
  );
}
function CourseChoices({
  label,
  path,
  values,
  options,
  change,
  required = false,
  error
}: {
  label: string;
  path: string;
  values: string[];
  options: { value: string; label: string; group?: string }[];
  change: (value: string[]) => void;
  required?: boolean;
  error?: string;
}) {
  const [open, setOpen] = useState(false),
    id = useId(),
    disabled = useContext(CourseEditorPendingContext);
  const selected = values.map(
    value => options.find(option => option.value === value)?.label || value
  );
  return (
    <div
      data-course-path={path}
      className={`field course-page-choice${error ? " field-invalid" : ""}`}
    >
      <span id={id}>
        {label}
        {required && (
          <span className="required" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </span>
      {required && (
        <span id={`${id}-required`} className="sr-only">
          Required to publish.
        </span>
      )}
      <button
        type="button"
        className="course-page-choice-trigger"
        aria-labelledby={id}
        aria-describedby={
          [required ? `${id}-required` : "", error ? `${id}-error` : ""]
            .filter(Boolean)
            .join(" ") || undefined
        }
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        {selected.length ? selected.join(", ") : `Choose ${label.toLowerCase()}`}
        <CaretDown size={16} aria-hidden="true" />
      </button>
      {error && (
        <small id={`${id}-error`} className="field-error">
          {error}
        </small>
      )}
      {open && (
        <Modal title={label} onClose={() => setOpen(false)}>
          <MultiSelect
            label={label}
            collapsible={false}
            required={required}
            searchable={options.length > 12}
            options={options}
            value={values}
            onChange={change}
            error={error}
          />
          <div className="actions end">
            <button type="button" className="button" onClick={() => setOpen(false)}>
              Done
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
/** Selectable chips for a short list of choices. */
function CourseChips({
  label,
  path,
  values,
  options,
  change,
  required = false,
  error
}: {
  label: string;
  path: string;
  values: string[];
  options: { value: string; label: string }[];
  change: (value: string[]) => void;
  required?: boolean;
  error?: string;
}) {
  const disabled = useContext(CourseEditorPendingContext),
    id = useId();
  return (
    <div data-course-path={path} className={`field course-page-chips${error ? " field-invalid" : ""}`}>
      <span id={id}>
        {label}
        {required && (
          <span className="required" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </span>
      <div className="course-chips" role="group" aria-labelledby={id}>
        {[...options]
          .sort((a, b) =>
            a.label.localeCompare(b.label, undefined, { sensitivity: "base", numeric: true })
          )
          .map(option => (
          <button
            key={option.value}
            type="button"
            className="course-chip"
            aria-pressed={values.includes(option.value)}
            disabled={disabled}
            onClick={() =>
              change(
                values.includes(option.value)
                  ? values.filter(value => value !== option.value)
                  : [...values, option.value]
              )
            }
          >
            {option.label}
          </button>
        ))}
      </div>
      {error && <small className="field-error">{error}</small>}
    </div>
  );
}
export function CoursePageFields({
  data,
  change,
  options,
  files,
  error,
  persist,
  ...upload
}: EditorFields &
  CourseUploadContext & { persist: (update: (data: CourseData) => CourseData) => Promise<void> }) {
  const [supporting, setSupporting] = useState<string[]>([]);
  const outcomeKeys = useRef<string[]>([]);
  const toolKeys = useRef<string[]>([]);
  const show = (name: string) =>
    setSupporting(current => (current.includes(name) ? current : [...current, name]));
  const hide = (name: string) => setSupporting(current => current.filter(value => value !== name));
  const ids = data.imageIds ?? (data.thumbnailId ? [data.thumbnailId] : []),
    outcomes = data.outcomes.length ? data.outcomes : [""];
  while (outcomeKeys.current.length < outcomes.length)
    outcomeKeys.current.push(crypto.randomUUID());
  outcomeKeys.current.length = outcomes.length;
  while (toolKeys.current.length < data.tools.length) toolKeys.current.push(crypto.randomUUID());
  toolKeys.current.length = data.tools.length;
  const prerequisites = !!data.prerequisites.trim() || supporting.includes("prerequisites"),
    tools = !!data.tools.length || supporting.includes("tools"),
    intro = !!data.introVideoId || supporting.includes("intro"),
    disciplines = !!data.disciplines.length || supporting.includes("disciplines"),
    companions = !!data.relatedProductIds?.length || supporting.includes("companions");
  const workflow = data.teachesAiWorkflow || !!data.validationInstruction.trim();
  return (
    <div className="course-page-editor">
      <div className="course-page-intro">
        <div className="course-page-intro-text">
          <div className="course-page-title">
            <TextField
              path="title"
              label="Course Title"
              maxLength={200}
              value={data.title}
              required
              error={error("title")}
              change={title => change(current => ({ ...current, title }))}
            />
          </div>
          <AutoGrowField
            path="summary"
            label="Short Summary"
            hint="A brief description for course cards and search results."
            value={data.summary}
            required
            maxLength={2000}
            error={error("summary")}
            change={summary => change(current => ({ ...current, summary }))}
          />
        </div>
        <CourseImageGalleryEditor
          {...upload}
          ids={ids}
          onChange={imageIds =>
            change(current => ({ ...current, imageIds, thumbnailId: imageIds[0] }))
          }
          persist={imageIds =>
            persist(current => ({ ...current, imageIds, thumbnailId: imageIds[0] }))
          }
          files={files}
          error={error("thumbnailId") || error("imageIds")}
        />
      </div>
      <div className="course-page-taxonomy">
        <CourseChips
          label="Category"
          path="categories"
          required
          values={data.categories}
          options={options.categories}
          change={categories => change(current => ({ ...current, categories }))}
          error={error("categories")}
        />
        <div data-course-path="difficulty">
          <Field label="Difficulty" required error={error("difficulty")}>
            <select
              value={data.difficulty || ""}
              onChange={event =>
                change(current => ({
                  ...current,
                  difficulty: (event.target.value as CourseData["difficulty"]) || undefined
                }))
              }
            >
              <option value="">Choose difficulty</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </Field>
        </div>
      </div>
      <div className="course-page-overview">
        <TextField
          path="description"
          label="Course Overview"
          hint="Explain what the course covers and what learners can expect."
          value={data.description}
          area
          required
          error={error("description")}
          change={description => change(current => ({ ...current, description }))}
        />
      </div>
      <section className="course-page-outcomes" data-course-path="outcomes">
        <h3>
          What learners will be able to do{" "}
          <span className="required" aria-hidden="true">
            *
          </span>
        </h3>
        <ol>
          {outcomes.map((outcome, index) => (
            <li key={outcomeKeys.current[index]} data-course-path={`outcomes.${index}`}>
              <Field
                label={`Learning Outcome ${index + 1}`}
                labelHidden
                required
                error={error(`outcomes.${index}`)}
              >
                <input
                  value={outcome}
                  maxLength={200}
                  placeholder="Add a learning outcome"
                  onChange={event => {
                    const value = event.target.value;
                    change(current => ({
                      ...current,
                      outcomes: (current.outcomes.length ? current.outcomes : [""]).map(
                        (item, at) => (at === index ? value : item)
                      )
                    }));
                  }}
                />
              </Field>
              <button
                type="button"
                className="course-page-remove"
                aria-label={`Remove Learning Outcome ${index + 1}`}
                onClick={() => {
                  outcomeKeys.current.splice(index, 1);
                  change(current => ({
                    ...current,
                    outcomes: current.outcomes.filter((_, at) => at !== index)
                  }));
                }}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
        <button
          type="button"
          className="text-link"
          disabled={data.outcomes.length >= 100}
          onClick={() => {
            outcomeKeys.current.push(crypto.randomUUID());
            change(current => ({
              ...current,
              outcomes: [...(current.outcomes.length ? current.outcomes : [""]), ""]
            }));
          }}
        >
          Add Outcome
        </button>
        {error("outcomes") && (
          <p className="field-error" role="alert">
            {error("outcomes")}
          </p>
        )}
      </section>
      <div className="course-page-supporting">
        {prerequisites && (
          <section className="course-page-support">
            <AutoGrowField
              path="prerequisites"
              label="Prerequisites (Optional)"
              maxLength={40000}
              value={data.prerequisites}
              rows={2}
              error={error("prerequisites")}
              change={prerequisites => change(current => ({ ...current, prerequisites }))}
            />
            <button
              type="button"
              className="text-link"
              onClick={() => {
                change(current => ({ ...current, prerequisites: "" }));
                hide("prerequisites");
              }}
            >
              Remove Prerequisites
            </button>
          </section>
        )}
        {tools && (
          <section className="course-page-support course-page-tools" data-course-path="tools">
            <h3>
              Software &amp; Tools <span className="muted">(Optional)</span>
            </h3>
            {data.tools.map((tool, index) => (
              <div key={toolKeys.current[index]} className="course-page-tool-row">
                <TextField
                  label="Tool Name"
                  maxLength={200}
                  path={`tools.${index}.name`}
                  value={tool.name}
                  required={!!(tool.name.trim() || tool.version?.trim())}
                  error={error(`tools.${index}.name`)}
                  change={name =>
                    change(current => ({
                      ...current,
                      tools: current.tools.map((item, at) =>
                        at === index ? { ...item, name } : item
                      )
                    }))
                  }
                />
                <TextField
                  label="Version (Optional)"
                  maxLength={200}
                  path={`tools.${index}.version`}
                  value={tool.version || ""}
                  error={error(`tools.${index}.version`)}
                  change={version =>
                    change(current => ({
                      ...current,
                      tools: current.tools.map((item, at) =>
                        at === index ? { ...item, version } : item
                      )
                    }))
                  }
                />
                <button
                  type="button"
                  className="course-page-remove"
                  aria-label={`Remove Tool ${index + 1}`}
                  onClick={() => {
                    toolKeys.current.splice(index, 1);
                    change(current => ({
                      ...current,
                      tools: current.tools.filter((_, at) => at !== index)
                    }));
                  }}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            ))}
            <button
              type="button"
              className="text-link"
              disabled={data.tools.length >= 100}
              onClick={() => {
                toolKeys.current.push(crypto.randomUUID());
                change(current => ({ ...current, tools: [...current.tools, { name: "" }] }));
              }}
            >
              Add Tool
            </button>
            {error("tools") && (
              <p className="field-error" role="alert">
                {error("tools")}
              </p>
            )}
          </section>
        )}
        {data.buildOriented && (
          <section className="course-page-support">
            <TextField
              path="finishedResult"
              label="Finished Result"
              area
              required
              value={data.finishedResult}
              error={error("finishedResult")}
              change={finishedResult => change(current => ({ ...current, finishedResult }))}
            />
            <button
              type="button"
              className="text-link"
              onClick={() =>
                change(current => ({ ...current, buildOriented: false, finishedResult: "" }))
              }
            >
              Remove Finished Result
            </button>
          </section>
        )}
        {intro && (
          <section className="course-page-support">
            <CourseMediaPicker
              {...upload}
              path="introVideoId"
              label="Introductory Video (Optional)"
              value={data.introVideoId}
              kind="video"
              files={files}
              error={error("introVideoId")}
              change={introVideoId => {
                change(current => ({ ...current, introVideoId }));
                if (!introVideoId) hide("intro");
              }}
            />
          </section>
        )}
        {disciplines && (
          <section className="course-page-support">
            <CourseChoices
              label="Disciplines (Optional)"
              path="disciplines"
              values={data.disciplines}
              options={options.disciplines}
              change={disciplines => change(current => ({ ...current, disciplines }))}
              error={error("disciplines")}
            />
            <button
              type="button"
              className="text-link"
              onClick={() => {
                change(current => ({ ...current, disciplines: [] }));
                hide("disciplines");
              }}
            >
              Remove Disciplines
            </button>
          </section>
        )}
        {companions && (
          <section className="course-page-support" data-course-path="relatedProductIds">
            <CompanionProductsEditor
              value={data.relatedProductIds || []}
              onChange={relatedProductIds => change(current => ({ ...current, relatedProductIds }))}
            />
            {error("relatedProductIds") && (
              <p className="field-error" role="alert">
                {error("relatedProductIds")}
              </p>
            )}
            <button
              type="button"
              className="text-link"
              onClick={() => {
                change(current => ({ ...current, relatedProductIds: [] }));
                hide("companions");
              }}
            >
              Remove Companion Products
            </button>
          </section>
        )}
      </div>
      <div className="course-page-add-actions">
        {!prerequisites && (
          <button type="button" className="text-link" onClick={() => show("prerequisites")}>
            Add Prerequisites
          </button>
        )}
        {!tools && (
          <button
            type="button"
            className="text-link"
            onClick={() => {
              show("tools");
              change(current => ({ ...current, tools: [...current.tools, { name: "" }] }));
            }}
          >
            Add Software &amp; Tools
          </button>
        )}
        {!intro && (
          <button type="button" className="text-link" onClick={() => show("intro")}>
            Add Introductory Video
          </button>
        )}
        {!disciplines && (
          <button type="button" className="text-link" onClick={() => show("disciplines")}>
            Add Disciplines
          </button>
        )}
        {!data.buildOriented && (
          <button
            type="button"
            className="text-link"
            onClick={() => change(current => ({ ...current, buildOriented: true }))}
          >
            Add Finished Result
          </button>
        )}
        {!companions && (
          <button type="button" className="text-link" onClick={() => show("companions")}>
            Add Companion Products
          </button>
        )}
      </div>
      <section className="course-page-ai">
        <h3>AI Disclosure</h3>
        <p className="small muted">Select how AI was used to create this course, if applicable.</p>
        <div className="course-chips" role="group" aria-label="AI Disclosure">
          <button
            type="button"
            className="course-chip"
            aria-pressed={data.teachesAiWorkflow}
            onClick={() =>
              change(current => ({ ...current, teachesAiWorkflow: !current.teachesAiWorkflow }))
            }
          >
            Teaches an AI Workflow
          </button>
          {options.aiUses.map(value => (
            <button
              key={value}
              type="button"
              className="course-chip"
              aria-pressed={data.aiUses.includes(value)}
              onClick={() =>
                change(current => ({
                  ...current,
                  aiUses: current.aiUses.includes(value)
                    ? current.aiUses.filter(item => item !== value)
                    : [...current.aiUses, value]
                }))
              }
            >
              {
                {
                  writing: "AI-Assisted Writing",
                  narration: "AI-Assisted Narration",
                  images: "AI-Assisted Images",
                  code: "AI-Assisted Code"
                }[value]
              }
            </button>
          ))}
          <button
            type="button"
            className="course-chip"
            aria-pressed={!data.teachesAiWorkflow && !data.aiUses.length}
            onClick={() => change(current => ({ ...current, teachesAiWorkflow: false, aiUses: [] }))}
          >
            No AI Used
          </button>
        </div>
        <div className="course-page-ai-workflow">
          {workflow && (
            <TextField
              path="validationInstruction"
              label="Validation, Mistakes and Recovery"
              hint="Explain how learners should check AI output and recover from mistakes."
              required={data.teachesAiWorkflow}
              value={data.validationInstruction}
              area
              error={error("validationInstruction")}
              change={validationInstruction =>
                change(current => ({ ...current, validationInstruction }))
              }
            />
          )}
        </div>
      </section>
    </div>
  );
}
