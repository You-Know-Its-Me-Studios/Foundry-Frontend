import { ServiceError, type Project, type Role } from "./models";

export const DISCIPLINE_GROUPS = [
  [
    "Software & AI",
    [
      ["Programming", "Programming"],
      ["Agent Development", "Agent Development"],
      ["Workflow Automation", "Workflow Automation"],
      ["Prompt & Context Engineering", "Prompt & Context Engineering"],
      ["Retrieval & Knowledge Systems", "Retrieval & Knowledge Systems"],
      ["Machine Learning", "Machine Learning"],
      ["Model Training & Fine-Tuning", "Model Training & Fine-Tuning"],
      ["Data Engineering", "Data Engineering"],
      ["Dataset Curation & Labeling", "Dataset Curation & Labeling"],
      ["AI Evaluation", "AI Evaluation"],
      ["AI Safety & Security", "AI Safety & Security"],
      ["MLOps & Deployment", "MLOps & Deployment"],
    ],
  ],
  [
    "Design & Creative",
    [
      ["Product design", "Product Design"],
      ["3D art", "3D Art"],
      ["2D art", "2D Art"],
      ["Animation", "Animation"],
      ["Generative Image & Video", "Generative Image & Video"],
      ["Technical Art", "Technical Art"],
      ["VFX", "VFX"],
      ["Game Design", "Game Design"],
      ["Level Design", "Level Design"],
      ["UX Research", "UX Research"],
      ["Writing", "Writing"],
      ["Technical Writing", "Technical Writing"],
      ["Audio", "Audio"],
    ],
  ],
  [
    "Delivery & Community",
    [
      ["QA", "QA"],
      ["Production", "Production"],
      ["Product Management", "Product Management"],
      ["Community Management", "Community Management"],
      ["AI Training & Enablement", "AI Training & Enablement"],
    ],
  ],
] as const;
export const DISCIPLINE_OPTIONS = DISCIPLINE_GROUPS.flatMap(
  ([group, entries]) =>
    entries.map(([value, label]) => ({ value, label, group })),
);
export type Discipline = (typeof DISCIPLINE_OPTIONS)[number]["value"];
export const STAGE_OPTIONS = [
  ["research-validation", "Research & Validation"],
  ["planning-preproduction", "Planning / Preproduction"],
  ["prototype", "Prototype"],
  ["active development", "Active Development"],
  ["alpha", "Alpha"],
  ["closed-beta", "Closed Beta"],
  ["open-beta", "Open Beta"],
  ["released", "Released"],
  ["maintenance", "Maintenance"],
  ["expansion-update", "Expansion / Major Update"],
] as const;
export type Stage =
  (typeof STAGE_OPTIONS)[number][0] | "beta" | "released / maintenance";
