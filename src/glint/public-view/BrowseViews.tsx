import { useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../../app/state";
import { ProoflineBadge } from "../../components/BrandMarks";
import { Avatar } from "../../components/ui/avatar";
import { foundryUrl, glintPath } from "../../domain/origins";
import {
  glintApi,
  type GlintBrowseQuery,
  type GlintCard,
  type GlintGenre,
  type GlintSort,
} from "../api";
import { GlintEmpty, SectionHead } from "../brand";
import { useSignIn } from "../sign-in";
import { GameTile, genreLabel } from "./GamePrimitives";

/** Browse and genre pages' query, read from the address the same way everywhere. */
export function readBrowseQuery(params: URLSearchParams) {
  const q = params.get("q") || "";
  const rawSort = params.get("sort");
  const sort: GlintSort =
    rawSort === "trending" || rawSort === "playing" || rawSort === "rating" || rawSort === "title" ? rawSort : "new";
  const rawPrice = params.get("price");
  const price =
    rawPrice === "free" || rawPrice === "paid" || rawPrice === "demo" || rawPrice === "sale" ? rawPrice : undefined;
  const rawMp = params.get("multiplayer");
  const multiplayer = rawMp === "1" || rawMp === "online" || rawMp === "local" ? rawMp : undefined;
  const rawControl = params.get("control");
  const control =
    rawControl === "keyboard" || rawControl === "gamepad" || rawControl === "touch" ? rawControl : undefined;
  const loadsFast = params.get("loadsFast") === "1" ? ("1" as const) : undefined;
  const mobileOptimized = params.get("mobileOptimized") === "1" ? ("1" as const) : undefined;
  const rawAi = params.get("aiFilter");
  const aiFilter =
    rawAi === "no-ai" || rawAi === "no-shipped-generated" || rawAi === "includes-ai" ? rawAi : undefined;
  const page = Math.max(1, Number(params.get("page")) || 1);
  const cursor = params.get("cursor") || undefined;
  return { q, sort, price, multiplayer, control, loadsFast, mobileOptimized, aiFilter, page, cursor } satisfies GlintBrowseQuery;
}

/** Whether a Browse query narrows the games by anything but the search, genre, sort or page. */
export const hasBrowseFilters = (query: GlintBrowseQuery) =>
  !!(query.price || query.multiplayer || query.control || query.loadsFast || query.mobileOptimized || query.aiFilter);

/** The Browse page's heading: the genre, the search, or Browse games. */
export const browseLabel = (genres: GlintGenre[] | undefined, genre: string | undefined, q: string) =>
  genre ? genreLabel(genres, genre) : q ? `Results for "${q}"` : "Browse games";

export function BrowseHeader({ back, label, total }: { back: boolean; label: string; total?: number }) {
  return (
    <header className="glint-page-head">
      {back && (
        <Link className="glint-back-link" to={glintPath("/search")}>
          All games
        </Link>
      )}
      <h1>{label}</h1>
      <p className="glint-page-count glint-num" role="status">
        {total === undefined ? "" : `${total.toLocaleString("en-US")} ${total === 1 ? "game" : "games"}`}
      </p>
    </header>
  );
}

/** Browse results once they have loaded: the grid, or why it is empty. */
export function BrowseResults({
  items,
  genres,
  hasFilters,
  q,
}: {
  items?: GlintCard[];
  genres?: GlintGenre[];
  hasFilters: boolean;
  q: string;
}) {
  return items && !items.length ? (
    <GlintEmpty title="No matching games">
      <p>
        {hasFilters
          ? "No games match those filters yet. Try clearing one."
          : q
            ? "Try another search term, or browse a genre."
            : "No games here yet."}
      </p>
    </GlintEmpty>
  ) : (
    <div className="glint-grid">
      {items?.map(game => (
        <GameTile key={game.id} game={game} genres={genres} />
      ))}
    </div>
  );
}

export function FollowButton({
  creatorId,
  following,
  self,
  onChange,
}: {
  creatorId: string;
  following: boolean;
  self: boolean;
  onChange: (on: boolean) => void;
}) {
  const { account, toast } = useApp(), signIn = useSignIn();
  const [busy, setBusy] = useState(false);
  if (self) return null;
  const toggle = async () => {
    if (!account) return signIn();
    setBusy(true);
    try {
      const result = await glintApi.follow(creatorId, !following);
      onChange(result.on);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Following didn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      className={`glint-button${following ? " is-active" : ""}`}
      aria-pressed={following}
      disabled={busy}
      onClick={toggle}
    >
      {following ? "Following" : "Follow"}
    </button>
  );
}

export function Proofline({ proofline }: { proofline: { earned: boolean; identityVerified: boolean } }) {
  return (
    <section className="glint-card" aria-label="Proofline">
      <h2>Proofline</h2>
      <p>
        {proofline.earned
          ? "This creator has earned Proofline. Their identity is verified, they have published work and an active community, and their account is in good standing. Proofline cannot be bought."
          : proofline.identityVerified
            ? "This creator has verified their identity (free on Foundry). Full Proofline unlocks after shipping work with sustained community standing."
            : "This creator hasn't verified their identity or earned Proofline yet."}
      </p>
      <p className="glint-muted">
        {proofline.identityVerified ? "Identity verified" : "Identity not verified"}
      </p>
    </section>
  );
}

/** A creator's channel as /glint/creators/:handle returns it. */
export type GlintCreatorChannel = Awaited<ReturnType<typeof glintApi.creator>>;

/** A creator's page from /glint/creators/:handle. */
export function GlintCreatorView({
  channel,
  genres,
  onFollowChange,
}: {
  channel: GlintCreatorChannel;
  genres?: GlintGenre[];
  onFollowChange: (on: boolean) => void;
}) {
  const { creator, games, mobileOnlyGames, desktopOnlyGames = 0 } = channel;
  return (
    <div className="glint-page glint-creator-page">
      <header className="glint-channel">
        <Avatar person={creator} size="large" />
        <div className="glint-channel-copy">
          <h1>
            {creator.name}
            {creator.proofline.earned && (
              <>
                {" "}
                <ProoflineBadge size="small" earned label="Proofline Approved" />
              </>
            )}
          </h1>
          <div className="glint-channel-meta">
            <span className="glint-channel-handle">@{creator.handle}</span>
            {creator.storefront && (
              <a
                className="glint-channel-link"
                href={foundryUrl(`/stores/${encodeURIComponent(creator.storefront.handle)}`)}
              >
                View Storefront
              </a>
            )}
            {creator.profilePublic && creator.profileSlug && (
              <a
                className="glint-channel-link"
                href={foundryUrl(`/people/${encodeURIComponent(creator.profileSlug)}`)}
              >
                View Foundry Profile
              </a>
            )}
          </div>
          {creator.headline && <p className="glint-lede">{creator.headline}</p>}
          <dl className="glint-channel-counts">
            <div>
              <dt>Followers</dt>
              <dd className="glint-num">{creator.followers.toLocaleString("en-US")}</dd>
            </div>
            <div>
              <dt>Games</dt>
              <dd className="glint-num">{games.length}</dd>
            </div>
          </dl>
        </div>
        <FollowButton
          creatorId={creator.id}
          following={creator.viewerFollows}
          self={creator.self}
          onChange={onFollowChange}
        />
      </header>
      {games.length ? (
        <section aria-label={`Games by ${creator.name}`}>
          <SectionHead title="Games" />
          <div className="glint-grid">
            {games.map(game => (
              <GameTile key={game.id} game={game} genres={genres} />
            ))}
          </div>
        </section>
      ) : mobileOnlyGames || desktopOnlyGames ? null : (
        <GlintEmpty title="No games on Glint yet" />
      )}
      {mobileOnlyGames > 0 && (
        <p className="glint-note" role="status">
          {mobileOnlyGames === 1
            ? `${creator.name} has 1 Mobile Only game. Open Glint on a phone or tablet to see it.`
            : `${creator.name} has ${mobileOnlyGames} Mobile Only games. Open Glint on a phone or tablet to see them.`}
        </p>
      )}
      {desktopOnlyGames > 0 && (
        <p className="glint-note" role="status">
          {desktopOnlyGames === 1
            ? `${creator.name} has 1 Desktop Only game. Open Glint on a desktop computer to see it.`
            : `${creator.name} has ${desktopOnlyGames} Desktop Only games. Open Glint on a desktop computer to see them.`}
        </p>
      )}
      <Proofline proofline={creator.proofline} />
    </div>
  );
}
