import { useEffect, useState } from "react";
import { ArrowUpRight } from "@/components/icons";
import { PricingCard } from "@/components/ui/bento-pricing";
import { useExpansion } from "../../app/expansion";
import { usePerson } from "../../app/state";
import { Link } from "../../components/ApplicationNavigation";
import { DateLabel, ErrorBox } from "../../components/ui";
import { request } from "../../services/api";

export type AmityUsageView = {
  eligible: boolean;
  enabled: boolean;
  fullAccess: boolean;
  balanceCredits: number;
  includedCredits: number;
  packCredits?: number;
  reservedCredits: number;
  monthlyCapCredits?: number | null;
  monthSpentCredits?: number;
  capWarning80?: boolean;
  membership?: { tier: string; monthlyCredits: number; resetAt: string };
  ledger?: {
    id: string;
    operationId?: string;
    requestId?: string;
    kind: string;
    amountMicroUsd: number;
    balanceAfterMicroUsd?: number;
    model?: string;
    rateCardVersion?: string;
    inputTokens?: number;
    outputTokens?: number;
    createdAt: string;
  }[];
};

const credits = (value: number) => value.toLocaleString(undefined, { maximumFractionDigits: 2 });
const creditsUsd = (value: number) => {
  const usd = Math.abs(value) * 0.01;
  return usd > 0 && usd < 0.01
    ? "<$0.01"
    : `$${usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

/** The member's Amity AI credits, read from the same usage view Alloy shows. */
export function AmityCredits() {
  const person = usePerson();
  const usage = useExpansion(
    `billing-amity-usage:${person?.id || ""}`,
    () => request<AmityUsageView>("/alloy/amity/usage"),
    { enabled: !!person }
  );
  const u = usage.data;
  const [capInput, setCapInput] = useState("");
  const [capBusy, setCapBusy] = useState(false);
  const [capNotice, setCapNotice] = useState("");
  useEffect(() => {
    if (u?.monthlyCapCredits !== undefined) {
      setCapInput(u.monthlyCapCredits === null ? "" : String(u.monthlyCapCredits));
    }
  }, [u?.monthlyCapCredits]);
  const saveCap = async (clear = false) => {
    setCapBusy(true);
    setCapNotice("");
    try {
      const value = clear || !capInput.trim() ? null : Number(capInput.trim());
      if (value !== null && (!Number.isFinite(value) || value < 1 || value > 100_000)) {
        setCapNotice("Enter a cap between 1 and 100,000 credits, or leave blank for no cap.");
        return;
      }
      await request<AmityUsageView>("/amity/spending-cap", "PUT", { monthlyCapCredits: value });
      await usage.refresh();
      setCapNotice(
        value === null
          ? "Monthly spending cap removed."
          : `Monthly cap set to ${credits(value)} credits (${creditsUsd(value)}).`
      );
    } catch (error) {
      setCapNotice(error instanceof Error ? error.message : "Could not save spending cap.");
    } finally {
      setCapBusy(false);
    }
  };
  return (
    <PricingCard
      titleBadge="Amity AI Credits"
      valueKind={u && u.eligible && !u.fullAccess ? "amount" : "text"}
      priceLabel={
        !u
          ? usage.error
            ? "Unavailable"
            : "…"
          : u.fullAccess
            ? "Included"
            : u.eligible
              ? credits(u.balanceCredits)
              : "0"
      }
      priceSuffix={
        u && !u.fullAccess && u.eligible
          ? `credits (${creditsUsd(u.balanceCredits)}) available`
          : undefined
      }
    >
      <ErrorBox error={usage.error} retry={() => void usage.refresh()} />
      {u && !u.enabled && <p className="small muted">Amity AI is not available right now.</p>}
      {u?.capWarning80 && u.monthlyCapCredits && (
        <p className="info-box" role="status">
          Monthly spending cap notice: {credits(u.monthSpentCredits || 0)} of{" "}
          {credits(u.monthlyCapCredits)} credits ({creditsUsd(u.monthSpentCredits || 0)} /{" "}
          {creditsUsd(u.monthlyCapCredits)}) used this month.
        </p>
      )}
      {u?.enabled && !u.fullAccess && u.eligible && (
        <p className="small muted">
          Each Amity AI reply is charged for the tokens it uses, at Anthropic’s per-token prices.
          One credit covers $0.01 of processing. Credits set aside while a reply is written come back
          if it doesn’t use them, and replies that fail cost nothing.
        </p>
      )}
      {u?.fullAccess ? (
        <p>Your existing full access includes Amity AI without a monthly credit limit.</p>
      ) : u && !u.eligible ? (
        <p>Verify your email to get 25 free monthly Amity AI credits on Fast mode.</p>
      ) : u?.membership ? (
        <dl className="compact-definition">
          <div>
            <dt>Included Monthly Credits</dt>
            <dd>
              {credits(u.membership.monthlyCredits)} ({creditsUsd(u.membership.monthlyCredits)})
            </dd>
          </div>
          <div>
            <dt>Included Remaining</dt>
            <dd>
              {credits(u.includedCredits)} ({creditsUsd(u.includedCredits)})
            </dd>
          </div>
          {!!u.packCredits && (
            <div>
              <dt>Purchased Pack Credits</dt>
              <dd>
                {credits(u.packCredits)} ({creditsUsd(u.packCredits)})
              </dd>
            </div>
          )}
          {u.reservedCredits > 0 && (
            <div>
              <dt>Reserved for Requests</dt>
              <dd>
                {credits(u.reservedCredits)} ({creditsUsd(u.reservedCredits)})
              </dd>
            </div>
          )}
          <div>
            <dt>Spent This Month</dt>
            <dd>
              {credits(u.monthSpentCredits || 0)} ({creditsUsd(u.monthSpentCredits || 0)})
            </dd>
          </div>
          <div>
            <dt>Resets</dt>
            <dd>
              <DateLabel value={u.membership.resetAt} />
            </dd>
          </div>
        </dl>
      ) : null}
      {u && !u.fullAccess && u.eligible && (
        <div className="billing-amity-packs">
          <h3>Monthly Spending Cap</h3>
          <p className="small muted">
            Hard monthly ceiling in credits (1 credit = $0.01 processing). Alerts at 80% and pauses
            at 100%.
          </p>
          <div className="actions">
            <input
              type="number"
              min={1}
              max={100000}
              step={1}
              value={capInput}
              placeholder="No monthly cap"
              aria-label="Monthly Amity AI spending cap in credits"
              onChange={e => setCapInput(e.target.value)}
            />
            <button
              type="button"
              className="button subtle small"
              disabled={capBusy}
              onClick={() => void saveCap(false)}
            >
              Save Cap
            </button>
            {u.monthlyCapCredits !== null && u.monthlyCapCredits !== undefined && (
              <button
                type="button"
                className="button subtle small"
                disabled={capBusy}
                onClick={() => void saveCap(true)}
              >
                Remove Cap
              </button>
            )}
          </div>
          {capNotice && (
            <p className="small" role="status">
              {capNotice}
            </p>
          )}
        </div>
      )}
      {u?.ledger && u.ledger.filter(row => row.kind === "spend").length > 0 && (
        <section className="billing-amity-receipts">
          <h3>
            Recent Amity AI Run Receipts ({u.ledger.filter(row => row.kind === "spend").length})
          </h3>
          <ul className="small">
            {u.ledger
              .filter(row => row.kind === "spend")
              .slice(0, 10)
              .map(row => (
                <li key={row.id}>
                  <strong>
                    {credits(Math.abs(row.amountMicroUsd) / 10_000)} cr (
                    {creditsUsd(Math.abs(row.amountMicroUsd) / 10_000)})
                  </strong>
                  {" · "}
                  {[
                    row.operationId || row.requestId
                      ? `Op ${row.operationId || row.requestId}`
                      : null,
                    row.model || null,
                    typeof row.inputTokens === "number" || typeof row.outputTokens === "number"
                      ? `${row.inputTokens ?? 0} in / ${row.outputTokens ?? 0} out`
                      : null,
                    row.rateCardVersion || null,
                    typeof row.balanceAfterMicroUsd === "number"
                      ? `Bal ${credits(row.balanceAfterMicroUsd / 10_000)} cr`
                      : null
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </li>
              ))}
          </ul>
        </section>
      )}
      {u && (u.fullAccess || u.eligible) && (
        <div className="actions">
          <Link className="button subtle small" to="/alloy/amity/usage">
            Open Amity AI Usage in Alloy
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
          {!u.fullAccess && (
            <Link className="button subtle small" to="/pricing#amity-packs">
              Buy Credit Pack
            </Link>
          )}
        </div>
      )}
    </PricingCard>
  );
}
