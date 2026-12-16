import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Heart, Star } from "@/components/icons";
import { useApp } from "../../app/state";
import { RatingBadge } from "../../components/RatingBadge";
import { MediaImage } from "../../components/ui/media";
import { glintPath } from "../../domain/origins";
import {
  dollars,
  glintApi,
  priceLabel,
  type GlintActiveSale,
  type GlintCard,
  type GlintGenre,
} from "../api";
import { SignalIcon } from "../brand";
import { useSignIn } from "../sign-in";

export const genreLabel = (genres: GlintGenre[] | undefined, value: string) =>
  genres?.find(genre => genre.value === value)?.label || value;

/** Plain-text access line: Free, $6.00, or $6.00 · 15-min demo. */
export function gameMeta(game: GlintCard, genres?: GlintGenre[]) {
  const first = game.genres[0];
  const access = game.sale
    ? dollars(game.sale.price)
    : game.price > 0
      ? game.demo
        ? `${priceLabel(game.price)} · 15-min demo`
        : priceLabel(game.price)
      : "Free";
  const parts = [access];
  if (first) parts.push(genreLabel(genres, first));
  else if (game.creator?.name) parts.push(game.creator.name);
  return parts.join(" · ");
}

/**
 * Live activity label for Glint cards and detail panels.
 * Prefers open rooms / waiting players, else playing now. Never sums playing + waiting.
 * Uses a calm static live signal dot with zero pulsing animations.
 */
export function PresenceBadge({
  playingNow = 0,
  waitingPlayers = 0,
  openRooms = 0,
  compact = false,
}: {
  playingNow?: number;
  waitingPlayers?: number;
  openRooms?: number;
  compact?: boolean;
}) {
  if (!playingNow && !waitingPlayers && !openRooms) return null;
  const waiting = openRooms > 0 || waitingPlayers > 0;
  const label =
    waitingPlayers > 0
      ? `${waitingPlayers.toLocaleString("en-US")} looking for a match`
      : openRooms > 0
        ? compact
          ? `${openRooms} ${openRooms === 1 ? "room" : "rooms"} open`
          : `${openRooms.toLocaleString("en-US")} ${openRooms === 1 ? "room with seats open" : "rooms with seats open"}`
        : `${playingNow.toLocaleString("en-US")} playing now`;
  return (
    <span className={`glint-live-badge${waiting ? " is-waiting" : ""}`}>
      <span className="glint-live-dot" aria-hidden="true" />
      <span className="glint-num">{label}</span>
    </span>
  );
}

export function SaleBadge({ sale }: { sale?: GlintActiveSale | null }) {
  if (!sale) return null;
  return <span className="glint-sale-badge glint-num">-{sale.percent}%</span>;
}

export function Rating({ rating }: { rating: GlintCard["rating"] }) {
  if (!rating.count || rating.average === null) return <span className="glint-muted">No ratings yet</span>;
  return (
    <span className="glint-rating" aria-label={`Rated ${rating.average.toFixed(1)} out of 5 from ${rating.count} ratings`}>
      <Star size={14} weight="fill" aria-hidden="true" />
      <span className="glint-num">{rating.average.toFixed(1)}</span>
      <span className="glint-muted">({rating.count})</span>
    </span>
  );
}

/** A game's cover. Creators upload 16:10 art; frames show it centred in fixed ratios (16:9 tiles and
 * the 920 by 430 featured header), cropping its edges. */
export function Cover({
  game,
  priority = false,
  sizes = "(max-width: 639px) 80vw, (max-width: 1099px) 45vw, 340px",
}: {
  game: GlintCard;
  priority?: boolean;
  sizes?: string;
}) {
  return game.cover ? (
    <MediaImage mediaId={game.cover.id} media={game.cover} alt="" className="glint-cover-image" priority={priority} sizes={sizes} />
  ) : (
    <span className="glint-cover-blank" aria-hidden="true">
      {game.title.slice(0, 1).toUpperCase()}
      <SignalIcon />
    </span>
  );
}

