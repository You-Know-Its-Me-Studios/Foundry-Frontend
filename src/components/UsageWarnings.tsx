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
  | "matching-alerts"
  | "basic-analytics"
  | "portfolio-publishing"
  | "white-label-portfolio"
  | "nda-portfolio-vault"
  | "link-in-bio-hub"
  | "link-hub-analytics"
  | "amity-studio-memory"
  | "mcp-power-tools"
  | "scheduled-posts"
  | "project-presskit"
  | "interactive-previews"
  | "premium-learning"
  | "storefront-promotions"
  | "license-key-api"
  | "private-playtests"
  | "glint-telemetry"
  | "team-radar"
  | "project-clearance"
  | "advanced-reporting"
  | "client-review-portals"
  | "outbound-webhooks"
  | "game-jam-host-unlimited"
  | "verified-trust-badge";

export type FeatureDefinition = {
  id: string;
  minimum: string;
  suites?: ("suite-creator" | "suite-alloy" | "suite-live")[];
  playerPass?: boolean;
  category?: string;
  title: string;
  description: string;
};

export const tool = <T,>(path: string, method = "GET", body?: unknown) =>
  request<T>(`/membership-tools${path}`, method as "GET" | "POST" | "PATCH" | "DELETE", body);

export type UpgradeFeatureKey = FeatureId | "storage" | "project-bids" | "introductions" | "products";

export interface FeaturePricingMeta {
  tierId: "suite-creator" | "suite-alloy" | "suite-live" | "player-pass" | "complete";
  tierName: "Creator Suite" | "Alloy Suite" | "Live Suite" | "Player Pass" | "Foundry Complete";
  tierPrice: string;
  anchorText: string;
}

const ALLOY_SUITE_FEATURES: readonly string[] = [
  "amity",
  "amity-studio-memory",
  "mcp-power-tools",
  "team-radar",
  "project-clearance",
  "client-review-portals",
  "project-bids",
  "introductions"
];

const LIVE_SUITE_FEATURES: readonly string[] = ["scheduled-posts"];

export function featurePricingMeta(
  feature: UpgradeFeatureKey,
  definition?: Pick<FeatureDefinition, "minimum" | "suites" | "playerPass">
): FeaturePricingMeta {
  if (feature === "glint-pass-included" || definition?.playerPass) {
    return {
      tierId: "player-pass",
      tierName: "Player Pass",
      tierPrice: "$3.99/mo",
      anchorText: "Included with Player Pass ($3.99/mo) or Foundry Complete ($39/mo)"
    };
  }
  const suites = definition?.suites;
  if (suites?.includes("suite-alloy") || ALLOY_SUITE_FEATURES.includes(feature)) {
    return {
      tierId: "suite-alloy",
      tierName: "Alloy Suite",
      tierPrice: "$15/mo",
      anchorText: "Included with Alloy Suite ($15/mo) or Foundry Complete ($39/mo)"
    };
  }
  if (
    (suites?.includes("suite-live") && !suites?.includes("suite-creator")) ||
    LIVE_SUITE_FEATURES.includes(feature)
  ) {
    return {
      tierId: "suite-live",
      tierName: "Live Suite",
      tierPrice: "$15/mo",
      anchorText: "Included with Live Suite ($15/mo) or Foundry Complete ($39/mo)"
    };
  }
  if (feature === "storage") {
    return {
      tierId: "complete",
      tierName: "Foundry Complete",
      tierPrice: "$39/mo",
      anchorText: "Expand storage with Creator Suite, Alloy Suite, Foundry Complete, or +250 GB R2 Storage"
    };
  }
  return {
    tierId: "suite-creator",
    tierName: "Creator Suite",
    tierPrice: "$15/mo",
    anchorText: "Included with Creator Suite ($15/mo) or Foundry Complete ($39/mo)"
  };
}

export function UpgradeLink({
  feature,
  children,
  preserve,
  variant = "subtle",
  className
}: {
  feature: UpgradeFeatureKey;
  children?: ReactNode;
  preserve?: () => void;
  variant?: "subtle" | "primary";
  className?: string;
}) {
  const location = useLocation(),
    [error, setError] = useState("");
  const meta = featurePricingMeta(feature);
  const query = new URLSearchParams({
    feature,
    ...(meta.tierId.startsWith("suite-") ? { suite: meta.tierId } : {}),
    returnTo: location.pathname + location.search + location.hash
  });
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
          const isStorage = row.id === "storage";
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
                {isStorage && (
                  <>
                    <Link
                      className="button subtle small"
                      to={`/pricing?addon=addon-storage-250&returnTo=${returnTo}`}
                    >
                      +250 GB ($10/mo)
                    </Link>
                    <UpgradeLink feature="storage" variant="primary" className="button small">
                      Upgrade Plan
                    </UpgradeLink>
                  </>
                )}
                {isBids && (
                  <UpgradeLink feature="project-bids" variant="primary" className="button small">
                    Alloy Suite ($15/mo)
                  </UpgradeLink>
                )}
                {!isBids && !isStorage && (
                  <UpgradeLink feature="storage" variant="primary" className="button small">
                    Compare Suites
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
