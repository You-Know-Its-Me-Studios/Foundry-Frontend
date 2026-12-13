import { alloyPath } from "../domain/origins";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Link, Navigate, useNavigate } from "../components/ApplicationNavigation";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  ChatCircle,
  CheckCircle,
  MagnifyingGlass,
  Plus,
  X
} from "@/components/icons";
import { usePerson } from "../app/state";
import { alloyApi, type Conversation, type Home, type Invite, type Person, type WorkRequest } from "./api";
import { useAction, useAlloy, useResource, useTaskScope } from "./state";
import {
  Avatar,
  ConversationAvatar,
  ErrorNotice,
  Loading,
  PageTitle,
  Status,
  plainMessagePreview
} from "./ui";
import { directConversations } from "./conversations";
import { useAlloyBreadcrumbs } from "./PageContext";
import "./alloy.css";
import "./alloy-shell.css";
import "./conversations.css";

export type InboxTab = "messages" | "attention" | "people";

function useIsDesktop() {
  const [wide, setWide] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(min-width: 768px)").matches
      : true
  );
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(min-width: 768px)");
    const update = () => setWide(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return wide;
}

function shortTime(value?: string) {
  if (!value) return "";
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) return "";
  const diff = Math.max(0, Date.now() - ms);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  if (mins < 1440) return `${Math.floor(mins / 60)}h`;
  if (mins < 10080) return `${Math.floor(mins / 1440)}d`;
  return new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

type ConversationInvitation = NonNullable<Home["conversationRequests"]>[number];

type AttentionItem =
  | {
      key: string;
      kind: "request";
      badge: string;
      direct: boolean;
      title: string;
      preview: string;
      time?: string;
      request: WorkRequest;
    }
  | {
      key: string;
      kind: "conversation-invite";
      badge: string;
      direct: true;
      title: string;
      preview: string;
      time?: string;
      invitation: ConversationInvitation;
    }
  | {
      key: string;
      kind: "hub-invite";
      badge: string;
      direct: false;
      title: string;
      preview: string;
      time?: string;
      invite: Invite;
    }
  | {
      key: string;
      kind: "dm-request";
      badge: string;
      direct: true;
      title: string;
      preview: string;
      time?: string;
      conversation: Conversation;
    }
  | {
      key: string;
      kind: "room-mention";
      badge: string;
      direct: false;
      title: string;
      preview: string;
      time?: string;
      conversation: Conversation;
      alertId: string;
    };

const isIncomingDmRequest = (conversation: Conversation, actorId: string) =>
  conversation.requestState === "pending" && conversation.requestBy !== actorId;

/** Unread count for accepted direct messages (excludes incoming pending DM requests owned by Attention). */
export function countInboxMessages(home: Home | undefined, actorId: string): number {
  if (!home) return 0;
  const dms = directConversations(home.conversations || []);
  const pendingUnread = dms
    .filter(conversation => isIncomingDmRequest(conversation, actorId))
    .reduce((count, conversation) => count + conversation.unread, 0);
  const totalDirectUnread =
    home.directUnread ?? dms.reduce((count, conversation) => count + conversation.unread, 0);
  return Math.max(0, totalDirectUnread - pendingUnread);
}

/** Actionable Radar items (excluding ordinary unread DMs so they are never double-counted). */
export function countInboxAttention(home: Home | undefined, actorId: string): number {
  if (!home) return 0;
  const conversations = home.conversations || [];
  const pendingDms = conversations.filter(conversation =>
    isIncomingDmRequest(conversation, actorId)
  ).length;
  const roomMentions = conversations.filter(
    conversation =>
      !!conversation.communityId && !!conversation.alert && conversation.requestState !== "pending"
  ).length;
  return (
    (home.requests?.length || 0) +
    (home.invites?.length || 0) +
    (home.conversationRequests?.length || 0) +
    pendingDms +
    roomMentions
  );
}

/** Combined AppRail/PhoneNav Inbox badge: exact sum of Messages unread + Attention items (never double-counted). */
export function countInboxBadge(home: Home | undefined, actorId: string): number {
  return countInboxMessages(home, actorId) + countInboxAttention(home, actorId);
}

