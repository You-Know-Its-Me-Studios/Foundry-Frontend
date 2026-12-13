import { ArrowUpRight } from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { glintUrl } from "../domain/origins";

export type LinkHubThemeId = "obsidian" | "ivory" | "midnight" | "titanium";

export type LinkHubThemeSpec = {
  id: LinkHubThemeId;
  name: string;
  tagline: string;
  bg: string;
  card: string;
  fg: string;
  muted: string;
  border: string;
};

export const LINK_HUB_THEMES: Record<LinkHubThemeId, LinkHubThemeSpec> = {
  obsidian: {
    id: "obsidian",
    name: "Obsidian",
    tagline: "Deep charcoal matte",
    bg: "#090b10",
    card: "#121621",
    fg: "#f4f6fb",
    muted: "#9aa5b8",
    border: "#242c3d"
  },
  ivory: {
    id: "ivory",
    name: "Ivory",
    tagline: "Warm editorial paper",
    bg: "#f6f4ef",
    card: "#ffffff",
    fg: "#18181b",
    muted: "#52525b",
    border: "#e4dfd5"
  },
  midnight: {
    id: "midnight",
    name: "Midnight",
    tagline: "Deep navy twilight",
    bg: "#0b1120",
    card: "#131c33",
    fg: "#f8fafc",
    muted: "#94a3b8",
    border: "#1e293b"
  },
  titanium: {
    id: "titanium",
    name: "Titanium",
    tagline: "Brushed slate steel",
    bg: "#14161a",
    card: "#1e2128",
    fg: "#f1f3f5",
    muted: "#a1a8b3",
    border: "#2e333e"
  }
};

export const LINK_HUB_THEME_LIST: LinkHubThemeSpec[] = [
  LINK_HUB_THEMES.obsidian,
  LINK_HUB_THEMES.ivory,
  LINK_HUB_THEMES.midnight,
  LINK_HUB_THEMES.titanium
];

export const LINK_HUB_ACCENTS = [
  { hex: "#fcc800", name: "Signal Yellow" },
  { hex: "#0ea5e9", name: "Sky" },
  { hex: "#10b981", name: "Emerald" },
  { hex: "#f59e0b", name: "Amber" },
  { hex: "#ef4444", name: "Crimson" },
  { hex: "#ec4899", name: "Rose" },
  { hex: "#6366f1", name: "Indigo" }
] as const;

