import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, Check, Copy, Star, Trash } from "@/components/icons";
import { AccountPage } from "../app/AccountLayout";
import { useApp, useTask } from "../app/state";
import { request } from "../services/api";
import { API_ROOT } from "../services/connection";
import { portfolioDestination } from "../services/portfolioDestination";
import { Link } from "../components/ApplicationNavigation";
import { UpgradeLink, useMembership } from "../components/MembershipTools";
import { Badge, DateLabel, ErrorBox, Field } from "../components/ui";
import { dollars } from "../components/ExpansionUI";
import { glintUrl } from "../domain/origins";
import {
  LINK_HUB_ACCENTS,
  LINK_HUB_THEME_LIST,
  LinkHubCanvas,
  type LinkHubThemeId
} from "./link-hub-themes";
import "./studio-toolkit.css";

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
  { id: "portfolio", label: "Portfolio" },
  { id: "links", label: "Link-in-Bio" },
  { id: "proposals", label: "Proposals" },
  { id: "licenses", label: "Licenses" },
  { id: "growth", label: "Affiliates & Drops" },
  { id: "gamedev", label: "Playtests" },
  { id: "jams", label: "Game Jams" },
  { id: "studio", label: "Studio Ops" }
];

type ToolkitContext = {
  portfolios: { id: string; title: string; state: string; visibility: string; theme: string }[];
  projects: { id: string; name: string; status: string }[];
  stores: { id: string; name: string; handle: string; state: string }[];
  products: {
    id: string;
    storeId: string;
    title: string;
    priceCents: number;
    state: string;
    isGlintGame: boolean;
    glintSlug?: string;
  }[];
  games: { id: string; title: string; slug: string; state: string }[];
  profile: { id: string; name: string; handle: string; avatar?: string; headline?: string } | null;
  ecosystem: {
    businessCardPath: string | null;
    portfolioUrl: string | null;
    portfolioMode?: "foundry" | "external" | "none";
    externalPortfolioUrl?: string | null;
    storefrontPath: string | null;
    storefrontName: string | null;
  };
};

type SavedPrompt = { id: string; title: string; mode: "fast" | "deep"; prompt: string };

const WEBHOOK_EVENTS = [
  { id: "order.completed", label: "Order completed" },
  { id: "license.activated", label: "License activated" },
  { id: "playtest.feedback", label: "Playtest feedback" },
  { id: "proposal.accepted", label: "Proposal accepted" }
] as const;

const JAM_ACCENTS = ["#a3e635", "#6366f1", "#0ea5e9", "#f59e0b", "#ec4899", "#10b981"] as const;

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function CopyTextButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="button subtle small"
      style={{ whiteSpace: "nowrap" }}
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        });
      }}
    >
      {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      <span>{copied ? "Copied" : label}</span>
    </button>
  );
}

