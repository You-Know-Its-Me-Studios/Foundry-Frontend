import { useState, type ReactNode } from "react";
import { FoundryFooter } from "../components/FoundryFooter";
import { Link } from "../components/ApplicationNavigation";
import { ArrowRight } from "@/components/icons";
import { FoundryFlywheel, type FlywheelNodeId } from "./FoundryFlywheel";
import { HomeAccolades } from "./HomeAccolades";
import {
  HomePeople,
  PUBLIC_METRIC_THRESHOLD,
  type HomeMarketplaceState,
  type HomePeopleState
} from "./HomeView";
import { usePublicMetrics } from "./metrics";
import "./cold-home.css";

const instantTools = [
  {
    title: "Package X-Ray",
    summary: "Scan any ZIP before you trust it.",
    to: "/try/package-xray"
  },
  {
    title: "3D Business Card",
    summary: "Live QR, contact file, and print PDF.",
    to: "/business-card"
  },
  {
    title: "GitHub Importer",
    summary: "Turn a public repo into a project page.",
    to: "/try/github-import"
  },
  {
    title: "Resume Builder",
    summary: "Build a clean dev resume in minutes.",
    to: "/try/resume"
  }
] as const;

const suiteEquationTerms: readonly {
  id: Exclude<FlywheelNodeId, "complete">;
  name: string;
  price: string;
  to: string;
}[] = [
  { id: "core", name: "Free Core", price: "$0", to: "/pricing#free" },
  { id: "alloy", name: "Alloy Suite", price: "$15/mo", to: "/pricing#suite-alloy" },
  { id: "live", name: "Live Suite", price: "$15/mo", to: "/pricing#suite-live" },
  { id: "pass", name: "Player Pass", price: "$3.99/mo", to: "/pricing#glint-pass" },
  { id: "creator", name: "Creator Suite", price: "$15/mo", to: "/pricing#suite-creator" }
];

const formatter = new Intl.NumberFormat("en-US");

/** Tightened Foundry homepage for signed-out visitors on `/`:
 * 1. Editorial 2-column split: approved Foundry wordmark, tight hero + 3-row terms on left,
 *    animated line-boil flywheel on right.
 * 2. Compact 2-column hairline-ruled strip: Free tools (no sign-up) + Live on Foundry.
 * 3. Full-width "Start free. Add suites." modular equation strip synced with the flywheel.
 * 4. FoundryFooter. */
