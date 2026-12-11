import { useId, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "../components/ApplicationNavigation";
import { ArrowRight, Check, Play, ShieldCheck } from "@/components/icons";
import { alloyPath, glintUrl } from "../domain/origins";
import "./home-flow.css";

export type PillarId = "games" | "playtesting" | "marketplace" | "hubs";

type PillarLink = {
  label: string;
  href: string;
  external?: boolean;
};

type PillarDefinition = {
  id: PillarId;
  tabLabel: string;
  headline: string;
  summary: string;
  facts: readonly [string, string, string];
  primaryAction: PillarLink;
  secondaryAction?: PillarLink;
  previewLabel: string;
};

function buildPillars(): readonly PillarDefinition[] {
  return [
    {
      id: "games",
      tabLabel: "Browser Games",
      headline: "Host and play HTML5 and WebGL games straight in the browser.",
      summary:
        "Publish playable builds with fast browser loading, cloud saves, multiplayer rooms, and community game jams under one account.",
      facts: [
        "Fast HTML5 and WebGL loading with zero installs",
        "Built-in cloud saves, achievements, and multiplayer rooms",
        "Free game jams and Creator Studio release management"
      ],
      primaryAction: {
        label: "Explore Browser Games",
        href: glintUrl("/"),
        external: true
      },
      secondaryAction: {
        label: "Creator Studio",
        href: glintUrl("/studio"),
        external: true
      },
      previewLabel: "Browser game stage preview showing WebGL build loading and cloud saves ready"
    },
    {
      id: "playtesting",
      tabLabel: "Playtesting",
      headline: "Run structured human playtests with 0% platform fee.",
      summary:
        "Collect screen recordings and required task walkthroughs from merit-ranked testers, or test unreleased builds for direct payouts.",
      facts: [
        "0% Foundry fee on every tester payout via Stripe",
        "Screen recordings paired with required step-by-step tasks",
        "Merit-ranked testers and $0 community feedback rounds"
      ],
      primaryAction: {
        label: "Open Playtesting",
        href: "/testing"
      },
      previewLabel: "Playtesting preview showing structured task checklist and 0% fee Stripe payout"
    },
    {
      id: "marketplace",
      tabLabel: "Marketplace",
      headline: "Sell tools, assets, templates, and courses. Keep up to 97%.",
      summary:
        "Every uploaded ZIP runs through automated Package X-Ray security checks before download, with direct Stripe payouts and no per-sale surcharge.",
      facts: [
        "Automated Package X-Ray ZIP scan before every download",
        "Up to 97% creator payout with zero per-sale surcharge",
        "Software tools, game assets, templates, and courses"
      ],
      primaryAction: {
        label: "Browse Marketplace",
        href: "/marketplace"
      },
      secondaryAction: {
        label: "Courses",
        href: "/learning/courses"
      },
      previewLabel: "Marketplace preview showing a verified asset release and Package X-Ray pass check"
    },
    {
      id: "hubs",
      tabLabel: "Team Hubs",
      headline: "Collaborate in private rooms with $0 per collaborator seat.",
      summary:
        "Keep engineering, art, and design aligned in one project hub with Kanban boards, public devlog updates, and visual build review.",
      facts: [
        "$0 per collaborator seat across every Foundry plan",
        "Private project rooms, Kanban boards, and public devlogs",
        "Visual build comparisons with pinned team review notes"
      ],
      primaryAction: {
        label: "Open Team Hubs",
        href: alloyPath("/alloy/pulse"),
        external: true
      },
      previewLabel: "Team Hubs preview showing a devlog update thread and three-column Kanban board"
    }
  ];
}

function GamesPreview({ uid }: { uid: string }) {
  return (
    <div className="pillar-preview-body is-games" aria-hidden="true">
      <div className="pillar-frame-bar">
        <span className="pillar-frame-title">Glint · Browser Build</span>
        <span className="pillar-frame-meta">WebGL · 1.4 MB</span>
      </div>
      <div className="pillar-games-stage">
        <svg
          className="pillar-games-svg"
          viewBox="0 0 560 236"
          preserveAspectRatio="xMidYMid slice"
          focusable="false"
        >
          <defs>
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#121625" />
              <stop offset="100%" stopColor="#0c0f19" />
            </linearGradient>
            <radialGradient id={`${uid}-light`} cx="50%" cy="44%" r="48%">
              <stop offset="0%" stopColor="#6378ff" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#0c0f19" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="560" height="236" fill={`url(#${uid}-sky)`} />
          <rect width="560" height="236" fill={`url(#${uid}-light)`} />
          <g stroke="rgba(255,255,255,0.05)" strokeWidth="1">
            {[48, 96, 144, 192].map(y => (
              <line key={`h-${y}`} x1="0" y1={y} x2="560" y2={y} />
            ))}
            {[80, 160, 240, 320, 400, 480].map(x => (
              <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="236" />
            ))}
          </g>
          <path
            d="M0 176 L92 138 L168 156 L264 114 L362 148 L454 122 L560 162 L560 236 L0 236 Z"
            fill="#151927"
          />
          <path
            d="M0 198 L136 168 L244 184 L372 152 L488 178 L560 168 L560 236 L0 236 Z"
            fill="#1b2033"
          />
          <rect
            x="24"
            y="20"
            width="124"
            height="8"
            rx="4"
            fill="rgba(255,255,255,0.09)"
          />
          <rect
            x="24"
            y="20"
            width="86"
            height="8"
            rx="4"
            fill="#5266f7"
            fillOpacity="0.72"
          />
          <rect
            x="456"
            y="20"
            width="80"
            height="8"
            rx="4"
            fill="rgba(255,255,255,0.08)"
          />
        </svg>
        <div className="pillar-games-play" aria-hidden="true">
          <Play size={18} weight="fill" />
          <span>Launch in Browser</span>
        </div>
      </div>
      <div className="pillar-frame-strip">
        <span>Cloud Saves Ready</span>
        <span className="pillar-strip-sep">·</span>
        <span>60 FPS WebGL</span>
        <span className="pillar-strip-sep">·</span>
        <span>Multiplayer Room</span>
      </div>
    </div>
  );
}

function PlaytestingPreview() {
  return (
    <div className="pillar-preview-body is-playtesting" aria-hidden="true">
      <div className="pillar-frame-bar">
        <span className="pillar-frame-title">Playtest Session · Build v0.8</span>
        <span className="pillar-frame-meta">Screen Recording On</span>
      </div>
      <div className="pillar-checklist">
        <div className="pillar-check-row is-complete">
          <span className="pillar-check-mark">
            <Check size={13} weight="bold" />
          </span>
          <span className="pillar-check-text">Complete opening tutorial encounter</span>
          <span className="pillar-check-time">02:14</span>
        </div>
        <div className="pillar-check-row is-complete">
          <span className="pillar-check-mark">
            <Check size={13} weight="bold" />
          </span>
          <span className="pillar-check-text">Reload cloud save after quitting mid-run</span>
          <span className="pillar-check-time">04:38</span>
        </div>
        <div className="pillar-check-row">
          <span className="pillar-check-dot" />
          <span className="pillar-check-text">Submit recording and final difficulty notes</span>
          <span className="pillar-check-time">In progress</span>
        </div>
      </div>
      <div className="pillar-payout-strip">
        <div className="pillar-payout-metric">
          <span className="pillar-payout-label">Tester Bounty</span>
          <strong>$25.00</strong>
        </div>
        <div className="pillar-payout-metric">
          <span className="pillar-payout-label">Foundry Fee</span>
          <strong>$0.00 (0%)</strong>
        </div>
        <div className="pillar-payout-metric">
          <span className="pillar-payout-label">Settlement</span>
          <strong>Direct Stripe</strong>
        </div>
      </div>
    </div>
  );
}

function MarketplacePreview() {
  return (
    <div className="pillar-preview-body is-marketplace" aria-hidden="true">
      <div className="pillar-frame-bar">
        <span className="pillar-frame-title">Marketplace · Verified Release</span>
        <span className="pillar-frame-status">
          <ShieldCheck size={14} weight="fill" />
          Package X-Ray Passed
        </span>
      </div>
      <div className="pillar-market-head">
        <div>
          <p className="pillar-market-kicker">Game Assets · ZIP Archive</p>
          <p className="pillar-market-title">Tilemap &amp; Lighting Kit v1.4</p>
        </div>
        <span className="pillar-market-price">$12</span>
      </div>
      <div className="pillar-xray-table">
        <div className="pillar-xray-row">
          <span>Source Readability</span>
          <strong>Verified plain source</strong>
        </div>
        <div className="pillar-xray-row">
          <span>Outbound Network Hosts</span>
          <strong>0 detected</strong>
        </div>
        <div className="pillar-xray-row">
          <span>Archive SHA-256</span>
          <strong className="pillar-mono">8f3c91a4...e72b</strong>
        </div>
        <div className="pillar-xray-row">
          <span>Creator Payout</span>
          <strong>Up to 97% via Stripe</strong>
        </div>
      </div>
    </div>
  );
}

function TeamHubsPreview() {
  return (
    <div className="pillar-preview-body is-hubs" aria-hidden="true">
      <div className="pillar-frame-bar">
        <span className="pillar-frame-title">Team Hub · Build v0.8</span>
        <span className="pillar-frame-meta">$0 / collaborator seat</span>
      </div>
      <div className="pillar-hub-update">
        <p className="pillar-hub-author">
          <strong>Nadia Cho</strong>
          <span>Devlog · 14m ago</span>
        </p>
        <p className="pillar-hub-note">
          Pushed chunk culling and updated lighting pass for review. Frame time dropped from 11.2 ms
          to 4.1 ms on integrated GPUs.
        </p>
      </div>
      <div className="pillar-kanban">
        <div className="pillar-kanban-col">
          <p className="pillar-kanban-head">In Progress</p>
          <div className="pillar-kanban-item">Co-op lobby state sync</div>
          <div className="pillar-kanban-item">Audio mixer presets</div>
        </div>
        <div className="pillar-kanban-col">
          <p className="pillar-kanban-head">In Review</p>
          <div className="pillar-kanban-item">HUD lighting pass v4</div>
          <div className="pillar-kanban-item">Controller remap menu</div>
        </div>
        <div className="pillar-kanban-col">
          <p className="pillar-kanban-head">Done</p>
          <div className="pillar-kanban-item">Chunk streaming export</div>
          <div className="pillar-kanban-item">Package X-Ray release</div>
        </div>
      </div>
    </div>
  );
}

function PillarActionLink({
  action,
  className,
  showArrow
}: {
  action: PillarLink;
  className: string;
  showArrow?: boolean;
}) {
  if (action.external) {
    return (
      <a className={className} href={action.href} suppressHydrationWarning>
        {action.label}
        {showArrow && <ArrowRight size={15} aria-hidden="true" />}
      </a>
    );
  }
  return (
    <Link className={className} to={action.href}>
      {action.label}
      {showArrow && <ArrowRight size={15} aria-hidden="true" />}
    </Link>
  );
}

/** Calm 4-tab, one-at-a-time platform switcher replacing card walls and fake mini-app sidebars. */
export function PillarShowcase() {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const pillars = buildPillars();
  const [activeId, setActiveId] = useState<PillarId>("games");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeIndex = pillars.findIndex(item => item.id === activeId);
  const active = pillars[activeIndex] ?? pillars[0];

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % pillars.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + pillars.length) % pillars.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = pillars.length - 1;
    else return;

    event.preventDefault();
    const target = pillars[nextIndex];
    setActiveId(target.id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <section className="front-pillars" aria-labelledby="front-pillars-title">
      <header className="front-pillars-head">
        <h2 id="front-pillars-title">Four tools. One account. Zero bloat.</h2>
      </header>

      <div className="front-pillar-tabs" role="tablist" aria-label="Foundry platform tools">
        {pillars.map((pillar, index) => {
          const selected = pillar.id === active.id;
          return (
            <button
              key={pillar.id}
              ref={el => {
                tabRefs.current[index] = el;
              }}
              id={`${uid}-tab-${pillar.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${uid}-panel`}
              tabIndex={selected ? 0 : -1}
              className={`front-pillar-tab${selected ? " is-active" : ""}`}
              onClick={() => setActiveId(pillar.id)}
              onKeyDown={event => handleTabKeyDown(event, index)}
            >
              {pillar.tabLabel}
            </button>
          );
        })}
      </div>

      <div
        id={`${uid}-panel`}
        role="tabpanel"
        aria-labelledby={`${uid}-tab-${active.id}`}
        className="front-pillar-panel"
      >
        <div className="front-pillar-copy">
          <h3>{active.headline}</h3>
          <p className="pillar-summary">{active.summary}</p>
          <ul className="pillar-facts">
            {active.facts.map(fact => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
          <div className="pillar-actions">
            <PillarActionLink
              action={active.primaryAction}
              className="pillar-action-primary"
              showArrow
            />
            {active.secondaryAction && (
              <PillarActionLink
                action={active.secondaryAction}
                className="pillar-action-secondary"
              />
            )}
          </div>
        </div>

        <div className="front-pillar-visual" role="img" aria-label={active.previewLabel}>
          <div className="pillar-frame">
            {active.id === "games" && <GamesPreview uid={uid} />}
            {active.id === "playtesting" && <PlaytestingPreview />}
            {active.id === "marketplace" && <MarketplacePreview />}
            {active.id === "hubs" && <TeamHubsPreview />}
          </div>
        </div>
      </div>
    </section>
  );
}
