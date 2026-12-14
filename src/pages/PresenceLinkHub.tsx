import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Star, Trash } from "@/components/icons";
import { AccountPage } from "../app/AccountLayout";
import { useApp, usePerson, useTask } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import {
  UpgradeLink,
  useMembership
} from "../components/MembershipTools";
import { CopyTextButton, PresenceHubBar } from "../components/PresenceHubBar";
import { Badge, ErrorBox, Field } from "../components/ui";
import { request } from "../services/api";
import {
  LINK_HUB_ACCENTS,
  LINK_HUB_THEME_LIST,
  LinkHubCanvas,
  type LinkHubThemeId
} from "./link-hub-themes";
import "../styles/toolkit-primitives.css";

type EcosystemContext = {
  stores: { id: string; name: string; handle: string; state: string }[];
  games: { id: string; title: string; slug: string; state: string }[];
  profile: { id: string; name: string; handle: string; avatar?: string; headline?: string } | null;
  ecosystem: {
    businessCardPath: string | null;
    portfolioUrl: string | null;
    storefrontPath: string | null;
    storefrontName: string | null;
  };
};

type LinkHubLink = {
  id: string;
  label: string;
  url: string;
  subtitle?: string;
  featured?: boolean;
};

type LinkHubPayload = {
  enabled: boolean;
  slug: string;
  headline: string;
  bio: string;
  theme: LinkHubThemeId;
  accentColor: string;
  showBusinessCard: boolean;
  showPortfolio: boolean;
  showStorefront: boolean;
  showGlintGames: boolean;
  links: LinkHubLink[];
};

type LinkHubResponse = LinkHubPayload & {
  id?: string;
  ownerId?: string;
  updatedAt?: string;
};

function normalizeSlugInput(raw: string) {
  return raw
    .toLowerCase()
    .replace(/[_\s]+/g, "-")
    .replace(/[^a-z0-9-]/g, "");
}

