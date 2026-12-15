import { ArrowRight } from "@/components/icons";
import { PublicWorkMedia } from "../components/PublicWorkMedia";
import { PageFrame } from "../components/PageFrame";
import "./foundry-workspace.css";
import "./foundry-settings.css";
import { useEffect, useState } from "react";
import {
  connectionRecovery,
  isRequestCancelled,
  subscribeRecoveryRetry
} from "../services/connection";
import { HttpExpansion } from "../services/expansion";
import type { Profile } from "../domain/models";
import type { PortfolioSite } from "../domain/expansion";
import type { PortfolioResolution } from "../services/portfolioDestination";
import { publicRedirect } from "../domain/public-redirect";
import { brandedTitle } from "../domain/page-title";
import { Badge, ErrorBox } from "../components/ui";
import { PageLoader } from "../components/loading/Loaders";
import {
  PortfolioHireMeSection,
  PortfolioNdaGate,
  usePublicPortfolioExtras
} from "../components/PublicPortfolioExtras";
import { profilePath } from "../domain/profile-path";

// Custom domains do not initialize the Foundry session or call private APIs.
export function CustomPortfolio() {
  const [data, setData] = useState<{
      portfolio?: PortfolioSite;
      profile: Profile;
      destination?: PortfolioResolution;
    }>(),
    [error, setError] = useState<Error>(),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError(undefined);
    new HttpExpansion()
      .customPortfolio(window.location.hostname, controller.signal)
      .then(r => {
        if (!controller.signal.aborted) setData(r);
      })
      .catch(e => {
        if (!controller.signal.aborted && !isRequestCancelled(e)) setError(e);
      });
    return () => {
      controller.abort();
    };
  }, [retry]);
  useEffect(() => subscribeRecoveryRetry(() => setRetry(n => n + 1)), []);
  useEffect(() => {
    if (!data?.portfolio) return;
    document.title = brandedTitle(`${data.profile.name} · ${data.portfolio.title}`);
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", data.portfolio.description || data.profile.headline);
  }, [data]);
  useEffect(() => {
    if (error) document.title = brandedTitle("Portfolio Unavailable");
  }, [error]);
  const site = data?.portfolio,
    person = data?.profile;
  const { extras, loaded: extrasLoaded, unlock, unlocking, unlockError } = usePublicPortfolioExtras(site?.id);
  const target =
    data?.destination && !site
      ? publicRedirect(data.destination.url, window.location.href)
      : undefined;
  useEffect(() => {
    if (target) window.location.replace(target);
  }, [target]);
  return (
    <div className="app-content" data-application="foundry" data-layout="detail">
      <main id="main" className="custom-portfolio-root">
        <PageFrame className={`foundry-public-portfolio ${site?.theme || "editorial"}`}>
          {error ? (
            <>
              <h1>Portfolio Unavailable</h1>
              <ErrorBox error={error} />
              <button
                className="button subtle"
                onClick={() => {
                  if (!connectionRecovery.retry()) setRetry(n => n + 1);
                }}
              >
                Retry
              </button>
            </>
          ) : data?.destination && !site ? (
            <>
              <h1>Portfolio Destination</h1>
              {target ? (
                <>
                  <p>Continue to the current portfolio.</p>
                  <a className="button" href={target}>
                    Open Portfolio
                  </a>
                </>
              ) : (
                <>
                  <p>This portfolio is unavailable.</p>
                  <a className="button" href="https://joinfoundry.xyz">
                    Foundry Home
                  </a>
                </>
              )}
            </>
          ) : !site || !person ? (
            <PageLoader label="Loading Portfolio…" />
          ) : (
            <>
              <header className="portfolio-header">
                <p className="eyebrow">{person.name} · Portfolio</p>
                <h1>{site.title}</h1>
                <p>{site.summary}</p>
                {site.demo && <Badge>Sample</Badge>}
                <div className="actions">
                  {site.contactUrl && (
                    <a
                      className="button subtle small"
                      href={site.contactUrl}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Contact
                    </a>
                  )}
                  {!extras.hideFoundryBranding && (
                    <a
                      className="text-link small"
                      href={`https://joinfoundry.xyz${profilePath(person)}`}
                    >
                      View Foundry Profile
                      <ArrowRight size={16} />
                    </a>
                  )}
                </div>
              </header>
              {!extrasLoaded ? (
                <PageLoader label="Loading Portfolio…" />
              ) : extras.ndaEnabled && !extras.ndaUnlocked ? (
                <PortfolioNdaGate
                  hint={extras.ndaHint}
                  onUnlock={unlock}
                  pending={unlocking}
                  error={unlockError}
                />
              ) : (
                <>
                  <h2>Selected Work</h2>
                  <div className="portfolio-work-grid">
                    {site.selectedWorkIds
                      .map(id => person.portfolio.find(w => w.id === id))
                      .filter(w => !!w)
                      .map(w => (
                        <article key={w.id} className="portfolio-work">
                          {w.mediaId && <PublicWorkMedia mediaId={w.mediaId} title={w.title} />}
                          <h3>{w.title}</h3>
                          <p>{w.description}</p>
                          {w.url && (
                            <a className="text-link" href={w.url} rel="noreferrer" target="_blank">
                              Open Work
                            </a>
                          )}
                          {w.aiContribution && (
                            <div className="portfolio-work-ai">
                              <h4>AI and Human Contributions</h4>
                              <p>{w.aiContribution}</p>
                              {w.humanContribution && <p>{w.humanContribution}</p>}
                              {w.review && <p>{w.review}</p>}
                            </div>
                          )}
                        </article>
                      ))}
                  </div>
                </>
              )}
              {extras.hireMeEnabled && (
                <PortfolioHireMeSection
                  portfolioId={site.id}
                  headline={extras.hireMeHeadline}
                  availability={extras.hireMeAvailability}
                  minBudget={extras.hireMeMinBudget}
                />
              )}
              {extrasLoaded && !extras.hideFoundryBranding && (
                <footer style={{ marginTop: 40, paddingTop: 20, display: "flex", justifyContent: "center" }}>
                  <a
                    href="https://joinfoundry.xyz/register"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "9px 16px",
                      borderRadius: 999,
                      border: "1px solid var(--foundry-line, var(--line))",
                      background: "var(--foundry-panel, var(--panel))",
                      color: "var(--muted)",
                      fontSize: 13,
                      fontWeight: 600,
                      textDecoration: "none"
                    }}
                  >
                    <span>Built with Foundry · Create yours free</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </a>
                </footer>
              )}
            </>
          )}
        </PageFrame>
      </main>
    </div>
  );
}
