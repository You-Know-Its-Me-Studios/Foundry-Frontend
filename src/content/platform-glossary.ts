export interface GlossaryEntry {
  title: string;
  body: string;
  helpHref?: string;
}

/** Single authoritative plain-English glossary for Foundry terms so new users never get
 * stuck on unfamiliar labels. Keep every explanation to one clear, scannable sentence. */
export const PLATFORM_GLOSSARY = {
  "identity-verification": {
    title: "Identity Verification",
    body: "A one-time real-ID check that displays a Verified checkmark on your profile, store, and game pages so buyers and teammates know you are a real person or studio.",
    helpHref: "/help/foundry/security-and-trust"
  },
  "package-xray": {
    title: "Package X-Ray",
    body: "Automated safety scan run on every uploaded file to show its file list, SHA-256 checksum, outbound URLs, and suspicious scripts before anyone downloads it.",
    helpHref: "/help/foundry/security-and-trust#package-xray"
  },
  proofline: {
    title: "Proofline",
    body: "An earned creator trust mark unlocked for free by verifying your identity, shipping real work, and keeping a complete profile in good standing.",
    helpHref: "/help/foundry/security-and-trust#proofline"
  },
  "clearance-pack": {
    title: "Publisher License & Credits Report",
    body: "An exportable audit sheet listing every Marketplace asset you used, seat coverage, AI disclosures, and team credits for Steam, publishers, or legal checks."
  },
  "velocity-shield": {
    title: "Checkout Fraud Protection",
    body: "Automatically blocks rapid-fire card-testing bots and duplicate pending checkouts before Stripe charges you dispute or processing fees."
  },
  "session-capsules": {
    title: "AI Work Summaries",
    body: "Short handoff notes logged automatically by connected coding agents (like Claude Code, Codex, or Cursor) so teammates can see what an agent changed.",
    helpHref: "/help/developers/mcp"
  },
  "team-radar": {
    title: "Timezone & Skill Overlap",
    body: "Shows the exact hours your team is online together and flags critical skills that only one person on the project currently covers."
  },
  "project-bids": {
    title: "Monthly Project Applications",
    body: "Applications you can send to join open projects each month. Unused applications roll over up to 2x your monthly allowance, and unanswered roles refund your bid after 21 days."
  },
  "locked-rate": {
    title: "Locked Subscription Rate",
    body: "Your active plan price stays locked against silent increases, and we email you a check-in if you have not signed in for 60 days so you are never billed while inactive."
  },
  "contractor-access": {
    title: "Expiring Contractor Access",
    body: "Grant freelancers or playtesters free time-limited access to one project, Hub, or store area that automatically expires on the date you pick."
  },
  "revenue-splits": {
    title: "Co-Creator Revenue Splits",
    body: "Define percentage shares with collaborators on a product and export a live net-proceeds ledger (after fees and refunds) for bookkeeping and payouts."
  },
  "mcp-agents": {
    title: "MCP Coding Agents",
    body: "Connect tools like Claude Code, Codex, or Cursor to read or update your projects, with optional daily write caps and a 1-click emergency freeze switch.",
    helpHref: "/help/developers/mcp"
  },
  "outbound-webhooks": {
    title: "Signed Outbound Webhooks",
    body: "Automatic HTTPS notifications sent to your own server whenever a sale completes, a license activates, or a milestone ships, with automatic retries and 1-click replay."
  },
  foundry: {
    title: "Foundry",
    body: "Your home for building indie projects, recruiting collaborators, publishing portfolios, and selling digital tools, assets, and courses."
  },
  alloy: {
    title: "Alloy",
    body: "Foundry's real-time team Hubs, chat, Kanban task boards, file review Workbench, and community Pulse feed."
  },
  glint: {
    title: "Glint",
    body: "Foundry's browser-playable indie game portal and Glint Studio for publishing HTML5/WebGL games, private playtests, and game jams."
  },
  amity: {
    title: "Amity AI",
    body: "Your built-in studio assistant that remembers your tech stack, brand voice, and saved prompts across Foundry and Alloy."
  }
} as const satisfies Record<string, GlossaryEntry>;

export type GlossaryTermId = keyof typeof PLATFORM_GLOSSARY;

export interface WorkspaceTipCopy {
  title: string;
  body: string;
  helpHref?: string;
}

/** Quiet, dismissible 1-line first-visit tips for Foundry's 4 main workspace homes. */
export const WORKSPACE_TIPS = {
  portfolio: {
    title: "Your Public Presence Hub",
    body: "Everything people see when they look you up lives here: your Foundry portfolio, Link-in-Bio page, digital business card, client proposals, and optional ID verification.",
    helpHref: "/help/foundry/profiles-and-proofline"
  },
  store: {
    title: "Your Store & Creator Catalog",
    body: "Sell digital tools, asset packs, standalone games, courses, and resources here with unlimited paid listings. Browser-playable games live in Glint Studio.",
    helpHref: "/help/foundry/selling-and-storefronts"
  },
  projects: {
    title: "Your Projects & Team Workspace",
    body: "Start a project to recruit collaborators, post devlog updates, manage open roles, invite expiring contractors, and open a connected Alloy Hub for chat and Kanban tasks.",
    helpHref: "/help/foundry/projects-and-collaboration"
  },
  developers: {
    title: "Developers, APIs & AI Agents",
    body: "Connect coding agents (Claude Code, Codex, Cursor) via MCP, set daily write caps or freeze all agents instantly, manage signed webhooks, and review your free security audit log.",
    helpHref: "/help/developers/mcp"
  }
} as const satisfies Record<string, WorkspaceTipCopy>;

export type WorkspaceTipId = keyof typeof WORKSPACE_TIPS;