export function ColdHomeView({
  hero,
  spotlight,
  peopleState = { status: "loading" },
  marketplaceState = { status: "loading" },
  roles
}: {
  start: string;
  hero: ReactNode;
  spotlight?: ReactNode;
  peopleState?: HomePeopleState;
  marketplaceState?: HomeMarketplaceState;
  roles?: ReactNode;
}) {
  const [pinned, setPinned] = useState<FlywheelNodeId>("core");
  const [hover, setHover] = useState<FlywheelNodeId | null>(null);
  const active = hover || pinned;
  const allActive = active === "complete";

  const { data: metrics } = usePublicMetrics();
  const projectCount = metrics?.projects ?? 0;
  const productCount = metrics?.products ?? 0;
  const foundryCountNote =
    projectCount >= PUBLIC_METRIC_THRESHOLD || productCount >= PUBLIC_METRIC_THRESHOLD
      ? [
          projectCount >= PUBLIC_METRIC_THRESHOLD
            ? `${formatter.format(projectCount)} projects`
            : "",
          productCount >= PUBLIC_METRIC_THRESHOLD
            ? `${formatter.format(productCount)} marketplace products`
            : ""
        ]
          .filter(Boolean)
          .join(" · ")
      : "";

  const hasRolesOrSpotlight = Boolean(spotlight || roles);

  return (
    <div className="foundry-home-page foundry-cold-home">
      <div className="front-sheet">
        <div className="front-lead-split">
          <div className="front-lead-left">
            {hero}
            <HomeAccolades />
          </div>
          <div className="front-lead-right">
            <FoundryFlywheel
              active={active}
              pinned={pinned}
              onHover={setHover}
              onLeave={() => setHover(null)}
              onPin={id => {
                setPinned(id);
                setHover(null);
              }}
            />
          </div>
        </div>

        <section className="front-utility-band" aria-label="Free tools and live platform activity">
          <div className="front-split">
            <div className="front-tools">
              <header className="front-col-head">
                <h2 id="front-wedges-title">Free tools, no sign-up</h2>
              </header>
              <ul className="front-tools-list" aria-labelledby="front-wedges-title">
                {instantTools.map(({ title, summary, to }) => (
                  <li key={to}>
                    <Link className="front-tool-row" to={to}>
                      <span className="front-tool-title">{title}</span>
                      <span className="front-tool-summary">{summary}</span>
                      <ArrowRight className="front-tool-arrow" size={16} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="front-tools-mcp">
                <Link to="/mcp">
                  Connect Claude Code, Codex, or Cursor via Foundry MCP{" "}
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </p>
            </div>

            <div className="front-live">
              <header className="front-col-head">
                <h2 id="foundry-discovery-title">Live on Foundry</h2>
                {foundryCountNote && (
                  <span className="front-live-metrics">{foundryCountNote}</span>
                )}
              </header>

              {hasRolesOrSpotlight && (
                <div className="front-roles">
                  {spotlight && (
                    <div className="front-spotlight-inline" aria-label="Recruiting now">
                      <p className="front-live-kicker">Recruiting now</p>
                      {spotlight}
                    </div>
                  )}
                  {roles}
                </div>
              )}

              <div className="front-live-block">
                {marketplaceState.status === "populated" ? (
                  <ul
                    className="front-live-rows"
                    aria-label="Latest inspected Marketplace listings"
                  >
                    {marketplaceState.items.slice(0, 4).map(item => (
                      <li key={item.id}>
                        <Link
                          className="front-live-row"
                          to={`/marketplace/products/${encodeURIComponent(item.id)}`}
                        >
                          <span className="front-live-tag" title={item.categoryLabel}>
                            {item.categoryLabel}
                          </span>
                          <span className="front-live-row-title">{item.title}</span>
                          <span className="front-live-row-meta">{item.priceLabel}</span>
                          <ArrowRight className="front-tool-arrow" size={16} aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="front-live-honest">
                    Every uploaded ZIP is statically checked by Package X-Ray for source
                    readability, outbound hosts, and SHA-256 before download.
                  </p>
                )}
              </div>

              {peopleState.status === "populated" && (
                <div className="front-people front-live-block" aria-labelledby="home-people">
                  <div className="front-live-subhead">
                    <h3 id="home-people">Creators on Foundry</h3>
                    <Link className="front-quiet-link" to="/people">
                      Explore Creators <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                  <div className="front-people-set">
                    <HomePeople state={peopleState} />
                  </div>
                </div>
              )}

              <nav className="front-topics" aria-label="Browse Foundry">
                <Link to="/discover">Discover</Link>
                <span className="front-hero-sep" aria-hidden="true">
                  ·
                </span>
                <Link to="/glint">Games</Link>
                <span className="front-hero-sep" aria-hidden="true">
                  ·
                </span>
                <Link to="/projects">Projects</Link>
                <span className="front-hero-sep" aria-hidden="true">
                  ·
                </span>
                <Link to="/marketplace">Marketplace</Link>
                <span className="front-hero-sep" aria-hidden="true">
                  ·
                </span>
                <Link to="/people">Creators</Link>
              </nav>
            </div>
          </div>
        </section>
      </div>

      <section className="front-suites-band" aria-labelledby="front-suites-heading">
        <div className="front-suites-inner">
          <div className="front-suites-head">
            <h2 id="front-suites-heading">Start free. Add suites.</h2>
            <Link className="front-suites-more" to="/pricing">
              Compare suites <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <ol className="front-suite-eq">
            {suiteEquationTerms.map((term, index) => {
              const isOn = allActive || active === term.id;
              return (
                <li key={term.id} className="front-suite-eq-item">
                  {index > 0 && (
                    <span className="front-suite-op" aria-hidden="true">
                      +
                    </span>
                  )}
                  <Link
                    to={term.to}
                    className={`front-suite-term${isOn ? " on" : ""}`}
                    onMouseEnter={() => setHover(term.id)}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover(term.id)}
                    onBlur={() => setHover(null)}
                  >
                    <b>{term.name}</b>
                    <span>{term.price}</span>
                  </Link>
                </li>
              );
            })}
            <li className="front-suite-eq-item">
              <span className="front-suite-or">or all four</span>
            </li>
            <li className="front-suite-eq-item">
              <Link
                to="/pricing#complete"
                className={`front-suite-term front-suite-complete${allActive ? " on" : ""}`}
                onMouseEnter={() => setHover("complete")}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover("complete")}
                onBlur={() => setHover(null)}
              >
                <b>Foundry Complete</b>
                <span>$39/mo, fees drop to 3%</span>
              </Link>
            </li>
          </ol>
        </div>
      </section>

      <FoundryFooter marketing />
    </div>
  );
}
