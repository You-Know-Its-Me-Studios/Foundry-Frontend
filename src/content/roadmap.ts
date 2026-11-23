export type RoadmapStage = "building" | "shipped" | "ideas";
/** `date` is a calendar day: when a shipped item went live, or when one in progress is planned. */
export type RoadmapItem = {
  id: string;
  stage: RoadmapStage;
  title: string;
  summary: string;
  area: string;
  date?: string;
};

export const ROADMAP_TITLE = "Roadmap";
export const ROADMAP_INTRO =
  "See what shipped, what's next, and help shape what comes after.";
export const ROADMAP_STAGES: RoadmapStage[] = ["building", "shipped", "ideas"];
export const roadmapStageLabels: Record<RoadmapStage, string> = {
  building: "In Progress",
  shipped: "Shipped",
  ideas: "Ideas"
};

/** Within a stage, items appear in this order: the most important first. */
export const roadmap: RoadmapItem[] = [
  {
    id: "amity-ai",
    stage: "building",
    title: "Amity AI",
    summary:
      "The AI assistant in Alloy for Plus and Pro members. Monthly credits start November 27, 2026.",
    area: "Alloy",
    date: "2026-11-27"
  },
  {
    id: "amity-usage",
    stage: "shipped",
    title: "Simpler Amity AI and Project Bids",
    summary:
      "Amity AI comes with Plus and Pro, and its credits page is now called Usage. Billing shows the project bids your membership includes each month.",
    area: "Alloy",
    date: "2026-11-23"
  },
  {
    id: "foundry-layout",
    stage: "shipped",
    title: "More Room for Your Work in Foundry",
    summary:
      "A slimmer header, a workspace sidebar that folds to icons, wider editors and browse pages, and calmer cards so projects and products stand out.",
    area: "Foundry",
    date: "2026-11-22"
  },
  {
    id: "coding-assistant-tools",
    stage: "shipped",
    title: "Coding Assistant Tools in the Marketplace",
    summary:
      "A new category for hooks, skills, agents and MCP configs, with Claude Code, Codex, Windows 10 and Windows 11 badges and filters.",
    area: "Marketplace",
    date: "2026-11-22"
  },
  {
    id: "marketplace-ratings",
    stage: "shipped",
    title: "Star Ratings on Every Product",
    summary: "Every product shows its average rating and review count, and you can filter and sort by rating.",
    area: "Marketplace",
    date: "2026-11-22"
  },
  {
    id: "free-tools-without-account",
    stage: "shipped",
    title: "Free Coding Tools Without an Account",
    summary:
      "Download free Coding Assistant Tools without signing in, then save them to your library when you create an account.",
    area: "Marketplace",
    date: "2026-11-22"
  },
  {
    id: "alloy-layout",
    stage: "shipped",
    title: "A Calmer Alloy Layout",
    summary:
      "Quieter headers, a collapsible sidebar, one context rail in Rooms, recent DMs in the sidebar and a tighter Kanban board.",
    area: "Alloy",
    date: "2026-11-22"
  },
  {
    id: "workbench-compare",
    stage: "shipped",
    title: "Compare Every Kind of Work",
    summary:
      "The Workbench compares text, images, audio, spritesheets and 3D models, plays builds and attaches recordings to observations.",
    area: "Alloy",
    date: "2026-11-22"
  },
  {
    id: "team-context-packs",
    stage: "shipped",
    title: "Team Context Packs and AI Agent Access",
    summary:
      "Give coding agents a Hub’s context, connect them with personal read-only tokens and copy ready prompts from cards.",
    area: "Alloy",
    date: "2026-11-22"
  },
  {
    id: "github-rooms",
    stage: "shipped",
    title: "GitHub Updates in Rooms",
    summary:
      "Connect a repository so its activity posts into a Room, and numbered cards link when they are mentioned.",
    area: "Alloy",
    date: "2026-11-22"
  },
  {
    id: "contribution-receipts",
    stage: "shipped",
    title: "Accepted Contribution Receipts",
    summary:
      "When an owner accepts your work, you get a signed receipt to show on your profile, portfolio and resume.",
    area: "Profiles",
    date: "2026-11-22"
  },
  {
    id: "sprints-jams",
    stage: "shipped",
    title: "Sprints and Game Jams",
    summary:
      "Host or join a sprint or jam with a theme, countdown, Team Finder, one-click team Hubs and playable submissions.",
    area: "Community",
    date: "2026-11-22"
  },
  {
    id: "scoped-trials",
    stage: "shipped",
    title: "First-Milestone Trials",
    summary:
      "Owners can offer a scoped first milestone as a trial before a full offer.",
    area: "Projects",
    date: "2026-11-22"
  },
  {
    id: "challenge-solutions",
    stage: "shipped",
    title: "Challenge Solutions and Suggested Prep",
    summary:
      "Share one solution per Challenge on your profile, and roles can suggest Challenges to prepare with.",
    area: "Challenges",
    date: "2026-11-22"
  },
  {
    id: "track-records",
    stage: "shipped",
    title: "Overlap and Track Records",
    summary:
      "Role and person pages show working-hours overlap and a track record for owners and contributors.",
    area: "Projects",
    date: "2026-11-22"
  },
  {
    id: "devlog-badges",
    stage: "shipped",
    title: "Devlog Cards and Progress Badges",
    summary:
      "Completed milestones get ready-to-post devlog cards, and owners can add a live progress badge to a README.",
    area: "Projects",
    date: "2026-11-22"
  },
  {
    id: "marketplace-trust",
    stage: "shipped",
    title: "What’s Inside and Built With",
    summary:
      "Preview a package’s files before you buy, and see which projects are built with a product.",
    area: "Marketplace",
    date: "2026-11-22"
  },
  {
    id: "project-team-license",
    stage: "shipped",
    title: "Project Team Licenses",
    summary:
      "Sellers can offer one license for a whole project team, with seats that follow the current team.",
    area: "Marketplace",
    date: "2026-11-22"
  },
  {
    id: "agreement-screens",
    stage: "shipped",
    title: "Clearer Agreement and ID Screens",
    summary:
      "The consent line sits beside the button, and ID verification has a checklist with its consent checkbox.",
    area: "Account",
    date: "2026-11-22"
  },
  {
    id: "delete-account",
    stage: "shipped",
    title: "Delete Your Own Account",
    summary:
      "A Danger Zone in Account & Sign-In where you can delete your account yourself, and stop it until the day it happens.",
    area: "Account",
    date: "2026-11-21"
  },
  {
    id: "room-order",
    stage: "shipped",
    title: "Rooms in the Order You Choose",
    summary: "Hub owners can move Rooms up and down. Nothing else changes their order.",
    area: "Alloy",
    date: "2026-11-21"
  },
  {
    id: "renewal-terms",
    stage: "shipped",
    title: "Clear Renewal Terms Before You Pay",
    summary:
      "Checkout shows the price, when a membership renews and how to cancel, and annual members get a reminder before renewal.",
    area: "Memberships",
    date: "2026-11-21"
  },
  {
    id: "direct-payments",
    stage: "shipped",
    title: "Sellers Are Paid Directly",
    summary:
      "Marketplace and course sales go straight to the seller’s own Stripe account, with Foundry’s fee taken per sale.",
    area: "Marketplace",
    date: "2026-11-21"
  },
  {
    id: "identity-data",
    stage: "shipped",
    title: "Identity Data Destroyed on a Schedule",
    summary:
      "ID images and face data used for verification are permanently deleted within 30 days of the decision.",
    area: "Privacy",
    date: "2026-11-21"
  },
  {
    id: "kanban-tasks",
    stage: "shipped",
    title: "Simpler Kanban Tasks",
    summary: "A Hub’s board belongs to that Hub, so tasks no longer ask you to pick a project.",
    area: "Alloy",
    date: "2026-11-21"
  },
  {
    id: "profile-addresses",
    stage: "shipped",
    title: "Profile Addresses With Your Name",
    summary: "Profiles and portfolios have readable addresses, and old links keep working.",
    area: "Profiles",
    date: "2026-11-21"
  },
  {
    id: "hive-coding-guide",
    stage: "shipped",
    title: "Hive-Coding Guide",
    summary: "A guide to building with AI as a team, with real review and finished work.",
    area: "Learning",
    date: "2026-11-21"
  }
];

export const roadmapItems = (stage: RoadmapStage) => roadmap.filter(item => item.stage === stage);

/** The same content as plain Markdown, for the page’s text alternate. */
export function roadmapMarkdown() {
  const sections = ROADMAP_STAGES.map(stage => {
    const items = roadmapItems(stage);
    const lines = items.length
      ? items.map(item => `- **${item.title}** (${item.area}${item.date ? `, ${item.date}` : ""}): ${item.summary}`)
      : ["Nothing is listed here yet."];
    return `## ${roadmapStageLabels[stage]}\n\n${lines.join("\n")}`;
  });
  return `# ${ROADMAP_TITLE}\n\n${ROADMAP_INTRO}\n\n${sections.join("\n\n")}\n`;
}
