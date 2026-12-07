import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Link } from "./ApplicationNavigation";
import { usePerson } from "../app/state";
import { useExpansion } from "../app/expansion";
import { request } from "../services/api";
import "./membership-tools.css";

export type FeatureId =
  | "alloy"
  | "amity"
  | "glint-pass-included"
  | "alloy-express"
  | "matching-alerts"
  | "basic-analytics"
  | "portfolio-publishing"
  | "white-label-portfolio"
  | "nda-portfolio-vault"
  | "link-in-bio-hub"
  | "freelance-proposals"
  | "amity-studio-memory"
  | "mcp-power-tools"
  | "scheduled-posts"
  | "project-presskit"
  | "interactive-previews"
  | "premium-learning"
  | "storefront-promotions"
  | "license-key-api"
  | "checkout-order-bumps"
  | "prelaunch-waitlists"
  | "private-playtests"
  | "glint-telemetry"
  | "game-jam-host-quarterly"
  | "recruiting-shortlists"
  | "team-radar"
  | "project-clearance"
  | "advanced-reporting"
  | "client-review-portals"
  | "creator-affiliates"
  | "custom-storefront-domain"
  | "buyer-watermarking"
  | "outbound-webhooks"
  | "game-jam-host-unlimited"
  | "verified-trust-badge";

export type FeatureDefinition = {
  id: string;
  minimum: string;
  pack?: string;
  category?: string;
  title: string;
  description: string;
};

export const tool = <T,>(path: string, method = "GET", body?: unknown) =>
  request<T>(`/membership-tools${path}`, method as "GET" | "POST" | "PATCH" | "DELETE", body);

export type UpgradeFeatureKey = FeatureId | "storage" | "project-bids" | "introductions" | "products";

export interface FeaturePricingMeta {
  tierId: "solo" | "creator" | "studio";
  tierName: "Solo" | "Creator" | "Studio";
  tierPrice: string;
  packId?: string;
  packLabel?: string;
  anchorText: string;
}

const STUDIO_FEATURES: readonly string[] = [
  "recruiting-shortlists",
  "team-radar",
  "project-clearance",
  "client-review-portals",
  "creator-affiliates",
  "custom-storefront-domain",
  "buyer-watermarking",
  "game-jam-host-unlimited",
  "verified-trust-badge"
];

const CREATOR_FEATURES: readonly string[] = [
  "storefront-promotions",
  "advanced-reporting",
  "license-key-api",
  "interactive-previews",
  "checkout-order-bumps",
  "prelaunch-waitlists",
  "outbound-webhooks",
  "project-presskit",
  "private-playtests",
  "glint-telemetry",
  "game-jam-host-quarterly",
  "products"
];

const PACK_BY_FEATURE: Record<string, { packId: string; packLabel: string }> = {
  "portfolio-publishing": { packId: "pack-portfolio", packLabel: "Portfolio Pack ($9/mo)" },
  "white-label-portfolio": { packId: "pack-portfolio", packLabel: "Portfolio Pack ($9/mo)" },
  "nda-portfolio-vault": { packId: "pack-portfolio", packLabel: "Portfolio Pack ($9/mo)" },
  "link-in-bio-hub": { packId: "pack-portfolio", packLabel: "Portfolio Pack ($9/mo)" },
  "freelance-proposals": { packId: "pack-portfolio", packLabel: "Portfolio Pack ($9/mo)" },
  "matching-alerts": { packId: "pack-portfolio", packLabel: "Portfolio Pack ($9/mo)" },
  "basic-analytics": { packId: "pack-portfolio", packLabel: "Portfolio Pack ($9/mo)" },
  "storefront-promotions": { packId: "pack-storefront", packLabel: "Storefront Pack ($12/mo)" },
  "license-key-api": { packId: "pack-storefront", packLabel: "Storefront Pack ($12/mo)" },
  "interactive-previews": { packId: "pack-storefront", packLabel: "Storefront Pack ($12/mo)" },
  "checkout-order-bumps": { packId: "pack-storefront", packLabel: "Storefront Pack ($12/mo)" },
  "prelaunch-waitlists": { packId: "pack-storefront", packLabel: "Storefront Pack ($12/mo)" },
  "outbound-webhooks": { packId: "pack-storefront", packLabel: "Storefront Pack ($12/mo)" },
  "advanced-reporting": { packId: "pack-storefront", packLabel: "Storefront Pack ($12/mo)" },
  "glint-pass-included": { packId: "pack-gamedev", packLabel: "Game Dev Pack ($9/mo)" },
  "project-presskit": { packId: "pack-gamedev", packLabel: "Game Dev Pack ($9/mo)" },
  "private-playtests": { packId: "pack-gamedev", packLabel: "Game Dev Pack ($9/mo)" },
  "glint-telemetry": { packId: "pack-gamedev", packLabel: "Game Dev Pack ($9/mo)" },
  "game-jam-host-quarterly": { packId: "pack-gamedev", packLabel: "Game Dev Pack ($9/mo)" },
  "recruiting-shortlists": { packId: "pack-team", packLabel: "Team & Client Ops Pack ($14/mo)" },
  "team-radar": { packId: "pack-team", packLabel: "Team & Client Ops Pack ($14/mo)" },
  "project-clearance": { packId: "pack-team", packLabel: "Team & Client Ops Pack ($14/mo)" },
  "client-review-portals": { packId: "pack-team", packLabel: "Team & Client Ops Pack ($14/mo)" },
  "alloy-express": { packId: "addon-alloy-express", packLabel: "Alloy Express ($5.99/mo)" },
  "scheduled-posts": { packId: "addon-alloy-express", packLabel: "Alloy Express ($5.99/mo)" },
  "amity-studio-memory": { packId: "addon-amity-400", packLabel: "Amity AI Add-On ($7/mo)" },
  "mcp-power-tools": { packId: "addon-amity-400", packLabel: "Amity AI Add-On ($7/mo)" }
};

