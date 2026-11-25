import type { JSONContent } from "@tiptap/core";
export type CourseDocument = JSONContent & { type: "doc" };
export type CourseQuestion = {
  id: string;
  kind: "single" | "multiple" | "boolean";
  prompt: string;
  choices: { id: string; text: string }[];
  correctIds: string[];
  explanation: string;
  lessonIds: string[];
};
export type CourseAssessment = {
  id: string;
  kind: "quiz" | "test";
  title: string;
  afterLessonId?: string;
  sectionId?: string;
  questions: CourseQuestion[];
  requiredForCompletion?: boolean;
  passingScore?: number;
};
export type CourseExercise = {
  id: string;
  lessonId: string;
  title: string;
  instructions: string;
  solution: string;
  checkingCriteria: string;
  expectedResult?: string;
  hints?: string;
  feedback?: { responseHours: number; maxRounds?: number };
};
export const LESSON_KINDS = ["lesson", "lab", "exercise", "exam", "capstone", "reference"] as const;
export type LessonKind = (typeof LESSON_KINDS)[number];
export const LESSON_KIND_LABELS: Record<LessonKind, string> = {
  lesson: "Lesson",
  lab: "Lab",
  exercise: "Exercise",
  exam: "Practical Exam",
  capstone: "Capstone",
  reference: "Reference"
};
/** A lesson saved before unit types existed has no kind and is a standard lesson. */
export const lessonKind = (lesson: { kind?: LessonKind }): LessonKind => lesson.kind || "lesson";
export type CourseLesson = {
  id: string;
  sectionId?: string;
  kind?: LessonKind;
  title: string;
  body: CourseDocument;
};
export type CourseData = {
  schemaVersion: 2;
  title: string;
  summary: string;
  description: string;
  updateMessage: string;
  categories: string[];
  disciplines: string[];
  difficulty?: "beginner" | "intermediate" | "advanced";
  thumbnailId?: string;
  imageIds?: string[];
  introVideoId?: string;
  materialIds: string[];
  downloadIds: string[];
  downloadNames: Record<string, string>;
  outcomes: string[];
  prerequisites: string;
  tools: { name: string; version?: string }[];
  aiUses: ("writing" | "narration" | "images" | "code")[];
  teachesAiWorkflow: boolean;
  validationInstruction: string;
  rightsAttested: boolean;
  testedAttested: boolean;
  outcomeCompleteAttested: boolean;
  reuse: "asset-personal" | "asset-commercial" | "code-commercial";
  attribution: string;
  buildOriented: boolean;
  finishedResult: string;
  /** Listed Marketplace products shown as Tools Used & Companion Products. */
  relatedProductIds?: string[];
  outlineOrder: string[];
  sections: { id: string; title: string }[];
  lessons: CourseLesson[];
  exercises: CourseExercise[];
  assessments: CourseAssessment[];
  pricing: { mode: "free" | "paid"; amount: number };
};
export type CourseIssue = { path: string; message: string };
export type CourseArea = "lessons" | "course-page" | "publish";
export type CourseChecklist = {
  issues: CourseIssue[];
  areas: {
    index: number;
    id: CourseArea;
    label: string;
    complete: boolean;
    issues: CourseIssue[];
  }[];
};
export type Course = {
  demo?: boolean;
  id: string;
  ownerId: string;
  revision: number;
  draftRevision: number;
  title: string;
  summary: string;
  state: "draft" | "published" | "unpublished";
  createdAt: string;
  updatedAt: string;
  publishedVersion: number;
  firstPublishedAt?: string;
  everEnrolled: boolean;
  thumbnailId?: string;
  difficulty?: CourseData["difficulty"];
  categories: string[];
  price?: { amount: number; currency: "usd" };
  pricingMode?: "free" | "paid";
  taxCode?: string;
  sale?: { amount: number; startsAt: string; endsAt: string };
  enrollmentsPaused?: boolean;
  purchaseAmount?: number;
};
export type CourseDraft = {
  id: string;
  courseId: string;
  ownerId: string;
  revision: number;
  baseVersion: number;
  data: CourseData;
  mediaIds: string[];
  updatedAt: string;
};
export type CourseProgress = {
  id: string;
  courseId: string;
  profileId: string;
  version: number;
  lessonIds: string[];
  passedTestIds: string[];
  lastLessonId?: string;
  completedAt?: string;
  showOnProfile: boolean;
  updatedAt: string;
};
export type LearnerQuestion = Omit<CourseQuestion, "correctIds" | "explanation">;
export type LearnerAssessment = Omit<CourseAssessment, "questions"> & {
  questions: LearnerQuestion[];
};
export type CourseAttempt = {
  id: string;
  courseId: string;
  profileId: string;
  version: number;
  assessmentId: string;
  revision: number;
  questionOrder: string[];
  choiceOrder: Record<string, string[]>;
  answers: Record<string, string[]>;
  state: "open" | "submitted";
  startedAt: string;
  submittedAt?: string;
  score?: number;
  total?: number;
  passed?: boolean;
  revisitLessonIds?: string[];
};
export type CourseFile = {
  id: string;
  name: string;
  displayName?: string;
  mime: string;
  size: number;
  state:
    | "preparing"
    | "uploading"
    | "quarantined"
    | "scanning"
    | "clean"
    | "rejected"
    | "deleted"
    | "inspecting"
    | "inspection_passed"
    | "threat_detected"
    | "review_required"
    | "inspection_failed";
  inspectionState?: import("./file-inspection").InspectionState;
  createdAt: string;
  duration?: number;
  validationError?: string;
  partCount: number;
  partSize: number;
  usage?: { path: string; label: string; lessonId?: string }[];
  publishedUsage?: { path: string; label: string; lessonId?: string }[];
};
export type CourseOverview = {
  course: Course;
  version: number;
  license: { id: string; title: string; version: string; text: string };
  publishedAt: string;
  updateMessage: string;
  details: Omit<
    CourseData,
    | "lessons"
    | "assessments"
    | "exercises"
    | "validationInstruction"
    | "updateMessage"
    | "downloadIds"
    | "materialIds"
    | "downloadNames"
  >;
  lessons: Pick<CourseLesson, "id" | "title" | "sectionId" | "kind">[];
  assessments: (Pick<
    CourseAssessment,
    | "id"
    | "title"
    | "kind"
    | "afterLessonId"
    | "sectionId"
    | "requiredForCompletion"
    | "passingScore"
  > & { embeddedInLessonIds?: string[] })[];
  exercises: Pick<CourseExercise, "id" | "title" | "lessonId" | "feedback">[];
  materials?: {
    validationInstruction: string;
    downloadIds: string[];
    downloadNames?: Record<string, string>;
  };
  entitled: boolean;
  enrolled: boolean;
  preview: boolean;
  creator?: { id: string; name: string; handle: string };
  /** The viewer's Plus/Pro membership includes this paid course through a creator partnership. */
  subscriptionIncluded?: boolean;
};
export const newCourseLesson = (): CourseLesson => ({
  id: crypto.randomUUID(),
  title: "",
  body: { type: "doc", content: [{ type: "paragraph" }] }
});
export const newCourseQuestion = (): CourseQuestion => ({
  id: crypto.randomUUID(),
  kind: "single",
  prompt: "",
  choices: [
    { id: crypto.randomUUID(), text: "" },
    { id: crypto.randomUUID(), text: "" }
  ],
  correctIds: [],
  explanation: "",
  lessonIds: []
});
