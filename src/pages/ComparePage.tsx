import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { ArrowRight, Check, ShieldCheck } from "@/components/icons";
import { usePerson } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { PageNotFound } from "../components/PageNotFound";
import { PageHead } from "../components/ui";
import { glintUrl } from "../domain/origins";
import "../styles/toolkit-primitives.css";

export type CompareSlug =
  | "itch-io"
  | "gumroad"
  | "linktree-for-developers"
  | "dopresskit-press-kitty"
  | "discord-for-game-teams"
  | "playtesting-platforms"
  | "playtestcloud-usertesting";

type ComparisonRow = {
  capability: string;
  foundry: string;
  alternative: string;
};

type ComparisonFaq = {
  question: string;
  answer: string;
};

type ComparisonSpec = {
  slug: CompareSlug;
  navLabel: string;
  title: string;
  eyebrow: string;
  answerIntro: string;
  competitorName: string;
  rows: ComparisonRow[];
  chooseFoundry: string[];
  chooseAlternative: string[];
  faqs: ComparisonFaq[];
  primaryCta: { label: string; to: string; external?: boolean };
  secondaryCta: { label: string; to: string };
};

const COMPARISONS: Record<CompareSlug, ComparisonSpec> = {
  "itch-io": {
    slug: "itch-io",
    navLabel: "Foundry & Glint vs itch.io",
    title: "Foundry & Glint vs itch.io for Indie Browser Games & Tools",
    eyebrow: "Platform Comparison · Games & Dev Tools",
    answerIntro:
      "itch.io is the largest established indie game catalog with flexible open revenue sharing (0% to 30%, 10% default). Foundry pairs Glint, a browser game arcade with managed multiplayer rooms, cloud saves, Brotli auto-repackaging, and zero-network sandboxing, with Package X-Ray inspected dev tools and Alloy team workspaces under one free account.",
    competitorName: "itch.io",
    rows: [
      {
        capability: "Platform fee on paid sales",
        foundry: "10% flat on Free, 5% with Creator Suite ($15/mo or $150/yr), 3% with Foundry Complete ($39/mo or $390/yr). No per-sale surcharge.",
        alternative: "Open revenue share chosen by creator (0% to 30%, default 10%)."
      },
      {
        capability: "Payments & tax handling",
        foundry: "Unified Stripe Connect v2 (creator is seller of record; Stripe card fees separate).",
        alternative: "Direct Stripe/PayPal payout or itch.io collected payouts with VAT handling."
      },
      {
        capability: "Browser game SDK & multiplayer",
        foundry: "Built-in @foundry-ykims/foundry (@foundry-ykims/foundry/glint): managed multiplayer room relay, built-in chat/voice sidebar, cloud saves, leaderboards, achievements, and automated Brotli-11 repackaging.",
        alternative: "Static HTML5 ZIP iframe hosting; creators bring their own servers for multiplayer, cloud saves, and leaderboards."
      },
      {
        capability: "Security & file transparency",
        foundry: "Automated Package X-Ray static inspection on every release (file readability, outbound hosts, system touchpoints, SHA-256) plus creator AI authorship disclosures.",
        alternative: "Standard file hosting without automated outbound-host or source-readability reports."
      },
      {
        capability: "Team workspace, testing & game jams",
        foundry: "Free Alloy Hubs (Rooms, Kanban, visual Workbench diffs), Testing Suite, and free Glint Game Jams.",
        alternative: "Massive established community game jam calendar and huge existing player catalog."
      },
      {
        capability: "Coding agent & CLI workflow",
        foundry: "Remote MCP server (/mcp/public + 50+ free member tools) plus `npx @foundry-ykims/foundry` guided setup and `glint validate` / `glint publish` CLI.",
        alternative: "Butler CLI for fast binary delta uploads."
      }
    ],
    chooseFoundry: [
      "You want browser games with zero-setup multiplayer rooms, cloud saves, achievements, and Brotli compression built in.",
      "You also sell dev tools, shaders, or coding assistant packages and want Package X-Ray trust reports upfront.",
      "You want team collaboration (Alloy Hubs, Kanban, Workbench build reviews) connected to the same account."
    ],
    chooseAlternative: [
      "You want immediate exposure inside the largest existing indie game discovery catalog and jam community.",
      "You rely on setting a 0% platform revenue share on low-margin game sales.",
      "You primarily distribute large desktop installers with delta patching via Butler."
    ],
    faqs: [
      {
        question: "Can I publish the same game on both itch.io and Glint?",
        answer:
          "Yes. Foundry and Glint do not require exclusivity. Many teams keep their itch.io page while publishing a browser-playable multiplayer or instant-demo build on Glint."
      },
      {
        question: "How does Glint free play time work for players?",
        answer:
          "Hosting browser builds and multiplayer relays costs money. Signed-out guests get 15 minutes per month on free Glint games, free verified Foundry accounts get 5 hours per month with persistent cloud saves and achievements, and Player Pass ($3.99/mo or $29.99/yr standalone, or included with Foundry Complete) unlocks unmetered free-game play, ad-free viewing, and live chat perks. Paid games are one-time purchases kept permanently."
      },
      {
        question: "Does Foundry take a flat per-transaction fee like $0.50 on top of the percentage?",
        answer:
          "No. Foundry charges a flat percentage (10% Free, 5% Creator Suite, 3% Foundry Complete) with no $0.50 platform surcharge. Standard Stripe processing fees apply separately through Stripe Connect."
      }
    ],
    primaryCta: { label: "Explore Glint Arcade", to: glintUrl("/") },
    secondaryCta: { label: "Open Package X-Ray", to: "/try/package-xray" }
  },
  gumroad: {
    slug: "gumroad",
    navLabel: "Foundry vs Gumroad",
    title: "Foundry Marketplace vs Gumroad for Indie Dev Tools & Assets",
    eyebrow: "Platform Comparison · Fees & Trust",
    answerIntro:
      "Gumroad charges 10% plus $0.50 per direct sale (or 30% through Gumroad Discover) and acts as Merchant of Record for global sales tax. Foundry Marketplace charges 10% flat with zero $0.50 surcharge on Free, drops to 5% with Creator Suite ($15/mo) or 3% with Foundry Complete ($39/mo) via unified Stripe Connect payouts, and runs Package X-Ray static inspection on every release.",
    competitorName: "Gumroad",
    rows: [
      {
        capability: "Platform fee on direct sales",
        foundry: "Free: 10% flat (no $0.50 fee). Creator Suite ($15/mo or $150/yr): 5%. Foundry Complete ($39/mo or $390/yr): 3%.",
        alternative: "10% + $0.50 per direct sale; 30% on sales originating from Gumroad Discover."
      },
      {
        capability: "Fee on a $5 digital tool or asset pack",
        foundry: "$0.50 Foundry fee on Free (10%), $0.25 with Creator Suite (5%), $0.15 with Foundry Complete (3%), plus Stripe processing.",
        alternative: "$1.00 Gumroad fee (10% + $0.50) plus payment processing."
      },
      {
        capability: "Tax & Merchant of Record model",
        foundry: "Creator is seller of record using unified Stripe Connect payouts straight to your Stripe account.",
        alternative: "Gumroad acts as Merchant of Record and collects/remits global VAT and sales tax on your behalf."
      },
      {
        capability: "Buyer security verification",
        foundry: "Automatic Package X-Ray report on every listing (source readability, outbound hosts, system touchpoints, SHA-256) plus AI authorship disclosure.",
        alternative: "Generic digital file download with no static code inspection or outbound-host transparency."
      },
      {
        capability: "Developer commerce features",
        foundry: "Project Team Licenses, interactive 3D/audio/texture previews, auto-issued License Key API, bundles with Complete-the-Collection credit, and signed HMAC webhooks (Creator Suite / Foundry Complete).",
        alternative: "Built-in license key generation, memberships, email broadcasts, and broad consumer audience."
      },
      {
        capability: "AI coding agent discovery",
        foundry: "Native remote MCP server (/mcp/public) lets Claude Code, Codex, and Cursor search listings and inspect Package X-Ray data directly.",
        alternative: "No native MCP server for coding agents."
      }
    ],
    chooseFoundry: [
      "You sell low-to-mid priced dev tools ($3 to $25) where Gumroad's $0.50 surcharge and 30% Discover cut eat your margin.",
      "You cross $300/mo in sales ($250/mo on annual billing), where Creator Suite ($15/mo at 5% fee) pays for itself purely on fee savings.",
      "Your buyers are technical creators who want Package X-Ray inspection, SHA-256 verification, and clear AI disclosures before installing."
    ],
    chooseAlternative: [
      "You want a Merchant of Record to handle worldwide VAT and sales tax remittance automatically.",
      "You sell general consumer ebooks, courses, or templates outside software and game development."
    ],
    faqs: [
      {
        question: "At what monthly sales volume does upgrading Foundry plans save money?",
        answer:
          "Compared to Foundry Free (10%), Creator Suite ($15/mo at 5%) breaks even at $300/mo in sales on platform fees alone ($250/mo on annual billing), and Foundry Complete ($39/mo at 3%) beats Creator Suite above $1,200/mo ($1,000/mo annual)."
      },
      {
        question: "Does Foundry charge a higher discovery cut like Gumroad Discover's 30%?",
        answer:
          "No. Whether a buyer arrives from your link, Foundry search, or our public MCP server, your platform fee stays the exact same flat tier rate (10% Free, 5% Creator Suite, or 3% Foundry Complete)."
      },
      {
        question: "Is Foundry Merchant of Record?",
        answer:
          "No. Foundry uses Stripe Connect so you remain the seller of record and receive direct Stripe payouts. Check your local tax obligations or enable Stripe Tax in your Stripe account as needed."
      }
    ],
    primaryCta: { label: "Open Package X-Ray", to: "/try/package-xray" },
    secondaryCta: { label: "Compare Foundry Pricing Plans", to: "/pricing" }
  },
  "linktree-for-developers": {
    slug: "linktree-for-developers",
    navLabel: "Foundry vs Linktree for Devs",
    title: "Foundry Business Card & Link Hub vs Linktree for Developers",
    eyebrow: "Platform Comparison · Developer Presence",
    answerIntro:
      "Linktree is a fast general link-in-bio page with a free tier for basic links. Foundry includes a free unified creator hub (/people/:handle) with basic Link-in-Bio links, a free 3D Business Card Studio with live QR, vCard, and 300-DPI print PDF export, and a free local PDF/Word resume builder. Creator Suite ($15/mo) and Foundry Complete ($39/mo) add click analytics, a custom-domain white-label portfolio, NDA vaults, and Hire Me lead capture.",
    competitorName: "Linktree",
    rows: [
      {
        capability: "Free tier presence tools",
        foundry: "Free forever: unified /people/:handle hub with basic Link-in-Bio links, 3D Business Card Studio (live QR, vCard, 300-DPI PNG and Print PDF), and Local PDF/Word Resume Builder.",
        alternative: "Free tier: basic link-in-bio page with Linktree branding and standard link list."
      },
      {
        capability: "Link-in-Bio analytics & custom branding",
        foundry: "Basic links are free on your Foundry profile; Creator Suite ($15/mo) adds privacy-safe click analytics and custom-domain white-label portfolio hosting.",
        alternative: "Included on Free (basic) and paid plans ($5 to $24/mo) for deeper theming and analytics."
      },
      {
        capability: "Dedicated portfolio & NDA work",
        foundry: "Creator Suite ($15/mo): custom-domain white-label portfolio with SSL, Hire Me lead form, and passcode-gated NDA vaults.",
        alternative: "Not included; requires a separate portfolio host."
      },
      {
        capability: "Verified proof of work",
        foundry: "Free Foundry profile with earned Proofline signals, shipped products, Glint games, and cryptographically signed Contribution Receipts.",
        alternative: "Manual self-reported links only."
      },
      {
        capability: "Print-ready conference & GDC handoff",
        foundry: "Built-in horizontal and vertical 300-DPI print PDF with bleed/safe guides and scannable back-side QR code (free).",
        alternative: "QR code for web link only; no business card design studio or print bleed export."
      }
    ],
    chooseFoundry: [
      "You want a free 3D digital and print-ready business card with live QR and vCard before a meetup, hackathon, or conference.",
      "You want your links, portfolio, NDA client vault, storefront, and Glint games tied to shipped software and verified credits."
    ],
    chooseAlternative: [
      "You only need a simple free link list for social bios with zero interest in business cards, portfolios, or developer workspaces.",
      "You want broad consumer social commerce integrations like TikTok Shop or influencer merch embeds."
    ],
    faqs: [
      {
        question: "Is Foundry's Link-in-Bio free or paid?",
        answer:
          "Basic Link-in-Bio links on your unified Foundry profile, the 3D Business Card Studio (live share link, QR, vCard, and print PDF), free Proofline, and the Local PDF/Word Resume Builder are free. Click analytics, custom-domain white-label Portfolio hosting, NDA Vaults, and Hire Me lead forms are included in Creator Suite ($15/mo) and Foundry Complete ($39/mo)."
      },
      {
        question: "Can I try the 3D Business Card Studio without creating an account?",
        answer:
          "Yes. Visit /business-card to customize your details, pick a template, spin the 3D preview, and carry your saved design into a free account when you want your live QR link."
      },
      {
        question: "Do free exports have Foundry watermarks?",
        answer:
          "No. Your 300-DPI business card PNG/PDF and your local PDF/Word resumes export cleanly without watermarks."
      }
    ],
    primaryCta: { label: "3D Business Card Studio", to: "/business-card" },
    secondaryCta: { label: "Resume Builder", to: "/try/resume" }
  },
  "dopresskit-press-kitty": {
    slug: "dopresskit-press-kitty",
    navLabel: "Foundry vs dopresskit()",
    title: "Foundry Live Presskit vs dopresskit() & Press Kitty",
    eyebrow: "Platform Comparison · Indie Press Kits",
    answerIntro:
      "dopresskit() (PHP) and static generators like Press Kitty are free, self-hosted press kit tools you deploy manually via XML/Markdown files. Foundry compiles a free Live Project Presskit automatically from your project milestones, media gallery, verified team credits, and Built With stack, plus a free GitHub repository importer.",
    competitorName: "dopresskit() / Press Kitty",
    rows: [
      {
        capability: "Pricing",
        foundry: "Free on every Foundry plan: public Project Showcase, GitHub Repo Importer, and Live Project Presskit.",
        alternative: "Free and open source (you pay for or manage your own web hosting/domain)."
      },
      {
        capability: "Setup & maintenance",
        foundry: "Auto-compiled from your existing Foundry project page, cover art, media clips, milestones, and verified team roster. Updates live without editing XML.",
        alternative: "Manual XML or static file authoring plus FTP/Git deployment whenever screenshots, release dates, or team credits change."
      },
      {
        capability: "Markdown fact sheet & social unfurls",
        foundry: "Public presskit URL with OpenGraph cover cards plus one-click Markdown fact sheet export.",
        alternative: "Standard HTML press page; social cards and downloadable packs depend on template setup."
      },
      {
        capability: "Connected game distribution & playtests",
        foundry: "Same project links directly to Glint browser playable demos, the human Tester Suite, and Alloy team Kanban.",
        alternative: "Standalone press page only; external links required for builds and playtesting."
      },
      {
        capability: "Self-hosting & full HTML control",
        foundry: "Hosted on joinfoundry.xyz with structured layout (no arbitrary PHP/HTML injection).",
        alternative: "Complete control over custom CSS, HTML, and hosting on your own server."
      }
    ],
    chooseFoundry: [
      "You want your fact sheet, media, and verified credits synced automatically with your project page for free.",
      "You want your presskit connected to Glint browser builds, human playtesting, and Alloy Hubs under one account."
    ],
    chooseAlternative: [
      "You want a self-hosted static press kit on your own web server and do not mind editing XML/Markdown by hand.",
      "You need custom HTML templates outside a standard press kit layout."
    ],
    faqs: [
      {
        question: "Is Foundry's Live Presskit free?",
        answer:
          "Yes. Your public Foundry Project Showcase, GitHub Repo Importer, live GitHub README SVG badges, and Live Project Presskit (/projects/:id/presskit) are free on every plan."
      },
      {
        question: "Can I preview how my GitHub repository looks as a Foundry project first?",
        answer:
          "Yes. Paste a public GitHub URL at /try/github-import to preview your Foundry Project Card and live README SVG badge."
      },
      {
        question: "Does Foundry Presskit include verified team credits?",
        answer:
          "Yes. Accepted collaborators and confirmed roles on your Foundry project populate automatically so press and publishers see accurate studio credits."
      }
    ],
    primaryCta: { label: "GitHub Repo Importer", to: "/try/github-import" },
    secondaryCta: { label: "Compare Foundry Plans", to: "/pricing" }
  },
  "discord-for-game-teams": {
    slug: "discord-for-game-teams",
    navLabel: "Alloy vs Discord for Teams",
    title: "Alloy Hubs vs Discord for Indie Game & Software Teams",
    eyebrow: "Platform Comparison · Team Collaboration",
    answerIntro:
      "Discord excels at casual community servers and live voice hangouts, but build feedback, task ownership, and decisions quickly get buried in chat scrollback. Alloy (included free with Foundry) gives indie teams structured Hubs with Rooms, a Kanban board, side-by-side Workbench visual build review, file-scope locks for AI coding agents, and verifiable Contribution Receipts.",
    competitorName: "Discord",
    rows: [
      {
        capability: "Core workspace pricing",
        foundry: "Free forever at $0 per collaborator seat for Rooms, DMs, Kanban Boards, Workbench visual diffs, Pinned Decisions, 10 MB attachments, and 50+ MCP agent tools. Live Suite ($15/mo) adds Scheduled Pulse Posts.",
        alternative: "Free for chat and voice; Nitro ($9.99/mo per user) or Server Boosts for larger uploads and custom perks."
      },
      {
        capability: "Visual build & asset review",
        foundry: "Built-in Workbench for side-by-side image/build iteration comparison, sprite steppers, 3D model turntables, and playable browser build review.",
        alternative: "Inline file attachments and threads with no visual diffing, sprite inspection, or iteration acceptance."
      },
      {
        capability: "Task tracking & AI agent coordination",
        foundry: "Native Kanban boards + MCP file-scope locks (foundry_check_scope_locks / foundry_claim_task_scope) and Session Capsules so humans and Claude Code/Codex do not overwrite each other.",
        alternative: "Requires external Jira/Linear/Trello bots; no built-in MCP file-scope locking."
      },
      {
        capability: "Contributor credit & proof of work",
        foundry: "Accepted Workbench iterations issue tamper-evident Contribution Receipts you can verify publicly or attach to resumes.",
        alternative: "Chat messages disappear into history; no verifiable proof of accepted deliverables."
      },
      {
        capability: "Community scale & always-on voice",
        foundry: "Built for focused project teams, study groups, and public Pulse devlogs (Glint provides built-in game room voice).",
        alternative: "Unmatched for massive fan communities, drop-in voice channels, screen sharing, and existing gamer accounts."
      },
      {
        capability: "External client & publisher reviews",
        foundry: "Alloy Suite ($15/mo) and Foundry Complete ($39/mo) add passcode-optional Client Review Portals so clients approve builds without an account.",
        alternative: "Clients must create a Discord account and join a private channel."
      }
    ],
    chooseFoundry: [
      "Your team is losing decisions, art feedback, and milestone state inside noisy Discord chat channels.",
      "You collaborate with AI coding agents (Claude Code, Codex, Cursor) and need shared Kanban context, file-scope locks, and Session Capsules.",
      "Contributors want verifiable Contribution Receipts for accepted work instead of uncredited chat threads."
    ],
    chooseAlternative: [
      "You are running a large player community server with hundreds of fans hanging out in voice channels.",
      "Your team relies heavily on low-latency screen sharing and drop-in voice rooms all day."
    ],
    faqs: [
      {
        question: "Is Alloy free for indie teams?",
        answer:
          "Yes. Alloy Pulse, DMs, Hubs, Rooms, Kanban Boards, Workbench iteration reviews, 10 MB attachments, and 50+ MCP workspace tools are included on Foundry Free at $0 per collaborator seat. Live Suite ($15/mo) adds Scheduled Pulse Posts, and Alloy Suite ($15/mo) or Foundry Complete ($39/mo) adds Client Review Portals."
      },
      {
        question: "Can we keep Discord for players and use Alloy for development?",
        answer:
          "Yes, that is the most common workflow. Teams use Discord for fan chat and run their actual milestones, Kanban cards, Workbench art/build reviews, and MCP agent coordination inside an Alloy Hub."
      },
      {
        question: "How do coding agents connect to an Alloy Hub?",
        answer:
          "Connect Claude Code, Codex, or Cursor to https://api.joinfoundry.xyz/mcp via OAuth (free account). Agents can read Hub context and Kanban task briefs, check or claim file-scope locks before editing, and post structured Session Capsules when handing off."
      }
    ],
    primaryCta: { label: "Connect Foundry MCP", to: "/mcp" },
    secondaryCta: { label: "Import a GitHub Repo", to: "/try/github-import" }
  },
  "playtesting-platforms": {
    slug: "playtesting-platforms",
    navLabel: "Foundry Testing vs testfi.app & getplaytests.dev",
    title: "Foundry Testing vs testfi.app and getplaytests.dev for Indie Games & Apps",
    eyebrow: "Platform Comparison · Playtesting & QA",
    answerIntro:
      "Paid playtest brokers and automated QA wrappers like testfi.app and getplaytests.dev charge fixed packages or markups for external feedback. Foundry Testing takes no Foundry cut, runs direct payouts ($3 to $500 per report, or free community tests), lets creators build strict curated tasks with character floors and time gates, masks paid reports behind a randomized 50% preview until paid, and connects directly to Glint draft builds and Package X-Ray binary scans.",
    competitorName: "testfi.app / getplaytests.dev",
    rows: [
      {
        capability: "Platform fee & pricing model",
        foundry: "No Foundry cut. Post free community tests anytime, or pay Proven+ testers directly ($3 to $500 per report) via Stripe Hosted Checkout when you unlock each report. Zero upfront holding and zero card info stored on Foundry.",
        alternative: "Fixed per-session packages, recurring subscriptions, or platform markups on top of tester compensation."
      },
      {
        capability: "Tester quality & device enforcement",
        foundry: "5-tier Bayesian merit ladder (Unreliable, Unproven, Proven, Trusted, Top-Tier) where paid tests require Proven+ rank, enforced Mobile/Desktop/Either targeting on Web URLs, dev-set required tasks with custom character limits, minimum test duration, prompt-echo and duplicate screenshot blocking.",
        alternative: "Generic Web links that let testers phone in desktop web apps on mobile devices, with limited transparent per-tester merit history or creator-side accountability."
      },
      {
        capability: "Browser game & unpublished draft testing",
        foundry: "Direct claim-scoped Glint draft launches inside an isolated iframe with tamper-proof server playtime tracking (3 to 15 min) and automatic client crash attachment.",
        alternative: "External links, Steam keys, or standalone build uploads with manual playtime self-reporting and no integrated crash capture."
      },
      {
        capability: "Mobile APK & Desktop ZIP safety",
        foundry: "Uploaded APK and ZIP builds stay quarantined until automated Package X-Ray static inspection passes, displaying outbound hosts, binary counts, system touchpoints, and SHA-256 before download.",
        alternative: "Manual file sharing or TestFlight links without automated static inspection cards for testers."
      },
      {
        capability: "Built-in capture & structured reporting",
        foundry: "In-browser screen+mic (60s) and voice (180s) recorder, per-task screenshot or clip requirements, verified viewport/device/duration headers, and structured severity/repro bug logs.",
        alternative: "External Loom/OBS uploads and manual copy-paste into external trackers."
      },
      {
        capability: "Payment fairness & mutual accountability",
        foundry: "Randomized 50% partial preview before payment so testers cannot game which answers appear and creators verify effort first. Paying via Stripe unlocks 100% immediately; refusing or ghosting past 72 hours triggers a permanent One-Strike ban from paid tests.",
        alternative: "Platform-specific moderation or upfront agency fees with variable revision and dispute terms."
      }
    ],
    chooseFoundry: [
      "You want 100% of your testing budget to go straight to Proven+ human testers with no Foundry cut, or you want free community testing without QA subscriptions.",
      "You want strict, curated tasks with character limits, time-on-test gates, device enforcement, and anti-slop validation that stops three-word filler.",
      "You want self-regulating accountability where bad testers are publicly marked Unreliable and non-paying devs permanently lose paid test access."
    ],
    chooseAlternative: [
      "You want a managed enterprise QA vendor or agency to recruit niche demographics, run scheduled live interviews, or handle Steam/console NDA logistics for you.",
      "You want instant automated smoke scripts or synthetic AI personas running nightly CI checks instead of human playtesters."
    ],
    faqs: [
      {
        question: "Does Foundry take a cut on tester payouts?",
        answer:
          "No. Foundry takes nothing on test payouts. On paid tests, you pay each approved tester directly into their connected Stripe account via Stripe Hosted Checkout. Foundry never holds testing funds or card details."
      },
      {
        question: "Can I run free $0 tests without setting up Stripe?",
        answer:
          "Yes. Free ($0) community test requests and free test claims require zero Stripe setup. Testers earn Proven rank on free tests before unlocking paid work."
      },
      {
        question: "How does Foundry stop low-effort filler and non-paying creators?",
        answer:
          "Every task enforces the creator's character floor, response format, minimum test duration, per-task proof, prompt-echo blocking, and cross-test duplicate screenshot detection. Low ratings publicly mark bad testers as Unreliable and lock them out of paid tests, while paid reports stay 50% masked behind a randomized preview until paid under a strict One-Strike Rule."
      }
    ],
    primaryCta: { label: "Browse Open Tests", to: "/testing" },
    secondaryCta: { label: "Post a Test Request", to: "/testing/new" }
  },
  "playtestcloud-usertesting": {
    slug: "playtestcloud-usertesting",
    navLabel: "Foundry Testing vs PlaytestCloud & UserTesting",
    title: "Foundry Testing vs PlaytestCloud & UserTesting for Indie Creators",
    eyebrow: "Platform Comparison · Human Playtesting & UX",
    answerIntro:
      "PlaytestCloud and UserTesting center on managed participant panels sold through annual contracts or token plans (from custom-quoted Indie Passes and €1,025+/mo annual PlaytestCloud tiers to $12,000+/yr UserTesting contracts). Foundry Testing is a human testing suite inside Foundry's creator platform: post free community tests anytime, or pay Proven+ testers directly ($3 to $500 per report) via Stripe with no Foundry cut when you unlock each report, with chaptered 30-minute screen+mic recordings, annotated screenshots, screeners, and Package X-Ray checks.",
    competitorName: "PlaytestCloud / UserTesting",
    rows: [
      {
        capability: "Pricing & contract commitment",
        foundry:
          "No Foundry cut and zero upfront holding. Run free community tests anytime, or pay Proven+ testers directly ($3-$500/report) via Stripe Hosted Checkout when you unlock each report. No annual contract.",
        alternative:
          "PlaytestCloud: 2-token free trial, custom-quoted Indie Pass, or ~€1,025-€2,825/mo billed annually (~120-240 tokens/yr). UserTesting: annual contracts typically starting at $12k-$35k+/yr plus Session Units."
      },
      {
        capability: "Video, audio & proof capture",
        foundry:
          "Built-in browser full-session screen+mic recorder (up to 30 min / 150 MB, auto-chaptered per task, 30-day retention), silent-mic check, floating pop-out checklist, annotated screenshots (arrows, boxes, blur), plus 60s clips and 180s voice notes.",
        alternative:
          "PlaytestCloud: mobile/PC gameplay + think-aloud video with AI highlights and surveys. UserTesting: screen, voice, and webcam recordings with transcripts and highlight reels."
      },
      {
        capability: "Targeting, screeners & private access",
        foundry:
          "Up to 5 custom screener questions before claiming a slot, enforced Desktop/Mobile/Either device checks on Web URLs, per-slot private build credentials or Steam/TestFlight keys, saved tester bench for direct re-invites, and block lists.",
        alternative:
          "Deep global panel filters (age, country, gaming habits, kids 3-15 on PlaytestCloud; enterprise B2B/consumer demographics on UserTesting) plus Bring Your Own Player / Invite Network options."
      },
      {
        capability: "Game & app build safety",
        foundry:
          "Claim-scoped unpublished Glint HTML5/WebGL drafts with server-verified playtime and automatic crash capture, plus quarantined Android APK and Desktop ZIP uploads gated by automated Package X-Ray static inspection.",
        alternative:
          "PlaytestCloud: SDK-free mobile IPA/APK wrapping, Steam/PC playtests, and web prototypes. UserTesting: web URLs, prototypes (Figma/etc.), and mobile app links without static binary X-Ray reports."
      },
      {
        capability: "Anti-slop quality & payment fairness",
        foundry:
          "5-tier Bayesian merit ladder (Unreliable to Top-Tier; paid tests require Proven+), custom per-task character floors and duration gates, prompt-echo and duplicate screenshot blocking, randomized ~50% preview before payment, and a One-Strike ban on non-paying creators.",
        alternative:
          "Panel QA ratings and participant replacement policies managed by the vendor; payment is deducted from prepaid token or annual Session Unit balances."
      },
      {
        capability: "Creator platform & team workflow",
        foundry:
          "Connected to Foundry's creator platform (Free $0, modular Suites $15/mo each, Foundry Complete $39/mo): 1-click bug export to $0/seat Alloy Hub Kanban boards, Glint publishing, Marketplace storefronts, and 50+ MCP agent tools.",
        alternative:
          "Standalone research/playtest platforms with integrations into Jira, Slack, Trello, or Figma depending on plan tier."
      }
    ],
    chooseFoundry: [
      "You are an indie game or software creator who wants free community testing or direct $3-$500 per-report payouts with no Foundry cut and no annual contracts.",
      "You want full-session chaptered screen+mic recordings, annotated screenshots, screeners, per-slot keys, and anti-slop enforcement built in.",
      "You want to test unpublished Glint HTML5 drafts or Package X-Ray scanned APKs/ZIPs and push bugs straight into a $0/seat Alloy Hub Kanban board."
    ],
    chooseAlternative: [
      "You need an agency-scale global panel recruited by strict demographic quotas (age brackets, countries, kids 3-15, or narrow enterprise job titles) on demand.",
      "You need live moderated interviews, multi-day longitudinal playtests, or a dedicated research success manager.",
      "Your studio already budgets $12,000+ per year for managed research operations and wants vendor-recruited panels over merit-ranked community testers."
    ],
    faqs: [
      {
        question: "Does Foundry Testing require an annual contract or minimum spend?",
        answer:
          "No. Free community tests cost nothing and require zero Stripe setup. Paid tests take no Foundry cut and need no upfront deposit: you only pay a tester directly via Stripe Checkout ($3 to $500) when you unlock their report."
      },
      {
        question: "Does Foundry record full playtest sessions like PlaytestCloud and UserTesting?",
        answer:
          "Yes. Testers can record full screen+mic sessions up to 30 minutes (150 MB) right in the browser with automatic task chapters, silent-mic detection, a floating pop-out checklist, and an in-browser screenshot annotator (arrows, boxes, highlighter, blur)."
      },
      {
        question: "How does Foundry keep tester quality high without a paid agency panel?",
        answer:
          "Paid tests require Proven+ rank on Foundry's 5-tier Bayesian merit ladder (earned on free tests first). Every submission enforces creator-set character floors, duration gates, screener answers, prompt-echo checks, and duplicate screenshot detection, and creators inspect a randomized 50% preview before paying."
      }
    ],
    primaryCta: { label: "Browse Open Tests", to: "/testing" },
    secondaryCta: { label: "Post a Test Request", to: "/testing/new" }
  }
};

