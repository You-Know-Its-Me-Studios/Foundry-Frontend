import { useState, type FormEvent } from "react";
import { ArrowUpRight, Compass, UsersThree, X } from "@/components/icons";
import { playPath } from "../../../domain/origins";
import { kidsApi, type ParentBreadcrumb, type ParentStatusResponse } from "../api";
import { KidSymbolIcon, SYMBOL_META } from "../KidsIcons";
import "../kids.css";

const PAIR_ICONS = ["sun", "boat", "owl", "moon", "drum", "leaf"];

export function ParentCoPlayTab({
  activeCoPlayRooms,
  selectedKidId,
  breadcrumbs,
  crumbGameSlug,
  setCrumbGameSlug,
  crumbKind,
  setCrumbKind,
  crumbText,
  setCrumbText,
  crumbIcon,
  setCrumbIcon,
  crumbBusy,
  onCreateBreadcrumb,
  onDeleteBreadcrumb,
  onNotice,
  onError,
}: {
  activeCoPlayRooms: ParentStatusResponse["activeCoPlayRooms"];
  selectedKidId: string | null;
  breadcrumbs: ParentBreadcrumb[];
  crumbGameSlug: string;
  setCrumbGameSlug: (value: string) => void;
  crumbKind: "treasure" | "riddle" | "cheer" | "challenge";
  setCrumbKind: (value: "treasure" | "riddle" | "cheer" | "challenge") => void;
  crumbText: string;
  setCrumbText: (value: string) => void;
  crumbIcon: string;
  setCrumbIcon: (value: string) => void;
  crumbBusy: boolean;
  onCreateBreadcrumb: (e: FormEvent) => Promise<void>;
  onDeleteBreadcrumb: (id: string) => Promise<void>;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [joiningCode, setJoiningCode] = useState<string | null>(null);
  const [launchedRoom, setLaunchedRoom] = useState<{ label: string; code: string; href: string } | null>(null);

  const joinRoom = async (room: ParentStatusResponse["activeCoPlayRooms"][number]) => {
    setJoiningCode(room.code);
    try {
      const joined = await kidsApi.parentJoinCoPlayRoom(room.slug, room.code);
      const code = joined.code || room.code;
      const href = playPath(`/games/${encodeURIComponent(room.slug)}/play?room=${encodeURIComponent(code)}`);
      setLaunchedRoom({ label: `${room.kidNickname || "Your child"} in ${room.slug}`, code, href });
      const opened = window.open(href, "_blank");
      if (opened) {
        opened.opener = null;
        onNotice(`Joined ${room.kidNickname || "your child"}'s Co-Play room (${code}) in a new tab.`);
      } else {
        onNotice(`Co-Play seat reserved in room ${code}. Click "Open Game Room" below to launch.`);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not join Co-Play room.");
    } finally {
      setJoiningCode(null);
    }
  };

  return (
    <div className="kids-grid kids-grid-2">
      <section className="kids-card kids-panel">
        <div className="kids-row">
          <UsersThree size={24} className="kids-accent-icon" />
          <div className="kids-panel-head">
            <p className="kids-eyebrow">Family Co-Play</p>
            <h2>Active Family Worlds</h2>
          </div>
        </div>
        <p className="kids-meta">
          Family rooms stay private to your household. Public matchmaking is always disabled.
        </p>
        {launchedRoom && (
          <div className="kids-card-soft kids-row-between" role="status">
            <div>
              <strong>Ready to join {launchedRoom.label}</strong>
              <div className="kids-meta">Room {launchedRoom.code}</div>
            </div>
            <a className="kids-btn kids-btn-primary kids-btn-sm" href={launchedRoom.href} target="_blank" rel="noopener noreferrer">
              Open Game Room <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>
        )}
        {activeCoPlayRooms.length === 0 ? (
          <div className="kids-card-soft kids-muted">
            No active Co-Play rooms right now. When your child opens a Co-Play game, their private room appears here so you can
            join from your own device.
          </div>
        ) : (
          activeCoPlayRooms.map(room => (
            <div className="kids-card-soft kids-row-between" key={room.code}>
              <div>
                <strong>
                  {room.kidNickname || "Child"} in {room.slug}
                </strong>
                <div className="kids-meta">
                  Room {room.code} · {room.playerCount}/{room.maxPlayers} connected
                </div>
              </div>
              <button
                type="button"
                className="kids-btn kids-btn-primary kids-btn-sm"
                disabled={joiningCode === room.code}
                onClick={() => void joinRoom(room)}
              >
                <Compass size={16} /> {joiningCode === room.code ? "Joining..." : "Join Child's World"}
              </button>
            </div>
          ))
        )}
      </section>

      <section className="kids-card kids-panel">
        <p className="kids-eyebrow">Family Notes</p>
        <h2>Leave a Note or Clue</h2>
        <p className="kids-meta">
          Leave a cheerful note or secret quest clue for your child&apos;s next play session.
        </p>
        <form className="kids-stack" onSubmit={e => void onCreateBreadcrumb(e)}>
          <div className="kids-grid kids-grid-2">
            <div className="kids-field">
              <label htmlFor="crumb-slug">Game</label>
              <input
                id="crumb-slug"
                className="kids-input"
                value={crumbGameSlug}
                onChange={e => setCrumbGameSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                required
              />
            </div>
            <div className="kids-field">
              <label htmlFor="crumb-kind">Note Style</label>
              <select
                id="crumb-kind"
                className="kids-select"
                value={crumbKind}
                onChange={e => setCrumbKind(e.target.value as typeof crumbKind)}
              >
                <option value="treasure">Treasure Clue</option>
                <option value="riddle">Playful Riddle</option>
                <option value="cheer">Cheer Postcard</option>
                <option value="challenge">Family Challenge</option>
              </select>
            </div>
          </div>
          <div className="kids-field">
            <label htmlFor="crumb-text">Message (up to 140 characters)</label>
            <input
              id="crumb-text"
              className="kids-input"
              maxLength={140}
              value={crumbText}
              onChange={e => setCrumbText(e.target.value)}
              placeholder="e.g. Look behind the blue waterfall for a hidden shiny frog!"
              required
            />
          </div>
          <div className="kids-row" role="group" aria-label="Note picture">
            {PAIR_ICONS.map(symbol => (
              <button
                key={symbol}
                type="button"
                className={crumbIcon === symbol ? "kids-btn kids-btn-sm kids-btn-primary" : "kids-btn kids-btn-sm"}
                aria-label={SYMBOL_META[symbol]?.label ?? symbol}
                aria-pressed={crumbIcon === symbol}
                onClick={() => setCrumbIcon(symbol)}
              >
                <KidSymbolIcon iconId={symbol} size={18} />
              </button>
            ))}
          </div>
          <button type="submit" className="kids-btn kids-btn-primary" disabled={crumbBusy || !selectedKidId}>
            {crumbBusy ? "Saving..." : "Save Family Note"}
          </button>
        </form>

        {breadcrumbs.length > 0 && (
          <div className="kids-stack kids-stack-tight">
            {breadcrumbs.map(b => (
              <div className="kids-card-soft kids-row-between" key={b.id}>
                <div className="kids-row">
                  <KidSymbolIcon iconId={b.clueIcon} size={24} />
                  <div>
                    <div className="kids-item-title">{b.clueText}</div>
                    <div className="kids-meta">
                      {b.gameSlug} · {b.deliveredAt ? "Delivered" : "Waiting for next session"}
                    </div>
                  </div>
                </div>
                <button type="button" className="kids-btn kids-btn-sm" aria-label="Remove note" onClick={() => void onDeleteBreadcrumb(b.id)}>
                  <X size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
