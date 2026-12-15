import { InlineLoader } from "../components/loading/Loaders";
import { UpgradeLink, useMembership } from "../components/MembershipTools";
import { PresenceHubBar } from "../components/PresenceHubBar";
import { AccountPage } from "../app/AccountLayout";
import { PageFrame } from "../components/PageFrame";
import "./foundry-workspace.css";
import "./foundry-settings.css";
import "../styles/toolkit-primitives.css";
import { request } from "../services/api";
import { WorkSampleMedia } from "../components/ProfileWorkSamples";
import { ConfirmedContributions } from "../components/ConfirmedContributions";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useRouteData } from "../app/data";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { PortfolioDestination } from "../components/PortfolioDestination";
import {
  PortfolioHireMeSection,
  PortfolioNdaGate,
  usePublicPortfolioExtras
} from "../components/PublicPortfolioExtras";
import { PageNavigation } from "../components/PageNavigation";
import { portfolioDestination } from "../services/portfolioDestination";
import { publicRedirect } from "../domain/public-redirect";
import { ArrowUpRight, ArrowRight, Check, IdentificationCard } from "@/components/icons";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";

import { Badge, ErrorBox, Field, PageHead, Unavailable } from "../components/ui";
import { DataState, label, LinkedRecords } from "../components/ExpansionUI";

