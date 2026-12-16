import React from "react";
import { Link } from "../../components/ApplicationNavigation";
import {
  formatSupportDollars,
  type MySpotlightsResponse,
  type StudioMonetizationResponse,
} from "../monetizationApi";
import { SpotlightBoostsPanel } from "./SpotlightBoostsPanel";
import type { MembershipPlanFormState, SpotlightFormState } from "./useWorkspaceChannel";

interface MonetizationTabProps {
  monetization: StudioMonetizationResponse | null;
  spotlights: MySpotlightsResponse | null;
  payoutBusy: boolean;
  onConnectPayouts: () => void;
  planForm: MembershipPlanFormState;
  setPlanForm: React.Dispatch<React.SetStateAction<MembershipPlanFormState>>;
  savingPlan: boolean;
  onSaveMembershipPlan: (e: React.FormEvent) => void;
  spotlightForm: SpotlightFormState;
  setSpotlightForm: React.Dispatch<React.SetStateAction<SpotlightFormState>>;
  spotlightBusy: boolean;
  onLaunchSpotlight: (e: React.FormEvent) => void;
}

export function MonetizationTab({
  monetization,
  spotlights,
  payoutBusy,
  onConnectPayouts,
  planForm,
  setPlanForm,
  savingPlan,
  onSaveMembershipPlan,
  spotlightForm,
  setSpotlightForm,
  spotlightBusy,
  onLaunchSpotlight,
}: MonetizationTabProps) {
  return (
    <div className="fv-studio-stack">
      <section className="fv-studio-panel">
        <div className="fv-studio-head">
          <div>
            <h2 className="fv-h2">Stripe Payout Account</h2>
            <p className="fv-muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
              Tips, Channel Memberships, and paid Micro-Sprint pledges pay straight to your unified Foundry Stripe Connect account.
            </p>
          </div>
          <span className={`fv-pill ${monetization?.payout.ready ? "fv-pill-accent" : ""}`}>
            {monetization?.payout.ready
              ? "Payouts Ready"
              : monetization?.payout.connected
                ? "Setup Incomplete"
                : "Not Connected"}
          </span>
        </div>

        {monetization ? (
          <>
            <div className="fv-studio-grid">
              <div className="fv-stat-box">
                <span className="fv-stat-label">Your Creator Share</span>
                <span className="fv-stat-value">{monetization.payout.creatorSharePercent}%</span>
                <span className="fv-muted" style={{ fontSize: 11.5 }}>
                  {monetization.payout.tierName} plan ({monetization.payout.feePercent}% Foundry fee)
                </span>
              </div>
              <div className="fv-stat-box">
                <span className="fv-stat-label">Active Members</span>
                <span className="fv-stat-value">{monetization.summary.activeMemberCount}</span>
                <span className="fv-muted" style={{ fontSize: 11.5 }}>
                  {formatSupportDollars(monetization.summary.estimatedMrrCents)}/mo recurring
                </span>
              </div>
              <div className="fv-stat-box">
                <span className="fv-stat-label">Tips Received</span>
                <span className="fv-stat-value">{formatSupportDollars(monetization.summary.tipsGrossCents)}</span>
                <span className="fv-muted" style={{ fontSize: 11.5 }}>
                  {monetization.summary.tipsCount} tip{monetization.summary.tipsCount === 1 ? "" : "s"}
                </span>
              </div>
              <div className="fv-stat-box">
                <span className="fv-stat-label">Sprint Backing</span>
                <span className="fv-stat-value">{formatSupportDollars(monetization.summary.sprintGrossCents)}</span>
                <span className="fv-muted" style={{ fontSize: 11.5 }}>
                  {monetization.summary.sprintPledgesCount} paid pledge{monetization.summary.sprintPledgesCount === 1 ? "" : "s"}
                </span>
              </div>
              <div className="fv-stat-box">
                <span className="fv-stat-label">Gifted Subs</span>
                <span className="fv-stat-value">
                  {formatSupportDollars(monetization.summary.giftsGrossCents ?? 0)}
                </span>
                <span className="fv-muted" style={{ fontSize: 11.5 }}>
                  {monetization.summary.giftsCount ?? 0} gifted sub
                  {(monetization.summary.giftsCount ?? 0) === 1 ? "" : "s"}
                </span>
              </div>
              <div className="fv-stat-box">
                <span className="fv-stat-label">Live Boosts &amp; Showdowns</span>
                <span className="fv-stat-value">
                  {formatSupportDollars(monetization.summary.liveInteractionsGrossCents ?? 0)}
                </span>
                <span className="fv-muted" style={{ fontSize: 11.5 }}>
                  {monetization.summary.liveInteractionsCount ?? 0} interaction
                  {(monetization.summary.liveInteractionsCount ?? 0) === 1 ? "" : "s"}
                </span>
              </div>
              <div className="fv-stat-box">
                <span className="fv-stat-label">Workshop Tickets</span>
                <span className="fv-stat-value">
                  {formatSupportDollars(monetization.summary.ticketsGrossCents ?? 0)}
                </span>
                <span className="fv-muted" style={{ fontSize: 11.5 }}>
                  {monetization.summary.ticketsCount ?? 0} ticket
                  {(monetization.summary.ticketsCount ?? 0) === 1 ? "" : "s"}
                </span>
              </div>
            </div>

            {!monetization.payout.ready && (
              <div className="fv-notice">
                {monetization.payout.reason ||
                  "Connect Stripe once to accept tips, monthly channel memberships, and paid Micro-Sprint pledges."}
              </div>
            )}

            <div className="fv-row">
              {!monetization.payout.ready && monetization.payout.paymentsConfigured && (
                <button
                  type="button"
                  className="fv-btn fv-btn-primary"
                  disabled={payoutBusy}
                  onClick={onConnectPayouts}
                >
                  {payoutBusy
                    ? "Opening Stripe..."
                    : monetization.payout.connected
                      ? "Finish Stripe Setup"
                      : "Connect Stripe Payouts"}
                </button>
              )}
              <Link to="/workspace/billing" className="fv-btn fv-btn-sm">
                Billing &amp; Plan
              </Link>
            </div>
          </>
        ) : (
          <p className="fv-muted" style={{ margin: 0, fontSize: 13 }}>
            Monetization details are unavailable right now.
          </p>
        )}
      </section>

      <form className="fv-studio-panel" onSubmit={onSaveMembershipPlan}>
        <div className="fv-studio-head">
          <div>
            <h2 className="fv-h2">Channel Membership Tier</h2>
            <p className="fv-muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
              Offer an optional monthly membership on your channel. Members receive a Member badge across your videos and Code with Me live chat.
            </p>
          </div>
        </div>

        <label className="fv-checkbox-row">
          <input
            type="checkbox"
            checked={planForm.enabled}
            disabled={!monetization?.payout.ready && !planForm.enabled}
            onChange={(e) => setPlanForm({ ...planForm, enabled: e.target.checked })}
          />
          <span>Enable monthly Channel Membership on my public channel</span>
        </label>

        <div className="fv-form-grid">
          <div className="fv-field">
            <label className="fv-label" htmlFor="fv-plan-title">Tier name</label>
            <input
              id="fv-plan-title"
              className="fv-input"
              required
              minLength={2}
              maxLength={60}
              value={planForm.title}
              onChange={(e) => setPlanForm({ ...planForm, title: e.target.value })}
            />
          </div>
          <div className="fv-field">
            <label className="fv-label" htmlFor="fv-plan-price">Monthly price (USD, $3 to $100)</label>
            <input
              id="fv-plan-price"
              type="number"
              min={3}
              max={100}
              step="1"
              className="fv-input"
              required
              value={planForm.priceDollars}
              onChange={(e) => setPlanForm({ ...planForm, priceDollars: e.target.value })}
            />
          </div>
        </div>

        <div className="fv-field">
          <label className="fv-label" htmlFor="fv-plan-desc">Description</label>
          <input
            id="fv-plan-desc"
            className="fv-input"
            maxLength={280}
            placeholder="What monthly members help fund on your channel"
            value={planForm.description}
            onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
          />
        </div>

        <div className="fv-field">
          <label className="fv-label" htmlFor="fv-plan-perks">Member perks (one per line, up to 6)</label>
          <textarea
            id="fv-plan-perks"
            className="fv-textarea"
            value={planForm.perksText}
            onChange={(e) => setPlanForm({ ...planForm, perksText: e.target.value })}
          />
        </div>

        <div className="fv-row">
          <button type="submit" className="fv-btn fv-btn-primary fv-save-btn" disabled={savingPlan}>
            {savingPlan ? "Saving..." : "Save Channel Membership"}
          </button>
        </div>
      </form>

      {spotlights && (
        <SpotlightBoostsPanel
          spotlights={spotlights}
          spotlightForm={spotlightForm}
          setSpotlightForm={setSpotlightForm}
          spotlightBusy={spotlightBusy}
          onLaunchSpotlight={onLaunchSpotlight}
        />
      )}

      {monetization &&
        (monetization.recentTips.length > 0 ||
          monetization.members.length > 0 ||
          monetization.recentSprintPledges.length > 0 ||
          (monetization.recentGifts?.length ?? 0) > 0 ||
          (monetization.recentTickets?.length ?? 0) > 0) && (
        <section className="fv-studio-panel">
          <h2 className="fv-h2">Recent Support Activity</h2>
          {monetization.members.length > 0 && (
            <div className="fv-stack-sm">
              <span className="fv-label">Channel Members ({monetization.members.length})</span>
              {monetization.members.map((m) => (
                <div key={m.id} className="fv-support-ledger-row">
                  <div className="fv-row">
                    <strong>{m.subscriberName}</strong>
                    <span className="fv-mono fv-muted" style={{ fontSize: 12 }}>@{m.subscriberHandle}</span>
                    <span className="fv-pill fv-pill-accent">{m.planTitle}</span>
                  </div>
                  <span className="fv-mono" style={{ fontSize: 12.5 }}>
                    {m.giftedByHandle
                      ? `Gifted by @${m.giftedByHandle}`
                      : `${formatSupportDollars(m.priceCents)}/mo · ${m.cancelAtPeriodEnd ? "Ending" : m.status}`}
                  </span>
                </div>
              ))}
            </div>
          )}
          {(monetization.recentGifts?.length ?? 0) > 0 && (
            <div className="fv-stack-sm">
              <span className="fv-label">Gifted Channel Subs ({monetization.recentGifts!.length})</span>
              {monetization.recentGifts!.map((g) => (
                <div key={g.id} className="fv-support-ledger-row">
                  <div className="fv-row">
                    <strong>{g.gifterName}</strong>
                    <span className="fv-mono fv-muted" style={{ fontSize: 12 }}>@{g.gifterHandle}</span>
                    <span className="fv-muted" style={{ fontSize: 12 }}>
                      gifted {g.quantity} sub{g.quantity === 1 ? "" : "s"}
                    </span>
                  </div>
                  <span className="fv-pill fv-pill-accent">{formatSupportDollars(g.totalCents)}</span>
                </div>
              ))}
            </div>
          )}
          {(monetization.recentTickets?.length ?? 0) > 0 && (
            <div className="fv-stack-sm">
              <span className="fv-label">Workshop Ticket Sales ({monetization.recentTickets!.length})</span>
              {monetization.recentTickets!.map((tk) => (
                <div key={tk.id} className="fv-support-ledger-row">
                  <div className="fv-row">
                    <strong>{tk.buyerName}</strong>
                    <span className="fv-mono fv-muted" style={{ fontSize: 12 }}>@{tk.buyerHandle}</span>
                    <Link to={`/watch/${encodeURIComponent(tk.videoId)}`} className="fv-back-link">
                      {tk.videoTitle}
                    </Link>
                  </div>
                  <span className="fv-pill fv-pill-accent">{formatSupportDollars(tk.amountCents)}</span>
                </div>
              ))}
            </div>
          )}
          {monetization.recentTips.length > 0 && (
            <div className="fv-stack-sm">
              <span className="fv-label">Recent Tips ({monetization.recentTips.length})</span>
              {monetization.recentTips.map((t) => (
                <div key={t.id} className="fv-support-ledger-row">
                  <div className="fv-stack-sm" style={{ gap: 2 }}>
                    <div className="fv-row">
                      <strong>{t.tipperName}</strong>
                      <span className="fv-mono fv-muted" style={{ fontSize: 12 }}>@{t.tipperHandle}</span>
                      <span className="fv-muted" style={{ fontSize: 12 }}>on {t.targetLabel}</span>
                    </div>
                    {t.message && <span className="fv-muted" style={{ fontSize: 12.5 }}>{t.message}</span>}
                  </div>
                  <span className="fv-pill fv-pill-tip">{formatSupportDollars(t.amountCents)}</span>
                </div>
              ))}
            </div>
          )}
          {monetization.recentSprintPledges.length > 0 && (
            <div className="fv-stack-sm">
              <span className="fv-label">Paid Sprint Pledges ({monetization.recentSprintPledges.length})</span>
              {monetization.recentSprintPledges.map((p) => (
                <div key={p.id} className="fv-support-ledger-row">
                  <div className="fv-row">
                    <strong>{p.backerName}</strong>
                    <span className="fv-mono fv-muted" style={{ fontSize: 12 }}>@{p.backerHandle}</span>
                    <Link to={`/sprints/${encodeURIComponent(p.sprintSlug)}`} className="fv-back-link">
                      {p.sprintTitle}
                    </Link>
                  </div>
                  <span className="fv-pill fv-pill-accent">{formatSupportDollars(p.amountCents)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
