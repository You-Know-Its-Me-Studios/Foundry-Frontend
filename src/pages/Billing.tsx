import { openStripeWindow } from "../services/stripe-window";
import { UsageWarnings, safeTaskReturn } from "../components/MembershipTools";
import { AccountPage } from "../app/AccountLayout";
import {
  GraduationCap,
  FileText,
  CalendarBlank,
  ShoppingBag,
} from "@phosphor-icons/react";
import "../foundry-commerce.css";
import { PageNavigation } from "../components/PageNavigation";
import { PricingCard } from "@/components/ui/bento-pricing";
import { buttonVariants } from "@/components/ui/button";
import { StorePayouts } from "../components/StorePayouts";
import { CourseRefund } from "../courses/CourseRefund";
import { isDemoMode } from "../services/api";
import {
  readRefundIntent,
  saveRefundIntent,
  clearRefundIntent,
  definitiveRefundFailure,
  type RefundIntent,
} from "../services/refundIntent";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { ArrowUpRight } from "@phosphor-icons/react";
import { useTask, usePerson, useApp } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import type { Order } from "../domain/expansion";
import {
  PageHead,
  Badge,
  DateLabel,
  Empty,
  Confirm,
  Modal,
  Field,
  Pending,
  ErrorBox,
} from "../components/ui";
import { DataState, dollars, label } from "../components/ExpansionUI";
export function Billing() {
  const { application, toast } = useApp();
  const [params, setParams] = useSearchParams();
  const tabs = [
    ["orders", "Purchase History"],
    ["refunds", "Refund Requests"],
    ["credits", "Project Bid Ledger"],
    ["creator", "Creator Payments"],
  ] as const;
  const tab = tabs.some(([key]) => key === params.get("tab"))
    ? params.get("tab")!
    : "orders";
  const selectTab = (value: string) => {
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
      expansionServices.commerce.account(page, true),
    ),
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
    orderId,
    showcase: isDemoMode,
  });
  const openRefund = (
    order: Order,
    accepted?: { requestId: string; reason: string },
  ) => {
    const existing = readRefundIntent(refundScope(order.id));
    setRefund(order);
    setRefundIntent(existing || accepted);
    setIntentDurable(true);
    setDecline(false);
    setRefundRequestId(
      existing?.requestId || accepted?.requestId || crypto.randomUUID(),
    );
    setReason(existing?.reason || accepted?.reason || "");
  };
  useEffect(() => {
    setRefund(undefined);
    setRefundIntent(undefined);
    setReason("");
  }, [application, person?.id]);
  const a = state.data,
    sub = a?.subscription;
  const fundedThrough =
    sub?.status === "active" ? sub.paidThrough : sub?.fundedTerms?.through;
  const fundedPeriodCurrent =
    !!fundedThrough && Date.parse(fundedThrough) > Date.now();
  const anotherFundedAllowance =
    !!fundedThrough &&
    !!a?.entitlements.plus &&
    Date.parse(a.entitlements.resetAt) < Date.parse(fundedThrough) &&
    Date.parse(a.entitlements.resetAt) > Date.now();
  const renewalExplanation = sub?.cancelAtPeriodEnd
    ? fundedPeriodCurrent
      ? "Renewal is canceled. Your current funded benefits continue until the recorded period ends."
      : "Renewal is canceled. No current funded period is established by this record."
    : sub?.status === "past_due" ||
        sub?.status === "unpaid" ||
        sub?.status === "incomplete"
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
  const planDetails = useRef<HTMLDetailsElement>(null);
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
      title="Billing & Project Bids"
      body="Your access, project bids and purchase history."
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
      {a && (
        <section
          className="billing-account-summary"
          aria-label="Current Account Summary"
        >
          <div>
            <h2>
              {a.entitlements.fullAccess
                ? "Full Access"
                : a.entitlements.plus
                  ? sub?.fundedTerms?.membership?.benefits.name ||
                    "Legacy Foundry Plus"
                  : "Free"}
            </h2>
            <p>
              {a.entitlements.fullAccess
                ? "Complimentary"
                : sub
                  ? label(sub.status)
                  : "Active"}
              {sub?.cancelAtPeriodEnd && " · Renewal Canceled"}
              {sub?.fundedTerms?.renewalPrice !== undefined &&
                ` · ${dollars(sub.fundedTerms.renewalPrice)} / ${sub.plan === "annual" ? "year" : "month"} before tax`}
            </p>
            {sub && (
              <p>
                {periodLabel}:{" "}
                <DateLabel value={fundedThrough || sub.paidThrough} />
              </p>
            )}
          </div>
          <div>
            <span className="small muted">Project Bids</span>
            <strong>
              {a.entitlements.introductionsUnlimited
                ? "Included"
                : a.entitlements.introductions.toLocaleString()}
            </strong>
          </div>
          <button
            className="button subtle"
            type="button"
            aria-controls="billing-plan-details"
            onClick={() => {
              if (!planDetails.current) return;
              planDetails.current.open = true;
              planDetails.current.querySelector("summary")?.focus();
            }}
          >
            Manage Membership
          </button>
        </section>
      )}
      <nav
        className="tab-bar commerce-billing-tabs"
        aria-label="Billing Sections"
      >
        {tabs.map(([key, title]) => (
          <button
            key={key}
            className={tab === key ? "active" : ""}
            aria-pressed={tab === key}
            onClick={() => selectTab(key)}
          >
            {title}
          </button>
        ))}
      </nav>
      {a && (
        <details
          ref={planDetails}
          className="billing-plan-details"
          id="billing-plan-details"
        >
          <summary>Plan, Allowances & Management</summary>
          <div className="billing-summary">
            <PricingCard
              titleBadge={
                a.entitlements.fullAccess
                  ? "Full Access"
                  : a.entitlements.plus
                    ? sub?.fundedTerms?.membership?.benefits.name ||
                      "Legacy Foundry Plus"
                    : "Free"
              }
              status={
                a.entitlements.fullAccess
                  ? "Complimentary"
                  : sub
                    ? label(sub.status)
                    : "Active"
              }
            >
              {a.entitlements.fullAccess && (
                <p>
                  Your Foundry features are included. No membership purchase is
                  needed.
                </p>
              )}
              {sub ? (
                <>
                  <p>
                    {a.entitlements.fullAccess && (
                      <>Existing Foundry membership · {label(sub.status)} · </>
                    )}
                    {label(sub.plan)} ·{" "}
                    {fundedThrough
                      ? fundedPeriodCurrent
                        ? "Current Funded Period Ends"
                        : "Last Funded Period Ended"
                      : "Recorded Subscription Period Ends"}{" "}
                    <DateLabel value={fundedThrough || sub.paidThrough} />
                  </p>
                  <p>{renewalExplanation}</p>
                  {sub.fundedTerms && (
                    <p>
                      {sub.fundedTerms.introductionsPerMonth} included project
                      bids per subscription month{" "}
                      {fundedPeriodCurrent
                        ? "during this funded period"
                        : "in the recorded funded period"}
                      .
                    </p>
                  )}
                  {sub.fundedTerms?.membership && (
                    <p>
                      {sub.fundedTerms.membership.benefits.fluxCredits.toLocaleString()}{" "}
                      Flux credits per subscription month ·{" "}
                      {sub.fundedTerms.membership.benefits.storageBytes / 1e9}{" "}
                      GB storage. Monthly allowances do not roll over.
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
                        : {sub.pendingTerms.introductionsPerMonth} included
                        project bids per subscription month
                        {sub.pendingTerms.renewalPrice !== undefined && (
                          <>
                            , {dollars(sub.pendingTerms.renewalPrice)} before
                            tax
                          </>
                        )}
                        , for the applicable renewal after{" "}
                        <DateLabel value={sub.pendingTerms.effectiveAfter} />.
                        Your current funded period is preserved.
                      </p>
                      <p>
                        {sub.pendingTerms.transitionState === "prepared"
                          ? "The provider has accepted the renewal settings. Future payment, renewal and benefit grants still require confirmation."
                          : sub.pendingTerms.transitionState ===
                              "awaiting-acceptance"
                            ? "The new terms still require your acceptance before they can apply."
                            : sub.pendingTerms.transitionState ===
                                "needs-review"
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
                      className={buttonVariants({ variant: "outline" })}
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
                      <button
                        className="text-link"
                        onClick={() => setCancel(true)}
                      >
                        Cancel Membership
                      </button>
                    )}
                  </div>
                </>
              ) : !a.entitlements.fullAccess ? (
                <>
                  <p>
                    Your profile, projects, applications and existing
                    conversations remain available on Free.
                  </p>
                  <Link className="text-link" to="/pricing">
                    Compare memberships
                  </Link>
                </>
              ) : null}
            </PricingCard>
            <PricingCard
              titleBadge="Project Bids"
              valueKind={
                a.entitlements.introductionsUnlimited ? "text" : "amount"
              }
              priceLabel={
                a.entitlements.introductionsUnlimited
                  ? "Included"
                  : a.entitlements.introductions.toLocaleString()
              }
              priceSuffix={
                a.entitlements.introductionsUnlimited ? undefined : "available"
              }
            >
              {a.entitlements.introductionsUnlimited && (
                <p>
                  Your existing full access includes project bids. Your
                  purchased project bid balances are preserved.
                </p>
              )}
              <dl className="compact-definition">
                <div>
                  <dt>
                    {a.entitlements.introductionsUnlimited
                      ? "Stored Included Project Bids"
                      : "Included"}
                  </dt>
                  <dd>{a.entitlements.included}</dd>
                </div>
                <div>
                  <dt>Purchased / Adjusted</dt>
                  <dd>{a.entitlements.purchased}</dd>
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
                      {a.entitlements.plus &&
                      !anotherFundedAllowance &&
                      !fundedThrough ? (
                        "Not Established"
                      ) : (
                        <DateLabel
                          value={
                            a.entitlements.plus &&
                            !anotherFundedAllowance &&
                            fundedThrough
                              ? fundedThrough
                              : a.entitlements.resetAt
                          }
                        />
                      )}
                    </dd>
                  </div>
                )}
              </dl>
              <p className="small muted">
                Purchased project bids do not expire.
              </p>
            </PricingCard>
          </div>
        </details>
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
                {a.storage.limitBytes === null
                  ? "· Legacy or complimentary storage access"
                  : `of ${a.storage.limitBytes / 1e9} GB shared across Foundry, Alloy, courses and marketplace`}
                .{" "}
                <Link to="/workspace/files">
                  Review files and retention deadlines
                </Link>
              </p>
            )}

            <ErrorBox error={task.error} />
            <section className="billing-section" hidden={tab !== "orders"}>
              <h2 className="sr-only">Purchase History</h2>
              {!a.orders.length ? (
                <Empty
                  title="No Purchases"
                  body="Completed and pending orders will appear here."
                />
              ) : (
                <div className="order-list">
                  <div className="commerce-order-labels" aria-hidden="true">
                    <span>Item</span>
                    <span>Date</span>
                    <span>Amount</span>
                    <span>Status</span>
                    <span>Continue</span>
                  </div>
                  {a.orders.map((o) => (
                    <article className="order-row" key={o.id}>
                      <div className="commerce-order-item">
                        <span
                          className="commerce-order-icon"
                          aria-hidden="true"
                        >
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
                              : ["refund-pending", "disputed"].includes(
                                    o.status,
                                  )
                                ? "commerce-attention"
                                : "neutral"
                        }
                      >
                        {o.zeroPriceConfirmed ||
                        (o.quote.total === 0 &&
                          ["paid", "partially-refunded", "refunded"].includes(
                            o.status,
                          ))
                          ? "No Charge"
                          : label(o.status)}
                      </Badge>
                      {o.membershipFulfillmentHeld && (
                        <p className="info-box">
                          Membership fulfillment needs review. Your current
                          membership remains unchanged.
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
                          ["resource", "session", "challenge"].includes(
                            o.kind,
                          ) && (
                            <Link
                              className="text-link"
                              to={
                                o.kind === "resource"
                                  ? `/learning/${encodeURIComponent(o.targetId)}`
                                  : `/learning/sessions/${encodeURIComponent(o.targetId)}`
                              }
                            >
                              {o.kind === "resource"
                                ? "View Resource"
                                : o.kind === "challenge"
                                  ? "View Challenge"
                                  : "View Session"}
                            </Link>
                          )}
                        {["pending", "refund-pending", "disputed"].includes(
                          o.status,
                        ) && (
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
                                const result =
                                  await expansionServices.orders.resume(o.id);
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
                              Request or Approve Refund
                            </button>
                          )}
                      </div>
                      {o.kind === "course" && (
                        <details className="course-order-details">
                          <summary>Purchase & Refund Details</summary>
                          {o.courseFulfillmentHeld && (
                            <p>
                              Payment confirmed. Course access is awaiting
                              review.
                            </p>
                          )}
                          <CourseRefund orderId={o.id} />
                        </details>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
            {!a.refunds.length && tab === "refunds" && (
              <Empty
                icon="products"
                title="No Refund Requests"
                body="Your refund requests and their current outcomes appear here."
              />
            )}
            {a.refunds.length > 0 && (
              <section className="billing-section" hidden={tab !== "refunds"}>
                <h2 className="sr-only">Refund Requests</h2>
                {a.refunds.map((r) => {
                  const order =
                    r.order || a.orders.find((o) => o.id === r.orderId);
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
                        ((order.kind !== "course" &&
                          order.sellerId === person?.id) ||
                          (a as any).administrator) && (
                          <div className="actions">
                            <button
                              className="button subtle"
                              onClick={() => {
                                openRefund(order, {
                                  requestId: r.requestId || r.key,
                                  reason: r.reason,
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
                })}
              </section>
            )}
            <section className="billing-section" hidden={tab !== "credits"}>
              <h2>Project Bid Ledger</h2>
              {!a.credits.length ? (
                <p>No project bid activity yet.</p>
              ) : (
                <div className="ledger-list">
                  {a.credits.map((c) => (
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
                        ) : c.kind === "purchase" ? (
                          "No Expiry"
                        ) : (
                          <DateLabel value={c.createdAt} />
                        )}
                      </span>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </DataState>
      {a?.pagination && (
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
        <div hidden={tab !== "creator"}>
          <CreatorPayments seller={a.seller} refresh={state.refresh} />
          {(a.seller.status === "ready" ||
            a.seller.hasHistory ||
            a.orders.some((order) => order.sellerId === person?.id)) && (
            <StorePayouts />
          )}
        </div>
      )}
      <footer className="commerce-billing-help">
        <p>Access and refunds follow each order's current status.</p>
        <Link className="text-link" to="/help">
          Help & Billing Questions <ArrowUpRight size={17} />
        </Link>
      </footer>
      {cancel && (
        <Confirm
          title="Cancel Membership Renewal?"
          body={
            a?.entitlements.fullAccess
              ? "This cancels your existing paid membership renewal. Your complimentary access, purchases and unused purchased project bids are preserved."
              : "Your membership continues through the paid period. Your profile, projects, messages, purchases and unused purchased project bids are preserved."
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
            onSubmit={(e) => {
              e.preventDefault();
              void task.run(async () => {
                if (decline)
                  await expansionServices.orders.declineRefund(
                    refund.id,
                    reason,
                  );
                else {
                  const input = refundIntent || {
                    requestId: refundRequestId,
                    reason,
                  };
                  if (!saveRefundIntent(refundScope(refund.id), input)) {
                    setIntentDurable(false);
                    throw new Error(
                      "The retry identity could not be stored in this browser session. No refund request was sent. Allow session storage and retry.",
                    );
                  }
                  setRefundIntent(input);
                  setIntentDurable(true);
                  try {
                    await expansionServices.commerce.refund(
                      refund.id,
                      input.requestId,
                      input.reason,
                      input.amount,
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
                  toast(
                    "Refund request recorded. Check its current status in Refund Requests.",
                  );
                }
                setRefund(undefined);
                await state.refresh();
              });
            }}
          >
            <p>
              {refund.quote.title} ·{" "}
              {dollars(refund.totalPaid - refund.refunded)} Remaining
            </p>
            <Field label="Reason" required>
              <textarea
                required
                minLength={15}
                value={reason}
                readOnly={!decline && !!refundIntent}
                onChange={(e) => setReason(e.target.value)}
                rows={5}
              />
            </Field>
            <p className="small muted">
              Buyers submit a request. Sellers and administrators can approve
              eligible refunds.
            </p>
            {!decline && refundIntent && (
              <p role="status">
                This request's identity and reason are preserved. Continuing
                resumes the same request rather than creating another refund.
              </p>
            )}
            {!intentDurable && (
              <p role="alert">
                Browser session storage is unavailable. The refund has not been
                submitted because its retry identity could not be preserved.
                Your edits are still here.
              </p>
            )}
            <ErrorBox error={task.error} />
            <button className="button" disabled={task.pending}>
              {task.pending ? (
                <Pending />
              ) : decline ? (
                "Decline Refund Request"
              ) : refundIntent ? (
                "Continue This Refund Request"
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
  refresh,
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
  useEffect(() => {
    const onReturn = () => {
      if (
        document.visibilityState !== "hidden" &&
        seller.status !== "not-started"
      )
        void task.run(async () => {
          await expansionServices.commerce.seller("refresh");
          await refresh();
        });
    };
    window.addEventListener("focus", onReturn);
    return () => window.removeEventListener("focus", onReturn);
  }, [scope, seller.status]);
  const ready =
    seller.status === "ready" && seller.chargesEnabled && seller.payoutsEnabled;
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
        Set up payments before publishing a seller-backed paid Resource or
        Session, or agreeing to paid work through Foundry. Marketplace store
        payments are managed separately.
      </p>
      {!ready && (
        <p className="small muted">
          The current provider status must permit charges and payouts before
          paid offers can proceed. Free and valid no-charge access remain
          available under their normal requirements.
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
                () =>
                  expansionServices.commerce.seller(
                    ready ? "dashboard" : "onboard",
                  ),
                () => requestedScope === currentScope.current,
              );
              void refresh();
            })
          }
        >
          {opening.pending ? (
            <Pending label="Opening Stripe…" />
          ) : ready ? (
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

function MembershipReturn({
  funded,
  tier,
}: {
  funded: boolean;
  tier?: string;
}) {
  const person = usePerson();
  if (!funded || !person) return null;
  let saved: { path: string; tier: string } | undefined;
  try {
    saved = JSON.parse(
      sessionStorage.getItem(`membership-return:${person.id}`) || "null",
    );
  } catch {
    return null;
  }
  if (!saved || saved.tier !== tier) return null;
  return (
    <p className="info-box">
      Your {tier?.toUpperCase()} membership payment is confirmed.{" "}
      <Link
        to={safeTaskReturn(saved.path)}
        onClick={() =>
          sessionStorage.removeItem(`membership-return:${person.id}`)
        }
      >
        Continue your original task
      </Link>
    </p>
  );
}
