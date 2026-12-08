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
  "What has shipped on Foundry, what is in progress, and a form to suggest what we build next.";
export const ROADMAP_STAGES: RoadmapStage[] = ["building", "shipped", "ideas"];
export const roadmapStageLabels: Record<RoadmapStage, string> = {
  building: "In Progress",
  shipped: "Shipped",
  ideas: "Ideas"
};

/** Within a stage, items appear in this order: the most important first. */
export const roadmap: RoadmapItem[] = [
  {
    id: "glint",
    stage: "shipped",
    title: "Glint",
    summary:
      "Browser game hosting and distribution for Foundry creators, with free and paid games, live room chat and voice, cloud saves, achievements, leaderboards, an SDK and CLI, and MCP docs for coding agents.",
    area: "Glint",
    date: "2026-11-29"
  },
  {
    id: "amity-ai",
    stage: "shipped",
    title: "Amity AI",
    summary:
      "The AI assistant in Alloy for answering questions about your conversations and work, finding people and projects on Foundry, and drafting coding-agent handoffs. Included with monthly credits across Free (25/mo, Fast mode), Solo (300/mo), Creator (400/mo), and Studio (1,000/mo, Fast and Deep modes), plus one-time credit packs.",
    area: "Alloy",
    date: "2026-11-29"
  },
  {
    id: "data-export",
    stage: "shipped",
    title: "Export Your Data",
    summary:
      "Download a ZIP of your account from Account & Sign-In, on any plan: your profile, posts, conversations, purchases, what you sell, your learning and your files. A Hub's owner can export the whole Hub from Hub Settings. Each export has your records, the original files, a copy you can read and a manifest, and stays available for 7 days.",
    area: "Foundry",
    date: "2026-12-01"
  },
  {
    id: "passkeys",
    stage: "shipped",
    title: "Passkeys",
    summary:
      "Sign in to Foundry, Alloy and Glint with a passkey: your fingerprint, face or device PIN instead of your password. Add up to 10 on the Security page, name each one, and remove any you no longer use. One passkey works on all three.",
    area: "Foundry",
    date: "2026-11-30"
  },
  {
    id: "help-center",
    stage: "shipped",
    title: "Help Center and Developer Docs",
    summary:
      "joinfoundry.xyz/help is now a searchable Help Center for Foundry, Alloy and Glint, with developer docs for Foundry MCP and the Glint SDK. Search every article, heading and error code with / or Cmd+K, browse by section, and jump around long pages with On This Page. Code examples have copy buttons and tabs for each engine and AI client. How It Works, Security & Trust and AI Agents & MCP now live there, and their old links still work.",
    area: "Foundry",
    date: "2026-11-27"
  },
  {
    id: "alloy-home",
    stage: "shipped",
    title: "Alloy Home: Share What You’re Building",
    summary:
      "Alloy now opens on Home, a public feed where builders post updates, code with highlighting and one-click copy, images, and live cards for Marketplace products, courses and projects. Reply, like, repost, bookmark and follow; switch between For You and Following, filter by Shipped, Build Log, Feedback, Code or Recruiting, or search. Activity keeps your new followers, replies, reposts and likes, and Home Base is now Dashboard.",
    area: "Alloy",
    date: "2026-11-25"
  },
  {
    id: "site-overhaul",
    stage: "shipped",
    title: "Visual Refresh and Mobile Layout for Foundry and Alloy",
    summary:
      "Refreshed light and dark themes, a unified Foundry icon set, and updated Google and GitHub sign-in buttons. Every page now fits phone screens, with larger tap targets, tap-to-zoom images and cards you can tap anywhere to open.",
    area: "Foundry",
    date: "2026-11-25"
  },
  {
    id: "package-xray-proofline",
    stage: "shipped",
    title: "Package X-Ray and Proofline",
    summary:
      "Package X-Ray shows what a Marketplace product’s files contain and how they were inspected before you download. Proofline is Foundry’s earned approval mark for creators with a verified identity, shipped work, traction with other members and a profile in good standing, and your Workspace tracks your progress toward it.",
    area: "Marketplace",
    date: "2026-11-25"
  },
  {
    id: "course-sections",
    stage: "shipped",
    title: "Course Sections and Unit Types",
    summary:
      "Course authors can add sections, move lessons into them and remove them without losing lessons, label each item with a unit type learners can see, write Practical Exercises in a two-column editor with guidance tabs, and keep the Insert bar in view while writing.",
    area: "Learning",
    date: "2026-11-25"
  },
  {
    id: "amity-usage",
    stage: "shipped",
    title: "Simpler Amity AI and Project Applications",
    summary:
      "Amity AI comes with Free (Fast mode) and Solo, Creator, and Studio (Fast and Deep modes), and its credits page is now called Usage. Billing shows your monthly project bids (with 2x rollover) and unlimited paid products within storage.",
    area: "Alloy",
    date: "2026-11-23"
  },
  {
    id: "foundry-layout",
    stage: "shipped",
    title: "Wider Layouts and Cleaner Workspace Navigation in Foundry",
    summary:
      "A slimmer header, a collapsible icon sidebar, wider editors and browse pages, simpler project and product cards, and clearer agreement and ID verification screens.",
    area: "Foundry",
    date: "2026-11-22"
  },
  {
    id: "marketplace-tools-and-trust",
    stage: "shipped",
    title: "Coding Assistant Tools, Ratings and Package Previews",
    summary:
      "A Coding Assistant Tools category for hooks, skills, agents and MCP configs, free to download without an account. Every product shows its star rating, What’s Inside previews a package’s files before you buy, Built With shows the projects using a product, and sellers can offer one license for a whole project team.",
    area: "Marketplace",
    date: "2026-11-22"
  },
  {
    id: "alloy-workbench",
    stage: "shipped",
    title: "Cleaner Alloy Layout and Upgraded Workbench",
    summary:
      "Simpler headers, a collapsible sidebar, and a tighter Kanban board. The Workbench compares text, images, audio, spritesheets, and 3D models, GitHub activity posts into Rooms, and coding agents can read Hub context using personal read-only tokens.",
    area: "Alloy",
    date: "2026-11-22"
  },
  {
    id: "project-track-records",
    stage: "shipped",
    title: "Trials, Track Records and Contribution Receipts",
    summary:
      "Owners can offer a scoped first milestone as a trial. Role and person pages show working-hours overlap and track records, accepted work earns a signed receipt for your profile, and completed milestones get devlog cards and a README progress badge.",
    area: "Projects",
    date: "2026-11-22"
  },
  {
    id: "sprints-jams",
    stage: "shipped",
    title: "Sprints, Game Jams and Challenge Solutions",
    summary:
      "Host or join a sprint or jam with a theme, countdown, Team Finder, one-click team Hubs and playable submissions. Share one solution per Challenge on your profile, and roles can suggest Challenges to prepare with.",
    area: "Community",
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
    summary: "A guide to building with AI as a team, where someone reviews every change and the team finishes what it starts.",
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
