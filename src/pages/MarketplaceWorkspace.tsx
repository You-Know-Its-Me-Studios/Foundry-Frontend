import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { ShoppingBag } from "@phosphor-icons/react";
import { PageNavigation } from "../components/PageNavigation";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useExpansion } from "../app/expansion";
import { useApp, usePerson, useTask } from "../app/state";
import { marketplaceServices as market } from "../services/marketplace";
import { isDemoMode } from "../services/api";
import {
  readRefundIntent,
  saveRefundIntent,
  clearRefundIntent,
  definitiveRefundFailure,
  type RefundIntent,
} from "../services/refundIntent";
import type {
  MarketOrder,
  MarketSupport,
  MarketProduct,
} from "../domain/marketplace";
import {
  PageHead,
  Field,
  Badge,
  Empty,
  ErrorBox,
  Pending,
  DateLabel,
  Modal,
  Confirm,
} from "../components/ui";
import { DataState } from "../components/ExpansionUI";
import {
  MarketAccess,
  MarketCapability,
  MarketCard,
  MarketLinks,
  marketLabel,
  money,
  marketFileSize,
} from "../components/MarketplaceUI";
export function MarketplaceLibrary() {
  const [params, setParams] = useSearchParams();
  const collection =
      params.get("collection") ||
      (params.has("order") ? "orders" : "entitlements"),
    page = Math.max(1, Number(params.get("page")) || 1);
  const selectPage = (value: number) => {
    const next = new URLSearchParams(params);
    value > 1 ? next.set("page", String(value)) : next.delete("page");
    setParams(next);
  };
  const person = usePerson()!,
    state = useExpansion(
      `market-library:${person.id}:${collection}:${page}:${params.get("order") || ""}`,
      () =>
        market.library({
          collection,
          page,
          pageSize: 20,
          targetId: params.get("order") || undefined,
        }),
    ),
    config = useExpansion("market-library-config", () =>
      market.configuration(),
    ),
    task = useTask(),
    [access, setAccess] = useState<{
      file: { id: string; name: string; purpose: string };
      paid: boolean;
      kind: "download" | "play";
    }>(),
    [cancel, setCancel] = useState<string>();
  useEffect(() => {
    const order = params.get("order");
    if (order)
      void task.run(async () => {
        await market.reconcile(order);
        await state.refresh();
      });
  }, [params.get("order")]);
  return (
    <div className="commerce-library-page">
      <PageHead
        variant="operational"
        eyebrow="Marketplace"
        title="Your Library"
        actions={
          <Link className="button subtle" to="/marketplace">
            Browse Marketplace
          </Link>
        }
      />
      <nav className="tab-bar" aria-label="Library History">
        {[
          ["entitlements", "Products"],
          ["orders", "Orders & Preorders"],
          ["legacyOrders", "Earlier Purchases"],
        ].map(([key, title]) => (
          <button
            key={key}
            className={collection === key ? "active" : ""}
            aria-pressed={collection === key}
            onClick={() => {
              const next = new URLSearchParams(params);
              next.set("collection", key);
              next.delete("page");
              next.delete("order");
              setParams(next);
            }}
          >
            {title}
          </button>
        ))}
      </nav>
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && (
          <>
            {state.data.demo && (
              <p className="demo-note">Demo Purchases · No Real Payments</p>
            )}
            {collection === "entitlements" &&
              (!state.data.items.length ? (
                <Empty
                  icon="products"
                  title="No Products Acquired Yet"
                  body="Free claims and completed purchases appear here. Unfulfilled preorders stay in your order list."
                  action={
                    <Link className="button" to="/marketplace">
                      Explore Products
                    </Link>
                  }
                />
              ) : (
                <div className="market-library-grid">
                  {state.data.items.map((item) => (
                    <article
                      className="market-library-item commerce-library-card"
                      key={item.entitlement.id}
                    >
                      <div className="commerce-library-media">
                        {item.product.previews.find(
                          (preview) => preview.kind === "image",
                        ) ? (
                          <ResponsiveMedia
                            mediaId={item.product.previews.find(preview => preview.kind === "image")?.mediaId}
                            media={item.product.previews.find(preview => preview.kind === "image")?.media}
                            imageWidth={768}
                            sizes="(max-width: 760px) calc(100vw - 48px), 360px"
                            src={
                              item.product.previews.find(
                                (preview) => preview.kind === "image",
                              )!.url
                            }
                            alt={item.product.title}
                          />
                        ) : (
                          <ShoppingBag size={38} aria-hidden="true" />
                        )}
                      </div>
                      <div className="commerce-library-content">
                        <h2>
                          <Link to={`/marketplace/products/${item.product.id}`}>
                            {item.product.title}
                          </Link>
                        </h2>
                        <div className="commerce-library-status">
                          <Badge tone={item.available ? "active" : "neutral"}>
                            {item.available
                              ? "Available"
                              : item.entitlement.state === "revoked"
                                ? "Refunded Access"
                                : "Access Unavailable"}
                          </Badge>
                          <Badge>{item.entitlement.license.title}</Badge>
                        </div>
                        <p>
                          {item.release
                            ? `Latest Covered Version: ${item.release.version}`
                            : "No Covered Build Available"}
                        </p>
                        {item.entitlement.updatesUntil && (
                          <p>
                            Updates Through{" "}
                            <DateLabel value={item.entitlement.updatesUntil} />
                          </p>
                        )}
                        <details>
                          <summary>Purchased License & Rights</summary>
                          <p>{item.entitlement.license.text}</p>
                          <p>
                            {marketLabel(item.entitlement.updatePolicy.kind)}
                          </p>
                          <p>
                            Acquired{" "}
                            <DateLabel value={item.entitlement.acquiredAt} />
                          </p>
                        </details>
                        {item.available ? (
                          item.files.map((file) => (
                            <div className="market-file" key={file.id}>
                              <strong>{file.name}</strong>
                              <p className="small">
                                {file.platform} · {marketFileSize(file.size)}
                              </p>
                              <div className="actions">
                                <button
                                  className="button"
                                  disabled={
                                    !config.data?.deliveryAvailable ||
                                    !!config.error
                                  }
                                  onClick={() =>
                                    setAccess({
                                      file,
                                      paid: !!item.order?.productAmount,
                                      kind: "download",
                                    })
                                  }
                                >
                                  Download
                                </button>
                                {file.purpose === "browser" && (
                                  <button
                                    className="button"
                                    disabled={
                                      !config.data?.deliveryAvailable ||
                                      !!config.error
                                    }
                                    onClick={() =>
                                      setAccess({
                                        file,
                                        paid: !!item.order?.productAmount,
                                        kind: "play",
                                      })
                                    }
                                  >
                                    Play in Browser
                                  </button>
                                )}
                              </div>
                            </div>
                          ))
                        ) : (
                          <p>Contact support about unavailable access.</p>
                        )}
                        {item.available && (
                          <MarketCapability
                            kind="delivery"
                            available={config.data?.deliveryAvailable}
                            error={config.error}
                            retry={() => void config.refresh()}
                          />
                        )}
                        <Link
                          className="text-link"
                          to={`/workspace/marketplace-support?product=${item.product.id}&order=${item.entitlement.orderId}`}
                        >
                          Product Support
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              ))}
            {collection === "orders" && (
              <section className="market-section">
                <h2>Orders & Preorders</h2>
                {!state.data.orders.length && !state.data.selectedOrder ? (
                  <p>No orders yet.</p>
                ) : (
                  [
                    ...new Map(
                      [
                        ...(state.data.selectedOrder
                          ? [state.data.selectedOrder]
                          : []),
                        ...state.data.orders,
                      ].map((order) => [order.id, order]),
                    ).values(),
                  ].map((order) => (
                    <details
                      className="market-order"
                      key={order.id}
                      open={params.get("order") === order.id}
                    >
                      <summary>
                        {order.lines.map((l) => l.title).join(", ") ||
                          (order.kind === "seller-plan"
                            ? "Seller Subscription"
                            : "Extra Release Slots")}{" "}
                        · {money(order.total)} · {marketLabel(order.state)}
                      </summary>
                      <p>
                        Order {order.id} · <DateLabel value={order.createdAt} />
                      </p>
                      {order.kind === "preorder" && order.canCancel && (
                        <p className="info-box">
                          Cancellation is available before the full release. Any
                          payment already collected is refunded through the
                          recorded cancellation operation; an uncollected
                          commitment is voided.
                        </p>
                      )}
                      {order.cancellationStatus && (
                        <p role="status">
                          {order.cancellationStatus === "completed"
                            ? "Preorder cancellation completed."
                            : order.cancellationStatus === "failed"
                              ? "Preorder cancellation needs attention. Check the current order status before retrying."
                              : order.cancellationStatus === "refunding"
                                ? "Preorder cancellation recorded. Its refund is awaiting confirmation."
                                : "Preorder cancellation requested. Payment and cancellation are still being reconciled."}
                        </p>
                      )}
                      {order.error && (
                        <p className="error-box">{order.error}</p>
                      )}
                      {order.lines.map((line) => (
                        <section key={line.id}>
                          <h3>{line.title}</h3>
                          <p>{line.deliverables}</p>
                          <p>
                            {line.license.title} ·{" "}
                            {marketLabel(line.updatePolicy.kind)}
                          </p>
                          <details>
                            <summary>Accepted License</summary>
                            <p>{line.license.text}</p>
                          </details>
                          <details>
                            <summary>Accepted Refund Policy</summary>
                            <p>{line.refundPolicy.text}</p>
                          </details>
                          <p>
                            Product {money(line.productAmount)} · Tax{" "}
                            {money(line.tax)}
                            {line.refundedProduct > 0
                              ? ` · Refunded ${money(line.refundedProduct + line.refundedTax)}`
                              : ""}
                          </p>
                        </section>
                      ))}
                      {order.consent.preorder && (
                        <details>
                          <summary>Future-Charge Consent</summary>
                          <p>{order.consent.text}</p>
                          <p>
                            Accepted{" "}
                            <DateLabel value={order.consent.acceptedAt} />
                          </p>
                        </details>
                      )}
                      <div className="actions">
                        {["pending", "processing", "requires-action"].includes(
                          order.state,
                        ) && (
                          <button
                            className="button subtle"
                            disabled={task.pending}
                            onClick={() =>
                              void task.run(async () => {
                                const result = await market.retry(order.id);
                                if ("url" in result)
                                  window.location.assign(result.url);
                                else if (result.checkoutUrl)
                                  window.location.assign(result.checkoutUrl);
                                else await state.refresh();
                              })
                            }
                          >
                            {order.state === "requires-action"
                              ? "Update or Authenticate Payment"
                              : "Resume Order"}
                          </button>
                        )}
                        {order.kind === "preorder" && order.canCancel && (
                          <button
                            className="text-link"
                            onClick={() => setCancel(order.id)}
                          >
                            Cancel Preorder
                          </button>
                        )}
                        <button
                          className="text-link"
                          disabled={task.pending}
                          onClick={() =>
                            void task.run(async () => {
                              await market.reconcile(order.id);
                              await state.refresh();
                            })
                          }
                        >
                          Check Order Status
                        </button>
                        {order.receiptUrl && (
                          <a
                            className="text-link"
                            href={order.receiptUrl}
                            rel="noreferrer"
                            target="_blank"
                          >
                            Stripe Receipt
                          </a>
                        )}
                        {order.lines[0] && (
                          <Link
                            className="text-link"
                            to={`/workspace/marketplace-support?product=${order.lines[0].productId}&order=${order.id}`}
                          >
                            Support or Refund Request
                          </Link>
                        )}
                      </div>
                    </details>
                  ))
                )}
              </section>
            )}
            {collection === "legacyOrders" && (
              <section className="market-section">
                <h2>Earlier Product Purchases</h2>
                {state.data.legacyOrders.map((o) => (
                  <p key={o.id}>
                    <Link className="text-link" to={`/products/${o.targetId}`}>
                      {o.quote?.title || "Earlier Product"}
                    </Link>{" "}
                    · Existing Purchase Record
                  </p>
                ))}
              </section>
            )}
          </>
        )}
        {state.data?.pages?.[collection] && (
          <PageNavigation
            {...state.data.pages[collection]}
            pending={state.loading}
            onPage={selectPage}
          />
        )}
      </DataState>
      <div className="actions mt">
        <Link className="text-link" to="/workspace/saved?tab=products">
          Product Wishlist
        </Link>
        <Link className="text-link" to="/workspace/marketplace-support">
          Product Support
        </Link>
        <Link className="text-link" to="/workspace/notifications/preferences">
          Notification Preferences
        </Link>
      </div>
      <ErrorBox error={task.error} />
      {access && (
        <MarketAccess {...access} onClose={() => setAccess(undefined)} />
      )}{" "}
      {cancel && (
        <Confirm
          title="Cancel This Preorder?"
          body="Cancel this preorder before the full release. Foundry will void an uncollected commitment or request a refund for payment actually collected. Provider work can remain pending until confirmed."
          confirmLabel="Cancel Preorder"
          onClose={() => setCancel(undefined)}
          onConfirm={async () => {
            await market.cancelPreorder(cancel);
            await state.refresh();
          }}
        />
      )}
    </div>
  );
}
export function MarketplaceSupport() {
  const { application, toast } = useApp();
  const [requestPage, setRequestPage] = useState(1),
    [orderPage, setOrderPage] = useState(1);
  const person = usePerson()!,
    [params, setParams] = useSearchParams(),
    state = useExpansion(`market-support:${person.id}:${requestPage}`, () =>
      market.supportList({ page: requestPage, pageSize: 20 }),
    ),
    config = useExpansion("market-support-config", () =>
      market.configuration(),
    ),
    library = useExpansion(
      `support-library:${person.id}:${orderPage}`,
      () =>
        market.library({ collection: "orders", page: orderPage, pageSize: 20 }),
      { enabled: !params.has("case") },
    ),
    task = useTask();
  const [productId, setProductId] = useState(params.get("product") || ""),
    [orderId, setOrderId] = useState(params.get("order") || ""),
    [kind, setKind] = useState<MarketSupport["kind"]>(
      (params.get("kind") as MarketSupport["kind"]) || "support",
    ),
    [subject, setSubject] = useState(""),
    [text, setText] = useState(""),
    [resolutionNote, setResolutionNote] = useState(""),
    [refund, setRefund] = useState<{ order: MarketOrder; ticketId?: string }>();
  const caseId = params.get("case"),
    caseState = useExpansion(`support-case:${person.id}:${caseId}`, () =>
      caseId ? market.support(caseId) : Promise.resolve(null),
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
    orderId,
    showcase: isDemoMode,
  });
  useEffect(() => {
    setRefund(undefined);
    setRefundIntent(undefined);
    setReason("");
    setRefundAmount({});
  }, [application, person.id]);
  useEffect(() => setResolutionNote(""), [caseId]);
  const inspectedOrder = selected?.orderId || orderId || params.get("order");
  const currentOrder = useExpansion(
    `support-order:${person.id}:${inspectedOrder}`,
    () =>
      inspectedOrder ? market.order(inspectedOrder) : Promise.resolve(null),
  );
  const productContext = useExpansion(`support-product:${productId}`, () =>
    productId ? market.product(productId) : Promise.resolve(null),
  );
  const productChoices = new Map<string, string>([
    ...(library.data?.items.map(
      (item) => [item.product.id, item.product.title] as [string, string],
    ) || []),
    ...(library.data?.orders.flatMap((order) =>
      order.lines.map(
        (line) => [line.productId, line.title] as [string, string],
      ),
    ) || []),
    ...(currentOrder.data?.lines.map(
      (line) => [line.productId, line.title] as [string, string],
    ) || []),
    ...(productContext.data
      ? [
          [
            productContext.data.product.id,
            productContext.data.product.title,
          ] as [string, string],
        ]
      : []),
  ]);
  useEffect(() => {
    if (!productId && currentOrder.data?.lines[0])
      setProductId(currentOrder.data.lines[0].productId);
  }, [productId, currentOrder.data]);
  const canRefund = !!(
    currentOrder.data as (MarketOrder & { canRefund?: boolean }) | null
  )?.canRefund;
  return (
    <>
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
              state.data.items.map((t) => (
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
                {currentOrder.data.lines.map((l) => l.title).join(", ")} ·{" "}
                {money(currentOrder.data.total)} ·{" "}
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
              <Link
                className="text-link"
                to={`/marketplace/products/${selected.productId}`}
              >
                {selected.productTitle || "View Product"}
              </Link>
              {selected.reportedReview && (
                <details>
                  <summary>Reported Review</summary>
                  <p>{selected.reportedReview.rating} of 5 Stars</p>
                  <blockquote className="preserve-lines">
                    {selected.reportedReview.text}
                  </blockquote>
                  <Link
                    className="text-link"
                    to={`/marketplace/products/${selected.productId}#review-${selected.reportedReview.id}`}
                  >
                    View Review
                  </Link>
                </details>
              )}
              <p>
                <Link
                  className="button subtle"
                  to={`/alloy/messages/support-${encodeURIComponent(selected.id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open Support Conversation in Alloy (Opens in a New Tab)"
                >
                  Open Conversation in Alloy
                </Link>
              </p>
              {selected.state !== "resolved" && (
                <Field
                  label="Resolution Note"
                  hint="Optional note saved when you mark this request resolved."
                >
                  <textarea
                    value={resolutionNote}
                    maxLength={2000}
                    disabled={task.pending}
                    onChange={(e) => setResolutionNote(e.target.value)}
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
                          await Promise.all([
                            state.refresh(),
                            caseState.refresh(),
                          ]);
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
                          "The requester or support team marked this request resolved.",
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
                  ["paid", "partially-refunded"].includes(
                    currentOrder.data.state,
                  ) && (
                    <button
                      className="button subtle"
                      onClick={() => {
                        const existing = readRefundIntent(
                          refundScope(currentOrder.data!.id),
                        );
                        setRefundIntent(existing);
                        setIntentDurable(true);
                        setReason(existing?.reason || "");
                        setRefund({
                          order: currentOrder.data!,
                          ticketId: selected.id,
                        });
                        setRefundAmount(
                          existing?.allocations
                            ? Object.fromEntries(
                                existing.allocations.map((row) => [
                                  row.lineId,
                                  String(row.amount / 100),
                                ]),
                              )
                            : Object.fromEntries(
                                currentOrder.data!.lines.map((l) => [
                                  l.id,
                                  String(
                                    (l.productAmount - l.refundedProduct) / 100,
                                  ),
                                ]),
                              ),
                        );
                      }}
                    >
                      Review Product Refund
                    </button>
                  )}
              </div>
              {selected.buyerId === person.id && selected.state === "open" && (
                <p className="small muted">
                  Unanswered ordinary requests can escalate after seven calendar
                  days. Fraud, safety, security and rights reports can reach
                  Foundry immediately.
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
              body="Start with the seller for ordinary product issues. Foundry receives escalated and direct safety or rights reports."
            />
          ) : null}
          {library.loading || (productId && productContext.loading) ? (
            <Pending label="Loading Product Context…" />
          ) : library.error ||
            (productId &&
              productContext.error &&
              !productChoices.has(productId)) ? (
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
                body="Open a product for a pre-purchase question, or start from an order in your Library. Start with the seller for ordinary product issues; Foundry receives escalated and direct fraud, safety, security or rights reports."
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
              onSubmit={(e) => {
                e.preventDefault();
                void task.run(async () => {
                  const ticket = await market.createSupport({
                    productId,
                    orderId: orderId || undefined,
                    reviewId: params.get("review") || undefined,
                    kind,
                    subject,
                    text,
                  });
                  setSubject("");
                  setText("");
                  setParams({ case: ticket.id });
                  await state.refresh();
                });
              }}
            >
              <h2>
                {kind === "refund"
                  ? "Request a Refund"
                  : "Contact Product Support"}
              </h2>
              <p className="small muted">
                Product questions go to the seller. Unanswered support requests
                can be escalated after seven calendar days; fraud, safety,
                security and rights reports go directly to Foundry.
              </p>
              <Field label="Product" required>
                <select
                  value={productId}
                  required
                  onChange={(e) => setProductId(e.target.value)}
                >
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
                  onChange={(e) => {
                    setOrderId(e.target.value);
                    const order = library.data?.orders.find(
                      (o) => o.id === e.target.value,
                    );
                    if (order?.lines[0]) setProductId(order.lines[0].productId);
                  }}
                >
                  <option value="">No Order / Product Question</option>
                  {[
                    ...new Map(
                      [
                        ...(currentOrder.data ? [currentOrder.data] : []),
                        ...(library.data?.orders || []),
                      ].map((order) => [order.id, order]),
                    ).values(),
                  ]
                    .filter((o) => o.lines.length)
                    .map((o) => (
                      <option value={o.id} key={o.id}>
                        {o.lines.map((l) => l.title).join(", ")} ·{" "}
                        {money(o.total)}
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
                  onChange={(e) =>
                    setKind(e.target.value as MarketSupport["kind"])
                  }
                >
                  {(params.get("review")
                    ? ["fraud", "safety", "security", "rights"]
                    : [
                        "support",
                        "refund",
                        "fraud",
                        "safety",
                        "security",
                        "rights",
                      ]
                  ).map((v) => (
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
                  onChange={(e) => setSubject(e.target.value)}
                />
              </Field>
              <Field label="Details" required>
                <textarea
                  value={text}
                  minLength={10}
                  maxLength={10000}
                  required
                  rows={5}
                  onChange={(e) => setText(e.target.value)}
                />
              </Field>
              <button className="button" disabled={task.pending}>
                {task.pending ? <Pending /> : "Submit Request"}
              </button>
            </form>
          )}
        </div>
      </div>
      <ErrorBox error={task.error} />
      {refund && (
        <Modal
          title="Review Product Refund"
          onClose={() => setRefund(undefined)}
          wide
        >
          <p>
            Choose product amounts. The server adds the corresponding tax
            adjustment and returns Foundry commission proportionally. Processing
            fees may not be returned.
          </p>
          {refund.order.lines.map((line) => (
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
                onChange={(e) =>
                  setRefundAmount({
                    ...refundAmount,
                    [line.id]: e.target.value,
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
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          {!config.data?.paidAvailable && (
            <p className="info-box">
              Refund execution requires the configured payment provider.
            </p>
          )}
          <ErrorBox error={task.error} />
          {refundIntent && (
            <p role="status">
              This refund's identity, amounts and reason are preserved.
              Continuing resumes this same operation rather than creating
              another refund.
            </p>
          )}
          {!intentDurable && (
            <p role="alert">
              Browser session storage is unavailable. The refund has not been
              submitted because its retry identity could not be preserved. Your
              edits are still here.
            </p>
          )}
          <button
            className="button"
            disabled={
              task.pending ||
              !config.data?.paidAvailable ||
              reason.trim().length < 10
            }
            onClick={() =>
              void task.run(async () => {
                const input = refundIntent || {
                  requestId: crypto.randomUUID(),
                  ticketId: refund.ticketId,
                  reason,
                  allocations: refund.order.lines
                    .map((l) => ({
                      lineId: l.id,
                      amount: Math.round(Number(refundAmount[l.id] || 0) * 100),
                    }))
                    .filter((a) => a.amount > 0),
                };
                if (!saveRefundIntent(refundScope(refund.order.id), input)) {
                  setIntentDurable(false);
                  throw new Error(
                    "The retry identity could not be stored in this browser session. No refund request was sent. Allow session storage and retry.",
                  );
                }
                setRefundIntent(input);
                setIntentDurable(true);
                try {
                  await market.refund(refund.order.id, {
                    ...input,
                    allocations: input.allocations!,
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
                  "Refund operation recorded. Its status remains subject to provider confirmation.",
                );
                setRefund(undefined);
                await state.refresh();
              })
            }
          >
            {refundIntent
              ? "Continue This Refund Operation"
              : "Request Provider Refund"}
          </button>
        </Modal>
      )}
    </>
  );
}
export function MarketplaceAdministration() {
  const [params, setParams] = useSearchParams();
  const collection = params.get("collection") || "products",
    page = Math.max(1, Number(params.get("page")) || 1);
  const selectPage = (value: number) => {
    const next = new URLSearchParams(params);
    value > 1 ? next.set("page", String(value)) : next.delete("page");
    setParams(next);
  };
  const [productPage, setProductPage] = useState(1);
  const productChoices = useExpansion(
    `market-administration-products:${productPage}`,
    () =>
      market.administration({
        collection: "products",
        page: productPage,
        pageSize: 20,
      }),
    { enabled: collection === "limits" },
  );
  const state = useExpansion(
      `market-administration:${collection}:${page}`,
      () => market.administration({ collection, page, pageSize: 20 }),
    ),
    task = useTask(),
    [moderation, setModeration] = useState<{
      target: "product" | "store" | "review";
      id: string;
      action: "hide" | "restore";
    }>(),
    [reason, setReason] = useState(""),
    [limitId, setLimitId] = useState(""),
    [gb, setGb] = useState(10),
    [limitReason, setLimitReason] = useState(""),
    [policy, setPolicy] = useState({
      kind: "license" as "license" | "refund",
      templateId: "code-commercial",
      version: "1.1",
      title: "",
      text: "",
      reason: "",
    });
  return (
    <div className="container section market-page">
      <PageHead
        variant="operational"
        eyebrow="Administration"
        title="Marketplace Administration"
        actions={
          <>
            <Link className="button subtle" to="/administration">
              Foundry Administration
            </Link>
            <button
              className="button subtle"
              disabled={task.pending}
              onClick={() =>
                void task.run(async () => {
                  await market.runJobs();
                  await state.refresh();
                })
              }
            >
              Run Reconciliation
            </button>
          </>
        }
      />
      <nav
        className="tab-bar wrapped-tabs"
        aria-label="Marketplace Administration"
      >
        {[
          "products",
          "stores",
          "reports",
          "orders",
          "refunds",
          "limits",
          "jobs",
          "policies",
          "reviews",
          "audit",
        ].map((key) => (
          <button
            key={key}
            className={collection === key ? "active" : ""}
            aria-pressed={collection === key}
            onClick={() => setParams({ collection: key })}
          >
            {marketLabel(key)}
          </button>
        ))}
      </nav>
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && (
          <>
            <section className="panel">
              <h2>Actual Marketplace Activity</h2>
              <dl className="market-metrics">
                {Object.entries(state.data.statistics)
                  .filter(
                    ([key]) =>
                      !["currency", "demoExcluded", "netProfit"].includes(key),
                  )
                  .map(([key, value]) => (
                    <div key={key}>
                      <dt>
                        {
                          {
                            paidProductVolume: "Paid Product Volume",
                            taxCollected: "Tax Collected",
                            refunds: "Refunds",
                            platformFees: "Foundry Fees",
                            processingCosts: "Processing Costs",
                            sellerProceeds: "Seller Proceeds",
                          }[key]
                        }
                      </dt>
                      <dd>{money(value as number)}</dd>
                    </div>
                  ))}
              </dl>
              <p className="small muted">
                Demo activity is excluded. Gross product volume and platform
                fees are not net profit.
              </p>
            </section>
            {collection === "products" && (
              <section className="panel">
                <h2>Products</h2>
                {!state.data.products.length ? (
                  <p>No Marketplace products.</p>
                ) : (
                  state.data.products.map((p) => (
                    <div className="setting-row" key={p.id}>
                      <Link
                        className="text-link"
                        to={`/marketplace/products/${p.id}`}
                      >
                        {p.title}
                      </Link>
                      <Badge>{marketLabel(p.state)}</Badge>
                      <button
                        className="text-link"
                        onClick={() => {
                          setReason("");
                          setModeration({
                            target: "product",
                            id: p.id,
                            action: p.state === "hidden" ? "restore" : "hide",
                          });
                        }}
                      >
                        {p.state === "hidden"
                          ? "Restore to Delisted"
                          : "Remove for Review"}
                      </button>
                    </div>
                  ))
                )}
              </section>
            )}
            {collection === "stores" && (
              <section className="panel">
                <h2>Storefronts</h2>
                {state.data.stores.map((s) => (
                  <div className="setting-row" key={s.id}>
                    <Link className="text-link" to={`/stores/${s.id}`}>
                      {s.name}
                    </Link>
                    <Badge>{marketLabel(s.state)}</Badge>
                    <button
                      className="text-link"
                      onClick={() => {
                        setReason("");
                        setModeration({
                          target: "store",
                          id: s.id,
                          action: s.state === "suspended" ? "restore" : "hide",
                        });
                      }}
                    >
                      {s.state === "suspended"
                        ? "Restore Storefront"
                        : "Suspend Storefront"}
                    </button>
                  </div>
                ))}
              </section>
            )}
            {collection === "reports" && (
              <section className="panel">
                <h2>Escalated Support & Reports</h2>
                {state.data.reports.length ? (
                  state.data.reports.map((t) => (
                    <div className="setting-row" key={t.id}>
                      <Link
                        className="text-link"
                        to={`/workspace/marketplace-support?case=${t.id}`}
                      >
                        {t.subject}
                      </Link>
                      <Badge>{marketLabel(t.kind)}</Badge>
                    </div>
                  ))
                ) : (
                  <p>No escalated cases.</p>
                )}
              </section>
            )}
            {["orders", "refunds"].includes(collection) && (
              <section className="panel">
                <h2>Orders & Refunds</h2>
                {state.data.orders.length ? (
                  state.data.orders.map((o) => (
                    <details key={o.id}>
                      <summary>
                        {o.id} · {money(o.total)} · {marketLabel(o.state)}
                      </summary>
                      <p>{o.lines.map((l) => l.title).join(", ")}</p>
                      <p>
                        Recorded Commission: {money(o.commission)} · Refunded:{" "}
                        {money(o.amountRefunded)}
                      </p>
                      <Link
                        className="text-link"
                        to={`/workspace/marketplace-support?order=${o.id}`}
                      >
                        Investigate Order
                      </Link>
                    </details>
                  ))
                ) : collection === "orders" ? (
                  <p>No Marketplace orders.</p>
                ) : null}
                {state.data.refunds.map((r) => (
                  <p key={r.id}>
                    Refund {r.id}: {marketLabel(r.state)} · {money(r.amount)} ·
                    Commission {marketLabel(r.commissionState || "pending")}
                  </p>
                ))}
              </section>
            )}
            {collection === "limits" && (
              <section className="panel market-form">
                <h2>Download Limit Exception</h2>
                <form
                  className="form-stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void task.run(async () => {
                      await market.limit(
                        limitId,
                        Math.round(gb * 1000 ** 3),
                        limitReason,
                      );
                      await state.refresh();
                    });
                  }}
                >
                  <Field label="Product" required>
                    <select
                      value={limitId}
                      required
                      onChange={(e) => setLimitId(e.target.value)}
                    >
                      <option value="">Choose Product</option>
                      {productChoices.data?.products.map((p) => (
                        <option value={p.id} key={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <ErrorBox error={productChoices.error} />
                  {productChoices.data?.pages?.products && (
                    <PageNavigation
                      {...productChoices.data.pages.products}
                      pending={productChoices.loading}
                      onPage={setProductPage}
                      label="Product Choices"
                    />
                  )}
                  <Field label="Total Release Limit (GB)">
                    <input
                      type="number"
                      min={5}
                      max={100}
                      value={gb}
                      onChange={(e) => setGb(Number(e.target.value))}
                    />
                  </Field>
                  <Field label="Reason" required>
                    <textarea
                      value={limitReason}
                      minLength={10}
                      required
                      onChange={(e) => setLimitReason(e.target.value)}
                    />
                  </Field>
                  <button className="button subtle" disabled={task.pending}>
                    Approve Limit Exception
                  </button>
                </form>
              </section>
            )}
            {collection === "jobs" && (
              <section className="panel">
                <h2>Background Work</h2>
                {state.data.jobs.length ? (
                  state.data.jobs.map((job) => (
                    <div className="market-job" key={job.id}>
                      <strong>{job.kind}</strong>
                      <Badge>{marketLabel(job.state)}</Badge>
                      <p>{job.error || "Queued work"}</p>
                    </div>
                  ))
                ) : (
                  <p>No pending Marketplace work.</p>
                )}
              </section>
            )}
            {collection === "policies" && (
              <section className="panel">
                <h2>Published Policy Templates</h2>
                <details>
                  <summary>Publish a New Policy Version</summary>
                  <form
                    className="market-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void task.run(async () => {
                        await market.publishPolicy(policy);
                        await state.refresh();
                      });
                    }}
                  >
                    <Field label="Policy Type">
                      <select
                        value={policy.kind}
                        onChange={(e) =>
                          setPolicy({
                            ...policy,
                            kind: e.target.value as "license" | "refund",
                            templateId:
                              e.target.value === "license"
                                ? "code-commercial"
                                : "before-access",
                          })
                        }
                      >
                        <option value="license">License</option>
                        <option value="refund">Refund</option>
                      </select>
                    </Field>
                    <Field label="Template Family">
                      <select
                        value={policy.templateId}
                        onChange={(e) =>
                          setPolicy({ ...policy, templateId: e.target.value })
                        }
                      >
                        {(policy.kind === "license"
                          ? state.data.configuration.licenses.map((p) => ({
                              id: p.id,
                              title: p.title,
                            }))
                          : state.data.configuration.refunds.map((p) => ({
                              id: p.id.split(":")[0],
                              title: p.title,
                            }))
                        )
                          .filter(
                            (v, i, a) =>
                              a.findIndex((t) => t.id === v.id) === i,
                          )
                          .map((p) => (
                            <option value={p.id} key={p.id}>
                              {p.title}
                            </option>
                          ))}
                      </select>
                    </Field>
                    <Field label="New Version">
                      <input
                        required
                        pattern="[0-9]+\.[0-9]+"
                        value={policy.version}
                        onChange={(e) =>
                          setPolicy({ ...policy, version: e.target.value })
                        }
                      />
                    </Field>
                    <Field label="Title">
                      <input
                        required
                        minLength={5}
                        value={policy.title}
                        onChange={(e) =>
                          setPolicy({ ...policy, title: e.target.value })
                        }
                      />
                    </Field>
                    <Field label="Exact Policy Text">
                      <textarea
                        required
                        minLength={200}
                        rows={10}
                        value={policy.text}
                        onChange={(e) =>
                          setPolicy({ ...policy, text: e.target.value })
                        }
                      />
                    </Field>
                    <Field label="Reason">
                      <textarea
                        required
                        minLength={10}
                        value={policy.reason}
                        onChange={(e) =>
                          setPolicy({ ...policy, reason: e.target.value })
                        }
                      />
                    </Field>
                    <p className="small">
                      Published versions and existing purchase rights remain
                      unchanged.
                    </p>
                    <button className="button subtle" disabled={task.pending}>
                      Publish Policy Version
                    </button>
                  </form>
                </details>
                {state.data.policies.map((p) => (
                  <details key={p.id}>
                    <summary>
                      {p.title} · Version {p.version}
                    </summary>
                    {p.text ? (
                      <p>{p.text}</p>
                    ) : (
                      p.sections?.map((s: any) => (
                        <section key={s.title}>
                          <h3>{s.title}</h3>
                          <p>{s.text}</p>
                        </section>
                      ))
                    )}
                  </details>
                ))}
              </section>
            )}
            {collection === "reviews" && (
              <section className="panel">
                <h2>Product Reviews</h2>
                {state.data.reviews.length ? (
                  state.data.reviews.map((r) => (
                    <article className="market-review" key={r.id}>
                      <strong>
                        {r.authorName} · {r.rating} / 5
                      </strong>
                      <Badge>{marketLabel(r.state)}</Badge>
                      <p>{r.text}</p>
                      <div className="actions">
                        <Link
                          className="text-link"
                          to={`/marketplace/products/${r.productId}`}
                        >
                          View Product
                        </Link>
                        <button
                          className="text-link"
                          onClick={() => {
                            setReason("");
                            setModeration({
                              target: "review",
                              id: r.id,
                              action: r.state === "hidden" ? "restore" : "hide",
                            });
                          }}
                        >
                          {r.state === "hidden"
                            ? "Restore Review"
                            : "Hide Review"}
                        </button>
                      </div>
                    </article>
                  ))
                ) : (
                  <p>No product reviews submitted.</p>
                )}
              </section>
            )}
            {collection === "audit" && (
              <section className="panel">
                <h2>Audit Trail</h2>
                {state.data.audit.map((a) => (
                  <p className="small" key={a.id}>
                    {a.action} · {a.targetId} · <DateLabel value={a.at} />
                  </p>
                ))}
              </section>
            )}
          </>
        )}
        {state.data?.pages?.[collection] && (
          <PageNavigation
            {...state.data.pages[collection]}
            pending={state.loading}
            onPage={selectPage}
          />
        )}
      </DataState>
      <ErrorBox error={task.error} />
      {moderation && (
        <Modal
          title="Record Moderation Decision"
          onClose={() => setModeration(undefined)}
        >
          <p>
            {moderation.action === "hide"
              ? "New access stops; affected rights and uncharged commitments are handled explicitly."
              : "A product returns to Delisted. Existing valid purchases regain access after this review; new acquisitions remain closed."}
          </p>
          <Field label="Reason" required>
            <textarea
              value={reason}
              minLength={10}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          <ErrorBox error={task.error} />
          <button
            className="button"
            disabled={task.pending || reason.trim().length < 10}
            onClick={() =>
              void task.run(async () => {
                await market.moderate(
                  moderation.target,
                  moderation.id,
                  moderation.action,
                  reason,
                );
                setModeration(undefined);
                await state.refresh();
              })
            }
          >
            Apply Decision
          </button>
        </Modal>
      )}
    </div>
  );
}
