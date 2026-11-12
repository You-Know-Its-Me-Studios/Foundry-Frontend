import { openStripeWindow } from "../services/stripe-window";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "./ApplicationNavigation";
import { expansionServices } from "../services";
import { useExpansion } from "../app/expansion";
import { useTask, usePerson } from "../app/state";
import { marketplaceServices as market } from "../services/marketplace";
import type { SellerPayoutDetails } from "../domain/payouts";
import { DataState } from "./ExpansionUI";
import { Badge, DateLabel, ErrorBox, Modal, Pending } from "./ui";
import { InlineLoader } from "./loading/Loaders";

const money = (amount: number, currency = "usd") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
    amount / 100,
  );
const label = (value: string) =>
  value
    .split("-")
    .map((s) => s[0]?.toUpperCase() + s.slice(1))
    .join(" ");
const bankDate = (value: string) =>
  new Date(value).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
export function StorePayouts({ storeId }: { storeId?: string }) {
  const [page, setPage] = useState(1);
  const state = useExpansion(`store-payouts:${storeId}:${page}`, () =>
      market.payouts(storeId, page),
    ),
    task = useTask(),
    [params] = useSearchParams();
  const [detail, setDetail] = useState<SellerPayoutDetails>(),
    [accepted, setAccepted] = useState(false),
    requestId = useRef(crypto.randomUUID());
  const repayment = params.get("repayment"),
    handledReturn = useRef("");
  const person = usePerson(),
    scope = `${person?.id}:${storeId}`,
    scopeRef = useRef(scope);
  scopeRef.current = scope;
  const refresh = state.refresh;
  const runTask = useRef(task.run);
  runTask.current = task.run;
  useEffect(() => {
    setPage(1);
    setDetail(undefined);
    setAccepted(false);
    requestId.current = crypto.randomUUID();
  }, [scope]);
  useEffect(() => {
    const onFocus = () =>
      void refresh({
        background: true,
        reportError: true,
        automatic: true,
      });
    window.addEventListener("focus", onFocus);
    // Return URLs only request reconciliation; they never establish payment.
    if (repayment && handledReturn.current !== `${scope}:${repayment}`) {
      handledReturn.current = `${scope}:${repayment}`;
      void runTask.current(async () => {
        await market.reconcilePayouts(storeId, repayment);
        await refresh();
      });
    }
    return () => window.removeEventListener("focus", onFocus);
  }, [storeId, repayment, scope, refresh]);
  const data = state.data;
  if (data && data.hasHistory === false && !data.paymentReady) return <section className="panel"><h2>Payment Setup Incomplete</h2><p>Continue payment setup before receiving payouts.</p><Link className="button subtle" to={storeId ? `/workspace/storefront?store=${storeId}&tab=billing` : "/workspace/billing?tab=creator"}>Continue Setup</Link></section>;
  return (
    <DataState
      loading={state.loading} hasData={state.data !== undefined}
      error={state.error}
      retry={() => void state.refresh()}
    >
      {data && (
        <div className="form-stack">
          <section className="panel form-stack">
            <div className="section-heading">
              <h2>Payouts</h2>
              <Badge>Weekly</Badge>
            </div>
            {data.reconciliationPending && (
              <p role="status">
                Some payments are still being reconciled. Recorded balances are
                preserved and payouts wait for confirmation.
              </p>
            )}
            <dl className="finance-balances">
              {[
                ["Available Balance", data.available],
                ["Pending Funds", data.pending],
                ["Funds on Hold", data.held],
              ].map(([title, value]) => (
                <div key={title}>
                  <dt>{title}</dt>
                  <dd>{money(Number(value), data.currency)}</dd>
                </div>
              ))}
            </dl>
            <div className="form-grid">
              <div>
                <h3>Next Scheduled Payout</h3>
                <p>
                  {data.nextAt ? (
                    <>
                      <DateLabel value={data.nextAt} /> ·{" "}
                      {money(data.nextAmount, data.currency)}
                    </>
                  ) : (
                    "No Eligible Payout Scheduled"
                  )}
                </p>
                <p className="muted">
                  The eligible amount can change before release.
                </p>
              </div>
              <div>
                <h3>Payout Destination</h3>
                {data.destinations.length ? (
                  data.destinations.map((destination) => (
                    <p key={destination.channel}>
                      {data.destinations.length > 1 &&
                        `${destination.channel}: `}
                      {destination.destination ||
                        "Complete Your Stripe Payout Details"}
                    </p>
                  ))
                ) : (
                  <p>Complete Your Stripe Payout Details</p>
                )}
                {data.schedule && (
                  <p>
                    Every{" "}
                    {
                      [
                        "Sunday",
                        "Monday",
                        "Tuesday",
                        "Wednesday",
                        "Thursday",
                        "Friday",
                        "Saturday",
                      ][data.schedule.weekday]
                    }{" "}
                    at {String(data.schedule.hour).padStart(2, "0")}:00{" "}
                    {data.schedule.timezone}.
                  </p>
                )}
                {data.payoutRequirements && <p>{data.payoutRequirements}</p>}
                {storeId ? (
                  <Link
                    className="text-link"
                    to={`/workspace/storefront?store=${storeId}&tab=billing`}
                  >
                    Manage Stripe Account
                  </Link>
                ) : (
                  <button
                    className="button subtle"
                    disabled={task.pending}
                    onClick={() =>
                      void task.run(async () => {
                        const requestedScope = scopeRef.current;
                        await openStripeWindow(() => expansionServices.commerce.seller("onboard"), () => requestedScope === scopeRef.current);
                        await state.refresh();
                      })
                    }
                  >
                    {task.pending ? <InlineLoader label="Opening Stripe…" /> : "Manage Stripe Account"}
                  </button>
                )}
              </div>
            </div>
            {data.holds.length > 0 && (
              <div>
                <h3>Funds on Hold</h3>
                {data.holds.map((hold, index) => (
                  <p key={`${hold.orderId}:${index}`}>
                    {money(hold.amount)} · {hold.reason}
                    {hold.releaseAt && (
                      <>
                        {" "}
                        · Expected <DateLabel value={hold.releaseAt} />
                      </>
                    )}
                  </p>
                ))}
              </div>
            )}
          </section>
          <section className="panel form-stack">
            <h2>Payout History</h2>
            {!data.history.length ? (
              <p>
                Your scheduled distributions and bank payouts will appear here.
              </p>
            ) : (
              data.history.map((payout) => (
                <article className="finance-history" key={payout.id}>
                  <div>
                    <h3>
                      {money(
                        payout.payoutAmount ??
                          payout.amount - (payout.reversed || 0),
                        payout.currency,
                      )}
                    </h3>
                    {!!payout.reversed && (
                      <p>
                        Originally Allocated:{" "}
                        {money(payout.amount, payout.currency)} · Recovered:{" "}
                        {money(payout.reversed, payout.currency)}
                      </p>
                    )}
                    <p>
                      <DateLabel value={payout.scheduledAt} /> ·{" "}
                      {payout.destination || "Stripe Payout Account"}
                    </p>
                    <Badge>{label(payout.stage)}</Badge>
                    {payout.transferredAt && (
                      <p>
                        Transferred to Stripe:{" "}
                        <DateLabel value={payout.transferredAt} />
                      </p>
                    )}
                    {payout.arrivalAt && (
                      <p>
                        {payout.stage === "paid"
                          ? "Bank Payout Arrival"
                          : "Expected Bank Arrival"}
                        :{" "}
                        <time dateTime={payout.arrivalAt.slice(0, 10)}>
                          {bankDate(payout.arrivalAt)}
                        </time>
                      </p>
                    )}
                    {(payout.payoutFailure || payout.error) && (
                      <p role="status">
                        {payout.payoutFailure || payout.error}
                      </p>
                    )}
                  </div>
                  <div className="actions">
                    <button
                      className="button subtle"
                      disabled={task.pending}
                      onClick={() =>
                        void task.run(async () => {
                          const requestedScope = scopeRef.current,
                            result = await market.payoutDetails(
                              storeId,
                              payout.id,
                            );
                          if (requestedScope === scopeRef.current)
                            setDetail(result);
                        })
                      }
                    >
                      View Details
                    </button>
                    {payout.stage !== "deferred" &&
                      (payout.stage === "payout-failed" || payout.error) && (
                        <button
                          className="button"
                          disabled={task.pending}
                          onClick={() =>
                            void task.run(async () => {
                              await market.retryPayout(storeId, payout.id);
                              await state.refresh();
                            })
                          }
                        >
                          Retry Payout
                        </button>
                      )}
                  </div>
                </article>
              ))
            )}
            {data.historyPages > 1 && (
              <nav className="actions" aria-label="Payout History Pages">
                <button
                  className="button subtle"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </button>
                <span>
                  Page {data.historyPage} of {data.historyPages}
                </span>
                <button
                  className="button subtle"
                  disabled={page >= data.historyPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </nav>
            )}
          </section>
          <section className="panel form-stack">
            <h2>Earnings Breakdown</h2>
            <dl className="compact-definition">
              {Object.entries(data.breakdown).map(([key, value]) => (
                <div key={key}>
                  <dt>
                    {
                      {
                        sales: "Gross Sales Before Tax",
                        commission: "Foundry platform fee",
                        processingFees: "Actual Processing Costs",
                        refunds: "Refunds Including Tax",
                        tax: "Separately Accounted Tax",
                      }[key]
                    }
                  </dt>
                  <dd>{money(value, data.currency)}</dd>
                </div>
              ))}
            </dl>
            <h3>Recent Adjustments</h3>
            {!data.journal.length ? (
              <p>No earnings activity yet.</p>
            ) : (
              data.journal.slice(0, 20).map((entry) => (
                <p key={entry.id}>
                  <DateLabel value={entry.createdAt} /> · {label(entry.kind)} ·{" "}
                  {money(entry.amount, entry.currency)}
                </p>
              ))
            )}
          </section>
          <section className="panel form-stack">
            <h2>Outstanding Fees</h2>
            <p>{money(data.outstanding, data.currency)} Outstanding</p>
            {data.debts.map((debt) => (
              <article key={debt.id}>
                <h3>{debt.reason}</h3>
                <p>
                  {money(debt.remaining, debt.currency)} Remaining · Due{" "}
                  <DateLabel value={debt.dueAt} />
                </p>
                <p>
                  Repaid {money(debt.repaid, debt.currency)} · Covered by
                  Foundry {money(debt.coveredByFoundry, debt.currency)}
                </p>
              </article>
            ))}
            {data.outstanding > 0 && (
              <>
                <label className="checkbox-field">
                  <input
                    type="checkbox"
                    checked={accepted}
                    onChange={(e) => setAccepted(e.target.checked)}
                  />
                  I authorize this payment of my outstanding seller balance.
                </label>
                <div className="actions">
                  <button
                    className="button"
                    disabled={
                      !accepted ||
                      task.pending ||
                      data.repayments.some((r) => r.state === "pending")
                    }
                    onClick={() =>
                      void task.run(async () => {
                        const requestedScope = scopeRef.current,
                          checkout = await market.repaySellerBalance(
                            storeId,
                            requestId.current,
                          );
                        if (requestedScope === scopeRef.current)
                          window.location.assign(checkout.url);
                      })
                    }
                  >
                    {task.pending ? <Pending /> : "Pay Outstanding Balance"}
                  </button>
                </div>
              </>
            )}
            {data.repayments.length > 0 && (
              <div>
                <h3>Repayments</h3>
                {data.repayments.map((r) => (
                  <p key={r.id}>
                    <DateLabel value={r.createdAt} /> ·{" "}
                    {money(r.amount, r.currency)} · {label(r.state)}
                    {r.checkoutUrl && (
                      <>
                        {" "}
                        ·{" "}
                        <a className="text-link" href={r.checkoutUrl}>
                          Resume Payment
                        </a>
                      </>
                    )}
                  </p>
                ))}
              </div>
            )}
          </section>
          <ErrorBox error={task.error} />
          {detail && (
            <Modal title="Payout Details" onClose={() => setDetail(undefined)}>
              <div className="form-stack">
                <Badge>{label(detail.stage)}</Badge>
                <p>
                  {money(detail.amount, detail.currency)} · {detail.destination}
                </p>
                <h3>Bank Payout Attempts</h3>
                {detail.attempts.length ? (
                  detail.attempts.map((attempt) => (
                    <article key={attempt.id}>
                      <h4>
                        {label(attempt.status)} ·{" "}
                        {money(attempt.amount, attempt.currency)}
                      </h4>
                      <p>
                        {attempt.destination} · {bankDate(attempt.arrivalAt)}
                      </p>
                      {(attempt.failure || attempt.error) && (
                        <p>{attempt.failure || attempt.error}</p>
                      )}
                    </article>
                  ))
                ) : (
                  <p>No bank payout has been created for this distribution.</p>
                )}
                <h3>Included Transactions</h3>
                {detail.allocations.map((a) => (
                  <div className="form-stack" key={a.source}>
                    <h4>Order {a.orderId}</h4>
                    <p>
                      Allocated to This Payout:{" "}
                      {money(a.amount, detail.currency)}
                    </p>
                    {a.breakdown && (
                      <dl className="compact-definition">
                        {Object.entries(a.breakdown)
                          .filter(([key]) =>
                            [
                              "sales",
                              "commission",
                              "processingFees",
                              "refunds",
                              "net",
                            ].includes(key),
                          )
                          .map(([key, value]) => (
                            <div key={key}>
                              <dt>
                                {
                                  {
                                    sales: "Sales Before Tax",
                                    commission: "Foundry platform fee",
                                    processingFees: "Processing Costs",
                                    refunds: "Refunds",
                                    net: "Net Earnings at Release",
                                  }[key]
                                }
                              </dt>
                              <dd>{money(value, detail.currency)}</dd>
                            </div>
                          ))}
                      </dl>
                    )}
                  </div>
                ))}
                <h3>Adjustments</h3>
                {detail.adjustments.map((a) => (
                  <p key={a.id}>
                    {label(a.kind)} · {money(a.amount, a.currency)}
                  </p>
                ))}
                <div className="actions">
                  <button
                    className="button subtle"
                    onClick={() => setDetail(undefined)}
                  >
                    Close
                  </button>
                </div>
              </div>
            </Modal>
          )}
        </div>
      )}
    </DataState>
  );
}
