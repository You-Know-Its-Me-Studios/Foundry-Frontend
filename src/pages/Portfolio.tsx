import { WorkSampleMedia } from "../components/ProfileFeatures";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { PortfolioDestination } from "../components/PortfolioDestination";
import { PageNavigation } from "../components/PageNavigation";
import { portfolioDestination } from "../services/portfolioDestination";
import { publicRedirect } from "../domain/public-redirect";
import { ArrowUpRight, ArrowRight } from "@phosphor-icons/react";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import { PersonDetail } from "./Details";
import {
  Avatar,
  Badge,
  ErrorBox,
  Field,
  PageHead,
  Pending,
  Unavailable,
} from "../components/ui";
import { DataState, label, LinkedRecords } from "../components/ExpansionUI";
import { isDemoSite, isDemoMode } from "../services/api";
export function PublicPortfolio({ custom = false }: { custom?: boolean }) {
  const navigate = useNavigate();
  const { personId } = useParams(),
    { data } = useApp();
  const state = useExpansion(`portfolio:${personId}:${custom}`, async () =>
    custom
      ? expansionServices.customPortfolio(window.location.hostname)
      : await (async () => {
          const destination = await portfolioDestination.resolve(personId!);
          return { destination, portfolio: destination.mode === "foundry" ? await expansionServices.community.get("portfolios", destination.portfolioId) : undefined, profile: data.profiles.find((p) => p.id === personId) };
        })(),
  );
  const site = state.data?.portfolio as any,
    profile = state.data?.profile,
    destination = state.data?.destination;
  const destinationTarget = destination ? publicRedirect(destination.url, typeof window === "undefined" ? undefined : window.location.href) : undefined;
  useEffect(() => {
    if (!destination || destination.mode === "foundry" && site) return;
    if (!destinationTarget) return;
    if (custom || destination.mode === "external") window.location.replace(destinationTarget);
    else navigate(destination.url, { replace: true });
  }, [destination?.mode, destination?.url, destinationTarget, !!site, custom, navigate]);
  useEffect(() => {
    if (!site || !profile) return;
    const description = document.querySelector('meta[name="description"]');
    description?.setAttribute("content", site.description || profile.headline);
    void expansionServices.analytics.view("portfolio", site.id).catch(() => {});
  }, [site?.id, profile?.id]);
  if (state.data && !profile) return <Unavailable label="Portfolio" />;
  if (destination && (destination.mode !== "foundry" || !site)) return <div className="container section narrow"><PageHead title="Portfolio Destination" />{destinationTarget ? <><p>{destination.mode === "external" ? "This portfolio opens on an external website." : "Continue to the current Foundry destination."}</p><a className="button" href={destinationTarget}>Open Portfolio Destination <ArrowUpRight size={16} /></a></> : <><p>This portfolio destination is unavailable.</p><Link className="button" to={`/people/${profile!.id}`}>View Foundry Profile</Link></>}</div>;
  if (state.data && (!site || site.publishingActive === false) && !custom)
    return isDemoMode ? (
      <PersonDetail />
    ) : (
      <div className="container section narrow">
        <PageHead title="Portfolio Not Published" />
        <Link className="button" to={`/people/${personId}`}>
          View Foundry Profile
        </Link>
      </div>
    );
  return (
    <div
      className={`container section public-portfolio ${site?.theme || "editorial"}`}
    >
      <DataState
        loading={state.loading} hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {site && profile && (
          <>
            <header className="portfolio-header">
              <Avatar person={profile} size="large" />
              <div>
                <p className="eyebrow">{profile.headline}</p>
                <h1>{profile.name}</h1>
                <p>{site.summary}</p>
                <div className="actions">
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
                  <Link className="text-link" to={`/people/${profile.id}`}>
                    Foundry Profile
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            </header>
            <h2>Selected Work</h2>
            <div className="portfolio-work-grid">
              {site.selectedWorkIds
                .map((id: string) =>
                  profile.portfolio.find((w: any) => w.id === id),
                )
                .filter(Boolean)
                .map((w: any) => (
                  <article className="portfolio-work" key={w.id}>
                    {w.mediaId && <WorkSampleMedia item={w} />}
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
                      <a
                        className="text-link"
                        href={w.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open Work
                        <ArrowUpRight size={16} />
                      </a>
                    )}
                  </article>
                ))}
            </div>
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
            {site.demo && (
              <Badge>Demo</Badge>
            )}
          </>
        )}
      </DataState>
    </div>
  );
}
export function Publishing() {
  const [sitePage, setSitePage] = useState(1);
  const person = usePerson()!,
    task = useTask(),
    sites = useExpansion(`publishing-sites:${sitePage}`, () =>
      expansionServices.community.list("portfolios", {
        mine: true,
        page: sitePage,
        pageSize: 10,
      }),
    ),
    account = useExpansion("publishing-account", () =>
      expansionServices.commerce.account(),
    );
  const [selected, setSelected] = useState(""),
    [domain, setDomain] = useState(""),
    [dns, setDns] = useState<any>();
  const selectedSite = useExpansion(`publishing-selected:${selected}`, () => expansionServices.community.get("portfolios", selected), { enabled: !!selected && !!sites.data && !sites.data.items.some(site => site.id === selected) });
  const site = selected ? sites.data?.items.find((s) => s.id === selected) || selectedSite.data : undefined;
  return (
    <>
      <PageHead
        variant="operational"
        eyebrow="Professional Portfolio"
        title={isDemoMode ? "Publishing" : "Portfolio Publishing"}
      />
      <PortfolioDestination onSaved={value => { setSelected(value.selection?.mode === "foundry" ? value.selection.portfolioId || "" : value.resolved.mode === "foundry" ? value.resolved.portfolioId : ""); }} />
      {account.data && !account.data.entitlements.portfolioPublishing && (
        <div className="info-box">
          Foundry portfolio publishing and custom domains are
          included with Plus. <Link to="/pricing">Plans & Pricing</Link>
        </div>
      )}
      <DataState
        loading={sites.loading} hasData={sites.data !== undefined}
        error={sites.error}
        retry={() => void sites.refresh()}
      >
        {sites.data && (
          <>
            {sites.data.total > 0 && <section className="panel">
                <Field label="Saved Foundry Presentation">
                  <select
                    value={selected}
                    onChange={(e) => {
                      setSelected(e.target.value);
                      setDns(undefined);
                    }}
                  >
                    <option value="">Choose a Saved Presentation to Manage</option>
                    {site && !sites.data.items.some(item => item.id === site.id) && <option value={site.id}>{site.title}</option>}
                    {sites.data.items.map((s) => (
                      <option value={s.id} key={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </Field>
                {!selected && <p className="small muted">Retained drafts and historical presentations remain available here. Selecting one to manage does not change your active portfolio destination.</p>}
              </section>}
            {site && (
              <>
              <section className="portfolio-preview panel">
                <p className="eyebrow">Saved Presentation Preview</p>
                <h2>{site.title}</h2>
                {site.summary && <p>{site.summary}</p>}
                {site.description && <p className="preserve-lines">{site.description}</p>}
                {site.selectedWorkIds.map(id => person.portfolio.find(work => work.id === id)).filter(work => !!work).map(work => <article className="record-row" key={work.id}><div><strong>{work.title}</strong><p>{work.description}</p></div></article>)}
                {!site.selectedWorkIds.length && <p className="small muted">This saved presentation has no selected work.</p>}
              </section>
              <section className="panel">
                {site.historical && <p className="info-box">This retained presentation is part of your history. It is not your active portfolio destination. Use the destination selector above to make an explicit choice.</p>}
                {site.demo && <Badge>Demo</Badge>}
                <div className="actions">
                  <Link
                    className="button subtle"
                    to={`/workspace/portfolio/${site.id}`}
                  >
                    Edit Presentation & Work
                  </Link>
                  <Link className="text-link" to={site.isActiveDestination ? `/portfolio/${person.id}` : `/community/portfolios/${site.id}`}>
                    {site.isActiveDestination ? "Open Active Portfolio" : "Open Retained Presentation Record"}
                    <ArrowUpRight size={15} />
                  </Link>
                </div>
                <h2>Custom Domain</h2>
                {!site.isActiveDestination && <p className="small muted">Select this Foundry presentation as your active destination before starting or verifying a domain. Existing domain records remain available to inspect or disconnect.</p>}
                {isDemoSite && (
                  <p className="demo-note">
                    Demo DNS · No DNS Changes Required
                  </p>
                )}
                <Badge>{label(site.domainState)}</Badge>
                {site.domain && <p>{site.domain}</p>}
                <form
                  className="form-stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void task.run(async () => {
                      setDns(
                        await expansionServices.domains.claim(site.id, domain),
                      );
                      await sites.refresh();
                    });
                  }}
                >
                  <Field label="Domain You Own">
                    <input
                      value={domain}
                      onChange={(e) => setDomain(e.target.value)}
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
                {(dns || (site as any).domainToken) && (
                  <div className="dns-records">
                    <h3>DNS Records</h3>
                    <dl>
                      <dt>TXT Name</dt>
                      <dd>{dns?.txtName || `_foundry.${site.domain}`}</dd>
                      <dt>TXT Value</dt>
                      <dd>
                        <code>
                          {dns?.txtValue ||
                            `foundry-verification=${(site as any).domainToken}`}
                        </code>
                      </dd>
                      <dt>CNAME Target</dt>
                      <dd>{dns?.cname || "joinfoundry-xyz.netlify.app"}</dd>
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
                      {isDemoSite
                        ? "Simulate Domain Verification"
                        : "Verify Domain"}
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
            {selectedSite.loading && <Pending label="Loading Saved Presentation…" />}
            <PageNavigation page={sites.data.page} pageSize={sites.data.pageSize} total={sites.data.total} pending={sites.loading} onPage={setSitePage} label="Saved Foundry Presentation Pages" />
          </>
        )}
      </DataState>
    </>
  );
}