export function featurePricingMeta(
  feature: UpgradeFeatureKey,
  definition?: Pick<FeatureDefinition, "minimum" | "pack">
): FeaturePricingMeta {
  const min = definition?.minimum;
  const tierId: "solo" | "creator" | "studio" =
    min === "studio" || STUDIO_FEATURES.includes(feature)
      ? "studio"
      : min === "creator" || CREATOR_FEATURES.includes(feature)
        ? "creator"
        : "solo";
  const tierName = tierId === "studio" ? "Studio" : tierId === "creator" ? "Creator" : "Solo";
  const tierPrice = tierId === "studio" ? "$39/mo" : tierId === "creator" ? "$24/mo" : "$15/mo";
  const pack = PACK_BY_FEATURE[feature];
  const anchorText = pack
    ? `Included with ${tierName} (${tierPrice}) or ${pack.packLabel}`
    : feature === "verified-trust-badge"
      ? `Included with Studio ($39/mo) or one-time Verified Badge ($9.99)`
      : `Included with ${tierName} (${tierPrice})`;
  return {
    tierId,
    tierName,
    tierPrice,
    ...(pack ? { packId: pack.packId, packLabel: pack.packLabel } : {}),
    anchorText
  };
}

export function UpgradeLink({
  feature,
  children,
  preserve,
  variant = "subtle",
  className,
  tab
}: {
  feature: UpgradeFeatureKey;
  children?: ReactNode;
  preserve?: () => void;
  variant?: "subtle" | "primary";
  className?: string;
  tab?: "roles" | "custom" | "passes";
}) {
  const location = useLocation(),
    [error, setError] = useState("");
  const meta = featurePricingMeta(feature);
  const query = new URLSearchParams({
    feature,
    returnTo: location.pathname + location.search + location.hash
  });
  if (tab) query.set("tab", tab);
  const resolvedClass = className || (variant === "primary" ? "button" : "button subtle small");
  return (
    <>
      <Link
        className={resolvedClass}
        to={`/pricing?${query}`}
        onClick={event => {
          try {
            if (
              !window.dispatchEvent(
                new Event("foundry:preserve-upgrade-draft", { cancelable: true })
              )
            )
              throw new Error(
                "We couldn't auto-save your draft. Save your work before opening pricing."
              );
            preserve?.();
          } catch (cause) {
            event.preventDefault();
            setError(
              cause instanceof Error ? cause.message : "Save your work before opening pricing."
            );
          }
        }}
      >
        {children || `Unlock with ${meta.tierName} (${meta.tierPrice})`}
      </Link>
      {error && <span role="alert">{error}</span>}
    </>
  );
}

