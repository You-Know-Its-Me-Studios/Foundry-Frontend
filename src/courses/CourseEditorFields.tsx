import { FoundryRichTextEditor } from "../components/FoundryRichTextEditor";
import { CourseImageGalleryEditor } from "./CourseImageGalleryEditor";
import { Field } from "../components/ui";
import { createContext, useContext, useId } from "react";
import type { CourseData, CourseFile } from "../domain/courses";
import { CourseMediaPicker, type CourseUploadContext } from "./CourseFiles";
import type { courseServices } from "../services/courses";
export type CourseOptions = Awaited<ReturnType<typeof courseServices.options>>;
export type EditorFields = { data: CourseData; change: (fn: (data: CourseData) => CourseData) => void; files: CourseFile[]; options: CourseOptions; error: (path: string) => string | undefined };
export const CourseEditorPendingContext = createContext(false);
export function TextField({ label, path, value, change, area = false, hint, error, required = false }: { label: string; path: string; value: string; change: (value: string) => void; area?: boolean; hint?: string; error?: string; required?: boolean }) {
  const disabled = useContext(CourseEditorPendingContext);
  return <div data-course-path={path}><Field label={label} error={error} hint={hint} required={required}>{area ? (["outcomes", "summary", "updateMessage"].includes(path) ? <textarea rows={4} value={value} required={required} onChange={event => change(event.target.value)} /> : <FoundryRichTextEditor value={value} onChange={change} label={label} required={required} error={error} disabled={disabled} />) : <input value={value} required={required} onChange={event => change(event.target.value)} />}</Field></div>;
}
export function CheckField({ label, path, checked, change, error, required = false }: { label: string; path: string; checked: boolean; change: (value: boolean) => void; error?: string; required?: boolean }) {
  const errorId = useId();
  return <div data-course-path={path} className="course-checkbox"><label><input type="checkbox" checked={checked} required={required} aria-required={required || undefined} aria-invalid={!!error || undefined} aria-describedby={error ? errorId : undefined} onChange={event => change(event.target.checked)} /><span>{label}{required && <span className="required" aria-hidden="true"> *</span>}</span></label>{error && <p id={errorId} className="field-error" role="alert">{error}</p>}</div>;
}
function CourseChoices({ label, path, options, value, change, error, required = false }: { label: string; path: string; options: { value: string; label: string; group?: string }[]; value: string[]; change: (value: string[]) => void; error?: string; required?: boolean }) {
  const groups = new Map<string, typeof options>(), errorId = useId();
  for (const option of options) { const key = option.group || ""; groups.set(key, [...(groups.get(key) || []), option]); }
  const choices = (items: typeof options) => <div className="course-choice-options">{items.map(option => <label key={option.value}><input type="checkbox" checked={value.includes(option.value)} onChange={event => change(event.target.checked ? [...value, option.value] : value.filter(item => item !== option.value))} /><span>{option.label}</span></label>)}</div>;
  return <fieldset className="course-choice-group" data-course-path={path} aria-describedby={error ? errorId : undefined}><legend>{label}{required && <><span className="required" aria-hidden="true"> *</span><span className="sr-only"> (Required)</span></>}</legend>{Array.from(groups, ([group, items]) => group ? <fieldset key={group}><legend>{group}</legend>{choices(items)}</fieldset> : <div key="ungrouped">{choices(items)}</div>)}{error && <p className="field-error" id={errorId} role="alert">{error}</p>}</fieldset>;
}
export function CourseDetailsFields({ data, change, options, files, error, ...upload }: EditorFields & CourseUploadContext) {
  const toolsErrorId = useId();
  const field = (key: "title" | "summary" | "description" | "prerequisites" | "additionalCosts" | "validationInstruction" | "finishedResult", label: string, area = false) => <TextField path={key} label={label} value={data[key]} area={area} required error={error(key)} change={value => change(current => ({ ...current, [key]: value }))} />;
  return <div className="form-stack">
    <h2>Course Details</h2>{field("title", "Course Title")}{field("summary", "Summary", true)}{field("description", "Course Overview", true)}
    <div data-course-path="difficulty"><Field label="Difficulty" required error={error("difficulty")}><select required value={data.difficulty || ""} onChange={event => change(current => ({ ...current, difficulty: event.target.value as CourseData["difficulty"] || undefined }))}><option value="">Select Difficulty</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></Field></div>
    <CourseImageGalleryEditor {...upload} ids={data.imageIds ?? (data.thumbnailId ? [data.thumbnailId] : [])} onChange={imageIds => change(current => ({ ...current, imageIds, thumbnailId: imageIds[0] }))} files={files} error={error("thumbnailId") || error("imageIds")} />
    <CourseChoices label="Categories" path="categories" required options={options.categories} value={data.categories} change={categories => change(current => ({ ...current, categories }))} error={error("categories")} />
    <CourseChoices label="Disciplines" path="disciplines" options={options.disciplines} value={data.disciplines} change={disciplines => change(current => ({ ...current, disciplines }))} error={error("disciplines")} />
    <TextField label="Learning Outcomes" path="outcomes" value={data.outcomes.join("\n")} area required hint="One outcome per line." error={error("outcomes")} change={value => change(current => ({ ...current, outcomes: value.split("\n") }))} />
    {field("prerequisites", "Prerequisites", true)}{field("additionalCosts", "Additional Learner Costs", true)}
    <fieldset data-course-path="tools" className="course-tools" aria-describedby={error("tools") ? toolsErrorId : undefined}><legend>Required Software and Tools <span className="required" aria-hidden="true">*</span></legend>{data.tools.map((tool, index) => <div key={index} className="course-tool-row"><TextField label="Tool" path={`tools.${index}.name`} value={tool.name} required error={error(`tools.${index}.name`)} change={name => change(current => ({ ...current, tools: current.tools.map((item, at) => at === index ? { ...item, name } : item) }))} /><TextField label="Version (Optional)" path={`tools.${index}.version`} value={tool.version || ""} error={error(`tools.${index}.version`)} change={version => change(current => ({ ...current, tools: current.tools.map((item, at) => at === index ? { ...item, version } : item) }))} /><button type="button" className="text-link" onClick={() => change(current => ({ ...current, tools: current.tools.filter((_, at) => at !== index) }))}>Remove Tool</button></div>)}<button type="button" className="button subtle" onClick={() => change(current => ({ ...current, tools: [...current.tools, { name: "" }] }))}>Add Tool</button>{error("tools") && <p className="field-error" id={toolsErrorId} role="alert">{error("tools")}</p>}</fieldset>
    <CourseMediaPicker {...upload} label={data.introVideoId ? "Replace Introductory Video (Optional, 1–3 Minutes)" : "Upload Introductory Video (Optional, 1–3 Minutes)"} path="introVideoId" value={data.introVideoId} kind="video" files={files} change={introVideoId => change(current => ({ ...current, introVideoId }))} error={error("introVideoId")} />
    <fieldset><legend>AI Involvement</legend>{options.aiUses.map(value => <CheckField key={value} label={{ writing: "Writing", narration: "Narration", images: "Images", code: "Code" }[value]} path={`aiUses.${value}`} checked={data.aiUses.includes(value)} change={checked => change(current => ({ ...current, aiUses: checked ? [...current.aiUses, value] : current.aiUses.filter(item => item !== value) }))} />)}</fieldset>
    <CheckField label="This Course Teaches an AI Workflow" path="teachesAiWorkflow" checked={data.teachesAiWorkflow} change={teachesAiWorkflow => change(current => ({ ...current, teachesAiWorkflow }))} />
    {data.teachesAiWorkflow && field("validationInstruction", "Validation, Mistakes and Recovery", true)}
    <CheckField label="Learners Build a Finished Result" path="buildOriented" checked={data.buildOriented} change={buildOriented => change(current => ({ ...current, buildOriented }))} />
    {data.buildOriented && field("finishedResult", "Finished Result", true)}
  </div>;
}
export { CourseLessonsFields } from "./CourseLessonEditor";
