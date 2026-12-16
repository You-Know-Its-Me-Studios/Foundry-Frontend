import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Play } from "@/components/icons";
import { ProoflineBadge } from "../../components/BrandMarks";
import { IdentityGate } from "../../components/IdentityGate";
import { Avatar } from "../../components/ui/avatar";
import { MediaImage } from "../../components/ui/media";
import { authenticationPath } from "../../domain/application";
import { isRestrictedRating } from "../../domain/content-rating";
import { glintPath } from "../../domain/origins";
import {
  clockLabel,
  dollars,
  priceLabel,
  type GlintCard,
  type GlintGamePage as GamePageData,
  type GlintGenre,
  type GlintMe,
  type GlintPassOffer,
} from "../api";
import { FollowButton } from "./BrowseViews";
import { Cover, genreLabel, mobileLabel, PresenceBadge, SaleBadge } from "./GamePrimitives";

/** The game page's heading: its genres, title and live badges. */
export function GameHeadCopy({ data, genres }: { data: GamePageData; genres?: GlintGenre[] }) {
  const { game } = data;
  const playingNow = data.playingNow || 0;
  const waitingPlayers = data.waitingPlayers || 0;
  const openRooms = data.openRooms || 0;
  return (
    <div className="glint-game-head-copy">
      {game.genres.length > 0 && (
        <p className="glint-genres">
          {game.genres.map(value => (
            <Link key={value} className="glint-chip" to={glintPath(`/genres/${value}`)}>
              {genreLabel(genres, value)}
            </Link>
          ))}
        </p>
      )}
      <h1>{game.title}</h1>
      {(playingNow > 0 || waitingPlayers > 0 || openRooms > 0 || game.sale || game.mobileOptimized) && (
        <div className="glint-side-badges">
          {game.mobileOptimized && <span className="glint-mobile-badge">{mobileLabel(game)}</span>}
          {waitingPlayers > 0 && <PresenceBadge waitingPlayers={waitingPlayers} />}
          {openRooms > 0 && <PresenceBadge openRooms={openRooms} />}
          {playingNow > 0 && <PresenceBadge playingNow={playingNow} />}
          <SaleBadge sale={game.sale} />
        </div>
      )}
    </div>
  );
}

export function GameCreator({ creator, onFollowChange }: { creator: GamePageData["creator"]; onFollowChange: (on: boolean) => void }) {
  const prooflineEarned = Boolean(creator.proofline?.earned);
  const badgeLabel = "Proofline Approved";
  return (
    <div className="glint-creator">
      <Link to={glintPath(`/creators/${creator.handle}`)} className="glint-creator-link">
        <Avatar person={creator} size="small" />
        <span>{creator.name}</span>
        {prooflineEarned && (
          <span className="glint-creator-verified" title={badgeLabel}>
            <ProoflineBadge size="small" earned label={badgeLabel} />
            <span className="glint-verified-pill">Proofline</span>
          </span>
        )}
      </Link>
      <FollowButton
        creatorId={creator.id}
        following={creator.viewerFollows}
        self={creator.self}
        onChange={onFollowChange}
      />
    </div>
  );
}

/** The stage before anyone presses Play: the game's cover. */
export function StageCover({ game }: { game: GlintCard }) {
  return (
    <div className="glint-stage-idle">
      <Cover game={game} priority sizes="(max-width: 960px) 100vw, 68vw" />
    </div>
  );
}

export function GameScreenshots({
  game,
  onOpen,
}: {
  game: GlintCard;
  onOpen?: (index: number, button: HTMLButtonElement) => void;
}) {
  if (!game.screenshots.length) return null;
  return (
    <div className="glint-shots" aria-label="Screenshots">
      {game.screenshots.map((shot, idx) => (
        <button
          key={shot.id}
          type="button"
          className="glint-shot-button"
          aria-label={`View screenshot ${idx + 1} of ${game.screenshots.length}`}
          onClick={event => onOpen?.(idx, event.currentTarget)}
        >
          <MediaImage
            mediaId={shot.id}
            media={shot}
            alt={`${game.title} screenshot ${idx + 1}`}
            className="glint-shot"
            sizes="(max-width: 700px) 80vw, 360px"
          />
        </button>
      ))}
    </div>
  );
}

/**
 * Ownership-first single primary CTA ladder for Game Detail.
 * Never flashes Buy while access is resolving; carries at most ONE filled lime button.
 */
