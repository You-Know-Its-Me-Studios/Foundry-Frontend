import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode
} from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Anchor, ArrowRight, ArrowUpRight, Check, DotsThree, X } from "@phosphor-icons/react";
import { Link } from "../components/ApplicationNavigation";
import { alloyPath } from "../domain/origins";
import { usePerson } from "../app/state";
import { shouldDismissOnEscape } from "../app/keyboardShortcuts";
import { ActionPopover } from "./ActionPopover";
import {
  alloyApi,
  type Conversation,
  type ConversationSection,
  type Person,
  type Pin
} from "./api";
import { useAction, useResource } from "./state";
import { Avatar, ErrorNotice, Loading } from "./ui";
import { InlineLoader } from "../components/loading/Loaders";

export type RoomSidebarView = "members" | "anchors";
type RoomSidebarState = {
  view: RoomSidebarView;
  /** True when the sidebar sits beside the conversation; otherwise it is a drawer. */
  persistent: boolean;
  open: boolean;
  toggleAnchors: () => void;
  toggleMembers: () => void;
  close: () => void;
};
const RoomSidebarContext = createContext<RoomSidebarState | null>(null);
export const useRoomSidebar = () => useContext(RoomSidebarContext);

function useMedia(query: string) {
  const [matches, setMatches] = useState(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia(query).matches
  );
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(query),
      update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return matches;
}

/** One state for both presentations. Wide screens keep Members beside the
 * conversation; narrower ones, or an open thread below 1600px, use a drawer. */
export function RoomSidebarProvider({
  conversationId,
  threadOpen,
  children
}: {
  conversationId: string;
  threadOpen: boolean;
  children: ReactNode;
}) {
  const wide = useMedia("(min-width: 1200px)"),
    extraWide = useMedia("(min-width: 1600px)");
  const persistent = wide && (!threadOpen || extraWide);
  const [params] = useSearchParams(),
    location = useLocation(),
    navigate = useNavigate();
  const legacy = params.get("panel");
  const [view, setView] = useState<RoomSidebarView>(legacy === "pins" ? "anchors" : "members");
  const [drawer, setDrawer] = useState(legacy === "pins" || legacy === "members");
  useEffect(() => {
    setView("members");
    setDrawer(false);
  }, [conversationId]);
  // Older links open these panels with ?panel=; they now open the sidebar in place.
  useEffect(() => {
    if (legacy !== "pins" && legacy !== "members") return;
    setView(legacy === "pins" ? "anchors" : "members");
    setDrawer(true);
    const next = new URLSearchParams(params);
    next.delete("panel");
    // Keep #alloy-anchor-… so the linked Anchor is still focused.
    navigate(
      { pathname: location.pathname, search: next.size ? `?${next}` : "", hash: location.hash },
      { replace: true, preventScrollReset: true }
    );
  }, [legacy, params, navigate, location.pathname, location.hash]);
  const open = persistent || drawer;
  const toggleAnchors = useCallback(() => {
    if (persistent) {
      setView(current => (current === "anchors" ? "members" : "anchors"));
      return;
    }
    if (drawer && view === "anchors") {
      setDrawer(false);
      setView("members");
      return;
    }
    setView("anchors");
    setDrawer(true);
  }, [persistent, drawer, view]);
  const toggleMembers = useCallback(() => {
    if (drawer && view === "members") {
      setDrawer(false);
      return;
    }
    setView("members");
    setDrawer(true);
  }, [drawer, view]);
  const close = useCallback(() => {
    setDrawer(false);
    setView("members");
  }, []);
  return (
    <RoomSidebarContext.Provider
      value={{ view, persistent, open, toggleAnchors, toggleMembers, close }}
    >
      {children}
    </RoomSidebarContext.Provider>
  );
}

