import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check } from "@/components/icons";
import { foundryUrl, glintPath } from "../../domain/origins";
import { dollars, type GlintPassOffer, type GlintPassStatus } from "../api";

/** Glint Pass's offer and the viewer's subscription, as /glint/pass returns them. */
export type GlintPassState = { offer: GlintPassOffer; status: GlintPassStatus };

/** The Glint Pass band on the home page, for anyone without an active Pass. */
export function PassBandView({ pass }: { pass?: GlintPassState }) {
  if (!pass || pass.status.active) return null;
  const { offer } = pass;
  return (
    <section className="glint-band" aria-label="Player Pass">
      <div className="glint-band-copy">
        <h2>Unmetered play on free games</h2>
        <p>
          Hosting browser builds and multiplayer relays costs money. Player Pass is{" "}
          <span className="glint-num">{dollars(offer.monthly)}/month</span> (included with Foundry Complete) for unmetered free-game play, ad-free games and live streams, and live chat perks.
          Paid games are bought once directly from their creators.
        </p>
      </div>
      <Link className="glint-button" to={glintPath("/glint-pass")}>
        See Player Pass
      </Link>
    </section>
  );
}

export function PassHeader() {
  return (
    <header className="glint-pass-head">
      <h1>Player Pass</h1>
      <p className="glint-lede">
        Unlimited browser play on free games, ad-free games and live streams, and live chat perks. Included with Foundry Complete.
      </p>
    </header>
  );
}

/** The Glint Pass offer: the billing switch, the price and `action` (review or confirm). */
export function PassOfferView({
  offer,
  annual,
  onAnnualChange,
  notices,
  action,
}: {
  offer: GlintPassOffer;
  annual: boolean;
  onAnnualChange?: (annual: boolean) => void;
  notices?: ReactNode;
  action: ReactNode;
}) {
  const amount = annual ? offer.annual : offer.monthly;
  const interval = annual ? "year" : "month";
  const annualSavings = Math.max(0, offer.monthly * 12 - offer.annual);
  return (
    <section className="glint-pass-ticket glint-pass-offer" aria-label="Choose Player Pass billing">
      {notices}
      <div className="glint-switch" role="radiogroup" aria-label="Billing">
        <button
          type="button"
          role="radio"
          aria-checked={!annual}
          className={!annual ? "is-active" : ""}
          onClick={() => onAnnualChange?.(false)}
        >
          Monthly
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={annual}
          className={annual ? "is-active" : ""}
          onClick={() => onAnnualChange?.(true)}
        >
          Annual{annualSavings > 0 ? ` (save ${dollars(annualSavings)})` : ""}
        </button>
      </div>
      <p className="glint-price">
        <span className="glint-num">{dollars(amount)}</span>{" "}
        <span className="glint-muted">/ {interval}</span>
      </p>
      {annual && (
        <p className="glint-muted glint-num">
          Equivalent to {dollars(Math.round(offer.annual / 12))}/month, billed annually.
        </p>
      )}
      {action}
    </section>
  );
}

/** Opens the review of a Glint Pass subscription, or says the Pass can't be bought now. */
export function PassReviewButton({
  offer,
  annual,
  disabled = false,
  onClick,
}: {
  offer: GlintPassOffer;
  annual: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  const amount = annual ? offer.annual : offer.monthly;
  const interval = annual ? "year" : "month";
  return (
    <button
      type="button"
      className="glint-button glint-button-accent glint-button-large"
      disabled={disabled || !offer.available}
      onClick={onClick}
    >
      {offer.available ? `Review Player Pass · ${dollars(amount)}/${interval}` : "Player Pass isn't available right now"}
    </button>
  );
}

export function PassIncluded() {
  return (
    <section className="glint-pass-included" aria-labelledby="glint-pass-included">
      <h2 id="glint-pass-included">What's included</h2>
      <ul className="glint-check-list">
        <li>
          <Check size={18} aria-hidden="true" />
          Unmetered play on every free game on Glint
        </li>
        <li>
          <Check size={18} aria-hidden="true" />
          PASS badge in Code with Me Live Chat and Showdowns Arena Chat
        </li>
        <li>
          <Check size={18} aria-hidden="true" />
          Covers browser build hosting and multiplayer relays
        </li>
        <li>
          <Check size={18} aria-hidden="true" />
          Ad-free games and live streams
        </li>
        <li>
          <Check size={18} aria-hidden="true" />
          <span>
            Included with <a href={foundryUrl("/pricing")}>Foundry Complete</a>, or standalone on Free
          </span>
        </li>
      </ul>
    </section>
  );
}

/** What Player Pass means for a creator's free game, said the same way wherever it appears. */
export const GLINT_PASS_CREATOR_NOTE =
  "Free games don't earn money from Player Pass. Player Pass pays for hosting free games and the tools behind Glint. To earn from a game, sell it.";

/** How Player Pass compares with playing as a guest or on a free account, and what it means for creators. */
export function PassDetails() {
  return (
    <>
      <div className="glint-table-wrap">
        <table className="glint-table">
          <caption className="sr-only">Guest, free account, and Player Pass comparison</caption>
          <thead>
            <tr>
              <th scope="col">Feature</th>
              <th scope="col">Guest</th>
              <th scope="col">Free account</th>
              <th scope="col">Player Pass</th>
            </tr>
          </thead>
          <tbody>
            <tr><th scope="row">Free games</th><td>15 min / month</td><td>5 hours / month</td><td>Unlimited</td></tr>
            <tr><th scope="row">Live &amp; Arena Chat badge</th><td>-</td><td>-</td><td>PASS badge</td></tr>
            <tr><th scope="row">Cloud saves &amp; leaderboards</th><td>Migrates on sign-in</td><td>Included</td><td>Included</td></tr>
            <tr><th scope="row">Demos of paid games</th><td>15 minutes each</td><td>15 minutes each</td><td>15 minutes each</td></tr>
            <tr><th scope="row">Paid games</th><td>Sign in required</td><td>Separate purchase</td><td>Separate purchase</td></tr>
          </tbody>
        </table>
      </div>
      <section className="glint-card">
        <h2>For game creators</h2>
        <p>{GLINT_PASS_CREATOR_NOTE}</p>
      </section>
    </>
  );
}