export function AccessActionView({
  data,
  identityVerified,
  me,
  mobileScreen,
  passOffer,
  isPreview,
  inviteCode,
  roomFullNotice,
  purchasePending,
  buying,
  busy,
  buyPanel,
  onBuy,
  onSignIn,
  onLaunch,
  onInlineLaunch,
}: {
  data: GamePageData;
  identityVerified: boolean;
  me: GlintMe | null;
  mobileScreen: boolean;
  passOffer: GlintPassOffer | null;
  isPreview: boolean;
  inviteCode: string | null;
  roomFullNotice: boolean;
  purchasePending: boolean;
  buying: boolean;
  busy: boolean;
  /** The purchase panel, shown while `buying`. */
  buyPanel: ReactNode;
  onBuy?: () => void;
  onSignIn?: () => void;
  onLaunch?: (mode: "game" | "demo", withRoom?: boolean) => void;
  onInlineLaunch?: (mode: "game" | "demo") => void;
}) {
  const { game, viewer } = data;
  const paid = game.price > 0;
  const owned = viewer.owned || viewer.manager;
  const activePrice = game.sale ? game.sale.price : game.price;
  const gated = isRestrictedRating(game.contentRating) && !viewer.manager && !identityVerified;
  const freeMeter = me?.meter;
  const freeExhausted = !paid && !owned && Boolean(freeMeter && !freeMeter.pass && freeMeter.free.remaining <= 0);

  if (gated) {
    return <IdentityGate rating={game.contentRating!} action="play" onSignIn={onSignIn} className="identity-gate glint-gate" />;
  }

  // Desktop Only: strictly blocked on mobile screens and the app (including for creators/managers).
  const desktopOnly = !game.mobileOptimized && !game.mobileOnly;
  if (desktopOnly && mobileScreen) {
    return (
      <div className="glint-access-box" role="status">
        <p>
          <strong>Desktop Only</strong>
        </p>
        <p className="glint-note">
          This game is built for desktop computers. Open this page on a desktop computer to{" "}
          {paid && !owned ? "buy and play it" : "play it"}.
        </p>
      </div>
    );
  }

  // Mobile Only: nothing to play or buy from a desktop-size screen. The creator's team can still test it anywhere.
  if (game.mobileOnly && !mobileScreen && !viewer.manager) {
    return (
      <div className="glint-access-box" role="status">
        <p>
          <strong>Mobile Only</strong>
        </p>
        <p className="glint-note">
          This game is built for phones and tablets. Open this page on a phone or tablet to{" "}
          {paid && !owned ? "buy and play it" : "play it"}.
        </p>
      </div>
    );
  }

  if (!owned && !paid && me === null) {
    return (
      <div className="glint-access-box" role="status" aria-live="polite">
        <span className="glint-access-skeleton">Checking access…</span>
      </div>
    );
  }

  const openRooms = data.openRooms || 0;
  const hasJoinableRoom = Boolean(inviteCode) || openRooms > 0;

  // 1. Owned paid game or Studio manager preview
  if (owned) {
    return (
      <div className="glint-access-box">
        {roomFullNotice && (
          <p className="glint-note" role="status">
            That room just filled. {openRooms > 0 ? "Join another open room or start a new game." : "Start a new game below."}
          </p>
        )}
        <div className="glint-access-primary">
          <button
            type="button"
            className="glint-button glint-button-accent glint-button-play"
            disabled={busy || !game.build}
            onClick={() => onLaunch?.("game", hasJoinableRoom)}
          >
            <Play size={18} weight="fill" aria-hidden="true" />
            {!game.build ? "No build yet" : isPreview ? "Play preview" : hasJoinableRoom ? "Join room" : "Play game"}
          </button>
          {!game.advanced && game.build && (
            <button type="button" className="glint-button" disabled={busy} onClick={() => onInlineLaunch?.("game")}>
              Play on this page
            </button>
          )}
        </div>
        {viewer.owned && <p className="glint-access-status">Owned · Online-only browser game in your Library</p>}
        {isPreview && <p className="glint-muted">Preview plays without using free hours or counting toward analytics.</p>}
      </div>
    );
  }

  // 2. Paid game with available demo
  if (paid && game.demo && data.meter.demoRemaining !== 0) {
    const remaining = data.meter.demoRemaining;
    const hasStartedDemo = remaining !== null && remaining > 0 && remaining < 900;
    return (
      <div className="glint-access-box">
        <div className="glint-access-primary">
          <button
            type="button"
            className="glint-button glint-button-accent glint-button-play"
            disabled={busy}
            onClick={() => onLaunch?.("demo", false)}
          >
            <Play size={18} weight="fill" aria-hidden="true" />
            {hasStartedDemo ? `Resume demo · ${clockLabel(remaining)} left` : "Play 15-minute demo"}
          </button>
          {purchasePending ? (
            <button type="button" className="glint-button" disabled>
              Checking your payment…
            </button>
          ) : !isPreview && !buying ? (
            <button type="button" className="glint-button" onClick={onBuy}>
              Buy game · <span className="glint-num">{priceLabel(activePrice)}</span> once
            </button>
          ) : null}
          {isPreview && (
            <button type="button" className="glint-button" disabled>
              Purchases disabled in preview
            </button>
          )}
        </div>
        {!game.advanced && (
          <button type="button" className="glint-link-button" disabled={busy} onClick={() => onInlineLaunch?.("demo")}>
            Play demo on this page
          </button>
        )}
        <p className="glint-muted">
          Play the 15-minute demo without signing in. Paid games are separate purchases for online-only browser play.
        </p>
        {buying && !isPreview && !purchasePending && buyPanel}
      </div>
    );
  }

  // 3. Paid game with exhausted demo or no demo
  if (paid) {
    const demoUsed = Boolean(game.demo && data.meter.demoRemaining === 0);
    return (
      <div className="glint-access-box">
        {purchasePending ? (
          <div className="glint-access-primary">
            <button type="button" className="glint-button" disabled>
              Checking your payment…
            </button>
          </div>
        ) : !buying ? (
          <div className="glint-access-primary">
            {isPreview ? (
              <button type="button" className="glint-button" disabled>
                Purchases disabled in preview
              </button>
            ) : (
              <button
                type="button"
                className="glint-button glint-button-accent glint-button-large"
                onClick={onBuy}
              >
                Buy game · <span className="glint-num">{priceLabel(activePrice)}</span> once
              </button>
            )}
          </div>
        ) : (
          buyPanel
        )}
        <p className="glint-muted">
          {demoUsed
            ? "You've used this game's 15-minute demo. Paid games are separate purchases for online-only browser play."
            : "One-time purchase for online-only browser play. Paid games are separate from Player Pass."}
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
      timeZone: "UTC",
    });
    const monthlyLabel = passOffer ? `${dollars(passOffer.monthly)}/month` : null;
    return (
      <div className="glint-access-box">
        <p className="glint-note" role="status">
          {freeMeter.guest
            ? "You've used your 15 minutes of guest play for this month."
            : freeMeter.needsVerification
              ? "You've used this month's play time for unverified accounts."
              : "You've used your free play hours for this month."}{" "}
          Resets {resetDate} (UTC).
        </p>
        <div className="glint-access-primary">
          {freeMeter.guest ? (
            <>
              <Link
                className="glint-button glint-button-accent glint-button-large"
                to={authenticationPath(glintPath("/register"), "foundry", glintPath(`/games/${game.slug}`))}
              >
                Create free account (5h/month)
              </Link>
              <Link className="glint-button" to={glintPath("/glint-pass")}>
                {monthlyLabel ? `Get Player Pass · ${monthlyLabel}` : "See Player Pass"}
              </Link>
            </>
          ) : freeMeter.needsVerification ? (
            <Link className="glint-button glint-button-accent glint-button-large" to={glintPath("/verify-email")}>
              Verify email for 5 free hours/month
            </Link>
          ) : (
            <Link className="glint-button glint-button-accent glint-button-large" to={glintPath("/glint-pass")}>
              {monthlyLabel ? `Get Player Pass · ${monthlyLabel}` : "See Player Pass"}
            </Link>
          )}
        </div>
        <p className="glint-muted">Unlimited time on free games. Paid games are separate purchases.</p>
      </div>
    );
  }

  // 5. Free game with allowance remaining or active Glint Pass
  return (
    <div className="glint-access-box">
      {roomFullNotice && (
        <p className="glint-note" role="status">
          That room just filled. {openRooms > 0 ? "Join another open room or start a new game." : "Start a new game below."}
        </p>
      )}
      <div className="glint-access-primary">
        <button
          type="button"
          className="glint-button glint-button-accent glint-button-play"
          disabled={busy || !game.build}
          onClick={() => onLaunch?.("game", hasJoinableRoom)}
        >
          <Play size={18} weight="fill" aria-hidden="true" />
          {!game.build ? "No build yet" : hasJoinableRoom ? "Join room" : "Play game"}
        </button>
        {!game.advanced && game.build && (
          <button type="button" className="glint-button" disabled={busy} onClick={() => onInlineLaunch?.("game")}>
            Play on this page
          </button>
        )}
      </div>
      <p className="glint-muted">
        {freeMeter?.pass ? "Included with Player Pass" : "Free to play"}
      </p>
    </div>
  );
}