/** First sentence or line of a game's About text. */
export function oneLine(text: string) {
  const first = text.trim().split(/\n|(?<=[.!?])\s/)[0]?.trim() || "";
  return first.length > 140 ? `${first.slice(0, 137).trimEnd()}…` : first;
}

/** What it costs to start playing, in the fewest words. */
export function priceText(game: GlintCard) {
  return game.sale ? dollars(game.sale.price) : game.price > 0 ? priceLabel(game.price) : "Free";
}

/** "Mobile Only" or "Optimized for Mobile", for a game that plays on phones. */
export const mobileLabel = (game: GlintCard) => (game.mobileOnly ? "Mobile Only" : "Optimized for Mobile");

/**
 * A game card: the 16:9 cover, then the title row with the wishlist control flush-right,
 * followed by the availability line and rating/presence badges. Nothing sits on the artwork. `lead`
 * is the large card that opens a wall and adds the game's first sentence.
 */
export function GameTile({
  game,
  tag,
  genres,
  wishlisted: initialWishlisted = false,
  lead = false,
}: {
  game: GlintCard;
  tag?: ReactNode;
  genres?: GlintGenre[];
  wishlisted?: boolean;
  lead?: boolean;
}) {
  const { account, toast } = useApp(), signIn = useSignIn();
  const [saved, setSaved] = useState(initialWishlisted);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSaved(initialWishlisted);
  }, [initialWishlisted]);

  const toggleSave = async () => {
    if (!account) {
      signIn();
      return;
    }
    setSaving(true);
    try {
      const result = await glintApi.wishlist(game.slug, !saved);
      setSaved(result.active);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not update wishlist.");
    } finally {
      setSaving(false);
    }
  };

  const hasPresence = (game.playingNow || 0) > 0 || (game.waitingPlayers || 0) > 0 || (game.openRooms || 0) > 0;
  const ratingLabel = game.contentRating?.rating;
  const summary = lead ? oneLine(game.description) : "";

  return (
    <article className={`glint-tile${lead ? " glint-tile-lead" : ""}`}>
      <Link
        className="glint-tile-cover"
        to={glintPath(`/games/${game.slug}`)}
        tabIndex={-1}
        aria-hidden="true"
      >
        <Cover
          game={game}
          priority={lead}
          sizes={lead ? "(max-width: 1099px) 92vw, 680px" : undefined}
        />
      </Link>
      <div className="glint-tile-body">
        <div className="glint-tile-head">
          <Link className="glint-tile-link" to={glintPath(`/games/${game.slug}`)}>
            <span className="glint-tile-title">{game.title}</span>
            {summary && <span className="glint-tile-summary">{summary}</span>}
            <span className="glint-tile-meta glint-num">
              {game.sale ? (
                <>
                  <s className="glint-price-was">{dollars(game.sale.originalPrice)}</s>{" "}
                  <strong className="glint-price-sale">{dollars(game.sale.price)}</strong>{" "}
                  <span className="glint-price-sale">(-{game.sale.percent}%)</span>
                  {game.demo ? " · 15-min demo" : ""}
                </>
              ) : (
                <>
                  {gameMeta(game, genres)}
                  {tag && typeof tag === "string" ? ` · ${tag}` : null}
                </>
              )}
            </span>
          </Link>
          <button
            type="button"
            className={`glint-tile-save${saved ? " is-saved" : ""}`}
            aria-pressed={saved}
            aria-label={saved ? `Remove ${game.title} from wishlist` : `Save ${game.title} to wishlist`}
            disabled={saving}
            onClick={() => void toggleSave()}
          >
            <Heart size={16} weight={saved ? "fill" : "regular"} aria-hidden="true" />
          </button>
        </div>
        <div className="glint-tile-indicators">
          {ratingLabel ? (
            <RatingBadge rating={ratingLabel} tags={game.contentRating?.tags} size="small" />
          ) : (
            <span className="glint-rating-unrated">Unrated</span>
          )}
          {hasPresence ? (
            <PresenceBadge
              playingNow={game.playingNow}
              waitingPlayers={game.waitingPlayers}
              openRooms={game.openRooms}
              compact
            />
          ) : game.mobileOptimized ? (
            <span className="glint-mobile-badge">{mobileLabel(game)}</span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
