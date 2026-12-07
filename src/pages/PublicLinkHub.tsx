import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { API_ROOT } from "../services/connection";
import { PageFrame } from "../components/PageFrame";
import { LinkHubCanvas, type LinkHubThemeId } from "./link-hub-themes";

type PublicHubPayload = {
  hub: {
    slug: string;
    headline: string;
    bio: string;
    theme: LinkHubThemeId;
    accentColor: string;
    hideFoundryBranding?: boolean;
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

  return (
    <LinkHubCanvas
      interactive
      showBrandingFooter={!data.hub.hideFoundryBranding}
      onTrackClick={trackClick}
      data={{
        headline: data.hub.headline || data.profile.name,
        handle: data.profile.handle,
        bio: data.hub.bio,
        theme: data.hub.theme,
        accentColor: data.hub.accentColor,
        hideFoundryBranding: Boolean(data.hub.hideFoundryBranding),
        ecosystem: data.ecosystem,
        links: data.hub.links
      }}
    />
  );
}