const anchorLabels: Record<Pin["kind"], string> = {
  message: "Anchored Message",
  decision: "Decision",
  reference: "Reference",
  handoff: "Handoff"
};
const referencePaths = {
  project: "/projects",
  person: "/people",
  resource: "/community/resources"
} as const;
export function AnchorRow({
  pin,
  conversation,
  members,
  pending,
  remove,
  compact = false
}: {
  pin: Pin;
  conversation: Conversation;
  members: Person[];
  pending: boolean;
  remove: () => void;
  compact?: boolean;
}) {
  const person = usePerson()!,
    [menu, setMenu] = useState<HTMLButtonElement | null>(null),
    author = members.find(member => member.id === pin.authorId);
  const roomContent =
    conversation.kind === "room" &&
    (pin.messagePin || pin.kind === "message" || !!pin.messageId || !!pin.artifactId);
  const canRemove = roomContent
    ? !!conversation.permissions.pinMessages
    : pin.authorId === person.id || !!conversation.permissions.manageMessages;
  const reference = pin.reference
    ? `${referencePaths[pin.reference.kind]}/${encodeURIComponent(pin.reference.id)}`
    : undefined;
  return (
    <article
      className={`alloy-anchor-row${compact ? " compact" : ""}`}
      data-kind={pin.kind}
      id={`alloy-anchor-${pin.id}`}
      tabIndex={-1}
    >
      <span className="alloy-anchor-icon" aria-hidden="true">
        {pin.kind === "decision" ? (
          <Check size={26} />
        ) : pin.kind === "handoff" ? (
          <ArrowRight size={26} />
        ) : (
          <Anchor size={26} />
        )}
      </span>
      <span className="alloy-anchor-kind-cell">
        <span className="alloy-anchor-kind">{anchorLabels[pin.kind]}</span>
      </span>
      <div className="alloy-anchor-content">
        <h3>{pin.title}</h3>
        {pin.body && (
          <p className={pin.kind === "message" ? "alloy-message-anchor-excerpt" : undefined}>
            {pin.body}
          </p>
        )}
        <div className="alloy-anchor-byline">
          <Avatar person={author} small />
          <span>{author?.name || "Hub Member"}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={pin.createdAt}>
            {new Date(pin.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
          </time>
        </div>
      </div>
      <div className="alloy-anchor-actions">
        {pin.messageId && (
          <Link
            className="alloy-text-action"
            to={alloyPath(
              `/alloy/messages/${conversation.id}?message=${encodeURIComponent(pin.messageId)}`
            )}
          >
            Go to Message <ArrowRight size={18} />
          </Link>
        )}
        {pin.artifactId && (
          <Link
            className="alloy-text-action"
            to={alloyPath(
              `/alloy/messages/${conversation.id}?artifact=${encodeURIComponent(pin.artifactId)}`
            )}
          >
            Open Contribution <ArrowRight size={18} />
          </Link>
        )}
        {reference && (
          <Link
            className="alloy-text-action"
            to={reference}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open Reference <ArrowUpRight size={18} />
            <span className="sr-only"> (opens in a new tab)</span>
          </Link>
        )}
        {canRemove && (
          <>
            <button
              type="button"
              className="alloy-icon"
              aria-label={`Actions for ${pin.title}`}
              aria-haspopup="menu"
              aria-expanded={!!menu}
              onClick={event => setMenu(menu ? null : event.currentTarget)}
            >
              <DotsThree size={22} />
            </button>
            <ActionPopover
              title="Anchor Actions"
              anchor={menu}
              close={() => setMenu(null)}
              menu
              align="end"
            >
              <button
                type="button"
                role="menuitem"
                tabIndex={-1}
                disabled={pending}
                onClick={() => {
                  setMenu(null);
                  remove();
                }}
              >
                <Anchor size={18} />
                Unanchor
              </button>
            </ActionPopover>
          </>
        )}
      </div>
    </article>
  );
}

const anchorTargetOf = (hash: string) =>
  hash.startsWith("#alloy-anchor-")
    ? decodeURIComponent(hash.slice("#alloy-anchor-".length))
    : undefined;
/** Anchors from a conversation's authorized section read, with paging and Unanchor. */
export function AnchorList({
  conversation,
  members,
  compact = false
}: {
  conversation: Conversation;
  members: Person[];
  compact?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const { hash } = useLocation(),
    target = anchorTargetOf(hash);
  const pins = useResource<ConversationSection>(
    signal => alloyApi.conversationSection(conversation.id, "pins", undefined, signal, target),
    `room-section:${conversation.id}:sidebar-pins:${target || ""}`,
    { roomId: conversation.id, hubId: conversation.communityId }
  );
  const more = useAction(),
    remove = useAction(() => pins.refresh());
  useEffect(() => {
    if (!target || !pins.data) return;
    const row = root.current?.querySelector<HTMLElement>(
      `#${CSS.escape(`alloy-anchor-${target}`)}`
    );
    row?.scrollIntoView({ block: "nearest" });
    row?.focus({ preventScroll: true });
  }, [target, pins.data]);
  const rows = pins.data?.pins || [];
  const next = pins.data?.next;
  return (
    <div ref={root} className="alloy-anchor-list" aria-busy={pins.loading || undefined}>
      <ErrorNotice
        error={pins.error || more.error || remove.error}
        retry={() => void pins.refresh()}
      />
      {pins.loading && !pins.data ? (
        <Loading label="Loading Anchors…" />
      ) : (
        <>
          {rows.map(pin => (
            <AnchorRow
              key={pin.id}
              pin={pin}
              conversation={conversation}
              members={members}
              compact={compact}
              pending={remove.pending}
              remove={() => void remove.run(() => alloyApi.deletePin(pin.id))}
            />
          ))}
          {pins.data && !rows.length && !pins.error && (
            <p className="alloy-sidebar-empty">
              {conversation.kind === "room"
                ? "Anchor important messages and content from this room to find them here."
                : "Anchor important messages and content from this conversation to find them here."}
            </p>
          )}
          {next && (
            <button
              type="button"
              className="alloy-secondary"
              disabled={more.pending}
              onClick={() =>
                void more.run(() =>
                  pins.loadMore(
                    signal => alloyApi.conversationSection(conversation.id, "pins", next, signal),
                    (previous, page) => ({
                      ...page,
                      pins: [
                        ...new Map(
                          [...(previous?.pins || []), ...(page.pins || [])].map(item => [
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
              {more.pending ? <InlineLoader label="Loading…" /> : "More Anchors"}
            </button>
          )}
        </>
      )}
    </div>
  );
}

function RoomMembers({ conversation }: { conversation: Conversation }) {
  // The room's own audience from its authorized endpoint, never inferred from message authors.
  const members = useResource<ConversationSection>(
    signal => alloyApi.conversationSection(conversation.id, "members", undefined, signal),
    `room-section:${conversation.id}:sidebar-members`,
    { roomId: conversation.id, hubId: conversation.communityId }
  );
  const more = useAction();
  const rows = members.data?.members || [],
    next = members.data?.next;
  return (
    <div className="alloy-room-members" aria-busy={members.loading || undefined}>
      <ErrorNotice error={members.error || more.error} retry={() => void members.refresh()} />
      {members.loading && !members.data ? (
        <Loading label="Loading Members…" />
      ) : (
        <>
          <ul>
            {rows.map(member => (
              <li key={member.id}>
                <Avatar person={member} />
                <Link
                  to={`/people/${encodeURIComponent(member.id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <strong>{member.name}</strong>
                  {member.handle && <small>@{member.handle}</small>}
                  <span className="sr-only"> (opens profile in a new tab)</span>
                </Link>
              </li>
            ))}
          </ul>
          {members.data && !rows.length && !members.error && (
            <p className="alloy-sidebar-empty">No one else can read this room yet.</p>
          )}
          {next && (
            <button
              type="button"
              className="alloy-secondary"
              disabled={more.pending}
              onClick={() =>
                void more.run(() =>
                  members.loadMore(
                    signal =>
                      alloyApi.conversationSection(conversation.id, "members", next, signal),
                    (previous, page) => ({
                      ...page,
                      members: [
                        ...new Map(
                          [...(previous?.members || []), ...(page.members || [])].map(item => [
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
              {more.pending ? <InlineLoader label="Loading…" /> : "More Members"}
            </button>
          )}
        </>
      )}
    </div>
  );
}

/** Room Members and Anchors. The same component is the persistent column and the drawer. */
export function RoomSidebar({
  conversation,
  members
}: {
  conversation: Conversation;
  members: Person[];
}) {
  const state = useRoomSidebar(),
    surface = useRef<HTMLElement>(null),
    returnFocus = useRef<HTMLElement | null>(null);
  const drawer = !!state && !state.persistent && state.open;
  useLayoutEffect(() => {
    if (!drawer) return;
    returnFocus.current = document.activeElement as HTMLElement | null;
    surface.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    return () => {
      if (returnFocus.current?.isConnected) returnFocus.current.focus({ preventScroll: true });
    };
  }, [drawer]);
  useEffect(() => {
    if (!drawer || !state) return;
    const escape = (event: KeyboardEvent) => {
      if (shouldDismissOnEscape(event, surface.current)) {
        event.preventDefault();
        state.close();
      }
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [drawer, state]);
  if (!state || !state.open) return null;
  const anchors = state.view === "anchors";
  return (
    <>
      {drawer && (
        <div className="alloy-room-sidebar-backdrop" onClick={state.close} aria-hidden="true" />
      )}
      <aside
        ref={surface}
        className="alloy-room-sidebar"
        data-presentation={drawer ? "drawer" : "column"}
        aria-labelledby="alloy-room-sidebar-heading"
      >
        <header>
          <h2 id="alloy-room-sidebar-heading" tabIndex={-1}>
            {anchors ? "Anchors" : "Members"}
          </h2>
          {drawer && (
            <button
              type="button"
              className="alloy-icon"
              aria-label={`Close ${anchors ? "Anchors" : "Members"}`}
              onClick={state.close}
            >
              <X size={18} />
            </button>
          )}
        </header>
        <div className="alloy-room-sidebar-scroll">
          {anchors ? (
            <AnchorList conversation={conversation} members={members} compact />
          ) : (
            <RoomMembers conversation={conversation} />
          )}
        </div>
      </aside>
    </>
  );
}
