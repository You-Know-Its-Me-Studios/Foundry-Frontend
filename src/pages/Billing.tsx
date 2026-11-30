import { PricingCard } from "@/components/ui/bento-pricing";
import {
  ArrowUpRight,
  CalendarBlank,
  FileText,
  GraduationCap,
  ShoppingBag
} from "@/components/icons";
import { useEffectEvent, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AccountPage } from "../app/AccountLayout";
import { expansionServices, useExpansion } from "../app/expansion";
import { useApp, usePerson, useTask } from "../app/state";
import { request } from "../services/api";
import { Link } from "../components/ApplicationNavigation";
import { DataState, PurchaseButton, dollars, label, recordPath } from "../components/ExpansionUI";
import { UsageWarnings, safeTaskReturn } from "../components/MembershipTools";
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
import type { Order } from "../domain/expansion";
import "../foundry-commerce.css";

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

export function Billing() {
  const { application, toast } = useApp();
  const [params, setParams] = useSearchParams();
  const tabs = [
    { value: "plan", label: "Your Plan" },
    { value: "orders", label: "Purchase History" },
    { value: "refunds", label: "Refund Requests" },
    { value: "credits", label: "Application Allowance Ledger" },
    { value: "creator", label: "Creator Payments" }
  ] as const;
  type BillingTab = (typeof tabs)[number]["value"];
  // A checkout return shows the order it concerns; every other visit opens Your Plan.
  const tab: BillingTab =
    tabs.find(item => item.value === params.get("tab"))?.value ||
    (params.has("checkout") || params.has("cancelled") ? "orders" : "plan");
  const selectTab = (value: BillingTab) => {
    const next = new URLSearchParams(params);
    next.set("tab", value);
    next.delete("page");
    setParams(next);
  };
  const page = Math.max(1, Number(params.get("page")) || 1);
  const selectPage = (value: number) => {
    const next = new URLSearchParams(params);
    value > 1 ? next.set("page", String(value)) : next.delete("page");
    setParams(next);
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
      ? "Renewal is canceled. Your current funded benefits continue until the recorded period ends."
      : "Renewal is canceled. No current funded period is established by this record."
    : sub?.status === "past_due" || sub?.status === "unpaid" || sub?.status === "incomplete"
      ? `Payment or setup needs attention. Another paid period has not been confirmed.${fundedPeriodCurrent ? " Your current funded period is preserved." : ""}`
      : sub?.status === "cancelled"
        ? fundedPeriodCurrent
          ? "This subscription is canceled. Funded benefits continue until the recorded funded period ends."
          : "This subscription has ended. Recorded purchases and historical funded periods are preserved."
        : sub?.status === "active"
          ? fundedPeriodCurrent
            ? "Renewal is scheduled. The next paid period depends on successful renewal."
            : "This subscription is recorded as active, but another funded period has not been confirmed."
          : "Subscription payment or setup is pending. Future renewal and benefit grants have not been confirmed.";
  const periodLabel = fundedThrough
    ? fundedPeriodCurrent
      ? sub?.cancelAtPeriodEnd || sub?.status === "cancelled"
        ? "Funded Access Ends"
        : "Current Funded Period Ends"
      : "Last Funded Period Ended"
    : "Recorded Subscription Period Ends";
  return (
    <AccountPage
      className="commerce-billing-page"
      title="Billing & Usage"
      body="Your access, project applications, Amity AI credits and purchase history."
      actions={
        <Link className="button subtle" to="/pricing">
          Plans & Pricing
        </Link>
      }
    >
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
          <div className="billing-summary">
            <PricingCard
              titleBadge={
                a.entitlements.fullAccess
                  ? "Full Access"
                  : a.entitlements.plus
                    ? sub?.fundedTerms?.membership?.benefits.name || "Legacy Foundry Plus"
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
                      {sub.fundedTerms.membership.benefits.storageBytes / 1e9} GB storage. Monthly
                      allowances do not roll over.
                    </p>
                  )}
                  {sub.pendingTerms && (
                    <div className="info-box">
                      <p>
                        <strong>
                          {sub.pendingTerms.transitionState === "prepared"
                            ? "Next-Renewal Settings Prepared"
                            : "Upcoming Renewal Proposal"}
                        </strong>
                        : {sub.pendingTerms.introductionsPerMonth} included project applications per
                        subscription month
                        {sub.pendingTerms.renewalPrice !== undefined && (
                          <>, {dollars(sub.pendingTerms.renewalPrice)} before tax</>
                        )}
                        , for the applicable renewal after{" "}
                        <DateLabel value={sub.pendingTerms.effectiveAfter} />. Your current funded
                        period is preserved.
                      </p>
                      <p>
                        {sub.pendingTerms.transitionState === "prepared"
                          ? "The provider has accepted the renewal settings. Future payment, renewal and benefit grants still require confirmation."
                          : sub.pendingTerms.transitionState === "awaiting-acceptance"
                            ? "The new terms still require your acceptance before they can apply."
                            : sub.pendingTerms.transitionState === "needs-review"
                              ? "These proposed terms need review before they can apply."
                              : "These terms are proposed for a later renewal; another paid period has not been confirmed."}
                        {sub.cancelAtPeriodEnd || sub.status === "cancelled"
                          ? " Your current cancellation remains in effect."
                          : ""}
                      </p>
                    </div>
                  )}
                  <div className="actions">
                    <button
                      className="button subtle"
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
                      <button className="text-link" onClick={() => setCancel(true)}>
                        Cancel Membership
                      </button>
                    )}
                    <Link className="text-link" to="/pricing">
                      Compare Memberships
                    </Link>
                  </div>
                </>
              ) : !a.entitlements.fullAccess ? (
                <Link className="text-link" to="/pricing">
                  Compare Memberships
                </Link>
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
                      ? "Stored Application Allowance"
                      : "Included"}
                  </dt>
                  <dd>{a.entitlements.included}</dd>
                </div>
                {!a.entitlements.introductionsUnlimited && (
                  <div>
                    <dt>
                      {a.entitlements.plus
                        ? anotherFundedAllowance
                          ? "Next Allowance Within This Paid Period"
                          : fundedThrough
                            ? "Funded Period Ends"
                            : "Next Paid Allowance"
                        : "Next Free Allowance"}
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
            <AmityCredits />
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
                          Membership fulfillment needs review. Your current membership remains
                          unchanged.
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
                  body="Your refund requests and their current outcomes appear here."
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
              <h2>Application Allowance Ledger</h2>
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
        <p>Access and refunds follow each order's current status.</p>
        <Link className="text-link" to="/help">
          Help & Billing Questions <ArrowUpRight size={17} />
        </Link>
        <a className="text-link" href={`mailto:${supportContactEmail}?subject=Billing%20Support`}>Contact Billing Support</a>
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
                      "The retry identity could not be stored in this browser session. No refund request was sent. Allow session storage and retry."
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
                  toast("Refund request recorded. Check its current status in Refund Requests.");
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
                This request's identity and reason are preserved. Continuing resumes the same
                request rather than creating another refund.
              </p>
            )}
            {!intentDurable && (
              <p role="alert">
                Browser session storage is unavailable. The refund has not been submitted because
                its retry identity could not be preserved. Your edits are still here.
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
    <section id="creator-payments" className="billing-section panel form-stack">
      <div className="section-heading">
        <h2>Creator Payments</h2>
        <Badge>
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
      <p>
        Set up payments before publishing a seller-backed paid Resource or Session, or agreeing to
        paid work through Foundry. Marketplace store payments are managed separately.
      </p>
      <p>{DIRECT_PAYMENTS_NOTE}</p>
      {!ready && (
        <p className="small muted">
          The current provider status must permit charges and payouts before paid offers can
          proceed. Free and valid no-charge access remain available under their normal requirements.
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
            "Manage Creator Payments"
          ) : seller.status === "not-started" ? (
            "Set Up Creator Payments"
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
      await request<AmityUsageView>("/alloy/amity/spending-cap", "PUT", { monthlyCapCredits: value });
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
          Each Amity AI reply is charged for what it actually uses, at Anthropic’s per-token prices:
          one credit covers $0.01 of processing. Credits set aside while a reply is written come back
          if it doesn’t use them, and replies that fail cost nothing.
        </p>
      )}
      {u?.fullAccess ? (
        <p>Your existing full access includes Amity AI without a monthly credit limit.</p>
      ) : u && !u.eligible ? (
        <p>Verify your account email to unlock 25 free monthly Amity AI credits on Fast mode.</p>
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
          <h3>Buy Credit Pack</h3>
          <p className="small muted">
            One-time purchase (250 credits for $5 = $0.02/credit; 600 credits for $10 = $0.0167/credit,
            covering $0.01/credit provider processing plus platform overhead). Credits never expire while
            operating; unused paid pack credits are refundable if Amity AI winds down.
          </p>
          <div className="actions">
            <PurchaseButton
              kind="amity-pack-5"
              title="Buy 250 Credits · $5"
              className="button subtle small"
              onComplete={() => void usage.refresh()}
            />
            <PurchaseButton
              kind="amity-pack-10"
              title="Buy 600 Credits · $10"
              className="button subtle small"
              onComplete={() => void usage.refresh()}
            />
          </div>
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
        <Link className="text-link" to="/alloy/amity/usage">
          Open Amity AI Usage in Alloy
        </Link>
      )}
    </PricingCard>
  );
}
