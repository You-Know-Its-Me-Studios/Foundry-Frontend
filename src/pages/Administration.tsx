import { PageNavigation } from "../components/PageNavigation";
import { PersonSelect } from "../components/PersonSelect";
import { useEffect, useState } from "react";
import { ResourceBundles } from "../components/ResourceBundles";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useApp, useTask } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import type { CommunityKind, PricingConfig, Order } from "../domain/expansion";
import {
  Badge,
  Empty,
  ErrorBox,
  Field,
  PageHead,
  Pending,
  DateLabel,
  Modal,
} from "../components/ui";
import {
  DataState,
  dollars,
  label,
  recordPath,
} from "../components/ExpansionUI";
export function Administration() {
  const { data: app } = useApp(),
    [params, setParams] = useSearchParams(),
    tab = params.get("tab") || "overview",
    state = useExpansion(`administration:${tab}:${params.get("page") || 1}`, () =>
      expansionServices.administration.report(tab, Math.max(1, Number(params.get("page")) || 1)),
      { enabled: ["overview", "pricing", "orders", "credits", "reports"].includes(tab) },
    ),
    task = useTask();
  const contentKind: CommunityKind =
    tab === "products"
      ? "products"
      : tab === "partners"
        ? "partners"
        : tab === "inventory"
          ? "inventory"
          : tab === "sponsorships"
            ? "sponsorships"
            : tab === "campaigns"
              ? "campaigns"
              : "resources";
  const content = useExpansion(`administration-content:${contentKind}:${params.get("page") || 1}`, () =>
    expansionServices.community.list(contentKind, {
      page: Math.max(1, Number(params.get("page")) || 1),
      pageSize: 20,
      scope: "management",
    }),
    { enabled: ["resources", "inventory", "campaigns", "sponsorships"].includes(tab) },
  );
  const [price, setPrice] = useState<Record<string, any>>(),
    [reason, setReason] = useState(""),
    [profileId, setProfileId] = useState(""),
    [amount, setAmount] = useState(0),
    [reference, setReference] = useState(""),
    [offerId, setOfferId] = useState("");
  const [spendId, setSpendId] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order>();
  const [refundRequestId, setRefundRequestId] = useState("");
  useEffect(() => {
    if (state.data?.pricing && !price) setPrice(state.data.pricing);
  }, [state.data]);
  const selectPage = (value: number) => { const next = new URLSearchParams(params); value > 1 ? next.set("page", String(value)) : next.delete("page"); setParams(next); };
  const p = state.data;
  if (["products", "partners"].includes(tab))
    return <Navigate replace to="/administration/marketplace" />;
  return (
    <div className="container section expansion-page admin-page">
      <PageHead
        variant="operational"
        eyebrow="Owner Controls"
        title="Administration"
        actions={
          <Link className="button subtle" to="/workspace">
            Workspace
          </Link>
        }
      />
            <nav className="tab-bar wrapped-tabs" aria-label="Administration">
              {[
                "overview",
                "pricing",
                "resources",
                "orders",
                "credits",
                "inventory",
                "campaigns",
                "sponsorships",
                "reports",
              ].map((t) => (
                <button
                  className={tab === t ? "active" : ""}
                  aria-pressed={tab === t}
                  onClick={() => setParams({ tab: t })}
                  key={t}
                >
                  {t === "overview"
                    ? "Business Activity"
                    : t === "orders"
                      ? "Orders & Refunds"
                      : t === "credits"
                        ? "Credit Adjustments"
                        : t === "reports"
                          ? "Reports"
                          : t === "pricing"
                            ? "Pricing & Policies"
                            : label(t)}
                </button>
              ))}
              <Link to="/administration/marketplace">Marketplace</Link>
            </nav>
      <DataState
        loading={state.loading} hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {p && (
          <>
            {p.demo && (
              <p className="demo-note">
                Demo Administration · All Financial Activity Is Simulated
              </p>
            )}

            {tab === "overview" && p.totals && (
              <>
                <dl className="business-totals">
                  {[
                    ["Payments Excluding Tax", p.totals.grossVolume],
                    ["Refunds", p.totals.refunds],
                    ["Platform Fees", p.totals.platformFees],
                    ["Direct Sales Receipts", p.totals.directSalesReceipts],
                    [
                      "Delivered Promotion Revenue",
                      p.totals.deliveredPromotionRevenue,
                    ],
                    ["Unspent Promotion Funds", p.totals.promotionalFundsHeld],
                    ["Sponsorship Receipts", p.totals.sponsorshipReceipts],
                    [
                      "Fulfilled Sponsorship Revenue",
                      p.totals.fulfilledSponsorshipRevenue,
                    ],
                    ["Known Processing Costs", p.totals.knownProcessingCosts],
                    [
                      "Known Other Provider Costs",
                      p.totals.knownAdditionalProviderCosts,
                    ],
                    [
                      "After Known Provider Costs",
                      p.totals.netAfterKnownProviderCosts,
                    ],
                  ].map(([name, value]) => (
                    <div key={String(name)}>
                      <dt>{name}</dt>
                      <dd>{dollars(Number(value))}</dd>
                    </div>
                  ))}
                </dl>
                <p className="small muted">
                  Marketplace volume, platform revenue and known provider costs
                  are separate. These figures do not represent net business
                  profit.
                </p>
                <h2>Member Activity</h2>
                {p.events.length ? (
                  p.events.map((e: any) => (
                    <div className="ledger-row" key={e._id}>
                      <span>{e._id}</span>
                      <strong>{e.count}</strong>
                    </div>
                  ))
                ) : (
                  <p>No measured activity yet.</p>
                )}
                <h2>Historical Referral Activity</h2>
                {p.partners.length ? (
                  p.partners.map((e: any) => (
                    <div className="ledger-row" key={e._id}>
                      <span>
                        {e._id === "click"
                          ? "Recorded Clicks"
                          : "Confirmed Conversions"}
                      </span>
                      <strong>{e.count}</strong>
                      {e._id === "conversion" && (
                        <span>{dollars(e.confirmedCommission)}</span>
                      )}
                    </div>
                  ))
                ) : (
                  <p>No partner activity.</p>
                )}
                <button
                  className="button subtle"
                  disabled={task.pending || p.mode === "disabled"}
                  onClick={() =>
                    void task.run(async () => {
                      await expansionServices.administration.reconcile();
                      await state.refresh();
                    })
                  }
                >
                  Reconcile Provider Activity
                </button>
                <h2>Small Transaction Margins</h2>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Payment</th>
                        <th>Work Margin Estimate</th>
                        <th>Support Margin Estimate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {p.marginExamples.map((e: any) => (
                        <tr key={e.amount}>
                          <td>{dollars(e.amount)}</td>
                          <td>
                            {dollars(e.work.platformMarginEstimate)}
                            {e.work.platformMarginEstimate < 0 && " · Loss"}
                          </td>
                          <td>
                            {dollars(e.support.platformMarginEstimate)}
                            {e.support.platformMarginEstimate < 0 && " · Loss"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="small muted">
                  Conservative estimates allocate one monthly active-account fee
                  and one payout to each example. Actual provider costs are
                  reported separately.
                </p>
              </>
            )}
            {tab === "pricing" && price && (
              <form
                className="panel form-stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  void task.run(async () => {
                    await expansionServices.administration.pricing({
                      ...price,
                      reason,
                    });
                    setReason("");
                    await state.refresh();
                  });
                }}
              >
                <p>
                  Version {p.pricing.version} ·{" "}
                  {p.pricing.approved ? "Approved" : "Draft"}
                </p>
                <div className="form-grid">
                  {Object.entries({
                    freeIntroductions: "Free Monthly Introductions",
                    plusIntroductions: "Plus Monthly Introductions",
                    packCredits: "Credits Per Pack",
                    packPrice: "Pack Price (Cents)",
                    plusMonthly: "Plus Monthly Price (Cents)",
                    plusAnnual: "Plus Annual Price (Cents)",
                    marketplaceFeeBps: "Marketplace Fee (Basis Points)",
                    supportFeeBps: "Support Fee (Basis Points)",
                    processingBps: "Estimated Processing (Basis Points)",
                    processingFixed: "Estimated Fixed Processing (Cents)",
                    billingBps: "Estimated Billing (Basis Points)",
                    connectMonthlyActive: "Monthly Active Seller Cost (Cents)",
                    payoutBps: "Estimated Payout (Basis Points)",
                    payoutFixed: "Estimated Fixed Payout (Cents)",
                  }).map(([key, title]) => (
                    <Field key={key} label={title}>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={price[key] ?? 0}
                        onChange={(e) =>
                          setPrice({ ...price, [key]: Number(e.target.value) })
                        }
                      />
                    </Field>
                  ))}
                </div>
                <Field label="Tax Policy">
                  <select
                    value={price.tax}
                    onChange={(e) =>
                      setPrice({ ...price, tax: e.target.value })
                    }
                  >
                    <option value="pending">Pending Owner Selection</option>
                    <option value="stripe">Stripe Tax at Checkout</option>
                  </select>
                </Field>
                <Field label="Refund Policy">
                  <textarea
                    rows={5}
                    value={price.refundPolicy}
                    onChange={(e) =>
                      setPrice({ ...price, refundPolicy: e.target.value })
                    }
                  />
                </Field>
                <Field label="Dispute Policy">
                  <textarea
                    rows={5}
                    value={price.disputePolicy}
                    onChange={(e) =>
                      setPrice({ ...price, disputePolicy: e.target.value })
                    }
                  />
                </Field>
                <details>
                  <summary>Discounts</summary>
                  {price.discounts.map((d: any, i: number) => (
                    <fieldset className="editor-record" key={i}>
                      <legend>{d.code || "Discount"}</legend>
                      <Field label="Code">
                        <input
                          required
                          value={d.code}
                          onChange={(e) =>
                            setPrice({
                              ...price,
                              discounts: price.discounts.map(
                                (v: any, n: number) =>
                                  n === i ? { ...v, code: e.target.value } : v,
                              ),
                            })
                          }
                        />
                      </Field>
                      <Field label="Percentage">
                        <input
                          required
                          type="number"
                          min={1}
                          max={90}
                          step={1}
                          value={d.percent}
                          onChange={(e) =>
                            setPrice({
                              ...price,
                              discounts: price.discounts.map(
                                (v: any, n: number) =>
                                  n === i
                                    ? { ...v, percent: Number(e.target.value) }
                                    : v,
                              ),
                            })
                          }
                        />
                      </Field>
                      <Field label="Redemption Deadline (UTC)" hint="This is the last time the discount can be redeemed; it does not end an accepted recurring benefit.">
                        <input
                          required
                          type="datetime-local"
                          value={d.expiresAt.slice(0, 16)}
                          onChange={(e) =>
                            setPrice({
                              ...price,
                              discounts: price.discounts.map(
                                (v: any, n: number) =>
                                  n === i
                                    ? {
                                        ...v,
                                        expiresAt: e.target.value
                                          ? e.target.value + ":00.000Z"
                                          : "",
                                      }
                                    : v,
                              ),
                            })
                          }
                        />
                      </Field>
                      <Field label="Applies To">
                        <select
                          value={d.kinds[0]}
                          onChange={(e) =>
                            setPrice({
                              ...price,
                              discounts: price.discounts.map(
                                (v: any, n: number) =>
                                  n === i
                                    ? { ...v, kinds: [e.target.value] }
                                    : v,
                              ),
                            })
                          }
                        >
                          {[
                            "introductions",
                            "plus-monthly",
                            "plus-annual",
                            "resource",
                          ].map((k) => (
                            <option value={k} key={k}>
                              {label(k)}
                            </option>
                          ))}
                        </select>
                      </Field>
                      {d.kinds.some((kind: string) => kind.startsWith("plus-")) && <>
                        <Field label="Recurring Benefit Duration" required hint="Choose and disclose the benefit duration before offering this discount. Accepted terms remain authoritative."><select required value={d.recurringDuration?.kind || ""} onChange={event => setPrice({ ...price, discounts: price.discounts.map((value: any, index: number) => index === i ? { ...value, recurringDuration: event.target.value ? { kind: event.target.value, ...(event.target.value === "repeating" ? { months: undefined } : {}) } : undefined } : value) })}><option value="" disabled>Choose a Duration</option><option value="once">First Payment Only</option><option value="repeating">A Specified Number of Months</option><option value="forever">For the Recurring Subscription</option></select></Field>
                        {d.recurringDuration?.kind === "repeating" && <Field label="Benefit Duration (Months)" required><input type="number" required min={1} step={1} value={d.recurringDuration.months ?? ""} onChange={event => setPrice({ ...price, discounts: price.discounts.map((value: any, index: number) => index === i ? { ...value, recurringDuration: { kind: "repeating", months: event.target.value ? Number(event.target.value) : undefined } } : value) })} /></Field>}
                      </>}
                      <button
                        type="button"
                        className="text-link"
                        onClick={() =>
                          setPrice({
                            ...price,
                            discounts: price.discounts.filter(
                              (_: any, n: number) => n !== i,
                            ),
                          })
                        }
                      >
                        Remove Discount
                      </button>
                    </fieldset>
                  ))}
                  <button
                    type="button"
                    className="button subtle"
                    onClick={() =>
                      setPrice({
                        ...price,
                        discounts: [
                          ...price.discounts,
                          {
                            code: "",
                            percent: 10,
                            expiresAt: new Date(
                              Date.now() + 30 * 86400000,
                            ).toISOString(),
                            kinds: ["introductions"],
                          },
                        ],
                      })
                    }
                  >
                    Add Discount
                  </button>
                </details>
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={price.approved}
                    onChange={(e) =>
                      setPrice({ ...price, approved: e.target.checked })
                    }
                  />
                  Approve These Prices and Policies
                </label>
                <Field label="Revision Reason" required>
                  <textarea
                    required
                    minLength={15}
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </Field>
                <button className="button" disabled={task.pending}>
                  {task.pending ? <Pending /> : "Save New Pricing Version"}
                </button>
              </form>
            )}
            {tab === "orders" && (
              <>
                <h2>Orders</h2>
                {!p.orders.length && <p>No orders.</p>}
                {p.orders.map((o: any) => (
                  <article className="order-row" key={o.id}>
                    <div>
                      <strong>{o.quote.title}</strong>
                      <p className="small">{o.id}</p>
                    </div>
                    <Badge>{label(o.status)}</Badge>
                    <span>{dollars(o.totalPaid || o.quote.total)}</span>
                    <button
                      className="text-link"
                      onClick={() => {
                        setSelectedOrder(o);
                        setRefundRequestId(crypto.randomUUID());
                        setReason("");
                      }}
                    >
                      Review Order
                    </button>
                  </article>
                ))}
                <h2>Refund Requests</h2>
                {!p.refunds.length && <p>No requests.</p>}
                {p.refunds.map((r: any) => (
                  <article className="record-row" key={r.key}>
                    <div>
                      <strong>{r.orderId}</strong>
                      <p>{r.reason}</p>
                      <Badge>{label(r.status)}</Badge>
                    </div>
                    {["needs-review", "requested"].includes(r.status) && (
                      <button
                        className="button subtle"
                        disabled={task.pending}
                        onClick={() =>
                          void task.run(async () => {
                            await expansionServices.commerce.refund(
                              r.orderId,
                              r.requestId || r.key,
                              typeof r.refundBefore === "number" ? r.reason : "Administrator approved the buyer request after reviewing delivery and access.",
                              r.amount,
                            );
                            await state.refresh();
                          })
                        }
                      >
                        Approve Refund · {dollars(r.amount)}
                      </button>
                    )}
                  </article>
                ))}
              </>
            )}
            {tab === "credits" && (
              <form
                className="panel form-stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  void task.run(async () => {
                    await expansionServices.administration.credits({
                      profileId,
                      amount,
                      reason,
                    });
                    await state.refresh();
                    setReason("");
                  });
                }}
              >
                <h2>Credit Adjustment</h2>
                <Field label="Member">
                  <PersonSelect value={profileId} onChange={setProfileId} required />
                </Field>
                <Field label="Credits to Add or Remove">
                  <input
                    required
                    type="number"
                    step="1"
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                  />
                </Field>
                <Field label="Reason" required>
                  <textarea
                    required
                    minLength={15}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={4}
                  />
                </Field>
                <button className="button" disabled={task.pending}>
                  Record Adjustment
                </button>
                <details>
                  <summary>Reverse an Introduction Spend</summary>
                  <Field label="Spend Ledger ID">
                    <input
                      value={spendId}
                      onChange={(e) => setSpendId(e.target.value)}
                    />
                  </Field>
                  <button
                    type="button"
                    className="button subtle"
                    disabled={
                      task.pending || !spendId || reason.trim().length < 15
                    }
                    onClick={() =>
                      void task.run(async () => {
                        await expansionServices.administration.reverse(
                          spendId,
                          reason,
                        );
                        await state.refresh();
                        setSpendId("");
                      })
                    }
                  >
                    Record Reversal
                  </button>
                </details>
              </form>
            )}
            {tab === "reports" && (
              <>
                <h2>Community Reports</h2>
                <Link className="text-link" to="/moderation/courses">Course Reports</Link>
                {!p.reports.length && <p>No reports.</p>}
                {p.reports.map((r: any) => (
                  <article className="record-row" key={r.id}>
                    <div>
                      <Link to={r.kind === "courses" || r.kind === "courseReviews" ? `/moderation/courses/${encodeURIComponent(r.courseId || r.targetId)}?report=${encodeURIComponent(r.id)}` : recordPath(r.kind, r.targetId)}>
                        {label(r.kind)}
                      </Link>
                      <p>{r.reason}</p>
                      <Badge>{label(r.status)}</Badge>
                    </div>
                    {r.status === "open" && r.kind !== "courses" && r.kind !== "courseReviews" && (
                      <div className="actions">
                        <button
                          className="button subtle"
                          onClick={() =>
                            void task.run(async () => {
                              await expansionServices.administration.reportAction(
                                r.id,
                                "dismissed",
                                "Reviewed the listing and dismissed this report.",
                              );
                              await state.refresh();
                            })
                          }
                        >
                          Dismiss
                        </button>
                        <button
                          className="button danger"
                          onClick={() =>
                            void task.run(async () => {
                              await expansionServices.administration.reportAction(
                                r.id,
                                "hidden",
                                "Listing hidden after reviewing the submitted report.",
                              );
                              await state.refresh();
                            })
                          }
                        >
                          Hide Listing
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </>
            )}
            {p.pages && <PageNavigation page={Math.max(1, Number(params.get("page")) || 1)} pageSize={25} total={Math.max(0, ...Object.values(p.pages).map(value => value.total))} pending={state.loading} onPage={selectPage} />}
            <ErrorBox error={task.error} />
          </>
        )}
      </DataState>
            {[
              "resources",
              "products",
              "partners",
              "inventory",
              "campaigns",
              "sponsorships",
            ].includes(tab) && (
              <>
                {tab === "resources" && <ResourceBundles administrator />}
                <div className="actions">
                  <Link
                    className="button subtle"
                    to={`/workspace/editor/${contentKind}/new`}
                  >
                    {contentKind === "partners"
                      ? "Add Tool"
                      : `Create ${label(contentKind)}`}
                  </Link>
                </div>
                <DataState
                  loading={content.loading} hasData={content.data !== undefined}
                  error={content.error}
                  retry={() => void content.refresh()}
                >
                  {content.data &&
                    (!content.data.items.length ? (
                      <p>No entries to review.</p>
                    ) : (
                      content.data.items.map((r: any) => (
                        <article className="record-row" key={r.id}>
                          <div>
                            <h2>
                              <Link to={recordPath(contentKind, r.id)}>
                                {r.title}
                              </Link>
                            </h2>
                            <p>{r.summary}</p>
                            <Badge>
                              {label(r.reviewState || r.status || r.state)}
                            </Badge>
                          </div>
                          <Link
                            className="button subtle"
                            to={recordPath(contentKind, r.id)}
                          >
                            Review
                          </Link>
                        </article>
                      ))
                    ))}
                  {content.data && <PageNavigation {...content.data} pending={content.loading} onPage={selectPage} />}
                </DataState>
                {tab === "partners" && (
                  <form
                    className="panel form-stack"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void task.run(async () => {
                        await expansionServices.administration.conversion({
                          offerId,
                          reference,
                          commission: amount,
                        });
                        await state.refresh();
                        setReference("");
                      });
                    }}
                  >
                    <h2>Record a Confirmed Conversion</h2>
                    <Field label="Offer">
                      <select
                        required
                        value={offerId}
                        onChange={(e) => setOfferId(e.target.value)}
                      >
                        <option value="">Choose an Offer</option>
                        {content.data?.items.map((r) => (
                          <option value={r.id} key={r.id}>
                            {r.title}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Partner Confirmation Reference">
                      <input
                        required
                        minLength={5}
                        value={reference}
                        onChange={(e) => setReference(e.target.value)}
                      />
                    </Field>
                    <Field label="Confirmed Commission (Cents)">
                      <input
                        required
                        type="number"
                        min="0"
                        step="1"
                        value={amount}
                        onChange={(e) => setAmount(Number(e.target.value))}
                      />
                    </Field>
                    <button className="button" disabled={task.pending}>
                      Record Confirmed Conversion
                    </button>
                  </form>
                )}
              </>
            )}

      {selectedOrder && (
        <Modal title="Order Review" onClose={() => setSelectedOrder(undefined)}>
          <strong>{selectedOrder.quote.title}</strong>
          <Badge>{label(selectedOrder.status)}</Badge>
          <dl className="price-breakdown">
            <div>
              <dt>Collected</dt>
              <dd>{dollars(selectedOrder.totalPaid)}</dd>
            </div>
            <div>
              <dt>Tax</dt>
              <dd>{dollars(selectedOrder.taxPaid)}</dd>
            </div>
            <div>
              <dt>Refunded</dt>
              <dd>{dollars(selectedOrder.refunded)}</dd>
            </div>
            <div>
              <dt>Platform Fee</dt>
              <dd>{dollars(selectedOrder.quote.platformFee)}</dd>
            </div>
            <div>
              <dt>Seller Proceeds</dt>
              <dd>{dollars(selectedOrder.quote.sellerProceeds)}</dd>
            </div>
          </dl>
          <details>
            <summary>Accepted Terms</summary>
            <p className="preserve-lines">{selectedOrder.quote.terms}</p>
          </details>
          <Field label="Decision Reason">
            <textarea
              minLength={15}
              value={reason}
              rows={4}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          <div className="actions">
            <button
              className="button subtle"
              disabled={task.pending}
              onClick={() =>
                void task.run(async () => {
                  await expansionServices.orders.reconcile(selectedOrder.id);
                  await state.refresh();
                })
              }
            >
              Reconcile Order
            </button>
            {["paid", "partially-refunded", "refund-pending"].includes(
              selectedOrder.status,
            ) && (
              <button
                className="button"
                disabled={task.pending || reason.trim().length < 15}
                onClick={() =>
                  void task.run(async () => {
                    await expansionServices.commerce.refund(
                      selectedOrder.id,
                      refundRequestId,
                      reason,
                    );
                    await state.refresh();
                    setSelectedOrder(undefined);
                  })
                }
              >
                Approve Remaining Refund
              </button>
            )}
            <button
              className="text-link"
              disabled={task.pending || reason.trim().length < 15}
              onClick={() =>
                void task.run(async () => {
                  await expansionServices.orders.declineRefund(
                    selectedOrder.id,
                    reason,
                  );
                  await state.refresh();
                  setSelectedOrder(undefined);
                })
              }
            >
              Decline Pending Request
            </button>
          </div>
          <ErrorBox error={task.error} />
        </Modal>
      )}
    </div>
  );
}
