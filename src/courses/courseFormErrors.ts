import { ServiceError } from "../domain/models";
import type { CourseChecklist, CourseData, CourseFile, CourseIssue } from "../domain/courses";

export const hasCourseToolContent = (tool: CourseData["tools"][number]) =>
  !tool ||
  typeof tool !== "object" ||
  !!(String(tool.name || "").trim() || String(tool.version || "").trim());
function courseToolPath(path: string, data?: CourseData): string {
  if (!data) return path;
  const indices = data.tools.flatMap((tool, index) => (hasCourseToolContent(tool) ? [index] : []));
  return path.replace(/^tools\.(\d+)(?=\.|$)/, (match, index: string) =>
    indices[Number(index)] === undefined ? match : `tools.${indices[Number(index)]}`
  );
}
export function courseChecklistForForm(
  checklist: CourseChecklist,
  data: CourseData
): CourseChecklist {
  const map = (issue: CourseIssue) => ({ ...issue, path: courseToolPath(issue.path, data) });
  return {
    ...checklist,
    issues: checklist.issues.map(map),
    areas: checklist.areas.map(area => ({ ...area, issues: area.issues.map(map) }))
  };
}

const labels: Record<string, string> = {
  title: "Course Title",
  summary: "Summary",
  description: "Course Overview",
  difficulty: "Difficulty",
  thumbnailId: "Course Thumbnail",
  imageIds: "Listing Images",
  categories: "Categories",
  disciplines: "Disciplines",
  outcomes: "Learning Outcomes",
  prerequisites: "Prerequisites",
  tools: "Required Software and Tools",
  introVideoId: "Introductory Video",
  materialIds: "Course Files",
  downloadIds: "Course Downloads",
  downloadNames: "File Names",
  outlineOrder: "Course Outline",
  aiUses: "AI Involvement",
  validationInstruction: "Validation and Recovery",
  finishedResult: "Finished Result",
  sections: "Sections",
  lessons: "Lessons",
  exercises: "Practical Exercises",
  assessments: "Quizzes and Tests",
  pricing: "Pricing & Access",
  reuse: "Reuse Permission",
  attribution: "Attribution",
  rightsAttested: "Content Rights",
  testedAttested: "Tested Instructions",
  outcomeCompleteAttested: "Complete Learning Outcomes",
  updateMessage: "Update Message"
};
const fields: Record<string, string> = {
  name: "Name",
  version: "Version",
  title: "Title",
  body: "Lesson Content",
  alt: "Alternative Text",
  decorative: "Decorative Image",
  caption: "Caption",
  mediaId: "Media",
  requiredForCompletion: "Required for Completion",
  passingScore: "Passing Score",
  expectedResult: "Expected Result",
  hints: "Hints",
  sectionId: "Section",
  lessonId: "Lesson",
  lessonIds: "Lessons to Revisit",
  afterLessonId: "After Lesson",
  solution: "Solution",
  checkingCriteria: "Result-Checking Criteria",
  instructions: "Instructions",
  prompt: "Question",
  choices: "Answer Choices",
  correctIds: "Correct Answer",
  explanation: "Explanation",
  amount: "Price",
  mode: "Access",
  taxCode: "Tax Classification",
  feedback: "Feedback",
  responseHours: "Response Time",
  maxRounds: "Maximum Feedback Rounds",
  kind: "Type"
};
export const courseErrorPath = (path: string) => path.replace(/^(?:data|input)\./, "");
export function courseFieldLabel(path: string): string {
  const parts = courseErrorPath(path).split("."),
    group = parts[0];
  const item =
    /^(tools|lessons|sections|exercises|assessments)$/.test(group) && /^\d+$/.test(parts[1] || "");
  if (item) {
    const singular: Record<string, string> = {
      tools: "Tool",
      lessons: "Lesson",
      sections: "Section",
      exercises: "Exercise",
      assessments: "Assessment"
    };
    const result = [`${singular[group]} ${Number(parts[1]) + 1}`];
    for (let index = 2; index < parts.length; index++) {
      const part = parts[index];
      if (part === "questions") {
        result.push(
          /^\d+$/.test(parts[index + 1] || "")
            ? `Question ${Number(parts[++index]) + 1}`
            : "Questions"
        );
        continue;
      }
      if (part === "choices" && /^\d+$/.test(parts[index + 1] || "")) {
        result.push(`Answer ${Number(parts[++index]) + 1}`);
        continue;
      }
      if (part === "sectionId" && group === "assessments") result.push("Placement");
      else if (fields[part]) result.push(fields[part]);
    }
    return result.join(": ");
  }
  return `${labels[group] || "Course"}${fields[parts[1]] ? `: ${fields[parts[1]]}` : ""}`;
}
export function courseIssueText(
  issue: CourseIssue,
  data: CourseData,
  files: CourseFile[] = []
): string {
  const path = courseErrorPath(issue.path),
    parts = path.split(".");
  let label = courseFieldLabel(path);
  const group = parts[0],
    index = Number(parts[1]);
  if (
    ["lessons", "sections", "exercises", "assessments", "tools"].includes(group) &&
    Number.isSafeInteger(index)
  ) {
    const rows = data[group as "lessons" | "sections" | "exercises" | "assessments" | "tools"];
    const item = rows[index];
    const name = item && ("title" in item ? item.title : item.name);
    if (name?.trim())
      label = label.replace(
        /^(Lesson|Section|Exercise|Assessment|Tool) \d+/,
        (_, kind: string) => `${kind} “${name.trim()}”`
      );
  }
  if (["materialIds", "downloadIds", "imageIds"].includes(group) && Number.isSafeInteger(index)) {
    const fileId = data[group as "materialIds" | "downloadIds" | "imageIds"]?.[index];
    const file = files.find(item => item.id === fileId);
    if (file) label = `File “${data.downloadNames[file.id] || file.name}”`;
  }
  return `${label}: ${courseFieldMessage(issue.message)}`;
}
export function courseFieldMessage(message: string): string {
  const maximum = /<=\s*(\d+)/.exec(message),
    minimum = />=\s*(\d+)/.exec(message);
  if (/^Too big/i.test(message) && maximum)
    return `Use no more than ${maximum[1]} ${/array/i.test(message) ? "items" : /string/i.test(message) ? "characters" : "as the value"}.`;
  if (/^Too small/i.test(message) && minimum)
    return `Enter at least ${minimum[1]} ${/array/i.test(message) ? "items" : /string/i.test(message) ? "characters" : "as the value"}.`;
  if (/^Invalid option/i.test(message)) return "Choose one of the available options.";
  if (/^Invalid input.*expected (?:number|int)/i.test(message)) return "Enter a valid number.";
  if (/^Invalid input.*expected string/i.test(message)) return "Enter text in this field.";
  if (/^(?:Invalid input|Invalid format|Unrecognized key)/i.test(message))
    return "Check this value and try again.";
  return message;
}
export function courseFormError(error: unknown, data?: CourseData): Error {
  if (!(error instanceof ServiceError))
    return error instanceof Error ? error : new Error("This change could not be saved. Try again.");
  const mapped = Object.fromEntries(
    Object.entries(error.fields).map(([path, message]) => [
      courseToolPath(courseErrorPath(path), data),
      courseFieldMessage(message)
    ])
  );
  return new ServiceError(
    error.code,
    Object.keys(mapped).length
      ? "Check the highlighted fields. Your changes are still here."
      : error.message,
    mapped,
    error.usageLimit
  );
}
