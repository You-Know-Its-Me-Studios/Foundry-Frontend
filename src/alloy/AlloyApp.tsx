import { alloyPath, legacyAlloyPath } from "../domain/origins";
import { AlloyMembershipBoundary } from "./MembershipAccess";
import "./alloy.css";
import "./alloy-shell.css";
import "./home.css";
import { usePageScroll } from "../app/usePageScroll";
import { usePrimaryShortcut } from "../app/keyboardShortcuts";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Route, Routes, useLocation, useMatch } from "react-router-dom";
import { Link, NavLink, Navigate, useNavigate } from "../components/ApplicationNavigation";
import {
  ArrowUpRight,
  ArrowRight,
  ChatCircle,
  House,
  MagnifyingGlass,
  Plus,
  UsersThree,
  GearSix,
  Hash,
  List,
  ArrowLeft,
  FileText,
  Cube,
  Stack,
  Kanban,
  CaretDown
} from "@phosphor-icons/react";
import { useApp, usePerson } from "../app/state";
import { useAction, useAlloy, useResource } from "./state";
import {
  Avatar,
  CommunityArtwork,
  Empty,
  ErrorNotice,
  Loading,
  PagePending,
  ShellPending,
  PageTitle,
  ConversationCard,
  ConversationRow,
  ConversationAvatar,
  FLUX_AVATAR,
  spaceTypeLabel,
  Status
} from "./ui";
import { Conversations, ConversationScreen, NewConversationScreen } from "./Conversation";
import {
  Communities,
  CommunitySetup
} from "./Communities";
import {
  CommunityScreen,
  CommunitySettings,
  InviteScreen
} from "./CommunityManagement";
import { SearchScreen } from "./Search";
import { AlloyPreferencesProvider, useAlloyPreferences } from "./preferences";
import { FluxBillingScreen, FluxScreen } from "./Flux";
import { AlloySettings } from "./Settings";
import { PeopleDirectory } from "./People";
import { directConversations, isDirectConversation } from "./conversations";
import { alloyApi, type Community } from "./api";
import { AlloyTooltips } from "./Tooltips";
import { removeRetiredMessageDrafts } from "./retiredMessageDrafts";
import { authClient } from "../services/api";
import { authenticationPath } from "../domain/application";
import { NextSteps } from "../onboarding/NextSteps";
import { UploadManagerHost } from "../uploads/UploadManager";
import { UsageLimitNotice } from "../usage/UsageLimitNotice";
import { ThemeToggle } from "../components/ThemeToggle";
import { ActionPopover } from "./ActionPopover";
import { AlloyPageContextSetter, type AlloyPageContext, type AlloyBreadcrumb } from "./PageContext";
import { InlineLoader } from "../components/loading/Loaders";
import { PageLoadingScope } from "../components/loading/Loaders";

export { useAlloyUnread, AlloyUnreadBridge } from "./state";
/** Foundry owns files, templates, analytics and account management. Older Alloy
 * links to those screens continue to the Foundry destination instead. */
const FOUNDRY_DESTINATIONS: Record<string, string> = {
  "/alloy/files": "/workspace/files",
  "/alloy/templates": "/workspace/templates",
  "/alloy/analytics": "/workspace/analytics",
  "/alloy/settings/account": "/workspace/account",
  "/alloy/settings/security": "/workspace/security",
  "/alloy/settings/agreements": "/workspace/agreements"
};
export const foundryDestination = (pathname: string) =>
  FOUNDRY_DESTINATIONS[legacyAlloyPath(pathname).replace(/\/+$/, "")];
