import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { SellerNetPreview, sellerNet, useSellerFeeTerms } from "../../components/SellerNetPreview";
import { useApp } from "../../app/state";
import { FOUNDRY_ORIGIN, foundryUrl, glintPath } from "../../domain/origins";
import { GlintLoader } from "../brand";
import { GlintError, useGlintResource } from "../GlintPages";
import { requestState, SupportThread } from "../support";
import {
  dollars,
  sizeLabel,
  studioApi,
  supportApi,
  type GlintActiveSale,
  type GlintGame,
  type StudioGame,
  type StudioOrder,
} from "../api";
import { GameDocuments } from "./StudioFeatures";
import { Section, StudioSheet, StudioSignedOut } from "./shared";

export function SellerDetails({ studio, onSaved }: { studio: StudioGame; onSaved: (value: StudioGame) => void }) {
  const { toast } = useApp();
  const [email, setEmail] = useState(studio.store.seller.supportEmail);
  const [disclosure, setDisclosure] = useState(studio.store.seller.sellerDisclosure);
  const [busy, setBusy] = useState(false);
  if (!studio.store.owner) return <p className="glint-muted">The store owner adds the seller details for paid games.</p>;
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      onSaved(await studioApi.seller(studio.game.id, { supportEmail: email, sellerDisclosure: disclosure }));
      toast("Seller details saved.");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Seller details didn't save.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={save} className="glint-seller">
      <p className="glint-muted">
        Buyers of paid games see who sells them and how to reach you.{studio.store.seller.ready ? " Saved." : ""}
      </p>
      <label className="glint-field">
        <span>Support email</span>
        <input type="email" value={email} onChange={event => setEmail(event.target.value)} required />
      </label>
      <label className="glint-field">
        <span>Seller disclosure</span>
        <textarea
          value={disclosure}
          onChange={event => setDisclosure(event.target.value)}
          rows={3}
          minLength={10}
          maxLength={2000}
          required
          placeholder="Who is selling: your name or business, and where you are based."
        />
      </label>
      <button type="submit" className="glint-button" disabled={busy}>
        Save seller details
      </button>
    </form>
  );
}

