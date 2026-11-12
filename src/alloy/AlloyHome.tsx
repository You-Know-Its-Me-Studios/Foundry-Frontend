import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { ArrowRight, ChatCircle, Plus, UsersThree, Cube, Stack } from "@phosphor-icons/react";
import { Link } from "../components/ApplicationNavigation";
import { usePerson } from "../app/state";
import { alloyPath } from "../domain/origins";
import { useAction, useAlloy, useResource } from "./state";
import { alloyApi } from "./api";
import { directConversations } from "./conversations";
import {
  CommunityArtwork,
  Empty,
  ErrorNotice,
  Loading,
  PageTitle,
  ConversationCard,
  ConversationRow,
  ConversationAvatar,
  spaceTypeLabel,
  Status
} from "./ui";
import { NextSteps } from "../onboarding/NextSteps";

export function communityInitials(name: string) {
  const words = name.trim().split(/\s+/);
  return (
    words.length > 1
      ? words.slice(0, 2).map(word => Array.from(word)[0])
      : Array.from(words[0]).slice(0, 2)
  )
    .join("")
    .toLocaleUpperCase();
}
export function HomeScreen() {
  const location = useLocation();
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
  const conversations = [...(home?.conversations || [])].sort(
    (first, second) =>
      (second.updatedAt || "").localeCompare(first.updatedAt || "") ||
      first.id.localeCompare(second.id)
  );
  const artifacts = (home?.artifacts || []).filter(artifact =>
    conversations.some(conversation => conversation.id === artifact.conversationId)
  );
  const recentConversations = directConversations(conversations);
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
  if (loading && !home) return <Loading page label="Opening Home…" />;
  if (!home) return null;
  const alerts = conversations.flatMap(conversation =>
    conversation.alert && conversation.requestState !== "pending"
      ? [{ conversation, alert: conversation.alert }]
      : []
  );
  const radarCount = attentionCount + alerts.length;
  const radarRows: ReactNode[] = [
    ...home.requests.map(item => (
      <Link
        className="alloy-radar-row"
        key={item.id}
        to={alloyPath(
          `/alloy/messages/${item.conversationId}?panel=request&request=${encodeURIComponent(item.id)}`
        )}
      >
        <ChatCircle size={32} />
        <span className="alloy-radar-copy">
          <strong>{item.title}</strong>
          <small>{item.kind === "review" ? "Closer Look Request" : "Help Wanted"}</small>
          <span>{item.body}</span>
        </span>
        <Status value={item.state} />
        <ArrowRight size={18} />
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
        <UsersThree size={32} />
        <span className="alloy-radar-copy">
          <strong>{item.subject}</strong>
          <small>Conversation Invitation</small>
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
        <Stack size={32} />
        <span className="alloy-radar-copy">
          <strong>{invite.communityName || "Hub Invitation"}</strong>
          <small>Review Invitation</small>
        </span>
        <ArrowRight size={18} />
      </Link>
    )),
    ...pending.map(conversation => (
      <Link
        key={`request:${conversation.id}`}
        className="alloy-radar-row"
        to={alloyPath(`/alloy/messages/${conversation.id}`)}
      >
        <ConversationAvatar conversation={conversation} />
        <span className="alloy-radar-copy">
          <strong>{conversation.subject}</strong>
          <small>Direct Message Request</small>
          <span>{conversation.lastMessage}</span>
        </span>
        <ArrowRight size={18} />
      </Link>
    )),
    ...alerts.map(({ conversation, alert }) => (
      <Link
        key={`alert:${conversation.id}`}
        className="alloy-radar-row"
        to={alloyPath(`/alloy/messages/${conversation.id}?message=${encodeURIComponent(alert.id)}`)}
      >
        <span className="alloy-radar-dot" />
        <ConversationAvatar conversation={conversation} />
        <span className="alloy-radar-copy">
          <strong>{conversation.subject}</strong>
          <small>
            {conversation.communityId
              ? communities.find(hub => hub.id === conversation.communityId)?.name || "Hub Room"
              : "Direct Message"}
          </small>
          <span>{alert.body}</span>
        </span>
        <ArrowRight size={18} />
      </Link>
    ))
  ];
  return (
    <div className="alloy-page alloy-home-page">
      <div className="alloy-home-layout">
        <div className="alloy-home-primary">
          <header className="alloy-home-header">
            <h1>Home Base</h1>
            <p>Conversations, contributions, and the people you build with.</p>
            <div className="alloy-actions">
              <Link className="alloy-primary" to={alloyPath("/alloy/messages/new")}>
                <Plus size={18} />
                New Conversation
              </Link>
              <Link className="alloy-text-action" to={alloyPath("/alloy/communities")}>
                Explore Hubs <ArrowRight size={18} />
              </Link>
              <Link className="alloy-text-action" to="/workspace/saved?tab=organizer">
                Opportunity Organizer in Foundry <ArrowRight size={18} />
              </Link>
            </div>
          </header>
          <ErrorNotice
            error={action.error || activity.error || paging.error}
            retry={() => void activity.refresh()}
          />
          {activity.loading && !activity.data && <Loading label="Loading Activity…" />}
          <section className="alloy-section alloy-home-attention">
            <div className="alloy-section-title">
              <h2>On Your Radar</h2>
              {radarCount > 0 && <span className="sr-only">{radarCount} items</span>}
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
          <section
            className="alloy-section alloy-home-recent"
            aria-labelledby="alloy-home-recent-title"
          >
            <div className="alloy-section-title">
              <h2 id="alloy-home-recent-title">Recent Direct Messages</h2>
              <Link to={alloyPath("/alloy/messages")} aria-label="All Direct Messages">
                View all <ArrowRight size={20} />
              </Link>
            </div>
            <div className="alloy-home-conversation-list">
              {recentConversations
                .filter(conversation => conversation.requestState !== "pending")
                .slice(0, 3)
                .map(conversation => (
                  <ConversationRow
                    key={conversation.id}
                    conversation={conversation}
                    showDestination
                  />
                ))}
              {!recentConversations.length && (
                <p className="alloy-muted">Start a conversation when you’re ready.</p>
              )}
            </div>
          </section>
          <NextSteps />
        </div>
        <aside className="alloy-home-supporting">
          <section className="alloy-section">
            <div className="alloy-section-title">
              <h2>Your Hubs</h2>
            </div>
            <div className="alloy-home-community-grid">
              {communities.slice(0, 3).map(community => (
                <Link
                  className="alloy-home-community"
                  to={alloyPath(`/alloy/communities/${community.id}`)}
                  key={community.id}
                >
                  <div className="alloy-home-community-artwork">
                    {community.artworkMediaId ? (
                      <CommunityArtwork mediaId={community.artworkMediaId} name={community.name} />
                    ) : (
                      <span className="alloy-community-initials" aria-hidden="true">
                        {communityInitials(community.name)}
                      </span>
                    )}
                  </div>
                  <div className="alloy-home-community-copy">
                    <h3>{community.name}</h3>
                    <p>{spaceTypeLabel(community.template)}</p>
                  </div>
                  {!!community.unread && (
                    <span
                      className="alloy-sidebar-unread"
                      aria-label={`${community.unread} Unread`}
                    >
                      {community.unread > 99 ? "99+" : community.unread}
                    </span>
                  )}
                  <ArrowRight size={20} aria-hidden="true" />
                </Link>
              ))}
              {!communities.length && (
                <p className="alloy-muted">Your joined Hubs will appear here.</p>
              )}
            </div>
            <Link className="alloy-home-browse" to={alloyPath("/alloy/communities")}>
              Explore Hubs <ArrowRight size={18} />
            </Link>
          </section>
          <section className="alloy-section alloy-home-work">
            <div className="alloy-section-title">
              <h2>Workbench</h2>
            </div>
            <p className="alloy-muted">Recent contributions</p>
            <div className="alloy-home-work-grid">
              {artifacts.slice(0, 2).map(artifact => (
                <Link
                  className="alloy-home-work-card"
                  to={alloyPath(
                    `/alloy/messages/${artifact.conversationId}?artifact=${encodeURIComponent(artifact.id)}`
                  )}
                  key={artifact.id}
                >
                  <Cube size={28} />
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
                  <ArrowRight size={18} />
                </Link>
              ))}
              {!artifacts.length && (
                <p className="alloy-muted">Contributions shared with you will appear here.</p>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

export function LiveScreen() {
  const { home, loading } = useAlloy();
  if (loading && !home) return <Loading page label="Opening Live…" />;
  return (
    <div className="alloy-page">
      <PageTitle title="Live" />
      <p className="alloy-lede">
        Voice, video, and screen sharing are not available yet. Your conversations and Workbench are
        ready to use.
      </p>
      {home?.conversations.length ? (
        <div className="alloy-card-grid">
          {home.conversations.map(c => (
            <ConversationCard key={c.id} conversation={c} />
          ))}
        </div>
      ) : (
        <Empty title="Your Conversations Will Appear Here">
          <Link to={alloyPath("/alloy/messages")}>Start a Conversation</Link>
        </Empty>
      )}
    </div>
  );
}
