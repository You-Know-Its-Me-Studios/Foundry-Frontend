import { useEffect, useId, useRef, useState } from "react";
import { Clock, Trash, X } from "@/components/icons";
import { homeApi, tagLabel, type HomeTag, type ScheduledPulsePost } from "../homeApi";
import { useAction } from "../state";
import { ErrorNotice } from "../ui";
import { PopoverLayer, useDismiss } from "./primitives";

export const SCHEDULE_TEXT_LIMIT = 3000;

export function toLocalDateTimeInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function defaultScheduleDateTime() {
  const target = new Date(Date.now() + 60 * 60_000);
  target.setMinutes(Math.ceil(target.getMinutes() / 15) * 15, 0, 0);
  return toLocalDateTimeInput(target);
}

export function formatScheduledTime(iso: string) {
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return iso;
  return new Date(parsed).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

/** Schedule a Pulse post and manage the member's scheduled queue. Rendered only when
 * `GET /api/alloy/home/scheduled` reports `entitled: true` (Live Suite or Foundry Complete). */
export function ScheduleMenu({
  draftText,
  tag,
  hasNonTextAttachment,
  queued,
  defaultOpen = false,
  onDefaultOpenHandled,
  onScheduled,
  onCancelled
}: {
  draftText: string;
  tag?: HomeTag;
  hasNonTextAttachment: boolean;
  queued: ScheduledPulsePost[];
  defaultOpen?: boolean;
  onDefaultOpenHandled?: () => void;
  onScheduled: (post: ScheduledPulsePost) => void;
  onCancelled: (id: string) => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [when, setWhen] = useState(defaultScheduleDateTime);
  const [sendDigest, setSendDigest] = useState(false);
  const [cancellingId, setCancellingId] = useState<string>();
  const action = useAction();
  const box = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const whenId = useId();
  useDismiss(box, open, () => setOpen(false), sheet);

  useEffect(() => {
    if (!defaultOpen) return;
    setOpen(true);
    onDefaultOpenHandled?.();
  }, [defaultOpen, onDefaultOpenHandled]);

  const trimmed = draftText.trim();
  const tooLong = trimmed.length > SCHEDULE_TEXT_LIMIT;
  const parsedAt = when ? Date.parse(when) : NaN;
  const futureEnough = Number.isFinite(parsedAt) && parsedAt > Date.now() + 60_000;
  const canSubmit = !!trimmed && !tooLong && !hasNonTextAttachment && futureEnough && !action.pending;

  const submitSchedule = () =>
    void action.run(async () => {
      if (!trimmed) throw new Error("Write your post text before scheduling.");
      if (hasNonTextAttachment)
        throw new Error("Scheduled posts support text and a tag. Remove images, code, or embeds first.");
      if (tooLong) throw new Error(`Keep scheduled posts to ${SCHEDULE_TEXT_LIMIT.toLocaleString()} characters.`);
      if (!Number.isFinite(parsedAt) || parsedAt <= Date.now() + 60_000)
        throw new Error("Choose a publish time at least 1 minute in the future.");
      const created = await homeApi.schedule({
        text: trimmed,
        ...(tag ? { tag } : {}),
        publishAt: new Date(parsedAt).toISOString(),
        sendDevlogDigest: sendDigest
      });
      setWhen(defaultScheduleDateTime());
      setSendDigest(false);
      setOpen(false);
      onScheduled(created);
    });

  const cancelItem = (id: string) =>
    void action.run(async () => {
      setCancellingId(id);
      try {
        await homeApi.cancelScheduled(id);
        onCancelled(id);
      } finally {
        setCancellingId(undefined);
      }
    });

  return (
    <div className="alloy-home-menu-anchor" ref={box}>
      {queued.length > 0 ? (
        <button
          type="button"
          className="alloy-home-schedule-pill"
          aria-label={`Schedule post, ${queued.length} scheduled`}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            if (!open) setWhen(defaultScheduleDateTime());
            setOpen(value => !value);
          }}
        >
          <Clock size={14} aria-hidden="true" />
          <span>Scheduled · {queued.length}</span>
        </button>
      ) : (
        <button
          type="button"
          className="alloy-icon"
          aria-label="Schedule Post"
          title="Schedule Post"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            if (!open) setWhen(defaultScheduleDateTime());
            setOpen(value => !value);
          }}
        >
          <Clock size={20} />
        </button>
      )}
      {open && (
        <PopoverLayer anchor={box}>
          <div
            className="alloy-home-popover-backdrop"
            aria-hidden="true"
            onClick={() => setOpen(false)}
          />
          <div
            ref={sheet}
            className="alloy-home-popover alloy-home-popover-schedule"
            role="dialog"
            aria-label="Schedule Post"
          >
            <div className="alloy-home-popover-head">
              <p className="alloy-home-popover-title">Schedule Post</p>
              <button
                type="button"
                className="alloy-icon alloy-home-popover-close"
                aria-label="Close"
                onClick={() => setOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="alloy-home-schedule-form">
              <label className="alloy-home-schedule-field" htmlFor={whenId}>
                <span>Publish at</span>
                <input
                  id={whenId}
                  type="datetime-local"
                  value={when}
                  min={toLocalDateTimeInput(new Date(Date.now() + 2 * 60_000))}
                  disabled={action.pending}
                  onChange={event => setWhen(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === "Enter") event.preventDefault();
                  }}
                />
              </label>
              <label className="alloy-home-schedule-check">
                <input
                  type="checkbox"
                  checked={sendDigest}
                  disabled={action.pending}
                  onChange={event => setSendDigest(event.target.checked)}
                />
                <span>Send to Devlog Digest subscribers</span>
              </label>
              {hasNonTextAttachment && (
                <p className="alloy-home-schedule-hint">
                  Scheduled posts support text and a tag. Post now to include images, code, or embeds.
                </p>
              )}
              {!hasNonTextAttachment && !trimmed && (
                <p className="alloy-home-schedule-hint">
                  Write your post above, then pick a future time to queue it.
                </p>
              )}
              {tooLong && (
                <p className="alloy-home-schedule-hint">
                  Scheduled posts can be up to {SCHEDULE_TEXT_LIMIT.toLocaleString()} characters.
                </p>
              )}
              <ErrorNotice error={action.error} />
              <div className="alloy-home-schedule-actions">
                <button
                  type="button"
                  className="alloy-primary"
                  disabled={!canSubmit}
                  onClick={submitSchedule}
                >
                  {action.pending && !cancellingId ? "Scheduling…" : "Schedule Post"}
                </button>
              </div>
            </div>
            {queued.length > 0 && (
              <div className="alloy-home-schedule-queue">
                <p className="alloy-home-popover-title">Queued ({queued.length})</p>
                <ul className="alloy-home-schedule-list">
                  {queued.map(item => (
                    <li key={item.id}>
                      <div className="alloy-home-schedule-item-copy">
                        <small>
                          {formatScheduledTime(item.publishAt)}
                          {item.tag ? ` · ${tagLabel(item.tag)}` : ""}
                          {item.sendDevlogDigest ? " · Digest" : ""}
                        </small>
                        <p>{item.text}</p>
                      </div>
                      <button
                        type="button"
                        className="alloy-icon"
                        aria-label="Cancel scheduled post"
                        disabled={action.pending}
                        onClick={() => cancelItem(item.id)}
                      >
                        <Trash size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </PopoverLayer>
      )}
    </div>
  );
}
