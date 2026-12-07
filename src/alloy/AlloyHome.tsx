import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { ArrowRight, Plus, Cube } from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { usePerson } from "../app/state";
import { alloyPath } from "../domain/origins";
import { useAction, useAlloy, useResource } from "./state";
import { alloyApi } from "./api";
import { directConversations } from "./conversations";
import {
  ErrorNotice,
  Loading,
  ConversationRow,
  ConversationAvatar,
  PageTitle,
  Status,
  plainMessagePreview
} from "./ui";
import { useAlloyBreadcrumbs } from "./PageContext";
import { NextSteps } from "../onboarding/NextSteps";

export function HomeScreen() {
  const location = useLocation();
  // The page's own title names it, so the context bar adds no crumb.
  useAlloyBreadcrumbs([]);
  const invitationRows = useRef(new Map<string, HTMLDivElement>());
  const [allRadar, setAllRadar] = useState(false);
  const requested = location.hash.startsWith("#alloy-request-")
    ? location.hash.slice("#alloy-request-".length)
    : undefined;
  const global = useAlloy(),
    activity = useResource(
      signal => alloyApi.activity(undefined, signal, requested),
      `alloy-activity:${requested || ""}`
    );
  const paging = useAction();
  const { loading, refresh } = global;
  const home = global.home
    ? {
        ...global.home,
        ...activity.data,
        conversations: [
          ...new Map(
            [...global.home.conversations, ...(activity.data?.conversations || [])].map(c => [
              c.id,
              c
            ])
          ).values()
        ]
      }
    : undefined;
  async function loadMore() {
    const next = activity.data?.next;
    if (!next) return;
    await activity.loadMore(
      signal => alloyApi.activity(next, signal, requested),
      (previous, page) =>
        previous
          ? {
              ...page,
              conversations: [
                ...new Map(
                  [...previous.conversations, ...page.conversations].map(c => [c.id, c])
                ).values()
              ],
              artifacts: [
                ...new Map(
                  [...(previous.artifacts || []), ...(page.artifacts || [])].map(a => [a.id, a])
                ).values()
              ],
              requests: [
                ...new Map([...previous.requests, ...page.requests].map(r => [r.id, r])).values()
              ],
              invites: [
                ...new Map(
                  [...(previous.invites || []), ...(page.invites || [])].map(i => [i.id, i])
                ).values()
              ],
              conversationRequests: [
                ...new Map(
                  [
                    ...(previous.conversationRequests || []),
                    ...(page.conversationRequests || [])
                  ].map(i => [i.id, i])
                ).values()
              ]
            }
          : page
    );
  }
  const person = usePerson()!;
  const action = useAction(async () => {
    await Promise.all([refresh(), activity.refresh()]);
  });
  const communities = home?.communities.filter(community => community.joined !== false) || [];
  const previousCommunityCount = useRef(communities.length);
  useEffect(() => {
    const previous = previousCommunityCount.current;
    previousCommunityCount.current = communities.length;
    if (previous === 0 && communities.length > 0) {
      void activity.refresh();
    }
  }, [communities.length, activity]);
  const conversations = [...(home?.conversations || [])].sort(
    (first, second) =>
      (second.updatedAt || "").localeCompare(first.updatedAt || "") ||
      first.id.localeCompare(second.id)
  );
  const artifacts = (home?.artifacts || []).filter(artifact =>
    conversations.some(conversation => conversation.id === artifact.conversationId)
  );
  const recentConversations = directConversations(conversations);
  // Unread Hub Rooms first; with nothing unread, the most recently active Rooms.
  const hubRooms = conversations.filter(conversation => !!conversation.communityId);
  const unreadRooms = hubRooms.filter(room => room.unread > 0);
  const activeRooms = (unreadRooms.length ? unreadRooms : hubRooms).slice(0, 4);
  const pending = conversations.filter(
    conversation => conversation.requestState === "pending" && conversation.requestBy !== person.id
  );
  const invitations = home?.conversationRequests || [];
  const attentionCount =
    (home?.requests.length || 0) +
    (home?.invites?.length || 0) +
    invitations.length +
    pending.length;
  const requestedInvitation = invitations.find(
    invitation => location.hash === `#${encodeURIComponent(`alloy-request-${invitation.id}`)}`
  )?.id;
  useEffect(() => {
    if (loading || !requestedInvitation) return;
    const target = invitationRows.current.get(requestedInvitation);
    target?.scrollIntoView({ block: "start" });
    target?.focus({ preventScroll: true });
  }, [requestedInvitation, loading]);
  if (loading && !home) return <Loading page label="Opening Dashboard…" />;
  if (!home) return null;
  const alerts = conversations.flatMap(conversation =>
    conversation.alert && conversation.requestState !== "pending"
      ? [{ conversation, alert: conversation.alert }]
      : []
  );
  const radarCount = attentionCount + alerts.length;
  // Each row leads with a tag naming what kind of item it is: outlined for a person reaching you
  // directly, filled for Hub activity.
  const radarRows: ReactNode[] = [
    ...home.requests.map(item => (
      <Link
        className="alloy-radar-row"
        key={item.id}
        to={alloyPath(
          `/alloy/messages/${item.conversationId}?panel=request&request=${encodeURIComponent(item.id)}`
        )}
      >
        <span className="alloy-radar-kind">
          {item.kind === "review" ? "Review Request" : "Help Wanted"}
        </span>
        <span className="alloy-radar-copy">
          <strong>{item.title}</strong>
          <span>{item.body}</span>
        </span>
        <Status value={item.state} />
        <span className="alloy-radar-open" aria-hidden="true">
          Open
        </span>
      </Link>
    )),
    ...invitations.map(item => (
      <div
        className="alloy-radar-row"
        id={`alloy-request-${item.id}`}
        tabIndex={-1}
        key={item.id}
        ref={node => {
          if (node) invitationRows.current.set(item.id, node);
          else invitationRows.current.delete(item.id);
        }}
      >
        <span className="alloy-radar-kind" data-tone="direct">
          Conversation Invitation
        </span>
        <span className="alloy-radar-copy">
          <strong>{item.subject}</strong>
        </span>
        <div className="alloy-actions">
          <button
            className="alloy-primary"
            disabled={action.pending}
            onClick={() => void action.run(() => alloyApi.conversationAction(item.id, "accept"))}
          >
            Accept
          </button>
          <button
            className="alloy-secondary"
            disabled={action.pending}
            onClick={() => void action.run(() => alloyApi.conversationAction(item.id, "decline"))}
          >
            Decline
          </button>
        </div>
      </div>
    )),
    ...(home.invites || []).map(invite => (
      <Link
        key={invite.id}
        className="alloy-radar-row"
        to={alloyPath(`/alloy/invites/${invite.id}`)}
      >
        <span className="alloy-radar-kind">Review Invitation</span>
        <span className="alloy-radar-copy">
          <strong>{invite.communityName || "Hub Invitation"}</strong>
        </span>
        <span className="alloy-radar-open" aria-hidden="true">
          Open
        </span>
      </Link>
    )),
    ...pending.map(conversation => (
      <Link
        key={`request:${conversation.id}`}
        className="alloy-radar-row"
        to={alloyPath(`/alloy/messages/${conversation.id}`)}
      >
        <span className="alloy-radar-kind" data-tone="direct">
          Direct Message Request
        </span>
        <ConversationAvatar conversation={conversation} />
        <span className="alloy-radar-copy">
          <strong>{conversation.subject}</strong>
          <span>{plainMessagePreview(conversation.lastMessage)}</span>
        </span>
        <span className="alloy-radar-open" aria-hidden="true">
          Open
        </span>
      </Link>
    )),
    ...alerts.map(({ conversation, alert }) => (
      <Link
        key={`alert:${conversation.id}`}
        className="alloy-radar-row"
        to={alloyPath(`/alloy/messages/${conversation.id}?message=${encodeURIComponent(alert.id)}`)}
      >
        <span
          className="alloy-radar-kind"
          data-tone={conversation.communityId ? undefined : "direct"}
        >
          {conversation.communityId
            ? communities.find(hub => hub.id === conversation.communityId)?.name || "Hub Room"
            : "Direct Message"}
        </span>
        <span className="alloy-radar-dot" />
        <ConversationAvatar conversation={conversation} />
        <span className="alloy-radar-copy">
          <strong>{conversation.subject}</strong>
          <span>{plainMessagePreview(alert.body)}</span>
        </span>
        <span className="alloy-radar-open" aria-hidden="true">
          Open
        </span>
      </Link>
    ))
  ];
  return (
    <div className="alloy-page alloy-pane-page alloy-home-page">
      <PageTitle title="Dashboard">
        <Link className="alloy-primary" to={alloyPath("/alloy/messages/new")}>
          <Plus size={16} aria-hidden="true" />
          New Conversation
        </Link>
      </PageTitle>
      <div className="alloy-pane-body alloy-home-body">
        <ErrorNotice
          error={action.error || activity.error || paging.error}
          retry={() => void activity.refresh()}
        />
        {activity.loading && !activity.data && <Loading label="Loading Activity…" />}
        <section
          className="alloy-section alloy-home-attention"
          data-empty={(!radarCount && !activity.loading && !activity.error) || undefined}
        >
          <div className="alloy-section-title">
            <h2>On Your Radar</h2>
            {radarCount > 0 && (
              <span className="alloy-count" aria-label={`${radarCount} items`}>
                {radarCount}
              </span>
            )}
            {radarRows.length > 3 && (
              <button
                className="alloy-text-action"
                aria-expanded={allRadar}
                aria-controls="alloy-home-radar"
                onClick={() => setAllRadar(value => !value)}
              >
                {allRadar ? "Show less" : "View all"}
              </button>
            )}
          </div>
          <div className="alloy-radar-list" id="alloy-home-radar">
            {radarRows.slice(0, allRadar ? undefined : 3)}
            {!radarCount && !activity.loading && !activity.error && (
              <p className="alloy-muted">You’re all caught up.</p>
            )}
          </div>
          {activity.data?.next && (
            <button
              className="alloy-secondary"
              disabled={paging.pending}
              onClick={() => void paging.run(loadMore)}
            >
              Load More Activity
            </button>
          )}
        </section>
        <div className="alloy-home-columns">
          <section
            className="alloy-section alloy-home-recent"
            aria-labelledby="alloy-home-recent-title"
          >
            <div className="alloy-section-title">
              <h2 id="alloy-home-recent-title">Recent Direct Messages</h2>
              <Link to={alloyPath("/alloy/messages")} aria-label="All Direct Messages">
                View all <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <div className="alloy-home-conversation-list">
              {recentConversations
                .filter(conversation => conversation.requestState !== "pending")
                .slice(0, 3)
                .map(conversation => (
                  <ConversationRow key={conversation.id} conversation={conversation} />
                ))}
              {!recentConversations.length && (
                <p className="alloy-muted">No direct messages yet.</p>
              )}
            </div>
          </section>
          {/* Joined Hubs are in the spine; here are the Hub Rooms that want attention. */}
          <section
            className="alloy-section alloy-home-rooms"
            data-empty={!activeRooms.length || undefined}
          >
            <div className="alloy-section-title">
              <h2>{unreadRooms.length ? "Unread Hub Rooms" : "Active Hub Rooms"}</h2>
            </div>
            <div className="alloy-home-conversation-list">
              {activeRooms.map(room => (
                <ConversationRow key={room.id} conversation={room} />
              ))}
              {!activeRooms.length && (
                <p className="alloy-muted">
                  Rooms in your Hubs will appear here.{" "}
                  <Link to={alloyPath("/alloy/communities")}>Explore Hubs</Link>
                </p>
              )}
            </div>
          </section>
        </div>
        <section className="alloy-section alloy-home-work">
          <div className="alloy-section-title">
            <h2>Workbench</h2>
          </div>
          <p className="alloy-home-work-label">Recent contributions</p>
          <div className="alloy-home-work-list">
            {artifacts.slice(0, 2).map(artifact => (
              <Link
                className="alloy-home-work-row"
                to={alloyPath(
                  `/alloy/messages/${artifact.conversationId}?artifact=${encodeURIComponent(artifact.id)}`
                )}
                key={artifact.id}
              >
                <span className="alloy-home-work-icon" aria-hidden="true">
                  <Cube size={20} />
                </span>
                <div>
                  <h3>{artifact.title}</h3>
                  <p>
                    {
                      conversations.find(
                        conversation => conversation.id === artifact.conversationId
                      )?.subject
                    }{" "}
                    · Iteration {artifact.latestVersion}
                  </p>
                </div>
              </Link>
            ))}
            {!artifacts.length && (
              <p className="alloy-muted">Contributions shared with you will appear here.</p>
            )}
          </div>
        </section>
        <NextSteps key={person.id} dismissible mobileCollapsible />
      </div>
    </div>
  );
}