export const RECRUITMENT_OPTIONS = [
  ["interest", "Open to Interest"],
  ["active", "Actively Recruiting"],
  ["reviewing", "Reviewing Applications"],
  ["paused", "Paused"],
  ["filled", "Filled"],
  ["closed", "Closed"],
] as const;
export type Recruitment = (typeof RECRUITMENT_OPTIONS)[number][0];
export const APPLICATION_ACCESS = [
  ["open-applications", "Open Applications"],
  ["invite-only", "Invite Only"],
] as const;
export const RECRUITMENT_TYPES = [
  ["fixed", "Fixed Openings"],
  ["ongoing", "Ongoing Recruitment"],
] as const;
export interface WeeklyCommitment {
  min?: number;
  max?: number;
  flexible: boolean;
}
export const COMMITMENT_OPTIONS = [
  { value: "up-to-5", label: "Up to 5 Hours", min: 0, max: 5 },
  { value: "6-10", label: "6–10 Hours", min: 6, max: 10 },
  { value: "11-20", label: "11–20 Hours", min: 11, max: 20 },
  { value: "21-30", label: "21–30 Hours", min: 21, max: 30 },
  { value: "31-40", label: "31–40 Hours", min: 31, max: 40 },
  { value: "41-plus", label: "41+ Hours", min: 41, max: 168 },
  { value: "flexible", label: "Flexible / Negotiable" },
] as const;
export function weeklyOf(value: {
  weeklyCommitment?: WeeklyCommitment;
  hours: number;
}): WeeklyCommitment {
  return (
    value.weeklyCommitment || { min: 0, max: value.hours, flexible: false }
  );
}
export function weeklyLabel(
  value:
    { weeklyCommitment?: WeeklyCommitment; hours: number } | WeeklyCommitment,
) {
  const c = "hours" in value ? weeklyOf(value) : value;
  const hours =
    c.min === undefined || c.max === undefined
      ? ""
      : c.min === c.max
        ? `${c.min} Hours / Week`
        : c.min === 0
          ? `Up to ${c.max} Hours / Week`
          : `${c.min}–${c.max} Hours / Week`;
  return (
    [hours, c.flexible ? "Flexible / Negotiable" : ""]
      .filter(Boolean)
      .join(" · ") || "Weekly Hours Not Specified"
  );
}
export function validateWeekly(c: WeeklyCommitment, allowZero = false) {
  const hasMin = c.min !== undefined,
    hasMax = c.max !== undefined;
  if (
    hasMin !== hasMax ||
    (!hasMin && !c.flexible && !allowZero) ||
    (hasMin &&
      (!Number.isInteger(c.min) ||
        !Number.isInteger(c.max) ||
        c.min! < 0 ||
        c.max! > 168 ||
        c.min! > c.max! ||
        (!allowZero && c.max === 0)))
  )
    throw new ServiceError(
      "VALIDATION",
      "Use whole weekly hours from 0 to 168, with the minimum no greater than the maximum. Provide a positive range or choose Flexible / Negotiable.",
      { weeklyCommitment: "Review the weekly hours." },
    );
}
export function matchesWeekly(c: WeeklyCommitment, values?: string[] | string) {
  const selected =
    typeof values === "string" ? values.split(",").filter(Boolean) : values;
  if (!selected?.length) return true;
  return selected.some((value) => {
    if (value === "flexible") return c.flexible;
    // Preserve old Up to links without treating their number as exact hours.
    const range =
      COMMITMENT_OPTIONS.find((o) => o.value === value) ||
      (/^\d+$/.test(value) ? { min: 0, max: Number(value) } : undefined);
    return (
      !!range &&
      "min" in range &&
      c.min !== undefined &&
      c.max !== undefined &&
      c.min <= range.max! &&
      c.max >= range.min!
    );
  });
}
export const roleDisciplines = (r: Pick<Role, "discipline" | "disciplines">) =>
  r.disciplines?.length ? r.disciplines : r.discipline ? [r.discipline] : [];
export function hasPublicWork(p: Pick<Project, "status" | "visibility" | "hidden" | "workPublishedAt">) {
  return !!p.workPublishedAt && p.status === "published" && p.visibility === "public" && !p.hidden;
}
export const PUBLIC_RECRUITMENT_STATES = ["active", "interest"] as const;
export function hasPublicRecruitment(project: Pick<Project, "status" | "visibility" | "hidden" | "recruitment">) {
  return project.status === "published" && project.visibility === "public" && !project.hidden &&
    (PUBLIC_RECRUITMENT_STATES as readonly string[]).includes(project.recruitment);
}
export function isRecruitingRole(project: Pick<Project, "recruitmentType">, role: Pick<Role, "status" | "seats">, members = 0) {
  return role.status === "open" && (project.recruitmentType === "ongoing" || members < role.seats);
}
export function recruitmentPolicy(p: Project, r?: Role) {
  const publicProject =
    p.status === "published" && !p.hidden && p.visibility === "public";
  const roleOpen = !r || r.status === "open";
  return {
    interest: publicProject && p.recruitment === "interest",
    apply:
      publicProject &&
      roleOpen &&
      p.recruitment === "active" &&
      p.applicationAccess !== "invite-only",
    invite:
      publicProject &&
      roleOpen &&
      ["active", "interest"].includes(p.recruitment),
    offer:
      publicProject &&
      roleOpen &&
      ["active", "reviewing"].includes(p.recruitment),
    reason: !publicProject
      ? "This project is not open for recruitment."
      : !roleOpen
        ? "This role is closed."
        : p.recruitment === "active" && p.applicationAccess === "invite-only"
          ? "This project accepts invitations only."
          : {
              interest:
                "The owner is accepting introductions before opening applications.",
              reviewing: "The owner is reviewing existing applications.",
              paused: "Recruitment is paused.",
              filled: "The advertised positions are filled.",
              closed: "Recruitment is closed.",
              active: "Applications are open.",
            }[p.recruitment],
  };
}
export function syncRecruitmentSummary(p: Project, roles: Role[]) {
  if (
    p.status === "published" &&
    ["active", "interest", "reviewing"].includes(p.recruitment) &&
    !roles.some((r) => r.status === "open")
  )
    p.recruitment = "filled";
}
