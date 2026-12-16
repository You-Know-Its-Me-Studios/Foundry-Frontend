import React from "react";
import {
  formatSupportDollars,
  type MySpotlightsResponse,
  type SpotlightPlacement,
} from "../monetizationApi";
import type { SpotlightFormState } from "./useWorkspaceChannel";

interface SpotlightBoostsPanelProps {
  spotlights: MySpotlightsResponse;
  spotlightForm: SpotlightFormState;
  setSpotlightForm: React.Dispatch<React.SetStateAction<SpotlightFormState>>;
  spotlightBusy: boolean;
  onLaunchSpotlight: (e: React.FormEvent) => void;
}

export function SpotlightBoostsPanel({
  spotlights,
  spotlightForm,
  setSpotlightForm,
  spotlightBusy,
  onLaunchSpotlight,
}: SpotlightBoostsPanelProps) {
  return (
    <section className="fv-studio-panel" aria-label="Self-Serve Launch Boosts">
      <div className="fv-studio-head">
        <div>
          <h2 className="fv-h2">Launch Boosts &amp; Spotlight Slots</h2>
          <p className="fv-muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
            Feature your published Glint game, Marketplace product, project, or video across Foundry. Clearly labeled Sponsored with live impression and click tracking.
          </p>
        </div>
      </div>

      {spotlights.boostable.length === 0 ? (
        <p className="fv-muted" style={{ margin: 0, fontSize: 13 }}>
          Publish a project, Glint game, Marketplace item, or public video to unlock self-serve Spotlight placements.
        </p>
      ) : (
        <form className="fv-stack-sm" onSubmit={onLaunchSpotlight}>
          <div className="fv-form-grid">
            <div className="fv-field">
              <label className="fv-label" htmlFor="fv-spot-item">Item to feature</label>
              <select
                id="fv-spot-item"
                className="fv-select"
                value={spotlightForm.selectedKey}
                onChange={(e) => {
                  const nextKey = e.target.value;
                  const match = spotlights.boostable.find(
                    (b) => `${b.targetKind}:${b.targetId}` === nextKey,
                  );
                  setSpotlightForm((prev) => ({
                    ...prev,
                    selectedKey: nextKey,
                    placement: match?.defaultPlacement ?? prev.placement,
                  }));
                }}
              >
                {spotlights.boostable.map((item) => (
                  <option
                    key={`${item.targetKind}:${item.targetId}`}
                    value={`${item.targetKind}:${item.targetId}`}
                  >
                    [{item.targetKind.toUpperCase()}] {item.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="fv-field">
              <label className="fv-label" htmlFor="fv-spot-placement">Placement slot</label>
              <select
                id="fv-spot-placement"
                className="fv-select"
                value={spotlightForm.placement}
                onChange={(e) =>
                  setSpotlightForm((prev) => ({
                    ...prev,
                    placement: e.target.value as SpotlightPlacement,
                  }))
                }
              >
                <option value="project-discovery">Discover Projects</option>
                <option value="marketplace">Marketplace</option>
                <option value="watch">Live</option>
                <option value="learning">Courses &amp; Learning</option>
              </select>
            </div>
          </div>

          <div className="fv-field">
            <span className="fv-label">Intro pricing tier</span>
            <div className="fv-row">
              {(["3d", "7d", "14d"] as const).map((tierKey) => {
                const tier = spotlights.tiers[tierKey];
                if (!tier) return null;
                return (
                  <button
                    key={tierKey}
                    type="button"
                    className={`fv-btn fv-btn-sm ${spotlightForm.tierId === tierKey ? "fv-btn-primary" : ""}`}
                    onClick={() => setSpotlightForm((prev) => ({ ...prev, tierId: tierKey }))}
                  >
                    {tier.label} · {formatSupportDollars(tier.amountCents)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="fv-field">
            <label className="fv-label" htmlFor="fv-spot-summary">Short pitch (optional)</label>
            <input
              id="fv-spot-summary"
              className="fv-input"
              maxLength={180}
              placeholder="One-line highlight shown on the Sponsored card"
              value={spotlightForm.summary}
              onChange={(e) =>
                setSpotlightForm((prev) => ({ ...prev, summary: e.target.value }))
              }
            />
          </div>

          <div className="fv-row">
            <button
              type="submit"
              className="fv-btn fv-btn-primary fv-btn-sm"
              disabled={spotlightBusy || !spotlights.paymentsConfigured}
            >
              {spotlightBusy
                ? "Opening Stripe..."
                : `Boost for ${formatSupportDollars(spotlights.tiers[spotlightForm.tierId]?.amountCents ?? 900)}`}
            </button>
            {!spotlights.paymentsConfigured && (
              <span className="fv-muted" style={{ fontSize: 12 }}>
                Stripe checkout is not configured in this environment.
              </span>
            )}
          </div>
        </form>
      )}

      {spotlights.boosts.length > 0 && (
        <div className="fv-stack-sm" style={{ marginTop: 12 }}>
          <span className="fv-label">Your Launch Boosts ({spotlights.boosts.length})</span>
          {spotlights.boosts.map((b) => (
            <div key={b.id} className="fv-support-ledger-row">
              <div className="fv-stack-sm" style={{ gap: 2 }}>
                <div className="fv-row">
                  <strong>{b.title}</strong>
                  <span className={`fv-pill ${b.status === "active" ? "fv-pill-accent" : ""}`}>
                    {b.status}
                  </span>
                  <span className="fv-pill">{b.placement}</span>
                </div>
                <span className="fv-mono fv-muted" style={{ fontSize: 12 }}>
                  {b.impressions.toLocaleString("en-US")} views · {b.clicks.toLocaleString("en-US")} clicks
                  {b.endsAt ? ` · ends ${new Date(b.endsAt).toLocaleDateString()}` : ""}
                </span>
              </div>
              <span className="fv-mono" style={{ fontSize: 12.5 }}>
                {formatSupportDollars(b.amountCents)}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
