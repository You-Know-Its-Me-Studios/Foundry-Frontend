import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { ArrowRight, Check, ShieldCheck } from "@/components/icons";
import { usePerson } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { FoundryFooter } from "../components/FoundryFooter";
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
  | "discord-for-game-teams";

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
    eyebrow: "Honest Platform Comparison · Games & Dev Tools",
    answerIntro:
      "itch.io is the largest established indie game catalog with flexible open revenue sharing (0% to 30%, 10% default). Foundry pairs Glint, a browser game arcade with managed multiplayer rooms, cloud saves, Brotli auto-repackaging, and zero-network sandboxing, with Package X-Ray inspected dev tools and Alloy team workspaces under one free account.",
    competitorName: "itch.io",
    rows: [
      {
        capability: "Platform fee on paid sales",
        foundry: "10% flat on Free, 8% on Solo ($15/mo), 5% on Creator ($24/mo), 3% on Studio ($39/mo). No per-sale surcharge.",
        alternative: "Open revenue share chosen by creator (0% to 30%, default 10%)."
      },
      {
        capability: "Payments & tax handling",
        foundry: "Stripe Connect Express (creator is seller of record; Stripe card fees separate).",
        alternative: "Direct Stripe/PayPal payout or itch.io collected payouts with VAT handling."
      },
      {
        capability: "Browser game SDK & multiplayer",
        foundry: "Built-in @joinfoundry/glint-sdk: managed multiplayer room relay, built-in chat/voice sidebar, cloud saves, leaderboards, achievements, and automated Brotli repackaging.",
        alternative: "Static HTML5 ZIP iframe hosting; creators bring their own servers for multiplayer, cloud saves, and leaderboards."
      },
      {
        capability: "Security & file transparency",
        foundry: "Automated Package X-Ray static inspection on every release (file readability, outbound hosts, system touchpoints, SHA-256) plus creator AI authorship disclosures.",
        alternative: "Standard file hosting without automated outbound-host or source-readability reports."
      },
      {
        capability: "Team workspace & game jams",
        foundry: "Free Alloy Hubs (Rooms, Kanban, visual Workbench diffs), Scoped Trials, and Glint Game Jams (host 1/quarter on Creator, unlimited on Studio).",
        alternative: "Massive established community game jam calendar and huge existing player catalog."
      },
      {
        capability: "Coding agent & CLI workflow",
        foundry: "Remote MCP server (/mcp/public + 50+ free member tools) plus `glint validate` and `glint publish` CLI.",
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
          "Signed-out guests get 15 minutes per month on free Glint games, free verified Foundry accounts get 5 hours per month with persistent cloud saves and achievements, and Glint Pass ($3.99/mo standalone, or included free in Solo, Creator, and Studio) unlocks unlimited play time. Paid games are one-time purchases kept permanently."
      },
      {
        question: "Does Foundry take a flat per-transaction fee like $0.50 on top of the percentage?",
        answer:
          "No. Foundry charges a flat percentage (10% Free, 8% Solo, 5% Creator, 3% Studio) with no $0.50 platform surcharge. Standard Stripe processing fees apply separately through Stripe Connect."
      }
    ],
    primaryCta: { label: "Explore Glint Browser Arcade", to: glintUrl("/"), external: true },
    secondaryCta: { label: "Try Package X-Ray Scanner Free", to: "/try/package-xray" }
  },
  gumroad: {
    slug: "gumroad",
    navLabel: "Foundry vs Gumroad",
    title: "Foundry Marketplace vs Gumroad for Indie Dev Tools & Assets",
    eyebrow: "Honest Platform Comparison · Fees & Trust",
    answerIntro:
      "Gumroad charges 10% plus $0.50 per direct sale (or 30% through Gumroad Discover) and acts as Merchant of Record for global sales tax. Foundry Marketplace charges 10% flat with zero $0.50 surcharge on Free, drops to 8% (Solo), 5% (Creator), or 3% (Studio) via Stripe Connect, and runs Package X-Ray static inspection on every release.",
    competitorName: "Gumroad",
    rows: [
      {
        capability: "Platform fee on direct sales",
        foundry: "Free: 10% flat (no $0.50 fee). Solo ($15/mo): 8%. Creator ($24/mo): 5%. Studio ($39/mo): 3%.",
        alternative: "10% + $0.50 per direct sale; 30% on sales originating from Gumroad Discover."
      },
      {
        capability: "Fee on a $5 digital tool or asset pack",
        foundry: "$0.50 Foundry fee on Free (10%), $0.25 on Creator (5%), $0.15 on Studio (3%), plus Stripe processing.",
        alternative: "$1.00 Gumroad fee (10% + $0.50) plus payment processing."
      },
      {
        capability: "Tax & Merchant of Record model",
        foundry: "Creator is seller of record using Stripe Connect Express with direct payouts to your Stripe account.",
        alternative: "Gumroad acts as Merchant of Record and collects/remits global VAT and sales tax on your behalf."
      },
      {
        capability: "Buyer security verification",
        foundry: "Automatic Package X-Ray report on every listing (source readability, outbound hosts, system touchpoints, SHA-256) plus AI authorship disclosure.",
        alternative: "Generic digital file download with no static code inspection or outbound-host transparency."
      },
      {
        capability: "Developer commerce features",
        foundry: "Project Team Licenses, interactive 3D/audio/texture previews, License Key API, bundles with Complete-the-Collection credit, and HMAC webhooks (Creator+).",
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
      "You cross ~$480/mo in sales where Foundry Creator ($24/mo at 5% fee) pays for itself purely on fee savings.",
      "Your buyers are technical builders who want Package X-Ray inspection, SHA-256 verification, and clear AI disclosures before installing."
    ],
    chooseAlternative: [
      "You want a Merchant of Record to handle worldwide VAT and sales tax remittance automatically.",
      "You sell general consumer ebooks, courses, or templates outside software and game development."
    ],
    faqs: [
      {
        question: "At what monthly sales volume does upgrading Foundry plans save money?",
        answer:
          "Compared to Foundry Free (10%), Creator ($24/mo at 5%) breaks even at $480/mo in sales on platform fees alone, and Studio ($39/mo at 3%) saves more than Creator above $750/mo."
      },
      {
        question: "Does Foundry charge a higher discovery cut like Gumroad Discover's 30%?",
        answer:
          "No. Whether a buyer arrives from your link, Foundry search, or our public MCP server, your platform fee stays the exact same flat tier rate (10% Free, 8% Solo, 5% Creator, or 3% Studio)."
      },
      {
        question: "Is Foundry Merchant of Record?",
        answer:
          "No. Foundry uses Stripe Connect Express so you remain the seller of record and receive direct Stripe payouts. Check your local tax obligations or enable Stripe Tax in your Stripe account as needed."
      }
    ],
    primaryCta: { label: "Test Package X-Ray on Your ZIP", to: "/try/package-xray" },
    secondaryCta: { label: "Compare Foundry Pricing Plans", to: "/pricing" }
  },
  "linktree-for-developers": {
    slug: "linktree-for-developers",
    navLabel: "Foundry vs Linktree for Devs",
    title: "Foundry Business Card & Link Hub vs Linktree for Developers",
    eyebrow: "Honest Platform Comparison · Developer Presence",
    answerIntro:
      "Linktree is a fast general link-in-bio page with a free tier for basic links. Foundry gives every developer a free 3D interactive Business Card Studio with live QR, vCard, and 300-DPI print export, plus a free local PDF/Word resume builder, while Solo ($15/mo) unlocks a unified Link-in-Bio Hub, custom-domain portfolio, NDA vaults, and client proposals.",
    competitorName: "Linktree",
    rows: [
      {
        capability: "Free tier presence tool",
        foundry: "Free forever: 3D Business Card Studio (interactive canvas, live QR link, vCard download, 300-DPI PNG & Print PDF) plus Free Local Resume Builder.",
        alternative: "Free tier: basic link-in-bio page with Linktree branding and standard link list."
      },
      {
        capability: "Link-in-Bio Hub & click analytics",
        foundry: "Included in Solo ($15/mo) or Portfolio Pack: auto-links your Business Card, Portfolio, Storefront, and Glint games with privacy-safe click analytics.",
        alternative: "Included on Free (basic) and paid plans ($5 to $24/mo) for deeper theming and analytics."
      },
      {
        capability: "Dedicated portfolio & NDA work",
        foundry: "Solo ($15/mo): custom-domain white-label portfolio with SSL, Hire Me lead form, passcode-gated NDA vaults, and Freelance Proposals.",
        alternative: "Not included; requires a separate portfolio host and proposal tool."
      },
      {
        capability: "Verified proof of work",
        foundry: "Free Foundry profile with Proofline credibility signals, shipped products, and cryptographically signed Contribution Receipts.",
        alternative: "Manual self-reported links only."
      },
      {
        capability: "Print-ready conference & GDC handoff",
        foundry: "Built-in horizontal & vertical 300-DPI print PDF with bleed/safe guides and scannable back-side QR code (free).",
        alternative: "QR code for web link only; no business card design studio or print bleed export."
      }
    ],
    chooseFoundry: [
      "You want a free 3D digital and print-ready business card with live QR and vCard before attending a meetup, hackathon, or game conference.",
      "You want your portfolio, NDA client vault, proposals, storefront, and Link Hub connected to real shipped software and verified credits."
    ],
    chooseAlternative: [
      "You only need a simple free link list for social bios with zero interest in business cards, portfolios, or developer workspaces.",
      "You want broad consumer social commerce integrations like TikTok Shop or influencer merch embeds."
    ],
    faqs: [
      {
        question: "Is Foundry's Link-in-Bio Hub free or paid?",
        answer:
          "To be completely transparent: the 3D Business Card Studio (live share link, QR, vCard, and print PDF), your public Foundry Profile, and the Local PDF/Word Resume Builder are 100% free. The dedicated Link-in-Bio Hub with click analytics, White-Label Portfolio, NDA Vault, and Client Proposals are paid tools included in Solo ($15/mo) or the Portfolio Pack."
      },
      {
        question: "Can I try the 3D Business Card Studio without creating an account?",
        answer:
          "Yes. Visit /try/business-card to customize your details, pick a template, spin the 3D preview, and transfer your saved design straight into a free account when you want your live QR link."
      },
      {
        question: "Do free exports have Foundry watermarks?",
        answer:
          "No. Your 300-DPI business card PNG/PDF and your local PDF/Word resumes export cleanly without watermarks."
      }
    ],
    primaryCta: { label: "Try Free 3D Business Card Studio", to: "/try/business-card" },
    secondaryCta: { label: "Try Free Local Resume Builder", to: "/try/resume" }
  },
  "dopresskit-press-kitty": {
    slug: "dopresskit-press-kitty",
    navLabel: "Foundry vs dopresskit()",
    title: "Foundry Live Presskit vs dopresskit() & Press Kitty",
    eyebrow: "Honest Platform Comparison · Indie Press Kits",
    answerIntro:
      "dopresskit() (PHP) and static generators like Press Kitty are free, self-hosted press kit tools you deploy manually via XML/Markdown files. Foundry compiles a live Project Presskit automatically from your project milestones, media gallery, verified team credits, and Built With stack on Creator ($24/mo) or the Game Dev Pack, with a free GitHub importer to start in 60 seconds.",
    competitorName: "dopresskit() / Press Kitty",
    rows: [
      {
        capability: "Pricing",
        foundry: "Project showcase & GitHub import are free; Live Project Presskit is included in Creator ($24/mo) or Game Dev Pack.",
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
        foundry: "Same project links directly to Glint browser playable demos, Private Playtest Vault keys, and Alloy team Kanban.",
        alternative: "Standalone press page only; external links required for builds and playtesting."
      },
      {
        capability: "Self-hosting & full HTML control",
        foundry: "Hosted on joinfoundry.xyz with structured layout (no arbitrary PHP/HTML injection).",
        alternative: "Complete control over custom CSS, HTML, and hosting on your own server."
      }
    ],
    chooseFoundry: [
      "You are tired of stale press kits and want your fact sheet, media, and verified credits to stay synced automatically with your project page.",
      "You already want Creator's 5% Marketplace fee, Private Playtest Vault, Glint telemetry, and Game Jam hosting in one bundle."
    ],
    chooseAlternative: [
      "You want a completely free, self-hosted static press kit on your own web server and do not mind editing XML/Markdown by hand.",
      "You need custom HTML templates outside a standard press kit layout."
    ],
    faqs: [
      {
        question: "Is Foundry's Live Presskit free?",
        answer:
          "No. Your public Foundry Project Showcase, GitHub Repo Importer, and live GitHub README SVG badges are completely free. Live Project Presskit is a paid feature included in Creator ($24/mo), Studio ($39/mo), or the Game Dev Pack."
      },
      {
        question: "Can I preview how my GitHub repository looks as a Foundry project first?",
        answer:
          "Yes. Paste any public GitHub URL at /try/github-import with zero sign-in to preview your Foundry Project Card and live SVG Milestone & Recruitment Badge immediately."
      },
      {
        question: "Does Foundry Presskit include verified team credits?",
        answer:
          "Yes. Accepted collaborators and confirmed roles on your Foundry project populate automatically so press and publishers see accurate studio credits."
      }
    ],
    primaryCta: { label: "Try Free GitHub Repo Importer", to: "/try/github-import" },
    secondaryCta: { label: "See Creator & Game Dev Pack Pricing", to: "/pricing" }
  },
  "discord-for-game-teams": {
    slug: "discord-for-game-teams",
    navLabel: "Alloy vs Discord for Teams",
    title: "Alloy Hubs vs Discord for Indie Game & Software Teams",
    eyebrow: "Honest Platform Comparison · Team Collaboration",
    answerIntro:
      "Discord excels at casual community servers and live voice hangouts, but build feedback, task ownership, and decisions quickly get buried in chat scrollback. Alloy (included free with Foundry) gives indie teams structured Hubs with Rooms, a Kanban board, side-by-side Workbench visual build review, file-scope locks for AI coding agents, and verifiable Contribution Receipts.",
    competitorName: "Discord",
    rows: [
      {
        capability: "Core workspace pricing",
        foundry: "Free forever for Rooms, DMs, Kanban Boards, Briefings, Workbench visual diffing, Anchors, and 50+ MCP agent tools. Solo+ adds Alloy Express (250 MB uploads, vanity slug).",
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
        foundry: "Studio ($39/mo) adds passcode-optional Client Review Portals so clients approve builds without an account.",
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
          "Yes. Alloy Pulse, DMs, Team/Community/Study Hubs, Rooms, Kanban Boards, Briefings, Workbench iteration reviews, Anchors, and 50+ MCP workspace tools are included on Foundry's free plan. Solo+ adds Alloy Express perks like 250 MB single-file uploads (up from 25 MB) and custom Hub vanity slugs."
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
    primaryCta: { label: "Connect Foundry MCP in 30 Seconds", to: "/mcp" },
    secondaryCta: { label: "Import a GitHub Repo Free", to: "/try/github-import" }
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
            eyebrow="Transparent Platform Comparisons"
            title="How Foundry Compares"
            body="Straightforward side-by-side comparisons of Foundry, Alloy, and Glint against the tools indie developers usually stitch together. Exact fees, real tradeoffs, and zero fluff."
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
        <FoundryFooter marketing />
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

        <section className="toolkit-grid-2" aria-label="Honest tradeoffs">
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
              <h2 id="compare-cta-heading">Try Foundry without signing up first</h2>
              <p className="toolkit-card-sub">
                Test our zero-login tools right now, or create one free account covering Foundry, Alloy, and Glint.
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
      <FoundryFooter marketing />
    </PageFrame>
  );
}