export type LinkHubPreviewData = {
  headline: string;
  handle: string;
  bio: string;
  theme: LinkHubThemeId;
  accentColor: string;
  hideFoundryBranding?: boolean;
  ecosystem: {
    businessCardPath?: string | null;
    portfolioUrl?: string | null;
    storefrontPath?: string | null;
    storefrontName?: string | null;
    glintGames: { id: string; title: string; slug: string }[];
  };
  links: { id: string; label: string; url: string; subtitle?: string; featured?: boolean }[];
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts.length === 1 ? parts[0].slice(0, 2).toUpperCase() : `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Shared Link-in-Bio visual canvas used by both the live public `/links/:slug` page and the Presence Link-in-Bio editor preview. */
export function LinkHubCanvas({
  data,
  interactive = true,
  compact = false,
  showBrandingFooter,
  onTrackClick
}: {
  data: LinkHubPreviewData;
  interactive?: boolean;
  compact?: boolean;
  showBrandingFooter?: boolean;
  onTrackClick?: (linkId: string) => void;
}) {
  const showFooter = (showBrandingFooter ?? !compact) && !data.hideFoundryBranding;
  const palette = LINK_HUB_THEMES[data.theme] || LINK_HUB_THEMES.obsidian;
  const accent = /^#[0-9a-fA-F]{6}$/.test(data.accentColor) ? data.accentColor : "#fcc800";
  const featuredInk = accent.toLowerCase() === "#fcc800" || accent.toLowerCase() === "#f59e0b" ? "#141418" : "#ffffff";
  const displayName = data.headline.trim() || data.handle || "Your Name";

  const itemStyle = (opts?: { accentBorder?: boolean; featured?: boolean }): React.CSSProperties => ({
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    padding: compact ? "11px 14px" : "14px 18px",
    borderRadius: 0,
    background: opts?.featured ? accent : palette.card,
    border: `1px solid ${opts?.featured || opts?.accentBorder ? accent : palette.border}`,
    color: opts?.featured ? featuredInk : palette.fg,
    textDecoration: "none",
    fontWeight: 600,
    fontSize: compact ? 13 : 15,
    transition: "transform 120ms ease, border-color 120ms ease"
  });

  const renderRow = (
    key: string,
    label: string,
    opts: {
      href?: string | null;
      internal?: boolean;
      subtitle?: string;
      accentBorder?: boolean;
      featured?: boolean;
      trackId: string;
    }
  ) => {
    const content = (
      <>
        <div style={{ minWidth: 0 }}>
          <strong style={{ display: "block", overflowWrap: "anywhere", color: "inherit" }}>
            {label}
          </strong>
          {opts.subtitle && (
            <span style={{ display: "block", fontSize: compact ? 11 : 13, opacity: 0.8, fontWeight: 400 }}>
              {opts.subtitle}
            </span>
          )}
        </div>
        <ArrowUpRight size={compact ? 15 : 18} aria-hidden="true" style={{ flexShrink: 0 }} />
      </>
    );
    if (!interactive || !opts.href) {
      return (
        <div key={key} style={itemStyle({ accentBorder: opts.accentBorder, featured: opts.featured })}>
          {content}
        </div>
      );
    }
    if (opts.internal) {
      return (
        <Link
          key={key}
          to={opts.href}
          onClick={() => onTrackClick?.(opts.trackId)}
          style={itemStyle({ accentBorder: opts.accentBorder, featured: opts.featured })}
        >
          {content}
        </Link>
      );
    }
    return (
      <a
        key={key}
        href={opts.href}
        target={opts.href.startsWith("http") ? "_blank" : undefined}
        rel={opts.href.startsWith("http") ? "noopener noreferrer" : undefined}
        onClick={() => onTrackClick?.(opts.trackId)}
        style={itemStyle({ accentBorder: opts.accentBorder, featured: opts.featured })}
      >
        {content}
      </a>
    );
  };

  const hasEco =
    Boolean(data.ecosystem.businessCardPath) ||
    Boolean(data.ecosystem.portfolioUrl) ||
    Boolean(data.ecosystem.storefrontPath) ||
    data.ecosystem.glintGames.length > 0;

  return (
    <div
      style={{
        minHeight: compact ? 460 : "100dvh",
        background: palette.bg,
        color: palette.fg,
        padding: compact ? "24px 16px 28px" : "48px 16px 88px",
        borderRadius: compact ? 16 : 0,
        border: compact ? `1px solid ${palette.border}` : undefined
      }}
    >
      <div style={{ maxWidth: compact ? 380 : 540, margin: "0 auto", display: "grid", gap: compact ? 12 : 16 }}>
        <header style={{ textAlign: "center", marginBottom: compact ? 6 : 12 }}>
          <div
            aria-hidden="true"
            style={{
              width: compact ? 52 : 68,
              height: compact ? 52 : 68,
              borderRadius: "999px",
              margin: "0 auto 12px",
              display: "grid",
              placeItems: "center",
              background: palette.card,
              border: `2px solid ${accent}`,
              color: palette.fg,
              fontWeight: 700,
              fontSize: compact ? 18 : 22,
              letterSpacing: "0.02em"
            }}
          >
            {initials(displayName)}
          </div>
          {compact ? (
            <div style={{ margin: 0, fontSize: 20, fontWeight: 700, lineHeight: 1.2, color: palette.fg }}>
              {displayName}
            </div>
          ) : (
            <h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.15, color: palette.fg }}>
              {displayName}
            </h1>
          )}
          {data.handle && (
            <p style={{ margin: "4px 0 0", color: palette.muted, fontSize: compact ? 12 : 15 }}>
              @{data.handle.replace(/^@+/, "")}
            </p>
          )}
          {data.bio && (
            <p
              style={{
                margin: "10px auto 0",
                maxWidth: "46ch",
                color: palette.muted,
                lineHeight: 1.5,
                fontSize: compact ? 12.5 : 15
              }}
            >
              {data.bio}
            </p>
          )}
        </header>

        {hasEco && (
          <div style={{ display: "grid", gap: compact ? 8 : 10 }}>
            {data.ecosystem.businessCardPath &&
              renderRow("eco-card", "Digital Business Card & Contact", {
                href: data.ecosystem.businessCardPath,
                internal: true,
                accentBorder: true,
                trackId: "eco:business-card"
              })}
            {data.ecosystem.portfolioUrl &&
              renderRow("eco-portfolio", "Portfolio", {
                href: data.ecosystem.portfolioUrl,
                internal: data.ecosystem.portfolioUrl.startsWith("/"),
                trackId: "eco:portfolio"
              })}
            {data.ecosystem.storefrontPath &&
              renderRow("eco-store", `Storefront: ${data.ecosystem.storefrontName || "Marketplace"}`, {
                href: data.ecosystem.storefrontPath,
                internal: true,
                trackId: "eco:storefront"
              })}
            {data.ecosystem.glintGames.map(game =>
              renderRow(`eco-game-${game.id}`, `Play on Glint: ${game.title}`, {
                href: glintUrl(`/games/${encodeURIComponent(game.slug)}`),
                trackId: `eco:glint:${game.id}`
              })
            )}
          </div>
        )}

        {data.links.length > 0 && (
          <div style={{ display: "grid", gap: compact ? 8 : 10, marginTop: hasEco ? 4 : 0 }}>
            {data.links.map(link =>
              renderRow(link.id, link.label, {
                href: link.url,
                subtitle: link.subtitle,
                featured: link.featured,
                trackId: link.id
              })
            )}
          </div>
        )}

        {!hasEco && data.links.length === 0 && (
          <p style={{ textAlign: "center", color: palette.muted, fontSize: 13, margin: "8px 0" }}>
            Toggle ecosystem links or add custom links to populate your page.
          </p>
        )}

        {showFooter && (
          <footer style={{ marginTop: 28, display: "flex", justifyContent: "center" }}>
            <Link
              to="/register?next=/workspace/link-hub"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "9px 16px",
                borderRadius: 999,
                background: palette.card,
                border: `1px solid ${palette.border}`,
                color: palette.muted,
                fontSize: 13,
                fontWeight: 600,
                textDecoration: "none"
              }}
            >
              <span>Made with Foundry · Create yours</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </footer>
        )}
      </div>
    </div>
  );
}
