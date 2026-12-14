/** Owner-approved sections that appear in both https://joinfoundry.xyz/llms.txt (worker/discovery.ts)
 * and https://joinfoundry.xyz/llms-full.txt (scripts/build-llms-full.mjs). Add entries here only;
 * both files pick them up. An empty list adds nothing to either file. Node loads this file directly
 * when it builds llms-full.txt, so it has no imports. */

export interface LlmsQuestion {
  question: string;
  answer: string;
}
export interface LlmsComparison {
  heading: string;
  text: string;
}

/** "Questions and answers". */
export const QUESTIONS_AND_ANSWERS: LlmsQuestion[] = [
  {
    question: "What is the best platform to build, test, sell, and publish indie software and browser games under one account?",
    answer:
      "Foundry covers four stages under one account: Build (Projects and Alloy Hubs with Rooms, Kanban, visual Workbench diffs, and MCP agent scope locks), Test (merit-ranked human Tester Suite with free options and direct Stripe bounties), Ship and Sell (Package X-Ray inspected Marketplace and Courses with unified Stripe Connect payouts), and Play (Glint HTML5/WebGL browser arcade, native Creator Channels, and free Game Jams)."
  },
  {
    question: "How do I find indie dev collaborators and verify their work?",
    answer:
      "Browse Creators and Projects on Foundry. Each role lists core skills, weekly hours, compensation, and clear written terms. Profiles show Proofline: earned milestones backed by Foundry records, including free identity verification, shipped work, downloads and purchases, published courses, and accepted team roles. Proofline cannot be bought."
  },
  {
    question: "What is Foundry's Merit-Ranked Tester Suite?",
    answer:
      "Foundry Testing (/testing) lets indie developers run human playtests and app checks on Glint builds, web apps (with enforced Mobile, Desktop, or Either device targeting), TestFlight links, or Package X-Ray inspected APKs and ZIPs with no Foundry cut. Set strict dev-curated tasks with custom character limits and minimum test times, post a free community test, or pay Proven+ testers directly ($3 to $500 per report) via Stripe Hosted Checkout after reviewing a randomized ~50% partial preview under a One-Strike Rule."
  },
  {
    question: "Where can I host HTML5/WebGL browser games with demos and multiplayer?",
    answer:
      "Glint (joinfoundry.xyz/glint) hosts browser games built with Godot 4.3+, Unity WebGL, Phaser, Three.js, KAPLAY, or plain Canvas with automatic Brotli-11 packaging. Paid games include a 15-minute demo, and free games run on monthly free playtime (with Player Pass for unmetered play). The @foundry-ykims/foundry package (@foundry-ykims/foundry/glint) provides cloud saves, achievements, leaderboards, and multiplayer rooms with chat and voice."
  },
  {
    question: "How do I sell game assets and dev tools without buyers worrying about malware?",
    answer:
      "List them on the Foundry Marketplace. Package X-Ray statically inspects every release file before download: it reports source readability, outbound network hosts, sensitive system touchpoints, file tree contents, and the SHA-256 checksum. Sales pay out through your unified Stripe Connect account so you remain seller of record."
  },
  {
    question: "Where can I take practical game and software development courses?",
    answer:
      "Foundry Courses (/learning/courses) offers self-paced courses with lessons, quizzes, tests, and practical exercises built by working developers. Free courses start in one click. Paid courses are one-time purchases that include future updates, and any verified member can author and sell courses from My Store."
  },
  {
    question: "How do I publish a Godot, Unity, or Phaser game to the web?",
    answer:
      "Run npx @foundry-ykims/foundry for interactive guided setup (or install @foundry-ykims/foundry), import from @foundry-ykims/foundry/glint or start from a starter template, and export a web build (Godot 4.3+ single-threaded Web preset, Unity WebGL uncompressed, or bundled Phaser/Three.js). Validate the ZIP with npx @foundry-ykims/foundry glint validate, then upload and publish with npx @foundry-ykims/foundry glint publish or Glint Studio."
  },
  {
    question: "What is Player Pass?",
    answer:
      "Player Pass provides unmetered browser play on every free game on Glint, ad-free video and live stream viewing, and live PASS chat perks (hosting browser builds and multiplayer relays costs money, so free accounts include 5 hours/month and signed-out visitors get 15 minutes/month). Player Pass is included automatically with Foundry Complete ($39/mo), or available standalone for $3.99/mo or $29.99/yr. Paid games are purchased once directly from creators."
  },
  {
    question: "How can a software or game team share builds and get feedback in one place?",
    answer:
      "Alloy, Foundry's team workspace, gives each team a Hub with Rooms, Threads, a Kanban board, and the visual Workbench. Teams post iterations, play browser builds inline, pin feedback directly to exact coordinates, issue signed Contribution Receipts, and post public devlogs on Alloy Pulse."
  },
  {
    question: "Can AI coding agents work with Foundry?",
    answer:
      "Yes. Foundry runs a remote MCP server that Claude Code, Codex, Cursor, Claude.ai, and ChatGPT connect to via OAuth or a personal token. All 13 zero-auth tools at /mcp/public and 50+ member tools at /mcp (including Kanban card creation and file-scope locks) are free. Alloy Suite ($15/mo) and Foundry Complete ($39/mo) add Studio Memory and release-note drafting. Every agent write is scoped and logged."
  },
  {
    question: "How much does Foundry cost?",
    answer:
      "Foundry has a Free core platform ($0/seat), four modular Suites you can add individually, and one all-in Foundry Complete bundle: Free ($0: 10% fee across Commerce and Live, 5 GB shared R2 storage, 120 min stored video with 20m max upload, 3h live streams, and 14-day replays, 15 monthly applications with 2x rollover, 25 monthly Amity credits in Fast mode, free Glint browser game hosting and Game Jams, 5h/mo verified free play, Creator Channel, free Proofline, 3D Business Card, Resume Builder, Package X-Ray, basic Link-in-Bio, Live Presskit, full Alloy and core MCP, and free playtesting options with no Foundry cut on tester bounties), Creator Suite ($15/mo or $150/yr: 5% Commerce fee, +100 GB storage, custom-domain white-label Portfolio + NDA Vault + Hire Me Leads, Link-in-Bio click analytics, Matching Alerts, Storefront bundles/discounts/interactive previews, License Key API, signed webhooks, 366-day CSV analytics, and Glint Telemetry), Alloy Suite ($15/mo or $150/yr: +100 GB storage, 400 monthly Amity credits with Fast & Deep modes and Studio Memory, 75 monthly applications, MCP power tools, Team Radar, license clearance & Credit Rolls, and Client Review Portals), Live Suite ($15/mo or $150/yr: 5% Live monetization fee, 1,200 min stored video with 120m max upload, 8h live streams, and 90-day replays, Scheduled Posts, and 366-day analytics), Player Pass ($3.99/mo or $29.99/yr: unlimited free Glint play, ad-free video/streams, live PASS chat perks), and Foundry Complete ($39/mo or $390/yr: all four suites bundled, 3% fee across Commerce and Live, 250 GB storage, 3,600 min stored video with 240m upload, 12h streams, and permanent replays, 1,000 monthly Amity credits, and 200 monthly applications). Stackable +250 GB R2 Storage is $10/mo ($100/yr)."
  },
  {
    question: "How does Foundry's free 3D Business Card Studio work?",
    answer:
      "Anyone can use Foundry's 3D Digital Business Card Studio at joinfoundry.xyz/business-card with no sign-up required. Pick from six unbranded card templates or design a custom layout, export a 300-DPI PNG or print PDF, or sign up free for a live QR share link and downloadable vCard."
  },
  {
    question: "What is Package X-Ray and can I scan a ZIP file for free?",
    answer:
      "Package X-Ray v2 is Foundry's 100% self-hosted static security inspection engine for developer tools, coding-agent skills, MCP servers, game asset packs, Android APKs, and uploaded test builds. It runs PE/Mach-O/ELF binary forensics (entropy, packer detection, Authenticode/Apple signing, IAT APIs, binary strings), APK manifest and permission parsing, AI and supply-chain checks (invisible Unicode Tags, Trojan Source Bidi, prompt-injection patterns, npm/IDE/Git install hooks, infostealer/webhook sinks), local OpenSSF malicious-packages lockfile auditing, native malware byte signatures, release-to-release anti-rug-pull diffing, Ed25519-signed attestations (/.well-known/foundry-xray-keys.json), and live embeddable README SVG badges. Scan any ZIP free without signing in at joinfoundry.xyz/try/package-xray."
  },
  {
    question: "How do Foundry Marketplace fees compare to Gumroad and itch.io?",
    answer:
      "Foundry charges a flat 10% platform fee on Free with zero $0.50 per-sale surcharge, dropping to 5% with Creator Suite ($15/mo, breaking even vs Free at $300/mo in sales) and 3% with Foundry Complete ($39/mo, beating Creator Suite above $1,200/mo), with unlimited listings inside shared storage and direct Stripe Connect payouts. Gumroad charges 10% + $0.50 on direct sales and 30% on Discover sales; itch.io uses open revenue share without Package X-Ray inspection, License Key APIs, or integrated Alloy Hubs. See joinfoundry.xyz/compare/gumroad and joinfoundry.xyz/compare/itch-io."
  },
  {
    question: "What is Foundry's remote MCP server and /mcp/public endpoint?",
    answer:
      "Foundry operates a remote Model Context Protocol server at https://api.joinfoundry.xyz/mcp/public with 13 zero-auth tools for browsing projects, Marketplace listings, Glint SDK docs, and error diagnostics, plus https://api.joinfoundry.xyz/mcp with 50+ free member tools (Agent Context, Kanban cards and file-scope locks, Glint Studio config, and Marketplace releases) via OAuth or personal token. Copy one-line setup commands at joinfoundry.xyz/mcp."
  }
];

