import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { ShoppingBag } from "@phosphor-icons/react";
import { PageNavigation } from "../components/PageNavigation";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { useExpansion } from "../app/expansion";
import { usePerson, useTask } from "../app/state";
import { marketplaceServices as market } from "../services/marketplace";
import { PageHead, Badge, Empty, ErrorBox, DateLabel, Confirm } from "../components/ui";
import { DataState } from "../components/ExpansionUI";
import { PackageExplorer } from "../components/PackageExplorer";
import { supportContactEmail } from "../content/legal-contact";
import { TeamLibraryInfo } from "../components/TeamLicense";
import {
  MarketAccess,
  MarketCapability,
  marketLabel,
  money,
  marketFileSize
} from "../components/MarketplaceUI";
export function MarketplaceLibrary() {
  const [params, setParams] = useSearchParams();
  const orderId = params.get("order") || undefined;
  // A finished checkout (?order=) lands on Products so the buyer can download at once.
  const collection = params.get("collection") || "entitlements",
    page = Math.max(1, Number(params.get("page")) || 1);
  const selectPage = (value: number) => {
    const next = new URLSearchParams(params);
    value > 1 ? next.set("page", String(value)) : next.delete("page");
    setParams(next);
  };
  const person = usePerson()!,
    state = useExpansion(`market-library:${person.id}:${collection}:${page}:${orderId || ""}`, () =>
      market.library({
        collection,
        page,
        pageSize: 20,
        targetId: orderId
      })
    ),
    config = useExpansion("market-library-config", () => market.configuration()),
    task = useTask(),
    [access, setAccess] = useState<{
      file: { id: string; name: string; purpose: string };
      paid: boolean;
      kind: "download" | "play";
    }>(),
    [cancel, setCancel] = useState<string>(),
    [explore, setExplore] = useState<{ file: { id: string; name: string; purpose: string }; paid: boolean }>();
  const refresh = useRef(state.refresh),
    runTask = useRef(task.run);
  refresh.current = state.refresh;
  runTask.current = task.run;
  useEffect(() => {
    if (orderId)
      void runTask.current(async () => {
        await market.reconcile(orderId);
        await refresh.current();
      });
  }, [orderId]);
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
          ["legacyOrders", "Earlier Purchases"]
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
                  {state.data.items.map(item => {
                    const imagePreview = item.product.previews.find(
                      preview => preview.kind === "image"
                    );
                    return (
                      <article
                        className="market-library-item commerce-library-card"
                        key={item.entitlement.id}
                      >
                        <div className="commerce-library-overview">
                          <div className="commerce-library-media">
                            {imagePreview ? (
                              <ResponsiveMedia
                                mediaId={imagePreview.mediaId}
                                media={imagePreview.media}
                                imageWidth={768}
                                sizes="(max-width: 600px) calc(100vw - 64px), (max-width: 760px) 144px, 168px"
                                src={imagePreview.url}
                                alt={item.product.title}
                              />
                            ) : (
                              <ShoppingBag size={38} aria-hidden="true" />
                            )}
                          </div>
                          <div className="commerce-library-summary">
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
                                Updates Through <DateLabel value={item.entitlement.updatesUntil} />
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="commerce-library-content">
                          <details>
                            <summary>Purchased License & Rights</summary>
                            <p>{item.entitlement.license.text}</p>
                            <p>{marketLabel(item.entitlement.updatePolicy.kind)}</p>
                            <p>
                              Acquired <DateLabel value={item.entitlement.acquiredAt} />
                            </p>
                          </details>
                          {item.team && (
                            <TeamLibraryInfo
                              entitlementId={item.entitlement.id}
                              team={item.team}
                              onChanged={() => void state.refresh()}
                            />
                          )}
                          {item.available ? (
                            item.files.map(file => (
                              <div className="market-file" key={file.id}>
                                <strong>{file.name}</strong>
                                <p className="small">
                                  {file.platform} · {marketFileSize(file.size)}
                                </p>
                                <div className="actions">
                                  <button
                                    className="button"
                                    disabled={!config.data?.deliveryAvailable || !!config.error}
                                    onClick={() =>
                                      setAccess({
                                        file,
                                        paid: item.team ? item.team.paid : !!item.order?.productAmount,
                                        kind: "download"
                                      })
                                    }
                                  >
                                    Download
                                  </button>
                                  {file.explorable && (
                                    <button
                                      className="button subtle"
                                      onClick={() => setExplore({ file, paid: item.team ? item.team.paid : !!item.order?.productAmount })}
                                    >
                                      Explore Contents
                                    </button>
                                  )}
                                  {file.purpose === "browser" && (
                                    <button
                                      className="button"
                                      disabled={!config.data?.deliveryAvailable || !!config.error}
                                      onClick={() =>
                                        setAccess({
                                          file,
                                          paid: item.team ? item.team.paid : !!item.order?.productAmount,
                                          kind: "play"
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
                            <p>Contact <a href={`mailto:${supportContactEmail}?subject=Marketplace%20Access`}>{supportContactEmail}</a> about unavailable access.</p>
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
                    );
                  })}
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
                        ...(state.data.selectedOrder ? [state.data.selectedOrder] : []),
                        ...state.data.orders
                      ].map(order => [order.id, order])
                    ).values()
                  ].map(order => (
                    <details
                      className="market-order"
                      key={order.id}
                      open={params.get("order") === order.id}
                    >
                      <summary>
                        {order.lines.map(l => l.title).join(", ") || "Marketplace Order"} ·{" "}
                        {money(order.total)} · {marketLabel(order.state)}
                      </summary>
                      <p>
                        Order {order.id} · <DateLabel value={order.createdAt} />
                      </p>
                      {order.kind === "preorder" && order.canCancel && (
                        <p className="info-box">
                          Cancellation is available before the full release. Any payment already
                          collected is refunded through the recorded cancellation operation; an
                          uncollected commitment is voided.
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
                      {order.error && <p className="error-box">{order.error}</p>}
                      {order.lines.map(line => (
                        <section key={line.id}>
                          <h3>{line.title}</h3>
                          <p>{line.deliverables}</p>
                          <p>
                            {line.license.title} · {marketLabel(line.updatePolicy.kind)}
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
                            Product {money(line.productAmount)} · Tax {money(line.tax)}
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
                            Accepted <DateLabel value={order.consent.acceptedAt} />
                          </p>
                        </details>
                      )}
                      <div className="actions">
                        {["pending", "processing", "requires-action"].includes(order.state) && (
                          <button
                            className="button subtle"
                            disabled={task.pending}
                            onClick={() =>
                              void task.run(async () => {
                                const result = await market.retry(order.id);
                                if ("url" in result) window.location.assign(result.url);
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
                          <button className="text-link" onClick={() => setCancel(order.id)}>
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
                {state.data.legacyOrders.map(o => (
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
      {access && <MarketAccess {...access} onClose={() => setAccess(undefined)} />}{" "}
      {explore && (
        <PackageExplorer
          file={explore.file}
          paid={explore.paid}
          onClose={() => setExplore(undefined)}
          onDownload={
            config.data?.deliveryAvailable && !config.error
              ? () => {
                  setAccess({ ...explore, kind: "download" });
                  setExplore(undefined);
                }
              : undefined
          }
        />
      )}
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
