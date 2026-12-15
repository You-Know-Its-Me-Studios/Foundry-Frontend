import type { FormEvent, RefObject } from "react";
import { createPortal } from "react-dom";
import {
  Anchor,
  ArrowLeft,
  CaretDown,
  ChatCircle,
  Check,
  CheckSquare,
  Copy,
  DotsThree,
  FolderOpen,
  Hash,
  MagnifyingGlass,
  Plus,
  UsersThree,
  X
} from "@/components/icons";
import { Link } from "../../components/ApplicationNavigation";
import { alloyPath } from "../../domain/origins";
import { ActionPopover } from "../ActionPopover";
import type { Conversation } from "../api";
import type { RoomSidebarView, useRoomSidebar } from "../RoomSidebar";
import { AMITY_AVATAR, ConversationAvatar } from "../ui";
import type { ComposePopoverState } from "./useConversationController";
import type { ConversationPanel } from "./useConversationData";

interface ConversationHeaderProps {
  conversation: Conversation;
  threadOnly: boolean;
  thread?: string;
  isHubRoom: boolean;
  compactViewport: boolean;
  support: boolean;
  amity: boolean;
  displayTitle: string;
  backTo: string;
  backLabel: string;
  memberCount: number | undefined;
  anchorCount: number;
  workbenchCount: number;
  sidebar: ReturnType<typeof useRoomSidebar>;
  railHas: (view: RoomSidebarView) => boolean;
  setPanel: (value: ConversationPanel) => void;
  mobileToolbarSlot: HTMLElement | null;
  headerActions: RefObject<HTMLButtonElement | null>;
  searchInput: RefObject<HTMLInputElement | null>;
  headerMenu: HTMLButtonElement | null;
  setHeaderMenu: React.Dispatch<React.SetStateAction<HTMLButtonElement | null>>;
  setComposePopover: React.Dispatch<React.SetStateAction<ComposePopoverState>>;
  setComposerMenu: React.Dispatch<React.SetStateAction<HTMLButtonElement | null>>;
  setEmojiAnchor: React.Dispatch<React.SetStateAction<HTMLButtonElement | null>>;
  roomPickerAnchor: HTMLButtonElement | null;
  setRoomPickerAnchor: React.Dispatch<React.SetStateAction<HTMLButtonElement | null>>;
  searchOpen: boolean;
  setSearchOpen: React.Dispatch<React.SetStateAction<boolean>>;
  search: string;
  setSearch: (value: string) => void;
  searchPending: boolean;
  onSearchSubmit: (event: FormEvent) => void;
  linkCopied: boolean;
  onCopyConversationLink: () => Promise<void>;
  setThreadDraft: (draft: "decision" | "tasks" | undefined) => void;
  hubRooms: Conversation[];
  canManageRooms: boolean;
  nextRoomPage?: string;
  roomPagingPending: boolean;
  loadMoreRooms: () => void;
}

