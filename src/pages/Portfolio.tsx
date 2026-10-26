import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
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
  Modal,
  Unavailable,
} from "../components/ui";
import { DataState, label, LinkedRecords } from "../components/ExpansionUI";
import { isDemoSite, isDemoMode } from "../services/api";
export function PublicPortfolio({ custom = false }: { custom?: boolean }) {
  const { personId } = useParams(),
    { data } = useApp();
  const state = useExpansion(`portfolio:${personId}:${custom}`, async () =>
    custom
      ? expansionServices.customPortfolio(window.location.hostname)
      : {
          portfolio: (
            await expansionServices.community.list("portfolios", {
              ownerId: personId,
              pageSize: 1,
            })
          ).items[0],
          profile: data.profiles.find((p) => p.id === personId),
        },
  );
  const site = state.data?.portfolio as any,
    profile = state.data?.profile;
  useEffect(() => {
    if (!site || !profile) return;
    document.title = `${profile.name} — ${site.title}`;
    const description = document.querySelector('meta[name="description"]');
    description?.setAttribute("content", site.description || profile.headline);
    void expansionServices.analytics.view("portfolio", site.id).catch(() => {});
  }, [site?.id, profile?.id]);
  if (state.data && !profile) return <Unavailable label="Portfolio" />;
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
        loading={state.loading}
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
                <p>{profile.bio}</p>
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
              <p className="demo-note">Fictional Portfolio · Demo</p>
            )}
          </>
        )}
      </DataState>
    </div>
  );
}
export function Publishing() {
  const person = usePerson()!,
    task = useTask(),
    sites = useExpansion("publishing-sites", () =>
      expansionServices.community.list("portfolios", {
        mine: true,
        pageSize: 10,
      }),
    ),
    account = useExpansion("publishing-account", () =>
      expansionServices.commerce.account(),
    );
  const [workPrompt, setWorkPrompt] = useState(false);
  const [selected, setSelected] = useState(""),
    [domain, setDomain] = useState(""),
    [dns, setDns] = useState<any>();
  const site =
    sites.data?.items.find((s) => s.id === selected) || sites.data?.items[0];
  return (
    <>
      <PageHead
        eyebrow="Professional Portfolio"
        title={isDemoMode ? "Publishing" : "Portfolio Publishing"}
        actions={
          person.portfolio.length ? (
            <Link
              className="button subtle"
              to="/workspace/editor/portfolios/new"
            >
              Create a Portfolio
            </Link>
          ) : (
            <button
              className="button subtle"
              onClick={() => setWorkPrompt(true)}
            >
              Create a Portfolio
            </button>
          )
        }
      />
      {workPrompt && (
        <Modal
          title="Add a Work Sample First"
          onClose={() => setWorkPrompt(false)}
        >
          <p>
            Your portfolio presents work samples from your profile. Add a case
            study, code sample or other example, then choose your portfolio’s
            layout.
          </p>
          <div className="actions">
            <Link
              className="button"
              to={
                "/workspace/settings?tab=portfolio&returnTo=" +
                encodeURIComponent("/workspace/editor/portfolios/new")
              }
            >
              Add Work Sample
            </Link>
            <button
              className="button subtle"
              onClick={() => setWorkPrompt(false)}
            >
              Cancel
            </button>
          </div>
        </Modal>
      )}

      {!account.data?.entitlements.plus && (
        <div className="info-box">
          Preview your own work below. Publishing and custom domains are
          included with Plus. <Link to="/pricing">Plans & Pricing</Link>
        </div>
      )}
      <DataState
        loading={sites.loading}
        error={sites.error}
        retry={() => void sites.refresh()}
      >
        {sites.data && (
          <>
            <div className="portfolio-preview panel">
              <p className="eyebrow">Presentation Preview</p>
              <h2>{person.name}</h2>
              <p>{person.headline}</p>
              {person.portfolio.slice(0, 3).map((w) => (
                <article className="record-row" key={w.id}>
                  <div>
                    <strong>{w.title}</strong>
                    <p>{w.description}</p>
                  </div>
                </article>
              ))}
              {!person.portfolio.length && (
                <Link
                  className="text-link"
                  to={
                    isDemoMode
                      ? "/workspace/settings"
                      : "/workspace/settings?tab=portfolio&returnTo=" +
                        encodeURIComponent("/workspace/publishing")
                  }
                >
                  {isDemoMode ? "Add Portfolio Work" : "Add Work Samples"}
                </Link>
              )}
            </div>
            {site && (
              <section className="panel">
                <Field label="Portfolio">
                  <select
                    value={site.id}
                    onChange={(e) => {
                      setSelected(e.target.value);
                      setDns(undefined);
                    }}
                  >
                    {sites.data.items.map((s) => (
                      <option value={s.id} key={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="actions">
                  <Link
                    className="button subtle"
                    to={`/workspace/editor/portfolios/${site.id}`}
                  >
                    Edit Presentation & Work
                  </Link>
                  <Link className="text-link" to={`/portfolio/${person.id}`}>
                    Open Portfolio
                    <ArrowUpRight size={15} />
                  </Link>
                </div>
                <h2>Custom Domain</h2>
                {isDemoSite && (
                  <p className="demo-note">
                    Demo DNS · No DNS Changes Required
                  </p>
                )}
                <Badge>{label(site.domainState)}</Badge>
                {site.domain && <p>{site.domain}</p>}
                <form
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
                    disabled={task.pending || !account.data?.entitlements.plus}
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
                      disabled={task.pending}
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
            )}
          </>
        )}
      </DataState>
    </>
  );
}
