import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { ArrowRight, Check } from "@phosphor-icons/react";
import { useExpansion } from "../app/expansion";
import { notificationServices } from "../services/data";
import { alloyDestination } from "../alloy/navigation";
import { useNotificationRead } from "../components/useNotificationRead";
import { NotificationEventIcon, notificationAge } from "../components/NotificationMenu";
import { Empty, ErrorBox, PageHead, RefreshIndicator } from "../components/ui";
import "./foundry-notifications.css";
import { isDemoMode } from "../services/api";
import { SectionLoader } from "../components/loading/Loaders";

export function Notifications() {
  const read = useNotificationRead();
  const [params, setParams] = useSearchParams();
  const unreadOnly = params.get("filter") === "unread";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const state = useExpansion(`notifications:${page}:${unreadOnly}`, () =>
    notificationServices.list({ page, pageSize: 20, unread: unreadOnly || undefined })
  );
  const items = state.data?.items || [];
  const today = new Date().toDateString();
  const groups = [
    {
      title: "Today",
      items: items.filter(item => new Date(item.createdAt).toDateString() === today)
    },
    {
      title: "Earlier",
      items: items.filter(item => new Date(item.createdAt).toDateString() !== today)
    }
  ];
  const selectPage = (value: number) => {
    const next = new URLSearchParams(params);
    if (value > 1) next.set("page", String(value));
    else next.delete("page");
    setParams(next);
  };
  return (
    <>
      <PageHead
        variant="operational"
        title="Notifications"
        body="Updates about your projects, collaborations and account."
        actions={
          <>
            <Link className="button subtle" to="/workspace/notifications/preferences">
              Notification preferences
            </Link>
            <button
              className="button subtle"
              disabled={read.markingAll || !state.data?.unread}
              onClick={() => void read.markAllRead()}
            >
              Mark All Read
            </button>
          </>
        }
      />
      <div className="tab-bar" role="group" aria-label="Notification filters">
        <button
          className={!unreadOnly ? "active" : ""}
          aria-pressed={!unreadOnly}
          onClick={() => setParams({}, { preventScrollReset: true })}
        >
          All
        </button>
        <button
          className={unreadOnly ? "active" : ""}
          aria-pressed={unreadOnly}
          onClick={() => setParams({ filter: "unread" }, { preventScrollReset: true })}
        >
          Unread <span>{state.data?.unread || 0}</span>
        </button>
      </div>
      <ErrorBox error={state.error} />
      {state.error && (
        <button className="button subtle" onClick={() => void state.refresh()}>
          Retry
        </button>
      )}
      {state.loading &&
        (state.data ? (
          <RefreshIndicator label="Loading Notifications…" />
        ) : (
          <SectionLoader label="Loading Notifications…" />
        ))}
      <ErrorBox error={read.error} retry={() => void read.retry()} />
      {items.length ? (
        <div className="notification-center-groups">
          {groups
            .filter(group => group.items.length)
            .map(group => (
              <section key={group.title} aria-label={group.title}>
                <h2>{group.title}</h2>
                <div className="notification-list">
                  {group.items.map(n => {
                    const href = alloyDestination(n.href);

                    const content = (
                      <>
                        <span className="notification-center-icon">
                          <NotificationEventIcon kind={n.kind} size={25} />
                        </span>
                        <span className="notification-center-copy">
                          <strong>{n.title}</strong>
                          <span>{n.body}</span>
                        </span>
                      </>
                    );
                    return (
                      <article
                        key={n.id}
                        className={`notification-center-item${n.read ? "" : " unread"}`}
                      >
                        {href ? (
                          <a
                            className="notification-center-destination"
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${n.title} (opens in a new tab)`}
                            onClick={() => {
                              void read.markRead(n.id);
                            }}
                            onAuxClick={event => {
                              if (event.button === 1) void read.markRead(n.id);
                            }}
                          >
                            {content}
                          </a>
                        ) : (
                          <Link
                            className="notification-center-destination"
                            to={n.href}
                            onClick={() => {
                              if (!n.read) void read.markRead(n.id);
                            }}
                          >
                            {content}
                          </Link>
                        )}
                        <div className="notification-center-status">
                          <time
                            dateTime={n.createdAt}
                            title={new Date(n.createdAt).toLocaleString()}
                          >
                            {notificationAge(n.createdAt, Date.now())}
                          </time>
                          {!n.read && (
                            <button
                              type="button"
                              className="notification-center-read"
                              aria-label="Mark Read"
                              disabled={read.markingAll}
                              onClick={() => void read.markRead(n.id)}
                            >
                              <Check size={20} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
        </div>
      ) : !state.loading && !state.error ? (
        <Empty
          icon="notifications"
          title={unreadOnly ? "You’re up to Date" : "No Notifications Yet"}
          body={
            isDemoMode
              ? "Notifications will appear when there’s recruitment activity, a new message, or an update to a project you follow. Preferences affect future notifications."
              : ""
          }
          action={
            <Link className="text-link" to="/workspace/notifications/preferences">
              Notification Preferences <ArrowRight size={16} />
            </Link>
          }
        />
      ) : null}
      {state.data && state.data.total > state.data.pageSize && (
        <nav className="pagination" aria-label="Notification Pages">
          <button
            className="button subtle"
            disabled={state.loading || page <= 1}
            onClick={() => selectPage(page - 1)}
          >
            Previous
          </button>
          <span>
            Page {page} of {Math.ceil(state.data.total / state.data.pageSize)}
          </span>
          <button
            className="button subtle"
            disabled={state.loading || page * state.data.pageSize >= state.data.total}
            onClick={() => selectPage(page + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </>
  );
}
