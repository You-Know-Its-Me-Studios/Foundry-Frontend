import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { ArrowUpRight } from "@/components/icons";
import { API_ROOT } from "../services/connection";
import { PageFrame } from "../components/PageFrame";
import { Link } from "../components/ApplicationNavigation";
import { glintUrl } from "../domain/origins";

type PublicHubPayload = {
  hub: {
    slug: string;
    headline: string;
    bio: string;
    theme: "obsidian" | "ivory" | "midnight" | "titanium";
    accentColor: string;
    links: { id: string; label: string; url: string; subtitle?: string; featured?: boolean }[];
  };
  profile: { id: string; name: string; handle: string; avatar?: string; headline?: string };
  ecosystem: {
    businessCardPath: string | null;
    portfolioUrl: string | null;
    storefrontPath: string | null;
    storefrontName: string | null;
    glintGames: { id: string; title: string; slug: string }[];
  };
};

const THEME_STYLES: Record<string, { bg: string; card: string; fg: string; muted: string; border: string }> = {
  obsidian: { bg: "#090b10", card: "#121621", fg: "#f4f6fb", muted: "#9aa5b8", border: "#242c3d" },
  ivory: { bg: "#f6f4ef", card: "#ffffff", fg: "#18181b", muted: "#52525b", border: "#e4dfd5" },
  midnight: { bg: "#0b1120", card: "#131c33", fg: "#f8fafc", muted: "#94a3b8", border: "#1e293b" },
  titanium: { bg: "#14161a", card: "#1e2128", fg: "#f1f3f5", muted: "#a1a8b3", border: "#2e333e" }
};

export function PublicLinkHub() {
  const { slug = "" } = useParams();
  const [data, setData] = useState<PublicHubPayload | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setError("");
    fetch(`${API_ROOT}/public/links/${encodeURIComponent(slug)}`, { credentials: "omit" })
      .then(async res => {
        if (!res.ok) throw new Error("This Link-in-Bio Hub is unavailable.");
        return (await res.json()) as PublicHubPayload;
      })
      .then(payload => {
        if (active) setData(payload);
      })
      .catch(err => {
        if (active) setError(err instanceof Error ? err.message : "Unavailable");
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const trackClick = (linkId: string) => {
    void fetch(`${API_ROOT}/public/links/${encodeURIComponent(slug)}/click`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ linkId }),
      keepalive: true
    }).catch(() => undefined);
  };

  if (error) {
    return (
      <PageFrame>
        <section className="panel" style={{ maxWidth: 520, margin: "48px auto", textAlign: "center" }}>
          <h1>Link Hub Unavailable</h1>
          <p className="muted">{error}</p>
        </section>
      </PageFrame>
    );
  }
  if (!data) {
    return (
      <PageFrame>
        <p className="muted" style={{ textAlign: "center", padding: 48 }}>
          Loading links...
        </p>
      </PageFrame>
    );
  }

  const palette = THEME_STYLES[data.hub.theme] || THEME_STYLES.obsidian;
  return (
    <div
      style={{
        minHeight: "calc(100vh - 64px)",
        background: palette.bg,
        color: palette.fg,
        padding: "48px 16px 72px"
      }}
    >
      <main style={{ maxWidth: 540, margin: "0 auto", display: "grid", gap: 16 }}>
        <header style={{ textAlign: "center", marginBottom: 12 }}>
          <h1 style={{ margin: 0, fontSize: 28 }}>{data.hub.headline || data.profile.name}</h1>
          <p style={{ margin: "6px 0 0", color: palette.muted, fontSize: 15 }}>
            @{data.profile.handle}
          </p>
          {data.hub.bio && (
            <p style={{ margin: "12px auto 0", maxWidth: "48ch", color: palette.muted, lineHeight: 1.5 }}>
              {data.hub.bio}
            </p>
          )}
        </header>

        {/* Foundry Ecosystem Links */}
        <div style={{ display: "grid", gap: 10 }}>
          {data.ecosystem.businessCardPath && (
            <Link
              to={data.ecosystem.businessCardPath}
              onClick={() => trackClick("eco:business-card")}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "14px 18px",
                borderRadius: 12,
                background: palette.card,
                border: `1px solid ${data.hub.accentColor}`,
                color: palette.fg,
                textDecoration: "none",
                fontWeight: 600
              }}
            >
              <span>Digital Business Card &amp; Contact</span>
              <ArrowUpRight size={18} />
            </Link>
          )}
          {data.ecosystem.portfolioUrl && (
            <a
              href={data.ecosystem.portfolioUrl}
              onClick={() => trackClick("eco:portfolio")}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "14px 18px",
                borderRadius: 12,
                background: palette.card,
                border: `1px solid ${palette.border}`,
                color: palette.fg,
                textDecoration: "none",
                fontWeight: 600
              }}
            >
              <span>Portfolio</span>
              <ArrowUpRight size={18} />
            </a>
          )}
          {data.ecosystem.storefrontPath && (
            <Link
              to={data.ecosystem.storefrontPath}
              onClick={() => trackClick("eco:storefront")}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "14px 18px",
                borderRadius: 12,
                background: palette.card,
                border: `1px solid ${palette.border}`,
                color: palette.fg,
                textDecoration: "none",
                fontWeight: 600
              }}
            >
              <span>Storefront: {data.ecosystem.storefrontName || "Marketplace"}</span>
              <ArrowUpRight size={18} />
            </Link>
          )}
          {data.ecosystem.glintGames.map(game => (
            <a
              key={game.id}
              href={glintUrl(`/game/${encodeURIComponent(game.slug)}`)}
              onClick={() => trackClick(`eco:glint:${game.id}`)}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "14px 18px",
                borderRadius: 12,
                background: palette.card,
                border: `1px solid ${palette.border}`,
                color: palette.fg,
                textDecoration: "none",
                fontWeight: 600
              }}
            >
              <span>Play on Glint: {game.title}</span>
              <ArrowUpRight size={18} />
            </a>
          ))}
        </div>

        {/* Custom Links */}
        {data.hub.links.length > 0 && (
          <div style={{ display: "grid", gap: 10, marginTop: 6 }}>
            {data.hub.links.map(link => (
              <a
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackClick(link.id)}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "14px 18px",
                  borderRadius: 12,
                  background: link.featured ? data.hub.accentColor : palette.card,
                  border: `1px solid ${link.featured ? data.hub.accentColor : palette.border}`,
                  color: link.featured ? "#ffffff" : palette.fg,
                  textDecoration: "none"
                }}
              >
                <div>
                  <strong style={{ display: "block" }}>{link.label}</strong>
                  {link.subtitle && (
                    <span style={{ fontSize: 13, opacity: 0.8 }}>{link.subtitle}</span>
                  )}
                </div>
                <ArrowUpRight size={18} />
              </a>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