export function AlloyApp() {
  useEffect(() => {
    try {
      removeRetiredMessageDrafts(localStorage);
    } catch (error) {
      console.warn("Alloy could not remove obsolete message drafts from browser storage.", error);
    }
  }, []);
  return (
    <>
      <AlloyTooltips />
      <AlloyContent />
    </>
  );
}
function AlloyContent() {
  useLayoutEffect(() => {
    document.documentElement.removeAttribute("data-alloy-startup");
  }, []);
  const { appLoading, loadError, refresh, mfaChallenge } = useApp();
  const person = usePerson(),
    location = useLocation();
  const moved = foundryDestination(location.pathname);
  if (moved) return <Navigate replace to={`${moved}${location.search}${location.hash}`} />;
  if (appLoading)
    return (
      <ShellPending label="Opening Alloy…">
        {loadError && (
          <div className="alloy-page">
            <ErrorNotice error={loadError} retry={() => void refresh()} />
          </div>
        )}
      </ShellPending>
    );
  if (!person || mfaChallenge)
    return (
      <div className="alloy-app alloy-gate">
        <Link className="alloy-wordmark" to={alloyPath("/alloy")}>
          <img src="/media/alloy-mark.svg?v=copper" alt="" width={32} height={32} />
          Alloy<span>by Foundry</span>
        </Link>
        <Empty title={mfaChallenge ? "Complete Your Sign-in" : "A Place to Make Things Together"}>
          <p>Use your Foundry account to open Alloy.</p>
          <Link
            className="alloy-primary"
            to={
              mfaChallenge
                ? authenticationPath("/sign-in/mfa", "alloy", location.pathname + location.search)
                : authenticationPath("/sign-in", "alloy", location.pathname + location.search)
            }
          >
            Sign In to Alloy <ArrowUpRight size={18} />
          </Link>
        </Empty>
      </div>
    );
  return (
    <AlloyPreferencesProvider key={person.id}>
      <AlloyMembershipBoundary>
        <Shell />
      </AlloyMembershipBoundary>
    </AlloyPreferencesProvider>
  );
}
function communityInitials(name: string) {
  const words = name.trim().split(/\s+/);
  return (
    words.length > 1
      ? words.slice(0, 2).map(word => Array.from(word)[0])
      : Array.from(words[0]).slice(0, 2)
  )
    .join("")
    .toLocaleUpperCase();
}
function HubSelector({
  hubs,
  selected,
  next,
  loading,
  loadMore
}: {
  hubs: Community[];
  selected?: Community;
  next?: string;
  loading: boolean;
  loadMore: () => Promise<unknown>;
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null),
    action = useAction();
  const location = useLocation();
  useEffect(() => {
    setAnchor(null);
  }, [location.key]);
  const choices = [
    ...new Map(
      [...hubs, ...(selected && selected.joined !== false ? [selected] : [])].map(hub => [
        hub.id,
        hub
      ])
    ).values()
  ];
  return (
    <div className="alloy-hub-selector">
      <button
        type="button"
        className="alloy-hub-trigger"
        aria-label={selected ? `Switch Hub: ${selected.name}` : "Switch Hub"}
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        onClick={event => {
          const trigger = event.currentTarget;
          setAnchor(current => (current ? null : trigger));
        }}
        onKeyDown={event => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setAnchor(event.currentTarget);
          }
        }}
      >
        <Stack size={20} />
        <span>{selected?.name || "Your Hubs"}</span>
        {!!selected?.unread && (
          <span className="alloy-hub-unread" aria-label={`${selected.unread} Unread`}>
            {selected.unread > 99 ? "99+" : selected.unread}
          </span>
        )}
        <CaretDown size={16} />
      </button>
      <ActionPopover
        anchor={anchor}
        title="Your Hubs"
        close={() => setAnchor(null)}
        menu
        placement="bottom"
        width={310}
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
              to={alloyPath(`/alloy/communities/${hub.id}`)}
              aria-current={hub.id === selected?.id ? "page" : undefined}
            >
              <span>
                <strong>{hub.name}</strong>
                <small>{spaceTypeLabel(hub.template)}</small>
              </span>
              {!!hub.unread && (
                <span className="alloy-hub-unread" aria-label={`${hub.unread} Unread`}>
                  {hub.unread > 99 ? "99+" : hub.unread}
                </span>
              )}
            </Link>
          ))}
        </nav>
        {!choices.length &&
          (loading ? (
            <p>
              <InlineLoader status label="Loading Hubs…" />
            </p>
          ) : (
            <p>No Joined Hubs</p>
          ))}
        {next && (
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            className="alloy-secondary"
            disabled={action.pending}
            onClick={() => void action.run(loadMore)}
          >
            {action.pending ? <InlineLoader label="Loading…" /> : "More Hubs"}
          </button>
        )}
        <ErrorNotice error={action.error} />
        <div className="alloy-hub-menu-actions">
          <Link role="menuitem" tabIndex={-1} to={alloyPath("/alloy/communities")}>
            <UsersThree size={16} />
            Explore Hubs
          </Link>
          <Link role="menuitem" tabIndex={-1} to={alloyPath("/alloy/communities/new")}>
            <Plus size={16} />
            Create a Hub
          </Link>
        </div>
      </ActionPopover>
    </div>
  );
}
function Shell() {
  const settings = useAlloyPreferences();
  const shell = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const element = shell.current;
    if (!viewport || !element) return;
    // Mobile keyboards can resize only the visual viewport, leaving 100dvh unchanged.
    // Pinch zoom keeps the normal layout so magnification and panning still work.
    const resize = () => {
      if (Math.abs(viewport.scale - 1) < 0.01) {
        element.style.setProperty("--alloy-viewport-height", `${viewport.height}px`);
        element.style.setProperty("--alloy-viewport-top", `${viewport.offsetTop}px`);
      } else {
        element.style.removeProperty("--alloy-viewport-height");
        element.style.removeProperty("--alloy-viewport-top");
      }
    };
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
    };
  }, []);

  const { home, loading, error, routeContext, refresh, loadPage } = useAlloy(),
    person = usePerson()!,
    unread =
      home?.directUnread ??
      directConversations(home?.conversations || []).reduce((count, c) => count + c.unread, 0);
  const paging = useAction();
  const { preferences } = settings;
  const appearance = preferences.appearance;
  const navigate = useNavigate(),
    location = useLocation();
  const [query, setQuery] = useState("");
  const searchField = useRef<HTMLInputElement>(null);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [roomsOpen, setRoomsOpen] = useState(false);
  const [pageContext, setPageContext] = useState<AlloyPageContext>();
  const [inputMode, setInputMode] = useState("none");
  const searchFocus = useRef<number | undefined>(undefined);
  const searchShortcut = usePrimaryShortcut({
    key: "k",
    scope: shell,
    allowFrom: searchField,
    invoke: () => {
      if (!searchField.current || searchField.current.disabled) return false;
      if (window.matchMedia("(max-width:899px)").matches) setNavigationOpen(true);
      if (searchFocus.current !== undefined) cancelAnimationFrame(searchFocus.current);
      searchFocus.current = requestAnimationFrame(() => {
        searchFocus.current = undefined;
        searchField.current?.focus();
      });
      return true;
    }
  });
  useEffect(
    () => () => {
      if (searchFocus.current !== undefined) cancelAnimationFrame(searchFocus.current);
    },
    [location.key]
  );
  const toggle = useRef<HTMLButtonElement>(null),
    back = useRef<HTMLButtonElement>(null);
  const conversationRoute = useMatch(alloyPath("/alloy/messages/:conversationId"));
  const spaceRoute = useMatch(alloyPath("/alloy/communities/:communityId/*"));
  const conversationId = conversationRoute?.params.conversationId;
  const current =
    home?.conversations.find(c => c.id === conversationId) || routeContext?.conversation;
  const communityId =
    current?.communityId ||
    (spaceRoute?.params.communityId !== "new" ? spaceRoute?.params.communityId : undefined);
  const messagesRoute =
    location.pathname === alloyPath("/alloy/messages") ||
    location.pathname.startsWith(alloyPath("/alloy/messages/")) ||
    (location.pathname === alloyPath("/alloy/search") &&
      new URLSearchParams(location.search).get("scope") === "messages");
  // Ownership must resolve before a channel can be classified as a personal conversation.
  const primaryDestination = communityId
    ? `space:${communityId}`
    : messagesRoute &&
        (!conversationId || conversationId === "new" || (current && isDirectConversation(current)))
      ? "messages"
      : /^\/alloy\/flux(?:\/|$)/.test(legacyAlloyPath(location.pathname))
        ? "flux"
        : /^\/alloy\/?$/.test(legacyAlloyPath(location.pathname))
          ? "home"
          : undefined;
  usePageScroll("#alloy-main");
  const community = home?.communities.find(c => c.id === communityId) || routeContext?.community;
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    setRoomsOpen(!!current?.communityId && !query.has("artifact") && !query.has("uploadWork"));
  }, [current?.id, current?.communityId, communityId, location.search]);
  const privateConversation = !!conversationId && conversationId !== "new";
  const privateHub = !!spaceRoute?.params.communityId && spaceRoute.params.communityId !== "new";
  const contextResolved = privateConversation
    ? (!!current && (!current.communityId || !!community)) || !!routeContext?.resolved
    : privateHub
      ? !!community || !!routeContext?.resolved
      : true;
  const contextPending = !contextResolved;
  const contextLabel = privateConversation ? "Opening Conversation…" : "Opening Hub…";
  const communities = home?.communities.filter(c => c.joined !== false) || [];
  const params = new URLSearchParams(location.search);
  const title = location.pathname.startsWith(alloyPath("/alloy/settings"))
    ? "Settings"
    : location.pathname === alloyPath("/alloy/people")
      ? "People"
      : location.pathname === alloyPath("/alloy/messages/new")
        ? "New Conversation"
        : primaryDestination === "flux"
          ? "Flux AI"
          : location.pathname.startsWith(alloyPath("/alloy/search"))
            ? params.get("scope") === "messages"
              ? "Search Direct Messages"
              : "Search"
            : community
              ? community.name
              : location.pathname.startsWith(alloyPath("/alloy/messages"))
                ? privateConversation && current && !isDirectConversation(current)
                  ? "Conversation"
                  : "Direct Messages"
                : location.pathname.startsWith(alloyPath("/alloy/communities"))
                  ? "Hubs"
                  : "Home Base";
  const navigationWasOpen = useRef(navigationOpen);
  navigationWasOpen.current = navigationOpen;
  useEffect(() => {
    setNavigationOpen(false);
    if (navigationWasOpen.current) requestAnimationFrame(() => main.current?.focus());
  }, [location.key, communityId]);
  useEffect(() => {
    if (!navigationOpen) return;
    back.current?.focus();
    const viewport = window.matchMedia("(min-width: 900px)");
    const resize = () => {
      if (viewport.matches) setNavigationOpen(false);
    };
    viewport.addEventListener("change", resize);
    return () => viewport.removeEventListener("change", resize);
  }, [navigationOpen]);
  function returnToContent() {
    setNavigationOpen(false);
    requestAnimationFrame(() => toggle.current?.focus());
  }
  const mobileNavigation = (
    <button
      ref={toggle}
      className="alloy-navigation-toggle"
      onClick={() => setNavigationOpen(true)}
      aria-controls="alloy-navigation"
      aria-expanded={navigationOpen}
      aria-label="Navigation"
    >
      <List size={18} />
    </button>
  );
  const foundryLink = (
    <Link
      className="alloy-foundry-link"
      to="https://joinfoundry.xyz"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Open Foundry (Opens in a New Tab)"
    >
      Foundry <ArrowUpRight size={18} />
    </Link>
  );
  const fallbackCrumbs: AlloyBreadcrumb[] = community
    ? [
        { label: "Hubs", to: alloyPath("/alloy/communities") },
        { label: community.name, to: alloyPath(`/alloy/communities/${community.id}`) },
        {
          label:
            current?.subject ||
            (location.pathname.includes("/settings")
              ? "Settings"
              : params.get("view") === "board"
                ? "Kanban Board"
                : params.get("view") === "work"
                  ? "Workbench"
                  : "Briefing")
        },
        ...(location.pathname.endsWith("/ownership") ? [{ label: "Transfer Ownership" }] : [])
      ]
    : contextPending
      ? [{ label: contextLabel }]
      : location.pathname.startsWith(alloyPath("/alloy/settings"))
        ? [
            { label: "Settings", to: alloyPath("/alloy/settings") },
            {
              label: location.pathname.endsWith("/notifications")
                ? "Notifications"
                : location.pathname.endsWith("/communication")
                  ? "Communication"
                  : location.pathname.endsWith("/profile")
                    ? "Profile"
                    : "Appearance"
            }
          ]
        : privateConversation && current
          ? [
              { label: "Direct Messages", to: alloyPath("/alloy/messages") },
              { label: current.subject }
            ]
          : location.pathname === alloyPath("/alloy/messages/new")
            ? [
                { label: "Direct Messages", to: alloyPath("/alloy/messages") },
                { label: "New Conversation" }
              ]
            : location.pathname === alloyPath("/alloy/communities")
              ? [{ label: "Hubs", to: alloyPath("/alloy/communities") }, { label: "Explore" }]
              : location.pathname === alloyPath("/alloy/communities/new")
                ? [
                    { label: "Hubs", to: alloyPath("/alloy/communities") },
                    { label: "Create a Hub" }
                  ]
                : location.pathname.startsWith(alloyPath("/alloy/invites/"))
                  ? [{ label: "Invitation" }]
                  : [{ label: title }];
  const crumbs = pageContext?.key === location.key ? pageContext.crumbs : fallbackCrumbs;
  // The shell stays mounted; only the routed screen waits for the account's
  // appearance (first visit on a device) or for its conversation/Hub context.
  const routePending = !settings.appearanceReady ? !settings.error : contextPending;
  const content = !settings.appearanceReady ? (
    settings.error ? (
      <div className="alloy-page">
        <ErrorNotice error={settings.error} retry={() => void settings.refresh()} />
      </div>
    ) : (
      <PagePending label="Loading Your Alloy Settings…" />
    )
  ) : contextPending ? (
    <PagePending label={contextLabel} />
  ) : undefined;
  return (
    <AlloyPageContextSetter.Provider value={setPageContext}>
      <div
        ref={shell}
        className="alloy-app alloy-layout"
        data-font-scale={appearance.textSize}
        data-density={appearance.density}
        data-navigation={navigationOpen ? "navigation" : "content"}
        data-input-mode={inputMode}
        onPointerDownCapture={() => setInputMode("pointer")}
        onKeyDownCapture={event => {
          if (event.key === "Tab") setInputMode("keyboard");
        }}
      >
        <a className="alloy-skip" href="#alloy-main">
          Skip to content
        </a>
        <Link className="alloy-shell-brand" to={alloyPath("/alloy")} aria-label="Alloy Home Base">
          <img src="/media/alloy-mark.svg?v=copper" alt="" width={32} height={32} />
          <span>alloy</span>
        </Link>
        <header
          className="alloy-toolbar alloy-context-toolbar"
          data-context-pending={contextPending || undefined}
          aria-busy={contextPending || undefined}
        >
          {mobileNavigation}
          <nav className="alloy-context-path" aria-label="Current Location">
            {crumbs.map((crumb, index) => (
              <span className="alloy-breadcrumb" key={`${index}:${crumb.label}`}>
                {index > 0 && <span aria-hidden="true">/</span>}
                {crumb.to && index < crumbs.length - 1 ? (
                  <Link to={crumb.to}>{crumb.label}</Link>
                ) : (
                  <strong>{crumb.label}</strong>
                )}
              </span>
            ))}
          </nav>
          <div className="alloy-context-actions">
            {foundryLink}
            <ThemeToggle className="alloy-icon" />
          </div>
        </header>
        <aside
          className="alloy-sidebar"
          id="alloy-navigation"
          aria-label="Your Alloy"
          onClick={event => {
            if (navigationOpen && (event.target as Element).closest("a[href]")) {
              setNavigationOpen(false);
              requestAnimationFrame(() => main.current?.focus());
            }
          }}
        >
          <button ref={back} className="alloy-navigation-back" onClick={returnToContent}>
            <ArrowLeft size={18} />
            Back to Content
          </button>
          <form
            className="alloy-toolbar-search alloy-sidebar-search"
            role="search"
            onSubmit={event => {
              event.preventDefault();
              navigate(
                alloyPath(
                  `/alloy/search${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`
                )
              );
            }}
          >
            <MagnifyingGlass size={18} />
            <input
              ref={searchField}
              type="search"
              aria-label="Search Alloy"
              aria-keyshortcuts={searchShortcut}
              placeholder="Search Alloy"
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
          </form>
          <div className="alloy-sidebar-scroll">
            <nav className="alloy-workspace-nav" aria-label="Workspace">
              <Link
                to={alloyPath("/alloy")}
                className={primaryDestination === "home" ? "active" : undefined}
                aria-current={primaryDestination === "home" ? "page" : undefined}
              >
                <House size={20} />
                <span>Home Base</span>
              </Link>
              <Link
                to={alloyPath("/alloy/messages")}
                className={
                  primaryDestination === "messages" && current?.service !== "flux"
                    ? "active"
                    : undefined
                }
                aria-current={
                  primaryDestination === "messages" && current?.service !== "flux"
                    ? "page"
                    : undefined
                }
              >
                <ChatCircle size={20} />
                <span>Direct Messages</span>
                {unread > 0 && (
                  <span className="alloy-sidebar-unread" aria-label={`${unread} Unread`}>
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </Link>
              <NavLink to={alloyPath("/alloy/people")}>
                <UsersThree size={20} />
                <span>People</span>
              </NavLink>
            </nav>
            <section
              className="alloy-sidebar-hubs"
              aria-label={community ? "Selected Hub" : "Your Hubs"}
            >
              {community && <h2 className="alloy-sidebar-section-label">Hub</h2>}
              <HubSelector
                hubs={communities}
                selected={community}
                next={home?.pages?.hubs}
                loading={loading}
                loadMore={() => loadPage("hubs", undefined, home?.pages?.hubs)}
              />
              {community && (
                <nav className="alloy-sidebar-space" aria-label={`${community.name} navigation`}>
                  <Link
                    to={alloyPath(`/alloy/communities/${community.id}`)}
                    className={
                      !current && !params.get("view") && !location.pathname.includes("/settings")
                        ? "active"
                        : undefined
                    }
                    aria-current={
                      !current && !params.get("view") && !location.pathname.includes("/settings")
                        ? "page"
                        : undefined
                    }
                  >
                    <FileText size={20} />
                    <span>Briefing</span>
                  </Link>
                  <Link
                    to={alloyPath(`/alloy/communities/${community.id}?view=work`)}
                    className={
                      params.get("view") === "work" || params.has("artifact") ? "active" : undefined
                    }
                    aria-current={
                      params.get("view") === "work" || params.has("artifact") ? "page" : undefined
                    }
                  >
                    <Cube size={20} />
                    <span>Workbench</span>
                  </Link>
                  <Link
                    to={alloyPath(`/alloy/communities/${community.id}?view=board`)}
                    className={params.get("view") === "board" ? "active" : undefined}
                    aria-current={params.get("view") === "board" ? "page" : undefined}
                  >
                    <Kanban size={20} />
                    <span>Kanban Board</span>
                  </Link>
                  <button
                    type="button"
                    className="alloy-rooms-trigger"
                    aria-expanded={roomsOpen}
                    aria-controls="alloy-context-rooms"
                    onClick={() => {
                      setRoomsOpen(open => !open);
                      if (!Object.hasOwn(home?.pages || {}, `rooms:${community.id}`))
                        void paging.run(() => loadPage("rooms", community.id));
                    }}
                  >
                    <ChatCircle size={20} />
                    <span>Rooms</span>
                    <CaretDown size={16} />
                  </button>
                  {roomsOpen && (
                    <div id="alloy-context-rooms" className="alloy-context-rooms">
                      {home?.conversations
                        .filter(room => room.communityId === community.id)
                        .map(room => (
                          <NavLink key={room.id} to={alloyPath(`/alloy/messages/${room.id}`)}>
                            <Hash size={18} />
                            <span className="alloy-room-label">
                              <span>{room.subject}</span>
                              {room.fluxEnabled && (
                                <img
                                  src={FLUX_AVATAR}
                                  className="alloy-room-flux"
                                  width={16}
                                  height={16}
                                  alt="Flux Enabled"
                                />
                              )}
                            </span>
                            {room.unread > 0 && (
                              <span className="alloy-sidebar-unread">
                                {room.unread > 99 ? "99+" : room.unread}
                              </span>
                            )}
                          </NavLink>
                        ))}
                      {paging.pending && (
                        <p>
                          <InlineLoader status label="Loading Rooms…" />
                        </p>
                      )}
                      {home?.pages?.[`rooms:${community.id}`] && (
                        <button
                          type="button"
                          disabled={paging.pending}
                          onClick={() =>
                            void paging.run(() =>
                              loadPage("rooms", community.id, home.pages?.[`rooms:${community.id}`])
                            )
                          }
                        >
                          More Rooms
                        </button>
                      )}
                      {community.permissions?.manageRooms && (
                        <Link to={alloyPath(`/alloy/communities/${community.id}/settings/rooms`)}>
                          <Plus size={18} />
                          Manage Rooms
                        </Link>
                      )}
                    </div>
                  )}
                </nav>
              )}
              <ErrorNotice error={paging.error} />
            </section>
            <nav className="alloy-workspace-nav alloy-sidebar-tools" aria-label="Tools">
              <Link
                to={alloyPath("/alloy/flux")}
                className={
                  primaryDestination === "flux" || current?.service === "flux"
                    ? "active"
                    : undefined
                }
                aria-current={
                  primaryDestination === "flux" || current?.service === "flux" ? "page" : undefined
                }
              >
                <img src={FLUX_AVATAR} alt="" width={24} height={24} />
                <span>Flux AI</span>
              </Link>
            </nav>
          </div>
        </aside>
        <div
          className="alloy-sidebar-account"
          onClick={event => {
            const anchor = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
            if (navigationOpen && anchor) {
              setNavigationOpen(false);
              requestAnimationFrame(() => main.current?.focus());
            }
          }}
        >
          <Link to={alloyPath("/alloy/settings")} className="alloy-sidebar-profile">
            <Avatar person={person} />
            <span>
              <strong>{person.name}</strong>
            </span>
          </Link>
          <AlloyAccountMenu />
        </div>
        <div className="alloy-content">
          <div className="alloy-shell-status">
            <ErrorNotice error={routeContext?.error || error} retry={() => void refresh()} />
          </div>
          <main
            ref={main}
            id="alloy-main"
            className="alloy-main"
            tabIndex={-1}
            aria-busy={routePending || undefined}
          >
            <PageLoadingScope resetKey={location.pathname}>
              {content || (
                <Routes>
                  <Route index element={<HomeScreen />} />
                  <Route path="flux" element={<FluxScreen />} />
                  <Route path="flux/billing" element={<FluxBillingScreen />} />
                  <Route path="messages" element={<Conversations />} />
                  <Route path="people" element={<PeopleDirectory />} />
                  <Route path="messages/new" element={<NewConversationScreen />} />
                  <Route path="messages/:conversationId" element={<ConversationScreen />} />
                  <Route path="communities" element={<Communities />} />
                  <Route path="communities/new" element={<CommunitySetup />} />
                  <Route path="communities/:communityId" element={<CommunityScreen />} />
                  <Route path="communities/:communityId/settings" element={<CommunitySettings />} />
                  <Route
                    path="communities/:communityId/settings/:section"
                    element={<CommunitySettings />}
                  />
                  <Route path="settings" element={<AlloySettings />} />
                  <Route
                    path="settings/notifications"
                    element={<AlloySettings section="notifications" />}
                  />
                  <Route
                    path="settings/communication"
                    element={<AlloySettings section="communication" />}
                  />
                  <Route path="settings/profile" element={<AlloySettings section="profile" />} />
                  <Route path="invites/:inviteId" element={<InviteScreen />} />
                  <Route path="live" element={<LiveScreen />} />
                  <Route path="search" element={<SearchScreen />} />
                  <Route
                    path="*"
                    element={
                      <Empty title="This Page Is Unavailable">
                        <Link to={alloyPath("/alloy")}>Back to Home Base</Link>
                      </Empty>
                    }
                  />
                </Routes>
              )}
            </PageLoadingScope>
          </main>
        </div>
        <UsageLimitNotice />
        <UploadManagerHost />
      </div>
    </AlloyPageContextSetter.Provider>
  );
}
function AlloyAccountMenu() {
  const navigate = useNavigate(),
    location = useLocation(),
    [pending, setPending] = useState(false),
    [error, setError] = useState<string>();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  useEffect(() => {
    setAnchor(null);
  }, [location.key]);
  const logout = async (both: boolean) => {
    if (pending) return;
    setPending(true);
    setError(undefined);
    try {
      await (both ? authClient.logoutAll() : authClient.logout());
      setAnchor(null);
      navigate(authenticationPath("/sign-in", "alloy"), { replace: true });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Sign out could not be completed. Try again."
      );
    } finally {
      setPending(false);
    }
  };
  return (
    <>
      <button
        type="button"
        className="alloy-icon alloy-account-trigger"
        aria-label="Account Menu"
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        onClick={event => {
          const trigger = event.currentTarget;
          setAnchor(current => (current ? null : trigger));
        }}
        onKeyDown={event => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setAnchor(event.currentTarget);
          }
        }}
      >
        <GearSix size={18} />
      </button>
      <ActionPopover
        anchor={anchor}
        title="Account Menu"
        close={() => setAnchor(null)}
        menu
        align="end"
        width={230}
        className="alloy-account-actions"
        topLayer
      >
        <Link
          role="menuitem"
          tabIndex={-1}
          to={alloyPath("/alloy/settings")}
          onClick={() => setAnchor(null)}
        >
          Settings
        </Link>
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          disabled={pending}
          onClick={() => void logout(false)}
        >
          {pending ? <InlineLoader label="Signing Out…" /> : "Sign Out"}
        </button>
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          disabled={pending}
          onClick={() => void logout(true)}
        >
          Sign Out of Both Apps
        </button>
        {error && <p role="alert">{error}</p>}
      </ActionPopover>
    </>
  );
}
function HomeScreen() {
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
        to={alloyPath(
          `/alloy/messages/${conversation.id}?message=${encodeURIComponent(alert.id)}`
        )}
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

function LiveScreen() {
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
