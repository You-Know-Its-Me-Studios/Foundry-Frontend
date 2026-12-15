import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { File, Hash, Plus } from "@/components/icons";
import { openAmityWidget } from "../../amity/amityWidgetStore";
import { usePerson } from "../../app/state";
import { Link, Navigate } from "../../components/ApplicationNavigation";
import { InlineLoader } from "../../components/loading/Loaders";
import { alloyPath } from "../../domain/origins";
import { alloyApi, type Artifact, type Conversation, type ConversationSection } from "../api";
import { RequestCard } from "../ConversationPanels";
import { RoomSidebar, useMedia, useRoomSidebar } from "../RoomSidebar";
import { useAction, useAlloy, useConversationDetail, useResource } from "../state";
import { AMITY_AVATAR, ErrorNotice, Loading } from "../ui";

const artifactKindLabel: Record<Artifact["kind"], string> = {
  image: "Image",
  audio: "Audio",
  video: "Video",
  code: "Code",
  text: "Text",
  model: "3D Model",
  file: "File",
  build: "Playable Build"
};

export function RedirectAmityConversation() {
  useEffect(() => {
    openAmityWidget();
  }, []);
  return <Navigate replace to={alloyPath("/alloy")} />;
}

/** Shared Hub room directory for the desktop 220px Room Picker rail and mobile Room Picker sheet. */
export function useHubRooms(communityId: string | undefined, activeRoom?: Conversation) {
  const { home, routeContext, loadPage } = useAlloy();
  const person = usePerson()!;
  const paging = useAction();
  const requested = useRef(new Set<string>());
  useEffect(() => {
    if (!communityId || typeof loadPage !== "function") return;
    if (Object.hasOwn(home?.pages || {}, `rooms:${communityId}`)) return;
    if (requested.current.has(communityId)) return;
    requested.current.add(communityId);
    void Promise.resolve(loadPage("rooms", communityId)).catch(() => {
      requested.current.delete(communityId);
    });
  }, [communityId, home?.pages, loadPage]);
  const rooms = useMemo(() => {
    if (!communityId) return [];
    const list = (home?.conversations || []).filter(
      item => item.kind === "room" && item.communityId === communityId
    );
    if (
      activeRoom &&
      activeRoom.communityId === communityId &&
      !list.some(item => item.id === activeRoom.id)
    ) {
      return [activeRoom, ...list];
    }
    return list;
  }, [home?.conversations, communityId, activeRoom]);
  const community = communityId
    ? home?.communities.find(hub => hub.id === communityId) ||
      (routeContext?.community?.id === communityId ? routeContext.community : undefined)
    : undefined;
  const canManageRooms =
    !!community?.permissions?.manageRooms ||
    !!activeRoom?.permissions?.manageRooms ||
    (!!community && community.ownerId === person.id);
  const nextPage = communityId ? home?.pages?.[`rooms:${communityId}`] : undefined;
  const loadMoreRooms = () => {
    if (!communityId || !nextPage || typeof loadPage !== "function") return;
    void paging.run(() => Promise.resolve(loadPage("rooms", communityId, nextPage)));
  };
  return { rooms, community, canManageRooms, nextPage, paging, loadMoreRooms };
}

/** Dedicated 220px Room List rail shown on desktop beside Hub Rooms (zero Hub tab duplication). */
export function HubRoomRailHost({ id }: { id: string }) {
  const compactViewport = useMedia("(max-width: 767px)");
  const { home, routeContext } = useAlloy();
  const detail = useConversationDetail(id);
  const activeRoom =
    detail.data?.conversation ||
    home?.conversations.find(conversation => conversation.id === id) ||
    (routeContext?.conversation?.id === id ? routeContext.conversation : undefined);
  if (compactViewport || !activeRoom || activeRoom.kind !== "room" || !activeRoom.communityId)
    return null;
  return <HubRoomRail communityId={activeRoom.communityId} activeRoom={activeRoom} />;
}