export function InboxShell({
  activeTab,
  activeConversationId,
  detailOpen = false,
  masterBody,
  children
}: {
  activeTab: InboxTab;
  activeConversationId?: string;
  detailOpen?: boolean;
  masterBody?: ReactNode;
  children?: ReactNode;
}) {
  const { home, error, refresh, loadPage } = useAlloy();
  const actor = usePerson()!;
  const navigate = useNavigate();
  const paging = useAction();
  const [filter, setFilter] = useState("");
  const filterId = useId();
  const conversations = directConversations(home?.conversations || []).filter(
    conversation => !isIncomingDmRequest(conversation, actor.id)
  );
  const directUnread = countInboxMessages(home, actor.id);
  const attentionCount = countInboxAttention(home, actor.id);

  const normalizedFilter = filter.trim().toLowerCase();
  const filteredConversations = useMemo(() => {
    if (!normalizedFilter) return conversations;
    return conversations.filter(conversation => {
      const title = ((conversation.kind === "dm" && conversation.peer?.name) || conversation.subject || "").toLowerCase();
      const handle = (conversation.peer?.handle || "").toLowerCase();
      const preview = plainMessagePreview(conversation.lastMessage).toLowerCase();
      return (
        title.includes(normalizedFilter) ||
        handle.includes(normalizedFilter) ||
        preview.includes(normalizedFilter)
      );
    });
  }, [conversations, normalizedFilter]);

  return (
    <div className="alloy-inbox-shell" data-detail={detailOpen ? "open" : undefined}>
      <aside className="alloy-inbox-master" aria-label="Inbox">
        <header className="alloy-inbox-head">
          <h2>Inbox</h2>
          <Link className="alloy-primary alloy-inbox-new-btn" to={alloyPath("/alloy/messages/new")}>
            <Plus size={15} aria-hidden="true" />
            New
          </Link>
        </header>
        <nav className="alloy-inbox-segments" aria-label="Inbox Views">
          <Link
            className="alloy-inbox-segment"
            to={alloyPath("/alloy/messages")}
            aria-current={activeTab === "messages" ? "page" : undefined}
          >
            <span>Messages</span>
            {directUnread > 0 && (
              <span className="alloy-inbox-segment-badge" aria-label={`${directUnread} unread`}>
                {directUnread > 99 ? "99+" : directUnread}
              </span>
            )}
          </Link>
          <Link
            className="alloy-inbox-segment"
            to={alloyPath("/alloy/messages?tab=attention")}
            aria-current={activeTab === "attention" ? "page" : undefined}
          >
            <span>Attention</span>
            {attentionCount > 0 && (
              <span className="alloy-inbox-segment-badge" aria-label={`${attentionCount} items`}>
                {attentionCount > 99 ? "99+" : attentionCount}
              </span>
            )}
          </Link>
          <Link
            className="alloy-inbox-segment"
            to={alloyPath("/alloy/people")}
            aria-current={activeTab === "people" ? "page" : undefined}
          >
            <span>Creators</span>
          </Link>
        </nav>

        {masterBody ? (
          masterBody
        ) : (
          <>
            <form
              className="alloy-inbox-filter"
              role="search"
              aria-label="Filter Direct Messages"
              onSubmit={event => {
                event.preventDefault();
                if (filter.trim()) {
                  navigate(
                    alloyPath(`/alloy/search?scope=messages&q=${encodeURIComponent(filter.trim())}`)
                  );
                }
              }}
            >
              <label htmlFor={filterId} className="sr-only">
                Filter direct messages
              </label>
              <div className="alloy-inbox-filter-field">
                <MagnifyingGlass size={15} aria-hidden="true" />
                <input
                  id={filterId}
                  type="search"
                  placeholder="Filter messages…"
                  value={filter}
                  onChange={event => setFilter(event.target.value)}
                />
                {filter && (
                  <button
                    type="button"
                    className="alloy-inbox-filter-clear"
                    aria-label="Clear filter"
                    onClick={() => setFilter("")}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </form>
            <div className="alloy-inbox-master-list">
              <ErrorNotice error={error || paging.error} retry={() => void refresh()} />
              {filteredConversations.map(conversation => {
                const name = (conversation.kind === "dm" && conversation.peer?.name) || conversation.subject;
                const preview = plainMessagePreview(conversation.lastMessage);
                const time = shortTime(conversation.lastMessageAt || conversation.updatedAt);
                const selected = conversation.id === activeConversationId;
                return (
                  <Link
                    key={conversation.id}
                    className="alloy-inbox-row"
                    to={alloyPath(`/alloy/messages/${encodeURIComponent(conversation.id)}`)}
                    aria-current={selected ? "page" : undefined}
                  >
                    <ConversationAvatar conversation={conversation} small initials />
                    <span className="alloy-inbox-row-copy">
                      <span className="alloy-inbox-row-top">
                        <span className="alloy-inbox-row-title">{name}</span>
                        {time && <span className="alloy-inbox-row-time">{time}</span>}
                      </span>
                      <span className="alloy-inbox-row-sub">
                        <span className="alloy-inbox-row-preview">
                          {conversation.requestState === "pending"
                            ? "Message request"
                            : preview || "No messages yet"}
                        </span>
                        {conversation.unread > 0 && (
                          <span className="alloy-sidebar-unread" aria-label={`${conversation.unread} unread`}>
                            {conversation.unread > 99 ? "99+" : conversation.unread}
                          </span>
                        )}
                      </span>
                    </span>
                  </Link>
                );
              })}
              {!filteredConversations.length && (
                <p className="alloy-inbox-master-empty">
                  {normalizedFilter
                    ? `No conversations match "${filter.trim()}". Press Enter to search message text.`
                    : "No direct messages yet. Use New to start a conversation."}
                </p>
              )}
              {!normalizedFilter && home?.pages?.direct && (
                <button
                  type="button"
                  className="alloy-secondary alloy-inbox-master-more"
                  disabled={paging.pending}
                  onClick={() =>
                    void paging.run(() => loadPage("direct", undefined, home.pages?.direct))
                  }
                >
                  {paging.pending ? "Loading…" : "Load More Messages"}
                </button>
              )}
            </div>
          </>
        )}
      </aside>
      <section className="alloy-inbox-detail" aria-label="Inbox Detail">
        {children}
      </section>
    </div>
  );
}

export function Conversations() {
  const { home, loading, error, refresh } = useAlloy();
  const actor = usePerson()!;
  const [params] = useSearchParams();
  const isDesktop = useIsDesktop();
  const tabParam = params.get("tab");
  const attentionTab = tabParam === "attention" || tabParam === "requests";

  useAlloyBreadcrumbs([]);

  const activity = useResource(
    signal => alloyApi.activity(undefined, signal),
    `alloy-inbox-attention:${actor.id}`,
    { enabled: attentionTab }
  );
  const action = useAction(async () => {
    await Promise.all([refresh(), activity.refresh()]);
  });
  const [attentionFilter, setAttentionFilter] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const attentionFilterId = useId();

  const mergedConversations = useMemo(
    () => [
      ...new Map(
        [...(home?.conversations || []), ...(activity.data?.conversations || [])].map(c => [c.id, c])
      ).values()
    ],
    [home?.conversations, activity.data?.conversations]
  );

  const attentionItems = useMemo<AttentionItem[]>(() => {
    if (!home) return [];
    const communities = home.communities || [];
    const requests = [
      ...new Map([...(home.requests || []), ...(activity.data?.requests || [])].map(r => [r.id, r])).values()
    ];
    const invitations = [
      ...new Map(
        [...(home.conversationRequests || []), ...(activity.data?.conversationRequests || [])].map(
          i => [i.id, i]
        )
      ).values()
    ];
    const invites = [
      ...new Map([...(home.invites || []), ...(activity.data?.invites || [])].map(i => [i.id, i])).values()
    ];
    const pendingDms = mergedConversations.filter(
      conversation => conversation.requestState === "pending" && conversation.requestBy !== actor.id
    );
    const roomMentions = mergedConversations.filter(
      conversation =>
        !!conversation.communityId && !!conversation.alert && conversation.requestState !== "pending"
    );

    return [
      ...requests.map<AttentionItem>(request => ({
        key: `request:${request.id}`,
        kind: "request",
        badge: request.kind === "review" ? "Review Request" : "Help Wanted",
        direct: false,
        title: request.title,
        preview: request.body || "Needs your input in this room.",
        time: shortTime(request.createdAt),
        request
      })),
      ...invitations.map<AttentionItem>(invitation => ({
        key: `conv-invite:${invitation.id}`,
        kind: "conversation-invite",
        badge: "Invitation",
        direct: true,
        title: invitation.subject || "Conversation Invitation",
        preview: "You were invited to join this conversation.",
        time: shortTime(invitation.createdAt),
        invitation
      })),
      ...invites.map<AttentionItem>(invite => ({
        key: `hub-invite:${invite.id}`,
        kind: "hub-invite",
        badge: "Hub Invite",
        direct: false,
        title: invite.communityName || "Hub Invitation",
        preview: "Review role details and join this Hub.",
        time: shortTime(invite.expiresAt),
        invite
      })),
      ...pendingDms.map<AttentionItem>(conversation => ({
        key: `dm-request:${conversation.id}`,
        kind: "dm-request",
        badge: "DM Request",
        direct: true,
        title: conversation.peer?.name || conversation.subject,
        preview: plainMessagePreview(conversation.lastMessage) || "Wants to message you.",
        time: shortTime(conversation.lastMessageAt || conversation.updatedAt),
        conversation
      })),
      ...roomMentions.map<AttentionItem>(conversation => {
        const hubName =
          communities.find(hub => hub.id === conversation.communityId)?.name || "Hub Room";
        return {
          key: `mention:${conversation.id}`,
          kind: "room-mention",
          badge: hubName,
          direct: false,
          title: `#${conversation.subject}`,
          preview: plainMessagePreview(conversation.alert!.body),
          time: shortTime(conversation.alert!.createdAt),
          conversation,
          alertId: conversation.alert!.id
        };
      })
    ];
  }, [home, activity.data, mergedConversations, actor.id]);

  const normalizedAttentionFilter = attentionFilter.trim().toLowerCase();
  const filteredAttention = useMemo(() => {
    if (!normalizedAttentionFilter) return attentionItems;
    return attentionItems.filter(
      item =>
        item.title.toLowerCase().includes(normalizedAttentionFilter) ||
        item.preview.toLowerCase().includes(normalizedAttentionFilter) ||
        item.badge.toLowerCase().includes(normalizedAttentionFilter)
    );
  }, [attentionItems, normalizedAttentionFilter]);

  const activeAttention =
    filteredAttention.find(item => item.key === selectedKey) ||
    (isDesktop ? filteredAttention[0] : undefined);

  if (loading && !home) return <Loading page label="Opening Inbox…" />;
  if (!home)
    return (
      <div className="alloy-page">
        <ErrorNotice
          error={error || "Inbox could not load."}
          retry={() => void refresh()}
        />
      </div>
    );

  const dms = directConversations(home.conversations || []).filter(
    conversation => !isIncomingDmRequest(conversation, actor.id)
  );
  const primaryDm = dms[0];

  // Auto-select the top conversation on desktop /alloy/messages when DMs exist.
  if (!attentionTab && isDesktop && primaryDm) {
    return (
      <Navigate
        replace
        to={alloyPath(`/alloy/messages/${encodeURIComponent(primaryDm.id)}`)}
      />
    );
  }

  if (attentionTab) {
    const masterBody = (
      <>
        <div className="alloy-inbox-filter">
          <label htmlFor={attentionFilterId} className="sr-only">
            Filter attention items
          </label>
          <div className="alloy-inbox-filter-field">
            <MagnifyingGlass size={15} aria-hidden="true" />
            <input
              id={attentionFilterId}
              type="search"
              placeholder="Filter attention…"
              value={attentionFilter}
              onChange={event => setAttentionFilter(event.target.value)}
            />
            {attentionFilter && (
              <button
                type="button"
                className="alloy-inbox-filter-clear"
                aria-label="Clear filter"
                onClick={() => setAttentionFilter("")}
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
        <div className="alloy-inbox-master-list">
          <ErrorNotice error={activity.error || action.error} retry={() => void activity.refresh()} />
          {activity.loading && !activity.data && <Loading label="Loading Attention…" />}
          {filteredAttention.map(item => {
            const selected = activeAttention?.key === item.key;
            return (
              <button
                key={item.key}
                type="button"
                className="alloy-inbox-row"
                aria-selected={selected}
                onClick={() => {
                  setSelectedKey(item.key);
                  setMobileDetailOpen(true);
                }}
              >
                <span className="alloy-inbox-row-copy">
                  <span className="alloy-inbox-row-top">
                    <span
                      className="alloy-inbox-row-kind"
                      data-tone={item.direct ? "direct" : undefined}
                    >
                      {item.badge}
                    </span>
                    {item.time && <span className="alloy-inbox-row-time">{item.time}</span>}
                  </span>
                  <span className="alloy-inbox-row-title">{item.title}</span>
                  <span className="alloy-inbox-row-preview">{item.preview}</span>
                </span>
              </button>
            );
          })}
          {!activity.loading && !filteredAttention.length && (
            <p className="alloy-inbox-master-empty">
              {normalizedAttentionFilter
                ? `No attention items match "${attentionFilter.trim()}".`
                : "You are all caught up. Review requests, invitations, and room mentions appear here."}
            </p>
          )}
        </div>
      </>
    );

    return (
      <InboxShell activeTab="attention" detailOpen={mobileDetailOpen && !!activeAttention} masterBody={masterBody}>
        {activeAttention ? (
          <div className="alloy-inbox-detail-card-wrap">
            <button
              type="button"
              className="alloy-inbox-mobile-back"
              onClick={() => setMobileDetailOpen(false)}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Back to Attention
            </button>
            <ErrorNotice error={action.error} />
            <article className="alloy-inbox-detail-card">
              <div className="alloy-actions" style={{ gap: 8 }}>
                <span
                  className="alloy-inbox-row-kind"
                  data-tone={activeAttention.direct ? "direct" : undefined}
                >
                  {activeAttention.badge}
                </span>
                {activeAttention.kind === "request" && (
                  <Status value={activeAttention.request.state} />
                )}
              </div>
              <h2>{activeAttention.title}</h2>
              <p>{activeAttention.preview}</p>
              {activeAttention.kind === "request" && (
                <div className="alloy-actions">
                  <Link
                    className="alloy-primary"
                    to={alloyPath(
                      `/alloy/messages/${encodeURIComponent(activeAttention.request.conversationId)}?panel=request&request=${encodeURIComponent(activeAttention.request.id)}`
                    )}
                  >
                    Open Request
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              )}
              {activeAttention.kind === "conversation-invite" && (
                <div className="alloy-actions">
                  <button
                    type="button"
                    className="alloy-primary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() =>
                        alloyApi.conversationAction(activeAttention.invitation.id, "accept")
                      )
                    }
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    className="alloy-secondary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() =>
                        alloyApi.conversationAction(activeAttention.invitation.id, "decline")
                      )
                    }
                  >
                    Decline
                  </button>
                </div>
              )}
              {activeAttention.kind === "hub-invite" && (
                <div className="alloy-actions">
                  <Link
                    className="alloy-primary"
                    to={alloyPath(`/alloy/invites/${encodeURIComponent(activeAttention.invite.id)}`)}
                  >
                    Review Hub Invitation
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              )}
              {activeAttention.kind === "dm-request" && (
                <div className="alloy-actions">
                  <button
                    type="button"
                    className="alloy-primary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() =>
                        alloyApi.conversationAction(activeAttention.conversation.id, "accept")
                      )
                    }
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    className="alloy-secondary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() =>
                        alloyApi.conversationAction(activeAttention.conversation.id, "decline")
                      )
                    }
                  >
                    Decline
                  </button>
                  <Link
                    className="alloy-secondary"
                    to={alloyPath(`/alloy/messages/${encodeURIComponent(activeAttention.conversation.id)}`)}
                  >
                    View Message
                  </Link>
                </div>
              )}
              {activeAttention.kind === "room-mention" && (
                <div className="alloy-actions">
                  <Link
                    className="alloy-primary"
                    to={alloyPath(
                      `/alloy/messages/${encodeURIComponent(activeAttention.conversation.id)}?message=${encodeURIComponent(activeAttention.alertId)}`
                    )}
                  >
                    Jump to Message
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              )}
            </article>
          </div>
        ) : (
          <div className="alloy-inbox-detail-empty">
            {attentionItems.length ? (
              <>
                <Bell size={28} aria-hidden="true" />
                <h2>Select an item to review</h2>
                <p>Pick a review request, invitation, or room mention from the list.</p>
              </>
            ) : (
              <>
                <CheckCircle size={28} aria-hidden="true" />
                <h2>All Caught Up</h2>
                <p>Review requests, invitations, and room mentions that need action appear here.</p>
              </>
            )}
          </div>
        )}
      </InboxShell>
    );
  }

  return (
    <InboxShell activeTab="messages" detailOpen={false}>
      <div className="alloy-inbox-detail-empty">
        <ChatCircle size={28} aria-hidden="true" />
        <h2>{dms.length ? "Select a Conversation" : "No Direct Messages Yet"}</h2>
        <p>
          {dms.length
            ? "Choose a conversation from the list on the left."
            : "Start a direct conversation with a teammate or creator."}
        </p>
        <Link className="alloy-primary" to={alloyPath("/alloy/messages/new")}>
          <Plus size={15} aria-hidden="true" />
          New Message
        </Link>
      </div>
    </InboxShell>
  );
}

