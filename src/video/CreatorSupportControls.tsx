import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import {
  cancelChannelMembership,
  confirmMonetizationCheckout,
  createChannelMembershipCheckout,
  createTipCheckout,
  formatSupportDollars,
  type CreatorTipTargetKind,
  type PublicSupportSummary,
} from "./monetizationApi";
import "./video.css";

const PRESET_TIP_CENTS = [500, 1000, 2500];

export function useConfirmSupportCheckout(onConfirmed: (message: string) => void, onError: (message: string) => void) {
  const location = useLocation();
  const navigate = useNavigate();
  const confirmedRef = useRef<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const sessionId = params.get("checkout_session_id");
    const cancelled =
      params.get("support_status") === "cancelled" ||
      params.get("membership_status") === "cancelled" ||
      params.get("backing_status") === "cancelled";

    if (cancelled) {
      params.delete("support_status");
      params.delete("membership_status");
      params.delete("backing_status");
      const nextSearch = params.toString();
      navigate(`${location.pathname}${nextSearch ? `?${nextSearch}` : ""}`, { replace: true });
      return;
    }

    if (!sessionId || confirmedRef.current === sessionId) return;
    confirmedRef.current = sessionId;

    confirmMonetizationCheckout(sessionId)
      .then((res) => {
        if (res.kind === "tip" && res.status === "paid") {
          onConfirmed(`Tip of ${formatSupportDollars(res.amountCents)} confirmed. Thank you for supporting this creator.`);
        } else if (res.kind === "channel_membership" && res.status === "active") {
          onConfirmed("Channel Membership is active. Your Member badge is now live.");
        } else if (res.kind === "sprint_pledge" && res.status === "paid") {
          onConfirmed(`Sprint pledge of ${formatSupportDollars(res.amountCents)} confirmed. Backer voting is unlocked.`);
        } else {
          onConfirmed("Checkout received. Payment confirmation is processing.");
        }
      })
      .catch((err: unknown) => {
        onError(err instanceof Error ? err.message : "Could not confirm payment status yet.");
      })
      .finally(() => {
        params.delete("checkout_session_id");
        params.delete("support_status");
        params.delete("membership_status");
        params.delete("backing_status");
        const nextSearch = params.toString();
        navigate(`${location.pathname}${nextSearch ? `?${nextSearch}` : ""}`, { replace: true });
      });
  }, [location.pathname, location.search, navigate, onConfirmed, onError]);
}

interface CreatorSupportActionsProps {
  creatorHandle: string;
  creatorName: string;
  targetKind: CreatorTipTargetKind;
  targetId: string;
  isOwner: boolean;
  signedIn: boolean;
  support: PublicSupportSummary | null | undefined;
  onUpdated: () => void;
  onNotice?: (message: string) => void;
  onError?: (message: string) => void;
}

