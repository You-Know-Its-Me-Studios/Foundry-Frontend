import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { GameController, LockSimple, Trophy } from "@/components/icons";
import { AiDisclosureSummary } from "../../components/AiDisclosure";
import { ContentRatingSummary } from "../../components/RatingBadge";
import { glintPath } from "../../domain/origins";
import {
  dollars,
  glintDocumentUrl,
  priceLabel,
  sizeLabel,
  type GlintCard,
  type GlintGamePage as GamePageData,
  type GlintLeaderboardEntry,
  type GlintPublicAchievement,
  type GlintPublicLeaderboardDef,
  type GlintReview,
  type GlintXRay,
} from "../api";
import { GlintLoader, SectionHead } from "../brand";
import { formatBindingLabel, type GlintGamepadActionDef } from "../controller";
import { GameTile, mobileLabel, Rating } from "./GamePrimitives";

const CONTROL_LABELS = { keyboard: "Keyboard", gamepad: "Controller", touch: "Touch" } as const;
const ORIENTATION_LABELS = { landscape: "Landscape", portrait: "Portrait", any: "Any orientation" } as const;

/** The game's numbers, price and content rating beside the stage. `owned` is the viewer's own copy. */
export function GameFactsPanel({ data }: { data: GamePageData }) {
  const { game, viewer } = data;
  const playingNow = data.playingNow || 0;
  const waitingPlayers = data.waitingPlayers || 0;
  const openRooms = data.openRooms || 0;
  return (
    <div className="glint-game-panel">
      <ul className="glint-facts">
        <li>
          <span>Rating</span>
          <Rating rating={game.rating} />
        </li>
        {playingNow > 0 && (
          <li>
            <span>Playing now</span>
            <span className="glint-num">{playingNow.toLocaleString("en-US")}</span>
          </li>
        )}
        {waitingPlayers > 0 && (
          <li>
            <span>Looking for a match</span>
            <span className="glint-num">{waitingPlayers.toLocaleString("en-US")}</span>
          </li>
        )}
        {openRooms > 0 && (
          <li>
            <span>Open rooms</span>
            <span className="glint-num">{openRooms.toLocaleString("en-US")}</span>
          </li>
        )}
        <li>
          <span>Plays</span>
          <span className="glint-num">{data.plays.toLocaleString("en-US")}</span>
        </li>
        <li>
          <span>Updated</span>
          <time dateTime={data.updatedAt}>
            {new Date(data.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </time>
        </li>
        <li>
          <span>Price</span>
          <span className="glint-num">
            {viewer.owned ? (
              "Owned"
            ) : game.sale ? (
              <>
                <s className="glint-price-was">{dollars(game.sale.originalPrice)}</s>{" "}
                <strong className="glint-price-sale">{dollars(game.sale.price)}</strong>
              </>
            ) : (
              priceLabel(game.price)
            )}
          </span>
        </li>
        {game.build?.loadsFast && (
          <li>
            <span>Startup</span>
            <span className="glint-fast-badge">Loads Fast</span>
          </li>
        )}
        {game.mobileOptimized && (
          <li>
            <span>Mobile</span>
            <span className="glint-mobile-badge">{mobileLabel(game)}</span>
          </li>
        )}
      </ul>

      {game.sale && !viewer.owned && (
        <p className="glint-note">
          Sale ends {new Date(game.sale.endsAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}.
        </p>
      )}
      <ContentRatingSummary value={game.contentRating} />
    </div>
  );
}

/** About, AI disclosure, what's new, documents and controls. */
export function GameDetailSections({ game }: { game: GlintCard }) {
  const changelog = game.changelog || [];
  const latestNote = game.buildNotes || changelog[0]?.notes || "";
  return (
    <>
      <section className="glint-section">
        <h2>About</h2>
        <p className="glint-about">{game.description || "The creator hasn't written about this game yet."}</p>
      </section>

      <AiDisclosureSummary
        variant="glint"
        value={game.aiDisclosure}
        aiTagged={Boolean(
          game.contentRating?.tags?.includes("ai-generated") ||
            game.contentRating?.moderated?.tags?.includes("ai-generated")
        )}
      />

      {latestNote && (
        <section className="glint-section glint-changelog" aria-label="What's new">
          <h2>What's new</h2>
          <p className="glint-about">{latestNote}</p>
          {changelog.length > 1 && (
            <section className="glint-policy">
              <h3 className="glint-policy-title">Previous updates ({changelog.length - 1})</h3>
              <ul className="glint-changelog-list">
                {changelog.slice(1).map((entry, idx) => (
                  <li key={`${entry.at}-${idx}`}>
                    <p className="glint-muted glint-num">
                      {new Date(entry.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      {entry.version ? ` · v${entry.version}` : ""}
                    </p>
                    <p>{entry.notes}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </section>
      )}

      {!!game.documents?.length && (
        <section className="glint-section glint-documents" aria-labelledby="glint-documents-heading">
          <h2 id="glint-documents-heading">Documents</h2>
          <ul className="glint-documents-list">
            {game.documents.map(item => (
              <li key={item.id}>
                <a href={glintDocumentUrl(game.id, item.id)} rel="noopener">
                  {item.title}
                </a>
                <span className="glint-muted glint-num">PDF · {sizeLabel(item.size)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="glint-section glint-controls" aria-label="Controls">
        <h2>Controls</h2>
        <p>
          <GameController size={18} aria-hidden="true" />{" "}
          {game.controls.map(control => CONTROL_LABELS[control]).join(", ")} · {ORIENTATION_LABELS[game.orientation]}
          {game.mobileOnly ? " · Mobile Only" : game.mobileOptimized ? " · Optimized for Mobile" : " · Desktop Only"}
          {game.multiplayer ? " · Multiplayer" : ""}
          {game.advanced ? " · Opens full screen" : ""}
        </p>
        <p className="glint-muted">
          {game.mobileOnly
            ? "Built for phones and tablets. Not playable on desktop."
            : game.mobileOptimized
              ? "Playable on desktop browsers and optimized for mobile screens."
              : "Built for desktop computers. Not playable on mobile."}
        </p>
        {(() => {
          const manifestInputs = (game.manifest as { inputs?: { gamepad?: { actions?: GlintGamepadActionDef[] } } } | undefined)
            ?.inputs;
          const actions = Array.isArray(manifestInputs?.gamepad?.actions) ? manifestInputs!.gamepad!.actions : [];
          if (!game.controls.includes("gamepad") && !actions.length) return null;
          return (
            <div className="glint-controls-gamepad">
              {actions.length > 0 && (
                <ul className="glint-controls-actions" aria-label="Default controller bindings">
                  {actions.map(act => (
                    <li key={act.id}>
                      <span>{act.label}</span>
                      <span className="glint-ctrl-badge">{formatBindingLabel(act.default, "xbox")}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="glint-muted">
                Use any USB or Bluetooth controller and remap buttons in-game or in{" "}
                <Link to={glintPath("/account#controller")}>Account controller settings</Link>.
              </p>
            </div>
          );
        })()}
      </section>
    </>
  );
}

/** Public leaderboards table with All-time / Weekly / Daily scope switcher and personal rank. */
export function LeaderboardsView({
  boards,
  activeKey,
  scope,
  loading,
  entries,
  me,
  onScope,
  onBoard,
}: {
  boards: GlintPublicLeaderboardDef[];
  activeKey: string;
  scope: "all" | "weekly" | "daily";
  loading: boolean;
  entries: GlintLeaderboardEntry[];
  me: GlintLeaderboardEntry | null;
  onScope?: (scope: "all" | "weekly" | "daily") => void;
  onBoard?: (key: string) => void;
}) {
  if (!boards.length) return null;
  const meInTop = !!me && entries.some(entry => entry.playerId === me.playerId);
  return (
    <section className="glint-section glint-leaderboards" aria-label="Leaderboards">
      <div className="glint-section-inline">
        <h2>Leaderboards</h2>
        <div className="glint-switch" role="radiogroup" aria-label="Leaderboard timeframe">
          {([
            ["all", "All-time"],
            ["weekly", "Weekly"],
            ["daily", "Daily"],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={scope === value}
              className={scope === value ? "is-active" : ""}
              onClick={() => onScope?.(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {boards.length > 1 && (
        <div className="glint-tabs" role="tablist" aria-label="Leaderboard">
          {boards.map(board => (
            <button
              key={board.key}
              type="button"
              role="tab"
              aria-selected={activeKey === board.key}
              className={activeKey === board.key ? "is-active" : ""}
              onClick={() => onBoard?.(board.key)}
            >
              {board.name}
            </button>
          ))}
        </div>
      )}
      {loading ? (
        <GlintLoader label="Loading leaderboard…" />
      ) : entries.length > 0 ? (
        <>
          <div className="glint-table-wrap">
            <table className="glint-table glint-lb-table">
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Player</th>
                  <th scope="col">Score</th>
                  <th scope="col">Date</th>
                </tr>
              </thead>
              <tbody>
                {entries.map(entry => (
                  <tr key={entry.entryId || `${entry.rank}-${entry.playerId}`} className={me && entry.playerId === me.playerId ? "is-me" : ""}>
                    <td className="glint-num">{entry.rank}</td>
                    <td>
                      <strong>{entry.displayName}</strong>
                    </td>
                    <td className="glint-num">{entry.score.toLocaleString("en-US")}</td>
                    <td className="glint-muted">
                      {entry.submittedAt
                        ? new Date(entry.submittedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                        : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {me && !meInTop && (
            <p className="glint-note glint-num">
              Your best: <strong>#{me.rank}</strong> · {me.score.toLocaleString("en-US")}
            </p>
          )}
        </>
      ) : (
        <p className="glint-muted">No scores recorded for this period yet. Play to claim the top spot.</p>
      )}
    </section>
  );
}

/** Public achievements list with unlocked progress and global unlock percentages. */
export function AchievementsView({
  count,
  loading,
  value,
}: {
  count: number;
  loading: boolean;
  value?: { total: number; unlockedCount: number; items: GlintPublicAchievement[] };
}) {
  if (count <= 0) return null;
  const items = value?.items || [];
  const unlockedCount = value?.unlockedCount || 0;
  const total = value?.total || count;
  return (
    <section className="glint-section glint-achievements" aria-label="Achievements">
      <div className="glint-section-inline">
        <h2>Achievements</h2>
        <span className="glint-muted glint-num">
          {unlockedCount} / {total} unlocked
        </span>
      </div>
      {total > 0 && (
        <div
          className="glint-meter-bar"
          role="progressbar"
          aria-label="Achievements unlocked"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={unlockedCount}
        >
          <span style={{ width: `${Math.round((unlockedCount / total) * 100)}%` }} />
        </div>
      )}
      {loading ? (
        <GlintLoader label="Loading achievements…" />
      ) : items.length > 0 ? (
        <ul className="glint-ach-grid">
          {items.map(ach => (
            <li key={ach.key} className={`glint-ach-item${ach.unlocked ? " is-unlocked" : ""}`}>
              <span className="glint-ach-icon" aria-hidden="true">
                {ach.unlocked ? <Trophy size={18} /> : <LockSimple size={18} />}
              </span>
              <div className="glint-ach-info">
                <strong>{ach.name}</strong>
                {ach.description && <p className="glint-muted">{ach.description}</p>}
                <span className="glint-ach-meta glint-muted glint-num">
                  {ach.unlocked ? "Unlocked" : "Locked"}
                  {ach.unlockRate !== null ? ` · ${ach.unlockRate}% of players` : ""}
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** Players' ratings and reviews; `form` is the viewer's own rating form when they may rate. */
export function RatingsView({ form, loading, items }: { form?: ReactNode; loading: boolean; items?: GlintReview[] }) {
  return (
    <section className="glint-section" aria-label="Ratings">
      <h2>Ratings</h2>
      {form}
      {loading ? (
        <GlintLoader label="Loading ratings…" />
      ) : items?.length ? (
        <ul className="glint-reviews">
          {items.map(review => (
            <li key={review.id}>
              <p>
                <span className="glint-stars" aria-label={`${review.rating} out of 5`}>
                  {"★".repeat(review.rating)}
                  {"☆".repeat(5 - review.rating)}
                </span>{" "}
                <strong>{review.authorName}</strong> <span className="glint-muted">· {review.acquisition}</span>
              </p>
              <p>{review.text}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="glint-muted">No ratings yet.</p>
      )}
    </section>
  );
}

export function XRayCard({ xray }: { xray: GlintXRay | null }) {
  return (
    <section className="glint-card" aria-label="Package X-Ray">
      <h2>Package X-Ray</h2>
      {xray ? (
        <ul className="glint-facts">
          <li>
            <span>Files</span>
            <span className="glint-num">{xray.totalFiles.toLocaleString("en-US")}</span>
          </li>
          <li>
            <span>Readable source</span>
            <span className="glint-num">{xray.readableSourceFiles.toLocaleString("en-US")}</span>
          </li>
          <li>
            <span>Binary files</span>
            <span className="glint-num">{xray.binaryFiles.toLocaleString("en-US")}</span>
          </li>
          <li>
            <span>Obfuscation</span>
            <span>{xray.obfuscationSuspected ? "Suspected" : "None found"}</span>
          </li>
          <li>
            <span>External hosts</span>
            <span className="glint-num">{xray.outboundHostCount}</span>
          </li>
        </ul>
      ) : (
        <p className="glint-muted">No X-Ray summary yet.</p>
      )}
      <p className="glint-muted">Every build passes Foundry's file inspection before it can be played.</p>
    </section>
  );
}

export function MoreFromCreator({ data }: { data: GamePageData }) {
  if (!data.more.length) return null;
  return (
    <section className="glint-row glint-game-more" aria-label={`More from ${data.creator.name}`}>
      <SectionHead title={`More from ${data.creator.name}`} />
      <div className="glint-grid">
        {data.more.map((other: GlintCard) => (
          <GameTile key={other.id} game={other} />
        ))}
      </div>
    </section>
  );
}
