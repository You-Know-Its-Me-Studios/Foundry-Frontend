import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { useLocation } from "react-router-dom";
import { Link } from "./ApplicationNavigation";
import {
  Bell,
  ChatCircle,
  Checks,
  Megaphone,
  Users,
} from "@phosphor-icons/react";
import { useExpansion } from "../app/expansion";
import { useApp } from "../app/state";
import { notificationServices, subscribeMutations } from "../services/data";
import { alloyDestination } from "../alloy/navigation";
import { useNotificationRead } from "./useNotificationRead";
import { ErrorBox } from "./ui";
import { hasCommandModifier, shouldDismissOnEscape } from "../app/keyboardShortcuts";
import { InlineLoader, SectionLoader } from "./loading/Loaders";

export function notificationAge(value: string, now: number) {
  const elapsed = Math.max(0, now - Date.parse(value));
  if (!Number.isFinite(elapsed)) return "";
  const minutes = Math.floor(elapsed / 60_000);
  if (!minutes) return "now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
  return `${Math.floor(minutes / 1440)}d`;
}

export function NotificationEventIcon({
  kind,
  size = 15,
}: {
  kind: string;
  size?: number;
}) {
  const Icon =
    kind === "messages"
      ? ChatCircle
      : kind === "recruitment"
        ? Users
        : kind === "updates"
          ? Megaphone
          : Bell;
  return (
    <Icon className="notification-event-icon" size={size} aria-hidden="true" />
  );
}

export function NotificationMenu() {
  const {
    notificationSummary,
    notificationSummaryError,
    refreshNotificationSummary,
  } = useApp();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [now, setNow] = useState(Date.now);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();
  const read = useNotificationRead();
  const recent = useExpansion(
    filter === "all" ? "notifications:recent" : "notifications:recent:unread",
    () =>
      notificationServices.list({
        page: 1,
        pageSize: 6,
        unread: filter === "unread" || undefined,
      }),
    { enabled: open },
  );
  const items = recent.data?.items || [];
  const unread = notificationSummary?.unread;

  const close = (restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus();
  };
  useEffect(() => {
    setOpen(false);
  }, [location.key]);
  useEffect(() => {
    void refreshNotificationSummary();
    return subscribeMutations(({ path }) => {
      if (path.startsWith("/notifications/"))
        void refreshNotificationSummary(true);
    });
  }, [refreshNotificationSummary]);
  useEffect(() => {
    if (!open) return;
    tabs.current[filter === "all" ? 0 : 1]?.focus({ preventScroll: true });
    setNow(Date.now());
    // Refresh labels only while visible; this timer never fetches notifications.
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (shouldDismissOnEscape(event, root.current?.querySelector<HTMLElement>('[role="dialog"]') ?? null)) {
        event.preventDefault();
        close(true);
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      clearInterval(timer);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open, filter]);

  return (
    <div
      className="notification-menu"
      ref={root}
      onBlur={(event) => {
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget as Node)
        )
          close();
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="icon-button notification-link"
        aria-label={`Notifications${notificationSummaryError ? ", unread count could not refresh" : unread !== undefined ? `, ${unread} unread` : ", unread count loading"}`}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <Bell size={18} aria-hidden="true" />
        {unread !== undefined && unread > 0 && (
          <span className="notification-count" aria-hidden="true">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <section
          id={id}
          className="notification-popover"
          role="dialog"
          aria-label="Recent notifications"
        >
          <div className="notification-toolbar">
            <div
              className="notification-tabs"
              role="tablist"
              aria-label="Notification filter"
            >
              {(["all", "unread"] as const).map((value, index) => (
                <button
                  key={value}
                  type="button"
                  ref={(element) => {
                    tabs.current[index] = element;
                  }}
                  role="tab"
                  id={`${id}-${value}`}
                  aria-selected={filter === value}
                  aria-controls={`${id}-results`}
                  tabIndex={filter === value ? 0 : -1}
                  onClick={() => setFilter(value)}
                  onKeyDown={(event) => {
                    if (event.defaultPrevented || event.nativeEvent.isComposing || hasCommandModifier(event)) return;
                    if (
                      !["ArrowLeft", "ArrowRight", "Home", "End"].includes(
                        event.key,
                      )
                    )
                      return;
                    event.preventDefault();
                    const next =
                      event.key === "Home"
                        ? 0
                        : event.key === "End"
                          ? 1
                          : 1 - index;
                    setFilter(next ? "unread" : "all");
                    tabs.current[next]?.focus();
                  }}
                >
                  {value === "all" ? "All" : "Unread"}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="notification-action"
              disabled={read.markingAll || !unread}
              onClick={() => void read.markAllRead()}
            >
              {!read.markingAll && <Checks size={14} aria-hidden="true" />}
              {read.markingAll ? <InlineLoader size={18} label="Marking read…" /> : "Mark all read"}
            </button>
          </div>
          {notificationSummaryError && (
            <div className="notification-feedback">
              <ErrorBox error={notificationSummaryError} />
              <button
                type="button"
                className="text-link"
                onClick={() => void refreshNotificationSummary(true)}
              >
                Retry unread count
              </button>
            </div>
          )}
          {read.error && (
            <div className="notification-feedback">
              <ErrorBox error={read.error} />
              <button
                type="button"
                className="text-link"
                disabled={read.markingAll}
                onClick={() => void read.retry()}
              >
                Retry read update
              </button>
            </div>
          )}
          <div
            id={`${id}-results`}
            role="tabpanel"
            aria-labelledby={`${id}-${filter}`}
            tabIndex={0}
            className="notification-results"
          >
            {recent.loading && (
              <SectionLoader label="Loading notifications…" />
            )}
            {recent.error && (
              <div className="notification-feedback">
                <ErrorBox error={recent.error} />
                <button
                  type="button"
                  className="text-link"
                  onClick={() => void recent.refresh()}
                >
                  Retry notifications
                </button>
              </div>
            )}
            {recent.data && !recent.error && !items.length && (
              <p className="notification-state">
                {filter === "unread"
                  ? "You’re all caught up."
                  : "No notifications yet."}
              </p>
            )}
            {!!items.length && (
              <ul className="notification-recent">
                {items.map((notice) => {
                  const external = alloyDestination(notice.href);
                  const content = (
                    <>
                      <NotificationEventIcon kind={notice.kind} />
                      <span className="notification-message">
                        <strong>{notice.title}</strong>
                        {notice.body && <span>{notice.body}</span>}
                        {!notice.read && (
                          <span className="sr-only">Unread. </span>
                        )}
                      </span>
                      <time
                        dateTime={notice.createdAt}
                        title={new Date(notice.createdAt).toLocaleString()}
                      >
                        {notificationAge(notice.createdAt, now)}
                      </time>
                    </>
                  );
                  const props = {
                    className: `notification-preview${notice.read ? "" : " unread"}`,
                    onClick: () => {
                      if (!notice.read) void read.markRead(notice.id);
                      close();
                    },
                    onAuxClick: (event: MouseEvent) => {
                      if (event.button === 1) {
                        if (!notice.read) void read.markRead(notice.id);
                        close();
                      }
                    },
                  };
                  return (
                    <li key={notice.id}>
                      {external ? (
                        <a
                          {...props}
                          href={external}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${notice.title}: ${notice.body} (opens in a new tab)`}
                        >
                          {content}
                        </a>
                      ) : (
                        <Link {...props} to={notice.href}>
                          {content}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <Link
            className="notification-center-link"
            to="/workspace/notifications"
            onClick={() => close()}
          >
            Open notification center
          </Link>
        </section>
      )}
    </div>
  );
}