export function CreatorSupportActions({
  creatorHandle,
  creatorName,
  targetKind,
  targetId,
  isOwner,
  signedIn,
  support,
  onUpdated,
  onNotice,
  onError,
}: CreatorSupportActionsProps) {
  const [openPanel, setOpenPanel] = useState<"tip" | "membership" | null>(null);
  const [selectedCents, setSelectedCents] = useState<number>(500);
  const [customDollars, setCustomDollars] = useState<string>("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  if (!support || isOwner) return null;
  const canTip = support.tippingEnabled;
  const plan = support.membershipPlan;
  const viewerMem = support.viewerMembership;
  if (!canTip && !plan && !viewerMem) return null;

  const effectiveCents = customDollars.trim()
    ? Math.round(Number(customDollars) * 100)
    : selectedCents;

  async function handleSendTip(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    if (!Number.isFinite(effectiveCents) || effectiveCents < 200 || effectiveCents > 50_000) {
      setLocalError("Enter a tip between $2 and $500.");
      return;
    }
    setBusy(true);
    try {
      const res = await createTipCheckout({
        targetKind,
        targetId,
        amountCents: effectiveCents,
        message: message.trim(),
      });
      window.location.assign(res.checkoutUrl);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not start tip checkout.";
      setLocalError(msg);
      onError?.(msg);
      setBusy(false);
    }
  }

  async function handleJoinMembership() {
    setLocalError(null);
    setBusy(true);
    try {
      const res = await createChannelMembershipCheckout(creatorHandle);
      window.location.assign(res.checkoutUrl);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not start membership checkout.";
      setLocalError(msg);
      onError?.(msg);
      setBusy(false);
    }
  }

  async function handleCancelRenewal() {
    if (!viewerMem) return;
    setLocalError(null);
    setBusy(true);
    try {
      await cancelChannelMembership(viewerMem.id);
      setOpenPanel(null);
      onNotice?.("Channel Membership renewal turned off. Your Member badge remains active through the current period.");
      onUpdated();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not cancel renewal.";
      setLocalError(msg);
      onError?.(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fv-support-wrap">
      <div className="fv-row">
        {canTip && (
          <button
            type="button"
            className="fv-btn fv-btn-sm"
            aria-expanded={openPanel === "tip"}
            onClick={() => {
              setLocalError(null);
              setOpenPanel((prev) => (prev === "tip" ? null : "tip"));
            }}
          >
            Tip
          </button>
        )}
        {viewerMem && viewerMem.status === "active" ? (
          <button
            type="button"
            className="fv-btn fv-btn-sm fv-btn-member"
            aria-expanded={openPanel === "membership"}
            onClick={() => {
              setLocalError(null);
              setOpenPanel((prev) => (prev === "membership" ? null : "membership"));
            }}
          >
            Member
          </button>
        ) : plan ? (
          <button
            type="button"
            className="fv-btn fv-btn-primary fv-btn-sm"
            aria-expanded={openPanel === "membership"}
            onClick={() => {
              setLocalError(null);
              setOpenPanel((prev) => (prev === "membership" ? null : "membership"));
            }}
          >
            Join · {formatSupportDollars(plan.priceCents)}/mo
          </button>
        ) : null}
      </div>

      {openPanel === "tip" && (
        <div className="fv-support-panel" role="region" aria-label={`Tip ${creatorName}`}>
          <div className="fv-row-between">
            <strong>Send a direct tip to {creatorName}</strong>
            <button type="button" className="fv-btn fv-btn-sm" onClick={() => setOpenPanel(null)}>
              Close
            </button>
          </div>
          {!signedIn ? (
            <div className="fv-row-between">
              <span className="fv-muted" style={{ fontSize: 13 }}>
                Sign in to tip directly via Stripe Checkout.
              </span>
              <Link to="/sign-in" className="fv-btn fv-btn-primary fv-btn-sm">
                Sign in
              </Link>
            </div>
          ) : (
            <form className="fv-stack-sm" onSubmit={handleSendTip}>
              <div className="fv-row">
                {PRESET_TIP_CENTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    className={`fv-btn fv-btn-sm ${!customDollars.trim() && selectedCents === amt ? "fv-btn-primary" : ""}`}
                    onClick={() => {
                      setCustomDollars("");
                      setSelectedCents(amt);
                    }}
                  >
                    {formatSupportDollars(amt)}
                  </button>
                ))}
                <input
                  type="number"
                  min={2}
                  max={500}
                  step="1"
                  className="fv-input"
                  style={{ width: 110 }}
                  aria-label="Custom tip amount in USD"
                  placeholder="Custom $"
                  value={customDollars}
                  onChange={(e) => setCustomDollars(e.target.value)}
                />
              </div>
              <input
                type="text"
                maxLength={280}
                className="fv-input"
                placeholder="Optional note (shown on stream/channel)"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
              {localError && <div className="fv-error">{localError}</div>}
              <div className="fv-row-between">
                <span className="fv-muted" style={{ fontSize: 12 }}>
                  Paid directly to {creatorName}&apos;s Stripe account.
                </span>
                <button type="submit" className="fv-btn fv-btn-primary fv-btn-sm" disabled={busy}>
                  {busy
                    ? "Opening Stripe..."
                    : `Tip ${Number.isFinite(effectiveCents) && effectiveCents >= 200 ? formatSupportDollars(effectiveCents) : ""}`}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {openPanel === "membership" && (
        <div className="fv-support-panel" role="region" aria-label={`${creatorName} Channel Membership`}>
          {viewerMem && viewerMem.status === "active" ? (
            <div className="fv-stack-sm">
              <div className="fv-row-between">
                <strong>{viewerMem.planTitle}</strong>
                <button type="button" className="fv-btn fv-btn-sm" onClick={() => setOpenPanel(null)}>
                  Close
                </button>
              </div>
              <div className="fv-mono fv-muted" style={{ fontSize: 12.5 }}>
                {formatSupportDollars(viewerMem.priceCents)}/mo ·{" "}
                {viewerMem.cancelAtPeriodEnd ? "Renewal turned off" : "Active monthly membership"}
                {viewerMem.currentPeriodEnd
                  ? ` · Period ends ${new Date(viewerMem.currentPeriodEnd).toLocaleDateString()}`
                  : ""}
              </div>
              {localError && <div className="fv-error">{localError}</div>}
              {!viewerMem.cancelAtPeriodEnd && (
                <div className="fv-row">
                  <button
                    type="button"
                    className="fv-btn fv-btn-sm fv-btn-danger"
                    disabled={busy}
                    onClick={handleCancelRenewal}
                  >
                    {busy ? "Updating..." : "Cancel renewal"}
                  </button>
                </div>
              )}
            </div>
          ) : plan ? (
            <div className="fv-stack-sm">
              <div className="fv-row-between">
                <div>
                  <strong>{plan.title}</strong>
                  <span className="fv-mono fv-muted" style={{ marginLeft: 8, fontSize: 12.5 }}>
                    {formatSupportDollars(plan.priceCents)}/month
                  </span>
                </div>
                <button type="button" className="fv-btn fv-btn-sm" onClick={() => setOpenPanel(null)}>
                  Close
                </button>
              </div>
              {plan.description && (
                <p className="fv-muted" style={{ margin: 0, fontSize: 13 }}>
                  {plan.description}
                </p>
              )}
              {plan.perks.length > 0 && (
                <ul className="fv-perk-list">
                  {plan.perks.map((perk) => (
                    <li key={perk}>{perk}</li>
                  ))}
                </ul>
              )}
              {localError && <div className="fv-error">{localError}</div>}
              <div className="fv-row-between">
                <span className="fv-muted" style={{ fontSize: 12 }}>
                  Cancel anytime. Billed directly by {creatorName} via Stripe.
                </span>
                {signedIn ? (
                  <button
                    type="button"
                    className="fv-btn fv-btn-primary fv-btn-sm"
                    disabled={busy}
                    onClick={handleJoinMembership}
                  >
                    {busy ? "Opening Stripe..." : `Join for ${formatSupportDollars(plan.priceCents)}/mo`}
                  </button>
                ) : (
                  <Link to="/sign-in" className="fv-btn fv-btn-primary fv-btn-sm">
                    Sign in to Join
                  </Link>
                )}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

export function RecentTipsStrip({ support }: { support: PublicSupportSummary | null | undefined }) {
  if (!support || support.recentTips.length === 0) return null;
  return (
    <section className="fv-tips-strip" aria-label="Recent creator tips">
      <div className="fv-row-between">
        <strong style={{ fontSize: 13 }}>
          Recent Tips ({support.tipCount})
        </strong>
        <span className="fv-mono fv-muted" style={{ fontSize: 12 }}>
          {formatSupportDollars(support.tipTotalCents)} total
        </span>
      </div>
      <div className="fv-tips-list">
        {support.recentTips.map((tip) => (
          <div key={tip.id} className="fv-tip-row">
            <div className="fv-row">
              <strong style={{ fontSize: 12.5 }}>{tip.tipperName}</strong>
              <span className="fv-mono fv-muted" style={{ fontSize: 11.5 }}>@{tip.tipperHandle}</span>
              {tip.isMember && <span className="fv-pill fv-pill-accent">Member</span>}
              <span className="fv-pill fv-pill-tip">{formatSupportDollars(tip.amountCents)}</span>
            </div>
            {tip.message && <p className="fv-tip-msg">{tip.message}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
