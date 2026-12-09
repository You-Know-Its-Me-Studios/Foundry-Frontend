import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { ArrowUpRight, BookmarkSimple, File, GameController, GraduationCap, ShoppingBag } from "@/components/icons";
import { SurfaceHubBar } from "../components/SurfaceHubBar";
import { glintUrl } from "../domain/origins";
import { glintApi, priceLabel } from "../glint/api";
import { PageNavigation } from "../components/PageNavigation";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { useExpansion } from "../app/expansion";
import { usePerson, useTask } from "../app/state";
import { request } from "../services/api";
import { marketplaceServices as market } from "../services/marketplace";
import { CopyTextButton } from "../components/PresenceHubBar";
import { PageHead, Badge, Empty, ErrorBox, DateLabel, Confirm } from "../components/ui";
import { DataState } from "../components/ExpansionUI";
import { PackageExplorer } from "../components/PackageExplorer";
import "./foundry-workspace.css";
import { supportContactEmail } from "../content/legal-contact";
import { TeamLibraryInfo } from "../components/TeamLicense";
import { Deliverables } from "../components/Deliverables";
import {
  MarketAccess,
  MarketCapability,
  marketLabel,
  money,
  marketFileSize
} from "../components/MarketplaceUI";
type BuyerLicenseKey = {
  id: string;
  key: string;
  productId: string;
  productTitle?: string;
  orderId?: string;
  channel: string;
  status: "active" | "revoked";
  activations: { machineId: string; label?: string; activatedAt: string }[];
  maxActivations: number;
  expiresAt?: string;
  createdAt: string;
};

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
    isGlintTab = collection === "glint",
    isLicensesTab = collection === "licenses",
    state = useExpansion(
      `market-library:${person.id}:${collection}:${page}:${orderId || ""}`,
      () =>
        market.library({
          collection,
          page,
          pageSize: 20,
          targetId: orderId
        }),
      { enabled: !isGlintTab && !isLicensesTab }
    ),
    glintLibrary = useExpansion(
      `glint-library:${person.id}`,
      () => glintApi.library(false),
      { enabled: isGlintTab }
    ),
    buyerLicenses = useExpansion(
      `market-buyer-licenses:${person.id}`,
      () => request<{ items: BuyerLicenseKey[] }>("/marketplace/licenses/mine"),
      { enabled: !isGlintTab }
    ),
    config = useExpansion("market-library-config", () => market.configuration()),
    task = useTask(),
    [access, setAccess] = useState<{
      file: { id: string; name: string; purpose: string };
      paid: boolean;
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
  const licenseKeys = buyerLicenses.data?.items || [];
  return (
    <div className="commerce-library-page">
      <PageHead
        variant="operational"
        eyebrow={isGlintTab ? "Glint" : "Marketplace"}
        title="Your Library"
        actions={
          <>
            <Link className="text-link" to="/workspace/saved?tab=products">
              Product Wishlist
            </Link>
            <Link className="text-link" to="/workspace/marketplace-support">
              Product Support
            </Link>
            <Link className="text-link" to="/marketplace">
              Browse Marketplace
            </Link>
          </>
        }
      />
      <SurfaceHubBar
        label="Library"
        ariaLabel="Library surfaces"
        items={[
          {
            label: "Products",
            to: "/workspace/library",
            active: !isGlintTab,
            Icon: ShoppingBag,
            onClick: isGlintTab
              ? () => {
                  const next = new URLSearchParams(params);
                  next.set("collection", "entitlements");
                  next.delete("page");
                  setParams(next);
                }
              : undefined
          },
          { label: "Courses", to: "/workspace/learning?tab=courses", Icon: GraduationCap },
          {
            label: "Glint Games",
            to: "/workspace/library?collection=glint",
            active: isGlintTab,
            Icon: GameController,
            onClick: () => {
              const next = new URLSearchParams(params);
              next.set("collection", "glint");
              next.delete("page");
              next.delete("order");
              setParams(next);
            }
          },
          { label: "Bookmarks", to: "/workspace/saved", Icon: BookmarkSimple },
          { label: "My Files", to: "/workspace/files", Icon: File }
        ]}
      />
      {isGlintTab ? (
        <DataState
          loading={glintLibrary.loading}
          hasData={glintLibrary.data !== undefined}
          error={glintLibrary.error}
          retry={() => void glintLibrary.refresh()}
        >
          {glintLibrary.data &&
            (!glintLibrary.data.items.length ? (
              <Empty
                icon="products"
                title="No Glint Games Yet"
                body="Games you own, play, or wishlist on Glint appear here."
                action={
                  <a className="button" href={glintUrl("/")} target="_blank" rel="noopener noreferrer">
                    Explore Glint Games <ArrowUpRight size={16} aria-hidden="true" />
                  </a>
                }
              />
            ) : (
              <div className="market-library-grid">
                {glintLibrary.data.items.map(item => (
                  <article className="market-library-item commerce-library-card" key={item.game.id}>
                    <div className="commerce-library-overview">
                      <div className="commerce-library-media">
                        {item.game.cover ? (
                          <ResponsiveMedia
                            mediaId={item.game.cover.id}
                            media={item.game.cover}
                            alt={item.game.title}
                            sizes="(max-width: 600px) 100vw, 168px"
                          />
                        ) : (
                          <GameController size={40} aria-hidden="true" />
                        )}
                      </div>
                      <div className="commerce-library-summary">
                        <div className="section-heading">
                          <h2>{item.game.title}</h2>
                          <div className="actions">
                            {item.owned && <Badge>Owned</Badge>}
                            {item.wishlisted && !item.owned && <Badge>Wishlisted</Badge>}
                            <Badge>{priceLabel(item.game.price)}</Badge>
                          </div>
                        </div>
                        <p className="small muted">by {item.game.creator.name}</p>
                        {item.lastPlayedAt && (
                          <p className="small muted">
                            Last played <DateLabel value={item.lastPlayedAt} />
                          </p>
                        )}
                        <div className="actions">
                          <a
                            className="button"
                            href={glintUrl(`/games/${encodeURIComponent(item.game.slug)}`)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Play on Glint <ArrowUpRight size={15} aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ))}
        </DataState>
      ) : (
        <>
          <nav className="sub-filter-pills" aria-label="Library History">
            {[
              ["entitlements", "Owned Items"],
              ["licenses", `License Keys${licenseKeys.length ? ` (${licenseKeys.length})` : ""}`],
              ["orders", "Orders & Preorders"],
              ["legacyOrders", "Earlier Purchases"]
            ].map(([key, title]) => (
              <button
                key={key}
                type="button"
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
      {isLicensesTab ? (
        <DataState
          loading={buyerLicenses.loading}
          hasData={buyerLicenses.data !== undefined}
          error={buyerLicenses.error}
          retry={() => void buyerLicenses.refresh()}
        >
          <section className="market-section" aria-labelledby="buyer-license-keys-heading">
            <h2 id="buyer-license-keys-heading">License Keys</h2>
            {!licenseKeys.length ? (
              <Empty
                icon="products"
                title="No License Keys Yet"
                body="When you buy a Marketplace product that uses Foundry's License Key API, your verifiable license key appears here automatically."
              />
            ) : (
              <div className="form-stack">
                {licenseKeys.map(lic => (
                  <article className="panel" key={lic.id} style={{ padding: 16 }}>
                    <div className="section-heading">
                      <div>
                        <h3 style={{ margin: 0 }}>
                          <Link to={`/marketplace/products/${lic.productId}`}>
                            {lic.productTitle || lic.productId}
                          </Link>
                        </h3>
                        <p className="small muted" style={{ margin: "4px 0 0" }}>
                          Channel: {lic.channel} · {lic.activations.length}/{lic.maxActivations}{" "}
                          device activations · Issued <DateLabel value={lic.createdAt} />
                          {lic.expiresAt && (
                            <>
                              {" "}
                              · Expires <DateLabel value={lic.expiresAt} />
                            </>
                          )}
                        </p>
                      </div>
                      <Badge tone={lic.status === "active" ? "active" : "neutral"}>
                        {lic.status}
                      </Badge>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        marginTop: 10
                      }}
                    >
                      <code style={{ fontSize: 14 }}>{lic.key}</code>
                      <CopyTextButton value={lic.key} label="Copy License Key" />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </DataState>
      ) : (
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
                  title="No Products Yet"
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
                            <h2>
                              <Link to={`/marketplace/products/${item.product.id}`}>
                                {item.product.title}
                              </Link>
                            </h2>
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
                              Acquired <DateLabel value={item.entitlement.acquiredAt} /> ·{" "}
                              <a
                                className="text-link"
                                href={market.certificateUrl(item.entitlement.id)}
                              >
                                Download Signed License Certificate
                              </a>
                            </p>
                          </details>
                          {item.team && (
                            <TeamLibraryInfo
                              entitlementId={item.entitlement.id}
                              team={item.team}
                              onChanged={() => void state.refresh()}
                            />
                          )}
                          {(() => {
                            const productKeys = licenseKeys.filter(
                              lic =>
                                lic.productId === item.product.id &&
                                (!lic.orderId || lic.orderId === item.entitlement.orderId)
                            );
                            if (!productKeys.length) return null;
                            return (
                              <div className="panel" style={{ padding: "10px 12px" }}>
                                <strong style={{ fontSize: 13 }}>License Key</strong>
                                {productKeys.map(lic => (
                                  <div
                                    key={lic.id}
                                    style={{
                                      display: "flex",
                                      flexWrap: "wrap",
                                      alignItems: "center",
                                      justifyContent: "space-between",
                                      gap: 8,
                                      marginTop: 6
                                    }}
                                  >
                                    <div>
                                      <code>{lic.key}</code>
                                      <span className="small muted" style={{ marginLeft: 8 }}>
                                        {lic.activations.length}/{lic.maxActivations} activations ·{" "}
                                        {lic.channel}
                                      </span>{" "}
                                      <Badge tone={lic.status === "active" ? "active" : "neutral"}>
                                        {lic.status}
                                      </Badge>
                                    </div>
                                    <CopyTextButton value={lic.key} label="Copy Key" />
                                  </div>
                                ))}
                              </div>
                            );
                          })()}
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
                                        paid: item.team ? item.team.paid : !!item.order?.productAmount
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
                          {item.available && item.archivedReleases && item.archivedReleases.length > 0 && (
                            <details>
                              <summary>
                                Earlier Covered Versions ({item.archivedReleases.length})
                              </summary>
                              <div className="form-stack" style={{ marginTop: 8 }}>
                                {item.archivedReleases.map(oldRel => (
                                  <div key={oldRel.id} className="panel" style={{ padding: 12 }}>
                                    <p style={{ margin: "0 0 6px" }}>
                                      <strong>Version {oldRel.version}</strong>
                                      {oldRel.publishedAt && (
                                        <>
                                          {" "}
                                          · <DateLabel value={oldRel.publishedAt} />
                                        </>
                                      )}
                                    </p>
                                    {oldRel.files.map(file => (
                                      <div className="market-file" key={file.id}>
                                        <strong>{file.name}</strong>
                                        <p className="small">
                                          {file.platform} · {marketFileSize(file.size)}
                                        </p>
                                        <div className="actions">
                                          <button
                                            className="button subtle small"
                                            disabled={!config.data?.deliveryAvailable || !!config.error}
                                            onClick={() =>
                                              setAccess({
                                                file,
                                                paid: item.team ? item.team.paid : !!item.order?.productAmount
                                              })
                                            }
                                          >
                                            Download v{oldRel.version}
                                          </button>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                ))}
                              </div>
                            </details>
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
                        {order.total > 0 ? money(order.total) : "Free"} · {marketLabel(order.state)}
                      </summary>
                      <p>
                        Order {order.id} · <DateLabel value={order.createdAt} />
                      </p>
                      {order.kind === "preorder" && order.canCancel && (
                        <p className="info-box">
                          You can cancel any time before full release. Any amount already charged
                          will be refunded, and uncharged preorders won't be billed.
                        </p>
                      )}
                      {order.cancellationStatus && (
                        <p role="status">
                          {order.cancellationStatus === "completed"
                            ? "Preorder cancellation completed."
                            : order.cancellationStatus === "failed"
                              ? "Preorder cancellation needs attention. Check the current order status before retrying."
                              : order.cancellationStatus === "refunding"
                                ? "Preorder canceled. Your refund is waiting for confirmation."
                                : "Preorder cancellation requested. We're still finalizing the payment and cancellation status."}
                        </p>
                      )}
                      {order.error && <p className="error-box">{order.error}</p>}
                      {order.lines.map(line => (
                        <section key={line.id}>
                          <h3>{line.title}</h3>
                          <Deliverables value={line.deliverables} />
                          <p>
                            {line.license.title} · {marketLabel(line.updatePolicy.kind)}
                          </p>
                          <details>
                            <summary>Accepted License</summary>
                            <p>{line.license.text}</p>
                          </details>
                          {line.productAmount > 0 && (
                            <details>
                              <summary>Accepted Refund Policy</summary>
                              <p>{line.refundPolicy.text}</p>
                            </details>
                          )}
                          <p>
                            {line.productAmount > 0 || line.tax > 0 || line.refundedProduct > 0
                              ? `Product ${money(line.productAmount)} · Tax ${money(line.tax)}${
                                  line.refundedProduct > 0
                                    ? ` · Refunded ${money(line.refundedProduct + line.refundedTax)}`
                                    : ""
                                }`
                              : "Free"}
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
                        {order.state === "paid" &&
                          order.productAmount > 0 &&
                          Date.now() - Date.parse(order.createdAt) <= 14 * 86400_000 && (
                            <button
                              className="button subtle"
                              disabled={task.pending}
                              onClick={() =>
                                void task.run(async () => {
                                  await market.selfRefund(order.id, {
                                    requestId: crypto.randomUUID(),
                                    reason: "Instant fair self-serve refund (within 14 days, unaccessed)"
                                  });
                                  await state.refresh();
                                })
                              }
                            >
                              Instant Self-Serve Refund (if unaccessed)
                            </button>
                          )}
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
      )}
        </>
      )}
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
                  setAccess(explore);
                  setExplore(undefined);
                }
              : undefined
          }
        />
      )}
      {cancel && (
        <Confirm
          title="Cancel This Preorder?"
          body="If you haven't been charged yet, your preorder will be canceled with no charge. If you've already paid, we'll request a refund, which may take a moment for the payment provider to confirm."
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