export function UsageWarnings({ metric }: { metric?: string }) {
  const person = usePerson();
  const location = useLocation();
  const returnTo = encodeURIComponent(location.pathname + location.search + location.hash);
  const state = useExpansion(
    `membership-usage:${person?.id}`,
    () =>
      tool<{
        metrics: {
          id: string;
          label: string;
          used: number;
          limit: number | null;
          nearLimit: boolean;
          percent: number | null;
        }[];
      }>("/usage"),
    { enabled: !!person }
  );
  return (
    <>
      {state.data?.metrics
        .filter(row => row.nearLimit && (!metric || metric === row.id))
        .map(row => {
          const isBids = ["introductions", "project-bids"].includes(row.id);
          const isAmity = row.id === "amity";
          const isStorage = row.id === "storage";
          const isProducts = row.id === "products";
          return (
            <div
              className="info-box"
              role="status"
              key={row.id}
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10
              }}
            >
              <span>
                <strong>{row.label}:</strong> {Math.min(100, Math.round(row.percent || 0))}% of your
                included allowance used. <Link to="/workspace/billing">View usage</Link>
              </span>
              <span style={{ display: "inline-flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                {isBids && (
                  <>
                    <Link
                      className="button subtle small"
                      to={`/pricing?tab=passes&pass=bid-pack-15&returnTo=${returnTo}`}
                    >
                      15 Bids ($4.99)
                    </Link>
                    <Link
                      className="button subtle small"
                      to={`/pricing?tab=passes&pass=bid-pack-40&returnTo=${returnTo}`}
                    >
                      40 Bids ($9.99)
                    </Link>
                    <UpgradeLink feature="project-bids" variant="primary" className="button small">
                      Solo ($15/mo)
                    </UpgradeLink>
                  </>
                )}
                {isAmity && (
                  <>
                    <Link
                      className="button subtle small"
                      to={`/pricing?tab=passes&pack=amity-pack-5&returnTo=${returnTo}`}
                    >
                      250 Credits ($5)
                    </Link>
                    <Link
                      className="button subtle small"
                      to={`/pricing?tab=passes&pack=amity-pack-10&returnTo=${returnTo}`}
                    >
                      600 Credits ($10)
                    </Link>
                    <UpgradeLink feature="amity" variant="primary" className="button small">
                      Solo ($15/mo)
                    </UpgradeLink>
                  </>
                )}
                {isStorage && (
                  <>
                    <Link
                      className="button subtle small"
                      to={`/pricing?tab=passes&addon=addon-storage-50&returnTo=${returnTo}`}
                    >
                      +50 GB ($3.99/mo)
                    </Link>
                    <UpgradeLink feature="storage" variant="primary" className="button small">
                      Upgrade plan
                    </UpgradeLink>
                  </>
                )}
                {isProducts && (
                  <UpgradeLink
                    feature="storefront-promotions"
                    variant="primary"
                    className="button small"
                  >
                    Explore Creator ($24/mo)
                  </UpgradeLink>
                )}
                {!isBids && !isAmity && !isStorage && !isProducts && (
                  <UpgradeLink feature="storage" variant="primary" className="button small">
                    Compare plans
                  </UpgradeLink>
                )}
              </span>
            </div>
          );
        })}
    </>
  );
}

/** Store only this tab's draft on an explicit upgrade action, scoped to account and source revision. */
export function useUpgradeDraft<T>(
  key: string,
  value: T,
  restore: (value: T) => void,
  ready = true
) {
  const person = usePerson(),
    latest = useRef({ value, restore }),
    restored = useRef("");
  latest.current = { value, restore };
  const personId = person?.id;
  const storageKey = `membership-draft:${personId}:${key}`;
  useEffect(() => {
    if (!ready || !personId || restored.current === storageKey) return;
    restored.current = storageKey;
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) {
        latest.current.restore(JSON.parse(saved));
        sessionStorage.removeItem(storageKey);
      }
    } catch {
      console.warn(
        "Upgrade draft recovery is unavailable in this tab. Save work before navigating away."
      );
    }
  }, [storageKey, ready, personId]);
  useEffect(() => {
    if (!ready || !personId) return;
    const preserve = (event: Event) => {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(latest.current.value));
      } catch {
        event.preventDefault();
      }
    };
    window.addEventListener("foundry:preserve-upgrade-draft", preserve);
    return () => window.removeEventListener("foundry:preserve-upgrade-draft", preserve);
  }, [storageKey, ready, personId]);
}
