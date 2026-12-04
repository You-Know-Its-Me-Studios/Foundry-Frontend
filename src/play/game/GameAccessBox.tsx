import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Play } from "@/components/icons";
import { useApp } from "../../app/state";
import { IdentityGate } from "../../components/IdentityGate";
import { isRestrictedRating } from "../../domain/content-rating";
import { playPath } from "../../domain/origins";
import {
  clockLabel,
  dollars,
  durationLabel,
  playApi,
  priceLabel,
  type PlayGamePage as GamePageData,
  type PlayPassOffer,
} from "../api";
import { usePlayMe, useSignIn } from "../PlayApp";
import { BuyPanel } from "../purchase";
import { usePlayMobileScreen } from "../surface";

/**
 * Ownership-first single primary CTA ladder for Game Detail.
 * Never flashes Buy while access is resolving; carries at most ONE filled lime button.
 */
export function AccessActionBox({
  data,
  isPreview,
  inviteCode,
  roomFullNotice,
  purchasePending,
  buying,
  setBuying,
  onLaunch,
  onInlineLaunch,
  busy,
}: {
  data: GamePageData;
  isPreview: boolean;
  inviteCode: string | null;
  roomFullNotice: boolean;
  purchasePending: boolean;
  buying: boolean;
  setBuying: (value: boolean) => void;
  onLaunch: (mode: "game" | "demo", withRoom?: boolean) => void;
  onInlineLaunch: (mode: "game" | "demo") => void;
  busy: boolean;
}) {
  const { account } = useApp(),
    signIn = useSignIn(),
    { me } = usePlayMe();
  const mobileScreen = usePlayMobileScreen();
  const [passOffer, setPassOffer] = useState<PlayPassOffer | null>(null);
  const { game, viewer } = data;
  const paid = game.price > 0;
  const owned = viewer.owned || viewer.manager;
  const activePrice = game.sale ? game.sale.price : game.price;
  const gated = isRestrictedRating(game.contentRating) && !viewer.manager && !account?.identityVerified;
  const freeMeter = me?.meter;
  const freeExhausted = !paid && !owned && Boolean(freeMeter && !freeMeter.pass && freeMeter.free.remaining <= 0);

  useEffect(() => {
    if (!freeExhausted) return;
    let alive = true;
    playApi.pass().then(
      res => alive && setPassOffer(res.offer),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [freeExhausted]);

  if (gated) {
    return <IdentityGate rating={game.contentRating!} action="play" onSignIn={signIn} className="identity-gate play-gate" />;
  }

  // Desktop Only: strictly blocked on mobile screens and the app (including for creators/managers).
  const desktopOnly = !game.mobileOptimized && !game.mobileOnly;
  if (desktopOnly && mobileScreen) {
    return (
      <div className="play-access-box" role="status">
        <p>
          <strong>Desktop Only</strong>
        </p>
        <p className="play-note">
          This game is built for desktop computers. Open this page on a desktop computer to{" "}
          {paid && !owned ? "buy and play it" : "play it"}.
        </p>
      </div>
    );
  }

  // Mobile Only: nothing to play or buy from a desktop-size screen. The creator's team can still test it anywhere.
  if (game.mobileOnly && !mobileScreen && !viewer.manager) {
    return (
      <div className="play-access-box" role="status">
        <p>
          <strong>Mobile Only</strong>
        </p>
        <p className="play-note">
          This game is built for phones and tablets. Open this page on a phone or tablet to{" "}
          {paid && !owned ? "buy and play it" : "play it"}.
        </p>
      </div>
    );
  }

  if (!owned && !paid && me === null) {
    return (
      <div className="play-access-box" role="status" aria-live="polite">
        <span className="play-access-skeleton">Checking access…</span>
      </div>
    );
  }

  const openRooms = data.openRooms || 0;
  const hasJoinableRoom = Boolean(inviteCode) || openRooms > 0;

  // 1. Owned paid game or Studio manager preview
  if (owned) {
    return (
      <div className="play-access-box">
        {roomFullNotice && (
          <p className="play-note" role="status">
            That room just filled. {openRooms > 0 ? "Join another open room or start a new game." : "Start a new game below."}
          </p>
        )}
        <div className="play-access-primary">
          <button
            type="button"
            className="play-button play-button-accent play-button-large"
            disabled={busy || !game.build}
            onClick={() => onLaunch("game", hasJoinableRoom)}
          >
            <Play size={18} weight="fill" aria-hidden="true" />
            {!game.build ? "No build yet" : isPreview ? "Play preview" : hasJoinableRoom ? "Join room" : "Play game"}
          </button>
          {!game.advanced && game.build && (
            <button type="button" className="play-button" disabled={busy} onClick={() => onInlineLaunch("game")}>
              Play on this page
            </button>
          )}
        </div>
        {viewer.owned && <p className="play-access-status">Owned · Online-only browser game in your Library</p>}
        {isPreview && <p className="play-muted">Preview plays without using free hours or counting toward analytics.</p>}
      </div>
    );
  }

  // 2. Paid game with available demo
  if (paid && game.demo && data.meter.demoRemaining !== 0) {
    const remaining = data.meter.demoRemaining;
    const hasStartedDemo = remaining !== null && remaining > 0 && remaining < 900;
    return (
      <div className="play-access-box">
        <div className="play-access-primary">
          <button
            type="button"
            className="play-button play-button-accent play-button-large"
            disabled={busy}
            onClick={() => onLaunch("demo", false)}
          >
            <Play size={18} weight="fill" aria-hidden="true" />
            {hasStartedDemo ? `Resume demo · ${clockLabel(remaining)} left` : "Play 15-minute demo"}
          </button>
          {purchasePending ? (
            <button type="button" className="play-button" disabled>
              Checking your payment…
            </button>
          ) : !isPreview && !buying ? (
            <button type="button" className="play-button" onClick={() => (account ? setBuying(true) : signIn())}>
              Buy game · <span className="play-num">{priceLabel(activePrice)}</span> once
            </button>
          ) : null}
          {isPreview && (
            <button type="button" className="play-button" disabled>
              Purchases disabled in preview
            </button>
          )}
        </div>
        {!game.advanced && (
          <button type="button" className="play-link-button" disabled={busy} onClick={() => onInlineLaunch("demo")}>
            Play demo on this page
          </button>
        )}
        <p className="play-muted">
          Play the 15-minute demo without signing in. Paid games are separate purchases for online-only browser play.
        </p>
        {buying && !isPreview && !purchasePending && (
          <BuyPanel slug={game.slug} gameTitle={game.title} onClose={() => setBuying(false)} />
        )}
      </div>
    );
  }

  // 3. Paid game with exhausted demo or no demo
  if (paid) {
    const demoUsed = Boolean(game.demo && data.meter.demoRemaining === 0);
    return (
      <div className="play-access-box">
        {purchasePending ? (
          <div className="play-access-primary">
            <button type="button" className="play-button" disabled>
              Checking your payment…
            </button>
          </div>
        ) : !buying ? (
          <div className="play-access-primary">
            {isPreview ? (
              <button type="button" className="play-button" disabled>
                Purchases disabled in preview
              </button>
            ) : (
              <button
                type="button"
                className="play-button play-button-accent play-button-large"
                onClick={() => (account ? setBuying(true) : signIn())}
              >
                Buy game · <span className="play-num">{priceLabel(activePrice)}</span> once
              </button>
            )}
          </div>
        ) : (
          <BuyPanel slug={game.slug} gameTitle={game.title} onClose={() => setBuying(false)} />
        )}
        <p className="play-muted">
          {demoUsed
            ? "You've used this game's 15-minute demo. Paid games are separate purchases for online-only browser play."
            : "One-time purchase for online-only browser play. Paid games are separate from Glint Pass."}
        </p>
      </div>
    );
  }

  // 4. Free game with exhausted monthly allowance
  if (freeExhausted && freeMeter) {
    const resetDate = new Date(freeMeter.free.resetsAt).toLocaleDateString(undefined, {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    const monthlyLabel = passOffer ? `${dollars(passOffer.monthly)}/month` : null;
    return (
      <div className="play-access-box">
        <p className="play-note" role="status">
          {freeMeter.guest
            ? "You've used your 15 minutes of guest play for this month."
            : freeMeter.needsVerification
              ? "You've used this month's play time for unverified accounts."
              : "You've used your free play hours for this month."}{" "}
          Resets {resetDate}.
        </p>
        <div className="play-access-primary">
          {freeMeter.guest ? (
            <>
              <button type="button" className="play-button play-button-accent play-button-large" onClick={signIn}>
                Sign in for 5 free hours/month
              </button>
              <Link className="play-button" to={playPath("/play-pass")}>
                {monthlyLabel ? `Get Glint Pass · ${monthlyLabel}` : "See Glint Pass"}
              </Link>
            </>
          ) : freeMeter.needsVerification ? (
            <Link className="play-button play-button-accent play-button-large" to={playPath("/verify-email")}>
              Verify email for 5 free hours/month
            </Link>
          ) : (
            <Link className="play-button play-button-accent play-button-large" to={playPath("/play-pass")}>
              {monthlyLabel ? `Get Glint Pass · ${monthlyLabel}` : "See Glint Pass"}
            </Link>
          )}
        </div>
        <p className="play-muted">Unlimited time on free games. Paid games are separate purchases.</p>
      </div>
    );
  }

  // 5. Free game with allowance remaining or active Glint Pass
  return (
    <div className="play-access-box">
      {roomFullNotice && (
        <p className="play-note" role="status">
          That room just filled. {openRooms > 0 ? "Join another open room or start a new game." : "Start a new game below."}
        </p>
      )}
      <div className="play-access-primary">
        <button
          type="button"
          className="play-button play-button-accent play-button-large"
          disabled={busy || !game.build}
          onClick={() => onLaunch("game", hasJoinableRoom)}
        >
          <Play size={18} weight="fill" aria-hidden="true" />
          {!game.build ? "No build yet" : hasJoinableRoom ? "Join room" : "Play game"}
        </button>
        {!game.advanced && game.build && (
          <button type="button" className="play-button" disabled={busy} onClick={() => onInlineLaunch("game")}>
            Play on this page
          </button>
        )}
      </div>
      <p className="play-muted">
        {freeMeter?.pass ? (
          "Included with your Pass"
        ) : freeMeter ? (
          <>
            <span className="play-num">{durationLabel(freeMeter.free.remaining)}</span> of free play left this month
          </>
        ) : (
          "Free to play"
        )}
      </p>
    </div>
  );
}
