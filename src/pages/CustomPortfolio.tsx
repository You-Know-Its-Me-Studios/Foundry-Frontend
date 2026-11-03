import { useEffect, useState } from "react";
import {
  connectionRecovery,
  isRequestCancelled,
  subscribeRecoveryRetry,
} from "../services/connection";
import { HttpExpansion } from "../services/expansion";
import type { Profile } from "../domain/models";
import type { PortfolioSite } from "../domain/expansion";
import type { PortfolioResolution } from "../services/portfolioDestination";
import { publicRedirect } from "../domain/public-redirect";
import { brandedTitle } from "../domain/page-title";
import { Avatar, Badge, ErrorBox } from "../components/ui";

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
      .then((r) => {
        if (!controller.signal.aborted) setData(r);
      })
      .catch((e) => {
        if (!controller.signal.aborted && !isRequestCancelled(e)) setError(e);
      });
    return () => {
      controller.abort();
    };
  }, [retry]);
  useEffect(() => subscribeRecoveryRetry(() => setRetry((n) => n + 1)), []);
  useEffect(() => {
    if (!data?.portfolio) return;
    document.title = brandedTitle(`${data.profile.name} — ${data.portfolio.title}`);
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        "content",
        data.portfolio.description || data.profile.headline,
      );
  }, [data]);
  useEffect(() => { if (error) document.title = brandedTitle("Portfolio Unavailable"); }, [error]);
  const site = data?.portfolio,
    person = data?.profile;
  const target = data?.destination && !site ? publicRedirect(data.destination.url, window.location.href) : undefined;
  useEffect(() => { if (target) window.location.replace(target); }, [target]);
  return (
    <main
      className={`container section public-portfolio ${site?.theme || "editorial"}`}
    >
      {error ? (
        <>
          <h1>Portfolio Unavailable</h1>
          <ErrorBox error={error} />
          <button
            className="button subtle"
            onClick={() => {
              if (!connectionRecovery.retry()) setRetry((n) => n + 1);
            }}
          >
            Retry
          </button>
        </>
      ) : data?.destination && !site ? (
        <><h1>Portfolio Destination</h1>{target ? <><p>Continue to the current portfolio destination.</p><a className="button" href={target}>Open Portfolio Destination</a></> : <><p>This portfolio destination is unavailable.</p><a className="button" href="https://joinfoundry.xyz">Foundry Home</a></>}</>
      ) : !site || !person ? (
        <p role="status">Loading Portfolio…</p>
      ) : (
        <>
          <header className="portfolio-header">
            <Avatar person={person} size="large" />
            <div>
              <p className="eyebrow">{person.headline}</p>
              <h1>{person.name}</h1>
              {site.demo && <Badge>Demo</Badge>}
              <p>{person.bio}</p>
              <div className="actions">
                {site.contactUrl && (
                  <a
                    className="button subtle"
                    href={site.contactUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    Contact
                  </a>
                )}
                <a
                  className="text-link"
                  href={`https://joinfoundry.xyz/people/${person.id}`}
                >
                  Foundry Profile
                </a>
              </div>
            </div>
          </header>
          <h2>Selected Work</h2>
          <div className="portfolio-work-grid">
            {site.selectedWorkIds
              .map((id) => person.portfolio.find((w) => w.id === id))
              .filter((w) => !!w)
              .map((w) => (
                <article key={w.id} className="portfolio-work">
                  <h3>{w.title}</h3>
                  <p>{w.description}</p>
                  {w.url && (
                    <a
                      className="text-link"
                      href={w.url}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Open Work
                    </a>
                  )}
                  {w.aiContribution && (
                    <details>
                      <summary>AI and Human Contributions</summary>
                      <p>{w.aiContribution}</p>
                      <p>{w.humanContribution}</p>
                      <p>{w.review}</p>
                    </details>
                  )}
                </article>
              ))}
          </div>
        </>
      )}
    </main>
  );
}
