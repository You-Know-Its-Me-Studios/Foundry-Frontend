import type { Profile } from "../../domain/models";
import { enumLabel, PROFICIENCIES } from "../../domain/labels";
import { profilePath } from "../../domain/profile-path";

/**
 * One resume model feeds the preview, the PDF and the DOCX. It is built only
 * from the signed-in owner's own profile and account; nothing is inferred.
 */
export type ResumeSectionId =
  "summary" | "experience" | "projects" | "confirmed" | "portfolio" | "skills" | "education";
export type ResumeFormat = "pdf" | "docx";
export type ResumePaper = "letter" | "a4";

export interface ResumeLink {
  label: string;
  text: string;
  href: string;
}
export interface ResumeDetail {
  label: string;
  text: string;
}
export interface ResumeGroup {
  label: string;
  items: string[];
}
export interface ResumeEntry {
  id: string;
  title: string;
  subtitle?: string;
  dates?: string;
  meta?: string;
  paragraphs: string[];
  bullets: string[];
  details: ResumeDetail[];
  link?: ResumeLink;
}
export interface ResumeSection {
  id: ResumeSectionId;
  title: string;
  paragraphs: string[];
  groups: ResumeGroup[];
  entries: ResumeEntry[];
}
export interface ResumeDocument {
  name: string;
  headline?: string;
  contact: ResumeLink[];
  sections: ResumeSection[];
}

export interface ResumeContext {
  origin: string;
  /** The signed-in owner's own account email. Exported only when chosen. */
  email?: string;
  /** The owner's resolved public portfolio destination, when it is not the profile itself. */
  portfolioUrl?: string;
  /** Accepted Iterations the owner chose to show; each links to its public receipt. */
  confirmedContributions?: ResumeConfirmedContribution[];
}
export interface ResumeConfirmedContribution {
  id: string;
  projectName: string;
  contributionTitle: string;
  version: number;
  role: string;
  aiDisclosure: string;
  acceptedAt: string;
}
export interface ResumeOption {
  key: string;
  label: string;
  detail?: string;
  /** Opt-in options stay out of the resume until the owner selects them. */
  optIn?: boolean;
}
export interface ResumeSectionOption extends ResumeOption {
  id: ResumeSectionId;
  items: ResumeOption[];
}
export interface ResumeMissing {
  id: ResumeSectionId;
  message: string;
  action: string;
  href: string;
}
export interface ResumeOptions {
  contact: ResumeOption[];
  sections: ResumeSectionOption[];
  missing: ResumeMissing[];
}
export interface ResumeChoices {
  omitted: string[];
  included: string[];
}

export const emptyResumeChoices = (): ResumeChoices => ({ omitted: [], included: [] });
export const isChosen = (choices: ResumeChoices, option: ResumeOption) =>
  option.optIn ? choices.included.includes(option.key) : !choices.omitted.includes(option.key);
export function setChoice(
  choices: ResumeChoices,
  option: ResumeOption,
  chosen: boolean
): ResumeChoices {
  const without = (list: string[]) => list.filter(key => key !== option.key);
  return option.optIn
    ? {
        ...choices,
        included: chosen ? [...without(choices.included), option.key] : without(choices.included)
      }
    : {
        ...choices,
        omitted: chosen ? without(choices.omitted) : [...without(choices.omitted), option.key]
      };
}

const SECTION_TITLES: Record<ResumeSectionId, string> = {
  summary: "Summary",
  experience: "Professional Experience",
  projects: "Shipped Projects",
  confirmed: "Project-Confirmed Contributions",
  portfolio: "Portfolio",
  skills: "Skills",
  education: "Education & Training"
};
/** Confirmed contributions come from project owners, so the resume offers no prompt to add them. */
const MISSING: Partial<Record<ResumeSectionId, Omit<ResumeMissing, "id">>> = {
  summary: {
    message: "No headline or bio yet.",
    action: "Add Them in Your Profile",
    href: "/workspace/settings?tab=profile"
  },
  experience: {
    message: "No experience entries yet.",
    action: "Add Experience in Your Profile",
    href: "/workspace/settings?tab=experience"
  },
  projects: {
    message: "No shipped work yet.",
    action: "Add Shipped Work in Your Profile",
    href: "/workspace/settings?tab=portfolio"
  },
  portfolio: {
    message: "No work samples or case studies yet.",
    action: "Add Work Samples in Your Profile",
    href: "/workspace/settings?tab=portfolio"
  },
  skills: {
    message: "No skills, tools or disciplines yet.",
    action: "Add Skills in Your Profile",
    href: "/workspace/settings?tab=profile"
  },
  education: {
    message: "No education or training yet.",
    action: "Add Education in Your Profile",
    href: "/workspace/settings?tab=experience"
  }
};
const ORDER: ResumeSectionId[] = [
  "summary",
  "experience",
  "projects",
  "confirmed",
  "portfolio",
  "skills",
  "education"
];
const RELEASE_KINDS: Record<string, string> = {
  game: "Game",
  application: "Application",
  plugin: "Plugin",
  library: "Library",
  website: "Website"
};
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const BULLET = /^(?:[-*•‣▪◦–—]|\d{1,2}[.)])\s+/;

