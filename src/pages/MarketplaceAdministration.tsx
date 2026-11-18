import { RatingStars } from "../components/StarRating";
import { PageNavigation } from "../components/PageNavigation";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { useExpansion } from "../app/expansion";
import { useTask } from "../app/state";
import { marketplaceServices as market } from "../services/marketplace";
import { PageHead, Field, Badge, ErrorBox, DateLabel, Modal } from "../components/ui";
import { DataState } from "../components/ExpansionUI";
import { marketLabel, money } from "../components/MarketplaceUI";
export function MarketplaceAdministration() {
  const [params, setParams] = useSearchParams();
  const collection = params.get("collection") || "products",
    page = Math.max(1, Number(params.get("page")) || 1);
  const selectPage = (value: number) => {
    const next = new URLSearchParams(params);
    value > 1 ? next.set("page", String(value)) : next.delete("page");
    setParams(next);
  };

  const state = useExpansion(`market-administration:${collection}:${page}`, () =>
      market.administration({ collection, page, pageSize: 20 })
    ),
    task = useTask(),
    [moderation, setModeration] = useState<{
      target: "product" | "store" | "review";
      id: string;
      action: "hide" | "restore";
    }>(),
    [reason, setReason] = useState("");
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
          </>
        }
      />
      <nav className="tab-bar wrapped-tabs" aria-label="Marketplace Administration">
        {["products", "stores", "reports", "orders", "refunds", "reviews", "audit"].map(key => (
          <button
            key={key}
            className={collection === key ? "active" : ""}
            aria-pressed={collection === key}
            onClick={() => setParams({ collection: key }, { preventScrollReset: true })}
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
                  .filter(([key]) => !["currency", "demoExcluded", "netProfit"].includes(key))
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
                            sellerProceeds: "Seller Proceeds"
                          }[key]
                        }
                      </dt>
                      <dd>{money(value as number)}</dd>
                    </div>
                  ))}
              </dl>
              <p className="small muted">
                Sample activity is excluded. Gross product volume and platform fees are not net
                profit.
              </p>
            </section>
            {collection === "products" && (
              <section className="panel">
                <h2>Products</h2>
                {!state.data.products.length ? (
                  <p>No Marketplace products.</p>
                ) : (
                  state.data.products.map(p => (
                    <div className="setting-row" key={p.id}>
                      <Link className="text-link" to={`/marketplace/products/${p.id}`}>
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
                            action: p.state === "hidden" ? "restore" : "hide"
                          });
                        }}
                      >
                        {p.state === "hidden" ? "Restore to Delisted" : "Remove for Review"}
                      </button>
                    </div>
                  ))
                )}
              </section>
            )}
            {collection === "stores" && (
              <section className="panel">
                <h2>Storefronts</h2>
                {state.data.stores.map(s => (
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
                          action: s.state === "suspended" ? "restore" : "hide"
                        });
                      }}
                    >
                      {s.state === "suspended" ? "Restore Storefront" : "Suspend Storefront"}
                    </button>
                  </div>
                ))}
              </section>
            )}
            {collection === "reports" && (
              <section className="panel">
                <h2>Escalated Support & Reports</h2>
                {state.data.reports.length ? (
                  state.data.reports.map(t => (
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
                  state.data.orders.map(o => (
                    <details key={o.id}>
                      <summary>
                        {o.id} · {money(o.total)} · {marketLabel(o.state)}
                      </summary>
                      <p>{o.lines.map(l => l.title).join(", ")}</p>
                      <p>
                        Recorded Foundry platform fee: {money(o.commission)} · Refunded:{" "}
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
                {state.data.refunds.map(r => (
                  <p key={r.id}>
                    Refund {r.id}: {marketLabel(r.state)} · {money(r.amount)} · Foundry platform fee{" "}
                    {marketLabel(r.commissionState || "pending")}
                  </p>
                ))}
              </section>
            )}

            {collection === "reviews" && (
              <section className="panel">
                <h2>Product Reviews</h2>
                {state.data.reviews.length ? (
                  state.data.reviews.map(r => (
                    <article className="market-review" key={r.id}>
                      <strong>
                        {r.authorName}
                      </strong>
                      <RatingStars value={r.rating} />
                      <Badge>{marketLabel(r.state)}</Badge>
                      <p>{r.text}</p>
                      <div className="actions">
                        <Link className="text-link" to={`/marketplace/products/${r.productId}`}>
                          View Product
                        </Link>
                        <button
                          className="text-link"
                          onClick={() => {
                            setReason("");
                            setModeration({
                              target: "review",
                              id: r.id,
                              action: r.state === "hidden" ? "restore" : "hide"
                            });
                          }}
                        >
                          {r.state === "hidden" ? "Restore Review" : "Hide Review"}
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
                {state.data.audit.map(a => (
                  <p className="small" key={a.id}>
                    {a.action
                      .replace(/[._-]/g, " ")
                      .replace(/\b\w/g, (letter: string) => letter.toUpperCase())}{" "}
                    · {a.targetId} · <DateLabel value={a.at} />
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
        <Modal title="Record Moderation Decision" onClose={() => setModeration(undefined)}>
          <p>
            {moderation.action === "hide"
              ? "New access stops; affected rights and uncharged commitments are handled explicitly."
              : "A product returns to Delisted. Existing valid purchases regain access after this review; new acquisitions remain closed."}
          </p>
          <Field label="Reason" required>
            <textarea value={reason} minLength={10} onChange={e => setReason(e.target.value)} />
          </Field>
          <ErrorBox error={task.error} />
          <button
            className="button"
            disabled={task.pending || reason.trim().length < 10}
            onClick={() =>
              void task.run(async () => {
                await market.moderate(moderation.target, moderation.id, moderation.action, reason);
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
