import { LaunchHealth } from "../prelaunch/LaunchHealth";
import { PageFrame } from "../components/PageFrame";
import "./foundry-workspace.css";
import { PageNavigation } from "../components/PageNavigation";
import { PersonSelect } from "../components/PersonSelect";
import { useEffect, useState } from "react";
import { ResourceBundles } from "../components/ResourceBundles";
import { PartnershipAdministration } from "../partnerships/PartnershipAdministration";
import { useSearchParams } from "react-router-dom";
import { Link, Navigate } from "../components/ApplicationNavigation";
import { useTask } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import type { CommunityKind, AdministrationOrder } from "../domain/expansion";
import { Badge, Avatar, ErrorBox, Field, PageHead, DateLabel } from "../components/ui";
import { DataState, dollars, label, recordPath } from "../components/ExpansionUI";
export function Administration() {
  const [params, setParams] = useSearchParams(),
    tab = params.get("tab") || "overview",
    state = useExpansion(
      `administration:${tab}:${params.toString()}`,
      () =>
        expansionServices.administration.report(tab, Math.max(1, Number(params.get("page")) || 1), {
          q: params.get("q") || undefined,
          status: params.get("status") || undefined,
          days: params.has("days") ? Number(params.get("days")) : undefined,
          orderId: params.get("orderId") || undefined
        }),
      { enabled: ["overview", "orders", "credits", "reports", "audit"].includes(tab) }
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
  const content = useExpansion(
    `administration-content:${contentKind}:${params.get("page") || 1}`,
    () =>
      expansionServices.community.list(contentKind, {
        page: Math.max(1, Number(params.get("page")) || 1),
        pageSize: 20,
        scope: "management"
      }),
    { enabled: ["resources", "inventory", "campaigns", "sponsorships"].includes(tab) }
  );
  const [reason, setReason] = useState(""),
    [profileId, setProfileId] = useState(""),
    [amount, setAmount] = useState(0);
  const [spendId, setSpendId] = useState("");
  const [search, setSearch] = useState(params.get("q") || "");
  useEffect(() => setSearch(params.get("q") || ""), [params.get("q")]);
  const [refundRequestId, setRefundRequestId] = useState("");

  const selectPage = (value: number) => {
    const next = new URLSearchParams(params);
    value > 1 ? next.set("page", String(value)) : next.delete("page");
    setParams(next);
  };
  const p = state.data;
  const selectedOrder =
    p?.selectedOrder || p?.orders.find(order => order.id === params.get("orderId"));
  const setSelectedOrder = (order?: AdministrationOrder) =>
    setParams(previous => {
      const next = new URLSearchParams(previous);
      order ? next.set("orderId", order.id) : next.delete("orderId");
      return next;
    });
  const filterOrders = (key: string, value: string) =>
    setParams(previous => {
      const next = new URLSearchParams(previous);
      value ? next.set(key, value) : next.delete(key);
      next.delete("page");
      next.delete("orderId");
      return next;
    });
  const reviewPanel = selectedOrder ? (
    <aside className="administration-order-context">
      <div className="section-heading">
        <h2>Order Context</h2>
        <button
          className="icon-button"
          aria-label="Close Order Context"
          onClick={() => setSelectedOrder(undefined)}
        >
          ×
        </button>
      </div>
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
          onChange={e => setReason(e.target.value)}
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
        {["paid", "partially-refunded", "refund-pending"].includes(selectedOrder.status) && (
          <button
            className="button"
            disabled={task.pending || reason.trim().length < 15}
            onClick={() =>
              void task.run(async () => {
                await expansionServices.commerce.refund(selectedOrder.id, refundRequestId, reason);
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
              await expansionServices.orders.declineRefund(selectedOrder.id, reason);
              await state.refresh();
              setSelectedOrder(undefined);
            })
          }
        >
          Decline Pending Request
        </button>
      </div>
      <ErrorBox error={task.error} />
      <h3>Recorded History</h3>
      <ol className="administration-order-history">
        <li>
          Order created <DateLabel value={selectedOrder.createdAt} />
        </li>
        {selectedOrder.updatedAt !== selectedOrder.createdAt && (
          <li>
            Order updated <DateLabel value={selectedOrder.updatedAt} />
          </li>
        )}
      </ol>
    </aside>
  ) : (
    <aside className="administration-order-context">
      <h2>Order Context</h2>
      <p className="muted">
        Select an order to review its accepted terms, recorded status and available actions.
      </p>
    </aside>
  );
  if (["products", "partners"].includes(tab))
    return <Navigate replace to="/administration/marketplace" />;
  return (
    <PageFrame className="foundry-page expansion-page admin-page foundry-admin">
      <PageHead
        variant="operational"
        eyebrow="Owner Controls"
        title="Administration"
        actions={
          <>
            <Link
              className="button subtle"
              to="/administration?tab=partnerships"
              aria-current={tab === "partnerships" ? "page" : undefined}
            >
              Creator Partnerships
            </Link>
            <Link className="button subtle" to="/workspace">
              Workspace
            </Link>
          </>
        }
      />
      {tab === "partnerships" && <PartnershipAdministration />}

      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {p && (
          <>
            {p.demo && (
              <p className="demo-note">Demo Administration · All Financial Activity Is Simulated</p>
            )}

            {tab === "audit" && (
              <section className="panel">
                <h2>Audit History</h2>
                {p.audit.length ? (
                  p.audit.map(row => (
                    <article className="activity-row" key={row.id}>
                      <strong>
                        {String(row.action)
                          .replace(/[._-]/g, " ")
                          .replace(/\b\w/g, (c: string) => c.toUpperCase())}
                      </strong>
                      <span>{row.reason || "Recorded administrative action"}</span>
                      <DateLabel value={row.createdAt} />
                    </article>
                  ))
                ) : (
                  <p>No administrative actions recorded.</p>
                )}
              </section>
            )}
            {tab === "overview" && <LaunchHealth />}
            {tab === "overview" && p.totals && (
              <>
                <dl className="business-totals">
                  {[
                    ["Payments Excluding Tax", p.totals.grossVolume],
                    ["Refunds", p.totals.refunds],
                    ["Platform Fees", p.totals.platformFees],
                    ["Direct Sales Receipts", p.totals.directSalesReceipts],
                    ["Delivered Promotion Revenue", p.totals.deliveredPromotionRevenue],
                    ["Unspent Promotion Funds", p.totals.promotionalFundsHeld],
                    ["Sponsorship Receipts", p.totals.sponsorshipReceipts],
                    ["Fulfilled Sponsorship Revenue", p.totals.fulfilledSponsorshipRevenue],
                    ["Known Processing Costs", p.totals.knownProcessingCosts],
                    ["Known Other Provider Costs", p.totals.knownAdditionalProviderCosts],
                    ["After Known Provider Costs", p.totals.netAfterKnownProviderCosts]
                  ].map(([name, value]) => (
                    <div key={String(name)}>
                      <dt>{name}</dt>
                      <dd>{dollars(Number(value))}</dd>
                    </div>
                  ))}
                </dl>
                <p className="small muted">
                  Marketplace volume, platform revenue and known provider costs are separate. These
                  figures do not represent net business profit.
                </p>
              </>
            )}

            {tab === "orders" && (
              <>
                <div className="administration-orders-grid">
                  <section>
                    <form
                      className="administration-order-filters"
                      onSubmit={event => {
                        event.preventDefault();
                        filterOrders("q", search);
                      }}
                    >
                      <Field label="Search Orders">
                        <input
                          type="search"
                          value={search}
                          onChange={event => setSearch(event.target.value)}
                          placeholder="Order, buyer or product"
                          maxLength={120}
                        />
                      </Field>
                      <button className="button subtle" type="submit">
                        Search
                      </button>
                      <Field label="Order Status">
                        <select
                          value={params.get("status") || ""}
                          onChange={event => filterOrders("status", event.target.value)}
                        >
                          <option value="">All States</option>
                          {[
                            "pending",
                            "paid",
                            "failed",
                            "expired",
                            "refund-pending",
                            "partially-refunded",
                            "refunded",
                            "disputed"
                          ].map(status => (
                            <option key={status} value={status}>
                              {label(status)}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Created">
                        <select
                          value={params.get("days") || ""}
                          onChange={event => filterOrders("days", event.target.value)}
                        >
                          <option value="">All Dates</option>
                          <option value="7">Last 7 Days</option>
                          <option value="30">Last 30 Days</option>
                          <option value="90">Last 90 Days</option>
                          <option value="365">Last Year</option>
                        </select>
                      </Field>
                    </form>
                    <div className="administration-orders-table-wrap">
                      <table className="administration-orders-table">
                        <thead>
                          <tr>
                            <th>Order & Buyer</th>
                            <th>Item</th>
                            <th>Date</th>
                            <th>Total</th>
                            <th>State</th>
                          </tr>
                        </thead>
                        <tbody>
                          {p.orders.map(order => (
                            <tr
                              key={order.id}
                              className={selectedOrder?.id === order.id ? "is-selected" : ""}
                            >
                              <td>
                                <button
                                  type="button"
                                  className="administration-order-select"
                                  aria-pressed={selectedOrder?.id === order.id}
                                  onClick={() => {
                                    setSelectedOrder(order);
                                    setRefundRequestId(crypto.randomUUID());
                                    setReason("");
                                  }}
                                >
                                  <Avatar person={order.buyer} />
                                  <span>
                                    <strong>{order.buyer?.name || "Account"}</strong>
                                    <small>{order.id}</small>
                                  </span>
                                </button>
                              </td>
                              <td>{order.quote.title}</td>
                              <td>
                                <DateLabel value={order.createdAt} />
                              </td>
                              <td>{dollars(order.totalPaid || order.quote.total)}</td>
                              <td>
                                <Badge>{label(order.status)}</Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {!p.orders.length && (
                        <p className="admin-orders-empty">No orders match these filters.</p>
                      )}
                    </div>
                    {p.pages?.orders && (
                      <PageNavigation
                        {...p.pages.orders}
                        pending={state.loading}
                        onPage={selectPage}
                      />
                    )}
                  </section>
                  <div className="administration-orders-side">
                    {reviewPanel}
                    <h2>Refund Requests</h2>
                    {!p.refunds.length && <p>No requests.</p>}
                    {p.refunds.map(r => (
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
                                  typeof r.refundBefore === "number"
                                    ? r.reason
                                    : "Administrator approved the buyer request after reviewing delivery and access.",
                                  r.amount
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
                    {p.pages?.refunds && (
                      <PageNavigation
                        {...p.pages.refunds}
                        pending={state.loading}
                        onPage={selectPage}
                        label="Refund Request Pages"
                      />
                    )}
                  </div>
                </div>
              </>
            )}
            {tab === "credits" && (
              <form
                className="panel form-stack"
                onSubmit={e => {
                  e.preventDefault();
                  void task.run(async () => {
                    await expansionServices.administration.credits({
                      profileId,
                      amount,
                      reason
                    });
                    await state.refresh();
                    setReason("");
                  });
                }}
              >
                <h2>Project Bid Adjustment</h2>
                <Field label="Member">
                  <PersonSelect value={profileId} onChange={setProfileId} required />
                </Field>
                <Field label="Project Bids to Add or Remove">
                  <input
                    required
                    type="number"
                    step="1"
                    value={amount}
                    onChange={e => setAmount(Number(e.target.value))}
                  />
                </Field>
                <Field label="Reason" required>
                  <textarea
                    required
                    minLength={15}
                    value={reason}
                    onChange={e => setReason(e.target.value)}
                    rows={4}
                  />
                </Field>
                <button className="button" disabled={task.pending}>
                  Record Adjustment
                </button>
                <details>
                  <summary>Reverse a Project Bid Spend</summary>
                  <Field label="Spend Ledger ID">
                    <input value={spendId} onChange={e => setSpendId(e.target.value)} />
                  </Field>
                  <button
                    type="button"
                    className="button subtle"
                    disabled={task.pending || !spendId || reason.trim().length < 15}
                    onClick={() =>
                      void task.run(async () => {
                        await expansionServices.administration.reverse(spendId, reason);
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
                <Link className="text-link" to="/moderation/courses">
                  Course Reports
                </Link>
                {!p.reports.length && <p>No reports.</p>}
                {p.reports.map(r => (
                  <article className="record-row" key={r.id}>
                    <div>
                      <Link
                        to={
                          r.kind === "courses" || r.kind === "courseReviews"
                            ? `/moderation/courses/${encodeURIComponent(r.courseId || r.targetId)}?report=${encodeURIComponent(r.id)}`
                            : recordPath(r.kind, r.targetId)
                        }
                      >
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
                                "Reviewed the listing and dismissed this report."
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
                                "Listing hidden after reviewing the submitted report."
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
            {tab !== "orders" && p.pages && (
              <PageNavigation
                page={Math.max(1, Number(params.get("page")) || 1)}
                pageSize={25}
                total={Math.max(0, ...Object.values(p.pages).map(value => value.total))}
                pending={state.loading}
                onPage={selectPage}
              />
            )}
            <ErrorBox error={task.error} />
          </>
        )}
      </DataState>
      {["resources", "products", "inventory", "campaigns", "sponsorships"].includes(tab) && (
        <>
          {tab === "resources" && <ResourceBundles administrator />}
          <div className="actions">
            <Link className="button subtle" to={`/workspace/editor/${contentKind}/new`}>
              {contentKind === "partners" ? "Add Tool" : `Create ${label(contentKind)}`}
            </Link>
          </div>
          <DataState
            loading={content.loading}
            hasData={content.data !== undefined}
            error={content.error}
            retry={() => void content.refresh()}
          >
            {content.data &&
              (!content.data.items.length ? (
                <p>No entries to review.</p>
              ) : (
                content.data.items.map(r => (
                  <article className="record-row" key={r.id}>
                    <div>
                      <h2>
                        <Link to={recordPath(contentKind, r.id)}>{r.title}</Link>
                      </h2>
                      <p>{r.summary}</p>
                      <Badge>{label("status" in r ? r.status : "state" in r ? r.state : "")}</Badge>
                    </div>
                    <Link className="button subtle" to={recordPath(contentKind, r.id)}>
                      Review
                    </Link>
                  </article>
                ))
              ))}
            {content.data && (
              <PageNavigation {...content.data} pending={content.loading} onPage={selectPage} />
            )}
          </DataState>
        </>
      )}
    </PageFrame>
  );
}
