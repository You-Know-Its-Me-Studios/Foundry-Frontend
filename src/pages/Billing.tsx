import { PricingCard } from "@/components/ui/bento-pricing";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarBlank,
  FileText,
  GameController,
  GraduationCap,
  ShoppingBag
} from "@/components/icons";
import { glintUrl } from "../domain/origins";
import { glintApi, priceLabel } from "../glint/api";
import { useEffectEvent, useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { AccountPage } from "../app/AccountLayout";
import { expansionServices, useExpansion } from "../app/expansion";
import { useApp, usePerson, useTask } from "../app/state";
import { request } from "../services/api";
import { Link } from "../components/ApplicationNavigation";
import { DataState, dollars, label, recordPath } from "../components/ExpansionUI";
import { AnnualUpgradeButton, UsageWarnings, safeTaskReturn } from "../components/MembershipTools";
import { PageNavigation } from "../components/PageNavigation";
import { DIRECT_PAYMENTS_NOTE } from "../content/seller-payments";
import { TabPanel, Tabs } from "../components/Tabs";
import {
  Badge,
  Confirm,
  DateLabel,
  Empty,
  ErrorBox,
  Field,
  Modal
} from "../components/ui";
import { CourseRefund } from "../courses/CourseRefund";
import { BillingAddonsPanel } from "./BillingAddonsPanel";
import type { Order } from "../domain/expansion";
import "../foundry-commerce.css";
import "./foundry-settings.css";

import {
  clearRefundIntent,
  definitiveRefundFailure,
  readRefundIntent,
  saveRefundIntent,
  type RefundIntent
} from "../services/refundIntent";
import { openStripeWindow } from "../services/stripe-window";
import { supportContactEmail } from "../content/legal-contact";
import "../courses/courseLearner.css";
const isPack = (order: Order) => order.kind.startsWith("amity-pack-");

function GlintActionLink({
  path,
  className,
  children
}: {
  path: string;
  className: string;
  children: ReactNode;
}) {
  const href = glintUrl(path);
  if (href.startsWith("/")) {
    return (
      <Link className={className} to={href}>
        {children}
      </Link>
    );
  }
  return (
    <a className={className} href={href}>
      {children}
    </a>
  );
}

export function Billing({ embedded = false }: { embedded?: boolean }) {
  const { application, toast } = useApp();
  const [params, setParams] = useSearchParams();
  const tabs = [
    { value: "plan", label: "Your Plan" },
    { value: "orders", label: "Purchase History" },
    { value: "refunds", label: "Refund Requests" },
    { value: "credits", label: "Application History" },
    { value: "creator", label: "Creator Payouts" }
  ] as const;
  type BillingTab = (typeof tabs)[number]["value"];
  const paramTab: BillingTab | undefined =
    tabs.find(item => item.value === params.get("tab"))?.value ||
    (params.has("checkout") || params.has("cancelled") ? "orders" : undefined);
  const [embeddedTab, setEmbeddedTab] = useState<BillingTab>(paramTab || "plan");
  const [embeddedPage, setEmbeddedPage] = useState(Math.max(1, Number(params.get("page")) || 1));
  useEffect(() => {
    if (embedded && paramTab) setEmbeddedTab(paramTab);
  }, [embedded, paramTab]);
  // A checkout return shows the order it concerns; every other visit opens Your Plan.
  const tab: BillingTab = embedded ? embeddedTab : paramTab || "plan";
  const selectTab = (value: BillingTab) => {
    if (embedded) {
      setEmbeddedTab(value);
      setEmbeddedPage(1);
      return;
    }
    const next = new URLSearchParams(params);
    next.set("tab", value);
    next.delete("page");
    setParams(next, { preventScrollReset: true });
  };
  const page = embedded ? embeddedPage : Math.max(1, Number(params.get("page")) || 1);
  const selectPage = (value: number) => {
    if (embedded) {
      setEmbeddedPage(value);
      return;
    }
    const next = new URLSearchParams(params);
    value > 1 ? next.set("page", String(value)) : next.delete("page");
    setParams(next, { preventScrollReset: true });
  };
  const state = useExpansion(`billing:${page}`, () =>
      expansionServices.commerce.account(page, true)
    ),
    // The credit pack refund rule, shown with a pack's refund request.
    pricing = useExpansion("pricing", () => expansionServices.commerce.pricing()),
    task = useTask(),
    person = usePerson(),
    [cancel, setCancel] = useState(false),
    [refund, setRefund] = useState<Order>(),
    [refundRequestId, setRefundRequestId] = useState(""),
    [decline, setDecline] = useState(false),
    [reason, setReason] = useState("");
  const [refundIntent, setRefundIntent] = useState<RefundIntent>(),
    [intentDurable, setIntentDurable] = useState(true);
  const refundScope = (orderId: string) => ({
    application,
    profileId: person!.id,
    system: "core" as const,
    orderId
  });
  const openRefund = (order: Order, accepted?: { requestId: string; reason: string }) => {
    const existing = readRefundIntent(refundScope(order.id));
    setRefund(order);
    setRefundIntent(existing || accepted);
    setIntentDurable(true);
    setDecline(false);
    setRefundRequestId(existing?.requestId || accepted?.requestId || crypto.randomUUID());
    setReason(existing?.reason || accepted?.reason || "");
  };
  useEffect(() => {
    setRefund(undefined);
    setRefundIntent(undefined);
    setReason("");
  }, [application, person?.id]);
  const a = state.data,
    sub = a?.subscription;
  const fundedThrough = sub?.status === "active" ? sub.paidThrough : sub?.fundedTerms?.through;
  const fundedPeriodCurrent = !!fundedThrough && Date.parse(fundedThrough) > Date.now();
  const anotherFundedAllowance =
    !!fundedThrough &&
    !!a?.entitlements.plus &&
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
  const body = (
    <>
      <MembershipReturn
        funded={fundedPeriodCurrent}
        tier={sub?.fundedTerms?.membership?.benefits.id}
      />
      <UsageWarnings />
      <Tabs
        id="billing"
        label="Billing Sections"
        className="tab-bar commerce-billing-tabs"
        items={tabs}
        value={tab}
        onChange={selectTab}
      />
      {a && (
        <TabPanel id="billing" value="plan" active={tab === "plan"}>
          <div className="settings-stack">
            <section className="settings-band billing-membership-band" aria-labelledby="billing-membership-heading">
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
                          const catalogTier = tierId && a.pricing.memberships ? (a.pricing.memberships as Record<string, { monthly: number; annual: number }>)[tierId] : undefined;
                          const currentCatalogCents = catalogTier ? (sub.plan === "annual" ? catalogTier.annual : catalogTier.monthly) : undefined;
                          const isGrandfatheredLower = currentCatalogCents !== undefined && lockedCents < currentCatalogCents;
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
                            {sub.fundedTerms.introductionsPerMonth} included project applications per subscription
                            month{" "}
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
                        {sub.status === "active" && sub.plan === "monthly" && !a.entitlements.fullAccess && (
                          <p className="small muted">
                            {a.annualIntroOffer?.eligible
                              ? "Take 50% off your first yearly subscription. Unused time from your current month is automatically prorated off today's charge."
                              : "Switch to annual billing anytime and unused time from your current month is automatically prorated off your upgrade."}
                          </p>
                        )}
                        <div className="actions">
                          {sub.status === "active" && sub.plan === "monthly" && !a.entitlements.fullAccess && (
                            <AnnualUpgradeButton
                              tier="complete"
                              currentTier={sub.fundedTerms?.membership?.benefits.id || "complete"}
                              eligibleForIntro={Boolean(a.annualIntroOffer?.eligible)}
                              className="button small"
                              onUpgraded={() => void state.refresh()}
                            />
                          )}
                          <Link className="button subtle small" to="/pricing">
                            Compare Memberships
                          </Link>
                          <button
                            className="text-link small billing-quiet-link"
                            disabled={task.pending}
                            onClick={() =>
                              void task.run(async () => {
                                const r = await expansionServices.commerce.portal();
                                window.location.assign(r.url);
                              })
                            }
                          >
                            Manage Payment Method & Invoices
                            <ArrowUpRight size={16} />
                          </button>
                          {!sub.cancelAtPeriodEnd && (
                            <button className="text-link small" onClick={() => setCancel(true)}>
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
                      <p>Your existing full access includes project applications.</p>
                    )}
                    <dl className="compact-definition">
                      <div>
                        <dt>
                          {a.entitlements.introductionsUnlimited
                            ? "Monthly allowance"
                            : "Included"}
                        </dt>
                        <dd>{a.entitlements.included}</dd>
                      </div>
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
                  </PricingCard>
                  <GlintPassSummary />
                  <AmityCredits />
                </div>
              </div>
            </section>
            <FoundryChargesTable pricing={a.pricing} />
            <BillingAddonsPanel />
            {embedded && <B2BInvoiceSettings />}
          </div>
        </TabPanel>
      )}
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {a && (
          <>
            {params.get("cancelled") && (
              <p className="info-box">
                Checkout was canceled. No access is granted from a return link.
              </p>
            )}
            {tab === "credits" && a.storage && (
              <p className="info-box">
                Stored uploads: {(a.storage.usedBytes / 1e9).toFixed(2)} GB{" "}
                <Link to="/workspace/files">Review files and retention deadlines</Link>
              </p>
            )}

            <ErrorBox error={task.error} />
            <TabPanel
              id="billing"
              value="orders"
              active={tab === "orders"}
              keepMounted
              className="billing-section"
            >
              <h2 className="sr-only">Purchase History</h2>
              {!a.orders.length ? (
                <Empty title="No Purchases" body="Completed and pending orders will appear here." />
              ) : (
                <div className="order-list">
                  <div className="commerce-order-labels" aria-hidden="true">
                    <span>Item</span>
                    <span>Date</span>
                    <span>Amount</span>
                    <span>Status</span>
                    <span>Continue</span>
                  </div>
                  {a.orders.map(o => (
                    <article className="order-row" key={o.id}>
                      <div className="commerce-order-item">
                        <span className="commerce-order-icon" aria-hidden="true">
                          {o.kind === "course" ? (
                            <GraduationCap size={25} />
                          ) : ["resource", "challenge"].includes(o.kind) ? (
                            <FileText size={25} />
                          ) : o.kind === "session" ? (
                            <CalendarBlank size={25} />
                          ) : (
                            <ShoppingBag size={25} />
                          )}
                        </span>
                        <strong>{o.quote.title}</strong>
                        <p className="small muted">
                          {label(o.kind)} · {o.id.slice(-8)}
                        </p>
                      </div>
                      <span className="commerce-order-date">
                        <DateLabel value={o.createdAt} />
                      </span>
                      <Badge
                        tone={
                          ["paid", "partially-refunded"].includes(o.status)
                            ? "commerce-confirmed"
                            : ["refunded", "failed"].includes(o.status)
                              ? "commerce-refunded"
                              : ["refund-pending", "disputed"].includes(o.status)
                                ? "commerce-attention"
                                : "neutral"
                        }
                      >
                        {o.zeroPriceConfirmed ||
                        (o.quote.total === 0 &&
                          ["paid", "partially-refunded", "refunded"].includes(o.status))
                          ? "No Charge"
                          : label(o.status)}
                      </Badge>
                      {o.membershipFulfillmentHeld && (
                        <p className="info-box">
                          We're reviewing your membership update. Your current plan hasn't changed.
                        </p>
                      )}
                      <strong>{dollars(o.totalPaid || o.quote.total)}</strong>
                      <div className="actions">
                        {o.kind === "course" && o.targetId && (
                          <Link
                            className="text-link"
                            to={`/learning/courses/${encodeURIComponent(o.targetId)}`}
                          >
                            View Course
                          </Link>
                        )}
                        {o.buyerId === person?.id &&
                          o.targetId &&
                          ["resource", "session", "challenge"].includes(o.kind) && (
                            <Link
                              className="text-link"
                              to={
                                o.kind === "resource"
                                  ? recordPath("resources", encodeURIComponent(o.targetId))
                                  : recordPath("sessions", encodeURIComponent(o.targetId), o.kind)
                              }
                            >
                              {o.kind === "resource"
                                ? "View Resource"
                                : o.kind === "challenge"
                                  ? "View Challenge"
                                  : "View Session"}
                            </Link>
                          )}
                        {["pending", "refund-pending", "disputed"].includes(o.status) && (
                          <button
                            className="button subtle small"
                            disabled={task.pending}
                            onClick={() =>
                              void task.run(async () => {
                                await expansionServices.orders.reconcile(o.id);
                                await state.refresh();
                              })
                            }
                          >
                            Check Status
                          </button>
                        )}
                        {o.buyerId === person?.id && o.status === "pending" && (
                          <button
                            className="text-link"
                            disabled={task.pending}
                            onClick={() =>
                              void task.run(async () => {
                                const result = await expansionServices.orders.resume(o.id);
                                window.location.assign(result.url);
                              })
                            }
                          >
                            {"Resume Checkout"}
                          </button>
                        )}
                        {o.buyerId === person?.id &&
                          ["paid", "partially-refunded"].includes(o.status) &&
                          (o.totalPaid || o.quote.total) > 0 && (
                            <a
                              className="text-link"
                              href={`/api/member-tools/invoices/${encodeURIComponent(o.id)}`}
                            >
                              Tax Invoice
                            </a>
                          )}
                        {o.kind !== "course" &&
                          ["paid", "partially-refunded"].includes(o.status) && (
                            <button
                              className="text-link"
                              onClick={() => {
                                openRefund(o);
                              }}
                            >
                              {isPack(o) ? "Request Refund" : "Request or Approve Refund"}
                            </button>
                          )}
                      </div>
                      {o.kind === "course" && (
                        <details className="course-order-details">
                          <summary>Purchase & Refund Details</summary>
                          {o.courseFulfillmentHeld && (
                            <p>Payment confirmed. Course access is awaiting review.</p>
                          )}
                          <CourseRefund orderId={o.id} />
                        </details>
                      )}
                    </article>
                  ))}
                </div>
              )}
              <GlintOrdersSection />
              {!embedded && <B2BInvoiceSettings />}
            </TabPanel>
            <TabPanel
              id="billing"
              value="refunds"
              active={tab === "refunds"}
              keepMounted
              className="billing-section"
            >
              <h2 className="sr-only">Refund Requests</h2>
              {!a.refunds.length ? (
                <Empty
                  icon="products"
                  title="No Refund Requests"
                  body="Your refund requests and their status appear here."
                />
              ) : (
                a.refunds.map(r => {
                  const order = r.order || a.orders.find(o => o.id === r.orderId);
                  return (
                    <article className="panel" key={r.key}>
                      <strong>
                        {order?.quote.title || "Order"} · {dollars(r.amount)}
                      </strong>
                      <Badge>{label(r.status)}</Badge>
                      <p>{r.reason}</p>
                      {r.decision && <p>{r.decision}</p>}
                      {r.status === "needs-review" &&
                        order &&
                        order.kind !== "course" &&
                        order.sellerId === person?.id && (
                          <div className="actions">
                            <button
                              className="button subtle"
                              onClick={() => {
                                openRefund(order, {
                                  requestId: r.requestId || r.key,
                                  reason: r.reason
                                });
                              }}
                            >
                              Approve Refund
                            </button>
                            <button
                              className="text-link"
                              onClick={() => {
                                setRefund(order);
                                setRefundIntent(undefined);
                                setReason("");
                                setDecline(true);
                              }}
                            >
                              Decline with a Reason
                            </button>
                          </div>
                        )}
                    </article>
                  );
                })
              )}
            </TabPanel>
            <TabPanel
              id="billing"
              value="credits"
              active={tab === "credits"}
              keepMounted
              className="billing-section"
            >
              <h2>Application History</h2>
              {!a.credits.length ? (
                <p>No project application activity yet.</p>
              ) : (
                <div className="ledger-list">
                  {a.credits.map(c => (
                    <article className="ledger-row" key={c.id}>
                      <div>
                        <strong>{label(c.kind)}</strong>
                        <p className="small muted">{c.reason}</p>
                      </div>
                      <span>
                        {c.amount > 0 ? "+" : ""}
                        {c.amount}
                      </span>
                      <span className="small muted">
                        {c.expiresAt ? (
                          <>
                            Expires <DateLabel value={c.expiresAt} />
                          </>
                        ) : (
                          <DateLabel value={c.createdAt} />
                        )}
                      </span>
                    </article>
                  ))}
                </div>
              )}
            </TabPanel>
          </>
        )}
      </DataState>
      {a?.pagination && tab !== "plan" && tab !== "creator" && (
        <PageNavigation
          page={a.pagination.page}
          pageSize={a.pagination.pageSize}
          total={
            tab === "orders"
              ? a.pagination.ordersTotal
              : tab === "refunds"
                ? a.pagination.refundsTotal
                : tab === "credits"
                  ? a.pagination.creditsTotal
                  : 0
          }
          pending={state.loading}
          onPage={selectPage}
          label="Billing History Pages"
        />
      )}
      {a && (
        <TabPanel id="billing" value="creator" active={tab === "creator"} keepMounted>
          <CreatorPayments seller={a.seller} refresh={state.refresh} />
        </TabPanel>
      )}
      <footer className="commerce-billing-help">
        <p>Check an order's status above for current access and refund eligibility.</p>
        <Link className="text-link small" to="/help">
          Help & Billing Questions <ArrowUpRight size={16} />
        </Link>
        <a
          className="text-link small billing-quiet-link"
          href={`mailto:${supportContactEmail}?subject=Billing%20Support`}
        >
          Contact Billing Support
        </a>
      </footer>
      {cancel && (
        <Confirm
          title="Cancel Membership Renewal?"
          body={
            a?.entitlements.fullAccess
              ? "This cancels your existing paid membership renewal. Your complimentary access and purchases are preserved."
              : "Your membership continues through the paid period. Your profile, projects, messages and purchases are preserved."
          }
          confirmLabel="Cancel Renewal"
          onClose={() => setCancel(false)}
          onConfirm={async () => {
            await expansionServices.commerce.cancel();
            await state.refresh();
          }}
        />
      )}
      {refund && (
        <Modal title={"Refund Request"} onClose={() => setRefund(undefined)}>
          <form
            className="form-stack"
            onSubmit={e => {
              e.preventDefault();
              void task.run(async () => {
                if (decline) await expansionServices.orders.declineRefund(refund.id, reason);
                else {
                  const input = refundIntent || {
                    requestId: refundRequestId,
                    reason
                  };
                  if (!saveRefundIntent(refundScope(refund.id), input)) {
                    setIntentDurable(false);
                    throw new Error(
                      "Couldn't save a temporary session key in your browser, so no refund request was sent. Enable session storage and try again."
                    );
                  }
                  setRefundIntent(input);
                  setIntentDurable(true);
                  try {
                    await expansionServices.commerce.refund(
                      refund.id,
                      input.requestId,
                      input.reason,
                      input.amount
                    );
                  } catch (error) {
                    if (definitiveRefundFailure(error)) {
                      clearRefundIntent(refundScope(refund.id));
                      setRefundIntent(undefined);
                    }
                    throw error;
                  }
                  clearRefundIntent(refundScope(refund.id));
                  setRefundIntent(undefined);
                  toast("Refund request sent. Check its status in Refund Requests.");
                }
                setRefund(undefined);
                await state.refresh();
              });
            }}
          >
            <p>
              {refund.quote.title} · {dollars(refund.totalPaid - refund.refunded)} Remaining
            </p>
            <Field label="Reason" required>
              <textarea
                required
                minLength={15}
                value={reason}
                readOnly={!decline && !!refundIntent}
                onChange={e => setReason(e.target.value)}
                rows={5}
              />
            </Field>
            {isPack(refund) ? (
              pricing.data?.amityPackRefunds ? (
                <p className="small muted">{pricing.data.amityPackRefunds}</p>
              ) : (
                <ErrorBox error={pricing.error} retry={() => void pricing.refresh()} />
              )
            ) : (
              <p className="small muted">
                Buyers submit a request. Sellers can approve eligible refunds.
              </p>
            )}
            {!decline && refundIntent && (
              <p role="status">
                Your previous refund request is still saved. Submitting again will continue that
                request instead of creating a duplicate.
              </p>
            )}
            {!intentDurable && (
              <p role="alert">
                Browser session storage is unavailable, so your refund request wasn't sent. Your
                notes are still here. Enable session storage to try again.
              </p>
            )}
            <ErrorBox error={task.error} />
            <button className="button" disabled={task.pending}>
              {decline ? (
                "Decline Refund Request"
              ) : refundIntent ? (
                "Continue This Refund Request"
              ) : isPack(refund) ? (
                "Request Refund"
              ) : (
                "Submit Refund Review"
              )}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
  if (embedded) {
    return <div className="unified-settings-subpage commerce-billing-page">{body}</div>;
  }
  return (
    <AccountPage
      className="commerce-billing-page"
      title="Billing & Usage"
      body="Your access, project applications, Amity AI credits and purchase history."
      actions={
        <Link className="text-link small" to="/pricing">
          Plans & Pricing
          <ArrowRight size={16} />
        </Link>
      }
    >
      {body}
    </AccountPage>
  );
}

function CreatorPayments({
  seller,
  refresh
}: {
  seller: {
    status: string;
    chargesEnabled: boolean;
    payoutsEnabled: boolean;
    setupState?: string;
  };
  refresh: () => Promise<unknown>;
}) {
  const { application } = useApp(),
    person = usePerson(),
    task = useTask();
  const scope = `${application}:${person?.id}`,
    currentScope = useRef(scope);
  currentScope.current = scope;
  const opening = useTask();
  const onReturn = useEffectEvent(() => {
    if (document.visibilityState !== "hidden" && seller.status !== "not-started")
      void task.run(async () => {
        await expansionServices.commerce.seller("refresh");
        await refresh();
      });
  });
  useEffect(() => {
    window.addEventListener("focus", onReturn);
    return () => window.removeEventListener("focus", onReturn);
  }, [scope, seller.status]);
  const ready = seller.status === "ready" && seller.chargesEnabled && seller.payoutsEnabled;
  return (
    <section id="creator-payments" className="billing-section settings-band" aria-labelledby="creator-payouts-heading">
      <div className="settings-band-meta">
        <div className="settings-band-head">
          <h2 id="creator-payouts-heading">Unified Creator Payouts</h2>
          <Badge tone={ready ? "active" : undefined}>
            {ready
              ? "Ready"
              : seller.status === "not-started"
                ? "Not Set Up"
                : seller.setupState === "pending-verification"
                  ? "Pending Verification"
                  : seller.setupState === "information-required"
                    ? "Information Required"
                    : "Setup Incomplete"}
          </Badge>
        </div>
        <p className="settings-band-desc">
          Payouts for Marketplace, Courses, Glint, and UX Testing run through Stripe Connect.
        </p>
      </div>
      <div className="settings-band-body settings-card form-stack">
        <p>
          One Stripe Connect account and one Creator Payout Agreement cover paid listings across
          Marketplace, Courses, Glint games, and UX Testing. Free listings need no payout setup.
        </p>
        <p className="muted small">{DIRECT_PAYMENTS_NOTE}</p>
        {!ready && (
          <p className="small muted">
            Stripe must enable charges and payouts on your account before you can accept payments. You
            can still publish free items in the meantime.
          </p>
        )}
        <div className="actions">
          <button
            className="button"
            disabled={task.pending || opening.pending}
            onClick={() =>
              void opening.run(async () => {
                const requestedScope = currentScope.current;
                await openStripeWindow(
                  () => expansionServices.commerce.seller(ready ? "dashboard" : "onboard"),
                  () => requestedScope === currentScope.current
                );
                void refresh();
              })
            }
          >
            {ready ? (
              "Manage Creator Payouts"
            ) : seller.status === "not-started" ? (
              "Connect Stripe Payouts"
            ) : (
              "Continue Setup"
            )}
          </button>
          <button
            className="button subtle"
            disabled={task.pending || opening.pending}
            onClick={() =>
              void task.run(async () => {
                await expansionServices.commerce.seller("refresh");
                await refresh();
              })
            }
          >
            Refresh Payment Status
          </button>
        </div>
        <ErrorBox error={task.error || opening.error} />
      </div>
    </section>
  );
}

function MembershipReturn({ funded, tier }: { funded: boolean; tier?: string }) {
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

type AmityUsageView = {
  eligible: boolean;
  enabled: boolean;
  fullAccess: boolean;
  balanceCredits: number;
  includedCredits: number;
  packCredits?: number;
  reservedCredits: number;
  monthlyCapCredits?: number | null;
  monthSpentCredits?: number;
  capWarning80?: boolean;
  membership?: { tier: string; monthlyCredits: number; resetAt: string };
  ledger?: {
    id: string;
    operationId?: string;
    requestId?: string;
    kind: string;
    amountMicroUsd: number;
    balanceAfterMicroUsd?: number;
    model?: string;
    rateCardVersion?: string;
    inputTokens?: number;
    outputTokens?: number;
    createdAt: string;
  }[];
};
const credits = (value: number) => value.toLocaleString(undefined, { maximumFractionDigits: 2 });
const creditsUsd = (value: number) => {
  const usd = Math.abs(value) * 0.01;
  return usd > 0 && usd < 0.01 ? "<$0.01" : `$${usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
/** The member's Amity AI credits, read from the same usage view Alloy shows. */
function AmityCredits() {
  const person = usePerson();
  const usage = useExpansion(
    `billing-amity-usage:${person?.id || ""}`,
    () => request<AmityUsageView>("/alloy/amity/usage"),
    { enabled: !!person }
  );
  const u = usage.data;
  const [capInput, setCapInput] = useState("");
  const [capBusy, setCapBusy] = useState(false);
  const [capNotice, setCapNotice] = useState("");
  useEffect(() => {
    if (u?.monthlyCapCredits !== undefined) {
      setCapInput(u.monthlyCapCredits === null ? "" : String(u.monthlyCapCredits));
    }
  }, [u?.monthlyCapCredits]);
  const saveCap = async (clear = false) => {
    setCapBusy(true);
    setCapNotice("");
    try {
      const value = clear || !capInput.trim() ? null : Number(capInput.trim());
      if (value !== null && (!Number.isFinite(value) || value < 1 || value > 100_000)) {
        setCapNotice("Enter a cap between 1 and 100,000 credits, or leave blank for no cap.");
        return;
      }
      await request<AmityUsageView>("/amity/spending-cap", "PUT", { monthlyCapCredits: value });
      await usage.refresh();
      setCapNotice(value === null ? "Monthly spending cap removed." : `Monthly cap set to ${credits(value)} credits (${creditsUsd(value)}).`);
    } catch (error) {
      setCapNotice(error instanceof Error ? error.message : "Could not save spending cap.");
    } finally {
      setCapBusy(false);
    }
  };
  return (
    <PricingCard
      titleBadge="Amity AI Credits"
      valueKind={u && u.eligible && !u.fullAccess ? "amount" : "text"}
      priceLabel={
        !u ? (usage.error ? "Unavailable" : "…") : u.fullAccess ? "Included" : u.eligible ? credits(u.balanceCredits) : "0"
      }
      priceSuffix={u && !u.fullAccess && u.eligible ? `credits (${creditsUsd(u.balanceCredits)}) available` : undefined}
    >
      <ErrorBox error={usage.error} retry={() => void usage.refresh()} />
      {u && !u.enabled && <p className="small muted">Amity AI is not available right now.</p>}
      {u?.capWarning80 && u.monthlyCapCredits && (
        <p className="info-box" role="status">
          Monthly spending cap notice: {credits(u.monthSpentCredits || 0)} of {credits(u.monthlyCapCredits)} credits (
          {creditsUsd(u.monthSpentCredits || 0)} / {creditsUsd(u.monthlyCapCredits)}) used this month.
        </p>
      )}
      {u?.enabled && !u.fullAccess && u.eligible && (
        <p className="small muted">
          Each Amity AI reply is charged for the tokens it uses, at Anthropic’s per-token prices.
          One credit covers $0.01 of processing. Credits set aside while a reply is written come back
          if it doesn’t use them, and replies that fail cost nothing.
        </p>
      )}
      {u?.fullAccess ? (
        <p>Your existing full access includes Amity AI without a monthly credit limit.</p>
      ) : u && !u.eligible ? (
        <p>Verify your email to get 25 free monthly Amity AI credits on Fast mode.</p>
      ) : u?.membership ? (
        <dl className="compact-definition">
          <div>
            <dt>Included Monthly Credits</dt>
            <dd>{credits(u.membership.monthlyCredits)} ({creditsUsd(u.membership.monthlyCredits)})</dd>
          </div>
          <div>
            <dt>Included Remaining</dt>
            <dd>{credits(u.includedCredits)} ({creditsUsd(u.includedCredits)})</dd>
          </div>
          {!!u.packCredits && (
            <div>
              <dt>Purchased Pack Credits</dt>
              <dd>{credits(u.packCredits)} ({creditsUsd(u.packCredits)})</dd>
            </div>
          )}
          {u.reservedCredits > 0 && (
            <div>
              <dt>Reserved for Requests</dt>
              <dd>{credits(u.reservedCredits)} ({creditsUsd(u.reservedCredits)})</dd>
            </div>
          )}
          <div>
            <dt>Spent This Month</dt>
            <dd>{credits(u.monthSpentCredits || 0)} ({creditsUsd(u.monthSpentCredits || 0)})</dd>
          </div>
          <div>
            <dt>Resets</dt>
            <dd>
              <DateLabel value={u.membership.resetAt} />
            </dd>
          </div>
        </dl>
      ) : null}
      {u && !u.fullAccess && u.eligible && (
        <div className="billing-amity-packs">
          <h3>Monthly Spending Cap</h3>
          <p className="small muted">
            Hard monthly ceiling in credits (1 credit = $0.01 processing). Alerts at 80% and pauses at 100%.
          </p>
          <div className="actions">
            <input
              type="number"
              min={1}
              max={100000}
              step={1}
              value={capInput}
              placeholder="No monthly cap"
              aria-label="Monthly Amity AI spending cap in credits"
              onChange={e => setCapInput(e.target.value)}
            />
            <button type="button" className="button subtle small" disabled={capBusy} onClick={() => void saveCap(false)}>
              Save Cap
            </button>
            {u.monthlyCapCredits !== null && u.monthlyCapCredits !== undefined && (
              <button type="button" className="button subtle small" disabled={capBusy} onClick={() => void saveCap(true)}>
                Remove Cap
              </button>
            )}
          </div>
          {capNotice && <p className="small" role="status">{capNotice}</p>}
        </div>
      )}
      {u?.ledger && u.ledger.filter(row => row.kind === "spend").length > 0 && (
        <details className="billing-amity-receipts">
          <summary>Recent Amity AI Run Receipts ({u.ledger.filter(row => row.kind === "spend").length})</summary>
          <ul className="small">
            {u.ledger.filter(row => row.kind === "spend").slice(0, 10).map(row => (
              <li key={row.id}>
                <strong>{credits(Math.abs(row.amountMicroUsd) / 10_000)} cr ({creditsUsd(Math.abs(row.amountMicroUsd) / 10_000)})</strong>
                {" · "}
                {[
                  row.operationId || row.requestId ? `Op ${row.operationId || row.requestId}` : null,
                  row.model || null,
                  typeof row.inputTokens === "number" || typeof row.outputTokens === "number"
                    ? `${row.inputTokens ?? 0} in / ${row.outputTokens ?? 0} out`
                    : null,
                  row.rateCardVersion || null,
                  typeof row.balanceAfterMicroUsd === "number"
                    ? `Bal ${credits(row.balanceAfterMicroUsd / 10_000)} cr`
                    : null
                ].filter(Boolean).join(" · ")}
              </li>
            ))}
          </ul>
        </details>
      )}
      {u && (u.fullAccess || u.eligible) && (
        <div className="actions">
          <Link className="text-link" to="/alloy/amity/usage">
            Open Amity AI Usage in Alloy
          </Link>
          {!u.fullAccess && (
            <Link className="button subtle small" to="/pricing#amity-packs">
              Buy Credit Pack
            </Link>
          )}
        </div>
      )}
    </PricingCard>
  );
}

function GlintPassSummary() {
  const person = usePerson();
  const state = useExpansion(`billing-glint-pass:${person?.id || "guest"}`, () => glintApi.pass(), {
    enabled: !!person
  });
  const status = state.data?.status;
  const includedVia = status?.active ? status.includedVia : undefined;
  const activeAmount = status?.active && !includedVia ? status.amount : undefined;
  const offerMonthly = !status?.active ? state.data?.offer?.monthly : undefined;
  const offerMonthlyLabel = offerMonthly ? `$${(offerMonthly / 100).toFixed(2)}/mo` : "$3.99/mo";
  const hasPrice = Boolean(activeAmount);
  return (
    <PricingCard
      titleBadge={status?.active ? "Player Pass" : "Glint Games"}
      priceLabel={
        includedVia
          ? "Included"
          : activeAmount
            ? `$${(activeAmount / 100).toFixed(2)}`
            : status?.active
              ? "Active"
              : "Free"
      }
      valueKind={hasPrice ? "amount" : "text"}
      priceSuffix={
        !hasPrice || !status?.active
          ? undefined
          : status.plan === "annual"
            ? "/ year"
            : "/ month"
      }
      status={
        status?.active ? (
          <Badge tone="active">
            {status.includedVia
              ? `Included (${status.includedVia})`
              : status.plan === "annual"
                ? "Annual"
                : "Monthly"}
          </Badge>
        ) : (
          <Badge>Free Tier</Badge>
        )
      }
      description={
        status?.active
          ? status.includedVia
            ? `Included with your ${status.includedVia} membership. Unlimited play on free Glint games, ad-free viewing, and live chat perks.`
            : status.cancelAtPeriodEnd
              ? "Auto-renewal is off. Unlimited free-game time stays active until your period ends."
              : "Unlimited free-game play time on Glint, ad-free viewing, and live PASS chat perks."
          : `Includes monthly free-game time on Glint. Add Player Pass (${offerMonthlyLabel}) or Foundry Complete for unlimited play.`
      }
      action={
        <GlintActionLink
          className="button subtle small"
          path={status?.active ? "/account" : "/glint-pass"}
        >
          {status?.active ? "Manage Player Pass" : "View Player Pass"}{" "}
          <ArrowUpRight size={15} aria-hidden="true" />
        </GlintActionLink>
      }
    >
      {status?.active && status.periodEnd && (
        <dl className="billing-meta">
          <div>
            <dt>{status.cancelAtPeriodEnd ? "Access through" : "Renews"}</dt>
            <dd>
              <DateLabel value={status.periodEnd} />
            </dd>
          </div>
        </dl>
      )}
    </PricingCard>
  );
}

function GlintOrdersSection() {
  const person = usePerson();
  const state = useExpansion(
    `billing-glint-orders:${person?.id || "guest"}`,
    () => glintApi.purchases(),
    { enabled: !!person }
  );
  const items = state.data?.items || [];
  if (!items.length) return null;
  return (
    <section className="panel form-stack" aria-labelledby="glint-orders-heading">
      <div className="section-heading">
        <h3 id="glint-orders-heading">Glint Game Orders</h3>
        <GlintActionLink className="text-link" path="/account">
          View in Glint <ArrowUpRight size={15} aria-hidden="true" />
        </GlintActionLink>
      </div>
      <div className="order-list">
        {items.map(order => (
          <article className="order-row" key={order.id}>
            <div className="commerce-order-item">
              <span className="commerce-order-icon" aria-hidden="true">
                <GameController size={24} />
              </span>
              <strong>{order.title}</strong>
              <p className="small muted">Glint Game · {order.id.slice(-8)}</p>
            </div>
            <span className="commerce-order-date">
              <DateLabel value={order.paidAt || order.createdAt} />
            </span>
            <Badge>{label(order.state)}</Badge>
            <strong>{priceLabel(order.total)}</strong>
            <div className="actions">
              {order.path && (
                <GlintActionLink className="text-link" path={order.path}>
                  Open Game <ArrowUpRight size={14} aria-hidden="true" />
                </GlintActionLink>
              )}
              {order.receiptUrl && (
                <a
                  className="text-link"
                  href={order.receiptUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Receipt
                </a>
              )}
              {order.total > 0 && (
                <a
                  className="text-link"
                  href={`/api/member-tools/invoices/${encodeURIComponent(order.id)}`}
                >
                  Tax Invoice
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function B2BInvoiceSettings() {
  const { toast } = useApp();
  const task = useTask();
  const [companyName, setCompanyName] = useState("");
  const [taxId, setTaxId] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [billingCountry, setBillingCountry] = useState("");
  const [defaultPoNumber, setDefaultPoNumber] = useState("");
  const [billingEmail, setBillingEmail] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    request<{
      profile?: {
        companyName?: string;
        taxId?: string;
        billingAddress?: string;
        billingCountry?: string;
        defaultPoNumber?: string;
        billingEmail?: string;
      };
    }>("/member-tools/billing-profile")
      .then(res => {
        if (res.profile) {
          setCompanyName(res.profile.companyName || "");
          setTaxId(res.profile.taxId || "");
          setBillingAddress(res.profile.billingAddress || "");
          setBillingCountry(res.profile.billingCountry || "");
          setDefaultPoNumber(res.profile.defaultPoNumber || "");
          setBillingEmail(res.profile.billingEmail || "");
        }
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  if (!loaded) return null;

  return (
    <section className="settings-band billing-b2b-band" aria-labelledby="b2b-invoice-heading">
      <div className="settings-band-meta">
        <h3 id="b2b-invoice-heading">Business &amp; Tax Invoice Details</h3>
        <p className="settings-band-desc">
          Free for all accounts. Included on Foundry, Marketplace, Course, and Glint tax invoices.
        </p>
      </div>
      <div className="settings-band-body settings-card form-stack">
        <div className="form-grid">
          <Field label="Company / Legal Studio Name">
            <input
              value={companyName}
              maxLength={160}
              placeholder="Your Studio LLC"
              onChange={e => setCompanyName(e.target.value)}
            />
          </Field>
          <Field label="VAT / GST / Tax ID">
            <input
              value={taxId}
              maxLength={80}
              placeholder="EU123456789 / EIN"
              onChange={e => setTaxId(e.target.value)}
            />
          </Field>
          <Field label="Default Purchase Order (PO #)">
            <input
              value={defaultPoNumber}
              maxLength={80}
              placeholder="PO-2026-041"
              onChange={e => setDefaultPoNumber(e.target.value)}
            />
          </Field>
          <Field label="Accounting Email (optional)">
            <input
              type="email"
              value={billingEmail}
              maxLength={160}
              placeholder="ap@yourstudio.com"
              onChange={e => setBillingEmail(e.target.value)}
            />
          </Field>
        </div>
        <div className="form-grid">
          <Field label="Billing Street Address">
            <textarea
              rows={2}
              value={billingAddress}
              maxLength={500}
              placeholder="100 Indie Way, Suite 200, Austin, TX 78701"
              onChange={e => setBillingAddress(e.target.value)}
            />
          </Field>
          <Field label="Country / Region">
            <input
              value={billingCountry}
              maxLength={80}
              placeholder="United States"
              onChange={e => setBillingCountry(e.target.value)}
            />
          </Field>
        </div>
        <div className="actions">
          <button
            type="button"
            className="button subtle small"
            disabled={task.pending}
            onClick={() =>
              void task.run(async () => {
                await request("/member-tools/billing-profile", "PUT", {
                  companyName,
                  taxId,
                  billingAddress,
                  billingCountry,
                  defaultPoNumber,
                  billingEmail
                });
                toast?.("Business tax invoice details saved.");
              })
            }
          >
            Save Invoice Details
          </button>
        </div>
      </div>
    </section>
  );
}

function FoundryChargesTable({
  pricing
}: {
  pricing?: {
    memberships?: Partial<
      Record<
        "free" | "complete",
        { productCommissionBps?: number; storageBytes?: number }
      >
    >;
  };
}) {
  const freeTier = pricing?.memberships?.free;
  const completeTier = pricing?.memberships?.complete;
  const formatPct = (bps: number | undefined, fallback: string) =>
    typeof bps === "number" ? `${bps / 100}%` : fallback;
  const formatStorage = (bytes: number | undefined, fallback: string) => {
    if (typeof bytes !== "number" || bytes <= 0) return fallback;
    const gb = Math.round(bytes / 1e9);
    return gb >= 1000 ? `${(gb / 1000).toFixed(gb % 1000 === 0 ? 0 : 1)} TB` : `${gb} GB`;
  };
  return (
    <section className="settings-band billing-charges-band" aria-labelledby="billing-charges-heading">
      <div className="settings-band-meta">
        <h2 id="billing-charges-heading">What Foundry charges</h2>
        <p className="settings-band-desc">
          Transparent platform fees across every room with zero per-sale surcharges.
        </p>
      </div>
      <div className="settings-band-body settings-card">
        <div className="settings-table-wrap">
          <table className="settings-table billing-fee-table" aria-label="Foundry platform fee schedule">
            <thead>
              <tr>
                <th scope="col">Surface</th>
                <th scope="col" className="is-num">Free</th>
                <th scope="col" className="is-num">Suite ($15/mo)</th>
                <th scope="col" className="is-num">Complete ($39/mo)</th>
                <th scope="col">Terms</th>
              </tr>
            </thead>
            <tbody>
              <tr className="billing-fee-highlight">
                <td data-label="Surface">
                  <div className="billing-fee-surface">
                    <strong>UX Testing</strong>
                    <Badge tone="active">No Foundry cut</Badge>
                  </div>
                </td>
                <td data-label="Free" className="is-num settings-tabular"><strong>0%</strong></td>
                <td data-label="Suite ($15/mo)" className="is-num settings-tabular"><strong>0%</strong></td>
                <td data-label="Complete ($39/mo)" className="is-num settings-tabular"><strong>0%</strong></td>
                <td data-label="Terms" className="muted">
                  Direct Stripe payouts to human playtesters; no Foundry cut
                </td>
              </tr>
              <tr>
                <td data-label="Surface">
                  <strong>Marketplace, Courses &amp; Glint Sales</strong>
                </td>
                <td data-label="Free" className="is-num settings-tabular">
                  {formatPct(freeTier?.productCommissionBps, "10%")}
                </td>
                <td data-label="Suite ($15/mo)" className="is-num settings-tabular">
                  5% (Creator Suite)
                </td>
                <td data-label="Complete ($39/mo)" className="is-num settings-tabular">
                  {formatPct(completeTier?.productCommissionBps, "3%")}
                </td>
                <td data-label="Terms" className="muted">
                  No per-sale surcharge; Stripe card processing is separate
                </td>
              </tr>
              <tr>
                <td data-label="Surface">
                  <strong>Live Monetization</strong>
                </td>
                <td data-label="Free" className="is-num settings-tabular">10%</td>
                <td data-label="Suite ($15/mo)" className="is-num settings-tabular">5% (Live Suite)</td>
                <td data-label="Complete ($39/mo)" className="is-num settings-tabular">3%</td>
                <td data-label="Terms" className="muted">
                  Tips, memberships, gifted subs, pitch boosts, Showdowns, tickets, and Micro-Sprints
                </td>
              </tr>
              <tr>
                <td data-label="Surface">
                  <strong>Collaborator Seats</strong>
                </td>
                <td data-label="Free" className="is-num settings-tabular">$0</td>
                <td data-label="Suite ($15/mo)" className="is-num settings-tabular">$0</td>
                <td data-label="Complete ($39/mo)" className="is-num settings-tabular">$0</td>
                <td data-label="Terms" className="muted">
                  Unlimited collaborators in Projects and Alloy Hubs
                </td>
              </tr>
              <tr>
                <td data-label="Surface">
                  <strong>Shared Cloud Storage</strong>
                </td>
                <td data-label="Free" className="is-num settings-tabular">
                  {formatStorage(freeTier?.storageBytes, "5 GB")}
                </td>
                <td data-label="Suite ($15/mo)" className="is-num settings-tabular">
                  +100 GB (Creator / Alloy)
                </td>
                <td data-label="Complete ($39/mo)" className="is-num settings-tabular">
                  {formatStorage(completeTier?.storageBytes, "250 GB")}
                </td>
                <td data-label="Terms" className="muted">
                  Stackable +250 GB R2 packs available anytime
                </td>
              </tr>
              <tr>
                <td data-label="Surface">
                  <strong>Stored Video &amp; Replays</strong>
                </td>
                <td data-label="Free" className="is-num settings-tabular">120 min (14d)</td>
                <td data-label="Suite ($15/mo)" className="is-num settings-tabular">1,200 min (90d, Live)</td>
                <td data-label="Complete ($39/mo)" className="is-num settings-tabular">3,600 min (permanent)</td>
                <td data-label="Terms" className="muted">
                  Max upload 20m / 120m / 240m; live session cap 3h / 8h / 12h
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