export function HubRoomRail({
  communityId,
  activeRoom
}: {
  communityId: string;
  activeRoom: Conversation;
}) {
  const { rooms, canManageRooms, nextPage, paging, loadMoreRooms } = useHubRooms(
    communityId,
    activeRoom
  );
  return (
    <aside className="alloy-hub-rooms-rail" aria-label="Hub Rooms">
      <header className="alloy-hub-rooms-head">
        <h2>Rooms</h2>
        <span className="alloy-hub-rooms-count">{rooms.length}</span>
      </header>
      <nav className="alloy-hub-rooms-list" aria-label="Hub Rooms">
        {rooms.map(room => {
          const active = room.id === activeRoom.id;
          return (
            <Link
              key={room.id}
              to={alloyPath(`/alloy/messages/${encodeURIComponent(room.id)}`)}
              className={`alloy-hub-room-item${active ? " active" : ""}${room.unread > 0 ? " has-unread" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              <Hash size={15} aria-hidden="true" />
              <span className="alloy-hub-room-name">{room.subject}</span>
              {room.amityEnabled && (
                <img
                  src={AMITY_AVATAR}
                  className="alloy-room-amity"
                  width={14}
                  height={14}
                  alt="Amity AI Enabled"
                />
              )}
              {room.unread > 0 && (
                <span className="alloy-hub-room-unread" aria-label={`${room.unread} Unread`}>
                  {room.unread > 99 ? "99+" : room.unread}
                </span>
              )}
            </Link>
          );
        })}
        {paging.pending && (
          <p className="alloy-hub-rooms-status">
            <InlineLoader status label="Loading Rooms…" />
          </p>
        )}
        {nextPage && (
          <button
            type="button"
            className="alloy-hub-rooms-more"
            disabled={paging.pending}
            onClick={loadMoreRooms}
          >
            More Rooms
          </button>
        )}
        <ErrorNotice error={paging.error} />
      </nav>
      {canManageRooms && (
        <div className="alloy-hub-rooms-foot">
          <Link
            className="alloy-hub-rooms-new"
            to={alloyPath(`/alloy/communities/${encodeURIComponent(communityId)}/settings/rooms`)}
          >
            <Plus size={15} aria-hidden="true" />
            <span>New Room</span>
          </Link>
        </div>
      )}
    </aside>
  );
}

/** Reads the same retained conversation detail as the timeline; no second request. */
export function RoomSidebarHost({
  id,
  renderThread
}: {
  id: string;
  renderThread: (thread: string) => ReactNode;
}) {
  const state = useConversationDetail(id);
  const [params] = useSearchParams();
  const thread = params.get("thread");
  if (!state.data) return null;
  return (
    <RoomSidebar
      conversation={state.data.conversation}
      members={state.data.members}
      thread={thread ? renderThread(thread) : undefined}
      workbench={<RailWorkbench conversation={state.data.conversation} />}
    />
  );
}

/** The Workbench tab: this conversation's Contributions and Work Requests beside the chat. */
export function RailWorkbench({ conversation }: { conversation: Conversation }) {
  const person = usePerson()!,
    sidebar = useRoomSidebar(),
    [params, setParams] = useSearchParams();
  const add = useRef<HTMLButtonElement>(null);
  const work = useResource<ConversationSection>(
    signal => alloyApi.conversationSection(conversation.id, "work", undefined, signal),
    `room-section:${conversation.id}:work`,
    { roomId: conversation.id, hubId: conversation.communityId }
  );
  const more = useAction();
  const artifacts = work.data?.artifacts || [],
    requests = work.data?.requests || [];
  const next = work.data?.next;
  const canSend = conversation.permissions?.send !== false;
  return (
    <div className="alloy-rail-work" aria-busy={work.loading || undefined}>
      {canSend && (
        <button
          ref={add}
          type="button"
          className="alloy-secondary alloy-rail-work-add"
          onClick={() => add.current && sidebar?.share.current?.(add.current)}
        >
          <Plus size={16} />
          Add to Workbench
        </button>
      )}
      <ErrorNotice error={work.error || more.error} retry={() => void work.refresh()} />
      {work.loading && !work.data ? (
        <Loading label="Opening Workbench…" />
      ) : (
        <>
          {artifacts.length > 0 ? (
            <ul className="alloy-rail-work-list" aria-label="Contributions">
              {artifacts.map(artifact => (
                <li key={artifact.id}>
                  <button
                    type="button"
                    onClick={() => {
                      const query = new URLSearchParams(params);
                      query.set("artifact", artifact.id);
                      setParams(query);
                    }}
                  >
                    <File size={18} aria-hidden="true" />
                    <span>
                      <strong>{artifact.title}</strong>
                      <small>
                        {artifactKindLabel[artifact.kind]} · Iteration {artifact.latestVersion}
                      </small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            !work.error && <p className="alloy-sidebar-empty">No Contributions Yet</p>
          )}
          {requests.length > 0 && (
            <section className="alloy-room-requests">
              <h3>Work Requests · {requests.length}</h3>
              <div className="alloy-request-list">
                {requests.map(item => (
                  <RequestCard
                    key={item.id}
                    item={item}
                    refresh={() => work.refresh()}
                    canManage={conversation.permissions?.owner || item.authorId === person.id}
                  />
                ))}
              </div>
            </section>
          )}
          {next && (
            <button
              type="button"
              className="alloy-secondary"
              disabled={more.pending}
              onClick={() =>
                void more.run(() =>
                  work.loadMore(
                    signal => alloyApi.conversationSection(conversation.id, "work", next, signal),
                    (previous, page) => ({
                      ...page,
                      artifacts: [
                        ...new Map(
                          [...(previous?.artifacts || []), ...(page.artifacts || [])].map(item => [
                            item.id,
                            item
                          ])
                        ).values()
                      ],
                      requests: [
                        ...new Map(
                          [...(previous?.requests || []), ...(page.requests || [])].map(item => [
                            item.id,
                            item
                          ])
                        ).values()
                      ]
                    })
                  )
                )
              }
            >
              {more.pending ? "Loading…" : "More Contributions and Requests"}
            </button>
          )}
        </>
      )}
    </div>
  );
}
