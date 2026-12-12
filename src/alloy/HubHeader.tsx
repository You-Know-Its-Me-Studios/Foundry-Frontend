import { useEffect, useState, type JSX } from "react";
import { useLocation } from "react-router-dom";
import {
  CaretDown,
  ChatCircle,
  Compass,
  Cube,
  FileText,
  Flask,
  GearSix,
  Kanban,
  LockSimple,
  Notebook,
  Plus,
  Pulse,
  Sparkle,
  UsersThree,
  WarningCircle
} from "@/components/icons";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { alloyPath, foundryUrl } from "../domain/origins";
import { ActionPopover } from "./ActionPopover";
import { alloyApi, type Community } from "./api";
import { boardApi, lockingColumns } from "./boardApi";
import { ContextPackDialog } from "./Hive";
import { useAlloy, useResource } from "./state";
import { CommunityArtwork, spaceTypeLabel } from "./ui";
import "./hubs.css";

export type HubTab = "briefing" | "rooms" | "board" | "workbench" | "settings";

export interface HubHeaderProps {
  community: Community;
  communities: Community[];
  activeTab: HubTab;
  roomsUnread: number;
  defaultRoomId?: string;
  canManage: boolean;
}

function hubMonogram(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "HB";
  return words.length === 1
    ? words[0].slice(0, 2).toUpperCase()
    : `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function hubTypeLabel(template?: string) {
  return template === "project" ? "Team Hub" : spaceTypeLabel(template);
}

const DEFAULT_BOARD_QUERY = { q: "", archived: "false" };
const DEFAULT_BOARD_KEY = JSON.stringify(DEFAULT_BOARD_QUERY);

export function HubHeader({
  community,
  communities,
  activeTab,
  roomsUnread,
  defaultRoomId,
  canManage
}: HubHeaderProps): JSX.Element {
  const { home } = useAlloy();
  const location = useLocation();
  const navigate = useNavigate();
  const [switcherAnchor, setSwitcherAnchor] = useState<HTMLButtonElement | null>(null);
  const [packOpen, setPackOpen] = useState(false);
  const [resolvingRoom, setResolvingRoom] = useState(false);

  useEffect(() => {
    setSwitcherAnchor(null);
  }, [location.key, community.id]);

  const isJoined = community.joined !== false;
  const fallbackRoomId = home?.conversations.find(
    conversation => conversation.communityId === community.id && conversation.kind === "room"
  )?.id;
  const immediateRoomId = defaultRoomId || fallbackRoomId;

  const firstRoom = useResource(
    signal => alloyApi.navigation("rooms", { communityId: community.id }, signal),
    `hub-header-rooms:${community.id}`,
    { enabled: isJoined && !immediateRoomId, hubId: community.id }
  );
  const resolvedRoomId = immediateRoomId || firstRoom.data?.conversations[0]?.id;

  // Shares the exact default board cache key with HubBoard so opening Board gets an instant cache hit.
  const boardState = useResource(
    signal => boardApi.list(community.id, DEFAULT_BOARD_QUERY, signal),
    `board:${community.id}:${DEFAULT_BOARD_KEY}`,
    { enabled: isJoined, hubId: community.id }
  );
  const activeLockedTasks = lockingColumns.flatMap(column =>
    (boardState.data?.columns[column]?.items || []).filter(
      task => !task.archivedAt && (task.scopePaths?.length ?? 0) > 0
    )
  );
  const lockCount = activeLockedTasks.length;
  const conflictCount = activeLockedTasks.filter(
    task => (task.scopeConflicts?.length ?? 0) > 0
  ).length;

  const choices = [
    ...new Map(
      [...communities, ...(isJoined ? [community] : [])].map(hub => [hub.id, hub])
    ).values()
  ];

  const encodedId = encodeURIComponent(community.id);
  const briefingHref = alloyPath(`/alloy/communities/${encodedId}`);
  const boardHref = alloyPath(`/alloy/communities/${encodedId}?view=board`);
  const workbenchHref = alloyPath(`/alloy/communities/${encodedId}?view=work`);
  const locksHref = alloyPath(`/alloy/communities/${encodedId}?view=board&locked=yes`);
  const settingsHref = alloyPath(
    community.permissions?.owner
      ? `/alloy/communities/${encodedId}/settings`
      : canManage
        ? community.permissions?.manageMembers
          ? `/alloy/communities/${encodedId}/settings/members`
          : community.permissions?.manageInvites
            ? `/alloy/communities/${encodedId}/settings/invitations`
            : community.permissions?.manageRooms
              ? `/alloy/communities/${encodedId}/settings/rooms`
              : `/alloy/communities/${encodedId}/settings`
        : `/alloy/communities/${encodedId}/settings/members`
  );

  async function openRoomsFallback() {
    if (resolvingRoom) return;
    setResolvingRoom(true);
    try {
      const page = await alloyApi.navigation("rooms", { communityId: community.id });
      const room = page.conversations[0];
      if (room) {
        navigate(alloyPath(`/alloy/messages/${encodeURIComponent(room.id)}`));
      } else if (canManage) {
        navigate(alloyPath(`/alloy/communities/${encodedId}/settings/rooms`));
      } else {
        navigate(briefingHref);
      }
    } catch {
      navigate(briefingHref);
    } finally {
      setResolvingRoom(false);
    }
  }

  return (
    <header className="alloy-hub-header" aria-label={`${community.name} Hub Navigation`}>
      <div className="alloy-hub-header-identity">
        <button
          type="button"
          className="alloy-hub-header-switcher"
          aria-label={`Switch Hub: ${community.name}`}
          aria-haspopup="menu"
          aria-expanded={!!switcherAnchor}
          onClick={event => {
            const trigger = event.currentTarget;
            setSwitcherAnchor(current => (current ? null : trigger));
          }}
          onKeyDown={event => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setSwitcherAnchor(event.currentTarget);
            }
          }}
        >
          <span className="alloy-hub-header-monogram" aria-hidden="true">
            {community.artworkMediaId ? (
              <CommunityArtwork mediaId={community.artworkMediaId} name={community.name} />
            ) : (
              hubMonogram(community.name)
            )}
          </span>
          <span className="alloy-hub-header-name">{community.name}</span>
          <CaretDown size={14} aria-hidden="true" />
        </button>
        <ActionPopover
          anchor={switcherAnchor}
          title="Your Hubs"
          close={() => setSwitcherAnchor(null)}
          menu
          placement="auto"
          width={300}
          className="alloy-hub-menu"
          topLayer
        >
          <h2>Your Hubs</h2>
          <nav aria-label="Switch Hub">
            {choices.map(hub => (
              <Link
                key={hub.id}
                role="menuitem"
                tabIndex={-1}
                to={alloyPath(`/alloy/communities/${encodeURIComponent(hub.id)}`)}
                aria-current={hub.id === community.id ? "page" : undefined}
                onClick={() => setSwitcherAnchor(null)}
              >
                <span className="alloy-hub-menu-item-info">
                  <strong>{hub.name}</strong>
                  <small>{hubTypeLabel(hub.template)}</small>
                </span>
                {!!hub.unread && (
                  <span className="alloy-hub-unread" aria-label={`${hub.unread} Unread`}>
                    {hub.unread > 99 ? "99+" : hub.unread}
                  </span>
                )}
              </Link>
            ))}
          </nav>
          {!choices.length && <p className="alloy-muted">No Joined Hubs</p>}
          <div className="alloy-hub-menu-actions">
            <Link
              role="menuitem"
              tabIndex={-1}
              to={alloyPath("/alloy/communities")}
              onClick={() => setSwitcherAnchor(null)}
            >
              <Compass size={16} />
              Explore Hubs
            </Link>
            <Link
              role="menuitem"
              tabIndex={-1}
              to={alloyPath("/alloy/communities/new")}
              onClick={() => setSwitcherAnchor(null)}
            >
              <Plus size={16} />
              Create a Hub
            </Link>
          </div>
        </ActionPopover>
      </div>

      <nav className="alloy-hub-header-tabs" aria-label="Hub Workspace">
        <Link
          className={`alloy-hub-header-tab${activeTab === "briefing" ? " is-active" : ""}`}
          aria-current={activeTab === "briefing" ? "page" : undefined}
          to={briefingHref}
        >
          <Notebook size={15} aria-hidden="true" />
          <span className="alloy-hub-tab-full">Briefing</span>
          <span className="alloy-hub-tab-short" aria-hidden="true">
            Brief
          </span>
        </Link>

        {resolvedRoomId ? (
          <Link
            className={`alloy-hub-header-tab${activeTab === "rooms" ? " is-active" : ""}`}
            aria-current={activeTab === "rooms" ? "page" : undefined}
            to={alloyPath(`/alloy/messages/${encodeURIComponent(resolvedRoomId)}`)}
          >
            <ChatCircle size={15} aria-hidden="true" />
            <span>Rooms</span>
            {roomsUnread > 0 && (
              <span className="alloy-hub-header-badge" aria-label={`${roomsUnread} Unread`}>
                {roomsUnread > 99 ? "99+" : roomsUnread}
              </span>
            )}
          </Link>
        ) : (
          <button
            type="button"
            className={`alloy-hub-header-tab${activeTab === "rooms" ? " is-active" : ""}`}
            aria-current={activeTab === "rooms" ? "page" : undefined}
            disabled={resolvingRoom}
            onClick={() => void openRoomsFallback()}
          >
            <ChatCircle size={15} aria-hidden="true" />
            <span>Rooms</span>
            {roomsUnread > 0 && (
              <span className="alloy-hub-header-badge" aria-label={`${roomsUnread} Unread`}>
                {roomsUnread > 99 ? "99+" : roomsUnread}
              </span>
            )}
          </button>
        )}

        <Link
          className={`alloy-hub-header-tab${activeTab === "board" ? " is-active" : ""}`}
          aria-current={activeTab === "board" ? "page" : undefined}
          to={boardHref}
        >
          <Kanban size={15} aria-hidden="true" />
          <span>Board</span>
        </Link>

        <Link
          className={`alloy-hub-header-tab${activeTab === "workbench" ? " is-active" : ""}`}
          aria-current={activeTab === "workbench" ? "page" : undefined}
          to={workbenchHref}
        >
          <Cube size={15} aria-hidden="true" />
          <span className="alloy-hub-tab-full">Workbench</span>
          <span className="alloy-hub-tab-short" aria-hidden="true">
            Work
          </span>
        </Link>

        <Link className="alloy-hub-header-tab" to={alloyPath("/alloy/pulse")}>
          <Pulse size={15} aria-hidden="true" />
          <span>Pulse</span>
        </Link>

        <Link className="alloy-hub-header-tab" to={alloyPath("/alloy/amity")}>
          <Sparkle size={15} aria-hidden="true" />
          <span className="alloy-hub-tab-full">Amity AI</span>
          <span className="alloy-hub-tab-short" aria-hidden="true">
            Amity
          </span>
        </Link>
      </nav>

      <div className="alloy-hub-header-actions">
        {lockCount > 0 && (
          <Link
            className={`alloy-hub-header-locks${conflictCount > 0 ? " has-conflict" : ""}`}
            to={locksHref}
            data-tooltip={
              conflictCount > 0
                ? `${lockCount} active scope ${lockCount === 1 ? "lock" : "locks"}, ${conflictCount} overlapping`
                : `${lockCount} active file scope ${lockCount === 1 ? "lock" : "locks"}`
            }
            aria-label={`${lockCount} Active Scope ${lockCount === 1 ? "Lock" : "Locks"}${conflictCount > 0 ? `, ${conflictCount} Overlapping` : ""}`}
          >
            {conflictCount > 0 ? (
              <WarningCircle size={14} weight="fill" aria-hidden="true" />
            ) : (
              <LockSimple size={14} aria-hidden="true" />
            )}
            <span>
              {lockCount}
              <span className="alloy-hub-header-locks-word">
                {" "}
                {lockCount === 1 ? "Lock" : "Locks"}
              </span>
            </span>
          </Link>
        )}

        {isJoined && (
          <Link
            className="alloy-secondary alloy-hub-header-test"
            to={foundryUrl(`/testing/new?hubId=${encodedId}`)}
            aria-label="Send Build to Testers"
            data-tooltip="Post a build from this Hub to the 0%-fee Tester Suite"
          >
            <Flask size={15} aria-hidden="true" />
            <span className="alloy-hub-header-ctx-full">Send Build to Testers</span>
            <span className="alloy-hub-header-ctx-short" aria-hidden="true">
              Test
            </span>
          </Link>
        )}

        {isJoined && (
          <button
            type="button"
            className="alloy-secondary alloy-hub-header-ctx"
            aria-label="Open Agent Context / MCP"
            data-tooltip="HIVE_CONTEXT.md, TASK.md, AI Handoffs, and MCP"
            onClick={() => setPackOpen(true)}
          >
            <FileText size={15} aria-hidden="true" />
            <span className="alloy-hub-header-ctx-full">Agent Context / MCP</span>
            <span className="alloy-hub-header-ctx-short" aria-hidden="true">
              MCP
            </span>
          </button>
        )}

        {isJoined && (
          <Link
            className={`alloy-icon alloy-hub-header-settings${activeTab === "settings" ? " is-active" : ""}`}
            aria-current={activeTab === "settings" ? "page" : undefined}
            aria-label={canManage ? "Hub Settings" : "Hub Members"}
            data-tooltip={canManage ? "Hub Settings" : "Hub Members"}
            to={settingsHref}
          >
            {canManage ? <GearSix size={18} /> : <UsersThree size={18} />}
          </Link>
        )}
      </div>

      {packOpen && <ContextPackDialog hubId={community.id} close={() => setPackOpen(false)} />}
    </header>
  );
}
