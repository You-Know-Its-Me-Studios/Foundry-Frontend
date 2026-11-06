import {
  DISCIPLINE_OPTIONS,
  STAGE_OPTIONS,
  RECRUITMENT_OPTIONS,
  APPLICATION_ACCESS,
  RECRUITMENT_TYPES,
} from "./collaboration";
export const PROJECT_CATEGORIES = [
  ["games", "Games"],
  ["web-apps", "Web Apps"],
  ["mobile-apps", "Mobile Apps"],
  ["desktop-apps", "Desktop Apps"],
  ["websites", "Websites"],
  ["developer-tools", "Developer Tools"],
  ["plugins-extensions", "Plugins & Extensions"],
  ["ai-tools-agents", "AI Tools & Agents"],
  ["automation", "Automation"],
  ["libraries-frameworks", "Libraries & Frameworks"],
  ["assets", "Assets"],
  ["audio-video", "Audio & Video"],
  ["design", "Design"],
  ["interactive-experiences", "Interactive Experiences"],
] as const;
export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number][0];
export const OPENNESS_OPTIONS = [
  ["paid-work", "Paid Work", "Compensation"],
  ["revenue-share", "Revenue Share", "Compensation"],
  ["profit-share", "Profit Share", "Compensation"],
  ["equity-ownership", "Equity / Ownership", "Compensation"],
  [
    "portfolio-development",
    "Experience & Portfolio Development",
    "Professional Opportunities",
  ],
  [
    "release-credit",
    "Credit on a Released Project",
    "Professional Opportunities",
  ],
  [
    "mentorship-learning",
    "Mentorship & Learning",
    "Professional Opportunities",
  ],
  ["skill-exchange", "Skill Exchange", "Professional Opportunities"],
  [
    "hobby-collaboration",
    "Unpaid Hobby Collaboration",
    "Professional Opportunities",
  ],
  [
    "studio-partnership",
    "Cofounder / Studio Partnership",
    "Professional Opportunities",
  ],
  ["full-time", "Potential Full-Time Position", "Professional Opportunities"],
] as const;
export type OpennessKind = (typeof OPENNESS_OPTIONS)[number][0];
export const PROFICIENCIES = [
  ["exploring", "Exploring", "Learning with guidance and small experiments."],
  ["working", "Working", "Completes scoped tasks with occasional support."],
  ["confident", "Confident", "Delivers and troubleshoots independently."],
  [
    "advanced",
    "Advanced",
    "Designs workflows and reviews other people’s work.",
  ],
] as const;
export type Proficiency = (typeof PROFICIENCIES)[number][0];
export const SHARED_LABELS: Record<string, string> = {
  crew: "Hub",
  crews: "Hubs",
  "Search people": "Search People",
  "Search projects": "Search Projects",
  ownership: "Ownership",
  credit: "Credit",
  access: "Access",
  departure: "Departure",
  portfolioUse: "Portfolio Use",
  review: "Review Process",
  deliverables: "Deliverables",
  hours: "Hours",
  duration: "Duration",
  "Project owner": "Project Owner",
  "Team member": "Team Member",
  "Accepting applications": "Accepting Applications",
  "Send message": "Send Message",
  "Submit application": "Submit Application",
  "Send or revise offer": "Send or Revise Offer",
  "Save project draft": "Save Project Draft",
  "Save profile": "Save Profile",
  "Store attachment": "Store Attachment",
  "Post progress update": "Post Progress Update",
  "Publish project": "Publish Project",
  ...Object.fromEntries(PROJECT_CATEGORIES),
  ...Object.fromEntries(OPENNESS_OPTIONS.map(([key, value]) => [key, value])),
  ...Object.fromEntries(PROFICIENCIES.map(([key, value]) => [key, value])),
  "Product design": "Product Design",
  "3D art": "3D Art",
  "2D art": "2D Art",
  "AI workflows": "AI Workflows",
  "Interaction design": "Interaction Design",
  "Local models": "Local Models",
  "Field recording": "Field Recording",
  "Exploratory testing": "Exploratory Testing",
  "Release management": "Release Management",
  "Agent workflows": "Agent Workflows",
  "Design systems": "Design Systems",
  "Branching dialogue": "Branching Dialogue",
  "Open to projects": "Open to Projects",
  "Limited availability": "Limited Availability",
  "Unpaid contribution & credit": "Unpaid Contribution & Credit",
  "Portfolio use": "Portfolio Use",
  "Public page": "Public Page",
  game: "Games",
  software: "Software",
  prototype: "Prototype",
  "active development": "Active Development",
  beta: "Beta",
  "released / maintenance": "Released / Maintenance",
  active: "Active",
  paused: "Paused",
  filled: "Filled",
  open: "Open",
  closed: "Closed",
  limited: "Limited Availability",
  unavailable: "Unavailable",
  "self-funded": "Self-Funded",
  crowdfunded: "Crowdfunded",
  grant: "Grant",
  unfunded: "Unfunded",
  cofounder: "Cofounder",
  "ongoing collaborator": "Ongoing Collaborator",
  contractor: "Contractor",
  "scoped contributor": "Scoped Contributor",
  cash: "Cash",
  "revenue share": "Revenue Share",
  "profit share": "Profit Share",
  equity: "Equity",
  "deferred cash": "Deferred Cash",
  unpaid: "Unpaid",
  "skill exchange": "Skill Exchange",
  hourly: "Hourly",
  "fixed fee": "Fixed Fee",
  milestone: "Milestone",
  retainer: "Retainer",
  salary: "Salary",
  "task bounty": "Task Bounty",
  draft: "Draft",
  published: "Published",
  archived: "Archived",
  public: "Public",
  private: "Private",
  members: "Members",
  submitted: "Submitted",
  shortlisted: "Shortlisted",
  declined: "Declined",
  withdrawn: "Withdrawn",
  offered: "Offered",
  accepted: "Accepted",
  pending: "Pending",
  conversation: "Conversation",
  "changes requested": "Changes Requested",
  expired: "Expired",
  owner: "Owner",
  member: "Member",
  planned: "Planned",
  "in progress": "In Progress",
  complete: "Complete",
  dismissed: "Dismissed",
  hidden: "Hidden",
  prototypeArtifact: "Prototype",
  walkthrough: "Walkthrough",
  "implemented interface": "Implemented Interface",
  "completed assets": "Completed Assets",
  "technical / design work": "Technical / Design Work",
  cover: "Cover",
  current: "Current",
  recent: "Recent",
  past: "Past",
  potential: "Potential",
  "ai-tool": "AI Tool",
  technology: "Technology",
  education: "Education",
  certification: "Certification",
  course: "Course",
  "independent-study": "Independent Study",
  code: "Code Sample",
  playable: "Playable Build",
  demonstration: "Demonstration",
  "art-design": "Art & Design",
  "technical-breakdown": "Technical Breakdown",
  other: "Other",
  solo: "Solo",
  team: "Team",
  plugin: "Plugin",
  application: "Application",
  library: "Library",
  website: "Website",
  contribute: "Looking for Projects",
  recruit: "Recruiting Collaborators",
  both: "Both",
  all: "All",
  incoming: "Incoming",
  outgoing: "Outgoing",
  applications: "Applications",
  invitations: "Invitations",
  offers: "Offers",
  projects: "Projects",
  people: "People",
  owned: "Owned",
  joined: "Joined",
  drafts: "Drafts",
  profile: "Profile",
  availability: "Availability",
  preferences: "Preferences",
  account: "Account",
  overview: "Overview",
  recruitment: "Recruitment",
  updates: "Updates",
  milestones: "Milestones",
  terms: "Terms",
  settings: "Settings",
};
const protectedWords: Record<string, string> = {
  ai: "AI",
  api: "API",
  qa: "QA",
  utc: "UTC",
  usd: "USD",
  gb: "GB",
  mb: "MB",
  gib: "GiB",
  mib: "MiB",
  eur: "EUR",
  gbp: "GBP",
  cad: "CAD",
  aud: "AUD",
  jpy: "JPY",
  inr: "INR",
  github: "GitHub",
  typescript: "TypeScript",
  javascript: "JavaScript",
  ios: "iOS",
  macos: "macOS",
  oauth: "OAuth",
  react: "React",
  vite: "Vite",
  figma: "Figma",
  godot: "Godot",
  fmod: "FMOD",
  id: "ID",
  url: "URL",
  pdf: "PDF",
  json: "JSON",
  html: "HTML",
  css: "CSS",
  faq: "FAQ",
  sqlite: "SQLite",
  postgresql: "PostgreSQL",
  indexeddb: "IndexedDB",
  codex: "Codex",
  "c++": "C++",
  "c#": "C#",
  svelte: "Svelte",
  ink: "Ink",
};
const smallWords = new Set([
  "a",
  "an",
  "and",
  "as",
  "at",
  "but",
  "by",
  "for",
  "from",
  "in",
  "nor",
  "of",
  "on",
  "or",
  "the",
  "to",
  "up",
  "via",
  "with",
]);
const collaborationLabels: Record<string, string> = Object.fromEntries([
  ...DISCIPLINE_OPTIONS.map((o) => [o.value, o.label]),
  ...STAGE_OPTIONS,
  ...RECRUITMENT_OPTIONS,
  ...APPLICATION_ACCESS,
  ...RECRUITMENT_TYPES,
]);
/** For authored interface labels only. Never apply to a bio, message, name or other user content. */
export function uiLabel(value: string): string {
  if (collaborationLabels[value] !== undefined)
    return collaborationLabels[value];
  if (SHARED_LABELS[value] !== undefined) return SHARED_LABELS[value];
  return value
    .split(/(\s+|-)/)
    .map((word, index, all) => {
      if (!word.trim()) return word;
      const lower = word.toLowerCase();
      if (protectedWords[lower]) return protectedWords[lower];
      const wrapped = /^([([]*)(.+?)([)\],:]*)$/.exec(word);
      if (wrapped && protectedWords[wrapped[2].toLowerCase()])
        return (
          wrapped[1] + protectedWords[wrapped[2].toLowerCase()] + wrapped[3]
        );
      if (smallWords.has(lower) && index !== 0 && index !== all.length - 1)
        return lower;
      if (/[a-z][A-Z]/.test(word)) return word;
      return (
        word.charAt(0).toUpperCase() +
        (word === word.toUpperCase()
          ? word.slice(1).toLowerCase()
          : word.slice(1))
      );
    })
    .join("");
}
/** Enum labels are explicit; arbitrary user-written values retain their original spelling. */
export const enumLabel = (value: string | number | undefined | null) =>
  typeof value === "string"
    ? (collaborationLabels[value] ??
      SHARED_LABELS[value] ??
      (/^(Revision |Recruitment |Role |Application |Offer |[0-9]+ (open|members|roles|preferences|hrs))/i.test(
        value,
      )
        ? uiLabel(value)
        : value))
    : String(value ?? "");
export const categoryLabels = (
  values: readonly ProjectCategory[],
  legacy?: string,
) =>
  values.length
    ? values.map(enumLabel)
    : legacy === "software"
      ? ["Software"]
      : [];
