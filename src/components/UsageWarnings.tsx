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

export function UpgradeLink({
  feature,
  children,
  preserve
}: {
  feature: FeatureId | "storage" | "project-bids" | "introductions" | "products";
  children?: ReactNode;
  preserve?: () => void;
}) {
  const location = useLocation(),
    [error, setError] = useState("");
  const tier = [
    "recruiting-shortlists",
    "team-radar",
    "project-clearance",
    "client-review-portals",
    "creator-affiliates",
    "custom-storefront-domain",
    "buyer-watermarking",
    "game-jam-host-unlimited",
    "verified-trust-badge"
  ].includes(feature)
    ? "Studio"
    : [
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
          "game-jam-host-quarterly"
        ].includes(feature)
      ? "Creator"
      : "Solo";
  return (
    <>
      <Link
        className="button subtle small"
        to={`/pricing?${new URLSearchParams({ feature, returnTo: location.pathname + location.search + location.hash })}`}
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
        {children || `Explore ${tier}`}
      </Link>
      {error && <span role="alert">{error}</span>}
    </>
  );
}

export function UsageWarnings({ metric }: { metric?: string }) {
  const person = usePerson();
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
        .map(row => (
          <p className="info-box" role="status" key={row.id}>
            {row.label}: {Math.min(100, Math.round(row.percent || 0))}% of your included allowance
            used. <Link to="/workspace/billing">View usage</Link> ·{" "}
            <UpgradeLink
              feature={
                row.id === "amity"
                  ? "amity"
                  : row.id === "products"
                    ? "products"
                    : ["introductions", "project-bids"].includes(row.id)
                      ? "project-bids"
                      : "storage"
              }
            >
              Compare memberships
            </UpgradeLink>
          </p>
        ))}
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
