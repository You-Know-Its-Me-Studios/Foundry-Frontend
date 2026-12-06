import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AccountPage } from "../app/AccountLayout";
import { useApp, useTask } from "../app/state";
import { request } from "../services/api";
import { Link } from "../components/ApplicationNavigation";
import { UpgradeLink, useMembership } from "../components/MembershipTools";
import { Badge, DateLabel, ErrorBox, Field } from "../components/ui";
import { dollars } from "../components/ExpansionUI";

type ToolkitTab =
  | "portfolio"
  | "links"
  | "proposals"
  | "licenses"
  | "growth"
  | "gamedev"
  | "jams"
  | "studio";

const TABS: { id: ToolkitTab; label: string }[] = [
  { id: "portfolio", label: "Portfolio & Leads" },
  { id: "links", label: "Link-in-Bio Hub" },
  { id: "proposals", label: "Proposals & SOW" },
  { id: "licenses", label: "License Keys" },
  { id: "growth", label: "Affiliates & Drops" },
  { id: "gamedev", label: "Playtests & Telemetry" },
  { id: "jams", label: "Game Jams" },
  { id: "studio", label: "Portals, Webhooks & AI" }
];

export function StudioToolkit() {
  const { toast } = useApp();
  const task = useTask();
  const membership = useMembership();
  const [params, setParams] = useSearchParams();
  const activeTab = (TABS.find(t => t.id === params.get("tab"))?.id || "portfolio") as ToolkitTab;

  const setTab = (next: ToolkitTab) => {
    const p = new URLSearchParams(params);
    p.set("tab", next);
    setParams(p, { replace: true });
  };

  // --- Portfolio & Leads (F2) ---
  const [portfolioId, setPortfolioId] = useState("");
  const [portfolioExtras, setPortfolioExtras] = useState({
    hideFoundryBranding: false,
    ndaEnabled: false,
    ndaHint: "",
    ndaPasscode: "",
    hireMeEnabled: false,
    hireMeHeadline: "Available for select work",
    hireMeAvailability: "",
    hireMeMinBudget: ""
  });
  const [leads, setLeads] = useState<
    {
      id: string;
      senderName: string;
      senderEmail: string;
      company: string;
      budget: string;
      message: string;
      status: string;
      createdAt: string;
    }[]
  >([]);

  // --- Link-in-Bio Hub (F3) ---
  const [linkHub, setLinkHub] = useState({
    enabled: true,
    slug: "",
    headline: "",
    bio: "",
    theme: "obsidian" as "obsidian" | "ivory" | "midnight" | "titanium",
    accentColor: "#6366f1",
    showBusinessCard: true,
    showPortfolio: true,
    showStorefront: true,
    showGlintGames: true,
    links: [] as { id: string; label: string; url: string; subtitle?: string; featured?: boolean }[]
  });
  const [newLinkLabel, setNewLinkLabel] = useState("");
  const [newLinkUrl, setNewLinkUrl] = useState("");
  const [linkStats, setLinkStats] = useState<{ views30d: number; clicks30d: number } | null>(null);

  // --- Proposals (F4) ---
  const [proposals, setProposals] = useState<
    {
      id: string;
      shareToken: string;
      title: string;
      clientName: string;
      totalCents: number;
      status: string;
      viewCount: number;
      firstViewedAt?: string;
      convertedEngagementId?: string;
    }[]
  >([]);
  const [propForm, setPropForm] = useState({
    title: "",
    clientName: "",
    clientEmail: "",
    clientCompany: "",
    summary: "",
    deliverablesText: "",
    totalDollars: "1500",
    timeline: "2 weeks",
    terms: "50% upfront, 50% upon milestone approval."
  });

  // --- Licenses & Release Channels (F5) ---
  const [licenseProductId, setLicenseProductId] = useState("");
  const [licenseKeys, setLicenseKeys] = useState<
    { id: string; key: string; productId: string; channel: string; status: string; activations: unknown[]; maxActivations: number }[]
  >([]);
  const [releaseForm, setReleaseForm] = useState({
    channel: "stable" as "stable" | "beta",
    version: "1.1.0",
    changelog: ""
  });

  // --- Affiliates, Order Bumps, Waitlists, Watermark & Spotlights (F11, F12) ---
  const [storefrontId, setStorefrontId] = useState("");
  const [affiliatePct, setAffiliatePct] = useState(20);
  const [growthProductId, setGrowthProductId] = useState("");
  const [bumpProductId, setBumpProductId] = useState("");
  const [bumpHeadline, setBumpHeadline] = useState("Add the bonus starter kit (20% off)");
  const [watermarkEnabled, setWatermarkEnabled] = useState(false);
  const [watermarkTemplate, setWatermarkTemplate] = useState("Licensed to {{buyerName}} · Order {{orderId}}");
  const [waitlistSubject, setWaitlistSubject] = useState("");
  const [waitlistBody, setWaitlistBody] = useState("");
  const [spotlightChannel, setSpotlightChannel] = useState<"marketplace" | "glint">("marketplace");

  // --- Playtests & Glint Telemetry (F6, F7) ---
  const [vaults, setVaults] = useState<
    { id: string; title: string; versionLabel: string; keys: { code: string; uses: number; maxUses: number }[]; redeemedProfileIds: string[] }[]
  >([]);
  const [vaultForm, setVaultForm] = useState({
    title: "",
    versionLabel: "0.1.0-alpha",
    buildKind: "glint" as "glint" | "desktop",
    gameId: "",
    kanbanProjectId: ""
  });
  const [redeemCode, setRedeemCode] = useState("");
  const [telemetryGameId, setTelemetryGameId] = useState("");
  const [telemetryData, setTelemetryData] = useState<{
    totalSessions: number;
    totalPlayers: number;
    retention: { reached1mPct: number; reached5mPct: number; day1Pct: number; day7Pct: number };
    crashes: { message: string; count: number }[];
  } | null>(null);

  // --- Game Jams ---
  const [jamForm, setJamForm] = useState({
    title: "",
    slug: "",
    theme: "",
    description: "",
    badgeTitle: ""
  });

  // --- Studio Ops: Client Portals, Scheduled Pulse, Webhooks, Amity Studio Memory, Verified Badge ---
  const [portals, setPortals] = useState<{ id: string; title: string; clientName: string; shareToken: string }[]>([]);
  const [portalForm, setPortalForm] = useState({ projectId: "", title: "", clientName: "", recipientEmail: "", passcode: "" });
  const [scheduledPosts, setScheduledPosts] = useState<{ id: string; text: string; publishAt: string; status: string }[]>([]);
  const [schedText, setSchedText] = useState("");
  const [schedAt, setSchedAt] = useState("");
  const [schedDigest, setSchedDigest] = useState(false);
  const [webhooks, setWebhooks] = useState<{ id: string; url: string; events: string[]; enabled: boolean; secretPreview?: string }[]>([]);
  const [whUrl, setWhUrl] = useState("");
  const [amityMem, setAmityMem] = useState({
    studioName: "",
    brandVoice: "",
    techStackText: "",
    persistentInstructions: ""
  });
  const [verifiedStatus, setVerifiedStatus] = useState<{ entitled: boolean; identityVerified: boolean; badgeActive: boolean } | null>(null);

  // Load relevant tab data lazily
  useEffect(() => {
    if (activeTab === "portfolio") {
      request<{ items: typeof leads }>("/member-tools/portfolio-leads")
        .then(r => setLeads(r.items || []))
        .catch(() => undefined);
    } else if (activeTab === "links") {
      request<{ hub: typeof linkHub }>("/member-tools/link-hub")
        .then(r => {
          if (r.hub) setLinkHub(r.hub);
        })
        .catch(() => undefined);
      request<{ views30d: number; clicks30d: number }>("/member-tools/link-hub/analytics")
        .then(setLinkStats)
        .catch(() => undefined);
    } else if (activeTab === "proposals") {
      request<{ items: typeof proposals }>("/member-tools/proposals")
        .then(r => setProposals(r.items || []))
        .catch(() => undefined);
    } else if (activeTab === "licenses") {
      request<{ items: typeof licenseKeys }>("/marketplace/licenses")
        .then(r => setLicenseKeys(r.items || []))
        .catch(() => undefined);
    } else if (activeTab === "gamedev") {
      request<{ owned: typeof vaults }>("/glint/playtests")
        .then(r => setVaults(r.owned || []))
        .catch(() => undefined);
    } else if (activeTab === "studio") {
      request<{ items: typeof portals }>("/alloy/review-portals")
        .then(r => setPortals(r.items || []))
        .catch(() => undefined);
      request<{ items: typeof scheduledPosts }>("/alloy/home/scheduled")
        .then(r => setScheduledPosts(r.items || []))
        .catch(() => undefined);
      request<{ items: typeof webhooks }>("/webhooks/endpoints")
        .then(r => setWebhooks(r.items || []))
        .catch(() => undefined);
      request<{ memory: { studioName: string; brandVoice: string; techStack: string[]; persistentInstructions: string } }>("/amity/studio-memory")
        .then(r => {
          if (r.memory) {
            setAmityMem({
              studioName: r.memory.studioName || "",
              brandVoice: r.memory.brandVoice || "",
              techStackText: (r.memory.techStack || []).join(", "),
              persistentInstructions: r.memory.persistentInstructions || ""
            });
          }
        })
        .catch(() => undefined);
      request<{ entitled: boolean; identityVerified: boolean; badgeActive: boolean }>("/member-tools/verified-badge")
        .then(setVerifiedStatus)
        .catch(() => undefined);
    }
  }, [activeTab]);

  const features = membership.data?.features || {};

  return (
    <AccountPage
      title="Studio Tools"
      body="Manage your White-Label & NDA Portfolio, Link-in-Bio Hub, Proposals, License Keys, Affiliates, Playtests, Game Jams, Client Portals, Webhooks, and Amity Studio Memory."
      actions={
        <Link className="button subtle small" to="/pricing">
          Plans &amp; Custom Packs
        </Link>
      }
    >
      <p className="info-box studio-tools-mobile-hint">
        Studio Tools is built for desktop screens. You can still review or adjust settings here on mobile.
      </p>
      <div
        role="tablist"
        aria-label="Toolkit sections"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          marginBottom: 20,
          paddingBottom: 12,
          borderBottom: "1px solid var(--line)"
        }}
      >
        {TABS.map(tab => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={activeTab === tab.id ? "button small" : "button subtle small"}
            onClick={() => setTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <ErrorBox error={task.error} />

      {/* TAB 1: PORTFOLIO EXTRAS, NDA VAULT & LEADS */}
      {activeTab === "portfolio" && (
        <div style={{ display: "grid", gap: 20 }}>
          <section className="panel" style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <h2 style={{ margin: 0 }}>White-Label Portfolio, NDA Vault &amp; Hire Me Form</h2>
              {!features["white-label-portfolio"] && <UpgradeLink feature="white-label-portfolio" />}
            </div>
            <Field label="Portfolio ID">
              <input
                value={portfolioId}
                onChange={e => setPortfolioId(e.target.value)}
                placeholder="Paste your published Portfolio ID from Portfolio Publishing"
              />
            </Field>
            <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input
                type="checkbox"
                checked={portfolioExtras.hideFoundryBranding}
                onChange={e => setPortfolioExtras(p => ({ ...p, hideFoundryBranding: e.target.checked }))}
              />
              Hide Foundry footer branding (White-Label)
            </label>
            <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input
                type="checkbox"
                checked={portfolioExtras.ndaEnabled}
                onChange={e => setPortfolioExtras(p => ({ ...p, ndaEnabled: e.target.checked }))}
              />
              Protect portfolio behind an NDA Vault passcode
            </label>
            {portfolioExtras.ndaEnabled && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <Field label="New NDA Passcode (min 4 chars)">
                  <input
                    type="password"
                    value={portfolioExtras.ndaPasscode}
                    onChange={e => setPortfolioExtras(p => ({ ...p, ndaPasscode: e.target.value }))}
                  />
                </Field>
                <Field label="Public Hint for Recruiters">
                  <input
                    value={portfolioExtras.ndaHint}
                    onChange={e => setPortfolioExtras(p => ({ ...p, ndaHint: e.target.value }))}
                    placeholder="Email me for the NDA key"
                  />
                </Field>
              </div>
            )}
            <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input
                type="checkbox"
                checked={portfolioExtras.hireMeEnabled}
                onChange={e => setPortfolioExtras(p => ({ ...p, hireMeEnabled: e.target.checked }))}
              />
              Enable built-in &quot;Hire Me&quot; client lead form
            </label>
            {portfolioExtras.hireMeEnabled && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <Field label="Lead Form Headline">
                  <input
                    value={portfolioExtras.hireMeHeadline}
                    onChange={e => setPortfolioExtras(p => ({ ...p, hireMeHeadline: e.target.value }))}
                  />
                </Field>
                <Field label="Availability / Typical Budget">
                  <input
                    value={portfolioExtras.hireMeAvailability}
                    onChange={e => setPortfolioExtras(p => ({ ...p, hireMeAvailability: e.target.value }))}
                    placeholder="Open Q1 · Projects from $2k+"
                  />
                </Field>
              </div>
            )}
            <button
              type="button"
              className="button small"
              disabled={task.pending || !portfolioId.trim()}
              onClick={() =>
                void task.run(async () => {
                  await request(`/member-tools/portfolios/${encodeURIComponent(portfolioId.trim())}/extras`, "PUT", {
                    hideFoundryBranding: portfolioExtras.hideFoundryBranding,
                    ndaEnabled: portfolioExtras.ndaEnabled,
                    ndaHint: portfolioExtras.ndaHint,
                    ...(portfolioExtras.ndaPasscode ? { ndaPasscode: portfolioExtras.ndaPasscode } : {}),
                    hireMeEnabled: portfolioExtras.hireMeEnabled,
                    hireMeHeadline: portfolioExtras.hireMeHeadline,
                    hireMeAvailability: portfolioExtras.hireMeAvailability,
                    hireMeMinBudget: portfolioExtras.hireMeMinBudget
                  });
                  toast("Portfolio white-label & NDA settings saved.");
                })
              }
            >
              Save Portfolio Settings
            </button>
          </section>

          <section className="panel" style={{ display: "grid", gap: 12 }}>
            <h2 style={{ margin: 0 }}>Hire Me Lead Inbox ({leads.length})</h2>
            {leads.length === 0 && <p className="muted">No portfolio inquiries received yet.</p>}
            {leads.map(lead => (
              <div key={lead.id} style={{ padding: 12, border: "1px solid var(--line)", borderRadius: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                  <strong>
                    {lead.senderName} ({lead.senderEmail})
                  </strong>
                  <Badge>{lead.status}</Badge>
                </div>
                <p style={{ margin: "6px 0", fontSize: 14 }}>{lead.message}</p>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="button subtle small"
                    onClick={() =>
                      void task.run(async () => {
                        await request(`/member-tools/portfolio-leads/${lead.id}`, "PATCH", { status: "replied" });
                        setLeads(prev => prev.map(l => (l.id === lead.id ? { ...l, status: "replied" } : l)));
                      })
                    }
                  >
                    Mark Replied
                  </button>
                  <button
                    type="button"
                    className="button subtle small"
                    onClick={() =>
                      void task.run(async () => {
                        await request(`/member-tools/portfolio-leads/${lead.id}`, "PATCH", { status: "archived" });
                        setLeads(prev => prev.map(l => (l.id === lead.id ? { ...l, status: "archived" } : l)));
                      })
                    }
                  >
                    Archive
                  </button>
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      {/* TAB 2: LINK-IN-BIO HUB */}
      {activeTab === "links" && (
        <section className="panel" style={{ display: "grid", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
            <div>
              <h2 style={{ margin: 0 }}>Custom Link-in-Bio Hub</h2>
              {linkHub.slug && (
                <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
                  Public URL:{" "}
                  <Link to={`/links/${encodeURIComponent(linkHub.slug)}`}>
                    /links/{linkHub.slug}
                  </Link>
                  {linkStats ? ` · 30d: ${linkStats.views30d} views, ${linkStats.clicks30d} clicks` : ""}
                </p>
              )}
            </div>
            {!features["link-in-bio-hub"] && <UpgradeLink feature="link-in-bio-hub" />}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Field label="Custom Slug">
              <input value={linkHub.slug} onChange={e => setLinkHub(h => ({ ...h, slug: e.target.value }))} />
            </Field>
            <Field label="Theme">
              <select
                value={linkHub.theme}
                onChange={e => setLinkHub(h => ({ ...h, theme: e.target.value as typeof h.theme }))}
              >
                <option value="obsidian">Obsidian</option>
                <option value="ivory">Ivory</option>
                <option value="midnight">Midnight</option>
                <option value="titanium">Titanium</option>
              </select>
            </Field>
          </div>
          <Field label="Headline">
            <input value={linkHub.headline} onChange={e => setLinkHub(h => ({ ...h, headline: e.target.value }))} />
          </Field>
          <Field label="Short Bio">
            <textarea rows={2} value={linkHub.bio} onChange={e => setLinkHub(h => ({ ...h, bio: e.target.value }))} />
          </Field>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
            <label><input type="checkbox" checked={linkHub.showBusinessCard} onChange={e => setLinkHub(h => ({ ...h, showBusinessCard: e.target.checked }))} /> Business Card</label>
            <label><input type="checkbox" checked={linkHub.showPortfolio} onChange={e => setLinkHub(h => ({ ...h, showPortfolio: e.target.checked }))} /> Portfolio</label>
            <label><input type="checkbox" checked={linkHub.showStorefront} onChange={e => setLinkHub(h => ({ ...h, showStorefront: e.target.checked }))} /> Storefront</label>
            <label><input type="checkbox" checked={linkHub.showGlintGames} onChange={e => setLinkHub(h => ({ ...h, showGlintGames: e.target.checked }))} /> Glint Games</label>
          </div>

          <div style={{ display: "grid", gap: 8 }}>
            <strong>Custom Links ({linkHub.links.length}/20)</strong>
            {linkHub.links.map(link => (
              <div key={link.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 10px", border: "1px solid var(--line)", borderRadius: 8 }}>
                <span><strong>{link.label}</strong> · <span className="muted">{link.url}</span></span>
                <button
                  type="button"
                  className="button subtle small"
                  onClick={() => setLinkHub(h => ({ ...h, links: h.links.filter(x => x.id !== link.id) }))}
                >
                  Remove
                </button>
              </div>
            ))}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input placeholder="Label (e.g., Steam Wishlist)" value={newLinkLabel} onChange={e => setNewLinkLabel(e.target.value)} />
              <input placeholder="https://..." value={newLinkUrl} onChange={e => setNewLinkUrl(e.target.value)} />
              <button
                type="button"
                className="button subtle small"
                onClick={() => {
                  if (!newLinkLabel.trim() || !newLinkUrl.trim()) return;
                  setLinkHub(h => ({
                    ...h,
                    links: [...h.links, { id: `lnk-${Date.now()}`, label: newLinkLabel.trim(), url: newLinkUrl.trim() }]
                  }));
                  setNewLinkLabel("");
                  setNewLinkUrl("");
                }}
              >
                Add Link
              </button>
            </div>
          </div>

          <button
            type="button"
            className="button small"
            disabled={task.pending}
            onClick={() =>
              void task.run(async () => {
                const saved = await request<typeof linkHub>("/member-tools/link-hub", "PUT", linkHub);
                setLinkHub(saved);
                toast("Link-in-Bio Hub saved!");
              })
            }
          >
            Save Link-in-Bio Hub
          </button>
        </section>
      )}

      {/* TAB 3: FREELANCE PROPOSALS & SOW */}
      {activeTab === "proposals" && (
        <div style={{ display: "grid", gap: 20 }}>
          <section className="panel" style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
              <h2 style={{ margin: 0 }}>Create Proposal / Statement of Work</h2>
              {!features["freelance-proposals"] && <UpgradeLink feature="freelance-proposals" />}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <Field label="Proposal Title">
                <input value={propForm.title} onChange={e => setPropForm(f => ({ ...f, title: e.target.value }))} placeholder="Multiplayer Netcode & UI Sprint" />
              </Field>
              <Field label="Client Name">
                <input value={propForm.clientName} onChange={e => setPropForm(f => ({ ...f, clientName: e.target.value }))} placeholder="Alex Rivera" />
              </Field>
              <Field label="Total Quote (USD)">
                <input type="number" min={0} value={propForm.totalDollars} onChange={e => setPropForm(f => ({ ...f, totalDollars: e.target.value }))} />
              </Field>
              <Field label="Timeline">
                <input value={propForm.timeline} onChange={e => setPropForm(f => ({ ...f, timeline: e.target.value }))} />
              </Field>
            </div>
            <Field label="Deliverables (one per line)">
              <textarea rows={3} value={propForm.deliverablesText} onChange={e => setPropForm(f => ({ ...f, deliverablesText: e.target.value }))} />
            </Field>
            <button
              type="button"
              className="button small"
              disabled={task.pending || !propForm.title.trim() || !propForm.clientName.trim()}
              onClick={() =>
                void task.run(async () => {
                  const created = await request<(typeof proposals)[number]>("/member-tools/proposals", "POST", {
                    title: propForm.title.trim(),
                    clientName: propForm.clientName.trim(),
                    clientEmail: propForm.clientEmail.trim(),
                    clientCompany: propForm.clientCompany.trim(),
                    summary: propForm.summary.trim(),
                    deliverables: propForm.deliverablesText.split("\n").map(s => s.trim()).filter(Boolean),
                    milestones: [],
                    totalCents: Math.round(Number(propForm.totalDollars || 0) * 100),
                    timeline: propForm.timeline.trim(),
                    terms: propForm.terms.trim(),
                    status: "sent"
                  });
                  setProposals(prev => [created, ...prev]);
                  setPropForm(f => ({ ...f, title: "", clientName: "", deliverablesText: "" }));
                  toast("Proposal created! Copy its share link to track view receipts.");
                })
              }
            >
              Create Shareable Proposal
            </button>
          </section>

          <section className="panel" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0 }}>Sent Proposals &amp; View Receipts ({proposals.length})</h2>
            {proposals.length === 0 && <p className="muted">No proposals created yet.</p>}
            {proposals.map(p => (
              <div key={p.id} style={{ padding: 12, border: "1px solid var(--line)", borderRadius: 8, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                <div>
                  <strong>{p.title}</strong> · {p.clientName} · <strong>{dollars(p.totalCents)}</strong>{" "}
                  <Badge>{p.status}</Badge>
                  <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                    {p.viewCount > 0 ? (
                      <>
                        Viewed {p.viewCount}x{p.firstViewedAt ? <> (first opened <DateLabel value={p.firstViewedAt} />)</> : ""}
                      </>
                    ) : (
                      "Not opened yet"
                    )}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <Link className="button subtle small" to={`/proposal/${encodeURIComponent(p.shareToken)}`}>
                    Open Public Link
                  </Link>
                  {!p.convertedEngagementId && (
                    <button
                      type="button"
                      className="button subtle small"
                      onClick={() =>
                        void task.run(async () => {
                          const res = await request<{ engagementId: string }>(`/member-tools/proposals/${p.id}/convert`, "POST", {});
                          setProposals(prev => prev.map(x => (x.id === p.id ? { ...x, status: "converted", convertedEngagementId: res.engagementId } : x)));
                          toast("Converted to engagement draft!");
                        })
                      }
                    >
                      Convert to Engagement
                    </button>
                  )}
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      {/* TAB 4: LICENSE KEYS & RELEASE CHANNELS */}
      {activeTab === "licenses" && (
        <div style={{ display: "grid", gap: 20 }}>
          <section className="panel" style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
              <h2 style={{ margin: 0 }}>License Key API &amp; Release Channels</h2>
              {!features["license-key-api"] && <UpgradeLink feature="license-key-api" />}
            </div>
            <Field label="Your Marketplace Product ID">
              <input value={licenseProductId} onChange={e => setLicenseProductId(e.target.value)} placeholder="prod-..." />
            </Field>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button
                type="button"
                className="button small"
                disabled={task.pending || !licenseProductId.trim()}
                onClick={() =>
                  void task.run(async () => {
                    const created = await request<(typeof licenseKeys)[number]>("/marketplace/licenses", "POST", {
                      productId: licenseProductId.trim(),
                      channel: releaseForm.channel,
                      maxActivations: 3
                    });
                    setLicenseKeys(prev => [created, ...prev]);
                    toast(`Issued key ${created.key}`);
                  })
                }
              >
                Generate License Key
              </button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, paddingTop: 10, borderTop: "1px solid var(--line)" }}>
              <Field label="Release Channel">
                <select value={releaseForm.channel} onChange={e => setReleaseForm(r => ({ ...r, channel: e.target.value as "stable" | "beta" }))}>
                  <option value="stable">Stable</option>
                  <option value="beta">Beta</option>
                </select>
              </Field>
              <Field label="Version">
                <input value={releaseForm.version} onChange={e => setReleaseForm(r => ({ ...r, version: e.target.value }))} />
              </Field>
            </div>
            <Field label="Changelog Announcement to Buyers">
              <textarea rows={3} value={releaseForm.changelog} onChange={e => setReleaseForm(r => ({ ...r, changelog: e.target.value }))} placeholder="Bug fixes, performance improvements..." />
            </Field>
            <button
              type="button"
              className="button subtle small"
              disabled={task.pending || !licenseProductId.trim() || releaseForm.changelog.trim().length < 5}
              onClick={() =>
                void task.run(async () => {
                  const res = await request<{ notifiedBuyers: number }>(`/marketplace/licenses/channels/${encodeURIComponent(licenseProductId.trim())}/notify`, "POST", releaseForm);
                  toast(`Queued changelog update email for ${res.notifiedBuyers} buyer(s).`);
                })
              }
            >
              Notify Buyers of New Release
            </button>
            <p className="muted" style={{ fontSize: 12, margin: 0 }}>
              Public verification API: <code>POST /api/public/licenses/verify</code> with{" "}
              <code>{"{ key, productId, machineId, activate: true }"}</code>.
            </p>
          </section>

          <section className="panel" style={{ display: "grid", gap: 8 }}>
            <h2 style={{ margin: 0 }}>Issued License Keys ({licenseKeys.length})</h2>
            {licenseKeys.map(k => (
              <div key={k.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", border: "1px solid var(--line)", borderRadius: 8, flexWrap: "wrap", gap: 8 }}>
                <span>
                  <code>{k.key}</code> · {k.channel} · {k.activations.length}/{k.maxActivations} activations <Badge>{k.status}</Badge>
                </span>
                {k.status === "active" && (
                  <button
                    type="button"
                    className="button subtle small"
                    onClick={() =>
                      void task.run(async () => {
                        await request(`/marketplace/licenses/${k.id}/revoke`, "PATCH");
                        setLicenseKeys(prev => prev.map(x => (x.id === k.id ? { ...x, status: "revoked" } : x)));
                      })
                    }
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </section>
        </div>
      )}

      {/* TAB 5: AFFILIATES, ORDER BUMPS, WAITLISTS, WATERMARKING & SPOTLIGHTS */}
      {activeTab === "growth" && (
        <div style={{ display: "grid", gap: 20 }}>
          <section className="panel" style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap" }}>
              <h2 style={{ margin: 0 }}>Creator Affiliate Program (10% to 30%)</h2>
              {!features["creator-affiliates"] && <UpgradeLink feature="creator-affiliates" />}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <Field label="Storefront ID">
                <input value={storefrontId} onChange={e => setStorefrontId(e.target.value)} placeholder="store-..." />
              </Field>
              <Field label="Referral Cut (%)">
                <input type="number" min={10} max={30} value={affiliatePct} onChange={e => setAffiliatePct(Number(e.target.value))} />
              </Field>
            </div>
            <button
              type="button"
              className="button small"
              disabled={task.pending || !storefrontId.trim()}
              onClick={() =>
                void task.run(async () => {
                  await request("/marketplace/growth/affiliates/program", "PUT", {
                    storefrontId: storefrontId.trim(),
                    enabled: true,
                    commissionPercent: affiliatePct,
                    cookieDays: 30,
                    terms: "Standard Foundry creator affiliate terms."
                  });
                  toast(`Affiliate program enabled at ${affiliatePct}% commission.`);
                })
              }
            >
              Enable Affiliate Program
            </button>
          </section>

          <section className="panel" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0 }}>Order Bumps, Waitlist Drops, Buyer Watermarking &amp; 7-Day Spotlight</h2>
            <Field label="Target Product / Glint Game ID">
              <input value={growthProductId} onChange={e => setGrowthProductId(e.target.value)} placeholder="prod-..." />
            </Field>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <Field label="Order Bump Product ID">
                <input value={bumpProductId} onChange={e => setBumpProductId(e.target.value)} placeholder="prod-..." />
              </Field>
              <Field label="Order Bump Headline">
                <input value={bumpHeadline} onChange={e => setBumpHeadline(e.target.value)} />
              </Field>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="button subtle small"
                disabled={task.pending || !growthProductId.trim() || !bumpProductId.trim()}
                onClick={() =>
                  void task.run(async () => {
                    await request(`/marketplace/growth/order-bumps/${encodeURIComponent(growthProductId.trim())}`, "PUT", {
                      enabled: true,
                      bumpProductId: bumpProductId.trim(),
                      headline: bumpHeadline.trim(),
                      pitch: "",
                      discountPercent: 20
                    });
                    toast("Checkout order bump saved!");
                  })
                }
              >
                Save Order Bump
              </button>
              <select value={spotlightChannel} onChange={e => setSpotlightChannel(e.target.value as "marketplace" | "glint")}>
                <option value="marketplace">Marketplace Spotlight</option>
                <option value="glint">Glint Spotlight</option>
              </select>
              <button
                type="button"
                className="button subtle small"
                disabled={task.pending || !growthProductId.trim()}
                onClick={() =>
                  void task.run(async () => {
                    await request("/marketplace/spotlights/activate", "POST", {
                      productId: growthProductId.trim(),
                      channel: spotlightChannel
                    });
                    toast("7-Day Featured Spotlight activated!");
                  })
                }
              >
                Activate 7-Day Featured Spotlight
              </button>
            </div>

            <div style={{ paddingTop: 10, borderTop: "1px solid var(--line)", display: "grid", gap: 8 }}>
              <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input type="checkbox" checked={watermarkEnabled} onChange={e => setWatermarkEnabled(e.target.checked)} />
                Stamp buyer details &amp; order ID on PDF/image downloads (Studio)
              </label>
              <input value={watermarkTemplate} onChange={e => setWatermarkTemplate(e.target.value)} />
              <button
                type="button"
                className="button subtle small"
                disabled={task.pending || !growthProductId.trim()}
                onClick={() =>
                  void task.run(async () => {
                    await request(`/marketplace/watermark/${encodeURIComponent(growthProductId.trim())}`, "PUT", {
                      enabled: watermarkEnabled,
                      template: watermarkTemplate,
                      opacity: 0.35
                    });
                    toast("Buyer watermarking settings saved.");
                  })
                }
              >
                Save Watermark Settings
              </button>
            </div>

            <div style={{ paddingTop: 10, borderTop: "1px solid var(--line)", display: "grid", gap: 8 }}>
              <strong>Broadcast Pre-Launch Waitlist Drop</strong>
              <input placeholder="Drop announcement subject" value={waitlistSubject} onChange={e => setWaitlistSubject(e.target.value)} />
              <textarea rows={2} placeholder="Launch message to all waitlist subscribers..." value={waitlistBody} onChange={e => setWaitlistBody(e.target.value)} />
              <button
                type="button"
                className="button subtle small"
                disabled={task.pending || !growthProductId.trim() || waitlistSubject.trim().length < 4}
                onClick={() =>
                  void task.run(async () => {
                    const res = await request<{ queued: number }>(`/marketplace/growth/waitlists/${encodeURIComponent(growthProductId.trim())}/broadcast`, "POST", {
                      subject: waitlistSubject.trim(),
                      message: waitlistBody.trim()
                    });
                    toast(`Broadcast queued for ${res.queued} waitlist subscriber(s).`);
                  })
                }
              >
                Send Waitlist Launch Broadcast
              </button>
            </div>
          </section>
        </div>
      )}

      {/* TAB 6: PLAYTESTS -> KANBAN & GLINT TELEMETRY */}
      {activeTab === "gamedev" && (
        <div style={{ display: "grid", gap: 20 }}>
          <section className="panel" style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap" }}>
              <h2 style={{ margin: 0 }}>Private Playtest Vault -&gt; Alloy Kanban</h2>
              {!features["private-playtests"] && <UpgradeLink feature="private-playtests" />}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <Field label="Playtest Title">
                <input value={vaultForm.title} onChange={e => setVaultForm(v => ({ ...v, title: e.target.value }))} placeholder="Combat Alpha Build" />
              </Field>
              <Field label="Version">
                <input value={vaultForm.versionLabel} onChange={e => setVaultForm(v => ({ ...v, versionLabel: e.target.value }))} />
              </Field>
              <Field label="Glint Game ID (optional)">
                <input value={vaultForm.gameId} onChange={e => setVaultForm(v => ({ ...v, gameId: e.target.value }))} placeholder="prod-..." />
              </Field>
              <Field label="Linked Foundry Project ID (for auto Kanban cards)">
                <input value={vaultForm.kanbanProjectId} onChange={e => setVaultForm(v => ({ ...v, kanbanProjectId: e.target.value }))} placeholder="project-..." />
              </Field>
            </div>
            <button
              type="button"
              className="button small"
              disabled={task.pending || vaultForm.title.trim().length < 3}
              onClick={() =>
                void task.run(async () => {
                  const created = await request<(typeof vaults)[number]>("/glint/playtests", "POST", {
                    title: vaultForm.title.trim(),
                    versionLabel: vaultForm.versionLabel.trim(),
                    buildKind: vaultForm.buildKind,
                    ...(vaultForm.gameId.trim() ? { gameId: vaultForm.gameId.trim() } : {}),
                    ...(vaultForm.kanbanProjectId.trim() ? { kanbanProjectId: vaultForm.kanbanProjectId.trim() } : {}),
                    initialKeyCount: 5,
                    keyMaxUses: 1
                  });
                  setVaults(prev => [created, ...prev]);
                  setVaultForm(v => ({ ...v, title: "" }));
                  toast("Playtest vault created with 5 invite keys!");
                })
              }
            >
              Create Private Playtest Vault
            </button>
            <div style={{ display: "flex", gap: 8, paddingTop: 8, borderTop: "1px solid var(--line)" }}>
              <input placeholder="Have a PLAY-XXXX invite code?" value={redeemCode} onChange={e => setRedeemCode(e.target.value)} />
              <button
                type="button"
                className="button subtle small"
                disabled={task.pending || redeemCode.trim().length < 6}
                onClick={() =>
                  void task.run(async () => {
                    const res = await request<{ title: string }>("/glint/playtests/redeem", "POST", { code: redeemCode.trim() });
                    setRedeemCode("");
                    toast(`Unlocked playtest: ${res.title}`);
                  })
                }
              >
                Redeem Code
              </button>
            </div>
            {vaults.map(v => (
              <div key={v.id} style={{ padding: 10, border: "1px solid var(--line)", borderRadius: 8 }}>
                <strong>{v.title}</strong> ({v.versionLabel}) · {v.redeemedProfileIds.length} tester(s)
                <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                  Keys: {v.keys.slice(0, 5).map(k => k.code).join(" · ")}
                </div>
              </div>
            ))}
          </section>

          <section className="panel" style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap" }}>
              <h2 style={{ margin: 0 }}>Glint Game Telemetry &amp; Retention Funnel</h2>
              {!features["glint-telemetry"] && <UpgradeLink feature="glint-telemetry" />}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <input placeholder="Enter Glint Game ID" value={telemetryGameId} onChange={e => setTelemetryGameId(e.target.value)} />
              <button
                type="button"
                className="button subtle small"
                disabled={task.pending || !telemetryGameId.trim()}
                onClick={() =>
                  void task.run(async () => {
                    const res = await request<NonNullable<typeof telemetryData>>(
                      `/glint/studio/games/${encodeURIComponent(telemetryGameId.trim())}/telemetry`
                    );
                    setTelemetryData(res);
                  })
                }
              >
                Load 30-Day Telemetry
              </button>
            </div>
            {telemetryData && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10 }}>
                <div style={{ padding: 12, border: "1px solid var(--line)", borderRadius: 8 }}>
                  <div className="muted" style={{ fontSize: 12 }}>Sessions (30d)</div>
                  <strong style={{ fontSize: 22 }}>{telemetryData.totalSessions}</strong>
                </div>
                <div style={{ padding: 12, border: "1px solid var(--line)", borderRadius: 8 }}>
                  <div className="muted" style={{ fontSize: 12 }}>1m / 5m Retention</div>
                  <strong style={{ fontSize: 22 }}>
                    {telemetryData.retention.reached1mPct}% / {telemetryData.retention.reached5mPct}%
                  </strong>
                </div>
                <div style={{ padding: 12, border: "1px solid var(--line)", borderRadius: 8 }}>
                  <div className="muted" style={{ fontSize: 12 }}>Day-1 / Day-7</div>
                  <strong style={{ fontSize: 22 }}>
                    {telemetryData.retention.day1Pct}% / {telemetryData.retention.day7Pct}%
                  </strong>
                </div>
                <div style={{ padding: 12, border: "1px solid var(--line)", borderRadius: 8 }}>
                  <div className="muted" style={{ fontSize: 12 }}>Crash Groups</div>
                  <strong style={{ fontSize: 22 }}>{telemetryData.crashes.length}</strong>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 7: GLINT GAME JAMS */}
      {activeTab === "jams" && (
        <section className="panel" style={{ display: "grid", gap: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
            <h2 style={{ margin: 0 }}>Host a Branded Glint Game Jam</h2>
            <Link className="button subtle small" to="/jams">
              Browse Public Jams
            </Link>
          </div>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>
            Included unlimited on Studio, 1 free per quarter on Creator / Game Dev Pack, or
            $14.99 per jam via a standalone Game Jam Host Pass.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <Field label="Jam Title">
              <input value={jamForm.title} onChange={e => setJamForm(f => ({ ...f, title: e.target.value }))} placeholder="Winter Browser Jam 2026" />
            </Field>
            <Field label="URL Slug">
              <input value={jamForm.slug} onChange={e => setJamForm(f => ({ ...f, slug: e.target.value }))} placeholder="winter-browser-jam" />
            </Field>
            <Field label="Theme">
              <input value={jamForm.theme} onChange={e => setJamForm(f => ({ ...f, theme: e.target.value }))} placeholder="One Room, Endless Loops" />
            </Field>
            <Field label="Participant Profile Badge Title">
              <input value={jamForm.badgeTitle} onChange={e => setJamForm(f => ({ ...f, badgeTitle: e.target.value }))} placeholder="Winter Jam Finisher" />
            </Field>
          </div>
          <Field label="Description">
            <textarea rows={3} value={jamForm.description} onChange={e => setJamForm(f => ({ ...f, description: e.target.value }))} />
          </Field>
          <button
            type="button"
            className="button small"
            disabled={task.pending || jamForm.title.trim().length < 4 || jamForm.slug.trim().length < 4}
            onClick={() =>
              void task.run(async () => {
                const nowMs = Date.now();
                await request("/glint/jams", "POST", {
                  title: jamForm.title.trim(),
                  slug: jamForm.slug.trim().toLowerCase(),
                  theme: jamForm.theme.trim(),
                  description: jamForm.description.trim(),
                  badgeTitle: jamForm.badgeTitle.trim() || undefined,
                  startsAt: new Date(nowMs).toISOString(),
                  submissionsCloseAt: new Date(nowMs + 7 * 86400000).toISOString(),
                  votingClosesAt: new Date(nowMs + 14 * 86400000).toISOString()
                });
                toast("Branded Glint Game Jam published!");
              })
            }
          >
            Publish 7-Day Game Jam
          </button>
        </section>
      )}

      {/* TAB 8: CLIENT PORTALS, SCHEDULED PULSE, WEBHOOKS, AMITY MEMORY & VERIFIED TRUST */}
      {activeTab === "studio" && (
        <div style={{ display: "grid", gap: 20 }}>
          {/* Verified Builder Badge */}
          {verifiedStatus && (
            <section className="panel" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 17 }}>Verified Builder / Studio Trust Check</h2>
                <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
                  {verifiedStatus.badgeActive
                    ? "Your cryptographic Identity Verified badge is live across Foundry, Marketplace, and Glint."
                    : verifiedStatus.entitled
                      ? "Entitlement active! Complete identity verification in Commercial Onboarding to activate your badge."
                      : "Included free in Studio, or $9.99 one-time on Pricing."}
                </p>
              </div>
              <Badge>{verifiedStatus.badgeActive ? "Badge Active" : "Not Active"}</Badge>
            </section>
          )}

          {/* External Client Review Portals */}
          <section className="panel" style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap" }}>
              <h2 style={{ margin: 0 }}>External Client &amp; Publisher Review Portals</h2>
              {!features["client-review-portals"] && <UpgradeLink feature="client-review-portals" />}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <Field label="Project ID">
                <input value={portalForm.projectId} onChange={e => setPortalForm(p => ({ ...p, projectId: e.target.value }))} placeholder="project-..." />
              </Field>
              <Field label="Portal Title">
                <input value={portalForm.title} onChange={e => setPortalForm(p => ({ ...p, title: e.target.value }))} placeholder="Milestone 2 Publisher Review" />
              </Field>
              <Field label="Client Name">
                <input value={portalForm.clientName} onChange={e => setPortalForm(p => ({ ...p, clientName: e.target.value }))} />
              </Field>
              <Field label="Optional Passcode">
                <input type="password" value={portalForm.passcode} onChange={e => setPortalForm(p => ({ ...p, passcode: e.target.value }))} />
              </Field>
            </div>
            <button
              type="button"
              className="button small"
              disabled={task.pending || !portalForm.projectId.trim() || !portalForm.title.trim()}
              onClick={() =>
                void task.run(async () => {
                  const created = await request<(typeof portals)[number]>("/alloy/review-portals", "POST", {
                    projectId: portalForm.projectId.trim(),
                    title: portalForm.title.trim(),
                    clientName: portalForm.clientName.trim() || "Client",
                    recipientEmails: portalForm.recipientEmail.trim() ? [portalForm.recipientEmail.trim()] : [],
                    ...(portalForm.passcode ? { passcode: portalForm.passcode } : {})
                  });
                  setPortals(prev => [created, ...prev]);
                  toast("External client review portal created!");
                })
              }
            >
              Create Client Review Portal
            </button>
            {portals.map(portal => (
              <div key={portal.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", border: "1px solid var(--line)", borderRadius: 8 }}>
                <span><strong>{portal.title}</strong> ({portal.clientName})</span>
                <Link className="button subtle small" to={`/review/${encodeURIComponent(portal.shareToken)}`}>
                  Open Review Link
                </Link>
              </div>
            ))}
          </section>

          {/* Scheduled Pulse Posts */}
          <section className="panel" style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap" }}>
              <h2 style={{ margin: 0 }}>Scheduled Alloy Pulse Posts &amp; Devlog Digests</h2>
              {!features["scheduled-posts"] && <UpgradeLink feature="scheduled-posts" />}
            </div>
            <textarea rows={2} placeholder="Write your launch post or devlog..." value={schedText} onChange={e => setSchedText(e.target.value)} />
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <input type="datetime-local" value={schedAt} onChange={e => setSchedAt(e.target.value)} />
              <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13 }}>
                <input type="checkbox" checked={schedDigest} onChange={e => setSchedDigest(e.target.checked)} />
                Email opt-in devlog subscribers on publish
              </label>
              <button
                type="button"
                className="button subtle small"
                disabled={task.pending || !schedText.trim() || !schedAt}
                onClick={() =>
                  void task.run(async () => {
                    const created = await request<(typeof scheduledPosts)[number]>("/alloy/home/scheduled", "POST", {
                      text: schedText.trim(),
                      publishAt: new Date(schedAt).toISOString(),
                      sendDevlogDigest: schedDigest
                    });
                    setScheduledPosts(prev => [...prev, created]);
                    setSchedText("");
                    toast("Pulse post scheduled!");
                  })
                }
              >
                Schedule Post
              </button>
            </div>
          </section>

          {/* Outbound Webhooks */}
          <section className="panel" style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap" }}>
              <h2 style={{ margin: 0 }}>Signed Outbound Webhooks &amp; Creator API</h2>
              {!features["outbound-webhooks"] && <UpgradeLink feature="outbound-webhooks" />}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <input placeholder="https://api.yourstudio.com/foundry-webhook" value={whUrl} onChange={e => setWhUrl(e.target.value)} style={{ flex: 1 }} />
              <button
                type="button"
                className="button subtle small"
                disabled={task.pending || !whUrl.trim()}
                onClick={() =>
                  void task.run(async () => {
                    const created = await request<(typeof webhooks)[number]>("/webhooks/endpoints", "POST", {
                      url: whUrl.trim(),
                      events: ["order.completed", "license.activated", "playtest.feedback", "proposal.accepted"]
                    });
                    setWebhooks(prev => [created, ...prev]);
                    setWhUrl("");
                    toast("Webhook endpoint created with HMAC signing secret.");
                  })
                }
              >
                Add Endpoint
              </button>
            </div>
            {webhooks.map(ep => (
              <div key={ep.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", border: "1px solid var(--line)", borderRadius: 8, flexWrap: "wrap", gap: 8 }}>
                <span><code>{ep.url}</code> · {ep.events.join(", ")}</span>
                <button
                  type="button"
                  className="button subtle small"
                  onClick={() =>
                    void task.run(async () => {
                      const d = await request<{ ok: boolean; statusCode: number | null }>(`/webhooks/endpoints/${ep.id}/test`, "POST");
                      toast(d.ok ? `Webhook test passed (HTTP ${d.statusCode}).` : `Webhook test failed (${d.statusCode || "network error"}).`);
                    })
                  }
                >
                  Send Test Ping
                </button>
              </div>
            ))}
          </section>

          {/* Amity Studio Memory */}
          <section className="panel" style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap" }}>
              <h2 style={{ margin: 0 }}>Amity AI Studio Memory &amp; MCP Power Tools</h2>
              {!features["amity-studio-memory"] && <UpgradeLink feature="amity-studio-memory" />}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <Field label="Studio / Brand Name">
                <input value={amityMem.studioName} onChange={e => setAmityMem(m => ({ ...m, studioName: e.target.value }))} />
              </Field>
              <Field label="Tech Stack (comma separated)">
                <input value={amityMem.techStackText} onChange={e => setAmityMem(m => ({ ...m, techStackText: e.target.value }))} placeholder="TypeScript, Godot 4, Three.js" />
              </Field>
            </div>
            <Field label="Persistent Studio Instructions">
              <textarea rows={3} value={amityMem.persistentInstructions} onChange={e => setAmityMem(m => ({ ...m, persistentInstructions: e.target.value }))} placeholder="Keep release notes concise, highlight performance wins..." />
            </Field>
            <button
              type="button"
              className="button small"
              disabled={task.pending}
              onClick={() =>
                void task.run(async () => {
                  await request("/amity/studio-memory", "PUT", {
                    studioName: amityMem.studioName,
                    brandVoice: amityMem.brandVoice,
                    techStack: amityMem.techStackText.split(",").map(s => s.trim()).filter(Boolean),
                    persistentInstructions: amityMem.persistentInstructions,
                    savedPrompts: []
                  });
                  toast("Amity Studio Memory saved! Injected automatically into your Amity AI & MCP sessions.");
                })
              }
            >
              Save Amity Studio Memory
            </button>
          </section>
        </div>
      )}
    </AccountPage>
  );
}