function finalizeSlug(raw: string) {
  return normalizeSlugInput(raw)
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toLinkHubPayload(hub: LinkHubPayload): LinkHubPayload {
  return {
    enabled: Boolean(hub.enabled),
    slug: finalizeSlug(hub.slug),
    headline: hub.headline || "",
    bio: hub.bio || "",
    theme: hub.theme,
    accentColor: hub.accentColor,
    showBusinessCard: Boolean(hub.showBusinessCard),
    showPortfolio: Boolean(hub.showPortfolio),
    showStorefront: Boolean(hub.showStorefront),
    showGlintGames: Boolean(hub.showGlintGames),
    links: (hub.links || []).map(link => ({
      id: link.id,
      label: link.label,
      url: link.url,
      ...(link.subtitle ? { subtitle: link.subtitle } : {}),
      ...(link.featured ? { featured: true } : {})
    }))
  };
}

export function PresenceLinkHub() {
  const { toast } = useApp();
  const person = usePerson();
  const task = useTask();
  const membership = useMembership();
  const features = membership.data?.features || {};
  const [analyticsEntitled, setAnalyticsEntitled] = useState(false);
  const canViewAnalytics = analyticsEntitled || Boolean(features["link-hub-analytics"]);

  const [ctx, setCtx] = useState<EcosystemContext>({
    stores: [],
    games: [],
    profile: null,
    ecosystem: {
      businessCardPath: null,
      portfolioUrl: null,
      storefrontPath: null,
      storefrontName: null
    }
  });

  const [linkHub, setLinkHub] = useState<LinkHubPayload>({
    enabled: true,
    slug: "",
    headline: "",
    bio: "",
    theme: "obsidian" as LinkHubThemeId,
    accentColor: "#fcc800",
    showBusinessCard: true,
    showPortfolio: true,
    showStorefront: true,
    showGlintGames: true,
    links: []
  });
  const [savedHub, setSavedHub] = useState(false);
  const [hubLoaded, setHubLoaded] = useState(false);
  const defaultedFromProfile = useRef(false);
  const [newLinkLabel, setNewLinkLabel] = useState("");
  const [newLinkUrl, setNewLinkUrl] = useState("");
  const [newLinkSubtitle, setNewLinkSubtitle] = useState("");
  const [newLinkFeatured, setNewLinkFeatured] = useState(false);
  const [linkStats, setLinkStats] = useState<{ views30d: number; clicks30d: number } | null>(null);

  useEffect(() => {
    request<EcosystemContext>("/member-tools/toolkit-context")
      .then(data => {
        setCtx({
          stores: data.stores || [],
          games: data.games || [],
          profile: data.profile || null,
          ecosystem: data.ecosystem || {
            businessCardPath: null,
            portfolioUrl: null,
            storefrontPath: null,
            storefrontName: null
          }
        });
      })
      .catch(() => undefined);
    request<{ entitled?: boolean; analyticsEntitled?: boolean; hub: LinkHubResponse }>(
      "/member-tools/link-hub"
    )
      .then(r => {
        if (typeof r.analyticsEntitled === "boolean") setAnalyticsEntitled(r.analyticsEntitled);
        if (r.hub) {
          setLinkHub(toLinkHubPayload(r.hub));
          setSavedHub(Boolean(r.hub.updatedAt));
        }
      })
      .catch(() => undefined)
      .finally(() => setHubLoaded(true));
  }, []);

  useEffect(() => {
    if (!hubLoaded || defaultedFromProfile.current) return;
    const profileHeadline = (person?.headline || ctx.profile?.headline || "").trim().slice(0, 120);
    const profileBio = (person?.bio || "").trim().slice(0, 400);
    if (!person && !ctx.profile) return;
    defaultedFromProfile.current = true;
    if (!profileHeadline && !profileBio) return;
    setLinkHub(current => {
      const nextHeadline = current.headline.trim() ? current.headline : profileHeadline;
      const nextBio = current.bio.trim() ? current.bio : profileBio;
      if (nextHeadline === current.headline && nextBio === current.bio) return current;
      return { ...current, headline: nextHeadline, bio: nextBio };
    });
  }, [hubLoaded, person, ctx.profile]);

  useEffect(() => {
    if (membership.loading || !canViewAnalytics) return;
    let active = true;
    request<{ views30d: number; clicks30d: number }>("/member-tools/link-hub/analytics")
      .then(stats => {
        if (active) setLinkStats(stats);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [membership.loading, canViewAnalytics]);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://joinfoundry.xyz";
  const cleanSlug = finalizeSlug(linkHub.slug);
  const publicLinkUrl = cleanSlug ? `${origin}/links/${encodeURIComponent(cleanSlug)}` : "";
  const canonicalProfileUrl = ctx.profile?.handle
    ? `${origin}/people/${encodeURIComponent(ctx.profile.handle)}`
    : "";
  const liveReady = savedHub && linkHub.enabled && Boolean(cleanSlug);

  const moveLink = (index: number, delta: number) => {
    setLinkHub(h => {
      const next = [...h.links];
      const target = index + delta;
      if (target < 0 || target >= next.length) return h;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...h, links: next };
    });
  };

  return (
    <AccountPage
      title="Link-in-Bio"
      body="Unify your Business Card, Portfolio, Storefront, Glint games, and external links on one page."
    >
      <PresenceHubBar active="links" />
      <div className="studio-toolkit-root">
        <ErrorBox error={task.error} />
        <div className="toolkit-split">
          <section className="toolkit-card">
            <div className="toolkit-card-head">
              <div>
                <h2>Link-in-Bio (Free)</h2>
                <p className="toolkit-card-sub">
                  Your links appear on your canonical profile hub ({canonicalProfileUrl || "/people/you"}) and at /links/{cleanSlug || "you"}. Basic Link-in-Bio is free for all accounts; 30-day click analytics are included in Pro.
                </p>
              </div>
              <Badge tone="active">Free</Badge>
            </div>

            {publicLinkUrl && (
              <div className="toolkit-url-bar">
                <div>
                  <code>{publicLinkUrl}</code>
                  {liveReady && canViewAnalytics && linkStats ? (
                    <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                      Last 30 days: {linkStats.views30d} views · {linkStats.clicks30d} clicks
                    </div>
                  ) : liveReady && !canViewAnalytics ? (
                    <div
                      className="muted"
                      style={{
                        fontSize: 12,
                        marginTop: 4,
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        gap: 8
                      }}
                    >
                      <span>30-day click analytics are included in Creator Suite ($15/mo) and Foundry Complete.</span>
                      <UpgradeLink feature="link-hub-analytics">Unlock Click Analytics</UpgradeLink>
                    </div>
                  ) : !liveReady ? (
                    <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                      {!linkHub.enabled
                        ? "Enable your public page and save to publish this URL."
                        : "Save your Link-in-Bio Hub to publish this live URL."}
                    </div>
                  ) : null}
                </div>
                {liveReady && (
                  <div className="toolkit-row-actions">
                    <CopyTextButton value={publicLinkUrl} label="Copy URL" />
                    <Link
                      className="button subtle small"
                      to={`/links/${encodeURIComponent(cleanSlug)}`}
                    >
                      Open Live Page
                    </Link>
                  </div>
                )}
              </div>
            )}

            <div className="toolkit-grid-2">
              <Field label="Custom Slug" hint="Lowercase letters, numbers, and hyphens.">
                <input
                  value={linkHub.slug}
                  onChange={e =>
                    setLinkHub(h => ({ ...h, slug: normalizeSlugInput(e.target.value) }))
                  }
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
                    value={
                      /^#[0-9a-fA-F]{6}$/.test(linkHub.accentColor)
                        ? linkHub.accentColor
                        : "#fcc800"
                    }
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
                        <div
                          style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}
                        >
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
                            setLinkHub(h => ({
                              ...h,
                              links: h.links.filter(x => x.id !== link.id)
                            }))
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
                      const payload = toLinkHubPayload(linkHub);
                      const saved = await request<LinkHubResponse>(
                        "/member-tools/link-hub",
                        "PUT",
                        payload
                      );
                      setLinkHub(toLinkHubPayload(saved));
                      setSavedHub(true);
                      toast("Link-in-Bio saved.");
                    })
                  }
                >
                  Save Link-in-Bio
                </button>
              </div>
            </div>
          </section>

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
                    ? ctx.ecosystem.storefrontPath ||
                      (ctx.stores[0] ? `/stores/${ctx.stores[0].handle}` : null)
                    : null,
                  storefrontName:
                    ctx.ecosystem.storefrontName || ctx.stores[0]?.name || "Your Store",
                  glintGames: linkHub.showGlintGames ? ctx.games.slice(0, 3) : []
                },
                links: linkHub.links
              }}
            />
          </aside>
        </div>
      </div>
    </AccountPage>
  );
}
