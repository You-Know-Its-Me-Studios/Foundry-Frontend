import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
  type ReactNode
} from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Anchor, ArrowRight, ArrowUpRight, Check, Copy, DotsThree, X } from "@/components/icons";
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
import { useTransientRailCollapse } from "./PageContext";
import { Avatar, ErrorNotice, Loading } from "./ui";
import { profilePath } from "../domain/profile-path";
import "./alloy.css";
import "./alloy-shell.css";
import "./conversations.css";

export type RoomSidebarView = "thread" | "anchors" | "workbench" | "members";
type RailView = Exclude<RoomSidebarView, "thread">;
const viewLabels: Record<RoomSidebarView, string> = {
  thread: "Thread",
  anchors: "Anchors",
  workbench: "Workbench",
  members: "Members"
};
type RoomSidebarState = {
  view: RoomSidebarView;
  open: boolean;
  /** Docked beside the conversation on wide screens; a drawer over it otherwise. */
  presentation: "column" | "drawer";
  /** The tabs this conversation offers. Thread appears only while ?thread= is set. */
  views: RoomSidebarView[];
  toggle: (view: RoomSidebarView) => void;
  show: (view: RoomSidebarView) => void;
  close: () => void;
  /** The conversation registers how "Add to Workbench" opens, so the rail can offer it. */
  share: RefObject<((anchor: HTMLButtonElement) => void) | null>;
};
const RoomSidebarContext = createContext<RoomSidebarState | null>(null);
export const useRoomSidebar = () => useContext(RoomSidebarContext);

export function useMedia(query: string) {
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

/** One closed-by-default context rail for a conversation: its thread, Anchors, Workbench and
 * Members. Wide screens dock it beside the conversation; narrower ones show it as a drawer.
 * A suppressed rail (a Contribution or settings page fills the pane) renders nothing. */
export function RoomSidebarProvider({
  conversationId,
  views: baseViews,
  suppressed = false,
  children
}: {
  conversationId: string;
  views: RailView[];
  suppressed?: boolean;
  children: ReactNode;
}) {
  /* Page 8: 336px right inspector docks beside work at >=1280px; overlays as drawer 720-1279px. */
  const wide = useMedia("(min-width: 1280px)");
  const isBelow1440 = useMedia("(max-width: 1439px)");
  const [params, setParams] = useSearchParams(),
    location = useLocation(),
    navigate = useNavigate();
  const thread = params.get("thread");
  const legacy = params.get("panel");
  const legacyWorkbench = params.get("workbench") === "1";
  const first: RailView = baseViews[0] || "workbench";
  const [rail, setRail] = useState<{ view: RoomSidebarView; open: boolean }>(() =>
    thread ? { view: "thread", open: true } : { view: first, open: false }
  );
  const share = useRef<((anchor: HTMLButtonElement) => void) | null>(null);
  const shownConversation = useRef(conversationId);
  useEffect(() => {
    if (shownConversation.current === conversationId) return;
    shownConversation.current = conversationId;
    setRail({ view: first, open: false });
  }, [conversationId, first]);
  // Opening a thread opens the rail to it; a thread closed elsewhere closes its tab. Only a change
  // of thread does this, so a tab the member chose is kept while the conversation loads.
  const firstView = useRef(first);
  firstView.current = first;
  useEffect(() => {
    if (thread) setRail({ view: "thread", open: true });
    else
      setRail(current =>
        current.view === "thread" ? { view: firstView.current, open: false } : current
      );
  }, [thread]);
  const offered = baseViews.join(",");
  // Older links open these with ?panel= or ?workbench=1; they now open the rail in place.
  useEffect(() => {
    const available = offered.split(",");
    const view: RailView | undefined =
      legacy === "pins" && available.includes("anchors")
        ? "anchors"
        : legacy === "members" && available.includes("members")
          ? "members"
          : legacyWorkbench && available.includes("workbench")
            ? "workbench"
            : undefined;
    if (!view) return;
    setRail({ view, open: true });
    const next = new URLSearchParams(params);
    if (view === "workbench") next.delete("workbench");
    else next.delete("panel");
    // Keep #alloy-anchor-… so the linked Anchor is still focused.
    navigate(
      { pathname: location.pathname, search: next.size ? `?${next}` : "", hash: location.hash },
      { replace: true, preventScrollReset: true }
    );
  }, [legacy, legacyWorkbench, offered, params, navigate, location.pathname, location.hash]);
  const close = useCallback(() => {
    setRail(current => ({ ...current, open: false }));
    if (params.has("thread")) {
      const next = new URLSearchParams(params);
      next.delete("thread");
      next.delete("message");
      setParams(next);
    }
  }, [params, setParams]);
  const show = useCallback((view: RoomSidebarView) => setRail({ view, open: true }), []);
  const toggle = useCallback(
    (view: RoomSidebarView) => {
      if (rail.open && rail.view === view) close();
      else show(view);
    },
    [rail, close, show]
  );
  const views: RoomSidebarView[] = thread ? ["thread", ...baseViews] : baseViews;
  const open = rail.open && !suppressed && views.includes(rail.view);
  // Transiently collapse Alloy's AppRail when the context rail docks open below 1440px
  // without touching the shared foundry_rail cookie.
  useTransientRailCollapse(open && wide && isBelow1440);
  return (
    <RoomSidebarContext.Provider
      value={{
        view: rail.view,
        open,
        presentation: wide ? "column" : "drawer",
        views,
        toggle,
        show,
        close,
        share
      }}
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
  resource: "/learning/resources"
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
    [copied, setCopied] = useState(false),
    author = members.find(member => member.id === pin.authorId);
  const copyAnchorLink = async () => {
    const href = `${window.location.origin}${alloyPath(`/alloy/messages/${conversation.id}`)}?panel=pins#alloy-anchor-${encodeURIComponent(pin.id)}`;
    try {
      await navigator.clipboard?.writeText(href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  };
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
              onClick={() => {
                setMenu(null);
                void copyAnchorLink();
              }}
            >
              {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
              {copied ? "Link copied" : "Copy link"}
            </button>
            {canRemove && (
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
            )}
          </ActionPopover>
          <span className="sr-only" aria-live="polite">
            {copied ? `Copied link to ${pin.title}` : ""}
          </span>
        </>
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
                ? "Anchor a message or contribution in this room to find it here."
                : "Anchor a message or contribution in this conversation to find it here."}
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
              {more.pending ? "Loading…" : "More Anchors"}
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
                  to={profilePath(member)}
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
              {more.pending ? "Loading…" : "More Members"}
            </button>
          )}
        </>
      )}
    </div>
  );
}