export function NewConversationScreen() {
  const [params] = useSearchParams();
  const { home, loading, error, refresh } = useAlloy();
  // Amity AI has its own entry page; an older link never shows this composer on the way there.
  if (params.get("to") === "amity-ai")
    return <Navigate replace to={alloyPath("/alloy/amity")} />;
  if (loading && !home) return <Loading page label="Opening New Message…" />;
  if (!home)
    return (
      <div className="alloy-page">
        <ErrorNotice
          error={error || "Your conversations could not load."}
          retry={() => void refresh()}
        />
      </div>
    );
  return (
    <InboxShell activeTab="messages" detailOpen>
      <NewConversation
        key={params.get("to") || "new"}
        initialPerson={params.get("to") || undefined}
      />
    </InboxShell>
  );
}

function NewConversation({ initialPerson }: { initialPerson?: string }) {
  const navigate = useNavigate(),
    actor = usePerson()!,
    { refresh } = useAlloy();
  const [query, setQuery] = useState(""),
    [search, setSearch] = useState(""),
    [selectedPeople, setSelectedPeople] = useState<Person[]>([]);
  const results = useResource(
    signal => alloyApi.directory(search, undefined, signal),
    `alloy-recipient-directory:${search}`,
    { searchOnly: true }
  );
  const recipient = useResource(
    signal => alloyApi.person(initialPerson!, signal),
    `alloy-person:${initialPerson || ""}`,
    { enabled: !!initialPerson }
  );
  const action = useAction(),
    clientId = useRef(crypto.randomUUID()),
    mounted = useTaskScope(`new-conversation:${initialPerson || ""}`);
  const people = [
    ...new Map(
      [
        ...selectedPeople,
        ...(recipient.data ? [recipient.data] : []),
        ...(results.data?.people || [])
      ].map(person => [person.id, person])
    ).values()
  ].filter(person => person.id !== actor.id && !person.service && person.kind !== "bot");
  const initializedRecipient = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!recipient.data || initializedRecipient.current === recipient.data.id) return;
    initializedRecipient.current = recipient.data.id;
    setSelectedPeople([recipient.data]);
  }, [recipient.data]);
  const nextCursor = results.data?.next;
  return (
    <div className="alloy-page alloy-pane-page alloy-compose-page">
      <PageTitle
        title="New Message"
        description="Start a direct or group conversation."
      >
        <Link className="alloy-secondary alloy-back-link" to={alloyPath("/alloy/messages")}>
          <ArrowLeft size={16} />
          Back to Inbox
        </Link>
      </PageTitle>
      <div className="alloy-pane-body alloy-recipient-form">
        <ErrorNotice
          error={action.error || results.error || recipient.error}
          retry={() => void results.refresh()}
        />
        <form
          className="alloy-recipient-search"
          role="search"
          onSubmit={event => {
            event.preventDefault();
            setSearch(query.trim());
          }}
        >
          <label htmlFor="alloy-recipient-search">To</label>
          <div className="alloy-search-field">
            <button type="submit" className="alloy-icon" aria-label="Find Creators">
              <MagnifyingGlass size={16} />
            </button>
            <input
              id="alloy-recipient-search"
              autoFocus
              type="search"
              placeholder="Search creators or handles"
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
          </div>
        </form>
        {!!selectedPeople.length && (
          <div className="alloy-selected-recipients">
            {selectedPeople.map(person => (
              <button
                type="button"
                key={person.id}
                onClick={() =>
                  setSelectedPeople(previous =>
                    previous.filter(selected => selected.id !== person.id)
                  )
                }
                aria-label={`Remove ${person.name}`}
              >
                {person.name}
                <X size={16} />
              </button>
            ))}
          </div>
        )}
        <section className="alloy-recipient-list">
          <h2>Creators</h2>
          {results.loading && <Loading label="Loading Creators…" />}
          {people.map(person => (
            <label className="alloy-recipient-row" key={person.id}>
              <input
                type="checkbox"
                checked={selectedPeople.some(selected => selected.id === person.id)}
                onChange={event =>
                  setSelectedPeople(previous =>
                    event.target.checked
                      ? [...previous.filter(selected => selected.id !== person.id), person]
                      : previous.filter(selected => selected.id !== person.id)
                  )
                }
              />
              <Avatar person={person} />
              <span>
                <strong>{person.name}</strong>
                <small>{person.handle && `@${person.handle}`}</small>
              </span>
            </label>
          ))}
          {results.loaded && !people.length && !results.error && (
            <p className="alloy-muted">
              {search
                ? "No people match this search."
                : "No one else is available to message right now."}
            </p>
          )}
          {nextCursor && (
            <button
              className="alloy-secondary"
              disabled={action.pending}
              onClick={() =>
                void action.run(() =>
                  results.loadMore(
                    signal => alloyApi.directory(search, nextCursor, signal),
                    (previous, page) => ({
                      ...page,
                      people: [
                        ...new Map(
                          [...(previous?.people || []), ...page.people].map(person => [
                            person.id,
                            person
                          ])
                        ).values()
                      ]
                    })
                  )
                )
              }
            >
              More People
            </button>
          )}
        </section>
        <p className="alloy-recipient-count">
          {selectedPeople.length + 1}{" "}
          {selectedPeople.length
            ? "people in this conversation, including you"
            : "person selected: you"}
        </p>
        <div className="alloy-actions">
          <button
            type="button"
            className="alloy-primary"
            disabled={!selectedPeople.length || action.pending}
            onClick={() =>
              void action.run(async () => {
                const conversation = await alloyApi.createConversation({
                  kind: selectedPeople.length === 1 ? "dm" : "group",
                  participantIds: selectedPeople.map(person => person.id),
                  subject: "",
                  clientId: clientId.current
                });
                if (mounted()) navigate(alloyPath(`/alloy/messages/${conversation.id}`));
                await refresh();
              })
            }
          >
            {action.pending ? "Opening…" : "Open Conversation"}
          </button>
          <Link className="alloy-secondary" to={alloyPath("/alloy/messages")}>
            Cancel
          </Link>
        </div>
      </div>
    </div>
  );
}
