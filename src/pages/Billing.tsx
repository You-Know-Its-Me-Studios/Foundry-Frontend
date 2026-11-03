import { PageNavigation } from "../components/PageNavigation";
import { PricingCard } from "@/components/ui/bento-pricing";
import { buttonVariants } from "@/components/ui/button";
import { StorePayouts } from "../components/StorePayouts";
import { CourseRefund } from "../courses/CourseRefund";
import { isDemoMode } from "../services/api";
import { readRefundIntent, saveRefundIntent, clearRefundIntent, definitiveRefundFailure, type RefundIntent } from "../services/refundIntent";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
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
import {
  DataState,
  PurchaseButton,
  dollars,
  label,
} from "../components/ExpansionUI";
export function Billing() {
  const { application, toast } = useApp();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const selectPage = (value: number) => { const next = new URLSearchParams(params); value > 1 ? next.set("page", String(value)) : next.delete("page"); setParams(next); };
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
  const [refundIntent, setRefundIntent] = useState<RefundIntent>(), [intentDurable, setIntentDurable] = useState(true);
  const refundScope = (orderId: string) => ({ application, profileId: person!.id, system: "core" as const, orderId, showcase: isDemoMode });
  const openRefund = (order: Order, accepted?: { requestId: string; reason: string }) => {
    const existing = readRefundIntent(refundScope(order.id));
    setRefund(order); setRefundIntent(existing || accepted); setIntentDurable(true); setDecline(false);
    setRefundRequestId(existing?.requestId || accepted?.requestId || crypto.randomUUID());
    setReason(existing?.reason || accepted?.reason || "");
  };
  useEffect(() => { setRefund(undefined); setRefundIntent(undefined); setReason(""); }, [application, person?.id]);
  const a = state.data,
    sub = a?.subscription;
  const fundedThrough = sub?.status === "active" ? sub.paidThrough : sub?.fundedTerms?.through;
  const fundedPeriodCurrent = !!fundedThrough && Date.parse(fundedThrough) > Date.now();
  const anotherFundedAllowance = !!fundedThrough && !!a?.entitlements.plus && Date.parse(a.entitlements.resetAt) < Date.parse(fundedThrough) && Date.parse(a.entitlements.resetAt) > Date.now();
  const renewalExplanation = sub?.cancelAtPeriodEnd
    ? fundedPeriodCurrent ? "Renewal is cancelled. Your current funded benefits continue until the recorded period ends." : "Renewal is cancelled. No current funded period is established by this record."
    : sub?.status === "past_due" || sub?.status === "unpaid" || sub?.status === "incomplete"
      ? `Payment or setup needs attention. Another paid period has not been confirmed.${fundedPeriodCurrent ? " Your current funded period is preserved." : ""}`
      : sub?.status === "cancelled"
        ? fundedPeriodCurrent ? "This subscription is cancelled. Funded benefits continue until the recorded funded period ends." : "This subscription has ended. Recorded purchases and historical funded periods are preserved."
        : sub?.status === "active"
          ? fundedPeriodCurrent ? "Renewal is scheduled. The next paid period depends on successful renewal." : "This subscription is recorded as active, but another funded period has not been confirmed."
          : "Subscription payment or setup is pending. Future renewal and benefit grants have not been confirmed.";
  return (
    <>
      <PageHead
        variant="operational"
        eyebrow="Account"
        title="Billing & Introductions"
        actions={
          <Link className="button subtle" to="/pricing">
            Plans & Pricing
          </Link>
        }
      />
      <DataState
        loading={state.loading} hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {a && (
          <>
            {a.mode === "demo" && (
              <p className="demo-note">Demo Account · No Real Payments</p>
            )}
            {params.get("cancelled") && (
              <p className="info-box">
                Checkout was cancelled. No access is granted from a return link.
              </p>
            )}
            <div className="billing-summary">
              <PricingCard titleBadge={a.entitlements.fullAccess ? "Full Access" : a.entitlements.plus ? "Foundry Plus" : "Free"} status={a.entitlements.fullAccess ? "Complimentary" : sub ? label(sub.status) : "Active"}>
                {a.entitlements.fullAccess && (
                  <p>Your Foundry features are included. No Plus purchase is needed.</p>
                )}
                {sub ? (
                  <>
                    <p>
                      {a.entitlements.fullAccess && <>Existing Foundry Plus subscription · {label(sub.status)} · </>}
                      {label(sub.plan)} ·{" "}
                      {fundedThrough ? fundedPeriodCurrent ? "Current Funded Period Ends" : "Last Funded Period Ended" : "Recorded Subscription Period Ends"}{" "}
                      <DateLabel value={fundedThrough || sub.paidThrough} />
                    </p>
                    <p>{renewalExplanation}</p>
                    {sub.fundedTerms && <p>{sub.fundedTerms.introductionsPerMonth} included introductions per subscription month {fundedPeriodCurrent ? "during this funded period" : "in the recorded funded period"}.</p>}
                    {sub.pendingTerms && <div className="info-box"><p><strong>{sub.pendingTerms.transitionState === "prepared" ? "Next-Renewal Settings Prepared" : "Upcoming Renewal Proposal"}</strong>: {sub.pendingTerms.introductionsPerMonth} included introductions per subscription month{sub.pendingTerms.renewalPrice !== undefined && <>, {dollars(sub.pendingTerms.renewalPrice)} before tax</>}, for the applicable renewal after <DateLabel value={sub.pendingTerms.effectiveAfter} />. Your current funded period is preserved.</p><p>{sub.pendingTerms.transitionState === "prepared" ? "The provider has accepted the renewal settings. Future payment, renewal and benefit grants still require confirmation." : sub.pendingTerms.transitionState === "awaiting-acceptance" ? "The new terms still require your acceptance before they can apply." : sub.pendingTerms.transitionState === "needs-review" ? "These proposed terms need review before they can apply." : "These terms are proposed for a later renewal; another paid period has not been confirmed."}{sub.cancelAtPeriodEnd || sub.status === "cancelled" ? " Your current cancellation remains in effect." : ""}</p></div>}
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
                      Compare Plus
                    </Link>
                  </>
                ) : null}
              </PricingCard>
              <PricingCard titleBadge="Introductions" valueKind={a.entitlements.introductionsUnlimited ? "text" : "amount"} priceLabel={a.entitlements.introductionsUnlimited ? "Included" : a.entitlements.introductions.toLocaleString()} priceSuffix={a.entitlements.introductionsUnlimited ? undefined : "available"}>
                {a.entitlements.introductionsUnlimited && <p>New introductions do not use credits. Your stored credit balances are preserved.</p>}
                <dl className="compact-definition">
                  <div>
                    <dt>{a.entitlements.introductionsUnlimited ? "Stored Included Credits" : "Included"}</dt>
                    <dd>{a.entitlements.included}</dd>
                  </div>
                  <div>
                    <dt>Purchased / Adjusted</dt>
                    <dd>{a.entitlements.purchased}</dd>
                  </div>
                  {!a.entitlements.introductionsUnlimited && <div>
                    <dt>{a.entitlements.plus ? anotherFundedAllowance ? "Next Allowance Within This Paid Period" : fundedThrough ? "Funded Period Ends" : "Next Paid Allowance" : "Next Free Allowance"}</dt>
                    <dd>
                      {a.entitlements.plus && !anotherFundedAllowance && !fundedThrough ? "Not Established" : <DateLabel value={a.entitlements.plus && !anotherFundedAllowance && fundedThrough ? fundedThrough : a.entitlements.resetAt} />}
                    </dd>
                  </div>}
                </dl>
                <p className="small muted">Purchased introductions do not expire.</p>
                {!a.entitlements.fullAccess && <PurchaseButton
                  kind="introductions"
                  title="Review Credit Pack"
                  className={buttonVariants({ variant: "outline" })}
                />}
              </PricingCard>
            </div>
            <ErrorBox error={task.error} />
            <section className="billing-section">
              <h2>Purchase History</h2>
              {!a.orders.length ? (
                <Empty
                  title="No Purchases"
                  body="Completed and pending orders will appear here."
                />
              ) : (
                <div className="order-list">
                  {a.orders.map((o) => (
                    <article className="order-row" key={o.id}>
                      <div>
                        <strong>{o.quote.title}</strong>
                        <p className="small muted">
                          <DateLabel value={o.createdAt} /> · {o.id.slice(-8)}
                        </p>
                      </div>
                      <Badge>{o.zeroPriceConfirmed || o.quote.total === 0 && ["paid", "partially-refunded", "refunded"].includes(o.status) ? "No Charge" : label(o.status)}</Badge>
                      {o.membershipFulfillmentHeld && <p className="info-box">Membership fulfillment needs review. Your current membership remains unchanged.</p>}
                      <strong>{dollars(o.totalPaid || o.quote.total)}</strong>
                      <div className="actions">
                        {o.kind === "course" && o.targetId && <Link className="text-link" to={`/learning/courses/${encodeURIComponent(o.targetId)}`}>View Course</Link>}
                        {o.buyerId === person?.id && o.targetId && ["resource", "session"].includes(o.kind) && <Link className="text-link" to={o.kind === "resource" ? `/learning/${encodeURIComponent(o.targetId)}` : `/learning/sessions/${encodeURIComponent(o.targetId)}`}>{o.kind === "resource" ? "View Resource" : "View Session or Challenge"}</Link>}
                        {o.receiptUrl && (
                          <a
                            className="text-link"
                            href={o.receiptUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {a.mode === "demo" ? "Demo Receipt" : "Receipt"}
                            <ArrowUpRight size={14} />
                          </a>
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
                            {a.mode === "demo"
                              ? "Resume Demo Checkout"
                              : "Resume Checkout"}
                          </button>
                        )}
                        {o.kind !== "course" && ["paid", "partially-refunded"].includes(o.status) && (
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
                      {o.kind === "course" && <details className="course-order-details"><summary>Purchase & Refund Details</summary>{o.courseFulfillmentHeld && <p>Payment confirmed. Course access is awaiting review.</p>}<CourseRefund orderId={o.id} /></details>}
                    </article>
                  ))}
                </div>
              )}
            </section>
            {a.refunds.length > 0 && (
              <section className="billing-section">
                <h2>Refund Requests</h2>
                {a.refunds.map((r) => {
                  const order = r.order || a.orders.find((o) => o.id === r.orderId);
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
                        ((order.kind !== "course" && order.sellerId === person?.id) ||
                          (a as any).administrator) && (
                          <div className="actions">
                            <button
                              className="button subtle"
                              onClick={() => {
                                openRefund(order, { requestId: r.requestId || r.key, reason: r.reason });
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
            <section className="billing-section">
              <h2>Introduction Ledger</h2>
              {!a.credits.length ? (
                <p>No introduction activity yet.</p>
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
      {a?.pagination && <PageNavigation page={a.pagination.page} pageSize={a.pagination.pageSize} total={Math.max(a.pagination.ordersTotal, a.pagination.creditsTotal, a.pagination.refundsTotal)} pending={state.loading} onPage={selectPage} label="Billing History Pages" />}
      {a && <CreatorPayments seller={a.seller} refresh={state.refresh} />}
      {a && (a.seller.status !== "not-started" || a.orders.some(order => order.sellerId === person?.id)) && <StorePayouts />}
      {cancel && (
        <Confirm
          title="Cancel Plus Renewal?"
          body={a?.entitlements.fullAccess
            ? "This cancels your existing paid Plus renewal. Your complimentary access, purchases and unused purchased credits are preserved."
            : "Plus continues through the paid period. Your profile, projects, messages, purchases and unused purchased credits are preserved."}
          confirmLabel="Cancel Renewal"
          onClose={() => setCancel(false)}
          onConfirm={async () => {
            await expansionServices.commerce.cancel();
            await state.refresh();
          }}
        />
      )}
      {refund && (
        <Modal
          title={a?.mode === "demo" ? "Demo Refund Request" : "Refund Request"}
          onClose={() => setRefund(undefined)}
        >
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
                  const input = refundIntent || { requestId: refundRequestId, reason };
                  if (!saveRefundIntent(refundScope(refund.id), input)) {
                    setIntentDurable(false);
                    throw new Error("The retry identity could not be stored in this browser session. No refund request was sent. Allow session storage and retry.");
                  }
                  setRefundIntent(input);
                  setIntentDurable(true);
                  try { await expansionServices.commerce.refund(refund.id, input.requestId, input.reason, input.amount); }
                  catch (error) {
                    if (definitiveRefundFailure(error)) { clearRefundIntent(refundScope(refund.id)); setRefundIntent(undefined); }
                    throw error;
                  }
                  clearRefundIntent(refundScope(refund.id)); setRefundIntent(undefined);
                  toast("Refund request recorded. Check its current status in Refund Requests.");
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
            {!decline && refundIntent && <p role="status">This request's identity and reason are preserved. Continuing resumes the same request rather than creating another refund.</p>}
            {!intentDurable && <p role="alert">Browser session storage is unavailable. The refund has not been submitted because its retry identity could not be preserved. Your edits are still here.</p>}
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
    </>
  );
}

function CreatorPayments({ seller, refresh }: { seller: { status: string; chargesEnabled: boolean; payoutsEnabled: boolean }; refresh: () => Promise<unknown> }) {
  const { application } = useApp(), person = usePerson(), task = useTask();
  const scope = `${application}:${person?.id}`, currentScope = useRef(scope);
  currentScope.current = scope;
  const ready = seller.status === "ready" && seller.chargesEnabled && seller.payoutsEnabled;
  return <section id="creator-payments" className="billing-section panel form-stack">
    <div className="section-heading"><h2>Creator Payments</h2><Badge>{ready ? "Ready" : seller.status === "not-started" ? "Not Set Up" : "Setup Needs Attention"}</Badge></div>
    <p>Set up payments before publishing a seller-backed paid Resource or Session, or agreeing to paid work through Foundry. Marketplace store payments are managed separately.</p>
    {!ready && <p className="small muted">The current provider status must permit charges and payouts before paid offers can proceed. Free and valid no-charge access remain available under their normal requirements.</p>}
    <div className="actions">
      <button className="button" disabled={task.pending} onClick={() => void task.run(async () => {
        const requestedScope = currentScope.current;
        const result = await expansionServices.commerce.seller(ready ? "dashboard" : "onboard");
        if (requestedScope !== currentScope.current) return;
        if (result.url) window.location.assign(result.url);
        else await refresh();
      })}>{task.pending ? <Pending /> : ready ? "Manage Creator Payments" : "Set Up Creator Payments"}</button>
      <button className="button subtle" disabled={task.pending} onClick={() => void task.run(async () => { await expansionServices.commerce.seller("refresh"); await refresh(); })}>Refresh Payment Status</button>
    </div>
    <ErrorBox error={task.error} />
  </section>;
}