export function ConversationHeader({
  conversation,
  threadOnly,
  thread,
  isHubRoom,
  compactViewport,
  support,
  amity,
  displayTitle,
  backTo,
  backLabel,
  memberCount,
  anchorCount,
  workbenchCount,
  sidebar,
  railHas,
  setPanel,
  mobileToolbarSlot,
  headerActions,
  searchInput,
  headerMenu,
  setHeaderMenu,
  setComposePopover,
  setComposerMenu,
  setEmojiAnchor,
  roomPickerAnchor,
  setRoomPickerAnchor,
  searchOpen,
  setSearchOpen,
  search,
  setSearch,
  searchPending,
  onSearchSubmit,
  linkCopied,
  onCopyConversationLink,
  setThreadDraft,
  hubRooms,
  canManageRooms,
  nextRoomPage,
  roomPagingPending,
  loadMoreRooms
}: ConversationHeaderProps) {
  const toggleSearch = () => setSearchOpen(value => !value);
  const searchButton = (
    <button
      type="button"
      className="alloy-icon"
      aria-label="Search This Conversation"
      aria-expanded={searchOpen}
      aria-controls={searchOpen ? "alloy-conversation-search" : undefined}
      data-tooltip="Search"
      onClick={toggleSearch}
    >
      <MagnifyingGlass size={16} />
    </button>
  );
  const moreToolsButton = (
    <button
      ref={headerActions}
      type="button"
      className="alloy-icon alloy-chat-more"
      aria-label="Conversation Tools"
      data-tooltip="Conversation Tools"
      aria-haspopup="menu"
      aria-expanded={!!headerMenu}
      onClick={event => {
        const anchor = event.currentTarget;
        setComposePopover(null);
        setComposerMenu(null);
        setEmojiAnchor(null);
        setRoomPickerAnchor(null);
        setHeaderMenu(current => (current ? null : anchor));
      }}
    >
      <DotsThree size={18} />
    </button>
  );

  return (
    <>
      {mobileToolbarSlot &&
        createPortal(
          <>
            {searchButton}
            {moreToolsButton}
          </>,
          mobileToolbarSlot
        )}
      <header className="alloy-conversation-heading">
        {threadOnly ? (
          <div className="alloy-thread-heading">
            {/* The context rail around the thread names it and closes it. */}
            <div className="alloy-thread-heading-top">
              <p className="alloy-channel-description">
                {conversation.kind === "room" ? "#" : ""}
                {conversation.subject}
              </p>
              {conversation.kind === "room" && thread && (
                <button
                  type="button"
                  className="alloy-icon alloy-thread-copy"
                  aria-label={linkCopied ? "Link copied" : "Copy link"}
                  data-tooltip={linkCopied ? "Link copied" : "Copy link"}
                  onClick={() => void onCopyConversationLink()}
                >
                  {linkCopied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                </button>
              )}
            </div>
            {conversation.kind === "room" && thread && (
              <div className="alloy-thread-actions" role="group" aria-label="Thread Actions">
                <button
                  type="button"
                  className="alloy-secondary alloy-thread-action"
                  onClick={() => setThreadDraft("decision")}
                >
                  <Anchor size={14} aria-hidden="true" />
                  <span>Save Decision Anchor</span>
                </button>
                <button
                  type="button"
                  className="alloy-secondary alloy-thread-action"
                  onClick={() => setThreadDraft("tasks")}
                >
                  <CheckSquare size={14} aria-hidden="true" />
                  <span>Extract Tasks</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            {conversation.kind !== "room" && conversation.service !== "amity" && (
              <Link
                className="alloy-icon alloy-conversation-back"
                aria-label={backLabel}
                to={backTo}
              >
                <ArrowLeft size={16} />
              </Link>
            )}
            {(conversation.kind === "dm" || conversation.kind === "group") && (
              <ConversationAvatar conversation={conversation} initials />
            )}
            <div className="alloy-channel-title">
              {isHubRoom && compactViewport ? (
                <h1 className="alloy-mobile-room-heading">
                  <button
                    type="button"
                    className="alloy-mobile-room-trigger"
                    aria-label={`Switch Room: #${conversation.subject}`}
                    aria-haspopup="menu"
                    aria-expanded={!!roomPickerAnchor}
                    onClick={event => {
                      const anchor = event.currentTarget;
                      setHeaderMenu(null);
                      setComposerMenu(null);
                      setEmojiAnchor(null);
                      setRoomPickerAnchor(current => (current ? null : anchor));
                    }}
                  >
                    <Hash size={15} aria-hidden="true" />
                    <span className="alloy-mobile-room-label">{conversation.subject}</span>
                    {conversation.amityEnabled && (
                      <img
                        src={AMITY_AVATAR}
                        className="alloy-room-amity"
                        width={14}
                        height={14}
                        alt="Amity AI Enabled"
                      />
                    )}
                    <CaretDown size={14} aria-hidden="true" />
                  </button>
                </h1>
              ) : (
                <h1>
                  {conversation.kind === "room" ? (
                    <Hash size={16} aria-hidden="true" />
                  ) : conversation.kind === "support" ? (
                    <ChatCircle size={16} aria-hidden="true" />
                  ) : null}
                  <span>{displayTitle}</span>
                  {conversation.kind === "room" && conversation.amityEnabled && (
                    <img
                      src={AMITY_AVATAR}
                      className="alloy-room-amity"
                      width={15}
                      height={15}
                      alt="Amity AI Enabled"
                      data-tooltip="Amity AI enabled in this room"
                    />
                  )}
                  {conversation.service === "amity" && (
                    <span className="alloy-status">AI assistant</span>
                  )}
                </h1>
              )}
              {conversation.kind === "room" && conversation.purpose ? (
                <p className="alloy-room-purpose" title={conversation.purpose}>
                  {conversation.purpose}
                </p>
              ) : support ? (
                <p className="alloy-channel-description">Marketplace Support</p>
              ) : conversation.kind === "dm" && conversation.service !== "amity" ? (
                <p className="alloy-channel-description">Direct Conversation</p>
              ) : conversation.kind === "group" ? (
                <p className="alloy-channel-description">{memberCount} People</p>
              ) : null}
            </div>
            <div className="alloy-actions alloy-conversation-tools">
              {amity && (
                <Link className="alloy-secondary" to={alloyPath("/alloy/amity/usage")}>
                  Credits &amp; Usage
                </Link>
              )}
              {sidebar && railHas("anchors") && (
                <button
                  type="button"
                  className="alloy-secondary alloy-room-anchors-toggle"
                  aria-label={anchorCount > 0 ? `Anchors (${anchorCount})` : "Anchors"}
                  aria-pressed={sidebar.open && sidebar.view === "anchors"}
                  data-tooltip="Anchors"
                  onClick={() => sidebar.toggle("anchors")}
                >
                  <Anchor size={16} />
                  <span className="alloy-room-tool-label">Anchors</span>
                  {anchorCount > 0 && (
                    <span className="alloy-tool-count" aria-hidden="true">
                      {anchorCount}
                    </span>
                  )}
                </button>
              )}
              {sidebar && railHas("workbench") && (
                <button
                  type="button"
                  className="alloy-secondary alloy-room-workbench-toggle"
                  aria-label={workbenchCount > 0 ? `Workbench (${workbenchCount})` : "Workbench"}
                  aria-pressed={sidebar.open && sidebar.view === "workbench"}
                  data-tooltip="Workbench"
                  onClick={() => sidebar.toggle("workbench")}
                >
                  <FolderOpen size={16} />
                  <span className="alloy-room-tool-label">Workbench</span>
                  {workbenchCount > 0 && (
                    <span className="alloy-tool-count" aria-hidden="true">
                      {workbenchCount}
                    </span>
                  )}
                </button>
              )}
              {sidebar && railHas("members") && (
                <button
                  type="button"
                  className="alloy-secondary alloy-room-members-toggle"
                  aria-label="Members"
                  aria-pressed={sidebar.open && sidebar.view === "members"}
                  data-tooltip="Members"
                  onClick={() => sidebar.toggle("members")}
                >
                  <UsersThree size={16} />
                  <span className="alloy-room-tool-label">Members</span>
                </button>
              )}
              {!mobileToolbarSlot && searchButton}
              {!railHas("members") && !amity && (
                <button
                  type="button"
                  className="alloy-icon alloy-chat-members-button"
                  aria-label={
                    memberCount === undefined
                      ? "Conversation Members"
                      : `Conversation Members: ${memberCount}`
                  }
                  data-tooltip="Members"
                  onClick={() => setPanel("members")}
                >
                  <UsersThree size={16} />
                  <span className="alloy-room-tool-label">Members</span>
                  {memberCount !== undefined && <span className="sr-only">{memberCount}</span>}
                </button>
              )}
              {!mobileToolbarSlot && moreToolsButton}
            </div>
          </>
        )}
      </header>
      {isHubRoom && compactViewport && !threadOnly && (
        <ActionPopover
          anchor={roomPickerAnchor}
          title="Switch Room"
          close={() => setRoomPickerAnchor(null)}
          menu
          placement="bottom"
          width={280}
          className="alloy-room-picker-popover"
        >
          <div className="alloy-room-picker-list">
            {hubRooms.map(room => {
              const active = room.id === conversation.id;
              return (
                <Link
                  key={room.id}
                  role="menuitem"
                  tabIndex={-1}
                  to={alloyPath(`/alloy/messages/${encodeURIComponent(room.id)}`)}
                  className={`alloy-room-picker-option${active ? " active" : ""}`}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setRoomPickerAnchor(null)}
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
            {nextRoomPage && (
              <button
                type="button"
                role="menuitem"
                tabIndex={-1}
                disabled={roomPagingPending}
                onClick={loadMoreRooms}
              >
                {roomPagingPending ? "Loading…" : "More Rooms"}
              </button>
            )}
            {canManageRooms && conversation.communityId && (
              <>
                <div role="separator" />
                <Link
                  role="menuitem"
                  tabIndex={-1}
                  to={alloyPath(
                    `/alloy/communities/${encodeURIComponent(conversation.communityId)}/settings/rooms`
                  )}
                  onClick={() => setRoomPickerAnchor(null)}
                >
                  <Plus size={15} aria-hidden="true" />
                  New Room
                </Link>
              </>
            )}
          </div>
        </ActionPopover>
      )}
      {searchOpen && (
        <form
          id="alloy-conversation-search"
          className="alloy-channel-search"
          role="search"
          aria-label="Search This Conversation"
          onSubmit={onSearchSubmit}
          onKeyDown={event => {
            if (event.key === "Escape") {
              event.preventDefault();
              setSearchOpen(false);
              headerActions.current?.focus();
            }
          }}
        >
          <MagnifyingGlass size={18} aria-hidden="true" />
          <input
            ref={searchInput}
            type="search"
            autoFocus
            aria-label="Search This Conversation"
            placeholder="Search"
            value={search}
            minLength={2}
            maxLength={200}
            required
            disabled={searchPending}
            onChange={event => setSearch(event.target.value)}
          />
          <button type="submit" disabled={searchPending}>
            Search
          </button>
          <button
            type="button"
            aria-label="Close Search"
            onClick={() => {
              setSearchOpen(false);
              headerActions.current?.focus();
            }}
          >
            <X size={18} />
          </button>
        </form>
      )}
    </>
  );
}