import type { DomainInstructions } from "../domain/expansion";
import { ServiceError, type PortfolioItem } from "../domain/models";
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
  const { extras, loaded: extrasLoaded, unlock, unlocking, unlockError } = usePublicPortfolioExtras(siteId);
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
                : "Continue to this Foundry portfolio."}
            </p>
            <a className="button" href={destinationTarget}>
              Open Portfolio <ArrowUpRight size={16} />
            </a>
          </>
        ) : (
          <>
            <p>This portfolio is unavailable.</p>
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
                {site.contactUrl && (
                  <a
                    className="button subtle small"
                    href={site.contactUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Contact
                    <ArrowUpRight size={16} />
                  </a>
                )}
                {!extras.hideFoundryBranding && (
                  <Link className="text-link small" to={profilePath(profile)}>
                    View Foundry Profile
                    <ArrowRight size={16} />
                  </Link>
                )}
              </div>
            </header>
            {!extrasLoaded ? (
              <InlineLoader label="Loading portfolio…" />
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
                    .map((id: string) => profile.portfolio.find(w => w.id === id))
                    .filter((work): work is PortfolioItem => !!work)
                    .map(w => (
                      <article className="portfolio-work" key={w.id}>
                        {w.mediaId && <WorkSampleMedia item={w} viewer />}
                        <h3>{w.title}</h3>
                        <p>{w.description}</p>
                        {w.aiContribution && (
                          <div className="portfolio-work-ai">
                            <h4>AI and Human Contributions</h4>
                            <p>{w.aiContribution}</p>
                            {w.humanContribution && <p>{w.humanContribution}</p>}
                            {w.review && <p>{w.review}</p>}
                          </div>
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
            {site.demo && <Badge>Sample</Badge>}
          </>
        )}
      </DataState>
    </PageFrame>
  );
}
export function Publishing() {
  return <PortfolioPublishing />;
}

function VerifiedTrustBadgeBanner() {
  const [status, setStatus] = useState<{
    entitled: boolean;
    identityVerified: boolean;
    badgeActive: boolean;
  } | null>(null);

  useEffect(() => {
    Promise.resolve(
      request<{ entitled: boolean; identityVerified: boolean; badgeActive: boolean }>(
        "/member-tools/verified-badge"
      )
    )
      .then(r => {
        if (r && typeof r.badgeActive === "boolean") setStatus(r);
      })
      .catch(() => undefined);
  }, []);

  if (!status) return null;

  return (
    <section className="panel toolkit-card" style={{ marginBottom: 16 }}>
      <div className="toolkit-card-head">
        <div>
          <h2>Identity Verification (Free)</h2>
          <p className="toolkit-card-sub">
            {status.badgeActive
              ? "Your free Verified Proofline badge is live across your profile, storefront, products, and Glint games."
              : "Verify your identity once for free to display a Verified badge across your profile, storefront, products, and Glint games. Verification cannot be bought."}
          </p>
        </div>
        <div className="toolkit-row-actions">
          <Badge tone={status.badgeActive ? "active" : "neutral"}>
            {status.badgeActive ? "Verified" : "Unverified"}
          </Badge>
          {!status.badgeActive && (
            <Link className="button subtle small" to="/workspace/security#identity">
              Verify Identity (Free)
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

type PortfolioLead = {
  id: string;
  senderName: string;
  senderEmail: string;
  company: string;
  budget: string;
  message: string;
  status: string;
  createdAt: string;
};

function PortfolioExtrasPanel({
  portfolioId,
  portfolioTitle
}: {
  portfolioId: string;
  portfolioTitle: string;
}) {
  const { toast } = useApp();
  const task = useTask();
  const membership = useMembership();
  const features = membership.data?.features || {};
  const [hasNdaPasscode, setHasNdaPasscode] = useState(false);
  const [leads, setLeads] = useState<PortfolioLead[]>([]);
  const [extras, setExtras] = useState({
    hideFoundryBranding: false,
    ndaEnabled: false,
    ndaHint: "",
    ndaPasscode: "",
    hireMeEnabled: false,
    hireMeHeadline: "Available for select work",
    hireMeAvailability: "",
    hireMeMinBudget: ""
  });

  useEffect(() => {
    if (!portfolioId) return;
    request<{
      hideFoundryBranding: boolean;
      ndaEnabled: boolean;
      ndaHint: string;
      hasPasscode: boolean;
      hireMeEnabled: boolean;
      hireMeHeadline: string;
      hireMeAvailability: string;
      hireMeMinBudget: string;
    }>(`/member-tools/portfolios/${encodeURIComponent(portfolioId)}/extras`)
      .then(r => {
        setHasNdaPasscode(Boolean(r.hasPasscode));
        setExtras({
          hideFoundryBranding: Boolean(r.hideFoundryBranding),
          ndaEnabled: Boolean(r.ndaEnabled),
          ndaHint: r.ndaHint || "",
          ndaPasscode: "",
          hireMeEnabled: Boolean(r.hireMeEnabled),
          hireMeHeadline: r.hireMeHeadline || "Available for select work",
          hireMeAvailability: r.hireMeAvailability || "",
          hireMeMinBudget: r.hireMeMinBudget || ""
        });
      })
      .catch(() => undefined);
    request<{ items: PortfolioLead[] }>("/member-tools/portfolio-leads")
      .then(r => setLeads(r.items || []))
      .catch(() => undefined);
  }, [portfolioId]);

  return (
    <section className="panel toolkit-card" style={{ marginTop: 20 }}>
      <div className="toolkit-card-head">
        <div>
          <h2>White-Label, NDA Vault &amp; Hire Me Leads</h2>
          <p className="toolkit-card-sub">
            Configure visitor access, branding, and client inquiry capture for{" "}
            <strong>{portfolioTitle}</strong>. Included in Creator Suite and Foundry Complete.
          </p>
        </div>
        <div className="toolkit-row-actions">
          {!features["white-label-portfolio"] && <UpgradeLink feature="white-label-portfolio" />}
        </div>
      </div>

      <label className="toolkit-check-line">
        <input
          type="checkbox"
          checked={extras.hideFoundryBranding}
          onChange={e => setExtras(p => ({ ...p, hideFoundryBranding: e.target.checked }))}
        />
        Hide Foundry footer branding (White-Label)
      </label>

      <label className="toolkit-check-line">
        <input
          type="checkbox"
          checked={extras.ndaEnabled}
          onChange={e => setExtras(p => ({ ...p, ndaEnabled: e.target.checked }))}
        />
        Protect portfolio behind an NDA Vault passcode
      </label>

      {extras.ndaEnabled && (
        <div className="toolkit-grid-2">
          <Field
            label={hasNdaPasscode ? "New Passcode (optional)" : "Vault Passcode (min 4 chars)"}
          >
            <input
              type="password"
              value={extras.ndaPasscode}
              onChange={e => setExtras(p => ({ ...p, ndaPasscode: e.target.value }))}
              placeholder={hasNdaPasscode ? "Leave blank to keep current" : "Enter passcode"}
            />
          </Field>
          <Field label="Public Hint for Recruiters">
            <input
              value={extras.ndaHint}
              onChange={e => setExtras(p => ({ ...p, ndaHint: e.target.value }))}
              placeholder="Email me for the NDA key"
            />
          </Field>
        </div>
      )}

      <label className="toolkit-check-line">
        <input
          type="checkbox"
          checked={extras.hireMeEnabled}
          onChange={e => setExtras(p => ({ ...p, hireMeEnabled: e.target.checked }))}
        />
        Enable built-in &quot;Hire Me&quot; client inquiry form
      </label>

      {extras.hireMeEnabled && (
        <div className="toolkit-grid-2">
          <Field label="Lead Form Headline">
            <input
              value={extras.hireMeHeadline}
              onChange={e => setExtras(p => ({ ...p, hireMeHeadline: e.target.value }))}
            />
          </Field>
          <Field label="Availability &amp; Typical Budget">
            <input
              value={extras.hireMeAvailability}
              onChange={e => setExtras(p => ({ ...p, hireMeAvailability: e.target.value }))}
              placeholder="Open Q1 · Projects from $2k+"
            />
          </Field>
        </div>
      )}

      <ErrorBox error={task.error} />
      <div className="toolkit-actions">
        <button
          type="button"
          className="button small"
          disabled={task.pending || !portfolioId}
          onClick={() =>
            void task.run(async () => {
              const saved = await request<{ hasPasscode?: boolean }>(
                `/member-tools/portfolios/${encodeURIComponent(portfolioId)}/extras`,
                "PUT",
                {
                  hideFoundryBranding: extras.hideFoundryBranding,
                  ndaEnabled: extras.ndaEnabled,
                  ndaHint: extras.ndaHint,
                  ...(extras.ndaPasscode ? { ndaPasscode: extras.ndaPasscode } : {}),
                  hireMeEnabled: extras.hireMeEnabled,
                  hireMeHeadline: extras.hireMeHeadline,
                  hireMeAvailability: extras.hireMeAvailability,
                  hireMeMinBudget: extras.hireMeMinBudget
                }
              );
              setHasNdaPasscode(Boolean(saved.hasPasscode || extras.ndaPasscode));
              setExtras(p => ({ ...p, ndaPasscode: "" }));
              toast?.("Portfolio white-label, NDA & Hire Me settings saved.");
            })
          }
        >
          Save Portfolio Access &amp; Branding
        </button>
      </div>
      {leads.length > 0 && (
        <div className="toolkit-divider" style={{ marginTop: 16 }}>
          <strong style={{ fontSize: 14 }}>Hire Me Lead Inbox ({leads.length})</strong>
          <div className="toolkit-list" style={{ marginTop: 8 }}>
            {leads.map(lead => (
              <div key={lead.id} className="toolkit-row">
                <div className="toolkit-row-main">
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <strong>{lead.senderName}</strong>
                    <span className="muted" style={{ fontSize: 13 }}>
                      {lead.senderEmail}
                    </span>
                    {lead.company && <Badge>{lead.company}</Badge>}
                    {lead.budget && <Badge>{lead.budget}</Badge>}
                    <Badge>{lead.status}</Badge>
                  </div>
                  <p style={{ margin: "6px 0 0", fontSize: 14 }}>{lead.message}</p>
                </div>
                {lead.status !== "replied" && (
                  <div className="toolkit-row-actions">
                    <button
                      type="button"
                      className="button subtle small"
                      disabled={task.pending}
                      onClick={() =>
                        void task.run(async () => {
                          await request(`/member-tools/portfolio-leads/${lead.id}`, "PATCH", {
                            status: "replied"
                          });
                          setLeads(prev =>
                            prev.map(l => (l.id === lead.id ? { ...l, status: "replied" } : l))
                          );
                          toast?.("Lead marked as replied.");
                        })
                      }
                    >
                      Mark Replied
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
function PortfolioPublishing() {
  const [sitePage, setSitePage] = useState(1);
  const [destinationTotal, setDestinationTotal] = useState<number>();
  const person = usePerson()!,
    task = useTask(),
    account = useExpansion("publishing-account", () => expansionServices.commerce.account()),
    canPublishPortfolio = Boolean(account.data?.entitlements.portfolioPublishing),
    shouldLoadSites = canPublishPortfolio || (destinationTotal !== undefined && destinationTotal > 0),
    sites = useExpansion(
      `publishing-sites:${sitePage}`,
      () =>
        expansionServices.community.list("portfolios", {
          mine: true,
          page: sitePage,
          pageSize: 10
        }),
      { enabled: shouldLoadSites }
    );
  const sitesPermissionBlocked =
    sites.error instanceof ServiceError && sites.error.code === "PERMISSION";
  const [selected, setSelected] = useState(""),
    [domain, setDomain] = useState(""),
    [domainError, setDomainError] = useState(""),
    [dns, setDns] = useState<DomainInstructions>();
  const selectedSite = useExpansion(
    `publishing-selected:${selected}`,
    () => expansionServices.community.get("portfolios", selected),
    { enabled: shouldLoadSites && !sitesPermissionBlocked && !!selected && !!sites.data && !sites.data.items.some(site => site.id === selected) }
  );
  const site = selected
    ? sites.data?.items.find(s => s.id === selected) || selectedSite.data
    : undefined;
  const showFreeShowcase =
    Boolean(account.data && !canPublishPortfolio) &&
    (!sites.data || sites.data.total === 0 || sitesPermissionBlocked);
  return (
    <AccountPage
      title="Portfolio Publishing"
      body="Choose where your portfolio link points."
      className="portfolio-publishing"
      actions={
        <Link className="button subtle small" to="/workspace/profile?tab=portfolio">
          Manage Work Samples
        </Link>
      }
    >
      <PresenceHubBar active="portfolio" />
      <VerifiedTrustBadgeBanner />
      <PortfolioDestination
        onSaved={value => {
          setDestinationTotal(value.total);
          setSelected(
            value.selection?.mode === "foundry"
              ? value.selection.portfolioId || ""
              : value.resolved.mode === "foundry"
                ? value.resolved.portfolioId
                : ""
          );
        }}
        onImported={result => {
          setDestinationTotal(result.destination.total);
          setSelected(result.portfolio.id);
          setDns(undefined);
          void sites.refresh();
        }}
      />
      {showFreeShowcase && (
        <div className="content-stack" style={{ gap: 16 }}>
          <section className="panel toolkit-card">
            <div className="toolkit-card-head">
              <div>
                <p className="eyebrow" style={{ margin: "0 0 6px", display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <IdentificationCard size={15} aria-hidden="true" />
                  Included Free
                </p>
                <h2>Your Business Card Studio is 100% Free</h2>
                <p className="toolkit-card-sub">
                  Design a printable 3D digital business card with a live QR share link, vCard
                  contact download, and starter templates right now on the Free plan.
                </p>
              </div>
              <div className="toolkit-row-actions">
                <Link className="button" to="/business-card">
                  Open Business Card Studio
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </section>
          <section className="panel toolkit-card">
            <div className="toolkit-card-head">
              <div>
                <p className="eyebrow" style={{ margin: "0 0 6px" }}>
                  Creator Suite &amp; Foundry Complete
                </p>
                <h2>Custom-Domain White-Label Portfolio, NDA Vault &amp; Hire Me Leads</h2>
                <p className="toolkit-card-sub">
                  Your Foundry profile hub, basic Link-in-Bio, and external portfolio link are free.
                  Add Creator Suite ($15/mo) or Foundry Complete ($39/mo) for custom-domain
                  white-label portfolios, passcode-gated NDA vaults, and Hire Me lead capture.
                </p>
              </div>
              <div className="toolkit-row-actions">
                <Link className="button" to="/pricing?feature=portfolio-publishing">
                  Compare Plans
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link className="button subtle" to="/workspace/profile?tab=portfolio">
                  Add Work Samples
                </Link>
              </div>
            </div>
            <ul
              style={{
                listStyle: "none",
                margin: "12px 0 0",
                padding: 0,
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
                gap: 10
              }}
            >
              {[
                "Custom domain connection with automatic SSL",
                "White-label portfolio branding option",
                "NDA Vault passcode protection for private work",
                "Built-in Hire Me lead capture form"
              ].map(feature => (
                <li
                  key={feature}
                  className="small"
                  style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--muted)" }}
                >
                  <Check size={15} aria-hidden="true" style={{ flex: "none", color: "var(--accent)" }} />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
      {shouldLoadSites && !sitesPermissionBlocked && (
        <DataState
          loading={sites.loading}
          hasData={sites.data !== undefined}
          error={sites.error}
          retry={() => void sites.refresh()}
        >
        {sites.data && (
          <>
            <div className="portfolio-publishing-layout">
              <div className="portfolio-publishing-main">
                {sites.data.total > 0 && (
                  <section className="panel">
                    <Field label="Saved Foundry Portfolio">
                      <select
                        value={selected}
                        onChange={e => {
                          setSelected(e.target.value);
                          setDns(undefined);
                        }}
                      >
                        <option value="">Choose a saved portfolio</option>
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
                        Your saved drafts and past portfolios stay here. Selecting one to edit
                        won't change your live portfolio.
                      </p>
                    )}
                  </section>
                )}
                {site && (
                  <section className="portfolio-preview panel">
                    <p className="eyebrow">Portfolio Preview</p>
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
                      <p className="small muted">No work selected for this portfolio yet.</p>
                    )}
                    {site.historical && (
                      <p className="info-box">
                        This is an older saved portfolio and isn't currently live. Choose it above
                        to make it your active portfolio.
                      </p>
                    )}
                    {site.demo && <Badge>Sample</Badge>}
                    <div className="actions">
                      <Link className="button subtle small" to={`/workspace/portfolio/${site.id}`}>
                        Edit Portfolio & Work
                      </Link>
                      <Link
                        className="button small"
                        to={
                          site.isActiveDestination
                            ? portfolioPath(person)
                            : `/community/portfolios/${site.id}`
                        }
                      >
                        <ArrowUpRight size={18} />
                        {site.isActiveDestination
                          ? "Open Active Portfolio"
                          : "Open Saved Portfolio"}
                      </Link>
                    </div>
                  </section>
                )}
              </div>
              {site && (
                <section className="panel portfolio-domain">
                  <h2>Custom Domain</h2>
                  {!site.isActiveDestination && (
                    <p className="small muted">
                      Set this portfolio as active before connecting or verifying a domain. You can
                      still view or disconnect existing domains below.
                    </p>
                  )}

                  {site.domainState !== "none" && <Badge>{label(site.domainState)}</Badge>}
                  {site.domain && <p>{site.domain}</p>}
                  <form
                    className="form-stack"
                    onSubmit={e => {
                      e.preventDefault();
                      const raw = domain.trim();
                      if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) || /^https?:/i.test(raw)) {
                        setDomainError("Enter just the domain (https:// is already included).");
                        return;
                      }
                      if (/[/?#]/.test(raw)) {
                        setDomainError("Enter just the domain, without a path.");
                        return;
                      }
                      const normalized = raw.toLowerCase().replace(/\.$/, "");
                      if (normalized === "joinfoundry.xyz" || normalized.endsWith(".joinfoundry.xyz")) {
                        setDomainError("joinfoundry.xyz is reserved by Foundry. Enter another domain you own.");
                        return;
                      }
                      setDomainError("");
                      void task.run(async () => {
                        setDns(await expansionServices.domains.claim(site.id, normalized));
                        await sites.refresh();
                      });
                    }}
                  >
                    <Field label="Domain You Own" error={domainError}>
                      <div className="domain-input-group">
                        <span className="domain-input-prefix" aria-hidden="true">
                          https://
                        </span>
                        <input
                          value={domain}
                          onChange={e => {
                            setDomain(e.target.value);
                            if (domainError) setDomainError("");
                          }}
                          placeholder="portfolio.example.com"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          required
                        />
                      </div>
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
                        <dd>{dns?.cname || "Not configured yet"}</dd>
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
              )}
            </div>
            {site && <PortfolioExtrasPanel portfolioId={site.id} portfolioTitle={site.title} />}
            <ErrorBox error={selectedSite.error} retry={() => void selectedSite.refresh()} />
            {selectedSite.loading && <InlineLoader label="Loading saved portfolio…" />}
            <PageNavigation
              page={sites.data.page}
              pageSize={sites.data.pageSize}
              total={sites.data.total}
              pending={sites.loading}
              onPage={setSitePage}
              label="Saved Portfolio Pages"
            />
          </>
        )}
      </DataState>
      )}
    </AccountPage>
  );
}
