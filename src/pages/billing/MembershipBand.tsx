import { PricingCard } from "@/components/ui/bento-pricing";
import { ArrowUpRight } from "@/components/icons";
import { usePerson } from "../../app/state";
import { Link } from "../../components/ApplicationNavigation";
import { dollars, label } from "../../components/ExpansionUI";
import { AnnualUpgradeButton, safeTaskReturn } from "../../components/MembershipTools";
import { Badge, DateLabel } from "../../components/ui";
import type { CommerceAccount } from "../../domain/expansion";
import { AmityCredits } from "./AmityCredits";
import { GlintPassSummary } from "./GlintBillingSections";

export function MembershipReturn({ funded, tier }: { funded: boolean; tier?: string }) {
  const person = usePerson();
  if (!funded || !person) return null;
  let saved: { path: string; tier: string } | undefined;
  try {
    saved = JSON.parse(sessionStorage.getItem(`membership-return:${person.id}`) || "null");
  } catch {
    return null;
  }
  if (!saved || saved.tier !== tier) return null;
  return (
    <p className="info-box">
      Your {tier?.toUpperCase()} membership payment is confirmed.{" "}
      <Link
        to={safeTaskReturn(saved.path)}
        onClick={() => sessionStorage.removeItem(`membership-return:${person.id}`)}
      >
        Continue your original task
      </Link>
    </p>
  );
}

export interface MembershipBandProps {
  account: CommerceAccount;
  fundedThrough?: string;
  fundedPeriodCurrent: boolean;
  taskPending: boolean;
  onRefresh: () => Promise<unknown>;
  onOpenPortal: () => void;
  onRequestCancel: () => void;
}

