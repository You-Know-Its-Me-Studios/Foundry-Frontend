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
  "What is actively shipping across Foundry, Alloy, UX Testing, and Glint, what is already live, and where to suggest what we build next.";
export const ROADMAP_STAGES: RoadmapStage[] = ["building", "shipped", "ideas"];
export const roadmapStageLabels: Record<RoadmapStage, string> = {
  building: "In Progress",
  shipped: "Shipped",
  ideas: "Ideas"
};

/** Within a stage, items appear in this order: the most important first. */
export const roadmap: RoadmapItem[] = [
  {
    id: "wave-3-glint-ads-and-amity",
    stage: "building",
    title: "Wave 3: Ad-Supported Glint Free Play & In-Foundry Amity",
    summary:
      "Lift the monthly free-play cap on Glint with ad-supported play while Player Pass unlocks ad-free games and live streams (included in Foundry Complete), and launch a dedicated in-Foundry Amity AI model built to help rewrite, reformat, and work inside Foundry.",
    area: "Glint & Alloy",
    date: "2027-01-31"
  },
  {
    id: "wave-2-tester-suite",
    stage: "shipped",
    title: "Wave 2: Merit-Ranked UX Testing",
    summary:
      "Post Glint builds, web apps (with enforced Mobile, Desktop, or Either device checks), TestFlight links, or Package X-Ray scanned APKs and ZIPs with strict dev-curated tasks, required/optional toggles, custom character floors, response formats, per-task proof, minimum time-on-test gates, prompt-echo blocking, and duplicate screenshot detection. Paid tests ($3 to $500 per report) pay Trusted testers directly via Stripe Hosted Checkout with no Foundry cut, randomized ~50% partial report previews until paid, a One-Strike permanent paid-testing ban for non-paying creators, and public Probation merit gating.",
    area: "UX Testing",
    date: "2026-12-10"
  },
  {
    id: "pulse-zero-vanity-fork",
    stage: "shipped",
    title: "Alloy Pulse Rethink: Zero Vanity Metrics & Forks",
    summary:
      "Stripped likes, one-click reposts, and public follower scoreboards out of Alloy Pulse and replaced them with Forks for building on ideas with commentary, chronological replies, and unified 3D Business Card Studio access at /business-card.",
    area: "Alloy",
    date: "2026-12-10"
  },
  {
    id: "wave-1-founder-reset",
    stage: "shipped",
    title: "Modular Suites, Free Core & Unified Payouts",
    summary:
      "Built Foundry around a Free core ($0/seat) plus four modular Suites (Creator Suite, Alloy Suite, Live Suite at $15/mo each, and Player Pass at $3.99/mo), Foundry Complete ($39/mo), and stackable +250 GB storage ($10/mo), unified Stripe Connect payouts across Marketplace, Courses, and Glint, made Proofline, Link-in-Bio, Presskits, and Glint Jams free, and wired License Key API, Client Review Portals, and Glint Telemetry.",
    area: "Foundry",
    date: "2026-12-09"
  },
  {
    id: "glint",
    stage: "shipped",
    title: "Glint Browser Arcade & Studio",
    summary:
      "HTML5 and WebGL browser game hosting with Brotli-11 packaging, free and paid releases, multiplayer rooms with chat and voice, cloud saves, achievements, leaderboards, free Game Jams, and the @foundry-ykims/foundry SDK and glint CLI.",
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
    title: "Alloy Pulse: Public Creator Devlogs",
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
      "Package X-Ray statically inspects every Marketplace upload and Glint build for source readability, outbound network hosts, sensitive touchpoints, and SHA-256 checksums before download. Proofline is earned from free identity verification, shipped work, and member traction.",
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
    title: "UX Testing V2: Optional Held Escrow, APK Permission X-Ray & QA Proofline",
    summary:
      "Optional platform-held escrow for high-volume paid test runs, AndroidManifest.xml permission summaries in Package X-Ray, and HMAC-signed QA Proofline receipts for verified testers.",
    area: "UX Testing"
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
