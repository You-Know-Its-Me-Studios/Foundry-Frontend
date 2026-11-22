import { InlineLoader } from "../components/loading/Loaders";
import { FeatureGate } from "../components/MembershipTools";
import { AccountPage } from "../app/AccountLayout";
import { PageFrame } from "../components/PageFrame";
import "./foundry-workspace.css";
import { WorkSampleMedia } from "../components/ProfileWorkSamples";
import { ConfirmedContributions } from "../components/ConfirmedContributions";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useRouteData } from "../app/data";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { PortfolioDestination } from "../components/PortfolioDestination";
import { PageNavigation } from "../components/PageNavigation";
import { portfolioDestination } from "../services/portfolioDestination";
import { publicRedirect } from "../domain/public-redirect";
import { ArrowUpRight, ArrowRight } from "@phosphor-icons/react";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";

import { Badge, ErrorBox, Field, PageHead, Unavailable } from "../components/ui";
import { DataState, label, LinkedRecords } from "../components/ExpansionUI";

import type { DomainInstructions } from "../domain/expansion";
import type { PortfolioItem } from "../domain/models";
import { addressesProfile, profilePath, portfolioPath } from "../domain/profile-path";
export function PublicPortfolio({ custom = false }: { custom?: boolean }) {
  const navigate = useNavigate();
  const { personId } = useParams(),
    { data } = useApp(),
    { resolvedProfile } = useRouteData();
  const state = useExpansion(`portfolio:${personId}:${custom}`, async () =>
    custom
      ? expansionServices.customPortfolio(window.location.hostname)
      : await (async () => {
          const destination = await portfolioDestination.resolve(personId!);
          return {
            destination,
            portfolio:
              destination.mode === "foundry"
                ? await expansionServices.community.get("portfolios", destination.portfolioId)
                : undefined,
            profile: data.profiles.find(p => addressesProfile(p, personId, resolvedProfile))
          };
        })()
  );
  const site = state.data?.portfolio,
    // Route data may resolve an earlier slug after this page's own fetch has run.
    profile = state.data?.profile || data.profiles.find(p => addressesProfile(p, personId, resolvedProfile)),
    destination = state.data?.destination;
  const destinationTarget = destination
    ? publicRedirect(
        destination.url,
        typeof window === "undefined" ? undefined : window.location.href
      )
    : undefined;
  const destinationMode = destination?.mode;
  const destinationUrl = destination?.url;
  const hasSite = !!site;
  useEffect(() => {
    if (!destinationMode || (destinationMode === "foundry" && hasSite)) return;
    if (!destinationTarget) return;
    if (custom || destinationMode === "external") window.location.replace(destinationTarget);
    else if (destinationUrl !== undefined) navigate(destinationUrl, { replace: true });
  }, [destinationMode, destinationUrl, destinationTarget, hasSite, custom, navigate]);
  const siteId = site?.id;
  const siteDescription = site?.description;
  const profileId = profile?.id;
  const profileHeadline = profile?.headline;
  useEffect(() => {
    if (!siteId || !profileId) return;
    const description = document.querySelector('meta[name="description"]');
    description?.setAttribute("content", siteDescription || profileHeadline || "");
  }, [siteId, siteDescription, profileId, profileHeadline]);
  useEffect(() => {
    if (!siteId || !profileId) return;
    void expansionServices.analytics.view("portfolio", siteId).catch(() => {});
  }, [siteId, profileId]);
  if (state.data && !profile) return <Unavailable label="Portfolio" />;
  if (destination && (destination.mode !== "foundry" || !site))
    return (
      <PageFrame className="portfolio-destination-state">
        <PageHead title="Portfolio Destination" />
        {destinationTarget ? (
          <>
            <p>
              {destination.mode === "external"
                ? "This portfolio opens on an external website."
                : "Continue to the current Foundry destination."}
            </p>
            <a className="button" href={destinationTarget}>
              Open Portfolio Destination <ArrowUpRight size={16} />
            </a>
          </>
        ) : (
          <>
            <p>This portfolio destination is unavailable.</p>
            <Link className="button" to={profilePath(profile!)}>
              View Foundry Profile
            </Link>
          </>
        )}
      </PageFrame>
    );
  if (state.data && (!site || site.publishingActive === false) && !custom)
    return (
      <PageFrame className="portfolio-unpublished-state">
        <PageHead title="Portfolio Not Published" />
        <Link className="button" to={`/people/${personId}`}>
          View Foundry Profile
        </Link>
      </PageFrame>
    );
  return (
    <PageFrame className={`foundry-public-portfolio ${site?.theme || "editorial"}`}>
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {site && profile && (
          <>
            <header className="portfolio-header">
              <p className="eyebrow">{profile.name} · Portfolio</p>
              <h1>{site.title}</h1>
              <p>{site.summary}</p>
              <div className="actions">
                <Link className="button" to={profilePath(profile)}>
                  View Foundry Profile
                  <ArrowRight size={16} />
                </Link>
                {site.contactUrl && (
                  <a
                    className="button subtle"
                    href={site.contactUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Contact
                    <ArrowUpRight size={16} />
                  </a>
                )}
              </div>
            </header>
            <h2>Selected Work</h2>
            <div className="portfolio-work-grid">
              {site.selectedWorkIds
                .map((id: string) => profile.portfolio.find(w => w.id === id))
                .filter((work): work is PortfolioItem => !!work)
                .map(w => (
                  <article className="portfolio-work" key={w.id}>
                    {w.mediaId && <WorkSampleMedia item={w} viewer />}
                    <h3>{w.title}</h3>
                    <p>{w.description}</p>
                    {w.aiContribution && (
                      <details>
                        <summary>AI and Human Contributions</summary>
                        <p>{w.aiContribution}</p>
                        <p>{w.humanContribution}</p>
                        <p>{w.review}</p>
                      </details>
                    )}
                    {w.url && (
                      <a className="text-link" href={w.url} target="_blank" rel="noreferrer">
                        Open Work
                        <ArrowUpRight size={16} />
                      </a>
                    )}
                  </article>
                ))}
            </div>
            <ConfirmedContributions profileId={profile.id} />
            <LinkedRecords
              kind="contributions"
              ownerId={profile.id}
              title="Project Contributions"
            />
            <LinkedRecords
              kind="resources"
              ownerId={profile.id}
              title="Build Breakdowns & Resources"
            />
            {site.demo && <Badge>Sample</Badge>}
          </>
        )}
      </DataState>
    </PageFrame>
  );
}
export function Publishing() {
  return (
    <FeatureGate feature="portfolio-publishing">
      <PortfolioPublishing />
    </FeatureGate>
  );
}
function PortfolioPublishing() {
  const [sitePage, setSitePage] = useState(1);
  const person = usePerson()!,
    task = useTask(),
    sites = useExpansion(`publishing-sites:${sitePage}`, () =>
      expansionServices.community.list("portfolios", {
        mine: true,
        page: sitePage,
        pageSize: 10
      })
    ),
    account = useExpansion("publishing-account", () => expansionServices.commerce.account());
  const [selected, setSelected] = useState(""),
    [domain, setDomain] = useState(""),
    [dns, setDns] = useState<DomainInstructions>();
  const selectedSite = useExpansion(
    `publishing-selected:${selected}`,
    () => expansionServices.community.get("portfolios", selected),
    { enabled: !!selected && !!sites.data && !sites.data.items.some(site => site.id === selected) }
  );
  const site = selected
    ? sites.data?.items.find(s => s.id === selected) || selectedSite.data
    : undefined;
  return (
    <AccountPage
      title="Portfolio Publishing"
      body="Choose one active portfolio destination."
      className="portfolio-publishing"
    >
      <PortfolioDestination
        onSaved={value => {
          setSelected(
            value.selection?.mode === "foundry"
              ? value.selection.portfolioId || ""
              : value.resolved.mode === "foundry"
                ? value.resolved.portfolioId
                : ""
          );
        }}
      />
      {account.data && !account.data.entitlements.portfolioPublishing && (
        <div className="info-box">
          Foundry portfolio publishing and custom domains are included with Plus.{" "}
          <Link to="/pricing">Plans & Pricing</Link>
        </div>
      )}
      <DataState
        loading={sites.loading}
        hasData={sites.data !== undefined}
        error={sites.error}
        retry={() => void sites.refresh()}
      >
        {sites.data && (
          <>
            {sites.data.total > 0 && (
              <section className="panel">
                <Field label="Saved Foundry Presentation">
                  <select
                    value={selected}
                    onChange={e => {
                      setSelected(e.target.value);
                      setDns(undefined);
                    }}
                  >
                    <option value="">Choose a Saved Presentation to Manage</option>
                    {site && !sites.data.items.some(item => item.id === site.id) && (
                      <option value={site.id}>{site.title}</option>
                    )}
                    {sites.data.items.map(s => (
                      <option value={s.id} key={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </Field>
                {!selected && (
                  <p className="small muted">
                    Saved drafts and previous presentations remain available here. Selecting one to
                    manage does not change your active portfolio destination.
                  </p>
                )}
              </section>
            )}
            {site && (
              <>
                <section className="portfolio-preview panel">
                  <p className="eyebrow">Saved Presentation Preview</p>
                  <h2>{site.title}</h2>
                  {site.summary && <p>{site.summary}</p>}
                  {site.description && <p className="preserve-lines">{site.description}</p>}
                  {site.selectedWorkIds
                    .map(id => person.portfolio.find(work => work.id === id))
                    .filter(work => !!work)
                    .map(work => (
                      <article className="record-row" key={work.id}>
                        <div>
                          <strong>{work.title}</strong>
                          <p>{work.description}</p>
                        </div>
                      </article>
                    ))}
                  {!site.selectedWorkIds.length && (
                    <p className="small muted">This saved presentation has no selected work.</p>
                  )}
                </section>
                <section className="panel">
                  {site.historical && (
                    <p className="info-box">
                      This saved presentation is part of your history. It is not your active
                      portfolio destination. Use the destination selector above to make an explicit
                      choice.
                    </p>
                  )}
                  {site.demo && <Badge>Sample</Badge>}
                  <div className="actions">
                    <Link className="button subtle" to={`/workspace/portfolio/${site.id}`}>
                      Edit Presentation & Work
                    </Link>
                    <Link
                      className="text-link"
                      to={
                        site.isActiveDestination
                          ? portfolioPath(person)
                          : `/community/portfolios/${site.id}`
                      }
                    >
                      {site.isActiveDestination
                        ? "Open Active Portfolio"
                        : "Open Saved Presentation"}
                      <ArrowUpRight size={15} />
                    </Link>
                  </div>
                  <h2>Custom Domain</h2>
                  {!site.isActiveDestination && (
                    <p className="small muted">
                      Select this Foundry presentation as your active destination before starting or
                      verifying a domain. Existing domain records remain available to inspect or
                      disconnect.
                    </p>
                  )}

                  <Badge>{label(site.domainState)}</Badge>
                  {site.domain && <p>{site.domain}</p>}
                  <form
                    className="form-stack"
                    onSubmit={e => {
                      e.preventDefault();
                      void task.run(async () => {
                        setDns(await expansionServices.domains.claim(site.id, domain));
                        await sites.refresh();
                      });
                    }}
                  >
                    <Field label="Domain You Own">
                      <input
                        value={domain}
                        onChange={e => setDomain(e.target.value)}
                        placeholder="portfolio.example.com"
                        required
                      />
                    </Field>
                    <button
                      className="button subtle"
                      disabled={task.pending || !site.isActiveDestination}
                    >
                      Start Ownership Check
                    </button>
                  </form>
                  {(dns || site.domainToken) && (
                    <div className="dns-records">
                      <h3>DNS Records</h3>
                      <dl>
                        <dt>TXT Name</dt>
                        <dd>{dns?.txtName || `_foundry.${site.domain}`}</dd>
                        <dt>TXT Value</dt>
                        <dd>
                          <code>{dns?.txtValue || `foundry-verification=${site.domainToken}`}</code>
                        </dd>
                        <dt>CNAME Target</dt>
                        <dd>{dns?.cname || "Hosting target awaiting configuration"}</dd>
                      </dl>
                      <button
                        className="button"
                        disabled={task.pending || !site.isActiveDestination}
                        onClick={() =>
                          void task.run(async () => {
                            await expansionServices.domains.verify(site.id);
                            await sites.refresh();
                          })
                        }
                      >
                        {"Verify Domain"}
                      </button>
                    </div>
                  )}
                  {site.domain && (
                    <button
                      className="text-link"
                      disabled={task.pending}
                      onClick={() =>
                        void task.run(async () => {
                          await expansionServices.domains.disconnect(site.id);
                          setDns(undefined);
                          await sites.refresh();
                        })
                      }
                    >
                      Disconnect Domain
                    </button>
                  )}
                  <ErrorBox error={task.error} />
                </section>
              </>
            )}
            <ErrorBox error={selectedSite.error} retry={() => void selectedSite.refresh()} />
            {selectedSite.loading && <InlineLoader label="Loading Saved Presentation…" />}
            <PageNavigation
              page={sites.data.page}
              pageSize={sites.data.pageSize}
              total={sites.data.total}
              pending={sites.loading}
              onPage={setSitePage}
              label="Saved Foundry Presentation Pages"
            />
          </>
        )}
      </DataState>
    </AccountPage>
  );
}
