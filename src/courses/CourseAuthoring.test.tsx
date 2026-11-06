// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CourseOutlineEditor } from "./CourseOutlineEditor";
import { CourseLessonsFields } from "./CourseLessonEditor";
import { CourseAssessmentFields } from "./CourseAssessmentFields";
import { newCourseLesson, newCourseQuestion, type CourseData } from "../domain/courses";

vi.mock("../components/FoundryRichTextEditor", () => ({ FoundryRichTextEditor: ({value,onChange}:{value:string;onChange:(value:string)=>void}) => <textarea value={value} onChange={event=>onChange(event.target.value)}/> }));
vi.mock("./CourseContentEditor", () => ({ CourseContentEditor: ({onCreateExercise}:{onCreateExercise:()=>string}) => <button type="button" onClick={onCreateExercise}>Add Practical Exercise</button> }));
vi.mock("./CourseFiles", () => ({ CourseMediaPicker: () => null, CourseFileChoice: () => null, CourseFileUploads: () => null, CourseFiles: () => null }));
vi.mock("./CourseImageGalleryEditor", () => ({ CourseImageGalleryEditor: () => null }));
const initial: CourseData = { schemaVersion: 2, materialIds: [], downloadNames: {}, outlineOrder: [], title: "Course", summary: "Summary", description: "Description", updateMessage: "", categories: [], disciplines: [], downloadIds: [], outcomes: [], prerequisites: "None", tools: [], additionalCosts: "None", aiUses: [], teachesAiWorkflow: false, validationInstruction: "", rightsAttested: false, testedAttested: false, outcomeCompleteAttested: false, reuse: "code-commercial", attribution: "", buildOriented: false, finishedResult: "", sections: [], lessons: [], exercises: [], assessments: [], pricing: { mode: "free", amount: 0 } };
let root: Root, container: HTMLDivElement, current: CourseData;
const options = { categories: [], disciplines: [], aiUses: [], reuse: [] };
function Harness({ value, assessment = false }: { value: CourseData; assessment?: boolean }) {
  const [data, change] = useState(value), [selected,setSelected] = useState(value.lessons[0]?.id); current = data;
  const props = { data, change, options, files: [], error: (path: string) => path.endsWith("correctIds") && !data.assessments[0]?.questions[0]?.correctIds.length ? "Select a correct answer." : undefined };
  return assessment ? <CourseAssessmentFields {...props} selectedId={data.assessments[0]?.id} onRemove={() => {}} /> : <><CourseOutlineEditor data={data} change={change} selected={selected} select={(_kind,id)=>setSelected(id)}/><CourseLessonsFields {...props} courseId="course" lessonId={selected} selectAssessment={()=>{}} previewLesson={()=>{}} requestMedia={async()=>undefined}/></>;
}
async function render(value: CourseData = structuredClone(initial), assessment = false) { await act(async () => root.render(<MemoryRouter><Harness value={value} assessment={assessment} /></MemoryRouter>)); }
async function click(label: string) { const button = Array.from(container.querySelectorAll<HTMLButtonElement>("button")).reverse().find(item => item.getAttribute("aria-label") === label || item.textContent === label); expect(button, label).toBeTruthy(); await act(async () => button!.click()); }
async function enter(selector: string, value: string) {
  const control = container.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(selector)!;
  const prototype = control instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : control instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  await act(async () => { Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(control, value); control.dispatchEvent(new Event(control instanceof HTMLSelectElement ? "change" : "input", { bubbles: true })); });
}
beforeEach(() => { HTMLDialogElement.prototype.showModal = function () { this.open = true; }; HTMLDialogElement.prototype.close = function () { this.open = false; }; Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); container = document.createElement("div"); document.body.append(container); root = createRoot(container); });
afterEach(async () => { await act(async () => root.unmount()); container.remove(); });

it("offers one initial lesson action and assigns new lessons to the chosen section", async () => {
  await render();
  expect(container.textContent).toContain("Add lessons. Use sections to group them if needed.");
  expect(container.textContent).toContain("No lessons added yet.");
  expect(Array.from(container.querySelectorAll("button")).filter(button => button.textContent === "Add Lesson")).toHaveLength(1);
  await click("Add Section");
  await enter('.dialog input, dialog input', "Getting Started");
  await click("Apply Name"); await click("Add Lesson");
  expect(current.lessons[0].sectionId).toBe(current.sections[0].id);
  const section = container.querySelector<HTMLSelectElement>('[data-course-path="lessons.0.sectionId"] select')!;
  expect(section.closest("details")).toBeNull(); expect(section.value).toBe(current.sections[0].id);
  await enter('[data-course-path="lessons.0.sectionId"] select', "");
  expect(current.lessons[0].sectionId).toBeUndefined();
  await click("Add Lesson");
  expect(current.lessons[1].sectionId).toBe(current.sections[0].id);
});
it("keeps lesson content and files while optional exercises are edited and removed", async () => {
  const data = structuredClone(initial); data.lessons = [{ ...newCourseLesson(), id: "lesson", title: "Orientation", body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "An ordinary example in lesson content." }] }, { type: "courseMedia", attrs: { mediaId: "retained-file", kind: "download" } }] } }];
  await render(data);
  expect(container.textContent).toContain("optional practical exercise");
  expect(container.textContent).not.toContain("Worked Example"); expect(container.textContent).not.toContain("Illustrations");
  await click("Add Practical Exercise");
  expect(current.exercises[0].lessonId).toBe("lesson");
  expect(container.querySelector<HTMLInputElement>('[data-course-path="exercises.0.title"] input')?.required).toBe(true);
  const criteria = container.querySelector('[data-course-path="exercises.0.checkingCriteria"]')!;
  expect(criteria.querySelector("label")?.textContent).toContain("Optional");
  await enter('[data-course-path="exercises.0.checkingCriteria"] textarea', "Refresh and confirm the record remains.");
  expect(current.exercises[0].solution).toBe("");
  expect(current.exercises[0].checkingCriteria).toBe("Refresh and confirm the record remains.");
  expect(current.lessons[0].body).toEqual(data.lessons[0].body);
  await click("Remove Exercise"); await click("Remove Exercise"); expect(current.exercises).toEqual([]);
});
it("marks assessment questions and correct answers as required and updates the answer key", async () => {
  const data = structuredClone(initial); data.lessons = [{ ...newCourseLesson(), id: "lesson", title: "Lesson" }];
  data.assessments = [{ id: "quiz", kind: "quiz", title: "Check", afterLessonId: "lesson", questions: [newCourseQuestion()] }];
  await render(data, true);
  expect(container.querySelector('[data-course-path="assessments.0.questions"] > legend .required')).not.toBeNull();
  expect(container.querySelector('[data-course-path="assessments.0.questions.0.choices"] > legend .required')).not.toBeNull();
  const correct = container.querySelector<HTMLInputElement>('[aria-label="Correct Answer 1"]')!;
  expect(correct.required).toBe(true); expect(correct.getAttribute("aria-invalid")).toBe("true");
  expect(document.getElementById(correct.getAttribute("aria-describedby")!)?.textContent).toBe("Select a correct answer.");
  await act(async () => correct.click());
  expect(current.assessments[0].questions[0].correctIds).toEqual([current.assessments[0].questions[0].choices[0].id]);
  expect(correct.getAttribute("aria-invalid")).toBeNull();
});
