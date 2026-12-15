import { RatingStars } from "../components/StarRating";
import { SupportConversation } from "./FoundryConversation";
import { PageNavigation } from "../components/PageNavigation";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { useExpansion } from "../app/expansion";
import { useApp, usePerson, useTask } from "../app/state";
import { marketplaceServices as market } from "../services/marketplace";

import {
  readRefundIntent,
  saveRefundIntent,
  clearRefundIntent,
  definitiveRefundFailure,
  type RefundIntent
} from "../services/refundIntent";
import type { MarketOrder, MarketSupport } from "../domain/marketplace";
import {
  PageHead,
  Field,
  Badge,
  Empty,
  ErrorBox,
  DateLabel,
  Modal
} from "../components/ui";
import { DataState } from "../components/ExpansionUI";
import { marketLabel, money } from "../components/MarketplaceUI";
import { SectionLoader } from "../components/loading/Loaders";
import { supportContactEmail } from "../content/legal-contact";
import "./foundry-creator.css";
export function MarketplaceSupport() {
  const { application, toast } = useApp();
  const [requestPage, setRequestPage] = useState(1),
    [orderPage, setOrderPage] = useState(1);
  const person = usePerson()!,
    [params, setParams] = useSearchParams(),
    state = useExpansion(`market-support:${person.id}:${requestPage}`, () =>
      market.supportList({ page: requestPage, pageSize: 20 })
    ),
    config = useExpansion("market-support-config", () => market.configuration()),
    library = useExpansion(
      `support-library:${person.id}:${orderPage}`,
      () => market.library({ collection: "orders", page: orderPage, pageSize: 20 }),
      { enabled: !params.has("case") }
    ),
    task = useTask();
  const [productId, setProductId] = useState(params.get("product") || ""),
    [orderId, setOrderId] = useState(params.get("order") || ""),
    [kind, setKind] = useState<MarketSupport["kind"]>(
      (params.get("kind") as MarketSupport["kind"]) || "support"
    ),
    [subject, setSubject] = useState(""),
    [text, setText] = useState(""),
    [resolutionNote, setResolutionNote] = useState(""),
    [refund, setRefund] = useState<{ order: MarketOrder; ticketId?: string }>();
  const caseId = params.get("case"),
    caseState = useExpansion(`support-case:${person.id}:${caseId}`, () =>
      caseId ? market.support(caseId) : Promise.resolve(null)
    );
  const selected = caseState.data,
    [refundAmount, setRefundAmount] = useState<Record<string, string>>({}),
    [reason, setReason] = useState("");
  const [refundIntent, setRefundIntent] = useState<RefundIntent>(),
    [intentDurable, setIntentDurable] = useState(true);
  const refundScope = (orderId: string) => ({
    application,
    profileId: person.id,
    system: "marketplace" as const,
    orderId
  });
  useEffect(() => {
    setRefund(undefined);
    setRefundIntent(undefined);
    setReason("");
    setRefundAmount({});
  }, [application, person.id]);
  useEffect(() => setResolutionNote(""), [caseId]);
  const inspectedOrder = selected?.orderId || orderId || params.get("order");
  const currentOrder = useExpansion(`support-order:${person.id}:${inspectedOrder}`, () =>
    inspectedOrder ? market.order(inspectedOrder) : Promise.resolve(null)
  );
  const productContext = useExpansion(`support-product:${productId}`, () =>
    productId ? market.product(productId) : Promise.resolve(null)
  );

  const productChoices = new Map<string, string>([
    ...(library.data?.items.map(
      item => [item.product.id, item.product.title] as [string, string]
    ) || []),
    ...(library.data?.orders.flatMap(order =>
      order.lines.map(line => [line.productId, line.title] as [string, string])
    ) || []),
    ...(currentOrder.data?.lines.map(line => [line.productId, line.title] as [string, string]) ||
      []),
    ...(productContext.data
      ? [[productContext.data.product.id, productContext.data.product.title] as [string, string]]
      : [])
  ]);
  useEffect(() => {
    if (!productId && currentOrder.data?.lines[0])
      setProductId(currentOrder.data.lines[0].productId);
  }, [productId, currentOrder.data]);
  const canRefund =
    !!(currentOrder.data as (MarketOrder & { canRefund?: boolean }) | null)?.canRefund &&
    (currentOrder.data?.total ?? 0) > 0;
  return (
    <div className="market-support-page">
      <PageHead
        variant="operational"
        eyebrow="Marketplace"
        title="Product Support"
        actions={
          <Link className="button subtle" to="/workspace/library">
            Your Library
          </Link>
        }
      />
      <p className="small">For Foundry account, billing, or marketplace assistance, contact <a href={`mailto:${supportContactEmail}?subject=Marketplace%20Support`}>{supportContactEmail}</a>. Product-specific requests still start with the seller below.</p>
      <div className="market-support-layout">
        <aside className="panel">
          <h2>Requests</h2>
          <DataState
            loading={state.loading}
            hasData={state.data !== undefined}
            error={state.error}
            retry={() => void state.refresh()}
          >
            {state.data?.items.length ? (
              state.data.items.map(t => (
                <button
                  className={`market-thread-choice ${selected?.id === t.id ? "active" : ""}`}
                  aria-pressed={selected?.id === t.id}
                  key={t.id}
                  onClick={() => {
                    const next = new URLSearchParams(params);
                    next.set("case", t.id);
                    setParams(next);
                  }}
                >
                  <strong>{t.subject}</strong>
                  <Badge>{marketLabel(t.state)}</Badge>
                  <span className="small">
                    <DateLabel value={t.updatedAt} />
                  </span>
                </button>
              ))
            ) : (
              <p>No support requests yet.</p>
            )}
            {state.data && (
              <PageNavigation
                {...state.data}
                pending={state.loading}
                onPage={setRequestPage}
                label="Support Requests"
              />
            )}
          </DataState>
        </aside>
        <div>
          {caseId && (
            <DataState
              loading={caseState.loading}
              hasData={caseState.data !== undefined}
              error={caseState.error}
              retry={() => void caseState.refresh()}
            >
              {null}
            </DataState>
          )}
          {currentOrder.data && !selected && (
            <section className="panel">
              <h2>Order Review</h2>
              <p>
                {currentOrder.data.lines.map(l => l.title).join(", ")} ·{" "}
                {currentOrder.data.total > 0 ? money(currentOrder.data.total) : "Free"} ·{" "}
                {marketLabel(currentOrder.data.state)}
              </p>
              {canRefund && (
                <button
                  className="button subtle"
                  onClick={() => {
                    setReason("");
                    setRefundAmount({});
                    setRefund({ order: currentOrder.data! });
                  }}
                >
                  Review Refund
                </button>
              )}
              <ErrorBox error={currentOrder.error} />
            </section>
          )}
          {selected ? (
            <section className="panel">
              <div className="section-heading">
                <h2>{selected.subject}</h2>
                <Badge>{marketLabel(selected.state)}</Badge>
              </div>
              <p className="small">
                Case {selected.id} · {marketLabel(selected.kind)}
              </p>
              <Link className="text-link" to={`/marketplace/products/${selected.productId}`}>
                {selected.productTitle || "View Product"}
              </Link>
              {selected.reportedReview && (
                <section className="market-reported-review">
                  <h3>Reported Review</h3>
                  <p>
                    <RatingStars value={selected.reportedReview.rating} />
                  </p>
                  <blockquote className="preserve-lines">{selected.reportedReview.text}</blockquote>
                  <Link
                    className="text-link"
                    to={`/marketplace/products/${selected.productId}#review-${selected.reportedReview.id}`}
                  >
                    View Review
                  </Link>
                </section>
              )}
              {selected.deliveryProof && (
                <div className="info-box">
                  <p>
                    <strong>Cryptographic Delivery &amp; Playtime Proof</strong> ·{" "}
                    {selected.deliveryProof.channel === "glint"
                      ? `${Math.floor(selected.deliveryProof.meteredPlaySeconds / 60)}m metered playtime`
                      : selected.deliveryProof.bytesStreamed
                        ? `${selected.deliveryProof.downloadCount} R2 stream${selected.deliveryProof.downloadCount === 1 ? "" : "s"} recorded`
                        : "0 release bytes streamed from R2"}
                    {selected.deliveryProof.firstStreamedAt && (
                      <>
                        {" "}
                        · First accessed <DateLabel value={selected.deliveryProof.firstStreamedAt} />
                      </>
                    )}
                  </p>
                  <p className="small muted" style={{ wordBreak: "break-all" }}>
                    {selected.deliveryProof.reason} · Proof SHA-256: <code>{selected.deliveryProof.proofDigest}</code>
                  </p>
                </div>
              )}
              <SupportConversation key={selected.id} caseId={selected.id} />
              {selected.state !== "resolved" && (
                <Field
                  label="Resolution Note"
                  hint="Optional note saved when you mark this request resolved."
                >
                  <textarea
                    value={resolutionNote}
                    maxLength={2000}
                    disabled={task.pending}
                    onChange={e => setResolutionNote(e.target.value)}
                  />
                </Field>
              )}
              <div className="actions">
                {selected.buyerId === person.id &&
                  selected.state !== "escalated" &&
                  selected.state !== "resolved" && (
                    <button
                      className="text-link"
                      disabled={task.pending}
                      onClick={() =>
                        void task.run(async () => {
                          await market.escalate(selected.id);
                          await Promise.all([state.refresh(), caseState.refresh()]);
                        })
                      }
                    >
                      Escalate to Foundry
                    </button>
                  )}
                <button
                  className="text-link"
                  disabled={task.pending || selected.state === "resolved"}
                  onClick={() =>
                    void task.run(async () => {
                      await market.resolve(
                        selected.id,
                        resolutionNote.trim() ||
                          "Marked as resolved."
                      );
                      setResolutionNote("");
                      await Promise.all([state.refresh(), caseState.refresh()]);
                    })
                  }
                >
                  Mark Resolved
                </button>
                {canRefund &&
                  currentOrder.data &&
                  ["paid", "partially-refunded"].includes(currentOrder.data.state) && (
                    <button
                      className="button subtle"
                      onClick={() => {
                        const existing = readRefundIntent(refundScope(currentOrder.data!.id));
                        setRefundIntent(existing);
                        setIntentDurable(true);
                        setReason(existing?.reason || "");
                        setRefund({
                          order: currentOrder.data!,
                          ticketId: selected.id
                        });
                        setRefundAmount(
                          existing?.allocations
                            ? Object.fromEntries(
                                existing.allocations.map(row => [
                                  row.lineId,
                                  String(row.amount / 100)
                                ])
                              )
                            : Object.fromEntries(
                                currentOrder.data!.lines.map(l => [
                                  l.id,
                                  String((l.productAmount - l.refundedProduct) / 100)
                                ])
                              )
                        );
                      }}
                    >
                      Review Product Refund
                    </button>
                  )}
              </div>
              {selected.buyerId === person.id && selected.state === "open" && (
                <p className="small muted">
                  If the seller doesn't reply within 7 days, you can escalate your request to
                  Foundry. Fraud, safety, security, and rights reports go straight to Foundry.
                </p>
              )}
              {selected.decisions.map((d, i) => (
                <p className="small" key={i}>
                  {d.outcome}: {d.reason} · <DateLabel value={d.at} />
                </p>
              ))}
            </section>
          ) : state.data?.items.length ? (
            <Empty
              title="Select a Request or Contact a Seller"
              body="Contact the seller first for general product questions or issues. Escalated requests and safety or rights reports go to Foundry."
            />
          ) : null}
          {library.loading || (productId && productContext.loading) ? (
            <SectionLoader label="Loading product details…" />
          ) : library.error ||
            (productId && productContext.error && !productChoices.has(productId)) ? (
            <DataState
              loading={false}
              error={library.error || productContext.error}
              retry={() => {
                void library.refresh();
                void productContext.refresh();
              }}
            >
              {null}
            </DataState>
          ) : !productChoices.size && !productId ? (
            !selected && state.data?.items.length ? null : (
              <Empty
                title="Choose the Product You Need Help With"
                body="Open a product page for a pre-purchase question, or start from an order in your Library. Contact the seller first for product issues; fraud, safety, security, and rights reports go straight to Foundry."
                action={
                  <Link className="button" to="/marketplace">
                    Browse Products
                  </Link>
                }
              />
            )
          ) : (
            <form
              className="panel market-form"
              onSubmit={e => {
                e.preventDefault();
                void task.run(async () => {
                  const ticket = await market.createSupport({
                    productId,
                    orderId: orderId || undefined,
                    reviewId: params.get("review") || undefined,
                    kind,
                    subject,
                    text
                  });
                  setSubject("");
                  setText("");
                  setParams({ case: ticket.id });
                  await state.refresh();
                });
              }}
            >
              <h2>{kind === "refund" ? "Request a Refund" : "Contact Product Support"}</h2>
              <p className="small muted">
                Product questions go to the seller. If you don't get a reply within 7 days, you can
                escalate to Foundry. Fraud, safety, security, and rights reports go straight to
                Foundry.
              </p>
              <Field label="Product" required>
                <select value={productId} required onChange={e => setProductId(e.target.value)}>
                  <option value="">Choose a Product</option>
                  {productId && !productChoices.has(productId) && (
                    <option value={productId}>Selected Product</option>
                  )}
                  {[...productChoices].map(([id, title]) => (
                    <option value={id} key={id}>
                      {title}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Order">
                <select
                  value={orderId}
                  onChange={e => {
                    setOrderId(e.target.value);
                    const order = library.data?.orders.find(o => o.id === e.target.value);
                    if (order?.lines[0]) setProductId(order.lines[0].productId);
                  }}
                >
                  <option value="">No Order / Product Question</option>
                  {[
                    ...new Map(
                      [
                        ...(currentOrder.data ? [currentOrder.data] : []),
                        ...(library.data?.orders || [])
                      ].map(order => [order.id, order])
                    ).values()
                  ]
                    .filter(o => o.lines.length)
                    .map(o => (
                      <option value={o.id} key={o.id}>
                        {o.lines.map(l => l.title).join(", ")} · {money(o.total)}
                      </option>
                    ))}
                </select>
              </Field>
              <ErrorBox error={library.error} />
              {library.data?.pages?.orders && (
                <PageNavigation
                  {...library.data.pages.orders}
                  pending={library.loading}
                  onPage={setOrderPage}
                  label="Order Choices"
                />
              )}
              <Field label="Request Type">
                <select
                  value={kind}
                  onChange={e => setKind(e.target.value as MarketSupport["kind"])}
                >
                  {(params.get("review")
                    ? ["fraud", "safety", "security", "rights"]
                    : ["support", "refund", "fraud", "safety", "security", "rights", "rating"]
                  ).map(v => (
                    <option value={v} key={v}>
                      {marketLabel(v)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Subject" required>
                <input
                  value={subject}
                  minLength={5}
                  maxLength={160}
                  required
                  onChange={e => setSubject(e.target.value)}
                />
              </Field>
              <Field label="Details" required>
                <textarea
                  value={text}
                  minLength={10}
                  maxLength={10000}
                  required
                  rows={5}
                  onChange={e => setText(e.target.value)}
                />
              </Field>
              <button className="button" disabled={task.pending}>
                {"Submit Request"}
              </button>
            </form>
          )}
        </div>
      </div>
      <ErrorBox error={task.error} />
      {refund && (
        <Modal title="Review Product Refund" onClose={() => setRefund(undefined)} wide>
          <p>
            Enter the product amount to refund. Tax adjustments and a proportional share of the
            Foundry platform fee are calculated automatically. Payment processing fees may not be
            refunded.
          </p>
          {refund.order.lines.map(line => (
            <Field
              key={line.id}
              label={`${line.title} · Maximum ${money(line.productAmount - line.refundedProduct)}`}
            >
              <input
                type="number"
                min={0}
                max={(line.productAmount - line.refundedProduct) / 100}
                step="0.01"
                value={refundAmount[line.id] || ""}
                readOnly={!!refundIntent}
                onChange={e =>
                  setRefundAmount({
                    ...refundAmount,
                    [line.id]: e.target.value
                  })
                }
              />
            </Field>
          ))}
          <Field label="Refund Decision and Reason" required>
            <textarea
              value={reason}
              readOnly={!!refundIntent}
              minLength={10}
              required
              onChange={e => setReason(e.target.value)}
            />
          </Field>
          {!config.data?.paidAvailable && (
            <p className="info-box">Refunds are unavailable because the payment provider isn't configured.</p>
          )}
          <ErrorBox error={task.error} />
          {refundIntent && (
            <p role="status">
              Your refund amounts and reason are saved. Continuing will retry this refund without
              issuing a duplicate.
            </p>
          )}
          {!intentDurable && (
            <p role="alert">
              Browser session storage is disabled, so we didn't submit the refund to avoid
              duplicates. Enable session storage and try again. Your entries are still here.
            </p>
          )}
          <button
            className="button"
            disabled={task.pending || !config.data?.paidAvailable || reason.trim().length < 10}
            onClick={() =>
              void task.run(async () => {
                const input = refundIntent || {
                  requestId: crypto.randomUUID(),
                  ticketId: refund.ticketId,
                  reason,
                  allocations: refund.order.lines
                    .map(l => ({
                      lineId: l.id,
                      amount: Math.round(Number(refundAmount[l.id] || 0) * 100)
                    }))
                    .filter(a => a.amount > 0)
                };
                if (!saveRefundIntent(refundScope(refund.order.id), input)) {
                  setIntentDurable(false);
                  throw new Error(
                    "Couldn't save duplicate-protection data in this browser session, so no refund was sent. Enable session storage and try again."
                  );
                }
                setRefundIntent(input);
                setIntentDurable(true);
                try {
                  await market.refund(refund.order.id, {
                    ...input,
                    allocations: input.allocations!
                  });
                } catch (error) {
                  if (definitiveRefundFailure(error)) {
                    clearRefundIntent(refundScope(refund.order.id));
                    setRefundIntent(undefined);
                  }
                  throw error;
                }
                clearRefundIntent(refundScope(refund.order.id));
                setRefundIntent(undefined);
                toast(
                  "Refund submitted. It will finish once the payment provider confirms it."
                );
                setRefund(undefined);
                await state.refresh();
              })
            }
          >
            {refundIntent ? "Retry Refund" : "Submit Refund"}
          </button>
        </Modal>
      )}
    </div>
  );
}