export function StudioToolkit() {
  const { toast, refresh } = useApp();
  const task = useTask();
  const membership = useMembership();
  const [params, setParams] = useSearchParams();
  const activeTab = (TABS.find(t => t.id === params.get("tab"))?.id || "portfolio") as ToolkitTab;

  const setTab = (next: ToolkitTab) => {
    const p = new URLSearchParams(params);
    p.set("tab", next);
    setParams(p, { replace: true });
  };

  // --- Shared Member Context (real portfolios, projects, stores, products, Glint games) ---
  const [ctx, setCtx] = useState<ToolkitContext>({
    portfolios: [],
    projects: [],
    stores: [],
    products: [],
    games: [],
    profile: null,
    ecosystem: { businessCardPath: null, portfolioUrl: null, storefrontPath: null, storefrontName: null }
  });
  const [ctxLoaded, setCtxLoaded] = useState(false);

  const loadContext = () =>
    request<ToolkitContext>("/member-tools/toolkit-context")
      .then(data => {
        setCtx({
          portfolios: data.portfolios || [],
          projects: data.projects || [],
          stores: data.stores || [],
          products: data.products || [],
          games: data.games || [],
          profile: data.profile || null,
          ecosystem: data.ecosystem || {
            businessCardPath: null,
            portfolioUrl: null,
            storefrontPath: null,
            storefrontName: null
          }
        });
        return data;
      })
      .catch(() => undefined);

  useEffect(() => {
    void loadContext().finally(() => setCtxLoaded(true));
  }, []);

  // --- TAB 1: Portfolio & Leads (F2) ---
  const [portfolioId, setPortfolioId] = useState("");
  const [hasNdaPasscode, setHasNdaPasscode] = useState(false);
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

  useEffect(() => {
    if (!portfolioId && ctx.portfolios.length > 0) {
      const published = ctx.portfolios.find(p => p.state === "published") || ctx.portfolios[0];
      setPortfolioId(published.id);
    }
  }, [ctx.portfolios, portfolioId]);

  useEffect(() => {
    if (activeTab !== "portfolio" || !portfolioId) return;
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
        setPortfolioExtras({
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
  }, [activeTab, portfolioId]);

  // --- TAB 2: Link-in-Bio Hub (F3) ---
  const [linkHub, setLinkHub] = useState({
    enabled: true,
    slug: "",
    headline: "",
    bio: "",
    theme: "obsidian" as LinkHubThemeId,
    accentColor: "#6366f1",
    showBusinessCard: true,
    showPortfolio: true,
    showStorefront: true,
    showGlintGames: true,
    links: [] as { id: string; label: string; url: string; subtitle?: string; featured?: boolean }[]
  });
  const [newLinkLabel, setNewLinkLabel] = useState("");
  const [newLinkUrl, setNewLinkUrl] = useState("");
  const [newLinkSubtitle, setNewLinkSubtitle] = useState("");
  const [newLinkFeatured, setNewLinkFeatured] = useState(false);
  const [linkStats, setLinkStats] = useState<{ views30d: number; clicks30d: number } | null>(null);

  // --- TAB 3: Proposals & SOW (F4) ---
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
  const [propMilestones, setPropMilestones] = useState<
    { id: string; title: string; amountDollars: string; dueLabel: string }[]
  >([]);
  const [msTitle, setMsTitle] = useState("");
  const [msDollars, setMsDollars] = useState("");
  const [msDue, setMsDue] = useState("");

  // --- TAB 4: License Keys & Release Channels (F5) ---
  const [licenseProductId, setLicenseProductId] = useState("");
  const [maxActivations, setMaxActivations] = useState(3);
  const [licenseKeys, setLicenseKeys] = useState<
    { id: string; key: string; productId: string; channel: string; status: string; activations: unknown[]; maxActivations: number }[]
  >([]);
  const [releaseForm, setReleaseForm] = useState({
    channel: "stable" as "stable" | "beta",
    version: "1.1.0",
    changelog: ""
  });

  useEffect(() => {
    if (!licenseProductId && ctx.products.length > 0) setLicenseProductId(ctx.products[0].id);
  }, [ctx.products, licenseProductId]);

  // --- TAB 5: Affiliates, Order Bumps, Waitlists, Watermark & Spotlights (F11, F12) ---
  const [storefrontId, setStorefrontId] = useState("");
  const [affiliateEnabled, setAffiliateEnabled] = useState(true);
  const [affiliatePct, setAffiliatePct] = useState(20);
  const [affiliateCookieDays, setAffiliateCookieDays] = useState(30);
  const [affiliateTerms, setAffiliateTerms] = useState("Standard Foundry creator affiliate terms.");
  const [growthProductId, setGrowthProductId] = useState("");
  const [bumpProductId, setBumpProductId] = useState("");
  const [bumpHeadline, setBumpHeadline] = useState("Add the bonus starter kit (20% off)");
  const [bumpDiscount, setBumpDiscount] = useState(20);
  const [watermarkEnabled, setWatermarkEnabled] = useState(false);
  const [watermarkTemplate, setWatermarkTemplate] = useState("Licensed to {{buyerName}} · Order {{orderId}}");
  const [waitlistCount, setWaitlistCount] = useState<number | null>(null);
  const [waitlistSubject, setWaitlistSubject] = useState("");
  const [waitlistBody, setWaitlistBody] = useState("");
  const [spotlightChannel, setSpotlightChannel] = useState<"marketplace" | "glint">("marketplace");
  const [activeSpotlights, setActiveSpotlights] = useState<
    { id: string; productId: string; channel: string; expiresAt: string; status: string }[]
  >([]);

  useEffect(() => {
    if (!storefrontId && ctx.stores.length > 0) setStorefrontId(ctx.stores[0].id);
    if (!growthProductId && ctx.products.length > 0) setGrowthProductId(ctx.products[0].id);
  }, [ctx.stores, ctx.products, storefrontId, growthProductId]);

  useEffect(() => {
    if (activeTab !== "growth") return;
    request<{
      programs: { storefrontId: string; enabled: boolean; commissionPercent: number; cookieDays: number; terms: string }[];
    }>("/marketplace/growth/affiliates/program")
      .then(r => {
        const match = (r.programs || []).find(p => p.storefrontId === storefrontId) || r.programs?.[0];
        if (match) {
          setAffiliateEnabled(Boolean(match.enabled));
          setAffiliatePct(match.commissionPercent || 20);
          setAffiliateCookieDays(match.cookieDays || 30);
          setAffiliateTerms(match.terms || "Standard Foundry creator affiliate terms.");
        }
      })
      .catch(() => undefined);
    request<{ items: typeof activeSpotlights }>("/marketplace/spotlights/mine")
      .then(r => setActiveSpotlights(r.items || []))
      .catch(() => undefined);
  }, [activeTab, storefrontId]);

  useEffect(() => {
    if (activeTab !== "growth" || !growthProductId) return;
    request<{ bump?: { enabled: boolean; bumpProductId: string; headline: string; discountPercent: number } }>(
      `/marketplace/growth/order-bumps/${encodeURIComponent(growthProductId)}`
    )
      .then(r => {
        if (r.bump) {
          setBumpProductId(r.bump.bumpProductId || "");
          setBumpHeadline(r.bump.headline || "Add the bonus starter kit (20% off)");
          setBumpDiscount(r.bump.discountPercent ?? 20);
        }
      })
      .catch(() => undefined);
    request<{ watermark?: { enabled: boolean; template: string } }>(
      `/marketplace/watermark/${encodeURIComponent(growthProductId)}`
    )
      .then(r => {
        if (r.watermark) {
          setWatermarkEnabled(Boolean(r.watermark.enabled));
          setWatermarkTemplate(r.watermark.template || "Licensed to {{buyerName}} · Order {{orderId}}");
        }
      })
      .catch(() => undefined);
    request<{ count?: number; subscribers?: unknown[] }>(
      `/marketplace/growth/waitlists/${encodeURIComponent(growthProductId)}`
    )
      .then(r => setWaitlistCount(typeof r.count === "number" ? r.count : r.subscribers?.length ?? 0))
      .catch(() => setWaitlistCount(null));
  }, [activeTab, growthProductId]);

  // --- TAB 6: Playtests & Glint Telemetry (F6, F7) ---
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

  useEffect(() => {
    if (!telemetryGameId && ctx.games.length > 0) setTelemetryGameId(ctx.games[0].id);
  }, [ctx.games, telemetryGameId]);

  useEffect(() => {
    if (activeTab !== "gamedev" || !telemetryGameId) return;
    request<NonNullable<typeof telemetryData>>(
      `/glint/studio/games/${encodeURIComponent(telemetryGameId)}/telemetry`
    )
      .then(setTelemetryData)
      .catch(() => setTelemetryData(null));
  }, [activeTab, telemetryGameId]);

  // --- TAB 7: Game Jams ---
  const [jamSlugManual, setJamSlugManual] = useState(false);
  const [jamDurationDays, setJamDurationDays] = useState<2 | 7 | 14>(7);
  const [jamForm, setJamForm] = useState({
    title: "",
    slug: "",
    theme: "",
    description: "",
    badgeTitle: "",
    accentColor: "#a3e635"
  });
  const [existingJams, setExistingJams] = useState<
    { id: string; slug: string; title: string; theme: string; accentColor: string; submissionCount?: number }[]
  >([]);

  // --- TAB 8: Studio Ops (Portals, Scheduled Pulse, Webhooks, Amity Studio Memory, Verified Trust) ---
  const [portals, setPortals] = useState<{ id: string; title: string; clientName: string; shareToken: string }[]>([]);
  const [portalForm, setPortalForm] = useState({
    projectId: "",
    title: "",
    clientName: "",
    recipientEmail: "",
    passcode: ""
  });
  const [scheduledPosts, setScheduledPosts] = useState<
    { id: string; text: string; publishAt: string; status: string; sendDevlogDigest?: boolean }[]
  >([]);
  const [schedText, setSchedText] = useState("");
  const [schedAt, setSchedAt] = useState("");
  const [schedDigest, setSchedDigest] = useState(false);
  const [webhooks, setWebhooks] = useState<
    { id: string; url: string; events: string[]; enabled: boolean; secretPreview?: string }[]
  >([]);
  const [whUrl, setWhUrl] = useState("");
  const [whEvents, setWhEvents] = useState<string[]>([
    "order.completed",
    "license.activated",
    "playtest.feedback",
    "proposal.accepted"
  ]);
  const [amityMem, setAmityMem] = useState({
    studioName: "",
    brandVoice: "",
    techStackText: "",
    persistentInstructions: "",
    savedPrompts: [] as SavedPrompt[]
  });
  const [newPromptTitle, setNewPromptTitle] = useState("");
  const [newPromptMode, setNewPromptMode] = useState<"fast" | "deep">("deep");
  const [newPromptBody, setNewPromptBody] = useState("");
  const [verifiedStatus, setVerifiedStatus] = useState<{
    entitled: boolean;
    identityVerified: boolean;
    badgeActive: boolean;
  } | null>(null);

  useEffect(() => {
    if (!portalForm.projectId && ctx.projects.length > 0) {
      setPortalForm(p => ({ ...p, projectId: ctx.projects[0].id }));
    }
  }, [ctx.projects, portalForm.projectId]);

  // Lazy-load tab-specific endpoints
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
    } else if (activeTab === "jams") {
      request<{ items: typeof existingJams }>("/glint/jams")
        .then(r => setExistingJams(r.items || []))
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
      request<{
        memory: {
          studioName: string;
          brandVoice: string;
          techStack: string[];
          persistentInstructions: string;
          savedPrompts?: SavedPrompt[];
        };
      }>("/amity/studio-memory")
        .then(r => {
          if (r.memory) {
            setAmityMem({
              studioName: r.memory.studioName || "",
              brandVoice: r.memory.brandVoice || "",
              techStackText: (r.memory.techStack || []).join(", "),
              persistentInstructions: r.memory.persistentInstructions || "",
              savedPrompts: Array.isArray(r.memory.savedPrompts) ? r.memory.savedPrompts : []
            });
          }
        })
        .catch(() => undefined);
      request<{ entitled: boolean; identityVerified: boolean; badgeActive: boolean }>(
        "/member-tools/verified-badge"
      )
        .then(setVerifiedStatus)
        .catch(() => undefined);
    }
  }, [activeTab]);

  const features = membership.data?.features || {};
  const origin = typeof window !== "undefined" ? window.location.origin : "https://joinfoundry.xyz";
  const publicLinkUrl = linkHub.slug ? `${origin}/links/${encodeURIComponent(linkHub.slug)}` : "";
  const productMap = useMemo(() => new Map(ctx.products.map(p => [p.id, p])), [ctx.products]);
  const selectedPortfolio = ctx.portfolios.find(p => p.id === portfolioId);
  const selectedGrowthProduct = productMap.get(growthProductId);
  const selectedBumpProduct = productMap.get(bumpProductId);
  const bumpCandidates = ctx.products.filter(p => p.id !== growthProductId);

  const renderedWatermark = watermarkTemplate
    .replace(/\{\{buyerName\}\}/g, "Alex Rivera")
    .replace(/\{\{orderId\}\}/g, "ORD-2048")
    .replace(/\{\{buyerEmail\}\}/g, "alex@orbitgames.io");

  const moveLink = (index: number, delta: number) => {
    setLinkHub(h => {
      const next = [...h.links];
      const target = index + delta;
      if (target < 0 || target >= next.length) return h;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...h, links: next };
    });
  };

  const verifySnippet = `curl -X POST "${API_ROOT}/public/licenses/verify" \\
  -H "Content-Type: application/json" \\
  -d '{"key":"YOUR-LICENSE-KEY","productId":"${licenseProductId || "YOUR-PRODUCT-ID"}","machineId":"device-01","activate":true}'`;

  const parsedDeliverables = propForm.deliverablesText
    .split("\n")
    .map(s => s.trim())
    .filter(Boolean);

  return (
    <AccountPage
      title="Studio Tools"
      body="White-label portfolios, Link-in-Bio, client proposals, license keys, storefront growth, Glint playtests, game jams, and studio automation."
      actions={
        <Link className="button subtle small" to="/pricing">
          Plans &amp; Custom Packs
        </Link>
      }
    >
      <div className="studio-toolkit-root">
        <p className="info-box studio-tools-mobile-hint">
          Studio Tools is designed for desktop screens. You can still review or adjust settings here on mobile.
        </p>

        <div className="toolkit-tabs" role="tablist" aria-label="Studio Tools sections">
          {TABS.map(tab => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className="toolkit-tab"
              onClick={() => setTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <ErrorBox error={task.error} />

        {/* TAB 1: PORTFOLIO EXTRAS, NDA VAULT & LEADS */}
        {activeTab === "portfolio" && (
          <div className="toolkit-stack">
            {ctxLoaded && ctx.portfolios.length === 0 ? (
              <section className="toolkit-card">
                <div className="toolkit-card-head">
                  <div>
                    <h2>White-Label Portfolio, NDA Vault &amp; Hire Me</h2>
                    <p className="toolkit-card-sub">
                      Remove Foundry footer branding, protect confidential work with an NDA passcode,
                      and collect client inquiries directly on your Foundry-hosted portfolio.
                    </p>
                  </div>
                  {!features["white-label-portfolio"] && <UpgradeLink feature="white-label-portfolio" />}
                </div>

                {ctx.ecosystem.externalPortfolioUrl ? (
                  <>
                    <div className="toolkit-url-bar">
                      <div>
                        <strong style={{ fontSize: 13, display: "block", marginBottom: 2 }}>
                          External Portfolio Active
                        </strong>
                        <code>{ctx.ecosystem.externalPortfolioUrl}</code>
                      </div>
                      <div className="toolkit-row-actions">
                        <a
                          className="button subtle small"
                          href={ctx.ecosystem.externalPortfolioUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Open External Site
                        </a>
                        <Link className="button subtle small" to="/workspace/publishing">
                          Manage Destination
                        </Link>
                      </div>
                    </div>
                    <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: 1.55 }}>
                      Your portfolio link currently points to your external website. Import it to
                      automatically populate a Foundry portfolio with your title, bio, contact link,
                      and projects so you can enable White-Label branding, NDA passcode vaults, and
                      the Hire Me lead inbox right here.
                    </p>
                    <div className="toolkit-actions">
                      <button
                        type="button"
                        className="button small"
                        disabled={task.pending}
                        onClick={() =>
                          void task.run(async () => {
                            const externalUrl = ctx.ecosystem.externalPortfolioUrl;
                            if (!externalUrl) return;
                            const res = await portfolioDestination.importExternal({
                              externalUrl,
                              activate: true,
                              publish: true
                            });
                            await Promise.all([loadContext(), refresh?.()]);
                            setPortfolioId(res.portfolio.id);
                            toast(
                              `Imported "${res.imported.title}" with ${res.imported.totalWorkItems} work ${res.imported.totalWorkItems === 1 ? "item" : "items"}.`
                            );
                          })
                        }
                      >
                        {task.pending ? "Importing…" : "Import into Foundry Portfolio"}
                      </button>
                      <Link className="button subtle small" to="/workspace/publishing">
                        Open Portfolio Publishing
                      </Link>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: 1.55 }}>
                      Create a Foundry portfolio to unlock white-label branding, NDA passcode vaults,
                      and a built-in Hire Me inquiry inbox.
                    </p>
                    <div className="toolkit-actions">
                      <Link className="button small" to="/workspace/publishing">
                        Create Your Portfolio
                      </Link>
                    </div>
                  </>
                )}
              </section>
            ) : (
              <div className="toolkit-split">
                <section className="toolkit-card">
                  <div className="toolkit-card-head">
                    <div>
                      <h2>White-Label Portfolio, NDA Vault &amp; Hire Me</h2>
                      <p className="toolkit-card-sub">
                        Remove Foundry footer branding, protect confidential work with an NDA passcode,
                        and collect client inquiries directly on your portfolio.
                      </p>
                    </div>
                    {!features["white-label-portfolio"] && <UpgradeLink feature="white-label-portfolio" />}
                  </div>

                  <Field label="Select Portfolio">
                    <select
                      value={portfolioId}
                      onChange={e => setPortfolioId(e.target.value)}
                      aria-label="Select portfolio"
                    >
                      {ctx.portfolios.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.title} ({p.state} · {p.theme})
                        </option>
                      ))}
                    </select>
                  </Field>

                  {selectedPortfolio && (
                    <div className="toolkit-actions">
                      <Link
                        className="button subtle small"
                        to={`/workspace/portfolio/${encodeURIComponent(selectedPortfolio.id)}`}
                      >
                        Edit Portfolio &amp; Theme
                      </Link>
                      {ctx.profile && (
                        <Link
                          className="button subtle small"
                          to={`/portfolio/${encodeURIComponent(ctx.profile.id)}`}
                          >
                            Open Live Portfolio
                          </Link>
                        )}
                      </div>
                    )}

                    <label className="toolkit-check-line">
                      <input
                        type="checkbox"
                        checked={portfolioExtras.hideFoundryBranding}
                        onChange={e =>
                          setPortfolioExtras(p => ({ ...p, hideFoundryBranding: e.target.checked }))
                        }
                      />
                      Hide Foundry footer branding (White-Label)
                    </label>

                    <label className="toolkit-check-line">
                      <input
                        type="checkbox"
                        checked={portfolioExtras.ndaEnabled}
                        onChange={e =>
                          setPortfolioExtras(p => ({ ...p, ndaEnabled: e.target.checked }))
                        }
                      />
                      Protect portfolio behind an NDA Vault passcode
                    </label>

                    {portfolioExtras.ndaEnabled && (
                      <div className="toolkit-grid-2">
                        <Field
                          label={hasNdaPasscode ? "New Passcode (optional)" : "Vault Passcode (min 4 chars)"}
                        >
                          <input
                            type="password"
                            value={portfolioExtras.ndaPasscode}
                            onChange={e =>
                              setPortfolioExtras(p => ({ ...p, ndaPasscode: e.target.value }))
                            }
                            placeholder={hasNdaPasscode ? "Leave blank to keep current" : "Enter passcode"}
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

                    <label className="toolkit-check-line">
                      <input
                        type="checkbox"
                        checked={portfolioExtras.hireMeEnabled}
                        onChange={e =>
                          setPortfolioExtras(p => ({ ...p, hireMeEnabled: e.target.checked }))
                        }
                      />
                      Enable built-in &quot;Hire Me&quot; client lead form
                    </label>

                    {portfolioExtras.hireMeEnabled && (
                      <div className="toolkit-grid-2">
                        <Field label="Lead Form Headline">
                          <input
                            value={portfolioExtras.hireMeHeadline}
                            onChange={e =>
                              setPortfolioExtras(p => ({ ...p, hireMeHeadline: e.target.value }))
                            }
                          />
                        </Field>
                        <Field label="Availability &amp; Typical Budget">
                          <input
                            value={portfolioExtras.hireMeAvailability}
                            onChange={e =>
                              setPortfolioExtras(p => ({ ...p, hireMeAvailability: e.target.value }))
                            }
                            placeholder="Open Q1 · Projects from $2k+"
                          />
                        </Field>
                      </div>
                    )}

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
                                hideFoundryBranding: portfolioExtras.hideFoundryBranding,
                                ndaEnabled: portfolioExtras.ndaEnabled,
                                ndaHint: portfolioExtras.ndaHint,
                                ...(portfolioExtras.ndaPasscode
                                  ? { ndaPasscode: portfolioExtras.ndaPasscode }
                                  : {}),
                                hireMeEnabled: portfolioExtras.hireMeEnabled,
                                hireMeHeadline: portfolioExtras.hireMeHeadline,
                                hireMeAvailability: portfolioExtras.hireMeAvailability,
                                hireMeMinBudget: portfolioExtras.hireMeMinBudget
                              }
                            );
                            setHasNdaPasscode(Boolean(saved.hasPasscode || portfolioExtras.ndaPasscode));
                            setPortfolioExtras(p => ({ ...p, ndaPasscode: "" }));
                            toast("Portfolio white-label & NDA settings saved.");
                          })
                        }
                      >
                        Save Portfolio Settings
                      </button>
                    </div>
                  </section>

                  <aside className="toolkit-preview-sticky">
                <div className="toolkit-preview-chrome">
                  <strong>Visitor Preview</strong>
                  <span>{selectedPortfolio?.title || "Your Portfolio"}</span>
                </div>
                <div className="toolkit-doc-preview">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <strong style={{ fontSize: 15 }}>{selectedPortfolio?.title || "Portfolio Showcase"}</strong>
                    <Badge>{portfolioExtras.hideFoundryBranding ? "White-Label" : "Foundry Branded"}</Badge>
                  </div>

                  {portfolioExtras.ndaEnabled ? (
                    <div
                      style={{
                        padding: 14,
                        borderRadius: 10,
                        border: "1px solid var(--line-strong)",
                        background: "var(--surface-1)",
                        display: "grid",
                        gap: 8
                      }}
                    >
                      <strong style={{ fontSize: 14 }}>NDA Vault Protected</strong>
                      <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                        {portfolioExtras.ndaHint || "Visitors enter your passcode before viewing private case studies."}
                      </p>
                      <div
                        style={{
                          padding: "8px 10px",
                          borderRadius: 6,
                          border: "1px solid var(--line)",
                          fontSize: 12.5,
                          color: "var(--muted)"
                        }}
                      >
                        •••••••• (Passcode gate active)
                      </div>
                    </div>
                  ) : (
                    <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                      Publicly accessible without a passcode gate.
                    </p>
                  )}

                  {portfolioExtras.hireMeEnabled && (
                    <div
                      style={{
                        padding: 14,
                        borderRadius: 10,
                        border: "1px solid var(--accent)",
                        background: "var(--surface-1)",
                        display: "grid",
                        gap: 6
                      }}
                    >
                      <strong style={{ fontSize: 14 }}>
                        {portfolioExtras.hireMeHeadline || "Available for select work"}
                      </strong>
                      {portfolioExtras.hireMeAvailability && (
                        <span className="muted" style={{ fontSize: 12.5 }}>
                          {portfolioExtras.hireMeAvailability}
                        </span>
                      )}
                      <span style={{ fontSize: 12.5, color: "var(--accent)", fontWeight: 600 }}>
                        Built-in inquiry form sends straight to your Lead Inbox below
                      </span>
                    </div>
                  )}

                  {!portfolioExtras.hideFoundryBranding && (
                    <div className="muted" style={{ fontSize: 11.5, textAlign: "center", paddingTop: 6, borderTop: "1px solid var(--line)" }}>
                      Published with Foundry
                    </div>
                  )}
                </div>
              </aside>
              </div>
            )}

            {(ctx.portfolios.length > 0 || leads.length > 0) && (
              <section className="toolkit-card">
                <div className="toolkit-card-head">
                  <h2>Hire Me Lead Inbox ({leads.length})</h2>
                </div>
                {leads.length === 0 ? (
                  <p className="muted" style={{ margin: 0, fontSize: 14 }}>
                    {portfolioExtras.hireMeEnabled
                      ? "No portfolio inquiries received yet. Leads submitted on your portfolio will appear here."
                      : "Enable the Hire Me inquiry form above to collect client leads from your portfolio."}
                  </p>
                ) : (
                <div className="toolkit-list">
                  {leads.map(lead => (
                    <div key={lead.id} className="toolkit-row">
                      <div className="toolkit-row-main">
                        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                          <strong>{lead.senderName}</strong>
                          <span className="muted" style={{ fontSize: 13 }}>{lead.senderEmail}</span>
                          {lead.company && <Badge>{lead.company}</Badge>}
                          {lead.budget && <Badge>{lead.budget}</Badge>}
                          <Badge>{lead.status}</Badge>
                        </div>
                        <p style={{ margin: "6px 0 0", fontSize: 14 }}>{lead.message}</p>
                      </div>
                      <div className="toolkit-row-actions">
                        <button
                          type="button"
                          className="button subtle small"
                          onClick={() =>
                            void task.run(async () => {
                              await request(`/member-tools/portfolio-leads/${lead.id}`, "PATCH", {
                                status: "replied"
                              });
                              setLeads(prev =>
                                prev.map(l => (l.id === lead.id ? { ...l, status: "replied" } : l))
                              );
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
                              await request(`/member-tools/portfolio-leads/${lead.id}`, "PATCH", {
                                status: "archived"
                              });
                              setLeads(prev =>
                                prev.map(l => (l.id === lead.id ? { ...l, status: "archived" } : l))
                              );
                            })
                          }
                        >
                          Archive
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
            )}
          </div>
        )}

        {/* TAB 2: LINK-IN-BIO HUB WITH VISUAL THEME SWATCHES & LIVE PREVIEW */}
        {activeTab === "links" && (
          <div className="toolkit-split">
            <section className="toolkit-card">
              <div className="toolkit-card-head">
                <div>
                  <h2>Custom Link-in-Bio Hub</h2>
                  <p className="toolkit-card-sub">
                    One clean landing page connecting your Business Card, Portfolio, Storefront,
                    Glint games, and external links.
                  </p>
                </div>
                {!features["link-in-bio-hub"] && <UpgradeLink feature="link-in-bio-hub" />}
              </div>

              {publicLinkUrl && (
                <div className="toolkit-url-bar">
                  <div>
                    <code>{publicLinkUrl}</code>
                    {linkStats && (
                      <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                        Last 30 days: {linkStats.views30d} views · {linkStats.clicks30d} clicks
                      </div>
                    )}
                  </div>
                  <div className="toolkit-row-actions">
                    <CopyTextButton value={publicLinkUrl} label="Copy URL" />
                    <Link
                      className="button subtle small"
                      to={`/links/${encodeURIComponent(linkHub.slug)}`}
                    >
                      Open Live Page
                    </Link>
                  </div>
                </div>
              )}

              <div className="toolkit-grid-2">
                <Field label="Custom Slug" hint="Lowercase letters, numbers, and hyphens.">
                  <input
                    value={linkHub.slug}
                    onChange={e => setLinkHub(h => ({ ...h, slug: e.target.value.toLowerCase() }))}
                  />
                </Field>
                <Field label="Status">
                  <label className="toolkit-check-line" style={{ minHeight: 40 }}>
                    <input
                      type="checkbox"
                      checked={linkHub.enabled}
                      onChange={e => setLinkHub(h => ({ ...h, enabled: e.target.checked }))}
                    />
                    Public page live at /links/{linkHub.slug || "you"}
                  </label>
                </Field>
              </div>

              {/* Visual Theme Selector Cards */}
              <div style={{ display: "grid", gap: 8 }}>
                <strong style={{ fontSize: 13.5 }}>Theme</strong>
                <div className="toolkit-theme-grid" role="group" aria-label="Link-in-Bio theme">
                  {LINK_HUB_THEME_LIST.map(theme => (
                    <button
                      key={theme.id}
                      type="button"
                      className="toolkit-theme-card"
                      aria-pressed={linkHub.theme === theme.id}
                      onClick={() => setLinkHub(h => ({ ...h, theme: theme.id }))}
                    >
                      <div
                        className="toolkit-theme-swatch"
                        style={{ background: theme.bg, borderColor: theme.border }}
                      >
                        <div
                          className="toolkit-theme-swatch-bar"
                          style={{ width: "60%", background: theme.fg, opacity: 0.85 }}
                        />
                        <div
                          className="toolkit-theme-swatch-bar"
                          style={{ width: "100%", background: linkHub.accentColor }}
                        />
                      </div>
                      <div className="toolkit-theme-meta">
                        <strong>{theme.name}</strong>
                        <span>{theme.tagline}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Accent Color Swatches + Custom Color Picker */}
              <div style={{ display: "grid", gap: 8 }}>
                <strong style={{ fontSize: 13.5 }}>Accent Color</strong>
                <div className="toolkit-accent-row" role="group" aria-label="Accent color">
                  {LINK_HUB_ACCENTS.map(swatch => (
                    <button
                      key={swatch.hex}
                      type="button"
                      className="toolkit-accent-dot"
                      aria-label={swatch.name}
                      aria-pressed={linkHub.accentColor.toLowerCase() === swatch.hex.toLowerCase()}
                      title={swatch.name}
                      style={{ background: swatch.hex }}
                      onClick={() => setLinkHub(h => ({ ...h, accentColor: swatch.hex }))}
                    />
                  ))}
                  <label className="toolkit-accent-picker">
                    <input
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(linkHub.accentColor) ? linkHub.accentColor : "#6366f1"}
                      onChange={e => setLinkHub(h => ({ ...h, accentColor: e.target.value }))}
                      aria-label="Custom accent color"
                    />
                    <span>{linkHub.accentColor}</span>
                  </label>
                </div>
              </div>

              <Field label="Headline">
                <input
                  value={linkHub.headline}
                  maxLength={120}
                  onChange={e => setLinkHub(h => ({ ...h, headline: e.target.value }))}
                />
              </Field>
              <div>
                <Field label="Short Bio">
                  <textarea
                    rows={3}
                    maxLength={400}
                    value={linkHub.bio}
                    onChange={e => setLinkHub(h => ({ ...h, bio: e.target.value }))}
                  />
                </Field>
                <div className="toolkit-char-count">{linkHub.bio.length} / 400 characters</div>
              </div>

              <div style={{ display: "grid", gap: 8 }}>
                <strong style={{ fontSize: 13.5 }}>Auto-Linked Foundry Pages</strong>
                <div className="toolkit-check-row">
                  <label>
                    <input
                      type="checkbox"
                      checked={linkHub.showBusinessCard}
                      onChange={e => setLinkHub(h => ({ ...h, showBusinessCard: e.target.checked }))}
                    />
                    Business Card
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={linkHub.showPortfolio}
                      onChange={e => setLinkHub(h => ({ ...h, showPortfolio: e.target.checked }))}
                    />
                    Portfolio
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={linkHub.showStorefront}
                      onChange={e => setLinkHub(h => ({ ...h, showStorefront: e.target.checked }))}
                    />
                    Storefront
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={linkHub.showGlintGames}
                      onChange={e => setLinkHub(h => ({ ...h, showGlintGames: e.target.checked }))}
                    />
                    Glint Games
                  </label>
                </div>
              </div>

              <div className="toolkit-divider">
                <strong style={{ fontSize: 14 }}>Custom Links ({linkHub.links.length}/20)</strong>
                {linkHub.links.length > 0 && (
                  <div className="toolkit-list">
                    {linkHub.links.map((link, index) => (
                      <div key={link.id} className="toolkit-row">
                        <div className="toolkit-row-main">
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <strong>{link.label}</strong>
                            {link.featured && <Badge>Featured</Badge>}
                          </div>
                          <div className="muted" style={{ fontSize: 12.5, wordBreak: "break-all" }}>
                            {link.subtitle ? `${link.subtitle} · ` : ""}
                            {link.url}
                          </div>
                        </div>
                        <div className="toolkit-row-actions">
                          <button
                            type="button"
                            className="button subtle small"
                            title="Toggle featured accent highlight"
                            aria-pressed={Boolean(link.featured)}
                            onClick={() =>
                              setLinkHub(h => ({
                                ...h,
                                links: h.links.map(x =>
                                  x.id === link.id ? { ...x, featured: !x.featured } : x
                                )
                              }))
                            }
                          >
                            <Star size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="button subtle small"
                            aria-label={`Move ${link.label} up`}
                            disabled={index === 0}
                            onClick={() => moveLink(index, -1)}
                          >
                            <ArrowUp size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="button subtle small"
                            aria-label={`Move ${link.label} down`}
                            disabled={index === linkHub.links.length - 1}
                            onClick={() => moveLink(index, 1)}
                          >
                            <ArrowDown size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="button subtle small"
                            aria-label={`Remove ${link.label}`}
                            onClick={() =>
                              setLinkHub(h => ({ ...h, links: h.links.filter(x => x.id !== link.id) }))
                            }
                          >
                            <Trash size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="toolkit-grid-2">
                  <Field label="Link Label">
                    <input
                      placeholder="e.g., Steam Wishlist"
                      value={newLinkLabel}
                      onChange={e => setNewLinkLabel(e.target.value)}
                    />
                  </Field>
                  <Field label="Destination URL">
                    <input
                      placeholder="https://..."
                      value={newLinkUrl}
                      onChange={e => setNewLinkUrl(e.target.value)}
                    />
                  </Field>
                </div>
                <div className="toolkit-grid-2">
                  <Field label="Optional Subtitle">
                    <input
                      placeholder="e.g., Play the free demo"
                      value={newLinkSubtitle}
                      onChange={e => setNewLinkSubtitle(e.target.value)}
                    />
                  </Field>
                  <div style={{ display: "flex", alignItems: "flex-end", gap: 10 }}>
                    <label className="toolkit-check-line" style={{ minHeight: 40 }}>
                      <input
                        type="checkbox"
                        checked={newLinkFeatured}
                        onChange={e => setNewLinkFeatured(e.target.checked)}
                      />
                      Highlight with accent color
                    </label>
                  </div>
                </div>
                <div className="toolkit-actions">
                  <button
                    type="button"
                    className="button subtle small"
                    disabled={!newLinkLabel.trim() || !newLinkUrl.trim() || linkHub.links.length >= 20}
                    onClick={() => {
                      const rawUrl = newLinkUrl.trim();
                      const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
                      setLinkHub(h => ({
                        ...h,
                        links: [
                          ...h.links,
                          {
                            id: `lnk-${Date.now()}`,
                            label: newLinkLabel.trim(),
                            url,
                            ...(newLinkSubtitle.trim() ? { subtitle: newLinkSubtitle.trim() } : {}),
                            ...(newLinkFeatured ? { featured: true } : {})
                          }
                        ]
                      }));
                      setNewLinkLabel("");
                      setNewLinkUrl("");
                      setNewLinkSubtitle("");
                      setNewLinkFeatured(false);
                    }}
                  >
                    Add Custom Link
                  </button>
                </div>
              </div>

              <div className="toolkit-divider">
                <div className="toolkit-actions">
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
                </div>
              </div>
            </section>

            {/* LIVE INTERACTIVE PREVIEW */}
            <aside className="toolkit-preview-sticky" aria-label="Live Link-in-Bio preview">
              <div className="toolkit-preview-chrome">
                <strong>Live Theme Preview</strong>
                <span>
                  {LINK_HUB_THEME_LIST.find(t => t.id === linkHub.theme)?.name || "Obsidian"} · /links/
                  {linkHub.slug || ctx.profile?.handle || "you"}
                </span>
              </div>
              <LinkHubCanvas
                compact
                interactive={false}
                data={{
                  headline: linkHub.headline || ctx.profile?.name || "Your Name",
                  handle: ctx.profile?.handle || linkHub.slug || "handle",
                  bio: linkHub.bio,
                  theme: linkHub.theme,
                  accentColor: linkHub.accentColor,
                  ecosystem: {
                    businessCardPath: linkHub.showBusinessCard
                      ? ctx.ecosystem.businessCardPath || "/card/preview"
                      : null,
                    portfolioUrl: linkHub.showPortfolio
                      ? ctx.ecosystem.portfolioUrl || "/portfolio/preview"
                      : null,
                    storefrontPath: linkHub.showStorefront
                      ? ctx.ecosystem.storefrontPath || (ctx.stores[0] ? `/stores/${ctx.stores[0].handle}` : null)
                      : null,
                    storefrontName: ctx.ecosystem.storefrontName || ctx.stores[0]?.name || "Your Store",
                    glintGames: linkHub.showGlintGames ? ctx.games.slice(0, 3) : []
                  },
                  links: linkHub.links
                }}
              />
            </aside>
          </div>
        )}

        {/* TAB 3: FREELANCE PROPOSALS & SOW WITH LIVE DOCUMENT PREVIEW */}
        {activeTab === "proposals" && (
          <div className="toolkit-stack">
            <div className="toolkit-split">
              <section className="toolkit-card">
                <div className="toolkit-card-head">
                  <div>
                    <h2>Create Proposal / Statement of Work</h2>
                    <p className="toolkit-card-sub">
                      Send a clean shareable SOW link with real-time view receipts and 1-click
                      conversion into a Foundry engagement.
                    </p>
                  </div>
                  {!features["freelance-proposals"] && <UpgradeLink feature="freelance-proposals" />}
                </div>

                <div className="toolkit-grid-2">
                  <Field label="Proposal Title">
                    <input
                      value={propForm.title}
                      onChange={e => setPropForm(f => ({ ...f, title: e.target.value }))}
                      placeholder="Multiplayer Netcode & UI Sprint"
                    />
                  </Field>
                  <Field label="Client Name">
                    <input
                      value={propForm.clientName}
                      onChange={e => setPropForm(f => ({ ...f, clientName: e.target.value }))}
                      placeholder="Alex Rivera"
                    />
                  </Field>
                  <Field label="Client Company (optional)">
                    <input
                      value={propForm.clientCompany}
                      onChange={e => setPropForm(f => ({ ...f, clientCompany: e.target.value }))}
                      placeholder="Orbit Games"
                    />
                  </Field>
                  <Field label="Client Email (optional)">
                    <input
                      type="email"
                      value={propForm.clientEmail}
                      onChange={e => setPropForm(f => ({ ...f, clientEmail: e.target.value }))}
                      placeholder="alex@orbitgames.io"
                    />
                  </Field>
                  <Field label="Total Quote (USD)">
                    <input
                      type="number"
                      min={0}
                      value={propForm.totalDollars}
                      onChange={e => setPropForm(f => ({ ...f, totalDollars: e.target.value }))}
                    />
                  </Field>
                  <Field label="Timeline">
                    <input
                      value={propForm.timeline}
                      onChange={e => setPropForm(f => ({ ...f, timeline: e.target.value }))}
                    />
                  </Field>
                </div>

                <Field label="Scope Summary">
                  <textarea
                    rows={2}
                    value={propForm.summary}
                    onChange={e => setPropForm(f => ({ ...f, summary: e.target.value }))}
                    placeholder="Brief overview of the work, goals, and key constraints..."
                  />
                </Field>

                <Field label="Deliverables (one per line)">
                  <textarea
                    rows={3}
                    value={propForm.deliverablesText}
                    onChange={e => setPropForm(f => ({ ...f, deliverablesText: e.target.value }))}
                    placeholder={"Authoritative lobby & room sync\nPlayable UI prototype\nDeployment handoff"}
                  />
                </Field>

                <div className="toolkit-divider">
                  <strong style={{ fontSize: 13.5 }}>Payment Milestones (optional)</strong>
                  {propMilestones.map(m => (
                    <div key={m.id} className="toolkit-row">
                      <div className="toolkit-row-main">
                        <strong>{m.title}</strong> · {dollars(Math.round(Number(m.amountDollars || 0) * 100))}
                        {m.dueLabel ? ` · ${m.dueLabel}` : ""}
                      </div>
                      <button
                        type="button"
                        className="button subtle small"
                        onClick={() => setPropMilestones(prev => prev.filter(x => x.id !== m.id))}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  <div className="toolkit-grid-2">
                    <input
                      placeholder="Milestone title (e.g., Kickoff Deposit)"
                      value={msTitle}
                      onChange={e => setMsTitle(e.target.value)}
                    />
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        type="number"
                        min={0}
                        placeholder="USD"
                        value={msDollars}
                        onChange={e => setMsDollars(e.target.value)}
                        style={{ width: 100 }}
                      />
                      <input
                        placeholder="Due (e.g., Week 1)"
                        value={msDue}
                        onChange={e => setMsDue(e.target.value)}
                        style={{ flex: 1 }}
                      />
                      <button
                        type="button"
                        className="button subtle small"
                        disabled={!msTitle.trim()}
                        onClick={() => {
                          setPropMilestones(prev => [
                            ...prev,
                            {
                              id: `ms-${Date.now()}`,
                              title: msTitle.trim(),
                              amountDollars: msDollars || "0",
                              dueLabel: msDue.trim()
                            }
                          ]);
                          setMsTitle("");
                          setMsDollars("");
                          setMsDue("");
                        }}
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>

                <Field label="Terms">
                  <textarea
                    rows={2}
                    value={propForm.terms}
                    onChange={e => setPropForm(f => ({ ...f, terms: e.target.value }))}
                  />
                </Field>

                <div className="toolkit-actions">
                  <button
                    type="button"
                    className="button small"
                    disabled={task.pending || !propForm.title.trim() || !propForm.clientName.trim()}
                    onClick={() =>
                      void task.run(async () => {
                        const created = await request<(typeof proposals)[number]>(
                          "/member-tools/proposals",
                          "POST",
                          {
                            title: propForm.title.trim(),
                            clientName: propForm.clientName.trim(),
                            clientEmail: propForm.clientEmail.trim(),
                            clientCompany: propForm.clientCompany.trim(),
                            summary: propForm.summary.trim(),
                            deliverables: parsedDeliverables,
                            milestones: propMilestones.map(m => ({
                              id: m.id,
                              title: m.title,
                              amountCents: Math.round(Number(m.amountDollars || 0) * 100),
                              dueLabel: m.dueLabel
                            })),
                            totalCents: Math.round(Number(propForm.totalDollars || 0) * 100),
                            timeline: propForm.timeline.trim(),
                            terms: propForm.terms.trim(),
                            status: "sent"
                          }
                        );
                        setProposals(prev => [created, ...prev]);
                        setPropForm(f => ({ ...f, title: "", clientName: "", clientCompany: "", clientEmail: "", summary: "", deliverablesText: "" }));
                        setPropMilestones([]);
                        toast("Proposal created! Copy its share link below to track client view receipts.");
                      })
                    }
                  >
                    Create Shareable Proposal
                  </button>
                </div>
              </section>

              <aside className="toolkit-preview-sticky" aria-label="Live proposal preview">
                <div className="toolkit-preview-chrome">
                  <strong>Client Document Preview</strong>
                  <span>Live SOW</span>
                </div>
                <div className="toolkit-doc-preview">
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
                    <div>
                      <div className="eyebrow" style={{ margin: 0, fontSize: 11 }}>Statement of Work</div>
                      <h3 style={{ marginTop: 4 }}>{propForm.title || "Proposal Title"}</h3>
                      <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
                        Prepared for <strong>{propForm.clientName || "Client Name"}</strong>
                        {propForm.clientCompany ? ` (${propForm.clientCompany})` : ""}
                      </p>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <strong style={{ fontSize: 20 }}>
                        {dollars(Math.round(Number(propForm.totalDollars || 0) * 100))}
                      </strong>
                      <div className="muted" style={{ fontSize: 12 }}>{propForm.timeline}</div>
                    </div>
                  </div>
                  {propForm.summary && <p style={{ margin: 0, fontSize: 13.5 }}>{propForm.summary}</p>}
                  {parsedDeliverables.length > 0 && (
                    <div>
                      <strong style={{ fontSize: 13 }}>Deliverables</strong>
                      <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 13 }}>
                        {parsedDeliverables.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {propMilestones.length > 0 && (
                    <div style={{ display: "grid", gap: 6 }}>
                      <strong style={{ fontSize: 13 }}>Milestones</strong>
                      {propMilestones.map(m => (
                        <div key={m.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                          <span>{m.title}{m.dueLabel ? ` (${m.dueLabel})` : ""}</span>
                          <strong>{dollars(Math.round(Number(m.amountDollars || 0) * 100))}</strong>
                        </div>
                      ))}
                    </div>
                  )}
                  {propForm.terms && (
                    <p className="muted" style={{ margin: 0, fontSize: 12.5, paddingTop: 10, borderTop: "1px solid var(--line)" }}>
                      {propForm.terms}
                    </p>
                  )}
                </div>
              </aside>
            </div>

            <section className="toolkit-card">
              <div className="toolkit-card-head">
                <h2>Sent Proposals &amp; View Receipts ({proposals.length})</h2>
              </div>
              {proposals.length === 0 ? (
                <p className="muted" style={{ margin: 0, fontSize: 14 }}>
                  No proposals created yet. Draft one above to get a shareable link with view tracking.
                </p>
              ) : (
                <div className="toolkit-list">
                  {proposals.map(p => {
                    const shareUrl = `${origin}/proposal/${encodeURIComponent(p.shareToken)}`;
                    return (
                      <div key={p.id} className="toolkit-row">
                        <div className="toolkit-row-main">
                          <strong>{p.title}</strong> · {p.clientName} · <strong>{dollars(p.totalCents)}</strong>{" "}
                          <Badge>{p.status}</Badge>
                          <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                            {p.viewCount > 0 ? (
                              <>
                                Viewed {p.viewCount}x
                                {p.firstViewedAt ? (
                                  <>
                                    {" "}
                                    (first opened <DateLabel value={p.firstViewedAt} />)
                                  </>
                                ) : (
                                  ""
                                )}
                              </>
                            ) : (
                              "Not opened yet"
                            )}
                          </div>
                        </div>
                        <div className="toolkit-row-actions">
                          <CopyTextButton value={shareUrl} label="Copy Link" />
                          <Link
                            className="button subtle small"
                            to={`/proposal/${encodeURIComponent(p.shareToken)}`}
                          >
                            Open
                          </Link>
                          {!p.convertedEngagementId && (
                            <button
                              type="button"
                              className="button subtle small"
                              onClick={() =>
                                void task.run(async () => {
                                  const res = await request<{ engagementId: string }>(
                                    `/member-tools/proposals/${p.id}/convert`,
                                    "POST",
                                    {}
                                  );
                                  setProposals(prev =>
                                    prev.map(x =>
                                      x.id === p.id
                                        ? { ...x, status: "converted", convertedEngagementId: res.engagementId }
                                        : x
                                    )
                                  );
                                  toast("Converted to engagement draft!");
                                })
                              }
                            >
                              Convert to Engagement
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 4: LICENSE KEYS & RELEASE CHANNELS */}
        {activeTab === "licenses" && (
          <div className="toolkit-stack">
            <section className="toolkit-card">
              <div className="toolkit-card-head">
                <div>
                  <h2>License Key API &amp; Release Channels</h2>
                  <p className="toolkit-card-sub">
                    Issue verifiable software/asset license keys and notify buyers when you ship a
                    new stable or beta release.
                  </p>
                </div>
                {!features["license-key-api"] && <UpgradeLink feature="license-key-api" />}
              </div>

              {ctxLoaded && ctx.products.length === 0 ? (
                <div className="toolkit-empty">
                  <p>Publish a Marketplace product first to issue license keys and send release updates.</p>
                  <Link className="button small" to="/workspace/store">
                    Open My Store
                  </Link>
                </div>
              ) : (
                <>
                  <div className="toolkit-grid-2">
                    <Field label="Marketplace Product">
                      <select
                        value={licenseProductId}
                        onChange={e => setLicenseProductId(e.target.value)}
                      >
                        {ctx.products.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.title} ({p.priceCents ? dollars(p.priceCents) : "Free"})
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Max Device Activations">
                      <select
                        value={maxActivations}
                        onChange={e => setMaxActivations(Number(e.target.value))}
                      >
                        <option value={1}>1 device</option>
                        <option value={3}>3 devices (Standard)</option>
                        <option value={5}>5 devices</option>
                        <option value={10}>10 devices (Studio)</option>
                      </select>
                    </Field>
                  </div>

                  <div className="toolkit-actions">
                    <button
                      type="button"
                      className="button small"
                      disabled={task.pending || !licenseProductId}
                      onClick={() =>
                        void task.run(async () => {
                          const created = await request<(typeof licenseKeys)[number]>(
                            "/marketplace/licenses",
                            "POST",
                            {
                              productId: licenseProductId,
                              channel: releaseForm.channel,
                              maxActivations
                            }
                          );
                          setLicenseKeys(prev => [created, ...prev]);
                          toast(`Issued key ${created.key}`);
                        })
                      }
                    >
                      Generate License Key
                    </button>
                  </div>

                  <div className="toolkit-divider">
                    <strong style={{ fontSize: 14 }}>Notify Buyers of a New Release</strong>
                    <div className="toolkit-grid-2">
                      <Field label="Release Channel">
                        <select
                          value={releaseForm.channel}
                          onChange={e =>
                            setReleaseForm(r => ({
                              ...r,
                              channel: e.target.value as "stable" | "beta"
                            }))
                          }
                        >
                          <option value="stable">Stable</option>
                          <option value="beta">Beta</option>
                        </select>
                      </Field>
                      <Field label="Version">
                        <input
                          value={releaseForm.version}
                          onChange={e => setReleaseForm(r => ({ ...r, version: e.target.value }))}
                        />
                      </Field>
                    </div>
                    <Field label="Changelog Announcement to Buyers">
                      <textarea
                        rows={3}
                        value={releaseForm.changelog}
                        onChange={e => setReleaseForm(r => ({ ...r, changelog: e.target.value }))}
                        placeholder="Bug fixes, performance improvements, new assets..."
                      />
                    </Field>
                    <div className="toolkit-actions">
                      <button
                        type="button"
                        className="button subtle small"
                        disabled={
                          task.pending || !licenseProductId || releaseForm.changelog.trim().length < 5
                        }
                        onClick={() =>
                          void task.run(async () => {
                            const res = await request<{ notifiedBuyers: number }>(
                              `/marketplace/licenses/channels/${encodeURIComponent(licenseProductId)}/notify`,
                              "POST",
                              releaseForm
                            );
                            toast(`Queued changelog email for ${res.notifiedBuyers} buyer(s).`);
                            setReleaseForm(r => ({ ...r, changelog: "" }));
                          })
                        }
                      >
                        Notify Buyers of New Release
                      </button>
                    </div>
                  </div>

                  <div className="toolkit-divider">
                    <strong style={{ fontSize: 13.5 }}>Public License Verification Endpoint</strong>
                    <div className="toolkit-code-box">
                      <pre>{verifySnippet}</pre>
                      <CopyTextButton value={verifySnippet} label="Copy curl" />
                    </div>
                  </div>
                </>
              )}
            </section>

            {(ctx.products.length > 0 || licenseKeys.length > 0) && (
              <section className="toolkit-card">
                <div className="toolkit-card-head">
                  <h2>Issued License Keys ({licenseKeys.length})</h2>
                </div>
                {licenseKeys.length === 0 ? (
                  <p className="muted" style={{ margin: 0, fontSize: 14 }}>
                    No license keys generated yet. Pick a product above to issue your first key.
                  </p>
                ) : (
                <div className="toolkit-list">
                  {licenseKeys.map(k => {
                    const prod = productMap.get(k.productId);
                    return (
                      <div key={k.id} className="toolkit-row">
                        <div className="toolkit-row-main">
                          <code>{k.key}</code> · {prod ? prod.title : k.productId} · {k.channel} ·{" "}
                          {k.activations.length}/{k.maxActivations} activations <Badge>{k.status}</Badge>
                        </div>
                        <div className="toolkit-row-actions">
                          <CopyTextButton value={k.key} label="Copy Key" />
                          {k.status === "active" && (
                            <button
                              type="button"
                              className="button subtle small"
                              onClick={() =>
                                void task.run(async () => {
                                  await request(`/marketplace/licenses/${k.id}/revoke`, "PATCH");
                                  setLicenseKeys(prev =>
                                    prev.map(x => (x.id === k.id ? { ...x, status: "revoked" } : x))
                                  );
                                })
                              }
                            >
                              Revoke
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
            )}
          </div>
        )}

        {/* TAB 5: AFFILIATES, ORDER BUMPS, WAITLISTS, WATERMARKING & SPOTLIGHTS */}
        {activeTab === "growth" && (
          <div className="toolkit-stack">
            <section className="toolkit-card">
              <div className="toolkit-card-head">
                <div>
                  <h2>Creator Affiliate Program (10% to 30%)</h2>
                  <p className="toolkit-card-sub">
                    Reward creators and partners with tracked referral payouts on every storefront sale.
                  </p>
                </div>
                {!features["creator-affiliates"] && <UpgradeLink feature="creator-affiliates" />}
              </div>

              {ctxLoaded && ctx.stores.length === 0 ? (
                <div className="toolkit-empty">
                  <p>Create a Marketplace storefront first to enable creator affiliate links.</p>
                  <Link className="button small" to="/workspace/store">
                    Set Up My Store
                  </Link>
                </div>
              ) : (
                <>
                  <div className="toolkit-grid-2">
                    <Field label="Storefront">
                      <select value={storefrontId} onChange={e => setStorefrontId(e.target.value)}>
                        {ctx.stores.map(s => (
                          <option key={s.id} value={s.id}>
                            {s.name} (/stores/{s.handle})
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Referral Commission (%)">
                      <input
                        type="number"
                        min={10}
                        max={30}
                        value={affiliatePct}
                        onChange={e => setAffiliatePct(Number(e.target.value))}
                      />
                    </Field>
                  </div>
                  <div className="toolkit-grid-2">
                    <Field label="Attribution Cookie Window (days)">
                      <input
                        type="number"
                        min={7}
                        max={90}
                        value={affiliateCookieDays}
                        onChange={e => setAffiliateCookieDays(Number(e.target.value))}
                      />
                    </Field>
                    <Field label="Program Status">
                      <label className="toolkit-check-line" style={{ minHeight: 40 }}>
                        <input
                          type="checkbox"
                          checked={affiliateEnabled}
                          onChange={e => setAffiliateEnabled(e.target.checked)}
                        />
                        Accept affiliate referrals ({affiliatePct}% payout)
                      </label>
                    </Field>
                  </div>
                  <div className="toolkit-actions">
                    <button
                      type="button"
                      className="button small"
                      disabled={task.pending || !storefrontId}
                      onClick={() =>
                        void task.run(async () => {
                          await request("/marketplace/growth/affiliates/program", "PUT", {
                            storefrontId,
                            enabled: affiliateEnabled,
                            commissionPercent: affiliatePct,
                            cookieDays: affiliateCookieDays,
                            terms: affiliateTerms
                          });
                          toast(
                            affiliateEnabled
                              ? `Affiliate program saved at ${affiliatePct}% commission.`
                              : "Affiliate program paused."
                          );
                        })
                      }
                    >
                      Save Affiliate Program
                    </button>
                  </div>
                </>
              )}
            </section>

            <section className="toolkit-card">
              <div className="toolkit-card-head">
                <div>
                  <h2>Product Growth: Order Bumps, Spotlights, Watermarks &amp; Waitlists</h2>
                  <p className="toolkit-card-sub">
                    Pick any product below to configure checkout upsells, featured spotlights,
                    download watermarking, and waitlist launch broadcasts.
                  </p>
                </div>
              </div>

              {ctxLoaded && ctx.products.length === 0 ? (
                <div className="toolkit-empty">
                  <p>Publish a Marketplace product or Glint game to configure order bumps, spotlights, and waitlists.</p>
                  <Link className="button small" to="/workspace/store">
                    Open My Store
                  </Link>
                </div>
              ) : (
                <>
                  <Field label="Selected Product / Glint Game">
                    <select
                      value={growthProductId}
                      onChange={e => setGrowthProductId(e.target.value)}
                    >
                      {ctx.products.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.title} ({p.isGlintGame ? "Glint Game" : "Marketplace"} ·{" "}
                          {p.priceCents ? dollars(p.priceCents) : "Free"})
                        </option>
                      ))}
                    </select>
                  </Field>

                  {/* Order Bump + Live Checkout Card Preview */}
                  <div className="toolkit-divider">
                    <strong style={{ fontSize: 15 }}>Checkout Order Bump</strong>
                    <div className="toolkit-grid-2">
                      <Field label="Companion Add-On Product">
                        <select
                          value={bumpProductId}
                          onChange={e => setBumpProductId(e.target.value)}
                        >
                          <option value="">Choose a companion product...</option>
                          {bumpCandidates.map(p => (
                            <option key={p.id} value={p.id}>
                              {p.title} ({p.priceCents ? dollars(p.priceCents) : "Free"})
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Discount (%)">
                        <input
                          type="number"
                          min={0}
                          max={60}
                          value={bumpDiscount}
                          onChange={e => setBumpDiscount(Number(e.target.value))}
                        />
                      </Field>
                    </div>
                    <Field label="Order Bump Headline">
                      <input
                        value={bumpHeadline}
                        onChange={e => setBumpHeadline(e.target.value)}
                      />
                    </Field>
                    {selectedBumpProduct && (
                      <div className="toolkit-row" style={{ borderColor: "var(--accent)" }}>
                        <div className="toolkit-row-main">
                          <Badge>Checkout Preview</Badge>
                          <div style={{ marginTop: 6 }}>
                            <strong>{bumpHeadline || selectedBumpProduct.title}</strong>
                          </div>
                          <span className="muted" style={{ fontSize: 12.5 }}>
                            Add {selectedBumpProduct.title} with {bumpDiscount}% off when buying{" "}
                            {selectedGrowthProduct?.title}
                          </span>
                        </div>
                        <strong>
                          {dollars(
                            Math.round((selectedBumpProduct.priceCents * (100 - bumpDiscount)) / 100)
                          )}
                        </strong>
                      </div>
                    )}
                    <div className="toolkit-actions">
                      <button
                        type="button"
                        className="button subtle small"
                        disabled={task.pending || !growthProductId || !bumpProductId}
                        onClick={() =>
                          void task.run(async () => {
                            await request(
                              `/marketplace/growth/order-bumps/${encodeURIComponent(growthProductId)}`,
                              "PUT",
                              {
                                enabled: true,
                                bumpProductId,
                                headline: bumpHeadline.trim(),
                                pitch: "",
                                discountPercent: bumpDiscount
                              }
                            );
                            toast("Checkout order bump saved!");
                          })
                        }
                      >
                        Save Order Bump
                      </button>
                    </div>
                  </div>

                  {/* 7-Day Spotlight */}
                  <div className="toolkit-divider">
                    <strong style={{ fontSize: 15 }}>7-Day Featured Spotlight</strong>
                    <div className="toolkit-actions">
                      <select
                        value={spotlightChannel}
                        onChange={e =>
                          setSpotlightChannel(e.target.value as "marketplace" | "glint")
                        }
                        style={{ width: "auto" }}
                      >
                        <option value="marketplace">Marketplace Spotlight</option>
                        <option value="glint">Glint Spotlight</option>
                      </select>
                      <button
                        type="button"
                        className="button subtle small"
                        disabled={task.pending || !growthProductId}
                        onClick={() =>
                          void task.run(async () => {
                            await request("/marketplace/spotlights/activate", "POST", {
                              productId: growthProductId,
                              channel: spotlightChannel
                            });
                            toast("7-Day Featured Spotlight activated!");
                            const fresh = await request<{ items: typeof activeSpotlights }>(
                              "/marketplace/spotlights/mine"
                            );
                            setActiveSpotlights(fresh.items || []);
                          })
                        }
                      >
                        Activate 7-Day Spotlight
                      </button>
                    </div>
                    {activeSpotlights.length > 0 && (
                      <div className="toolkit-list">
                        {activeSpotlights.map(sp => (
                          <div key={sp.id} className="toolkit-row">
                            <span>
                              <strong>{productMap.get(sp.productId)?.title || sp.productId}</strong> ·{" "}
                              {sp.channel} <Badge>{sp.status}</Badge>
                            </span>
                            <span className="muted" style={{ fontSize: 12.5 }}>
                              Ends <DateLabel value={sp.expiresAt} />
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Buyer Watermarking + Live Stamp Preview */}
                  <div className="toolkit-divider">
                    <strong style={{ fontSize: 15 }}>Buyer Download Watermarking</strong>
                    <label className="toolkit-check-line">
                      <input
                        type="checkbox"
                        checked={watermarkEnabled}
                        onChange={e => setWatermarkEnabled(e.target.checked)}
                      />
                      Stamp buyer details &amp; order ID on PDF/image downloads (Studio)
                    </label>
                    <Field
                      label="Watermark Stamp Template"
                      hint="Supports {{buyerName}}, {{orderId}}, and {{buyerEmail}}."
                    >
                      <input
                        value={watermarkTemplate}
                        onChange={e => setWatermarkTemplate(e.target.value)}
                      />
                    </Field>
                    <div className="toolkit-watermark-preview" aria-label="Live watermark preview">
                      <strong style={{ fontSize: 13.5 }}>
                        {selectedGrowthProduct?.title || "Sample Asset Pack"}.pdf
                      </strong>
                      <span className="muted" style={{ fontSize: 12.5 }}>
                        Buyer download preview with live diagonal stamp overlay
                      </span>
                      <div className="toolkit-watermark-stamp" style={{ opacity: watermarkEnabled ? 0.4 : 0.14 }}>
                        {renderedWatermark}
                      </div>
                    </div>
                    <div className="toolkit-actions">
                      <button
                        type="button"
                        className="button subtle small"
                        disabled={task.pending || !growthProductId}
                        onClick={() =>
                          void task.run(async () => {
                            await request(
                              `/marketplace/watermark/${encodeURIComponent(growthProductId)}`,
                              "PUT",
                              {
                                enabled: watermarkEnabled,
                                template: watermarkTemplate,
                                opacity: 0.35
                              }
                            );
                            toast("Buyer watermarking settings saved.");
                          })
                        }
                      >
                        Save Watermark Settings
                      </button>
                    </div>
                  </div>

                  {/* Pre-Launch Waitlist Broadcast */}
                  <div className="toolkit-divider">
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <strong style={{ fontSize: 15 }}>Pre-Launch Waitlist Drop Broadcast</strong>
                      {waitlistCount !== null && (
                        <Badge>
                          {waitlistCount} {waitlistCount === 1 ? "subscriber" : "subscribers"}
                        </Badge>
                      )}
                    </div>
                    <Field label="Drop Email Subject">
                      <input
                        placeholder="It's live! Download v1.0 now"
                        value={waitlistSubject}
                        onChange={e => setWaitlistSubject(e.target.value)}
                      />
                    </Field>
                    <Field label="Launch Message">
                      <textarea
                        rows={2}
                        placeholder="Write your launch update to waitlist subscribers..."
                        value={waitlistBody}
                        onChange={e => setWaitlistBody(e.target.value)}
                      />
                    </Field>
                    <div className="toolkit-actions">
                      <button
                        type="button"
                        className="button subtle small"
                        disabled={
                          task.pending || !growthProductId || waitlistSubject.trim().length < 4
                        }
                        onClick={() =>
                          void task.run(async () => {
                            const res = await request<{ queued: number }>(
                              `/marketplace/growth/waitlists/${encodeURIComponent(growthProductId)}/broadcast`,
                              "POST",
                              {
                                subject: waitlistSubject.trim(),
                                message: waitlistBody.trim()
                              }
                            );
                            toast(`Broadcast queued for ${res.queued} waitlist subscriber(s).`);
                            setWaitlistSubject("");
                            setWaitlistBody("");
                          })
                        }
                      >
                        Send Waitlist Broadcast
                      </button>
                    </div>
                  </div>
                </>
              )}
            </section>
          </div>
        )}

        {/* TAB 6: PLAYTESTS -> KANBAN & GLINT TELEMETRY */}
        {activeTab === "gamedev" && (
          <div className="toolkit-stack">
            <section className="toolkit-card">
              <div className="toolkit-card-head">
                <div>
                  <h2>Private Playtest Vault &rarr; Alloy Kanban</h2>
                  <p className="toolkit-card-sub">
                    Distribute gated playtest keys and route tester bug reports straight onto your
                    project Kanban board.
                  </p>
                </div>
                {!features["private-playtests"] && <UpgradeLink feature="private-playtests" />}
              </div>

              <div className="toolkit-grid-2">
                <Field label="Playtest Title">
                  <input
                    value={vaultForm.title}
                    onChange={e => setVaultForm(v => ({ ...v, title: e.target.value }))}
                    placeholder="Combat Alpha Build"
                  />
                </Field>
                <Field label="Version">
                  <input
                    value={vaultForm.versionLabel}
                    onChange={e => setVaultForm(v => ({ ...v, versionLabel: e.target.value }))}
                  />
                </Field>
                <Field label="Glint Game (optional)">
                  <select
                    value={vaultForm.gameId}
                    onChange={e => setVaultForm(v => ({ ...v, gameId: e.target.value }))}
                  >
                    <option value="">Standalone / External build</option>
                    {ctx.games.map(g => (
                      <option key={g.id} value={g.id}>
                        {g.title} ({g.state})
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Linked Foundry Project (auto Kanban cards)">
                  <select
                    value={vaultForm.kanbanProjectId}
                    onChange={e => setVaultForm(v => ({ ...v, kanbanProjectId: e.target.value }))}
                  >
                    <option value="">Don&apos;t link a Kanban board yet</option>
                    {ctx.projects.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <div className="toolkit-actions">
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
                        ...(vaultForm.gameId ? { gameId: vaultForm.gameId } : {}),
                        ...(vaultForm.kanbanProjectId
                          ? { kanbanProjectId: vaultForm.kanbanProjectId }
                          : {}),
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
              </div>

              <div className="toolkit-divider">
                <strong style={{ fontSize: 13.5 }}>Redeem a Playtest Invite Code</strong>
                <div className="toolkit-actions">
                  <input
                    placeholder="PLAY-XXXX-XXXX"
                    value={redeemCode}
                    onChange={e => setRedeemCode(e.target.value)}
                    style={{ maxWidth: 260 }}
                  />
                  <button
                    type="button"
                    className="button subtle small"
                    disabled={task.pending || redeemCode.trim().length < 6}
                    onClick={() =>
                      void task.run(async () => {
                        const res = await request<{ title: string }>("/glint/playtests/redeem", "POST", {
                          code: redeemCode.trim()
                        });
                        setRedeemCode("");
                        toast(`Unlocked playtest: ${res.title}`);
                      })
                    }
                  >
                    Redeem Code
                  </button>
                </div>
              </div>

              {vaults.length > 0 && (
                <div className="toolkit-list">
                  {vaults.map(v => (
                    <div key={v.id} className="toolkit-row">
                      <div className="toolkit-row-main">
                        <strong>{v.title}</strong> ({v.versionLabel}) · {v.redeemedProfileIds.length}{" "}
                        tester(s)
                        <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>
                          Invite keys: {v.keys.slice(0, 5).map(k => k.code).join(" · ")}
                        </div>
                      </div>
                      {v.keys[0] && (
                        <CopyTextButton value={v.keys.map(k => k.code).join("\n")} label="Copy Keys" />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="toolkit-card">
              <div className="toolkit-card-head">
                <div>
                  <h2>Glint Game Telemetry &amp; Retention Funnel</h2>
                  <p className="toolkit-card-sub">
                    30-day session counts, early drop-off funnel, Day-1/Day-7 retention, and crash
                    groups for your Glint releases.
                  </p>
                </div>
                {!features["glint-telemetry"] && <UpgradeLink feature="glint-telemetry" />}
              </div>

              {ctxLoaded && ctx.games.length === 0 ? (
                <div className="toolkit-empty">
                  <p>Publish a browser game in Glint Studio to view retention funnels and crash telemetry.</p>
                  <a className="button small" href={glintUrl("/studio")}>
                    Open Glint Studio
                  </a>
                </div>
              ) : (
                <>
                  <div className="toolkit-actions">
                    <select
                      value={telemetryGameId}
                      onChange={e => setTelemetryGameId(e.target.value)}
                      style={{ maxWidth: 360 }}
                      aria-label="Select Glint game for telemetry"
                    >
                      {ctx.games.map(g => (
                        <option key={g.id} value={g.id}>
                          {g.title} ({g.state})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="button subtle small"
                      disabled={task.pending || !telemetryGameId}
                      onClick={() =>
                        void task.run(async () => {
                          const res = await request<NonNullable<typeof telemetryData>>(
                            `/glint/studio/games/${encodeURIComponent(telemetryGameId)}/telemetry`
                          );
                          setTelemetryData(res);
                        })
                      }
                    >
                      Refresh Telemetry
                    </button>
                  </div>

                  {telemetryData?.retention && (
                    <div className="toolkit-stack" style={{ gap: 14 }}>
                      <div className="toolkit-metrics-grid">
                        <div className="toolkit-metric-box">
                          <span className="toolkit-metric-label">Sessions (30d)</span>
                          <span className="toolkit-metric-value">{telemetryData.totalSessions ?? 0}</span>
                        </div>
                        <div className="toolkit-metric-box">
                          <span className="toolkit-metric-label">Reached 1 min</span>
                          <span className="toolkit-metric-value">
                            {telemetryData.retention.reached1mPct ?? 0}%
                          </span>
                          <div className="toolkit-bar-track">
                            <div
                              className="toolkit-bar-fill"
                              style={{ width: `${Math.min(100, telemetryData.retention.reached1mPct ?? 0)}%` }}
                            />
                          </div>
                        </div>
                        <div className="toolkit-metric-box">
                          <span className="toolkit-metric-label">Reached 5 min</span>
                          <span className="toolkit-metric-value">
                            {telemetryData.retention.reached5mPct ?? 0}%
                          </span>
                          <div className="toolkit-bar-track">
                            <div
                              className="toolkit-bar-fill"
                              style={{ width: `${Math.min(100, telemetryData.retention.reached5mPct ?? 0)}%` }}
                            />
                          </div>
                        </div>
                        <div className="toolkit-metric-box">
                          <span className="toolkit-metric-label">Day-1 / Day-7</span>
                          <span className="toolkit-metric-value">
                            {telemetryData.retention.day1Pct ?? 0}% / {telemetryData.retention.day7Pct ?? 0}%
                          </span>
                        </div>
                      </div>
                      {(telemetryData.crashes?.length ?? 0) > 0 && (
                        <div className="toolkit-list">
                          <strong style={{ fontSize: 13.5 }}>Recent Crash Groups</strong>
                          {telemetryData.crashes.map((c, idx) => (
                            <div key={idx} className="toolkit-row">
                              <code>{c.message}</code>
                              <Badge>{c.count} hits</Badge>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        )}

        {/* TAB 7: GLINT GAME JAMS WITH LIVE BANNER PREVIEW */}
        {activeTab === "jams" && (
          <div className="toolkit-stack">
            <div className="toolkit-split">
              <section className="toolkit-card">
                <div className="toolkit-card-head">
                  <div>
                    <h2>Host a Branded Glint Game Jam</h2>
                    <p className="toolkit-card-sub">
                      Included unlimited on Studio, 1 free per quarter on Creator / Game Dev Pack,
                      or $14.99 per jam via a Game Jam Host Pass.
                    </p>
                  </div>
                  <Link className="button subtle small" to="/jams">
                    Browse Public Jams
                  </Link>
                </div>

                <div className="toolkit-grid-2">
                  <Field label="Jam Title">
                    <input
                      value={jamForm.title}
                      onChange={e => {
                        const title = e.target.value;
                        setJamForm(f => ({
                          ...f,
                          title,
                          ...(!jamSlugManual ? { slug: slugify(title) } : {})
                        }));
                      }}
                      placeholder="Winter Browser Jam 2026"
                    />
                  </Field>
                  <Field label="URL Slug">
                    <input
                      value={jamForm.slug}
                      onChange={e => {
                        setJamSlugManual(true);
                        setJamForm(f => ({ ...f, slug: slugify(e.target.value) }));
                      }}
                      placeholder="winter-browser-jam"
                    />
                  </Field>
                  <Field label="Theme">
                    <input
                      value={jamForm.theme}
                      onChange={e => setJamForm(f => ({ ...f, theme: e.target.value }))}
                      placeholder="One Room, Endless Loops"
                    />
                  </Field>
                  <Field label="Participant Profile Badge">
                    <input
                      value={jamForm.badgeTitle}
                      onChange={e => setJamForm(f => ({ ...f, badgeTitle: e.target.value }))}
                      placeholder="Winter Jam Finisher"
                    />
                  </Field>
                </div>

                <div className="toolkit-grid-2">
                  <Field label="Submission Window">
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {([2, 7, 14] as const).map(days => (
                        <button
                          key={days}
                          type="button"
                          className={jamDurationDays === days ? "button small" : "button subtle small"}
                          onClick={() => setJamDurationDays(days)}
                        >
                          {days === 2 ? "48h Weekend" : `${days} Days`}
                        </button>
                      ))}
                    </div>
                  </Field>
                  <Field label="Jam Banner Accent">
                    <div className="toolkit-accent-row">
                      {JAM_ACCENTS.map(hex => (
                        <button
                          key={hex}
                          type="button"
                          className="toolkit-accent-dot"
                          aria-pressed={jamForm.accentColor === hex}
                          style={{ background: hex }}
                          onClick={() => setJamForm(f => ({ ...f, accentColor: hex }))}
                        />
                      ))}
                    </div>
                  </Field>
                </div>

                <Field label="Description">
                  <textarea
                    rows={3}
                    value={jamForm.description}
                    onChange={e => setJamForm(f => ({ ...f, description: e.target.value }))}
                    placeholder="Rules, judging criteria, prizes, and browser game guidelines..."
                  />
                </Field>

                <div className="toolkit-actions">
                  <button
                    type="button"
                    className="button small"
                    disabled={
                      task.pending || jamForm.title.trim().length < 4 || jamForm.slug.trim().length < 4
                    }
                    onClick={() =>
                      void task.run(async () => {
                        const nowMs = Date.now();
                        await request("/glint/jams", "POST", {
                          title: jamForm.title.trim(),
                          slug: jamForm.slug.trim().toLowerCase(),
                          theme: jamForm.theme.trim() || "Open Theme",
                          description:
                            jamForm.description.trim() ||
                            "Build and publish a browser-playable game on Glint.",
                          accentColor: jamForm.accentColor,
                          badgeTitle: jamForm.badgeTitle.trim() || undefined,
                          startsAt: new Date(nowMs).toISOString(),
                          submissionsCloseAt: new Date(
                            nowMs + jamDurationDays * 86400000
                          ).toISOString(),
                          votingClosesAt: new Date(
                            nowMs + (jamDurationDays + 7) * 86400000
                          ).toISOString()
                        });
                        toast("Branded Glint Game Jam published!");
                        const fresh = await request<{ items: typeof existingJams }>("/glint/jams");
                        setExistingJams(fresh.items || []);
                      })
                    }
                  >
                    Publish {jamDurationDays === 2 ? "48-Hour" : `${jamDurationDays}-Day`} Game Jam
                  </button>
                </div>
              </section>

              <aside className="toolkit-preview-sticky" aria-label="Live game jam card preview">
                <div className="toolkit-preview-chrome">
                  <strong>Public Directory Preview</strong>
                  <span>/jams/{jamForm.slug || "your-jam"}</span>
                </div>
                <div className="toolkit-jam-preview">
                  <div
                    className="toolkit-jam-preview-bar"
                    style={{ background: jamForm.accentColor }}
                    aria-hidden="true"
                  />
                  <div className="toolkit-jam-preview-body">
                    <strong style={{ fontSize: 18 }}>
                      {jamForm.title || "Your Branded Game Jam"}
                    </strong>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 13 }}>
                      <span>
                        <strong>Theme:</strong> {jamForm.theme || "Set a jam theme"}
                      </span>
                      <Badge>{jamForm.badgeTitle || "Jam Finisher"} Badge</Badge>
                    </div>
                    <p className="muted" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5 }}>
                      {jamForm.description ||
                        "Entries are playable right in the browser on Glint with community voting."}
                    </p>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {jamDurationDays === 2 ? "48 hours" : `${jamDurationDays} days`} to submit · 7 days community voting
                    </div>
                  </div>
                </div>
              </aside>
            </div>

            {existingJams.length > 0 && (
              <section className="toolkit-card">
                <div className="toolkit-card-head">
                  <h2>Live Game Jams ({existingJams.length})</h2>
                </div>
                <div className="toolkit-list">
                  {existingJams.map(j => (
                    <div key={j.id} className="toolkit-row">
                      <div className="toolkit-row-main">
                        <strong>{j.title}</strong> · <span className="muted">{j.theme}</span>{" "}
                        <Badge>{j.submissionCount ?? 0} entries</Badge>
                      </div>
                      <Link className="button subtle small" to={`/jams/${encodeURIComponent(j.slug)}`}>
                        Open Jam
                      </Link>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* TAB 8: CLIENT PORTALS, SCHEDULED PULSE, WEBHOOKS, AMITY MEMORY & VERIFIED TRUST */}
        {activeTab === "studio" && (
          <div className="toolkit-stack">
            {verifiedStatus && (
              <section className="toolkit-card">
                <div className="toolkit-card-head">
                  <div>
                    <h2>Verified Builder / Studio Trust Check</h2>
                    <p className="toolkit-card-sub">
                      {verifiedStatus.badgeActive
                        ? "Your cryptographic Identity Verified badge is live across Foundry, Marketplace, and Glint."
                        : verifiedStatus.entitled
                          ? "Entitlement active! Complete identity verification in Commercial Onboarding to activate your badge."
                          : "Included free in Studio, or $9.99 one-time on Pricing."}
                    </p>
                  </div>
                  <div className="toolkit-row-actions">
                    <Badge>{verifiedStatus.badgeActive ? "Badge Active" : "Not Active"}</Badge>
                    {!verifiedStatus.badgeActive && (
                      <Link
                        className="button subtle small"
                        to={verifiedStatus.entitled ? "/workspace/commercial-onboarding" : "/pricing?tab=passes"}
                      >
                        {verifiedStatus.entitled ? "Complete Verification" : "View Trust Check"}
                      </Link>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* External Client Review Portals */}
            <section className="toolkit-card">
              <div className="toolkit-card-head">
                <div>
                  <h2>External Client &amp; Publisher Review Portals</h2>
                  <p className="toolkit-card-sub">
                    Share a read-only milestone, Kanban, and Workbench review page with clients or
                    publishers without making them create an account.
                  </p>
                </div>
                {!features["client-review-portals"] && <UpgradeLink feature="client-review-portals" />}
              </div>

              {ctxLoaded && ctx.projects.length === 0 ? (
                <div className="toolkit-empty">
                  <p>Create a Foundry project first to open an external client review portal.</p>
                  <Link className="button small" to="/projects/new">
                    Create a Project
                  </Link>
                </div>
              ) : (
                <>
                  <div className="toolkit-grid-2">
                    <Field label="Project">
                      <select
                        value={portalForm.projectId}
                        onChange={e => setPortalForm(p => ({ ...p, projectId: e.target.value }))}
                      >
                        {ctx.projects.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.status})
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Portal Title">
                      <input
                        value={portalForm.title}
                        onChange={e => setPortalForm(p => ({ ...p, title: e.target.value }))}
                        placeholder="Milestone 2 Publisher Review"
                      />
                    </Field>
                    <Field label="Client / Publisher Name">
                      <input
                        value={portalForm.clientName}
                        onChange={e => setPortalForm(p => ({ ...p, clientName: e.target.value }))}
                        placeholder="Orbit Games"
                      />
                    </Field>
                    <Field label="Recipient Email (optional)">
                      <input
                        type="email"
                        value={portalForm.recipientEmail}
                        onChange={e =>
                          setPortalForm(p => ({ ...p, recipientEmail: e.target.value }))
                        }
                        placeholder="producer@orbitgames.io"
                      />
                    </Field>
                  </div>
                  <Field label="Optional Portal Passcode">
                    <input
                      type="password"
                      value={portalForm.passcode}
                      onChange={e => setPortalForm(p => ({ ...p, passcode: e.target.value }))}
                      placeholder="Leave blank for link-only access"
                      style={{ maxWidth: 340 }}
                    />
                  </Field>
                  <div className="toolkit-actions">
                    <button
                      type="button"
                      className="button small"
                      disabled={task.pending || !portalForm.projectId || !portalForm.title.trim()}
                      onClick={() =>
                        void task.run(async () => {
                          const created = await request<(typeof portals)[number]>(
                            "/alloy/review-portals",
                            "POST",
                            {
                              projectId: portalForm.projectId,
                              title: portalForm.title.trim(),
                              clientName: portalForm.clientName.trim() || "Client",
                              recipientEmails: portalForm.recipientEmail.trim()
                                ? [portalForm.recipientEmail.trim()]
                                : [],
                              ...(portalForm.passcode ? { passcode: portalForm.passcode } : {})
                            }
                          );
                          setPortals(prev => [created, ...prev]);
                          setPortalForm(p => ({ ...p, title: "", clientName: "", recipientEmail: "", passcode: "" }));
                          toast("External client review portal created!");
                        })
                      }
                    >
                      Create Client Review Portal
                    </button>
                  </div>
                </>
              )}

              {portals.length > 0 && (
                <div className="toolkit-list">
                  {portals.map(portal => {
                    const reviewUrl = `${origin}/review/${encodeURIComponent(portal.shareToken)}`;
                    return (
                      <div key={portal.id} className="toolkit-row">
                        <div className="toolkit-row-main">
                          <strong>{portal.title}</strong> ({portal.clientName})
                        </div>
                        <div className="toolkit-row-actions">
                          <CopyTextButton value={reviewUrl} label="Copy Link" />
                          <Link
                            className="button subtle small"
                            to={`/review/${encodeURIComponent(portal.shareToken)}`}
                          >
                            Open
                          </Link>
                          <button
                            type="button"
                            className="button subtle small"
                            onClick={() =>
                              void task.run(async () => {
                                await request(`/alloy/review-portals/${encodeURIComponent(portal.id)}`, "DELETE");
                                setPortals(prev => prev.filter(x => x.id !== portal.id));
                                toast("Review portal deleted.");
                              })
                            }
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Scheduled Pulse Posts + Rendered Queue */}
            <section className="toolkit-card">
              <div className="toolkit-card-head">
                <div>
                  <h2>Scheduled Alloy Pulse Posts &amp; Devlog Digests</h2>
                  <p className="toolkit-card-sub">
                    Queue release announcements and optionally email opt-in devlog followers when
                    they go live.
                  </p>
                </div>
                {!features["scheduled-posts"] && <UpgradeLink feature="scheduled-posts" />}
              </div>

              <Field label="Post Body">
                <textarea
                  rows={3}
                  placeholder="Write your launch post or devlog..."
                  value={schedText}
                  onChange={e => setSchedText(e.target.value)}
                />
              </Field>
              <div className="toolkit-actions">
                <input
                  type="datetime-local"
                  value={schedAt}
                  onChange={e => setSchedAt(e.target.value)}
                  style={{ width: "auto" }}
                />
                <label className="toolkit-check-line">
                  <input
                    type="checkbox"
                    checked={schedDigest}
                    onChange={e => setSchedDigest(e.target.checked)}
                  />
                  Email opt-in devlog subscribers on publish
                </label>
                <button
                  type="button"
                  className="button small"
                  disabled={task.pending || !schedText.trim() || !schedAt}
                  onClick={() =>
                    void task.run(async () => {
                      const created = await request<(typeof scheduledPosts)[number]>(
                        "/alloy/home/scheduled",
                        "POST",
                        {
                          text: schedText.trim(),
                          publishAt: new Date(schedAt).toISOString(),
                          sendDevlogDigest: schedDigest
                        }
                      );
                      setScheduledPosts(prev => [...prev, created]);
                      setSchedText("");
                      setSchedAt("");
                      toast("Pulse post scheduled!");
                    })
                  }
                >
                  Schedule Post
                </button>
              </div>

              {scheduledPosts.length > 0 && (
                <div className="toolkit-list">
                  <strong style={{ fontSize: 13.5 }}>Queued Posts ({scheduledPosts.length})</strong>
                  {scheduledPosts.map(post => (
                    <div key={post.id} className="toolkit-row">
                      <div className="toolkit-row-main">
                        <p style={{ margin: 0, fontSize: 14 }}>{post.text}</p>
                        <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>
                          Scheduled for <DateLabel value={post.publishAt} />{" "}
                          <Badge>{post.status}</Badge>
                        </div>
                      </div>
                      {post.status === "scheduled" && (
                        <button
                          type="button"
                          className="button subtle small"
                          onClick={() =>
                            void task.run(async () => {
                              await request(`/alloy/home/scheduled/${encodeURIComponent(post.id)}`, "DELETE");
                              setScheduledPosts(prev => prev.filter(x => x.id !== post.id));
                              toast("Scheduled post canceled.");
                            })
                          }
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Outbound Webhooks */}
            <section className="toolkit-card">
              <div className="toolkit-card-head">
                <div>
                  <h2>Signed Outbound Webhooks &amp; Creator API</h2>
                  <p className="toolkit-card-sub">
                    Receive HMAC-signed webhook deliveries whenever orders complete, licenses
                    activate, playtesters file feedback, or proposals are accepted.
                  </p>
                </div>
                {!features["outbound-webhooks"] && <UpgradeLink feature="outbound-webhooks" />}
              </div>

              <Field label="Webhook Endpoint URL">
                <input
                  placeholder="https://api.yourstudio.com/foundry-webhook"
                  value={whUrl}
                  onChange={e => setWhUrl(e.target.value)}
                />
              </Field>
              <div className="toolkit-check-row">
                {WEBHOOK_EVENTS.map(ev => (
                  <label key={ev.id}>
                    <input
                      type="checkbox"
                      checked={whEvents.includes(ev.id)}
                      onChange={e =>
                        setWhEvents(prev =>
                          e.target.checked ? [...prev, ev.id] : prev.filter(x => x !== ev.id)
                        )
                      }
                    />
                    {ev.label}
                  </label>
                ))}
              </div>
              <div className="toolkit-actions">
                <button
                  type="button"
                  className="button small"
                  disabled={task.pending || !whUrl.trim() || whEvents.length === 0}
                  onClick={() =>
                    void task.run(async () => {
                      const created = await request<(typeof webhooks)[number]>(
                        "/webhooks/endpoints",
                        "POST",
                        { url: whUrl.trim(), events: whEvents }
                      );
                      setWebhooks(prev => [created, ...prev]);
                      setWhUrl("");
                      toast("Webhook endpoint created with HMAC signing secret.");
                    })
                  }
                >
                  Add Webhook Endpoint
                </button>
              </div>

              {webhooks.length > 0 && (
                <div className="toolkit-list">
                  {webhooks.map(ep => (
                    <div key={ep.id} className="toolkit-row">
                      <div className="toolkit-row-main">
                        <code>{ep.url}</code>
                        <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>
                          Events: {ep.events.join(", ")}
                          {ep.secretPreview ? ` · Secret: ${ep.secretPreview}` : ""}
                        </div>
                      </div>
                      <div className="toolkit-row-actions">
                        <button
                          type="button"
                          className="button subtle small"
                          onClick={() =>
                            void task.run(async () => {
                              const d = await request<{ ok: boolean; statusCode: number | null }>(
                                `/webhooks/endpoints/${ep.id}/test`,
                                "POST"
                              );
                              toast(
                                d.ok
                                  ? `Webhook test passed (HTTP ${d.statusCode}).`
                                  : `Webhook test failed (${d.statusCode || "network error"}).`
                              );
                            })
                          }
                        >
                          Send Test Ping
                        </button>
                        <button
                          type="button"
                          className="button subtle small"
                          onClick={() =>
                            void task.run(async () => {
                              await request(`/webhooks/endpoints/${encodeURIComponent(ep.id)}`, "DELETE");
                              setWebhooks(prev => prev.filter(x => x.id !== ep.id));
                              toast("Webhook endpoint removed.");
                            })
                          }
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Amity AI Studio Memory & Saved Prompts */}
            <section className="toolkit-card">
              <div className="toolkit-card-head">
                <div>
                  <h2>Amity AI Studio Memory &amp; Saved Prompts</h2>
                  <p className="toolkit-card-sub">
                    Automatically injected into Amity AI and MCP coding sessions so you never repeat
                    your stack, voice, or studio guidelines.
                  </p>
                </div>
                {!features["amity-studio-memory"] && <UpgradeLink feature="amity-studio-memory" />}
              </div>

              <div className="toolkit-grid-2">
                <Field label="Studio / Brand Name">
                  <input
                    value={amityMem.studioName}
                    onChange={e => setAmityMem(m => ({ ...m, studioName: e.target.value }))}
                  />
                </Field>
                <Field label="Brand Voice &amp; Style">
                  <input
                    value={amityMem.brandVoice}
                    onChange={e => setAmityMem(m => ({ ...m, brandVoice: e.target.value }))}
                    placeholder="Direct, builder-first, concise"
                  />
                </Field>
              </div>
              <Field label="Tech Stack (comma separated)">
                <input
                  value={amityMem.techStackText}
                  onChange={e => setAmityMem(m => ({ ...m, techStackText: e.target.value }))}
                  placeholder="TypeScript, React, Godot 4, Three.js"
                />
              </Field>
              <Field label="Persistent Studio Instructions">
                <textarea
                  rows={3}
                  value={amityMem.persistentInstructions}
                  onChange={e =>
                    setAmityMem(m => ({ ...m, persistentInstructions: e.target.value }))
                  }
                  placeholder="Keep release notes concise, highlight performance wins, never use filler..."
                />
              </Field>

              <div className="toolkit-divider">
                <strong style={{ fontSize: 14 }}>
                  Saved Reusable Prompts ({amityMem.savedPrompts.length}/25)
                </strong>
                {amityMem.savedPrompts.length > 0 && (
                  <div className="toolkit-list">
                    {amityMem.savedPrompts.map(sp => (
                      <div key={sp.id} className="toolkit-row">
                        <div className="toolkit-row-main">
                          <strong>{sp.title}</strong> <Badge>{sp.mode}</Badge>
                          <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
                            {sp.prompt}
                          </p>
                        </div>
                        <button
                          type="button"
                          className="button subtle small"
                          onClick={() =>
                            setAmityMem(m => ({
                              ...m,
                              savedPrompts: m.savedPrompts.filter(x => x.id !== sp.id)
                            }))
                          }
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="toolkit-grid-2">
                  <Field label="Prompt Title">
                    <input
                      placeholder="e.g., Release Notes Drafter"
                      value={newPromptTitle}
                      onChange={e => setNewPromptTitle(e.target.value)}
                    />
                  </Field>
                  <Field label="Amity Mode">
                    <select
                      value={newPromptMode}
                      onChange={e => setNewPromptMode(e.target.value as "fast" | "deep")}
                    >
                      <option value="deep">Deep mode</option>
                      <option value="fast">Fast mode</option>
                    </select>
                  </Field>
                </div>
                <Field label="Prompt Template">
                  <textarea
                    rows={2}
                    placeholder="Summarize the latest commits into a crisp changelog for buyers..."
                    value={newPromptBody}
                    onChange={e => setNewPromptBody(e.target.value)}
                  />
                </Field>
                <div className="toolkit-actions">
                  <button
                    type="button"
                    className="button subtle small"
                    disabled={
                      !newPromptTitle.trim() ||
                      newPromptBody.trim().length < 3 ||
                      amityMem.savedPrompts.length >= 25
                    }
                    onClick={() => {
                      setAmityMem(m => ({
                        ...m,
                        savedPrompts: [
                          ...m.savedPrompts,
                          {
                            id: `pmt-${Date.now()}`,
                            title: newPromptTitle.trim(),
                            mode: newPromptMode,
                            prompt: newPromptBody.trim()
                          }
                        ]
                      }));
                      setNewPromptTitle("");
                      setNewPromptBody("");
                    }}
                  >
                    Add Saved Prompt
                  </button>
                </div>
              </div>

              <div className="toolkit-divider">
                <div className="toolkit-actions">
                  <button
                    type="button"
                    className="button small"
                    disabled={task.pending}
                    onClick={() =>
                      void task.run(async () => {
                        await request("/amity/studio-memory", "PUT", {
                          studioName: amityMem.studioName,
                          brandVoice: amityMem.brandVoice,
                          techStack: amityMem.techStackText
                            .split(",")
                            .map(s => s.trim())
                            .filter(Boolean),
                          persistentInstructions: amityMem.persistentInstructions,
                          savedPrompts: amityMem.savedPrompts
                        });
                        toast("Amity Studio Memory & Saved Prompts updated!");
                      })
                    }
                  >
                    Save Amity Studio Memory
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </AccountPage>
  );
}
