import type { LearningResource, MemberSession, PaymentMode } from "./expansion";

export const LEARNING_TABS = {
  resources: {
    title: "Resources",
    intro:
      "Guides, templates, workflows, and project breakdowns you can use in your own work.",
    search: "Search Resources",
    empty: "No Resources Published Yet",
  },
  sessions: {
    title: "Sessions & Challenges",
    intro:
      "Join workshops and demonstrations, or practice your skills through challenges.",
    search: "Search Sessions & Challenges",
    empty: "No Sessions or Challenges Published Yet",
  },
  reviews: {
    title: "Get Feedback",
    intro:
      "Request feedback on your portfolio, prototype, technical approach, or project brief.",
    search: "Search Feedback Requests",
    empty: "No Feedback Requests Published Yet",
  },
  partners: {
    title: "Tools",
    intro:
      "Explore tools recommended for software and game development, including available discounts.",
    search: "Search Tools",
    empty: "No Tools Published Yet",
  },
} as const;

export const RESOURCE_TYPES: {
  value: LearningResource["kind"];
  label: string;
  description: string;
}[] = [
  {
    value: "guide",
    label: "Guide",
    description: "Practical advice for a defined task.",
  },
  {
    value: "screening",
    label: "Screening Template",
    description: "Questions, evidence prompts, and an evaluation rubric.",
  },
  {
    value: "workflow",
    label: "AI Workflow",
    description: "A repeatable process with tools and review checks.",
  },
  {
    value: "breakdown",
    label: "Build Breakdown",
    description:
      "A project's approach, AI involvement, decisions, and outcome.",
  },
  {
    value: "practice",
    label: "Practice Brief",
    description:
      "An exercise with objectives, deliverables, and evaluation criteria.",
  },
  {
    value: "workshop",
    label: "Workshop Materials",
    description: "Notes and files that support a workshop.",
  },
];

export function resourceTypeLabel(value: string): string {
  return (
    RESOURCE_TYPES.find((option) => option.value === value)?.label || value
  );
}

const FORMATS = [
  { value: "article", label: "Article" },
  { value: "template", label: "Template" },
  { value: "files", label: "Files" },
  { value: "video", label: "Video Links & Downloads" },
  { value: "exercise", label: "Exercise" },
];
export function resourceFormats(current?: string) {
  return current === "course"
    ? [...FORMATS, { value: "course", label: "Course" }]
    : FORMATS;
}
export function resourceFormatLabel(value: string): string {
  return (
    resourceFormats(value).find((option) => option.value === value)?.label ||
    value
  );
}

export const SESSION_TYPES: { value: MemberSession["kind"]; label: string }[] =
  [
    { value: "demonstration", label: "Demonstration" },
    { value: "workshop", label: "Workshop" },
    { value: "troubleshooting", label: "Troubleshooting" },
    { value: "challenge", label: "Challenge" },
  ];
export function sessionTypeFromEntry(
  value: string | null,
): MemberSession["kind"] {
  return (
    SESSION_TYPES.find((option) => option.value === value)?.value ||
    "demonstration"
  );
}
export function professionalFeedbackAvailable(mode?: PaymentMode): boolean {
  return !!mode && mode !== "disabled";
}

export function directoryCountLabel(kind: string, count: number): string {
  const labels: Record<string, [string, string]> = {
    resources: ["Resource", "Resources"],
    sessions: ["Session or Challenge", "Sessions & Challenges"],
    reviews: ["Feedback Request", "Feedback Requests"],
    partners: ["Tool", "Tools"],
    crews: ["Crew", "Crews"],
  };
  return (labels[kind] || ["Result", "Results"])[count === 1 ? 0 : 1];
}
