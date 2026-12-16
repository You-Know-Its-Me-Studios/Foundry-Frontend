import { blankRole, liveProjectDraft, type RolePreset } from "../../domain/live-ux";
import type { Evidence, Project, ProjectInput, RoleInput } from "../../domain/models";
import { toolOptions } from "../../domain/profile-options";
import { defaultTerms } from "../../domain/validation";

export const evidenceLimit = 30;
export const GUEST_GITHUB_IMPORT_DRAFT_KEY = "foundry:guest-github-import-draft:v1";
export const GUEST_GITHUB_IMPORT_TTL_MS = 24 * 60 * 60_000;

export type GuestGithubImportDraft = {
  version: 1;
  savedAt?: string | number;
  name?: string;
  tagline?: string;
  overview?: string;
  repoUrl?: string;
  topics?: unknown;
  suggestedRoles?: unknown;
};

export interface PublishedNotice {
  id: string;
  name: string;
  recruiting: boolean;
}

export interface ReadinessItem {
  label: string;
  complete: boolean;
}

export const blank = (): ProjectInput => ({
  name: "",
  categories: [],
  tagline: "",
  overview: "",
  category: "software",
  stage: "prototype",
  // A new project starts as a showcase that publishes from its basics. Turning recruiting on
  // requires the full checklist before anyone can apply.
  recruitment: "closed",
  applicationAccess: "open-applications",
  recruitmentType: "fixed",
  // The editor no longer asks for funding or early access; these stay valid defaults.
  earlyAccess: false,
  funding: "self-funded",
  status: "draft",
  visibility: "private",
  stack: [],
  platforms: "Web",
  cover: "",
  preview: "software",
  nextMilestone: "",
  aiUsage: "none",
  aiTools: "",
  aiResponsibilities: "",
  humanReview: "",
  expectations:
    "Weekly async updates, written deliverable reviews, and advance notice before scope changes.",
  evidence: [],
  terms: defaultTerms()
});

