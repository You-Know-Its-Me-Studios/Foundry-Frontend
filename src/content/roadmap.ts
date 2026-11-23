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