export const COMPARE_SLUGS = Object.keys(COMPARISONS) as CompareSlug[];

export function ComparePage() {
  const { slug } = useParams();
  const person = usePerson();
  const spec = slug && slug in COMPARISONS ? COMPARISONS[slug as CompareSlug] : undefined;

  useEffect(() => {
    document.title = spec
      ? `${spec.title} · Foundry`
      : "Compare Foundry vs Alternatives · Foundry";
  }, [spec]);

  if (slug && !spec) {
    return <PageNotFound />;
  }

  if (!spec) {
    return (
      <PageFrame>
        <div className="studio-toolkit-root">
          <PageHead
            eyebrow="Platform Comparisons"
            title="How Foundry Compares"
            body="Side-by-side comparisons of Foundry, Alloy, and Glint against the tools indie developers usually stitch together. Exact fees and tradeoffs."
          />
          <div className="toolkit-grid-2">
            {COMPARE_SLUGS.map(itemSlug => {
              const item = COMPARISONS[itemSlug];
              return (
                <article key={item.slug} className="toolkit-card">
                  <span className="small muted">{item.eyebrow}</span>
                  <h2 style={{ margin: 0, fontSize: 20 }}>{item.title}</h2>
                  <p className="small muted" style={{ margin: 0, lineHeight: 1.55 }}>
                    {item.answerIntro}
                  </p>
                  <div className="toolkit-actions">
                    <Link className="button subtle small" to={`/compare/${item.slug}`}>
                      Read Full Comparison
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </PageFrame>
    );
  }

  const otherSpecs = COMPARE_SLUGS.filter(item => item !== spec.slug).map(item => COMPARISONS[item]);

  return (
    <PageFrame>
      <div className="studio-toolkit-root">
        <PageHead
          eyebrow={spec.eyebrow}
          title={spec.title}
          body={spec.answerIntro}
          actions={
            <div className="toolkit-actions">
              {spec.primaryCta.external ? (
                <a className="button" href={spec.primaryCta.to}>
                  {spec.primaryCta.label}
                  <ArrowRight size={16} aria-hidden="true" />
                </a>
              ) : (
                <Link className="button" to={spec.primaryCta.to}>
                  {spec.primaryCta.label}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              )}
              <Link className="button subtle" to={spec.secondaryCta.to}>
                {spec.secondaryCta.label}
              </Link>
            </div>
          }
        />

        <section className="toolkit-card" aria-labelledby="compare-table-heading">
          <div className="toolkit-card-head">
            <div>
              <h2 id="compare-table-heading">
                Side-by-Side Spec &amp; Fee Breakdown: Foundry vs {spec.competitorName}
              </h2>
              <p className="toolkit-card-sub">
                Current public pricing and capabilities. We highlight both where Foundry wins and where{" "}
                {spec.competitorName} is still the better fit.
              </p>
            </div>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: 14,
                lineHeight: 1.55
              }}
            >
              <thead>
                <tr style={{ borderBottom: "2px solid var(--line)" }}>
                  <th style={{ textAlign: "left", padding: "10px 12px", width: "24%" }}>Area</th>
                  <th style={{ textAlign: "left", padding: "10px 12px", width: "38%" }}>Foundry</th>
                  <th style={{ textAlign: "left", padding: "10px 12px", width: "38%" }}>{spec.competitorName}</th>
                </tr>
              </thead>
              <tbody>
                {spec.rows.map(row => (
                  <tr key={row.capability} style={{ borderBottom: "1px solid var(--line)" }}>
                    <th scope="row" style={{ textAlign: "left", padding: "12px", verticalAlign: "top", fontWeight: 600 }}>
                      {row.capability}
                    </th>
                    <td style={{ padding: "12px", verticalAlign: "top" }}>{row.foundry}</td>
                    <td style={{ padding: "12px", verticalAlign: "top", color: "var(--muted)" }}>
                      {row.alternative}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="toolkit-grid-2" aria-label="Platform tradeoffs">
          <article className="toolkit-card">
            <h2 style={{ display: "inline-flex", alignItems: "center", gap: 8, margin: 0, fontSize: 19 }}>
              <ShieldCheck size={19} aria-hidden="true" />
              When Foundry is the better fit
            </h2>
            <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8, fontSize: 14, lineHeight: 1.55 }}>
              {spec.chooseFoundry.map(point => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </article>

          <article className="toolkit-card">
            <h2 style={{ display: "inline-flex", alignItems: "center", gap: 8, margin: 0, fontSize: 19 }}>
              <Check size={19} aria-hidden="true" />
              When {spec.competitorName} is still the better fit
            </h2>
            <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8, fontSize: 14, lineHeight: 1.55, color: "var(--muted)" }}>
              {spec.chooseAlternative.map(point => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </article>
        </section>

        <section className="toolkit-card" aria-labelledby="compare-faq-heading">
          <h2 id="compare-faq-heading">Frequently Asked Questions</h2>
          <div className="toolkit-stack">
            {spec.faqs.map(faq => (
              <div key={faq.question} className="toolkit-doc-preview">
                <h3>{faq.question}</h3>
                <p className="small muted" style={{ margin: 0, lineHeight: 1.6 }}>
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="toolkit-card" aria-labelledby="compare-cta-heading">
          <div className="toolkit-card-head">
            <div>
              <h2 id="compare-cta-heading">Get started on Foundry</h2>
              <p className="toolkit-card-sub">
                One free account covers Foundry, Alloy, and Glint.
              </p>
            </div>
            <div className="toolkit-actions">
              {spec.primaryCta.external ? (
                <a className="button" href={spec.primaryCta.to}>
                  {spec.primaryCta.label}
                  <ArrowRight size={16} aria-hidden="true" />
                </a>
              ) : (
                <Link className="button" to={spec.primaryCta.to}>
                  {spec.primaryCta.label}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              )}
              <Link className="button subtle" to={person ? "/workspace" : "/register"}>
                {person ? "Open Workspace" : "Create Free Account"}
              </Link>
            </div>
          </div>

          <div className="toolkit-divider">
            <strong className="small muted">More Foundry comparisons</strong>
            <div className="toolkit-actions">
              {otherSpecs.map(other => (
                <Link key={other.slug} className="text-link" to={`/compare/${other.slug}`}>
                  {other.navLabel} <ArrowRight size={14} aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        </section>
      </div>
    </PageFrame>
  );
}