export function MembershipBand({
  account: a,
  fundedThrough,
  fundedPeriodCurrent,
  taskPending,
  onRefresh,
  onOpenPortal,
  onRequestCancel
}: MembershipBandProps) {
  const sub = a.subscription;
  const anotherFundedAllowance =
    !!fundedThrough &&
    !!a.entitlements.plus &&
    Date.parse(a.entitlements.resetAt) < Date.parse(fundedThrough) &&
    Date.parse(a.entitlements.resetAt) > Date.now();
  const renewalExplanation = sub?.cancelAtPeriodEnd
    ? fundedPeriodCurrent
      ? "Auto-renewal is off. Your plan benefits continue until your current billing period ends."
      : "Auto-renewal is off. You don't have an active paid period right now."
    : sub?.status === "past_due" || sub?.status === "unpaid" || sub?.status === "incomplete"
      ? `Payment or setup needs attention before your next billing period can start.${fundedPeriodCurrent ? " Your current billing period is unaffected." : ""}`
      : sub?.status === "cancelled"
        ? fundedPeriodCurrent
          ? "This subscription is canceled. Your benefits continue until your current billing period ends."
          : "This subscription has ended. Your past purchases and billing history are still available."
        : sub?.status === "active"
          ? fundedPeriodCurrent
            ? "Your subscription is set to renew automatically."
            : "Your subscription is active, but payment for the next billing period hasn't been confirmed yet."
          : "Subscription payment or setup is pending. Your benefits will activate once payment goes through.";
  const periodLabel = fundedThrough
    ? fundedPeriodCurrent
      ? sub?.cancelAtPeriodEnd || sub?.status === "cancelled"
        ? "Access ends"
        : "Current billing period ends"
      : "Last billing period ended"
    : "Billing period ends";

  return (
    <section
      className="settings-band billing-membership-band"
      aria-labelledby="billing-membership-heading"
    >
      <div className="settings-band-meta">
        <h2 id="billing-membership-heading">Membership &amp; Usage</h2>
        <p className="settings-band-desc">
          Your active Foundry plan, suites, project applications, Player Pass, and Amity AI credits.
        </p>
      </div>
      <div className="settings-band-body">
        <div className="billing-summary">
          <PricingCard
            className={
              a.entitlements.fullAccess || !sub || sub.status === "active"
                ? "billing-plan-card billing-plan-good"
                : "billing-plan-card"
            }
            titleBadge={
              a.entitlements.fullAccess
                ? "Full Access"
                : a.entitlements.plus
                  ? sub?.fundedTerms?.membership?.benefits.name || "Foundry Complete"
                  : "Free"
            }
            status={
              a.entitlements.fullAccess ? "Complimentary" : sub ? label(sub.status) : "Active"
            }
          >
            {a.entitlements.fullAccess && (
              <p>Your Foundry features are included. No membership purchase is needed.</p>
            )}
            {sub ? (
              <>
                <p>
                  {a.entitlements.fullAccess && (
                    <>Existing Foundry membership · {label(sub.status)} · </>
                  )}
                  {label(sub.plan)}
                  {sub.fundedTerms?.renewalPrice !== undefined &&
                    ` · ${dollars(sub.fundedTerms.renewalPrice)} / ${sub.plan === "annual" ? "year" : "month"} before tax`}
                  {" · "}
                  {periodLabel} <DateLabel value={fundedThrough || sub.paidThrough} />
                </p>
                {(() => {
                  const lockedCents = sub.unitAmount ?? sub.fundedTerms?.renewalPrice;
                  if (lockedCents === undefined || sub.status === "cancelled") return null;
                  const tierId = sub.fundedTerms?.membership?.benefits.id;
                  const catalogTier =
                    tierId && a.pricing.memberships
                      ? (a.pricing.memberships as Record<string, { monthly: number; annual: number }>)[
                          tierId
                        ]
                      : undefined;
                  const currentCatalogCents = catalogTier
                    ? sub.plan === "annual"
                      ? catalogTier.annual
                      : catalogTier.monthly
                    : undefined;
                  const isGrandfatheredLower =
                    currentCatalogCents !== undefined && lockedCents < currentCatalogCents;
                  return (
                    <p>
                      <Badge tone="active">
                        {isGrandfatheredLower
                          ? `Grandfathered Locked Rate · ${dollars(lockedCents)}/${sub.plan === "annual" ? "yr" : "mo"}`
                          : `Locked Rate · ${dollars(lockedCents)}/${sub.plan === "annual" ? "yr" : "mo"}`}
                      </Badge>{" "}
                      <span className="small muted">
                        {isGrandfatheredLower
                          ? `Protected below the current ${dollars(currentCatalogCents!)}/${sub.plan === "annual" ? "yr" : "mo"} catalog rate.`
                          : "Your active subscription rate is locked against unaccepted increases, and we send a friendly check-in if your account goes 60 days without activity."}
                      </span>
                    </p>
                  );
                })()}
                <p>{renewalExplanation}</p>
                {sub.fundedTerms && (
                  <p>
                    {sub.fundedTerms.introductionsPerMonth} included project applications per
                    subscription month{" "}
                    {fundedPeriodCurrent
                      ? "during this funded period"
                      : "in the recorded funded period"}
                    .
                  </p>
                )}
                {sub.fundedTerms?.membership && (
                  <p>
                    {sub.fundedTerms.membership.benefits.amityCredits.toLocaleString()} Amity AI
                    credits per subscription month ·{" "}
                    {sub.fundedTerms.membership.benefits.storageBytes / 1e9} GB storage ·{" "}
                    Unlimited paid &amp; free products within storage. Unused monthly project bids
                    roll over up to 2x your monthly allowance; Amity credits reset monthly.
                  </p>
                )}
                {sub.pendingTerms && (
                  <div className="info-box">
                    <p>
                      <strong>
                        {sub.pendingTerms.transitionState === "prepared"
                          ? "Next renewal scheduled"
                          : "Upcoming plan change"}
                      </strong>
                      : {sub.pendingTerms.introductionsPerMonth} included project applications per
                      subscription month
                      {sub.pendingTerms.renewalPrice !== undefined && (
                        <>, {dollars(sub.pendingTerms.renewalPrice)} before tax</>
                      )}
                      , taking effect on your next renewal after{" "}
                      <DateLabel value={sub.pendingTerms.effectiveAfter} />. Your current billing
                      period won't change.
                    </p>
                    <p>
                      {sub.pendingTerms.transitionState === "prepared"
                        ? "Your updated renewal settings are saved and will apply once your next payment goes through."
                        : sub.pendingTerms.transitionState === "awaiting-acceptance"
                          ? "You need to accept the new terms before they take effect."
                          : sub.pendingTerms.transitionState === "needs-review"
                            ? "These updated terms need review before they take effect."
                            : "These terms apply to a future renewal, which hasn't been confirmed yet."}
                      {sub.cancelAtPeriodEnd || sub.status === "cancelled"
                        ? " Your current cancellation remains in effect."
                        : ""}
                    </p>
                  </div>
                )}
                {sub.status === "active" &&
                  sub.plan === "monthly" &&
                  !a.entitlements.fullAccess && (
                    <p className="small muted">
                      {a.annualIntroOffer?.eligible
                        ? "Take 50% off your first yearly subscription. Unused time from your current month is automatically prorated off today's charge."
                        : "Switch to annual billing anytime and unused time from your current month is automatically prorated off your upgrade."}
                    </p>
                  )}
                <div className="actions">
                  {sub.status === "active" &&
                    sub.plan === "monthly" &&
                    !a.entitlements.fullAccess && (
                      <AnnualUpgradeButton
                        tier="complete"
                        currentTier={sub.fundedTerms?.membership?.benefits.id || "complete"}
                        eligibleForIntro={Boolean(a.annualIntroOffer?.eligible)}
                        className="button small"
                        onUpgraded={() => void onRefresh()}
                      />
                    )}
                  <Link className="button subtle small" to="/pricing">
                    Compare Memberships
                  </Link>
                  <button
                    className="text-link small billing-quiet-link"
                    disabled={taskPending}
                    onClick={onOpenPortal}
                  >
                    Manage Payment Method & Invoices
                    <ArrowUpRight size={16} />
                  </button>
                  {!sub.cancelAtPeriodEnd && (
                    <button className="text-link small" onClick={onRequestCancel}>
                      Cancel Membership
                    </button>
                  )}
                </div>
              </>
            ) : !a.entitlements.fullAccess ? (
              <div className="actions">
                <Link className="button subtle small" to="/pricing">
                  Compare Memberships
                </Link>
              </div>
            ) : null}
          </PricingCard>
          <PricingCard
            titleBadge="Application Allowance"
            valueKind={a.entitlements.introductionsUnlimited ? "text" : "amount"}
            priceLabel={
              a.entitlements.introductionsUnlimited
                ? "Included"
                : a.entitlements.introductions.toLocaleString()
            }
            priceSuffix={a.entitlements.introductionsUnlimited ? undefined : "available"}
          >
            {a.entitlements.introductionsUnlimited && (
              <p>Your existing full access includes project applications with no monthly limit.</p>
            )}
            {(!a.entitlements.introductionsUnlimited ||
              Boolean((a.entitlements as { packBids?: number }).packBids)) && (
              <dl className="compact-definition">
                {!a.entitlements.introductionsUnlimited && (
                  <div>
                    <dt>Included</dt>
                    <dd>{a.entitlements.included}</dd>
                  </div>
                )}
                {Boolean((a.entitlements as { packBids?: number }).packBids) && (
                  <div>
                    <dt>Purchased Bid Packs</dt>
                    <dd>{(a.entitlements as { packBids?: number }).packBids} (never expire)</dd>
                  </div>
                )}
                {!a.entitlements.introductionsUnlimited && (
                  <div>
                    <dt>
                      {a.entitlements.plus
                        ? anotherFundedAllowance
                          ? "Next monthly refresh"
                          : fundedThrough
                            ? "Billing period ends"
                            : "Next paid refresh"
                        : "Next free refresh"}
                    </dt>
                    <dd>
                      {a.entitlements.plus && !anotherFundedAllowance && !fundedThrough ? (
                        "Not Established"
                      ) : (
                        <DateLabel
                          value={
                            a.entitlements.plus && !anotherFundedAllowance && fundedThrough
                              ? fundedThrough
                              : a.entitlements.resetAt
                          }
                        />
                      )}
                    </dd>
                  </div>
                )}
              </dl>
            )}
          </PricingCard>
          <GlintPassSummary />
          <AmityCredits />
        </div>
      </div>
    </section>
  );
}
