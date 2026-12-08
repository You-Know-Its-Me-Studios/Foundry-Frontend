import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle,
  Code,
  Cube,
  File,
  FileText,
  FilmStrip,
  GameController,
  Hash,
  Image as ImageIcon,
  Plus,
  Pulse,
  Stack,
  UserPlus,
  Waveform
} from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { usePerson } from "../app/state";
import { alloyPath } from "../domain/origins";
import { useAction, useAlloy, useResource } from "./state";
import { alloyApi, type Artifact } from "./api";
import { homeApi, type HomePost, type RailBuilder } from "./homeApi";
import { PostCard, personPath } from "./HomePosts";
import { directConversations } from "./conversations";
import {
  Avatar,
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

function hubMonogram(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "HB";
  return words.length === 1
    ? words[0].slice(0, 2).toUpperCase()
    : `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function artifactKindMeta(kind: Artifact["kind"]) {
  switch (kind) {
    case "model":
      return { Icon: Cube, label: "3D Model" };
    case "build":
      return { Icon: GameController, label: "Playable Build" };
    case "code":
      return { Icon: Code, label: "Code" };
    case "audio":
      return { Icon: Waveform, label: "Audio" };
    case "video":
      return { Icon: FilmStrip, label: "Video" };
    case "text":
      return { Icon: FileText, label: "Writing" };
    case "image":
      return { Icon: ImageIcon, label: "Image" };
    default:
      return { Icon: File, label: "File" };
  }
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

function NewcomerBuilderRow({ builder }: { builder: RailBuilder }) {
  const [following, setFollowing] = useState(builder.following);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (busy) return;
    const next = !following;
    setFollowing(next);
    setBusy(true);
    try {
      const result = await homeApi.follow(builder.id, next);
      setFollowing(result.on);
    } catch {
      setFollowing(!next);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="alloy-home-builder-row">
      <Link className="alloy-home-builder-link" to={personPath(builder.id)}>
        <Avatar person={builder} small initials />
        <span className="alloy-home-builder-copy">
          <strong>{builder.name}</strong>
          <small>
            @{builder.handle}
            {builder.shippedCount > 0 ? ` · ${builder.shippedCount} shipped` : ""}
          </small>
        </span>
      </Link>
      <button
        type="button"
        className={`alloy-home-builder-follow${following ? " is-following" : ""}`}
        aria-pressed={following}
        disabled={busy}
        onClick={() => void toggle()}
      >
        {following ? "Following" : "Follow"}
      </button>
    </li>
  );
}

/**
 * Pulse-first cold-start Studio Home for signed-in newcomers who have 0 Hubs, 0 DMs, 0 Radar,
 * and 0 Workbench items. Shows real live Pulse posts, Next Steps, People to Follow, and a quiet
 * project-team Hub creation card, with zero empty Hub/Workbench boxes and zero Public Hubs mixed
 * into Pulse.
 */
function NewcomerPulseHome({ personId }: { personId: string }) {
  const [posts, setPosts] = useState<HomePost[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [feedError, setFeedError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [builders, setBuilders] = useState<RailBuilder[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    setFeedLoading(true);
    setFeedError("");
    void homeApi
      .feed({ tab: "for-you" }, undefined, controller.signal)
      .then(page => {
        if (controller.signal.aborted) return;
        setPosts(page.items.slice(0, 8));
        setHasMore(!!page.next || page.items.length > 8);
        setFeedLoading(false);
      })
      .catch(cause => {
        if (controller.signal.aborted) return;
        setFeedError(cause instanceof Error ? cause.message : "Could not load Pulse posts.");
        setFeedLoading(false);
      });

    void homeApi
      .rail(controller.signal)
      .then(rail => {
        if (!controller.signal.aborted) {
          setBuilders(rail.builders.slice(0, 5));
        }
      })
      .catch(() => {
        // Optional social suggestions; ignore quietly if unavailable.
      });

    return () => controller.abort();
  }, [personId]);

  const updatePost = (updated: HomePost) =>
    setPosts(current =>
      current.map(item =>
        item.id === updated.id
          ? { ...item, ...updated, entryId: item.entryId, repostedBy: item.repostedBy }
          : item
      )
    );
  const removePost = (id: string) =>
    setPosts(current => current.filter(item => item.id !== id));

  return (
    <div className="alloy-page alloy-pane-page alloy-home-page alloy-home-newcomer">
      <PageTitle
        title="Studio Home"
        description="Live updates from builders on Pulse. Start a Project Hub whenever you team up."
      >
        <Link className="alloy-primary" to={alloyPath("/alloy/pulse")}>
          <Pulse size={16} aria-hidden="true" />
          Open Pulse
        </Link>
      </PageTitle>
      <div className="alloy-home-grid">
        <div className="alloy-home-main-col">
          <section className="alloy-section alloy-home-pulse-feed" aria-labelledby="alloy-home-pulse-title">
            <div className="alloy-section-title">
              <h2 id="alloy-home-pulse-title">Live on Pulse</h2>
              <Link to={alloyPath("/alloy/pulse")}>
                Full feed <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <ErrorNotice error={feedError} />
            {feedLoading && <Loading label="Loading Pulse…" />}
            {!feedLoading && !feedError && !posts.length && (
              <div className="alloy-home-pulse-empty">
                <p className="alloy-muted">No posts on Pulse yet. Share what you are making.</p>
                <Link className="alloy-secondary" to={alloyPath("/alloy/pulse")}>
                  Share on Pulse
                </Link>
              </div>
            )}
            {posts.length > 0 && (
              <div className="alloy-home-list alloy-home-pulse-list">
                {posts.map(post => (
                  <PostCard
                    key={post.entryId || post.id}
                    post={post}
                    onChange={updatePost}
                    onRemoved={removePost}
                  />
                ))}
              </div>
            )}
            {hasMore && (
              <div className="alloy-home-pulse-more">
                <Link className="alloy-secondary" to={alloyPath("/alloy/pulse")}>
                  Read more on Pulse
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            )}
          </section>
        </div>

        <aside className="alloy-home-side-col" aria-label="Getting Started and Builders">
          <NextSteps key={personId} dismissible mobileCollapsible />

          {builders.length > 0 && (
            <section className="alloy-section alloy-home-builders" aria-labelledby="alloy-home-builders-title">
              <div className="alloy-section-title">
                <h2 id="alloy-home-builders-title">People to Follow</h2>
                <Link to={alloyPath("/alloy/people")}>
                  <UserPlus size={15} aria-hidden="true" />
                  Directory
                </Link>
              </div>
              <ul className="alloy-home-builder-list">
                {builders.map(builder => (
                  <NewcomerBuilderRow key={builder.id} builder={builder} />
                ))}
              </ul>
            </section>
          )}

          <section className="alloy-section alloy-home-project-cta" aria-labelledby="alloy-home-project-cta-title">
            <div className="alloy-home-project-cta-head">
              <span className="alloy-home-work-icon" aria-hidden="true">
                <Stack size={18} />
              </span>
              <h2 id="alloy-home-project-cta-title">Working on an active project?</h2>
            </div>
            <p className="alloy-muted">
              Spin up a dedicated Hub with Rooms, a Kanban Board, and a visual Workbench for your team.
            </p>
            <Link className="alloy-secondary" to={alloyPath("/alloy/communities/new")}>
              <Plus size={15} aria-hidden="true" />
              Create a Hub
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}

export function HomeScreen() {
  const location = useLocation();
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
  const activeDms = recentConversations.filter(conversation => conversation.requestState !== "pending");
  const hubRooms = conversations.filter(conversation => !!conversation.communityId);
  const unreadRooms = hubRooms.filter(room => room.unread > 0);
  const activeRooms = (unreadRooms.length ? unreadRooms : hubRooms).slice(0, 5);
  const pending = conversations.filter(
    conversation => conversation.requestState === "pending" && conversation.requestBy !== person.id
  );
  const invitations = home?.conversationRequests || [];
  // Exclude ordinary non-pending DMs from Needs Attention so they are not duplicated with Recent Messages.
  const roomAlerts = conversations.flatMap(conversation =>
    conversation.communityId && conversation.alert && conversation.requestState !== "pending"
      ? [{ conversation, alert: conversation.alert }]
      : []
  );
  const attentionCount =
    (home?.requests.length || 0) +
    (home?.invites?.length || 0) +
    invitations.length +
    pending.length;
  const radarCount = attentionCount + roomAlerts.length;

  const requestedInvitation = invitations.find(
    invitation => location.hash === `#${encodeURIComponent(`alloy-request-${invitation.id}`)}`
  )?.id;
  useEffect(() => {
    if (loading || !requestedInvitation) return;
    const target = invitationRows.current.get(requestedInvitation);
    target?.scrollIntoView({ block: "start" });
    target?.focus({ preventScroll: true });
  }, [requestedInvitation, loading]);

  if (loading && !home) return <Loading page label="Opening Studio Home…" />;
  if (!home) return null;

  const isNewcomerColdStart =
    communities.length === 0 &&
    recentConversations.length === 0 &&
    radarCount === 0 &&
    artifacts.length === 0;

  if (isNewcomerColdStart) {
    return <NewcomerPulseHome personId={person.id} />;
  }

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
          {item.body && <span>{item.body}</span>}
        </span>
        {item.state !== "open" && <Status value={item.state} />}
        <span className="alloy-radar-open" aria-hidden="true">
          {item.kind === "review" ? "Review" : "View"}
          <ArrowRight size={14} />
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
          Conversation Invite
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
        <span className="alloy-radar-kind">Hub Invite</span>
        <span className="alloy-radar-copy">
          <strong>{invite.communityName || "Hub Invitation"}</strong>
        </span>
        <span className="alloy-radar-open" aria-hidden="true">
          Review
          <ArrowRight size={14} />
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
          DM Request
        </span>
        <ConversationAvatar conversation={conversation} />
        <span className="alloy-radar-copy">
          <strong>{conversation.peer?.name || conversation.subject}</strong>
          <span>{plainMessagePreview(conversation.lastMessage)}</span>
        </span>
        <span className="alloy-radar-open" aria-hidden="true">
          Review
          <ArrowRight size={14} />
        </span>
      </Link>
    )),
    ...roomAlerts.map(({ conversation, alert }) => (
      <Link
        key={`alert:${conversation.id}`}
        className="alloy-radar-row"
        to={alloyPath(`/alloy/messages/${conversation.id}?message=${encodeURIComponent(alert.id)}`)}
      >
        <span className="alloy-radar-kind">
          {communities.find(hub => hub.id === conversation.communityId)?.name || "Hub Room"}
        </span>
        <span className="alloy-radar-dot" />
        <span className="alloy-radar-copy">
          <strong>#{conversation.subject}</strong>
          <span>{plainMessagePreview(alert.body)}</span>
        </span>
        <span className="alloy-radar-open" aria-hidden="true">
          Jump
          <ArrowRight size={14} />
        </span>
      </Link>
    ))
  ];

  const showWorkbench = artifacts.length > 0 || communities.length > 0;
  const showRooms = activeRooms.length > 0 || communities.length > 0;

  return (
    <div className="alloy-page alloy-pane-page alloy-home-page">
      <PageTitle title="Studio Home">
        <div className="alloy-home-title-actions">
          <Link className="alloy-secondary" to={alloyPath("/alloy/pulse")}>
            <Pulse size={16} aria-hidden="true" />
            Pulse
          </Link>
          <Link className="alloy-primary" to={alloyPath("/alloy/messages/new")}>
            <Plus size={16} aria-hidden="true" />
            New Message
          </Link>
        </div>
      </PageTitle>
      <div className="alloy-pane-body alloy-home-body">
        <ErrorNotice
          error={action.error || activity.error || paging.error}
          retry={() => void activity.refresh()}
        />
        {activity.loading && !activity.data && <Loading label="Loading Activity…" />}
        <div className="alloy-home-grid">
          <div className="alloy-home-main-col">
            <section
              className={`alloy-section alloy-home-attention${!radarCount && !activity.loading && !activity.error ? " is-caught-up" : ""}`}
              data-empty={(!radarCount && !activity.loading && !activity.error) || undefined}
            >
              <div className="alloy-section-title">
                <h2>Needs Attention</h2>
                {radarCount > 0 && (
                  <span className="alloy-count" aria-label={`${radarCount} items`}>
                    {radarCount}
                  </span>
                )}
                {!radarCount && !activity.loading && !activity.error && (
                  <span className="alloy-home-caught-up">
                    <CheckCircle size={15} weight="fill" aria-hidden="true" />
                    All caught up
                  </span>
                )}
                {radarRows.length > 4 && (
                  <button
                    type="button"
                    className="alloy-text-action"
                    aria-expanded={allRadar}
                    aria-controls="alloy-home-radar"
                    onClick={() => setAllRadar(value => !value)}
                  >
                    {allRadar ? "Show less" : `View all (${radarRows.length})`}
                  </button>
                )}
                {radarCount > 0 && (
                  <Link to={alloyPath("/alloy/messages?tab=attention")}>
                    Attention <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                )}
              </div>
              {radarCount > 0 && (
                <div className="alloy-radar-list" id="alloy-home-radar">
                  {radarRows.slice(0, allRadar ? undefined : 4)}
                </div>
              )}
              {activity.data?.next && (
                <button
                  type="button"
                  className="alloy-secondary"
                  disabled={paging.pending}
                  onClick={() => void paging.run(loadMore)}
                >
                  Load More Activity
                </button>
              )}
            </section>

            {showWorkbench && (
              <section className="alloy-section alloy-home-work" aria-labelledby="alloy-home-work-title">
                <div className="alloy-section-title">
                  <h2 id="alloy-home-work-title">Workbench Reviews</h2>
                  {artifacts.length > 0 && (
                    <span className="alloy-count">{artifacts.length}</span>
                  )}
                </div>
                {artifacts.length > 0 ? (
                  <div className="alloy-home-work-grid">
                    {artifacts.slice(0, 4).map(artifact => {
                      const { Icon, label } = artifactKindMeta(artifact.kind);
                      const roomLabel =
                        artifact.roomName ||
                        conversations.find(c => c.id === artifact.conversationId)?.subject ||
                        "Workbench";
                      const notes = artifact.observationCount ?? 0;
                      return (
                        <Link
                          className="alloy-home-work-card"
                          to={alloyPath(
                            `/alloy/messages/${encodeURIComponent(artifact.conversationId)}?artifact=${encodeURIComponent(artifact.id)}`
                          )}
                          key={artifact.id}
                        >
                          <div className="alloy-home-work-thumb">
                            {artifact.previewMediaId ? (
                              <ResponsiveMedia
                                mediaId={artifact.previewMediaId}
                                alt={artifact.title}
                                sizes="(max-width: 719px) 100vw, 380px"
                              />
                            ) : (
                              <div className="alloy-home-work-fallback" aria-hidden="true">
                                <Icon size={24} />
                                <span>{label}</span>
                              </div>
                            )}
                            {artifact.accepted && (
                              <span className="alloy-home-work-accepted">
                                <CheckCircle size={13} weight="fill" aria-hidden="true" />
                                Accepted
                              </span>
                            )}
                          </div>
                          <div className="alloy-home-work-meta">
                            <h3>{artifact.title}</h3>
                            <p>
                              <span>{roomLabel}</span>
                              <span>· v{artifact.latestVersion}</span>
                              {notes > 0 && (
                                <span>
                                  · {notes} {notes === 1 ? "note" : "notes"}
                                </span>
                              )}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <p className="alloy-muted">
                    Workbench contributions shared across your Hubs will appear here.
                  </p>
                )}
              </section>
            )}

            {showRooms && (
              <section
                className="alloy-section alloy-home-rooms"
                data-empty={!activeRooms.length || undefined}
                aria-labelledby="alloy-home-rooms-title"
              >
                <div className="alloy-section-title">
                  <h2 id="alloy-home-rooms-title">
                    {unreadRooms.length ? "Unread Hub Rooms" : "Active Hub Rooms"}
                  </h2>
                </div>
                {activeRooms.length > 0 ? (
                  <div className="alloy-home-room-list">
                    {activeRooms.map(room => {
                      const hub = communities.find(c => c.id === room.communityId);
                      const hubName = hub?.name || "Hub";
                      const preview = plainMessagePreview(room.lastMessage);
                      const time = shortTime(room.lastMessageAt || room.updatedAt);
                      return (
                        <Link
                          key={room.id}
                          className="alloy-home-room-row"
                          to={alloyPath(`/alloy/messages/${encodeURIComponent(room.id)}`)}
                        >
                          <span className="alloy-home-room-monogram" aria-hidden="true">
                            {hubMonogram(hubName)}
                          </span>
                          <span className="alloy-home-room-copy">
                            <span className="alloy-home-room-heading">
                              <strong>
                                <Hash size={14} aria-hidden="true" />
                                {room.subject}
                              </strong>
                              <span className="alloy-home-room-hub">{hubName}</span>
                            </span>
                            <span className="alloy-home-room-preview">
                              {preview || "Open room to view recent activity."}
                            </span>
                          </span>
                          <span className="alloy-home-room-meta">
                            {time && <time dateTime={room.lastMessageAt || room.updatedAt}>{time}</time>}
                            {room.unread > 0 && (
                              <span className="alloy-sidebar-unread" aria-label={`${room.unread} unread`}>
                                {room.unread > 99 ? "99+" : room.unread}
                              </span>
                            )}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <p className="alloy-muted">Rooms in your active Hubs will appear here.</p>
                )}
              </section>
            )}
          </div>

          <aside className="alloy-home-side-col" aria-label="Your Hubs and Recent Messages">
            {communities.length > 0 && (
              <section className="alloy-section alloy-home-hubs" aria-labelledby="alloy-home-hubs-title">
                <div className="alloy-section-title">
                  <h2 id="alloy-home-hubs-title">Your Project Hubs</h2>
                  <Link to={alloyPath("/alloy/communities/new")}>
                    <Plus size={14} aria-hidden="true" />
                    New Hub
                  </Link>
                </div>
                <ul className="alloy-home-hub-list">
                  {communities.map(hub => {
                    const encoded = encodeURIComponent(hub.id);
                    return (
                      <li className="alloy-home-hub-item" key={hub.id}>
                        <div className="alloy-home-hub-top">
                          <Link
                            className="alloy-home-hub-link"
                            to={alloyPath(`/alloy/communities/${encoded}`)}
                          >
                            <span className="alloy-home-room-monogram" aria-hidden="true">
                              {hubMonogram(hub.name)}
                            </span>
                            <span className="alloy-home-hub-copy">
                              <strong>{hub.name}</strong>
                              {typeof hub.memberCount === "number" && (
                                <small>
                                  {hub.memberCount}{" "}
                                  {hub.memberCount === 1 ? "member" : "members"}
                                </small>
                              )}
                            </span>
                          </Link>
                          {!!hub.unread && (
                            <span className="alloy-sidebar-unread" aria-label={`${hub.unread} unread`}>
                              {hub.unread > 99 ? "99+" : hub.unread}
                            </span>
                          )}
                        </div>
                        <nav className="alloy-home-hub-links" aria-label={`${hub.name} shortcuts`}>
                          <Link to={alloyPath(`/alloy/communities/${encoded}`)}>Briefing</Link>
                          <span aria-hidden="true">·</span>
                          <Link to={alloyPath(`/alloy/communities/${encoded}?view=board`)}>
                            Board
                          </Link>
                          <span aria-hidden="true">·</span>
                          <Link to={alloyPath(`/alloy/communities/${encoded}?view=work`)}>
                            Work
                          </Link>
                        </nav>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            <section
              className="alloy-section alloy-home-recent"
              aria-labelledby="alloy-home-recent-title"
            >
              <div className="alloy-section-title">
                <h2 id="alloy-home-recent-title">Recent Messages</h2>
                <Link to={alloyPath("/alloy/messages")} aria-label="Open Inbox">
                  Open Inbox <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
              <div className="alloy-home-conversation-list">
                {activeDms.slice(0, 3).map(conversation => (
                  <ConversationRow key={conversation.id} conversation={conversation} />
                ))}
                {!activeDms.length && (
                  <p className="alloy-muted">
                    No direct messages yet.{" "}
                    <Link to={alloyPath("/alloy/messages/new")}>Start a message</Link>
                  </p>
                )}
              </div>
            </section>

            <NextSteps key={person.id} dismissible mobileCollapsible />
          </aside>
        </div>
      </div>
    </div>
  );
}
