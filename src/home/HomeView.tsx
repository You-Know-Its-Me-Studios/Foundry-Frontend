import { FoundryFooter } from "../components/FoundryFooter";
import {
  type ChangeEventHandler,
  type FormEventHandler,
  type ReactNode
} from "react";
import { Link } from "../components/ApplicationNavigation";
import { ArrowRight } from "@/components/icons";
import { SectionLoader } from "../components/loading/Loaders";
import { usePublicMetrics } from "./metrics";
import { PillarShowcase } from "./PillarShowcase";
import "./home-flow.css";

export { HomeHeroView } from "./HomeHeroView";

/** Only display live catalog totals once a category reaches 25 items. */
export const PUBLIC_METRIC_THRESHOLD = 25;

const instantTools = [
  {
    title: "ZIP Security Scanner (Package X-Ray)",
    summary: "Check any .zip for source readability, outbound hosts, and SHA-256.",
    to: "/try/package-xray"
  },
  {
    title: "3D Business Card Studio",
    summary: "Design a 3D card and export a live QR link, contact file, and print PDF.",
    to: "/business-card"
  },
  {
    title: "GitHub Repo Importer",
    summary: "Turn a public repo into a project page with starter roles and a live badge.",
    to: "/try/github-import"
  },
  {
    title: "Developer Resume Builder",
    summary: "Build and export a clean developer or game-dev resume in minutes.",
    to: "/try/resume"
  }
] as const;

export type HomeMarketplaceItem = {
  id: string;
  title: string;
  priceLabel: string;
  categoryLabel: string;
};

export type HomeMarketplaceState =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "populated"; items: HomeMarketplaceItem[] };

export type HomePeopleState =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "error"; retry?: () => void }
  | { status: "populated"; content: ReactNode };

export function HomePeople({ state }: { state: HomePeopleState }) {
  if (state.status === "loading") return <SectionLoader label="Loading People…" />;
  if (state.status === "empty")
    return (
      <p>
        No public profiles to display yet. <Link to="/people">Explore People</Link>
      </p>
    );
  if (state.status === "error")
    return (
      <div role="alert">
        <p>People could not be loaded.</p>
        {state.retry && (
          <button className="button subtle" type="button" onClick={state.retry}>
            Retry People
          </button>
        )}
      </div>
    );
  return <>{state.content}</>;
}

const formatter = new Intl.NumberFormat("en-US");

/** Calm 4-band Foundry landing canvas:
 * 1. Single-focus editorial hero
 * 2. One-at-a-time 4-tab Pillar Switcher
 * 3. Hairline-ruled 2-column split (Free instant tools + Live on Foundry) and honest economics strip
 * 4. Open-canvas borderless closing CTA + FoundryFooter */
export function HomeView({
  start,
  hero,
  spotlight,
  peopleState = { status: "loading" },
  marketplaceState = { status: "loading" },
  roles
}: {
  start: string;
  hero: ReactNode;
  /** The lead project, when one is recruiting. Displayed cleanly in Live on Foundry. */
  spotlight?: ReactNode;
  peopleState?: HomePeopleState;
  marketplaceState?: HomeMarketplaceState;
  /** Rows of the open-role index, or its loading and error states. */
  roles?: ReactNode;
  /** Kept optional for caller compatibility; global search lives in browse/workspace chrome. */
  query?: string;
  onQueryChange?: ChangeEventHandler<HTMLInputElement>;
  onSearch?: FormEventHandler<HTMLFormElement>;
}) {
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

  return (
    <div className="foundry-home-page">
      <div className="front-sheet">
        <div className="front-lead">{hero}</div>

        <PillarShowcase />

        <section className="front-utility-band" aria-label="Free tools and live platform activity">
          <div className="front-split">
            <div className="front-tools">
              <header className="front-col-head">
                <h2 id="front-wedges-title">Free tools, no account required</h2>
              </header>
              <ul className="front-tools-list" aria-labelledby="front-wedges-title">
                {instantTools.map(({ title, summary, to }) => (
                  <li key={to}>
                    <Link className="front-tool-row" to={to}>
                      <span className="front-tool-copy">
                        <span className="front-tool-title">{title}</span>
                        <span className="front-tool-summary">{summary}</span>
                      </span>
                      <ArrowRight className="front-tool-arrow" size={16} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="front-tools-mcp">
                <Link to="/mcp">
                  Using Claude Code, Codex, or Cursor? Connect via MCP{" "}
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

              <div className="front-roles">
                {spotlight && (
                  <div className="front-spotlight-inline" aria-label="Recruiting now">
                    <p className="front-live-kicker">Recruiting now</p>
                    {spotlight}
                  </div>
                )}
                {roles ||
                  (!spotlight && (
                    <p className="front-sparse">
                      No open project roles yet. Post a project to list the first role here.
                    </p>
                  ))}
              </div>

              <div className="front-live-block">
                <div className="front-live-subhead">
                  <h3>Marketplace</h3>
                  <Link className="front-quiet-link" to="/marketplace">
                    Browse Marketplace <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
                {marketplaceState.status === "populated" ? (
                  <ul
                    className="front-live-rows"
                    aria-label="Latest inspected Marketplace listings"
                  >
                    {marketplaceState.items.slice(0, 3).map(item => (
                      <li key={item.id}>
                        <Link to={`/marketplace/products/${encodeURIComponent(item.id)}`}>
                          <span className="front-live-row-title">{item.title}</span>
                          <span className="front-live-row-meta">
                            <span>{item.priceLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.categoryLabel}</span>
                          </span>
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

              {peopleState.status !== "empty" && (
                <div className="front-people front-live-block" aria-labelledby="home-people">
                  <div className="front-live-subhead">
                    <h3 id="home-people">People on Foundry</h3>
                    <Link className="front-quiet-link" to="/people">
                      Explore People <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                  <div className="front-people-set">
                    <HomePeople state={peopleState} />
                  </div>
                </div>
              )}

              <nav className="front-topics" aria-label="Browse Foundry">
                <Link to="/projects">All Projects</Link>
                <span className="front-hero-sep" aria-hidden="true">
                  ·
                </span>
                <Link to="/people">People</Link>
                <span className="front-hero-sep" aria-hidden="true">
                  ·
                </span>
                <Link to="/marketplace">Marketplace</Link>
                <span className="front-hero-sep" aria-hidden="true">
                  ·
                </span>
                <Link to="/projects?search=Games">Games</Link>
              </nav>
            </div>
          </div>

          <div className="front-economics" aria-label="Foundry economics">
            <div className="front-economics-facts">
              <span>$0 collaborator seats</span>
              <span className="front-hero-sep" aria-hidden="true">
                ·
              </span>
              <span>0% fee on playtesting</span>
              <span className="front-hero-sep" aria-hidden="true">
                ·
              </span>
              <span>Up to 97% creator payout</span>
            </div>
            <Link className="front-quiet-link" to="/pricing">
              See full pricing <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className="front-closing" aria-labelledby="foundry-closing-heading">
          <h2 id="foundry-closing-heading">Free to start. Pay only if you grow.</h2>
          <p className="front-closing-copy">
            One account for browser games, 0%-fee human playtesting, inspected marketplace tools,
            and team hubs.
          </p>
          <div className="front-closing-actions">
            <Link className="button large front-hero-primary" to={start}>
              {start.startsWith("/register")
                ? "Create Free Account"
                : start.startsWith("/sign-in/mfa")
                  ? "Complete Sign-In"
                  : "Open Workspace"}{" "}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link className="front-quiet-link" to="/about">
              About Foundry <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>

      <FoundryFooter marketing />
    </div>
  );
}