export function readGuestGithubImportDraft(): { input: ProjectInput; roles: RoleInput[] } | null {
  try {
    const raw = window.localStorage.getItem(GUEST_GITHUB_IMPORT_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GuestGithubImportDraft>;
    if (!parsed || parsed.version !== 1) return null;
    if (parsed.savedAt !== undefined) {
      const savedMs =
        typeof parsed.savedAt === "number" ? parsed.savedAt : Date.parse(String(parsed.savedAt));
      if (Number.isFinite(savedMs) && Date.now() - savedMs > GUEST_GITHUB_IMPORT_TTL_MS) {
        return null;
      }
    }
    const base = liveProjectDraft(blank());
    const topics = Array.isArray(parsed.topics)
      ? parsed.topics
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .map(item => item.trim().slice(0, 60))
          .slice(0, 12)
      : [];
    const repoUrl =
      typeof parsed.repoUrl === "string" && /^https?:\/\//i.test(parsed.repoUrl.trim())
        ? parsed.repoUrl.trim().slice(0, 2048)
        : "";
    const nextInput: ProjectInput = {
      ...base,
      name: typeof parsed.name === "string" ? parsed.name.trim().slice(0, 200) : base.name,
      tagline: typeof parsed.tagline === "string" ? parsed.tagline.trim().slice(0, 200) : base.tagline,
      overview:
        typeof parsed.overview === "string" ? parsed.overview.trim().slice(0, 12000) : base.overview,
      stack: topics.length ? topics : base.stack,
      evidence: repoUrl
        ? [
            {
              id: `evidence-${crypto.randomUUID()}`,
              title: "GitHub Repo",
              description: "Imported source link; ownership and rights are not verified.",
              kind: "technical / design work",
              visibility: "public",
              url: repoUrl
            }
          ]
        : base.evidence
    };
    const roles: RoleInput[] = Array.isArray(parsed.suggestedRoles)
      ? parsed.suggestedRoles
          .slice(0, 5)
          .map((item): RoleInput | null => {
            const title =
              typeof item === "string"
                ? item.trim()
                : item && typeof item === "object" && typeof (item as { title?: unknown }).title === "string"
                  ? (item as { title: string }).title.trim()
                  : "";
            if (!title) return null;
            const role = blankRole();
            const discipline =
              item &&
              typeof item === "object" &&
              typeof (item as { discipline?: unknown }).discipline === "string"
                ? (item as { discipline: string }).discipline.trim()
                : "";
            return {
              ...role,
              id: `role-${crypto.randomUUID()}`,
              title: title.slice(0, 120),
              ...(discipline ? { discipline: discipline.slice(0, 80), disciplines: [discipline.slice(0, 80)] } : {})
            };
          })
          .filter((role): role is RoleInput => role !== null)
      : [];
    return { input: nextInput, roles };
  } catch {
    return null;
  }
}

export const isTechnicalNote = (item: Evidence) =>
  item.kind === "technical / design work" && !item.mediaId && item.url === undefined;

export function resolvedAiUsage(
  value: Pick<ProjectInput, "aiUsage" | "aiTools">
): "none" | "assisted" | "generated" {
  if (value.aiUsage === "none" || value.aiUsage === "assisted" || value.aiUsage === "generated") {
    return value.aiUsage;
  }
  const tools = (value.aiTools || "").trim();
  if (!tools || /^(none|no ai|none used|n\/a)$/i.test(tools)) return "none";
  return "assisted";
}

export function ensureDefaultOwnershipTerms(terms: ProjectInput["terms"]): ProjectInput["terms"] {
  const defaults = defaultTerms();
  return {
    ...terms,
    ownership: terms.ownership?.trim() ? terms.ownership : defaults.ownership,
    portfolioUse: terms.portfolioUse?.trim() ? terms.portfolioUse : defaults.portfolioUse,
    credit: terms.credit?.trim() ? terms.credit : defaults.credit,
    access: terms.access?.trim() ? terms.access : defaults.access,
    departure: terms.departure?.trim() ? terms.departure : defaults.departure,
    review: terms.review?.trim() ? terms.review : defaults.review,
    duration: terms.duration?.trim() ? terms.duration : defaults.duration,
    hours: terms.hours || defaults.hours
  };
}

/** The four stages the editor offers, mapped to the stored stage values. */
export const STAGES: [Project["stage"], string][] = [
  ["prototype", "Prototype"],
  ["active development", "In Development"],
  ["open-beta", "Beta"],
  ["released", "Shipped"]
];

export const STACK_CHOICES = ["TypeScript", "React", "Unity", "Unreal", "Godot", "Blender", "Figma", "Docker"];
export const AI_TOOL_CHOICES = ["Claude Code", "Codex", "Cursor", "ChatGPT", "ComfyUI"];
export const PLATFORM_CHOICES = ["Web", "Windows", "macOS", "Linux", "Mobile"];

export const LINK_TYPES: [string, Evidence["kind"]][] = [
  ["GitHub Repo", "technical / design work"],
  ["Live Demo", "implemented interface"],
  ["Playable Build", "prototype"],
  ["Design Doc", "technical / design work"]
];

export const REVIEW_RULES = [
  [
    "AI-assisted + Human Review",
    "AI tools may assist. A person reviews and tests every change before it is accepted."
  ],
  ["Human-Only Work", "No AI-generated work. Every contribution is made and reviewed by people."],
  [
    "Hive-Coding: Owner Approves",
    "Contributors and their coding agents propose changes. The project owner reviews and approves each one before it ships."
  ]
] as const;

export const ROLE_PRESET_BUTTONS: [RolePreset, string][] = [
  ["unpaid", "+ Hobby / Unpaid"],
  ["revenue-share", "+ Rev-Share"],
  ["paid-contract", "+ Paid Contract"]
];

export const toolNames = toolOptions.map(option => option.value);

export const splitList = (value: string) =>
  value
    .split(",")
    .map(item => item.trim())
    .filter(Boolean);
