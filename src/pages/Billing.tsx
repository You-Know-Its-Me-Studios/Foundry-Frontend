import { PageNavigation } from "../components/PageNavigation";
import { PricingCard } from "@/components/ui/bento-pricing";
import { buttonVariants } from "@/components/ui/button";
import { StorePayouts } from "../components/StorePayouts";
import { CourseRefund } from "../courses/CourseRefund";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight } from "@phosphor-icons/react";
import { useTask, usePerson } from "../app/state";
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
  const a = state.data,
    sub = a?.subscription;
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
                      {sub.cancelAtPeriodEnd ? "Ends" : "Renews After"}{" "}
                      <DateLabel value={sub.paidThrough} />
                    </p>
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
                    <dt>Allowance Resets</dt>
                    <dd>
                      <DateLabel value={a.entitlements.resetAt} />
                    </dd>
                  </div>}
                </dl>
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
                      <Badge>{label(o.status)}</Badge>
                      <strong>{dollars(o.totalPaid || o.quote.total)}</strong>
                      <div className="actions">
                        {o.kind === "course" && o.targetId && <Link className="text-link" to={`/learning/courses/${encodeURIComponent(o.targetId)}`}>View Course</Link>}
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
                              setRefund(o);
                              setRefundRequestId(crypto.randomUUID());
                              setDecline(false);
                              setReason("");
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
                                setRefund(order);
                                setRefundRequestId(r.requestId || r.key);
                                setReason(r.reason);
                                setDecline(false);
                              }}
                            >
                              Approve Refund
                            </button>
                            <button
                              className="text-link"
                              onClick={() => {
                                setRefund(order);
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
                else await expansionServices.commerce.refund(refund.id, refundRequestId, reason);
                await state.refresh();
                setRefund(undefined);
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
                onChange={(e) => setReason(e.target.value)}
                rows={5}
              />
            </Field>
            <p className="small muted">
              Buyers submit a request. Sellers and administrators can approve
              eligible refunds.
            </p>
            <ErrorBox error={task.error} />
            <button className="button" disabled={task.pending}>
              {task.pending ? (
                <Pending />
              ) : decline ? (
                "Decline Refund Request"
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
