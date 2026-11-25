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
      ["MLOps & Deployment", "MLOps & Deployment"]
    ]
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
      ["Audio", "Audio"]
    ]
  ],
  [
    "Delivery & Community",
    [
      ["QA", "QA"],
      ["Production", "Production"],
      ["Product Management", "Product Management"],
      ["Community Management", "Community Management"],
      ["AI Training & Enablement", "AI Training & Enablement"]
    ]
  ]
] as const;
export const DISCIPLINE_OPTIONS = DISCIPLINE_GROUPS.flatMap(([group, entries]) =>
  entries.map(([value, label]) => ({ value, label, group }))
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
  ["expansion-update", "Expansion / Major Update"]
] as const;
export type Stage = (typeof STAGE_OPTIONS)[number][0] | "beta" | "released / maintenance";
export const RECRUITMENT_OPTIONS = [
  ["interest", "Open to Interest"],
  ["active", "Actively Recruiting"],
  ["reviewing", "Reviewing Applications"],
  ["paused", "Paused"],
  ["filled", "Filled"],
  ["closed", "Closed"]
] as const;
export type Recruitment = (typeof RECRUITMENT_OPTIONS)[number][0];
export const APPLICATION_ACCESS = [
  ["open-applications", "Open Project Applications"],
  ["invite-only", "Invite Only"]
] as const;
export const RECRUITMENT_TYPES = [
  ["fixed", "Fixed Openings"],
  ["ongoing", "Ongoing Recruitment"]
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
  { value: "flexible", label: "Flexible / Negotiable" }
] as const;
export function weeklyOf(value: {
  weeklyCommitment?: WeeklyCommitment;
  hours: number;
}): WeeklyCommitment {
  return value.weeklyCommitment || { min: 0, max: value.hours, flexible: false };
}
/** The weekly commitment as text, or "" when none is set. */
export function weeklySummary(
  value: { weeklyCommitment?: WeeklyCommitment; hours: number } | WeeklyCommitment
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
  return [hours, c.flexible ? "Flexible / Negotiable" : ""].filter(Boolean).join(" · ");
}
export function weeklyLabel(
  value: { weeklyCommitment?: WeeklyCommitment; hours: number } | WeeklyCommitment
) {
  return weeklySummary(value) || "Weekly Hours Not Specified";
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
      { weeklyCommitment: "Review the weekly hours." }
    );
}
export function matchesWeekly(c: WeeklyCommitment, values?: string[] | string) {
  const selected = typeof values === "string" ? values.split(",").filter(Boolean) : values;
  if (!selected?.length) return true;
  return selected.some(value => {
    if (value === "flexible") return c.flexible;
    // Preserve old Up to links without treating their number as exact hours.
    const range =
      COMMITMENT_OPTIONS.find(o => o.value === value) ||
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
export const PUBLIC_RECRUITMENT_STATES = ["active", "interest"] as const;
export function hasPublicRecruitment(
  project: Pick<Project, "status" | "visibility" | "hidden" | "recruitment">
) {
  return (
    project.status === "published" &&
    project.visibility === "public" &&
    !project.hidden &&
    (PUBLIC_RECRUITMENT_STATES as readonly string[]).includes(project.recruitment)
  );
}
export function isRecruitingRole(
  project: Pick<Project, "recruitmentType">,
  role: Pick<Role, "status" | "seats">,
  members = 0
) {
  return role.status === "open" && (project.recruitmentType === "ongoing" || members < role.seats);
}
export function recruitmentPolicy(p: Project, r?: Role, members = 0) {
  const publicProject = p.status === "published" && !p.hidden && p.visibility === "public";
  const roleOpen = !r || isRecruitingRole(p, r, members);
  const apply =
    publicProject &&
    roleOpen &&
    p.recruitment === "active" &&
    p.applicationAccess !== "invite-only";
  let label: string, reason: string;
  if (!publicProject) {
    label = "Recruitment unavailable";
    reason = "This project is not open for recruitment.";
  } else if (!roleOpen) {
    label = r?.status === "closed" ? "Role closed" : "Role filled";
    reason = r?.status === "closed" ? "This role is closed." : "This role has no remaining places.";
  } else {
    const state = {
      interest: [
        "Interest only · applications not open",
        "Project applications are not open yet. You can send a free interest message to the owner."
      ],
      active:
        p.applicationAccess === "invite-only"
          ? [
              "Invite only",
              "The owner is recruiting by invitation. You cannot submit an unsolicited application."
            ]
          : ["Accepting applications", "Submit a project application for an available role."],
      reviewing: [
        "Reviewing existing applications",
        "The owner is reviewing existing applications; new applications are not open."
      ],
      paused: ["Recruitment paused", "Recruitment is paused; new applications are not open."],
      filled: ["Recruitment filled", "The advertised positions are filled."],
      closed: ["Not Recruiting", "This project is not recruiting right now."]
    }[p.recruitment];
    [label, reason] = state;
  }
  return {
    apply,
    interest: publicProject && p.recruitment === "interest",
    invite: publicProject && roleOpen && ["active", "interest"].includes(p.recruitment),
    offer: publicProject && roleOpen && ["active", "reviewing"].includes(p.recruitment),
    label,
    reason
  };
}
export interface RecruitmentViewer {
  viewerId?: string | null;
  members?: number;
  member?: boolean;
  blocked?: boolean;
  verified?: boolean;
  participationRestriction?: string;
  application?: { id: string; status: string };
  interest?: { id: string; status: string };
  invitation?: { id: string; status: string };
  offer?: { id: string; status: string };
}
/** One availability decision for links, forms and server proposal admission.
 * Demo provenance alone never grants or removes participation permissions. */
export function recruitmentAvailability(p: Project, r?: Role, viewer: RecruitmentViewer = {}) {
  const policy = recruitmentPolicy(p, r, viewer.members);
  const rolePath = r
    ? `/projects/${p.id}/roles/${r.id}#application`
    : `/projects/${p.id}?tab=roles`;
  const result = (state: string, action: string, reason: string, href?: string) => ({
    ...policy,
    state,
    action,
    reason,
    href
  });
  if (viewer.viewerId === p.ownerId)
    return result(
      "owner",
      r ? "Manage Role" : "Manage Recruitment",
      "You own this project. Manage recruitment and review incoming applications.",
      `/manage/${p.id}/recruitment${r ? `#role-${r.id}` : ""}`
    );
  if (viewer.member)
    return result(
      "member",
      "Open Project Workspace",
      "You already belong to this project.",
      `/manage/${p.id}`
    );
  if (viewer.application && !["withdrawn", "declined"].includes(viewer.application.status))
    return result(
      "application",
      "View Your Application",
      "Your existing application is available in Recruitment.",
      `/workspace/applications/${viewer.application.id}`
    );
  if (viewer.offer && ["pending", "changes requested", "accepted"].includes(viewer.offer.status))
    return result(
      "offer",
      "View Your Offer",
      "Review the current offer and its terms.",
      `/workspace/offers/${viewer.offer.id}`
    );
  if (viewer.invitation && ["pending", "conversation"].includes(viewer.invitation.status))
    return result(
      "invitation",
      "View Your Invitation",
      "Respond to your existing invitation.",
      `/workspace/invitations/${viewer.invitation.id}`
    );
  if (viewer.blocked)
    return result(
      "unavailable",
      "Recruitment unavailable",
      "This project is unavailable for new applications or interest messages."
    );
  if (viewer.participationRestriction)
    return result("restricted", "Participation unavailable", viewer.participationRestriction);
  if (policy.interest && (!r || r.status === "open")) {
    if (viewer.interest && viewer.interest.status !== "withdrawn")
      return result(
        "interest-sent",
        "View Your Interest",
        "Your free interest message has been sent. Project applications are not open yet.",
        `/workspace/recruitment?tab=interest&project=${encodeURIComponent(p.id)}`
      );
    if (viewer.viewerId && viewer.verified === false)
      return result(
        "verify",
        "Verify Email to Send Interest",
        "Verify your email before sending a free interest message.",
        `/verify-email?next=${encodeURIComponent(rolePath)}`
      );
    return result("interest", "Express Interest", policy.reason);
  }
  if (!policy.apply) return result("unavailable", policy.label, policy.reason);
  if (!viewer.viewerId)
    return result(
      "sign-in",
      "Sign In to Submit an Application",
      "Sign in to submit a project application for this role.",
      `/sign-in?next=${encodeURIComponent(rolePath)}`
    );
  if (viewer.verified === false)
    return result(
      "verify",
      "Verify Email to Submit an Application",
      "Verify your email before submitting a project application.",
      `/verify-email?next=${encodeURIComponent(rolePath)}`
    );
  return result("bid", "Submit Project Application", policy.reason, rolePath);
}
export function syncRecruitmentSummary(p: Project, roles: Role[]) {
  if (
    p.status === "published" &&
    ["active", "interest", "reviewing"].includes(p.recruitment) &&
    !roles.some(r => r.status === "open")
  )
    p.recruitment = "filled";
}