function toLocalInput(iso: string) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function StudioSale({ studio, onChange }: { studio: StudioGame; onChange: () => void }) {
  const { toast } = useApp();
  const [sale, setSale] = useState<GlintActiveSale | null>(studio.sale ?? null);
  const [percent, setPercent] = useState(String(studio.sale?.percent || 25));
  const [startsAt, setStartsAt] = useState(() => toLocalInput(studio.sale?.startsAt || new Date().toISOString()));
  const [endsAt, setEndsAt] = useState(() => toLocalInput(studio.sale?.endsAt || new Date(Date.now() + 7 * 86400000).toISOString()));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSale(studio.sale ?? null);
  }, [studio.sale]);

  const pct = Math.max(5, Math.min(90, Math.round(Number(percent) || 0)));
  const previewPrice = Math.max(0, studio.game.price - Math.floor((studio.game.price * pct) / 100));
  const sellerTerms = useSellerFeeTerms(studio.store.owner);
  const regularNet = sellerTerms ? sellerNet(studio.game.price, sellerTerms).keeps : 0;
  const saleNet = sellerTerms ? sellerNet(previewPrice, sellerTerms).keeps : 0;
  const breakEvenLift = regularNet > 0 && saleNet > 0 ? Math.ceil((regularNet / saleNet - 1) * 100) : null;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const startIso = new Date(startsAt).toISOString();
    const endIso = new Date(endsAt).toISOString();
    setBusy(true);
    try {
      const result = await studioApi.saveSale(studio.game.id, { percent: pct, startsAt: startIso, endsAt: endIso });
      setSale(result.sale);
      toast(result.sale.live ? "Sale is live. Wishlisters are being notified." : "Sale scheduled.");
      onChange();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Sale couldn't be saved.");
    } finally {
      setBusy(false);
    }
  };

  const end = async () => {
    setBusy(true);
    try {
      await studioApi.endSale(studio.game.id);
      setSale(null);
      toast("Sale ended.");
      onChange();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Sale couldn't be ended.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Sale" id="sale">
      {sale ? (
        <div className="glint-note">
          <p>
            <strong>{sale.live ? "Live sale" : "Scheduled sale"}</strong> · <span className="glint-num">-{sale.percent}%</span> (
            {dollars(sale.price)}, was {dollars(sale.originalPrice)})
          </p>
          <p className="glint-muted">
            Ends {new Date(sale.endsAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </p>
          <button type="button" className="glint-link-button glint-danger-link" disabled={busy} onClick={() => void end()}>
            End sale now
          </button>
        </div>
      ) : (
        <p className="glint-muted">
          Run a temporary discount on this game. Players who wishlisted it get a sale notification when it goes live.
        </p>
      )}
      <form className="glint-sdk-form" onSubmit={save}>
        <label className="glint-field">
          <span>Discount percent (5% to 90%)</span>
          <input type="number" min={5} max={90} value={percent} onChange={e => setPercent(e.target.value)} required />
        </label>
        <p className="glint-muted glint-num">
          Sale price: <strong>{dollars(previewPrice)}</strong> (regular {dollars(studio.game.price)})
          {previewPrice < 50
            ? " · Must be at least $0.50"
            : breakEvenLift !== null && breakEvenLift > 0
              ? ` · Break-even lift: +${breakEvenLift}% more units`
              : ""}
        </p>
        {previewPrice >= 50 && <SellerNetPreview priceLabel="Sale price" price={previewPrice} terms={sellerTerms} />}
        <div className="glint-sdk-inline">
          <label className="glint-field">
            <span>Starts</span>
            <input type="datetime-local" value={startsAt} onChange={e => setStartsAt(e.target.value)} required />
          </label>
          <label className="glint-field">
            <span>Ends</span>
            <input type="datetime-local" value={endsAt} onChange={e => setEndsAt(e.target.value)} required />
          </label>
        </div>
        <button type="submit" className="glint-button" disabled={busy || previewPrice < 50}>
          {sale ? "Update sale" : "Start sale"}
        </button>
      </form>
    </Section>
  );
}

function Payouts({ returning = false }: { returning?: boolean }) {
  const { toast } = useApp();
  const payouts = useGlintResource(() => studioApi.payouts(false), []);
  const [country, setCountry] = useState("US"),
    [busy, setBusy] = useState(false),
    [consent, setConsent] = useState(false),
    [accepting, setAccepting] = useState(false);
  const refreshed = useRef(false);
  const statusValue = payouts.value?.status;
  useEffect(() => {
    if (refreshed.current || !statusValue) return;
    if (!returning && (statusValue === "ready" || statusValue === "not-started")) return;
    refreshed.current = true;
    let live = true;
    studioApi
      .payouts(true)
      .then(fresh => {
        if (live) payouts.set(fresh);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [returning, statusValue, payouts]);
  if (payouts.loading && !payouts.value) return <GlintLoader label="Loading payouts…" />;
  if (payouts.error || !payouts.value)
    return <GlintError message={payouts.error || "Payouts couldn't load."} retry={payouts.retry} />;
  const { status, available, countries, requirements } = payouts.value;
  const accountBlocked = requirements && !requirements.account.complete;
  const needsAgreement = !accountBlocked && requirements && !requirements.agreement.complete;
  const needsIdentity = !accountBlocked && !needsAgreement && requirements && !requirements.identity.complete;
  const acceptAgreement = async () => {
    const agreement = requirements?.agreement;
    if (!agreement?.policyId || !agreement.version || !agreement.digest || !agreement.consentText || !consent) return;
    setAccepting(true);
    try {
      await studioApi.acceptSellerAgreement({
        policyId: agreement.policyId,
        version: agreement.version,
        digest: agreement.digest,
        consentText: agreement.consentText,
      });
      setConsent(false);
      payouts.retry();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not save your acceptance. Try again.");
    } finally {
      setAccepting(false);
    }
  };
  const start = async () => {
    setBusy(true);
    try {
      window.location.assign((await studioApi.startPayouts(countries.length ? country : undefined)).url);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Payout setup couldn't open.");
      setBusy(false);
      payouts.retry();
    }
  };
  return (
    <div className="studio-sheet-body">
      <p>
        {status === "ready"
          ? "Payouts are set up. Paid games can be published."
          : "Set up payouts before publishing a paid game. Free games don't need them."}
      </p>
      {!available ? (
        <p className="glint-muted">Payouts aren't available right now.</p>
      ) : status !== "ready" ? (
        accountBlocked ? (
          <div className="studio-payout-step" role="status">
            <p>{requirements.account.message || "Your account is not currently eligible for paid payouts."}</p>
            {requirements.account.message?.toLowerCase().includes("verify your email") && (
              <div className="glint-actions">
                <Link className="glint-button" to={glintPath("/verify-email")}>
                  Verify email
                </Link>
              </div>
            )}
          </div>
        ) : needsAgreement ? (
          <div className="studio-payout-step">
            <h2 className="studio-payout-step-title">Accept the Foundry Creator Payout Agreement</h2>
            <p className="glint-muted">
              Accept once to cover Stripe payouts across Glint, Marketplace, Courses, and Testing.
              {requirements.agreement.version ? ` (Version ${requirements.agreement.version})` : ""}
            </p>
            <p>
              <a
                className="studio-link"
                href={`${FOUNDRY_ORIGIN}/marketplace/seller-agreement`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Read the Creator Payout Agreement
              </a>
            </p>
            <label className="glint-check">
              <input type="checkbox" checked={consent} disabled={accepting} onChange={event => setConsent(event.target.checked)} />
              <span>{requirements.agreement.consentText}</span>
            </label>
            <div className="glint-actions">
              <button
                type="button"
                className="glint-button glint-button-accent"
                disabled={!consent || accepting}
                onClick={() => void acceptAgreement()}
              >
                {accepting ? "Saving…" : "Accept Payout Agreement"}
              </button>
            </div>
          </div>
        ) : needsIdentity ? (
          <div className="studio-payout-step">
            <h2 className="studio-payout-step-title">Verify your identity</h2>
            <p className="glint-muted">
              Verify your identity with a government-issued ID on Foundry before connecting Stripe payouts. This usually takes a few
              minutes.
            </p>
            <div className="glint-actions">
              <a
                className="glint-button glint-button-accent"
                href={`${FOUNDRY_ORIGIN}/workspace/security#identity`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Verify identity
              </a>
              <button type="button" className="glint-button" onClick={payouts.retry}>
                Check status
              </button>
            </div>
          </div>
        ) : (
          <div className="glint-actions">
            {countries.length > 0 && (
              <label className="glint-select">
                <span>Country</span>
                <select value={country} onChange={event => setCountry(event.target.value)}>
                  {countries.map(code => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button type="button" className="glint-button" disabled={busy} onClick={start}>
              {status === "not-started" ? "Set up payouts" : "Finish payout setup"}
            </button>
          </div>
        )
      ) : null}
    </div>
  );
}

function OrderRow({ order, onChange }: { order: StudioOrder; onChange: () => void }) {
  const { toast, data } = useApp();
  const line = order.lines[0];
  const remaining = line ? line.productAmount - line.refunded : 0;
  const [thread, setThread] = useState<string>(),
    [refunding, setRefunding] = useState(false);
  const [amount, setAmount] = useState((remaining / 100).toFixed(2)),
    [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false);
  const requestId = useRef(crypto.randomUUID());
  const ticket = order.requests[0];

  const refund = async (event: FormEvent) => {
    event.preventDefault();
    if (!line) return;
    const cents = Math.round(Number(amount) * 100);
    if (!Number.isFinite(cents) || cents < 1 || cents > remaining)
      return toast(`Refund between $0.01 and ${dollars(remaining)}.`);
    setBusy(true);
    try {
      await supportApi.refund(order.id, {
        requestId: requestId.current,
        reason: reason.trim(),
        ...(ticket ? { ticketId: ticket.id } : {}),
        allocations: [{ lineId: line.id, amount: cents }],
      });
      requestId.current = crypto.randomUUID();
      toast("Refund started. The buyer is refunded through Stripe.");
      setRefunding(false);
      onChange();
    } catch (error) {
      toast(error instanceof Error ? error.message : "The refund didn't start. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const resolve = async (id: string) => {
    try {
      await supportApi.resolve(id, "Resolved by the creator in Glint Studio.");
      onChange();
    } catch (error) {
      toast(error instanceof Error ? error.message : "That didn't work. Try again.");
    }
  };

  return (
    <li className="glint-order">
      <div className="glint-purchase-line">
        <span>
          <strong>{line?.title || "Game"}</strong>{" "}
          <span className="glint-muted">
            · {order.buyer} ·{" "}
            {new Date(order.paidAt || order.createdAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </span>
        </span>
        <span className="glint-num">
          {dollars(order.total)}
          {order.state === "refunded" ? " · Refunded" : order.state === "partially-refunded" ? " · Partly refunded" : ""}
        </span>
      </div>
      {order.requests.map(request => (
        <div key={request.id} className="glint-request">
          <p>
            <strong>{request.kind === "refund" ? "Refund request" : "Support request"}</strong> · {requestState(request)}
            {request.subject ? <span className="glint-muted"> · {request.subject}</span> : null}
          </p>
          <div className="glint-actions">
            <button
              type="button"
              className="glint-link-button"
              aria-expanded={thread === request.id}
              onClick={() => setThread(current => (current === request.id ? undefined : request.id))}
            >
              {thread === request.id ? "Hide messages" : "Messages"}
            </button>
            {request.state !== "resolved" && request.state !== "escalated" && (
              <button type="button" className="glint-link-button" onClick={() => resolve(request.id)}>
                Mark resolved
              </button>
            )}
          </div>
          {thread === request.id && <SupportThread ticketId={request.id} me={data.session.profileId || ""} />}
        </div>
      ))}
      {order.canRefund &&
        remaining > 0 &&
        ["paid", "partially-refunded"].includes(order.state) &&
        (refunding ? (
          <form className="glint-request" onSubmit={refund}>
            <label className="glint-field">
              <span>Refund amount (USD, up to {dollars(remaining)})</span>
              <input
                type="number"
                min={0.01}
                max={remaining / 100}
                step={0.01}
                value={amount}
                onChange={event => setAmount(event.target.value)}
                required
              />
            </label>
            <label className="glint-field">
              <span>Reason (kept with the order)</span>
              <textarea value={reason} onChange={event => setReason(event.target.value)} rows={2} minLength={10} maxLength={2000} required />
            </label>
            <div className="glint-actions">
              <button type="submit" className="glint-button" disabled={busy || reason.trim().length < 10}>
                Refund
              </button>
              <button type="button" className="glint-button" onClick={() => setRefunding(false)}>
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <button type="button" className="glint-link-button" onClick={() => setRefunding(true)}>
            Issue a refund
          </button>
        ))}
    </li>
  );
}

function Orders() {
  const { toast } = useApp();
  const orders = useGlintResource(() => supportApi.orders(), []);
  const [extra, setExtra] = useState<StudioOrder[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    setExtra([]);
    setCursor(undefined);
  }, [orders.value]);

  if (orders.loading && !orders.value) return <GlintLoader label="Loading orders…" />;
  if (orders.error || !orders.value)
    return <GlintError message={orders.error || "Orders couldn't load."} retry={orders.retry} />;
  const items = [...orders.value.items, ...extra];
  const nextCursor = cursor !== undefined ? cursor : orders.value.nextCursor;

  const loadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await supportApi.orders(nextCursor);
      setExtra(prev => [...prev, ...page.items]);
      setCursor(page.nextCursor);
    } catch (error) {
      toast(error instanceof Error ? error.message : "More orders couldn't load. Try again.");
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="studio-sheet-body">
      {items.length ? (
        <>
          <ul className="glint-purchases">
            {items.map(order => (
              <OrderRow key={order.id} order={order} onChange={orders.retry} />
            ))}
          </ul>
          {nextCursor && (
            <button type="button" className="glint-button" disabled={loadingMore} onClick={() => void loadMore()}>
              {loadingMore ? "Loading…" : "Load more orders"}
            </button>
          )}
        </>
      ) : (
        <p className="studio-blank">No orders yet. Sales of your paid games show up here.</p>
      )}
      <p className="glint-muted">
        Buyers ask for refunds under the policy you chose for the game. If a request goes seven days without your answer, or if
        they appeal a resolved decision, Foundry support steps in.
      </p>
    </div>
  );
}

function Storage() {
  const storage = useGlintResource(() => studioApi.storage(), []);
  if (storage.loading && !storage.value) return <GlintLoader label="Loading storage…" />;
  if (storage.error || !storage.value)
    return <GlintError message={storage.error || "Storage couldn't load."} retry={storage.retry} />;
  const { usedBytes, limitBytes } = storage.value;
  return (
    <div className="studio-sheet-body">
      <p className="studio-figure">
        <span className="glint-num">{sizeLabel(usedBytes)}</span>
        {limitBytes !== null ? (
          <>
            {" "}
            of <span className="glint-num">{sizeLabel(limitBytes)}</span>
          </>
        ) : (
          ""
        )}{" "}
        used, across everything you store on Foundry.
      </p>
      {limitBytes !== null && (
        <div
          className="glint-meter-bar"
          role="progressbar"
          aria-label="Storage used"
          aria-valuemin={0}
          aria-valuemax={limitBytes}
          aria-valuenow={usedBytes}
        >
          <span style={{ width: `${Math.min(100, Math.round((usedBytes / Math.max(1, limitBytes)) * 100))}%` }} />
        </div>
      )}
    </div>
  );
}

export function StudioOrdersPage() {
  const { account } = useApp();
  if (!account) return <StudioSignedOut />;
  return (
    <StudioSheet title="Orders" lede="Sales of your paid games, with any refund or support requests from buyers.">
      <Orders />
    </StudioSheet>
  );
}

export function StudioPayoutsPage() {
  const { account } = useApp();
  const [params] = useSearchParams();
  if (!account) return <StudioSignedOut />;
  const returning = params.get("payment") === "return";
  return (
    <StudioSheet
      title="Sales & Payouts"
      lede="One Stripe Connect payout account shared with Foundry Store and Courses, plus paid game orders and shared storage."
    >
      {returning && (
        <p className="glint-note" role="status">
          Back from payout setup. Your status below updates once Stripe confirms it.
        </p>
      )}
      <div className="studio-entries">
        <Section title="Stripe Payouts" id="payouts">
          <Payouts returning={returning} />
          <div className="glint-actions" style={{ marginTop: 12 }}>
            <a className="glint-button" href={foundryUrl("/workspace/store")}>
              Manage Store &amp; Payouts in Foundry
            </a>
          </div>
        </Section>
        <Section title="Orders & Refunds" id="orders">
          <Orders />
        </Section>
        <Section title="Shared Storage" id="storage">
          <Storage />
        </Section>
      </div>
    </StudioSheet>
  );
}

export function StudioStoragePage() {
  const { account } = useApp();
  if (!account) return <StudioSignedOut />;
  return (
    <StudioSheet title="Storage" lede="The space your builds, covers, screenshots and manuals take up.">
      <Storage />
    </StudioSheet>
  );
}

/** Legacy deep link for Game Manuals: each game's manuals live inside its SDK & Features tab. */
export function StudioDocsPage() {
  const { account } = useApp();
  const [params, setParams] = useSearchParams();
  const games = useGlintResource(
    () => (account ? studioApi.games() : Promise.resolve({ items: [] as GlintGame[] })),
    [account?.email],
  );
  if (!account) return <StudioSignedOut />;
  const items = games.value?.items || [];
  const selected = items.find(game => game.id === params.get("game")) || items[0];
  return (
    <StudioSheet title="Game Manuals" lede="PDF manuals, controls guides, and terms attached to each game's page.">
      <p className="glint-muted" style={{ marginTop: 0 }}>
        Looking for developer documentation? Read the{" "}
        <a href={`${FOUNDRY_ORIGIN}/help/developers/glint-sdk`}>Glint SDK Docs</a>.
      </p>
      {games.loading && !games.value ? (
        <GlintLoader label="Loading your games…" />
      ) : !games.value ? (
        <GlintError message={games.error || "Your games couldn't load."} retry={games.retry} />
      ) : !selected ? (
        <div className="studio-sheet-body">
          <p className="glint-muted">
            Create a game in <Link to={glintPath("/studio")}>Releases</Link> first, then add its manuals in its SDK &amp; Features tab.
          </p>
        </div>
      ) : (
        <>
          {items.length > 1 && (
            <label className="glint-field studio-docs-game">
              <span>Game</span>
              <select
                value={selected.id}
                onChange={event => setParams({ game: event.target.value }, { replace: true })}
              >
                {items.map(game => (
                  <option key={game.id} value={game.id}>
                    {game.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <GameDocuments key={selected.id} gameId={selected.id} />
        </>
      )}
    </StudioSheet>
  );
}
