import type { LearningResource, MemberSession, PaymentMode } from "./expansion";

export const LEARNING_TABS = {
  resources: {
    title: "Resources",
    intro:
      "Starter kits, templates, guides, examples, and references you can use in your own work.",
    search: "Search Resources",
    empty: "No resources available yet.",
  },
  sessions: {
    title: "Sessions & Challenges",
    intro:
      "Join workshops and demonstrations, or practice your skills through challenges.",
    search: "Search Sessions & Challenges",
    empty: "No upcoming sessions",
  },
  reviews: {
    title: "Get Feedback",
    intro:
      "Request feedback on your portfolio, prototype, technical approach, or project brief.",
    search: "Search Feedback Requests",
    empty: "No feedback requests available yet.",
  },
  partners: {
    title: "Tools",
    intro:
      "Explore tools recommended for software and game development, including available discounts.",
    search: "Search Tools",
    empty: "No tools available yet.",
  },
} as const;

export const RESOURCE_TYPES: {
  value: LearningResource["kind"];
  label: string;
  description: string;
}[] = [
  {
    value: "starter-kit",
    label: "Starter Kits",
    description: "Ready-to-use foundations for starting a project.",
  },
  {
    value: "template",
    label: "Templates",
    description: "Reusable documents, layouts and project structures.",
  },
  {
    value: "guide",
    label: "Guides",
    description: "Instructions for accomplishing a specific task.",
  },
  {
    value: "example",
    label: "Examples & Samples",
    description: "Working code, sample projects and demonstrations.",
  },
  {
    value: "reference",
    label: "References & Cheat Sheets",
    description: "Lookups, checklists and technical reference material.",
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
    crews: ["Hub", "Hubs"],
  };
  return (labels[kind] || ["Result", "Results"])[count === 1 ? 0 : 1];
}
