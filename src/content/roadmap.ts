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
  "What is actively shipping across Foundry, Alloy, Testing, and Glint, what is already live, and where to suggest what we build next.";
export const ROADMAP_STAGES: RoadmapStage[] = ["building", "shipped", "ideas"];
export const roadmapStageLabels: Record<RoadmapStage, string> = {
  building: "In Progress",
  shipped: "Shipped",
  ideas: "Ideas"
};

/** Within a stage, items appear in this order: the most important first. */
export const roadmap: RoadmapItem[] = [
  {
    id: "wave-2-tester-suite",
    stage: "building",
    title: "Wave 2: 0%-Fee Merit-Ranked Tester Suite",
    summary:
      "Post Glint builds, web apps, TestFlight links, or Package X-Ray scanned APKs and ZIPs for human playtests and app checks. Fund paid bounties upfront at 0% Foundry fee or open $0 community tests, with Bayesian merit ranking, screen/voice clip capture, and 1-click export to Alloy Kanban.",
    area: "Testing",
    date: "2026-12-20"
  },
  {
    id: "wave-3-glint-ads-and-amity",
    stage: "building",
    title: "Wave 3: Ad-Supported Glint Free Play & In-Foundry Amity",
    summary:
      "Lift the monthly free-play cap on Glint with ad-supported play while transitioning Glint Pass into Ad-Free Glint Pass (still included in Pro and Studio), and launch a dedicated in-Foundry Amity AI model with Studio Memory and operational builder prompts.",
    area: "Glint & Alloy",
    date: "2027-01-31"
  },
  {
    id: "wave-1-founder-reset",
    stage: "shipped",
    title: "Wave 1: Founder Reset, Simple 3-Tier Pricing & Unified Payouts",
    summary:
      "Collapsed 38+ legacy billing SKUs into Free ($0), Pro ($19/mo), and Studio ($39/mo) plus stackable +250 GB storage ($10/mo), unified Stripe Connect payouts across Marketplace, Courses, and Glint, made Didit Proofline, Link-in-Bio, Presskits, and Glint Jams free, wired License Key API, Client Review Portals, and Glint Telemetry, and cut 3.87 MB of browser bundle bloat.",
    area: "Foundry",
    date: "2026-12-09"
  },
  {
    id: "glint",
    stage: "shipped",
    title: "Glint Browser Arcade & Studio",
    summary:
      "HTML5 and WebGL browser game hosting with Brotli-11 packaging, free and paid releases, multiplayer rooms with chat and voice, cloud saves, achievements, leaderboards, free Game Jams, and the @joinfoundry/glint-sdk CLI.",
    area: "Glint",
    date: "2026-11-29"
  },
  {
    id: "data-export",
    stage: "shipped",
    title: "Export Your Data",
    summary:
      "Download a ZIP of your account from Account & Sign-In on any plan: profile, posts, conversations, purchases, sales, courses, and files. Hub owners can export full Hubs from Hub Settings.",
    area: "Foundry",
    date: "2026-12-01"
  },
  {
    id: "passkeys",
    stage: "shipped",
    title: "Passkeys Across Foundry, Alloy, and Glint",
    summary:
      "Sign in with fingerprint, face, or device PIN instead of a password. Add up to 10 named passkeys in Security settings; one passkey works across Foundry, Alloy, and Glint.",
    area: "Foundry",
    date: "2026-11-30"
  },
  {
    id: "help-center",
    stage: "shipped",
    title: "Help Center & Developer Docs",
    summary:
      "Searchable Help Center at /help for Foundry, Alloy, Glint, Foundry MCP, and the Glint SDK with instant keyboard search, heading anchors, error code lookup, and engine-specific code tabs.",
    area: "Foundry",
    date: "2026-11-27"
  },
  {
    id: "alloy-pulse",
    stage: "shipped",
    title: "Alloy Pulse: Public Builder Devlogs",
    summary:
      "Chronological devlog stream in Alloy for sharing build updates, code blocks with one-click copy, images, Fork threads with commentary, and live Foundry cards for projects, products, and courses. Zero likes, zero one-click reposts, and zero public follower scoreboards.",
    area: "Alloy",
    date: "2026-11-25"
  },
  {
    id: "package-xray-proofline",
    stage: "shipped",
    title: "Package X-Ray & Free Earned Proofline",
    summary:
      "Package X-Ray statically inspects every Marketplace upload and Glint build for source readability, outbound network hosts, sensitive touchpoints, and SHA-256 checksums before download. Proofline is earned from free Didit identity verification, shipped work, and member traction.",
    area: "Marketplace",
    date: "2026-11-25"
  },
  {
    id: "course-sections",
    stage: "shipped",
    title: "Self-Paced Courses & Practical Exercises",
    summary:
      "Structured courses with sections, written lessons, quizzes, tests, and two-column practical exercises, all managed alongside products in My Store.",
    area: "Courses",
    date: "2026-11-25"
  },
  {
    id: "alloy-workbench",
    stage: "shipped",
    title: "Alloy Hubs, Kanban & Visual Workbench",
    summary:
      "Compare text, images, audio waveforms, spritesheets, 3D models, and playable builds side by side on the Workbench, issue signed Contribution Receipts, and connect coding agents via Foundry MCP with Kanban file-scope locks.",
    area: "Alloy",
    date: "2026-11-22"
  },
  {
    id: "delete-account",
    stage: "shipped",
    title: "Self-Service Account Deletion",
    summary:
      "Request and cancel account deletion directly from Account & Sign-In, with clear blocker checks for active payouts and orders.",
    area: "Account",
    date: "2026-11-21"
  },
  {
    id: "direct-payments",
    stage: "shipped",
    title: "Direct Stripe Connect Seller Payouts",
    summary:
      "Marketplace, course, and paid Glint game sales pay out directly to your connected Stripe account so you remain seller of record.",
    area: "Marketplace",
    date: "2026-11-21"
  },
  {
    id: "identity-data",
    stage: "shipped",
    title: "Scheduled Biometric Data Destruction",
    summary:
      "ID images and selfie liveness data handled by Didit for identity verification are permanently deleted within 30 days of the decision.",
    area: "Privacy",
    date: "2026-11-21"
  },
  {
    id: "tester-suite-v2-ideas",
    stage: "ideas",
    title: "Tester Suite V2: US ACH Direct Debit, Video-Timestamp Kanban Pins & QA Proofline",
    summary:
      "Lower processing fees on $50+ test pools with ACH Direct Debit (0.8% capped at $5), AndroidManifest.xml permission summaries in Package X-Ray, video-timestamp bug pins directly in Alloy Kanban, and HMAC-signed QA Proofline receipts.",
    area: "Testing"
  },
  {
    id: "global-tester-payouts",
    stage: "ideas",
    title: "Expanded Cross-Border Tester Payout Corridors",
    summary:
      "Expand paid Tester Suite payouts beyond US-to-US with transparent Stripe corridor fee handling so international testers can receive paid bounties directly.",
    area: "Testing"
  }
];

export const roadmapItems = (stage: RoadmapStage) => roadmap.filter(item => item.stage === stage);

/** The same content as plain Markdown, for the page's text alternate. */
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