/** Trims, normalizes and removes control characters that cannot be printed or stored in XML. */
export function cleanText(value?: string | null) {
  return (value ?? "")
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F￾￿]/g, "")
    .replace(/[\t  ]+/g, " ")
    .split("\n")
    .map(line => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
const lines = (value?: string) => cleanText(value).split("\n").filter(Boolean);
/** Splits free text into paragraphs, keeping lines the owner wrote as a list as bullets. */
function textBlocks(value?: string) {
  const paragraphs: string[] = [],
    bullets: string[] = [];
  for (const line of lines(value)) {
    if (BULLET.test(line)) bullets.push(line.replace(BULLET, "").trim());
    else paragraphs.push(line);
  }
  return { paragraphs, bullets: bullets.filter(Boolean) };
}
const bulletLines = (value?: string) =>
  lines(value)
    .map(line => line.replace(BULLET, "").trim())
    .filter(Boolean);

export function resumeDate(value?: string) {
  const text = cleanText(value);
  if (!text) return undefined;
  const match = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(text);
  const month = match ? Number(match[2]) : 0;
  return match && month >= 1 && month <= 12 ? `${MONTHS[month - 1]} ${match[1]}` : text;
}
function dateRange(start?: string, end?: string, current = false) {
  const from = resumeDate(start),
    to = current ? "Present" : resumeDate(end);
  if (!from) return current ? undefined : to;
  return to && to !== from ? `${from} – ${to}` : from;
}

/** Accepts the owner's absolute HTTP(S) links and Foundry-relative paths; anything else is not linked. */
export function resumeHref(raw: string | undefined, origin: string) {
  const value = cleanText(raw);
  if (!value) return undefined;
  try {
    if (/^https?:\/\//i.test(value)) return new URL(value).href;
    if (value.startsWith("/") && !value.startsWith("//") && origin)
      return new URL(value, origin).href;
  } catch {
    /* An unparseable link is omitted rather than printed as a broken URL. */
  }
  return undefined;
}
export function displayUrl(href: string) {
  return href.startsWith("mailto:")
    ? href.slice(7)
    : href.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}
const link = (label: string, raw: string | undefined, origin: string): ResumeLink | undefined => {
  const href = resumeHref(raw, origin);
  return href ? { label, text: displayUrl(href), href } : undefined;
};
const unique = (values: string[]) => {
  const seen = new Set<string>();
  return values
    .map(cleanText)
    .filter(value => value && !seen.has(value.toLowerCase()) && seen.add(value.toLowerCase()));
};
const proficiency = (value: string) => PROFICIENCIES.find(([id]) => id === value)?.[1];

/** The profile page is only worth linking when other people can open it. */
function profileLinkable(profile: Profile) {
  return profile.visibility !== "private" && !profile.moderationHidden;
}

interface Candidate {
  key: string;
  label: string;
  detail?: string;
  entry?: ResumeEntry;
  group?: ResumeGroup;
  paragraphs?: string[];
}

function candidates(
  profile: Profile,
  context: ResumeContext
): Record<ResumeSectionId, Candidate[]> {
  const origin = context.origin;
  const profileUrl = profileLinkable(profile) ? `${origin}${profilePath(profile)}` : undefined;
  const experience = (profile.professionalExperience || []).flatMap((row): Candidate[] => {
    const role = cleanText(row.role),
      organization = cleanText(row.organization);
    if (!role && !organization) return [];
    const responsibilities = textBlocks(row.responsibilities);
    const entry: ResumeEntry = {
      id: row.id,
      title: role || organization,
      subtitle: role ? organization || undefined : undefined,
      dates: dateRange(row.startDate, row.endDate, row.current),
      paragraphs: responsibilities.paragraphs,
      bullets: [...responsibilities.bullets, ...bulletLines(row.accomplishments)],
      details: [],
      link: link("Supporting work", row.url, origin)
    };
    return [
      {
        key: `experience:${row.id}`,
        label: [entry.title, entry.subtitle].filter(Boolean).join(" · "),
        detail: entry.dates,
        entry
      }
    ];
  });
  const projects = (profile.shippedWork || []).flatMap((row): Candidate[] => {
    const title = cleanText(row.title);
    if (!title) return [];
    const contribution = textBlocks(row.contribution),
      tools = unique(row.tools || []);
    const entry: ResumeEntry = {
      id: row.id,
      title,
      subtitle: cleanText(row.role) || undefined,
      dates: resumeDate(row.releasedAt),
      meta:
        [
          RELEASE_KINDS[row.kind] || "",
          cleanText(row.platforms),
          row.collaboration === "team"
            ? "Team Project"
            : row.collaboration === "solo"
              ? "Solo Project"
              : ""
        ]
          .filter(Boolean)
          .join(" · ") || undefined,
      paragraphs: contribution.paragraphs,
      bullets: contribution.bullets,
      details: tools.length ? [{ label: "Tools", text: tools.join(", ") }] : [],
      link: link("Release", row.url, origin)
    };
    return [{ key: `projects:${row.id}`, label: title, detail: entry.dates, entry }];
  });
  const portfolio = (profile.portfolio || []).flatMap((row): Candidate[] => {
    const title = cleanText(row.title);
    if (!title) return [];
    const description = textBlocks(row.description);
    const details = (
      [
        ["My Contribution", row.humanContribution],
        ["AI Contribution", row.aiContribution],
        ["Review & Corrections", row.review]
      ] as const
    )
      .map(([label, text]) => ({ label, text: lines(text).join(" ") }))
      .filter(detail => detail.text);
    const kind = row.kind && row.kind !== "other" ? enumLabel(row.kind) : "";
    const entry: ResumeEntry = {
      id: row.id,
      title,
      meta: [row.presentation === "sample" ? "Work Sample" : "Case Study", kind]
        .filter(Boolean)
        .join(" · "),
      paragraphs: description.paragraphs,
      bullets: description.bullets,
      details,
      link:
        link("View work", row.url, origin) ||
        (row.mediaId && profileUrl
          ? link("View work", `${profileUrl}#work-${encodeURIComponent(row.id)}`, origin)
          : undefined)
    };
    return [{ key: `portfolio:${row.id}`, label: title, detail: entry.meta, entry }];
  });
  const confirmed = (context.confirmedContributions || []).flatMap((row): Candidate[] => {
    const title = cleanText(row.contributionTitle);
    if (!title) return [];
    const disclosure = cleanText(row.aiDisclosure);
    const entry: ResumeEntry = {
      id: row.id,
      title,
      subtitle: cleanText(row.projectName) || undefined,
      dates: resumeDate(row.acceptedAt.slice(0, 7)),
      meta: [cleanText(row.role), `Iteration ${row.version} accepted by the project`]
        .filter(Boolean)
        .join(" · "),
      paragraphs: [],
      bullets: [],
      details: disclosure ? [{ label: "AI Workflow Disclosed", text: disclosure }] : [],
      link: link("Verify", `/receipts/${encodeURIComponent(row.id)}`, origin)
    };
    return [{ key: `confirmed:${row.id}`, label: title, detail: entry.subtitle, entry }];
  });
  const technologies = unique(
    (profile.technologyExperience || []).map(row => {
      const level = proficiency(row.proficiency);
      return cleanText(row.name) ? `${cleanText(row.name)}${level ? ` (${level})` : ""}` : "";
    })
  );
  const technologyNames = new Set(
    (profile.technologyExperience || []).map(row => cleanText(row.name).toLowerCase())
  );
  const groups: [string, string, string[]][] = [
    ["disciplines", "Disciplines", unique((profile.disciplines || []).map(enumLabel))],
    ["skills", "Skills", unique((profile.skills || []).map(enumLabel))],
    [
      "tools",
      "Tools",
      unique((profile.tools || []).map(enumLabel)).filter(
        tool => !technologyNames.has(tool.toLowerCase())
      )
    ],
    ["technologies", "AI Tools & Technology", technologies]
  ];
  const education = (profile.education || []).flatMap((row): Candidate[] => {
    const title = cleanText(row.title),
      provider = cleanText(row.provider);
    if (!title && !provider) return [];
    const entry: ResumeEntry = {
      id: row.id,
      title: title || provider,
      subtitle: title ? provider || undefined : undefined,
      dates: dateRange(row.startDate, row.endDate),
      meta: row.kind && row.kind !== "education" ? enumLabel(row.kind) : undefined,
      paragraphs: [],
      bullets: [],
      details: [],
      link: link("Supporting link", row.url, origin)
    };
    return [
      {
        key: `education:${row.id}`,
        label: [entry.title, entry.subtitle].filter(Boolean).join(" · "),
        detail: entry.dates,
        entry
      }
    ];
  });
  const headline = cleanText(profile.headline),
    bio = lines(profile.bio);
  return {
    summary: [
      ...(headline ? [{ key: "summary:headline", label: "Headline", detail: headline }] : []),
      ...(bio.length ? [{ key: "summary:bio", label: "Bio", paragraphs: bio }] : [])
    ],
    experience,
    projects,
    confirmed,
    portfolio,
    skills: groups
      .filter(([, , items]) => items.length)
      .map(([id, label, items]) => ({
        key: `skills:${id}`,
        label,
        detail: items.join(", "),
        group: { label, items }
      })),
    education
  };
}

function contactOptions(profile: Profile, context: ResumeContext) {
  const options: (ResumeOption & { link: ResumeLink })[] = [];
  const email = cleanText(context.email);
  if (email && /^[^\s@]+@[^\s@]+$/.test(email))
    options.push({
      key: "contact:email",
      label: `Email: ${email}`,
      detail: "Your account email is private. It is included only if you select it.",
      optIn: true,
      link: { label: "Email", text: email, href: new URL(`mailto:${email}`).href }
    });
  if (profileLinkable(profile)) {
    const href = `${context.origin}${profilePath(profile)}`;
    options.push({
      key: "contact:profile",
      label: "Foundry Profile Link",
      detail:
        profile.visibility === "members"
          ? "Your profile is visible to signed-in Foundry members only."
          : displayUrl(href),
      optIn: profile.visibility === "members",
      link: { label: "Foundry profile", text: displayUrl(href), href }
    });
  }
  const portfolio = link("Portfolio", context.portfolioUrl, context.origin);
  if (portfolio)
    options.push({
      key: "contact:portfolio",
      label: "Portfolio Website",
      detail: portfolio.text,
      link: portfolio
    });
  return options;
}

export function resumeOptions(profile: Profile, context: ResumeContext): ResumeOptions {
  const found = candidates(profile, context);
  return {
    contact: contactOptions(profile, context).map(({ link: _link, ...option }) => option),
    sections: ORDER.filter(id => found[id].length).map(id => ({
      id,
      key: `section:${id}`,
      label: SECTION_TITLES[id],
      items: found[id].map(({ key, label, detail }) => ({ key, label, detail }))
    })),
    missing: ORDER.flatMap(id => {
      const missing = MISSING[id];
      return !found[id].length && missing ? [{ id, ...missing }] : [];
    })
  };
}

/** Pure: the same profile, choices and context always produce the same document. */
export function buildResume(
  profile: Profile,
  choices: ResumeChoices,
  context: ResumeContext
): ResumeDocument {
  const found = candidates(profile, context);
  const chosen = (key: string, optIn = false) => isChosen(choices, { key, label: "", optIn });
  const sections: ResumeSection[] = [];
  let headline: string | undefined;
  for (const id of ORDER) {
    if (!found[id].length || !chosen(`section:${id}`)) continue;
    const items = found[id].filter(item => chosen(item.key));
    const section: ResumeSection = {
      id,
      title: SECTION_TITLES[id],
      paragraphs: [],
      groups: [],
      entries: []
    };
    for (const item of items) {
      if (item.key === "summary:headline") headline = cleanText(profile.headline);
      if (item.paragraphs) section.paragraphs.push(...item.paragraphs);
      if (item.group) section.groups.push(item.group);
      if (item.entry) section.entries.push(item.entry);
    }
    if (section.paragraphs.length || section.groups.length || section.entries.length)
      sections.push(section);
  }
  return {
    name: cleanText(profile.name) || `@${cleanText(profile.handle)}`,
    headline,
    contact: contactOptions(profile, context)
      .filter(option => chosen(option.key, option.optIn))
      .map(option => option.link),
    sections
  };
}

const LETTER_REGIONS = new Set([
  "US",
  "CA",
  "MX",
  "PH",
  "CL",
  "CO",
  "CR",
  "DO",
  "GT",
  "PA",
  "PR",
  "SV",
  "VE"
]);
/** Letter where it is the customary paper size, otherwise A4. */
export function paperForLocale(locale?: string): ResumePaper {
  try {
    const region = new Intl.Locale(locale || "en-US").maximize().region;
    return region && LETTER_REGIONS.has(region) ? "letter" : "a4";
  } catch {
    return "letter";
  }
}
export function resumeFileName(name: string, format: ResumeFormat) {
  const base = cleanText(name)
    .replace(/[^\p{L}\p{N} _-]/gu, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80);
  return `${base ? `${base}-` : ""}Resume.${format}`;
}