/** The conversation's context rail. One surface for both presentations, so switching tabs never
 * stacks a second column, and the conversation, its scroll and its draft stay mounted. */
export function RoomSidebar({
  conversation,
  members,
  thread,
  workbench
}: {
  conversation: Conversation;
  members: Person[];
  thread?: ReactNode;
  workbench?: ReactNode;
}) {
  const state = useRoomSidebar(),
    surface = useRef<HTMLElement>(null),
    returnFocus = useRef<HTMLElement | null>(null),
    wasOpen = useRef(false);
  const drawer = !!state && state.presentation === "drawer" && state.open;
  const open = !!state?.open;
  // Focus moves only when the drawer opens or closes, never when a resize changes presentation.
  useLayoutEffect(() => {
    const opened = open && !wasOpen.current,
      closed = !open && wasOpen.current;
    wasOpen.current = open;
    if (opened && state?.presentation === "drawer") {
      returnFocus.current = document.activeElement as HTMLElement | null;
      surface.current
        ?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
        ?.focus({ preventScroll: true });
    }
    if (closed && returnFocus.current) {
      if (returnFocus.current.isConnected) returnFocus.current.focus({ preventScroll: true });
      returnFocus.current = null;
    }
  }, [open, state?.presentation]);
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
  const label = viewLabels[state.view];
  const tabId = (view: RoomSidebarView) => `alloy-room-sidebar-tab-${view}`;
  // Arrow keys move between tabs (roving tab stop), as in other Alloy tab lists.
  const moveTab = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const index = state.views.indexOf(state.view);
    const next =
      event.key === "ArrowRight"
        ? state.views[(index + 1) % state.views.length]
        : event.key === "ArrowLeft"
          ? state.views[(index - 1 + state.views.length) % state.views.length]
          : event.key === "Home"
            ? state.views[0]
            : event.key === "End"
              ? state.views.at(-1)
              : undefined;
    if (!next) return;
    event.preventDefault();
    state.show(next);
    requestAnimationFrame(() => document.getElementById(tabId(next))?.focus());
  };
  return (
    <>
      {drawer && (
        <div className="alloy-room-sidebar-backdrop" onClick={state.close} aria-hidden="true" />
      )}
      <aside
        ref={surface}
        className="alloy-room-sidebar"
        data-presentation={drawer ? "drawer" : "column"}
        data-view={state.view}
        aria-labelledby="alloy-room-sidebar-heading"
        aria-modal={drawer || undefined}
        role={drawer ? "dialog" : undefined}
      >
        <header>
          <h2 id="alloy-room-sidebar-heading" className="sr-only">
            {label}
          </h2>
          <div className="alloy-room-sidebar-tabs" role="tablist" aria-label="Context">
            {state.views.map(view => (
              <button
                key={view}
                id={tabId(view)}
                type="button"
                role="tab"
                aria-selected={state.view === view}
                aria-controls="alloy-room-sidebar-panel"
                tabIndex={state.view === view ? 0 : -1}
                onKeyDown={moveTab}
                onClick={() => state.show(view)}
              >
                {viewLabels[view]}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="alloy-icon"
            aria-label={`Close ${label}`}
            onClick={state.close}
          >
            <X size={18} />
          </button>
        </header>
        <div
          className="alloy-room-sidebar-scroll"
          id="alloy-room-sidebar-panel"
          role="tabpanel"
          aria-labelledby={tabId(state.view)}
        >
          {state.view === "thread" ? (
            thread
          ) : state.view === "anchors" ? (
            <AnchorList conversation={conversation} members={members} compact />
          ) : state.view === "workbench" ? (
            workbench
          ) : (
            <RoomMembers conversation={conversation} />
          )}
        </div>
      </aside>
    </>
  );
}

/** While the rail is a drawer, the conversation behind it is inert, so focus stays in the drawer. */
export function RoomSidebarWorkspace({ children }: { children: ReactNode }) {
  const state = useRoomSidebar();
  return (
    <div
      className="alloy-conversation-workspace"
      inert={!!state && state.open && state.presentation === "drawer"}
    >
      {children}
    </div>
  );
}
