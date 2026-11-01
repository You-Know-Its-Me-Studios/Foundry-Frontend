import { subscribeMutations } from "../services/data";
import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Bell, X } from "@phosphor-icons/react";
import { useApp } from "../app/state";
import { alloyDestination } from "../alloy/navigation";
import { useNotificationRead } from "./useNotificationRead";
import { DateLabel, ErrorBox, Pending } from "./ui";
import {
  connectionRecovery,
  isRequestCancelled,
  subscribeRecoveryRetry,
} from "../services/connection";
export function NotificationMenu() {
  const { data, services, refreshNotifications, notificationSummary, notificationSummaryError, refreshNotificationSummary } = useApp(),
    navigate = useNavigate(),
    location = useLocation();
  const [open, setOpen] = useState(false),
    [loading, setLoading] = useState(false),
    [error, setError] = useState<Error>(),
    [pending, setPending] = useState<string>();
  const root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    panel = useRef<HTMLElement>(null),
    controller = useRef<AbortController | undefined>(undefined),
    generation = useRef(0),
    id = useId();
  const read = useNotificationRead();
  const unread = notificationSummaryError ? 0 : notificationSummary?.unread || 0;
  useEffect(() => {
    const refresh = (fresh = false) => void refreshNotificationSummary(fresh).catch(value => setError(value instanceof Error ? value : new Error("Notification count could not load.")));
    refresh();
    return subscribeMutations(({ path }) => { if (path.startsWith("/notifications/")) refresh(true); });
  }, [refreshNotificationSummary]);
  const close = (focus = false) => {
    generation.current++;
    controller.current?.abort();
    setOpen(false);
    setPending(undefined);
    if (focus) trigger.current?.focus();
  };
  const load = async () => {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    const request = ++generation.current;
    setLoading(true);
    setError(undefined);
    try {
      await refreshNotifications(abort.signal);
    } catch (e) {
      if (request === generation.current && !isRequestCancelled(e))
        setError(e as Error);
    } finally {
      if (request === generation.current) setLoading(false);
    }
  };
  useEffect(() => {
    close();
  }, [location.key]);
  useEffect(
    () => () => {
      generation.current++;
      controller.current?.abort();
    },
    [],
  );
  useEffect(() => {
    if (!open) return;
    void load();
    const unsubscribe = subscribeRecoveryRetry(() => void load());
    panel.current?.focus({ preventScroll: true });
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close();
    };
    const keyboard = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close(true);
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", keyboard);
    return () => {
      unsubscribe();
      controller.current?.abort();
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", keyboard);
    };
  }, [open]);
  return (
    <div
      className="notification-menu"
      ref={root}
      onBlur={(e) => {
        if (
          e.relatedTarget &&
          !e.currentTarget.contains(e.relatedTarget as Node)
        )
          close();
      }}
    >
      <button
        ref={trigger}
        className="icon-button notification-link"
        aria-label={`Notifications${notificationSummaryError ? ", Unread Count Unavailable" : unread ? `, ${unread} unread` : ""}`}
        title={notificationSummaryError?.message}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          if (open) close();
          else setOpen(true);
        }}
      >
        <Bell size={21} />
        {unread > 0 && <span className="notification-dot" />}
      </button>
      {open && (
        <section
          ref={panel}
          id={id}
          tabIndex={-1}
          className="notification-popover"
          aria-label="Recent Notifications"
        >
          <div className="section-heading">
            <h2>Notifications</h2>
            <button
              className="icon-button"
              aria-label="Close Notifications"
              onClick={() => close(true)}
            >
              <X size={20} />
            </button>
          </div>
          <button className="text-link notification-read-all" disabled={read.markingAll || !unread}
            onClick={() => void read.markAllRead()}>
            {read.markingAll ? "Marking Read…" : "Mark All Read"}
          </button>
          {loading && !data.notifications.length && (
            <p role="status">
              <Pending label="Loading Notifications…" />
            </p>
          )}
          <ErrorBox error={error || notificationSummaryError} />
          <ErrorBox error={read.error} />
          {error && (
            <button
              className="text-link"
              onClick={() => {
                if (!connectionRecovery.retry()) void load();
              }}
            >
              Retry
            </button>
          )}
          {!loading && !error && !data.notifications.length && (
            <p className="muted">No Notifications Yet</p>
          )}
          {(!error || ("code" in error && error.code === "STORAGE")) && (
            <div className="notification-recent">
              {[...data.notifications]
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                .slice(0, 6)
                .map((n) => {
                  const href = alloyDestination(n.href);
                  const content = <>
                    <strong>{n.title}</strong>
                    <p>{n.body}</p>
                    <span><DateLabel value={n.createdAt} />{!n.read && " · Unread"}</span>
                  </>;
                  const className = `notification-preview ${n.read ? "" : "unread"}`;
                  return href ? (
                    <a key={n.id} className={className} href={href} target="_blank" rel="noopener noreferrer"
                      aria-label={`${n.title} (opens in a new tab)`}
                      onClick={() => { void read.markRead(n.id); close(); }}
                      onAuxClick={event => { if (event.button === 1) { void read.markRead(n.id); close(); } }}
                    >{content}</a>
                  ) : (
                    <button key={n.id} disabled={!!pending} className={className}
                      onClick={async () => {
                        const request = generation.current;
                        setPending(n.id);
                        setError(undefined);
                        try {
                          await services.notifications.read(n.id);
                          await refreshNotifications(controller.current?.signal);
                          if (request !== generation.current) return;
                          close();
                          navigate(n.href);
                        } catch (e) {
                          if (request === generation.current) setError(e as Error);
                        } finally {
                          if (request === generation.current) setPending(undefined);
                        }
                      }}
                    >{content}</button>
                  );
                })}
            </div>
          )}
          <Link
            className="text-link"
            to="/workspace/notifications"
            onClick={() => close()}
          >
            View All Notifications
          </Link>
        </section>
      )}
    </div>
  );
}
