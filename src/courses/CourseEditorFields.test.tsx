// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CoursePageFields, type CourseOptions } from "./CourseEditorFields";
import { newCourseLesson, type CourseData } from "../domain/courses";

vi.mock("../components/FoundryRichTextEditor", () => ({
  FoundryRichTextEditor: ({
    value,
    onChange
  }: {
    value: string;
    onChange: (value: string) => void;
  }) => <textarea value={value} onChange={event => onChange(event.target.value)} />
}));
vi.mock("./CourseImageGalleryEditor", () => ({ CourseImageGalleryEditor: () => null }));
vi.mock("./CourseFiles", () => ({
  CourseMediaPicker: () => null,
  CourseFileChoice: () => null,
  CourseFileUploads: () => null,
  CourseFiles: () => null
}));

const initial: CourseData = {
  schemaVersion: 2,
  materialIds: [],
  downloadNames: {},
  outlineOrder: [],
  title: "Starter Course",
  summary: "Course summary",
  description: "Course description",
  updateMessage: "",
  categories: [],
  disciplines: [],
  downloadIds: [],
  outcomes: ["Build a small application"],
  prerequisites: "None",
  tools: [{ name: "", version: "22" }],
  aiUses: [],
  teachesAiWorkflow: false,
  validationInstruction: "",
  rightsAttested: false,
  testedAttested: false,
  outcomeCompleteAttested: false,
  reuse: "code-commercial",
  attribution: "",
  buildOriented: true,
  finishedResult: "An application",
  sections: [],
  lessons: [
    {
      ...newCourseLesson(),
      id: "lesson",
      title: "Lesson",
      body: {
        type: "doc",
        content: [
          { type: "courseMedia", attrs: { mediaId: "existing-lesson-file", kind: "download" } }
        ]
      }
    }
  ],
  exercises: [],
  assessments: [],
  pricing: { mode: "free", amount: 0 }
};
const options: CourseOptions = { categories: [], disciplines: [], aiUses: [], reuse: [] };
let root: Root, container: HTMLDivElement, current: CourseData;
function Harness() {
  const [data, change] = useState(initial);
  current = data;
  return (
    <CoursePageFields
      data={data}
      change={change}
      files={[]}
      options={options}
      courseId="course"
      refresh={async () => {}}
      persist={async update => {
        change(update);
      }}
      setBusy={() => {}}
      error={path =>
        path === "tools.0.name" && !data.tools[0]?.name ? "Name this tool." : undefined
      }
    />
  );
}
async function enter(selector: string, value: string) {
  const control = container.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
  const prototype =
    control instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(control, value);
    control.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<Harness />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

it("requires a named tool with an accessible inline error while allowing an omitted version", async () => {
  const name = container.querySelector<HTMLInputElement>(
    '[data-course-path="tools.0.name"] input'
  )!;
  const version = container.querySelector<HTMLInputElement>(
    '[data-course-path="tools.0.version"] input'
  )!;
  expect(name.required).toBe(true);
  expect(name.getAttribute("aria-required")).toBe("true");
  expect(name.getAttribute("aria-invalid")).toBe("true");
  expect(
    container.querySelector('[data-course-path="tools.0.name"] .required')?.textContent
  ).toContain("*");
  expect(
    name
      .getAttribute("aria-describedby")
      ?.split(" ")
      .map(id => document.getElementById(id)?.textContent)
  ).toContain("Name this tool.");
  expect(version.required).toBe(false);
  expect(version.getAttribute("aria-required")).toBeNull();
  expect(container.querySelector('[data-course-path="tools.0.version"] label')?.textContent).toBe(
    "Version (Optional)"
  );
  await enter('[data-course-path="tools.0.name"] input', "VS Code");
  expect(current.tools).toEqual([{ name: "VS Code", version: "22" }]);
  expect(name.getAttribute("aria-invalid")).toBeNull();
  expect(container.textContent).not.toContain("Name this tool.");
});
it("adds and removes named tool rows without changing unrelated course content", async () => {
  await enter('[data-course-path="tools.0.name"] input', "VS Code");
  await act(async () =>
    Array.from(container.querySelectorAll("button"))
      .find(button => button.textContent === "Add Tool")!
      .click()
  );
  expect(current.tools).toEqual([{ name: "VS Code", version: "22" }, { name: "" }]);
  await enter('[data-course-path="tools.1.name"] input', "Node.js");
  await enter('[data-course-path="tools.1.version"] input', "22");
  await act(async () =>
    container.querySelector<HTMLButtonElement>(".course-page-tool-row button")!.click()
  );
  expect(current.tools).toEqual([{ name: "Node.js", version: "22" }]);
  expect(current.lessons[0].body.content?.[0].attrs?.mediaId).toBe("existing-lesson-file");
});
it("keeps the finished-result description without the retired media or reference-file workflow", async () => {
  expect(container.querySelector('[data-course-path="finishedResult"] textarea')).not.toBeNull();
  expect(container.textContent).not.toContain("Actual Result Screenshots or Video");
  expect(container.textContent).not.toContain("Finished Reference Files");
  expect(container.textContent).not.toContain("The Finished Result Can Be Shared");
  await enter('[data-course-path="finishedResult"] textarea', "A working small application");
  expect(current.finishedResult).toBe("A working small application");
  expect(current.lessons[0].body.content?.[0].attrs?.mediaId).toBe("existing-lesson-file");
});