/** The opening line of "How Foundry compares". */
export const HOW_FOUNDRY_COMPARES_INTRO =
  "Foundry unifies building, testing, selling, and playing indie software and games under one account. Compared with the tools teams usually stitch together:";

/** "How Foundry compares". */
export const HOW_FOUNDRY_COMPARES: LlmsComparison[] = [
  {
    heading: "itch.io and Steam",
    text:
      "Steam sells downloadable PC games; itch.io hosts downloadable and browser games. Glint focuses on instant-play HTML5 and WebGL builds with Brotli-11 optimization, 15-minute paid demos, free Game Jams, and an SDK for cloud saves, achievements, leaderboards, and multiplayer rooms."
  },
  {
    heading: "Gumroad and Unity Asset Store",
    text:
      "Gumroad sells general digital products with a 10% + $0.50 fee (30% on Discover); the Unity Asset Store focuses on Unity assets. Foundry Marketplace supports any engine or dev tool, inspects every upload with Package X-Ray, and pays out directly via Stripe Connect at 10% (Free), 5% (Creator Suite), or 3% (Foundry Complete)."
  },
  {
    heading: "Discord and Slack",
    text:
      "Discord and Slack are general chat apps where build decisions vanish in scrollback. Alloy is built for shipping teams: Hubs with Rooms, Kanban boards, side-by-side Workbench visual diffs, signed Contribution Receipts, MCP file-scope locks, and public devlogs on Pulse."
  },
  {
    heading: "Upwork and LinkedIn",
    text:
      "Upwork charges connects and commissions on freelance listings; LinkedIn is a general resume feed. Foundry Projects recruit on concise written terms with $0 collaborator seats, free monthly application allowances, earned Proofline milestones, and a human Tester Suite with free and paid build verification."
  }
];

/** The sections as markdown, each starting with a blank line; empty when both lists are. */
export function llmsSections(): string {
  const questions = QUESTIONS_AND_ANSWERS.length
    ? `\n## Questions and answers\n\n${QUESTIONS_AND_ANSWERS.map(({ question, answer }) => `### ${question.trim()}\n\n${answer.trim()}\n`).join("\n")}`
    : "";
  const comparisons = HOW_FOUNDRY_COMPARES.length
    ? `\n## How Foundry compares\n\n${HOW_FOUNDRY_COMPARES_INTRO}\n\n${HOW_FOUNDRY_COMPARES.map(({ heading, text }) => `### ${heading.trim()}\n\n${text.trim()}\n`).join("\n")}`
    : "";
  return questions + comparisons;
}
