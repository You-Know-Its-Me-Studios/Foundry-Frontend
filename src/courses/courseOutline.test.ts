import { describe, expect, it } from "vitest";
import { lessonKind, newCourseLesson, type CourseData, type CourseLesson } from "../domain/courses";
import {
  addLesson,
  duplicateSection,
  moveOutline,
  moveToSection,
  outlineEntries,
  removeOutlineEntry,
  selectedOutlineEntries,
  setLessonKind
} from "./courseOutline";

const lesson = (id: string, change: Partial<CourseLesson> = {}): CourseLesson => ({
  ...newCourseLesson(),
  id,
  title: `Lesson ${id}`,
  ...change
});
/** Two sections and a lesson outside them, in this outline order. */
const course = (): CourseData => ({
  schemaVersion: 2,
  title: "Course",
  summary: "",
  description: "",
  updateMessage: "",
  categories: [],
  disciplines: [],
  materialIds: [],
  downloadIds: [],
  downloadNames: {},
  outcomes: [],
  prerequisites: "",
  tools: [],
  aiUses: [],
  teachesAiWorkflow: false,
  validationInstruction: "",
  rightsAttested: false,
  testedAttested: false,
  outcomeCompleteAttested: false,
  reuse: "code-commercial",
  attribution: "",
  buildOriented: false,
  finishedResult: "",
  sections: [
    { id: "basics", title: "Basics" },
    { id: "project", title: "Project" }
  ],
  lessons: [
    lesson("intro"),
    lesson("setup", { sectionId: "basics" }),
    lesson("lab", { sectionId: "basics", kind: "lab" }),
    lesson("build", { sectionId: "project" })
  ],
  exercises: [],
  assessments: [],
  outlineOrder: ["intro", "basics", "setup", "lab", "project", "build"],
  pricing: { mode: "free", amount: 0 }
});
const outline = (data: CourseData) =>
  outlineEntries(data).map(item => [item.id, item.sectionId ?? null]);

describe("lesson kind", () => {
  it("treats a lesson that stores no kind as a standard lesson", () => {
    expect(lessonKind(lesson("plain"))).toBe("lesson");
    expect(lessonKind(lesson("lab", { kind: "lab" }))).toBe("lab");
    expect(outlineEntries(course()).filter(item => item.kind === "lesson").map(item => item.lessonKind)).toEqual([
      "lesson",
      "lesson",
      "lab",
      "lesson"
    ]);
  });

  it("stores no kind when a lesson is switched back to a standard lesson", () => {
    const lab = setLessonKind(course(), "setup", "exam");
    expect(lab.lessons.find(item => item.id === "setup")?.kind).toBe("exam");
    const back = setLessonKind(lab, "setup", "lesson");
    expect(back.lessons.find(item => item.id === "setup")).not.toHaveProperty("kind");
    expect(back.lessons.find(item => item.id === "lab")?.kind).toBe("lab");
  });
});

describe("course sections", () => {
  it("lists each section followed by its own lessons, in outline order", () => {
    expect(outline(course())).toEqual([
      ["intro", null],
      ["basics", null],
      ["setup", "basics"],
      ["lab", "basics"],
      ["project", null],
      ["build", "project"]
    ]);
  });

  it("moves a lesson into another section's end, and out of every section", () => {
    const moved = moveToSection(course(), "intro", "project");
    expect(outline(moved)).toEqual([
      ["basics", null],
      ["setup", "basics"],
      ["lab", "basics"],
      ["project", null],
      ["build", "project"],
      ["intro", "project"]
    ]);
    const ungrouped = moveToSection(moved, "setup");
    expect(ungrouped.lessons.find(item => item.id === "setup")?.sectionId).toBeUndefined();
    expect(outline(ungrouped).at(-1)).toEqual(["setup", null]);
  });

  it("moves a whole section with its lessons", () => {
    expect(outline(moveOutline(course(), "project", -1))).toEqual([
      ["intro", null],
      ["project", null],
      ["build", "project"],
      ["basics", null],
      ["setup", "basics"],
      ["lab", "basics"]
    ]);
  });

  it("adds a lesson at the end of a section", () => {
    const added = "00000000-0000-4000-8000-000000000001";
    const { id, data } = addLesson(course(), "basics", undefined, added);
    expect(id).toBe(added);
    expect(data.lessons.find(item => item.id === id)).toMatchObject({ sectionId: "basics", title: "" });
    expect(outline(data).slice(1, 5)).toEqual([
      ["basics", null],
      ["setup", "basics"],
      ["lab", "basics"],
      [added, "basics"]
    ]);
  });

  it("keeps a removed section's lessons, outside any section", () => {
    const removed = removeOutlineEntry(course(), { id: "basics", kind: "section", title: "Basics" });
    expect(removed.sections.map(item => item.id)).toEqual(["project"]);
    expect(removed.lessons.map(item => [item.id, item.sectionId ?? null])).toEqual([
      ["intro", null],
      ["setup", null],
      ["lab", null],
      ["build", "project"]
    ]);
    expect(removed.outlineOrder).not.toContain("basics");
  });

  it("duplicates a section, right after it, with copies of its lessons", () => {
    const copy = "00000000-0000-4000-8000-000000000002";
    const { id, data } = duplicateSection(course(), "basics", copy);
    expect(id).toBe(copy);
    // The section is named as a copy; its lessons keep their titles and kinds.
    expect(data.sections.find(item => item.id === id)?.title).toBe("Basics (copy)");
    const copies = data.lessons.filter(item => item.sectionId === id);
    expect(copies.map(item => [item.title, item.kind])).toEqual([
      ["Lesson setup", undefined],
      ["Lesson lab", "lab"]
    ]);
    expect(copies.every(item => !["setup", "lab"].includes(item.id))).toBe(true);
    expect(outlineEntries(data).map(item => item.id).slice(4, 7)).toEqual([id, ...copies.map(item => item.id)]);
  });

  it("does not apply a bulk action twice to a lesson whose section is also selected", () => {
    expect(selectedOutlineEntries(course(), ["basics", "setup", "intro"]).map(item => item.id)).toEqual([
      "intro",
      "basics"
    ]);
  });
});
