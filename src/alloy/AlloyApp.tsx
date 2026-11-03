import { usePageScroll } from "../app/usePageScroll";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useMatch,
  useNavigate,
} from "react-router-dom";
import {
  ArrowUpRight,
  ChatCircle,
  House,
  MagnifyingGlass,
  Plus,
  UsersThree,
  GearSix,
  Hash,
  List,
  ArrowLeft,
  SquaresFour,
  FolderOpen,
  Kanban,
  CaretUpDown,
} from "@phosphor-icons/react";
import { useApp, usePerson } from "../app/state";
import { useAction, useAlloy, useAlloyUnread, useResource } from "./state";
import {
  Avatar,
  CommunityArtwork,
  Empty,
  ErrorNotice,
  Loading,
  PageTitle,
  ConversationCard,
  ConversationAvatar,
  FLUX_AVATAR,
  spaceTypeLabel,
  Status,
} from "./ui";
import {
  Conversations,
  ConversationScreen,
  NewConversationScreen,
} from "./Conversation";
import {
  Communities,
  CommunityScreen,
  CommunitySetup,
  CommunitySettings,
  InviteScreen,
} from "./Communities";
import { SearchScreen } from "./Search";
import { AlloyPreferencesProvider, useAlloyPreferences } from "./preferences";
import { FluxBillingScreen } from "./Flux";
import { AlloySettings } from "./Settings";
import { PeopleDirectory } from "./People";
import { directConversations, isDirectConversation } from "./conversations";
import { alloyApi, type Community } from "./api";
import { AlloyTooltips } from "./Tooltips";
import { removeRetiredMessageDrafts } from "./retiredMessageDrafts";
import { authClient } from "../services/api";
import { authenticationPath } from "../domain/application";
import { NextSteps } from "../onboarding/NextSteps";
import "./alloy.css";
import "./alloy-desktop.css";
import { MyFiles } from "../files/MyFiles";
import { UploadButton } from "../uploads/UploadManager";
import { ActionPopover } from "./ActionPopover";

export { useAlloyUnread, AlloyUnreadBridge } from "./state";
export function AlloyApp() {
  useEffect(() => {
    try { removeRetiredMessageDrafts(localStorage); } catch (error) {
      console.warn("Alloy could not remove obsolete message drafts from browser storage.", error);
    }
  }, []);
  return <><AlloyTooltips /><AlloyContent /></>;
}
function AlloyContent() {
  useLayoutEffect(() => {
    document.documentElement.removeAttribute("data-alloy-startup");
  }, []);
  const { appLoading, loadError, refresh, mfaChallenge } = useApp();
  const person = usePerson(),
    location = useLocation();
  if (appLoading)
    return (
      <div className="alloy-app alloy-gate">
        <ErrorNotice error={loadError} retry={() => void refresh()} />
        <Loading label="Opening Alloy..." />
      </div>
    );
  if (!person || mfaChallenge)
    return (
      <div className="alloy-app alloy-gate">
        <Link className="alloy-wordmark" to="/alloy">
          <img src="/media/alloy-emblem.svg?v=amber" alt="" width={32} height={32} />
          Alloy<span>by Foundry</span>
        </Link>
        <Empty
          title={
            mfaChallenge
              ? "Complete Your Sign-in"
              : "A Place to Make Things Together"
          }
        >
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
      <Shell />
    </AlloyPreferencesProvider>
  );
}
function focusConversationRequest(id: string) {
  const target = document.getElementById(`alloy-request-${id}`);
  target?.scrollIntoView({ block: "start" });
  target?.focus({ preventScroll: true });
}
function communityInitials(name: string) {
  const words = name.trim().split(/\s+/);
  return (
    words.length > 1
      ? words.slice(0, 2).map((word) => Array.from(word)[0])
      : Array.from(words[0]).slice(0, 2)
  )
    .join("")
    .toLocaleUpperCase();
}
function HubSelector({ hubs, selected, next, loading, loadMore }: { hubs: Community[]; selected?: Community; next?: string; loading: boolean; loadMore: () => Promise<unknown> }) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null), action = useAction();
  const location = useLocation();
  useEffect(() => { setAnchor(null); }, [location.key]);
  const choices = [...new Map([...hubs, ...(selected && selected.joined !== false ? [selected] : [])].map(hub => [hub.id, hub])).values()];
  return <div className="alloy-hub-selector">
    <button type="button" className="alloy-hub-trigger" aria-label={selected ? `Switch Hub: ${selected.name}` : "Switch Hub"} aria-haspopup="menu" aria-expanded={!!anchor} onClick={event => { const trigger = event.currentTarget; setAnchor(current => current ? null : trigger); }} onKeyDown={event => { if (event.key === "ArrowDown") { event.preventDefault(); setAnchor(event.currentTarget); } }}><span>{selected?.name || "Your Hubs"}</span>{!!selected?.unread && <span className="alloy-hub-unread" aria-label={`${selected.unread} Unread`}>{selected.unread > 99 ? "99+" : selected.unread}</span>}<CaretUpDown size={14} /></button>
    <ActionPopover anchor={anchor} title="Your Hubs" close={() => setAnchor(null)} menu placement="bottom" width={310} className="alloy-hub-menu" topLayer><h2>Your Hubs</h2><nav aria-label="Switch Hub">{choices.map(hub => <Link key={hub.id} role="menuitem" tabIndex={-1} to={`/alloy/communities/${hub.id}`} aria-current={hub.id === selected?.id ? "page" : undefined}><span><strong>{hub.name}</strong><small>{spaceTypeLabel(hub.template)}</small></span>{!!hub.unread && <span className="alloy-hub-unread" aria-label={`${hub.unread} Unread`}>{hub.unread > 99 ? "99+" : hub.unread}</span>}</Link>)}</nav>{!choices.length && <p>{loading ? "Loading Hubs…" : "No Joined Hubs"}</p>}{next && <button type="button" role="menuitem" tabIndex={-1} className="alloy-secondary" disabled={action.pending} onClick={() => void action.run(loadMore)}>{action.pending ? "Loading…" : "More Hubs"}</button>}<ErrorNotice error={action.error} /><div className="alloy-hub-menu-actions"><Link role="menuitem" tabIndex={-1} to="/alloy/communities"><UsersThree size={16} />Explore Hubs</Link><Link role="menuitem" tabIndex={-1} to="/alloy/communities/new"><Plus size={16} />Create a Hub</Link></div></ActionPopover>
  </div>;
}
function Shell() {
  const settings = useAlloyPreferences();
  const shell = useRef<HTMLDivElement>(null);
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
    return () => { viewport.removeEventListener("resize", resize); viewport.removeEventListener("scroll", resize); };
  }, [settings.appearanceReady]);

  const { home, loading, error, routeContext, refresh, loadPage } = useAlloy(),
    person = usePerson()!,
    unread = home?.directUnread ?? directConversations(home?.conversations || []).reduce((count, c) => count + c.unread, 0);
  const paging = useAction();
  const { preferences } = settings;
  const appearance = preferences.appearance;
  const navigate = useNavigate(),
    location = useLocation();
  const [query, setQuery] = useState("");
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [inputMode, setInputMode] = useState("none");
  const toggle = useRef<HTMLButtonElement>(null),
    back = useRef<HTMLButtonElement>(null);
  const conversationRoute = useMatch("/alloy/messages/:conversationId");
  const spaceRoute = useMatch("/alloy/communities/:communityId/*");
  const conversationId = conversationRoute?.params.conversationId;
  const current = home?.conversations.find((c) => c.id === conversationId) || routeContext?.conversation;
  const communityId =
    current?.communityId ||
    (spaceRoute?.params.communityId !== "new"
      ? spaceRoute?.params.communityId
      : undefined);
  const messagesRoute =
    location.pathname === "/alloy/messages" ||
    location.pathname.startsWith("/alloy/messages/") ||
    location.pathname === "/alloy/search" && new URLSearchParams(location.search).get("scope") === "messages";
  // Ownership must resolve before a channel can be classified as a personal conversation.
  const primaryDestination = communityId
    ? `space:${communityId}`
    : messagesRoute && (!conversationId || conversationId === "new" || (current && isDirectConversation(current)))
      ? "messages"
      : location.pathname === "/alloy/flux"
        ? "flux"
      : /^\/alloy\/?$/.test(location.pathname)
        ? "home"
        : undefined;
  usePageScroll("#alloy-main");
  const sidebarMode = communityId ? "communities" : "people";
  const community = home?.communities.find((c) => c.id === communityId) || routeContext?.community;
  const privateConversation = !!conversationId && conversationId !== "new";
  const privateHub = !!spaceRoute?.params.communityId && spaceRoute.params.communityId !== "new";
  const contextResolved = privateConversation
    ? !!current && (!current.communityId || !!community) || !!routeContext?.resolved
    : privateHub ? !!community || !!routeContext?.resolved : true;
  const contextPending = !contextResolved;
  const contextLabel = privateConversation ? "Opening Conversation…" : "Opening Hub…";
  const communities = home?.communities.filter((c) => c.joined !== false) || [];
  const conversations =
    directConversations(home?.conversations || []);
  const directInvitations = (home?.conversationRequests || []).filter(isDirectConversation);
  const params = new URLSearchParams(location.search);
  const title = location.pathname.startsWith("/alloy/settings")
    ? "Settings"
    : location.pathname.startsWith("/alloy/files")
      ? "My Files"
    : location.pathname === "/alloy/people"
      ? "People"
    : location.pathname === "/alloy/messages/new"
      ? "New Conversation"
    : location.pathname === "/alloy/flux"
      ? "Flux AI"
    : location.pathname.startsWith("/alloy/search")
      ? params.get("scope") === "messages" ? "Search Direct Messages" : "Search"
      : community
        ? community.name
        : location.pathname.startsWith("/alloy/messages")
          ? privateConversation && current && !isDirectConversation(current) ? "Conversation" : "Direct Messages"
          : location.pathname.startsWith("/alloy/communities")
            ? "Hubs"
            : "Home Base";
  useEffect(() => {
    setNavigationOpen(false);
    if (navigationOpen)
      requestAnimationFrame(() =>
        document.getElementById("alloy-main")?.focus(),
      );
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
      to="/"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Open Foundry (Opens in a New Tab)"
    >
      Open Foundry <ArrowUpRight size={18} />
    </Link>
  );
  if (!settings.appearanceReady) return <main id="alloy-main" className="alloy-app alloy-gate alloy-appearance-pending" tabIndex={-1}>
    {settings.error ? <ErrorNotice error={settings.error} retry={() => void settings.refresh()} /> : <Loading label="Loading Your Alloy Settings…" />}
  </main>;
  return (
    <div
      ref={shell}
      className="alloy-app alloy-layout"
      data-font-scale={appearance.textSize}
      data-density={appearance.density}
      data-reduced-motion={appearance.reducedMotion ? "true" : "false"}
      data-navigation={navigationOpen ? "navigation" : "content"}
      data-input-mode={inputMode}
      onPointerDownCapture={() => setInputMode("pointer")}
      onKeyDownCapture={(event) => {
        if (event.key === "Tab") setInputMode("keyboard");
      }}
    >
      <a className="alloy-skip" href="#alloy-main">
        Skip to content
      </a>
      <header className="alloy-toolbar alloy-context-toolbar" data-context-pending={contextPending || undefined} aria-busy={contextPending || undefined}>
        {mobileNavigation}
        <Link className="alloy-header-brand" to="/alloy" aria-label="Alloy Home Base"><img src="/media/alloy-emblem.svg?v=amber" alt="" width={24} height={24} /><span>Alloy</span></Link>
        <nav className="alloy-context-path" aria-label="Current Location"><span aria-hidden="true">/</span><HubSelector hubs={communities} selected={community} next={home?.pages?.hubs} loading={loading} loadMore={() => loadPage("hubs", undefined, home?.pages?.hubs)} /><span aria-hidden="true">/</span><span className="alloy-context-section">{contextPending ? contextLabel : current?.subject || (community ? location.pathname.includes("/settings") ? "Hub Settings" : params.get("view") === "board" ? "Kanban Board" : params.get("view") === "work" ? "Workbench" : "Briefing" : privateConversation ? "Conversation Unavailable" : privateHub ? "Hub Unavailable" : title)}</span></nav>
        <div className="alloy-context-actions">{community && <div className="alloy-hub-context-actions"><Link className="alloy-secondary" to={`/alloy/communities/${community.id}/settings/members`}><UsersThree size={16} /><span>Members{typeof community.memberCount === "number" ? ` · ${community.memberCount}` : ""}</span></Link>{community.permissions?.manageInvites && <Link className="alloy-secondary" to={`/alloy/communities/${community.id}/settings/invitations`}><Plus size={16} />Invite</Link>}{(community.permissions?.owner || community.permissions?.manageRooms || community.permissions?.manageMembers) && <Link className="alloy-icon" to={`/alloy/communities/${community.id}/settings`} aria-label="Hub Settings" data-tooltip="Hub Settings"><GearSix size={17} /></Link>}</div>}{foundryLink}</div>
        {contextPending && <div className="alloy-context-pending-actions" aria-hidden="true" />}
      </header>
      <aside
        className="alloy-sidebar"
        id="alloy-navigation"
        aria-label="Your Alloy"
        onClick={(event) => {
          const anchor = (event.target as Element).closest<HTMLAnchorElement>(
            "a[href]",
          );
          if (navigationOpen && anchor) {
            setNavigationOpen(false);
            if (!anchor.hash)
              requestAnimationFrame(() =>
                document.getElementById("alloy-main")?.focus(),
              );
          }
        }}
      >
        <button
          ref={back}
          className="alloy-navigation-back"
          onClick={returnToContent}
        >
          <ArrowLeft size={18} />
          Back
        </button>
        <form className="alloy-toolbar-search alloy-sidebar-search" role="search" onSubmit={event => { event.preventDefault(); if (query.trim()) navigate(`/alloy/search?q=${encodeURIComponent(query.trim())}`); }}><MagnifyingGlass size={16} /><input type="search" aria-label="Search Alloy" placeholder="Search Alloy" value={query} onChange={event => setQuery(event.target.value)} /></form>
        <div className="alloy-sidebar-scroll">
          <nav className="alloy-workspace-nav" aria-label="Workspace">
            <h2>Workspace</h2>
            <Link to="/alloy" className={primaryDestination === "home" ? "active" : undefined} aria-current={primaryDestination === "home" ? "page" : undefined}><House size={17} /><span>Home Base</span></Link>
            <Link to="/alloy/messages" className={primaryDestination === "messages" ? "active" : undefined} aria-current={primaryDestination === "messages" ? "page" : undefined}><ChatCircle size={17} /><span>Direct Messages</span>{unread > 0 && <span className="alloy-sidebar-unread" aria-label={`${unread} Unread`}>{unread > 99 ? "99+" : unread}</span>}</Link>
            <NavLink to="/alloy/people"><UsersThree size={17} /><span>People</span></NavLink>
          </nav>
          <div className="alloy-sidebar-heading"><h2>{community ? "Hub" : "Direct Messages"}</h2></div>
          <section
            id="alloy-sidebar-communities"
            aria-label="Selected Hub"
            hidden={sidebarMode !== "communities"}
          >
            {loading && !home ? (
              <p className="alloy-sidebar-empty" role="status">
                Loading hubs…
              </p>
            ) : community ? (
              [community].map((item) => {
                const destination = location.pathname === `/alloy/communities/${item.id}`
                  ? params.get("view") || "overview"
                  : null;
                const rooms =
                    home?.conversations.filter(
                      (room) => room.communityId === item.id,
                    ) || [];
                return (
                  <div
                    className="alloy-sidebar-community"
                    key={item.id}
                    data-current={item.id === communityId ? "true" : "false"}
                  >
                      <nav
                        id={`alloy-space-nav-${item.id}`}
                        className="alloy-sidebar-space"
                        aria-label={`${item.name} navigation`}
                      >
                        <Link
                          to={`/alloy/communities/${item.id}`}
                          className={destination === "overview" ? "active" : undefined}
                          aria-current={destination === "overview" ? "page" : undefined}
                        >
                          <SquaresFour size={18} />
                          <span>Briefing</span>
                        </Link>
                        <Link
                          to={`/alloy/communities/${item.id}?view=work`}
                          className={destination === "work" ? "active" : undefined}
                          aria-current={destination === "work" ? "page" : undefined}
                        >
                          <FolderOpen size={18} />
                          <span>Workbench</span>
                        </Link>
                        <Link to={`/alloy/communities/${item.id}?view=board`} className={destination === "board" ? "active" : undefined} aria-current={destination === "board" ? "page" : undefined}><Kanban size={18} /><span>Kanban Board</span></Link>
                        <div className="alloy-sidebar-channel-heading">
                          <h2>Rooms</h2>
                          {item.permissions?.manageRooms && (
                            <Link
                              className="alloy-icon alloy-create-channel"
                              to={`/alloy/communities/${item.id}/settings/rooms`}
                              aria-label="Create a Room"
                              data-tooltip="Create a Room"
                            >
                              <Plus size={18} />
                            </Link>
                          )}
                        </div>
                        {rooms.map((room) => (
                          <NavLink
                            key={room.id}
                            to={`/alloy/messages/${room.id}`}
                            end
                          >
                            <Hash size={18} />
                            <span className="alloy-room-label"><span>{room.subject}</span>{room.fluxEnabled === true && <img className="alloy-room-flux" src={FLUX_AVATAR} width={16} height={16} alt="Flux Enabled" />}</span>
                            {room.unread > 0 && (
                              <span
                                className="alloy-sidebar-unread"
                                aria-label={`${room.unread} unread`}
                              >
                                {room.unread > 99 ? "99+" : room.unread}
                              </span>
                            )}
                          </NavLink>
                        ))}
                        {!Object.hasOwn(home?.pages || {}, `rooms:${item.id}`) ? <button onClick={() => void paging.run(() => loadPage("rooms", item.id))} disabled={paging.pending}>Show Rooms</button> : !rooms.length && <p>No rooms available yet.</p>}
                        {home?.pages?.[`rooms:${item.id}`] && <button onClick={() => void paging.run(() => loadPage("rooms", item.id, home.pages?.[`rooms:${item.id}`]))} disabled={paging.pending}>More Rooms</button>}
                      </nav>
                  </div>
                );
              })
            ) : (
              <p className="alloy-sidebar-empty">
                Choose a Hub From the Header.
              </p>
            )}
            <ErrorNotice error={paging.error} />

          </section>
          <section
            id="alloy-sidebar-people"
            aria-label="Direct Messages and Invitations"
            hidden={sidebarMode !== "people"}
          >
            <nav
              className="alloy-sidebar-conversations"
              aria-label="Direct Messages and Invitations"
            >
              {home?.pages?.invitations && <button disabled={paging.pending} onClick={() => void paging.run(() => loadPage("invitations", undefined, home.pages?.invitations))}>More Invitations</button>}
              {directInvitations.map((invitation) => (
                <Link
                  key={invitation.id}
                  to={`/alloy#${encodeURIComponent(`alloy-request-${invitation.id}`)}`}
                  onClick={() =>
                    requestAnimationFrame(() =>
                      focusConversationRequest(invitation.id),
                    )
                  }
                >
                  <span className="alloy-sidebar-conversation-icon">
                    <UsersThree size={18} />
                  </span>
                  <span className="alloy-sidebar-conversation-copy">
                    <strong>{invitation.subject}</strong>
                    <small>Group invitation</small>
                  </span>
                </Link>
              ))}
              {conversations.map((conversation) => (
                  <NavLink
                    key={conversation.id}
                    to={`/alloy/messages/${conversation.id}`}
                  >
                    <ConversationAvatar conversation={conversation} small />
                    <span className="alloy-sidebar-conversation-copy">
                      <strong>{conversation.subject}</strong>
                      {conversation.lastMessage && (
                        <small>{conversation.lastMessage}</small>
                      )}
                    </span>
                    {conversation.unread > 0 && (
                      <span
                        className="alloy-sidebar-unread"
                        aria-label={`${conversation.unread} unread`}
                      >
                        {conversation.unread > 99 ? "99+" : conversation.unread}
                      </span>
                    )}
                  </NavLink>
              ))}
            </nav>
            {loading && !home ? (
              <p className="alloy-sidebar-empty" role="status">
                Loading direct messages…
              </p>
            ) : (
              !conversations.length &&
              !directInvitations.length && (
                <p className="alloy-sidebar-empty">
                  Start a direct conversation when you are ready.
                </p>
              )
            )}
          </section>
          <nav className="alloy-workspace-nav alloy-sidebar-tools" aria-label="Tools">
            <h2>Tools</h2>
            <NavLink to="/alloy/files"><FolderOpen size={17} /><span>My Files</span></NavLink>
            <UploadButton />
            <NavLink to="/alloy/flux"><img src={FLUX_AVATAR} alt="" width={17} height={17} /><span>Flux AI</span></NavLink>
          </nav>
        </div>
      </aside>
      <div
        className="alloy-sidebar-account"
        onClick={(event) => {
          const anchor = (event.target as Element).closest<HTMLAnchorElement>(
            "a[href]",
          );
          if (navigationOpen && anchor) {
            setNavigationOpen(false);
            requestAnimationFrame(() =>
              document.getElementById("alloy-main")?.focus(),
            );
          }
        }}
      >
        <Link to="/alloy/settings" className="alloy-sidebar-profile">
          <Avatar person={person} />
          <span>
            <strong>{person.name}</strong>
            <small>@{person.handle}</small>
          </span>
        </Link>
        <AlloyAccountMenu />
      </div>
      <div className="alloy-content">
        <div className="alloy-shell-status">
          <ErrorNotice error={routeContext?.error || error} retry={() => void refresh()} />
        </div>
        <main id="alloy-main" className="alloy-main" tabIndex={-1}>
          {contextPending ? <Loading label={contextLabel} /> : <Routes>
            <Route index element={<HomeScreen />} />
            <Route path="flux" element={<FluxBillingScreen />} />
            <Route path="files" element={<MyFiles />} />
            <Route path="messages" element={<Conversations />} />
            <Route path="people" element={<PeopleDirectory />} />
            <Route path="messages/new" element={<NewConversationScreen />} />
            <Route
              path="messages/:conversationId"
              element={<ConversationScreen />}
            />
            <Route path="communities" element={<Communities />} />
            <Route path="communities/new" element={<CommunitySetup />} />
            <Route
              path="communities/:communityId"
              element={<CommunityScreen />}
            />
            <Route
              path="communities/:communityId/settings"
              element={<CommunitySettings />}
            />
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
            <Route
              path="settings/account"
              element={<AlloySettings section="account" />}
            />
            <Route path="invites/:inviteId" element={<InviteScreen />} />
            <Route path="live" element={<LiveScreen />} />
            <Route path="search" element={<SearchScreen />} />
            <Route
              path="*"
              element={
                <Empty title="This Page Is Unavailable">
                  <Link to="/alloy">Back to Home Base</Link>
                </Empty>
              }
            />
          </Routes>}
        </main>
      </div>
    </div>
  );
}
function AlloyAccountMenu() {
  const navigate = useNavigate(), [pending, setPending] = useState(false), [error, setError] = useState<string>();
  const menu = useRef<HTMLDetailsElement>(null);
  const logout = async (both: boolean) => {
    if (pending) return;
    setPending(true); setError(undefined);
    try { await (both ? authClient.logoutAll() : authClient.logout()); navigate(authenticationPath("/sign-in", "alloy"), { replace: true }); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Sign out could not be completed. Try again."); }
    finally { setPending(false); }
  };
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === "Escape" && menu.current?.open) { menu.current.open = false; menu.current.querySelector("summary")?.focus(); } };
    document.addEventListener("keydown", close); return () => document.removeEventListener("keydown", close);
  }, []);
  return <details ref={menu} className="alloy-account-menu"><summary className="alloy-icon" aria-label="Account Menu"><GearSix size={18} /></summary><div className="alloy-account-actions"><Link to="/alloy/settings" onClick={() => { if (menu.current) menu.current.open = false; }}>Settings</Link><button disabled={pending} onClick={() => void logout(false)}>{pending ? "Signing Out…" : "Sign Out"}</button><button disabled={pending} onClick={() => void logout(true)}>Sign Out of Both Apps</button>{error && <p role="alert">{error}</p>}</div></details>;
}
function HomeScreen() {
  const location = useLocation();
  const requested = location.hash.startsWith("#alloy-request-") ? location.hash.slice("#alloy-request-".length) : undefined;
  const global = useAlloy(), activity = useResource(signal => alloyApi.activity(undefined, signal, requested), `alloy-activity:${requested || ""}`);
  const paging = useAction();
  const { loading, refresh } = global;
  const home = global.home ? { ...global.home, ...activity.data, conversations: [...new Map([...global.home.conversations, ...(activity.data?.conversations || [])].map(c => [c.id, c])).values()] } : undefined;
  async function loadMore() {
    const next = activity.data?.next; if (!next) return;
    await activity.loadMore(signal => alloyApi.activity(next, signal, requested), (previous, page) => previous ? { ...page, conversations: [...new Map([...previous.conversations, ...page.conversations].map(c => [c.id, c])).values()], artifacts: [...new Map([...(previous.artifacts || []), ...(page.artifacts || [])].map(a => [a.id, a])).values()], requests: [...new Map([...previous.requests, ...page.requests].map(r => [r.id, r])).values()], invites: [...new Map([...(previous.invites || []), ...(page.invites || [])].map(i => [i.id, i])).values()], conversationRequests: [...new Map([...(previous.conversationRequests || []), ...(page.conversationRequests || [])].map(i => [i.id, i])).values()] } : page);
  }
  const person = usePerson()!;
  const action = useAction(async () => { await Promise.all([refresh(), activity.refresh()]); });
  const communities =
    home?.communities.filter((community) => community.joined !== false) || [];
  const conversations = [...(home?.conversations || [])].sort(
    (first, second) =>
      (second.updatedAt || "").localeCompare(first.updatedAt || "") ||
      first.id.localeCompare(second.id),
  );
  const artifacts = (home?.artifacts || []).filter(artifact => conversations.some(conversation => conversation.id === artifact.conversationId));
  const recentConversations = directConversations(conversations);
  const pending = conversations.filter(
    (conversation) =>
      conversation.requestState === "pending" &&
      conversation.requestBy !== person.id,
  );
  const invitations = home?.conversationRequests || [];
  const attentionCount =
    (home?.requests.length || 0) +
    (home?.invites?.length || 0) +
    invitations.length +
    pending.length;
  const requestedInvitation = invitations.find(
    (invitation) =>
      location.hash ===
      `#${encodeURIComponent(`alloy-request-${invitation.id}`)}`,
  )?.id;
  useEffect(() => {
    if (loading || !requestedInvitation) return;
    focusConversationRequest(requestedInvitation);
  }, [requestedInvitation, loading]);
  if (loading && !home) return <Loading />;
  if (!home) return null;
  const empty = conversations.length === 0 && communities.length === 0;
  const hasPrimaryContent =
    attentionCount > 0 || communities.length > 0 || artifacts.length > 0;
  const creationActions = (
    <div className="alloy-actions">
      <Link className="alloy-primary" to="/alloy/communities/new">
        <Plus size={18} />
        Create a Hub
      </Link>
      <Link className="alloy-secondary" to="/alloy/messages/new">
        <ChatCircle size={18} />
        Start Conversation
      </Link>
    </div>
  );
  return (
    <div className="alloy-page alloy-home-page">
      <header className="alloy-home-header">
        <div>
          <h1>Home Base</h1>
          <p>Conversations, contributions, and the people you build with.</p>
        </div>
        {!empty && creationActions}
      </header>
      <ErrorNotice error={action.error || activity.error || paging.error} retry={() => void activity.refresh()} />
      {activity.loading && <Loading label="Loading Activity..." />}
      {activity.data?.next && <button className="alloy-secondary" disabled={paging.pending} onClick={() => void paging.run(loadMore)}>Load More Activity</button>}
      {empty && (
        <section className="alloy-panel alloy-home-invitation">
          <h2>Bring Your People Together</h2>
          <p>
            Create a hub for your team, start a conversation, and share
            the work you’re building.
          </p>
          {creationActions}
          <Link className="alloy-home-browse" to="/alloy/communities">
            Explore Hubs <ArrowUpRight size={18} />
          </Link>
        </section>
      )}
      {(attentionCount > 0 || !empty) && (
        <div
          className={`alloy-home-layout${recentConversations.length && hasPrimaryContent ? " alloy-home-layout-with-recent" : ""}`}
        >
          {hasPrimaryContent && (
            <div className="alloy-home-primary">
              {attentionCount > 0 && (
                <section className="alloy-section alloy-home-attention">
                  <div className="alloy-section-title">
                    <h2>On Your Radar</h2>
                    <span>
                      {attentionCount} {attentionCount === 1 ? "item" : "items"}
                    </span>
                  </div>
                  <div className="alloy-card-grid">
                    {invitations.map((item) => (
                      <div
                        className="alloy-panel"
                        id={`alloy-request-${item.id}`}
                        tabIndex={-1}
                        key={item.id}
                      >
                        <span className="alloy-eyebrow">Group Invitation</span>
                        <h3>{item.subject}</h3>
                        <div className="alloy-actions">
                          <button
                            className="alloy-primary"
                            disabled={action.pending}
                            onClick={() =>
                              void action.run(() =>
                                alloyApi.conversationAction(item.id, "accept"),
                              )
                            }
                          >
                            Accept
                          </button>
                          <button
                            disabled={action.pending}
                            onClick={() =>
                              void action.run(() =>
                                alloyApi.conversationAction(item.id, "decline"),
                              )
                            }
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                    {pending.map((conversation) => (
                      <ConversationCard
                        key={conversation.id}
                        conversation={conversation}
                      />
                    ))}
                    {home.invites?.map((invite) => (
                      <Link
                        key={invite.id}
                        className="alloy-panel"
                        to={`/alloy/invites/${invite.id}`}
                      >
                        <span className="alloy-eyebrow">Invitation</span>
                        <h3>
                          {invite.communityName || "Hub Invitation"}
                        </h3>
                        <span>
                          Review Invitation <ArrowUpRight size={18} />
                        </span>
                      </Link>
                    ))}
                    {home.requests.map((item) => (
                      <Link
                        className="alloy-panel"
                        key={item.id}
                        to={`/alloy/messages/${item.conversationId}`}
                      >
                        <span className="alloy-eyebrow">
                          {item.kind === "review"
                            ? "Closer Look Request"
                            : "Help Wanted"}
                        </span>
                        <h3>{item.title}</h3>
                        <p>{item.body}</p>
                        <Status value={item.state} />
                      </Link>
                    ))}
                  </div>
                </section>
              )}
              {communities.length > 0 && (
                <section className="alloy-section">
                  <div className="alloy-section-title">
                    <h2>Your Hubs</h2>
                    <Link to="/alloy/communities">
                      Explore Hubs <ArrowUpRight size={18} />
                    </Link>
                  </div>
                  <div className="alloy-card-grid alloy-home-community-grid">
                    {communities.map((community) => {
                      const unread = community.unread ?? conversations
                        .filter(
                          (conversation) =>
                            conversation.communityId === community.id,
                        )
                        .reduce(
                          (count, conversation) => count + conversation.unread,
                          0,
                        );
                      return (
                        <Link
                          className="alloy-panel alloy-home-community"
                          to={`/alloy/communities/${community.id}`}
                          key={community.id}
                        >
                          <div className="alloy-home-community-artwork">
                            {community.artworkMediaId ? (
                              <CommunityArtwork
                                mediaId={community.artworkMediaId}
                                name={community.name}
                              />
                            ) : (
                              <span
                                className="alloy-community-initials"
                                aria-hidden="true"
                              >
                                {communityInitials(community.name)}
                              </span>
                            )}
                          </div>
                          <div className="alloy-home-community-copy">
                            <h3>{community.name}</h3>
                            {community.description && (
                              <p>{community.description}</p>
                            )}
                            <div className="alloy-home-community-meta">
                              {typeof community.memberCount === "number" && (
                                <span>
                                  {community.memberCount}{" "}
                                  {community.memberCount === 1
                                    ? "member"
                                    : "members"}
                                </span>
                              )}
                              {unread > 0 && (
                                <span
                                  className="alloy-badge"
                                  aria-label={`${unread} unread`}
                                >
                                  {unread} unread
                                </span>
                              )}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              )}
              {artifacts.length > 0 && (
                <section className="alloy-section">
                  <div className="alloy-section-title">
                    <h2>Workbench</h2>
                  </div>
                  <div className="alloy-home-work-grid">
                    {artifacts.map((artifact) => {
                      const conversation = conversations.find(
                        (item) => item.id === artifact.conversationId,
                      )!;
                      return (
                        <Link
                          className="alloy-panel alloy-home-work-card"
                          to={`/alloy/messages/${artifact.conversationId}?artifact=${encodeURIComponent(artifact.id)}`}
                          key={artifact.id}
                        >
                          <span
                            className="alloy-home-work-icon"
                            aria-hidden="true"
                          >
                            <FolderOpen size={18} />
                          </span>
                          <div className="alloy-home-work-copy">
                            <h3>{artifact.title}</h3>
                            <p>{conversation.subject}</p>
                            <small>
                              {artifact.kind} · Iteration {artifact.latestVersion}
                            </small>
                          </div>
                          <ArrowUpRight size={18} aria-hidden="true" />
                        </Link>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}
          {recentConversations.length > 0 && (
            <aside
              className="alloy-home-recent"
              aria-labelledby="alloy-home-recent-title"
            >
              <div className="alloy-section-title">
                <h2 id="alloy-home-recent-title">Recent Direct Messages</h2>
                <Link to="/alloy/messages">
                  All Direct Messages
                </Link>
              </div>
              <div className="alloy-home-conversation-list">
                {recentConversations.slice(0, 6).map((conversation) => (
                  <ConversationCard
                    key={conversation.id}
                    conversation={conversation}
                  />
                ))}
              </div>
            </aside>
          )}
        </div>
      )}
      <NextSteps />
    </div>
  );
}

function LiveScreen() {
  const { home, loading } = useAlloy();
  if (loading) return <Loading />;
  return (
    <div className="alloy-page">
      <PageTitle title="Live" />
      <p className="alloy-lede">
        Voice, video, and screen sharing are not available yet. Your
        conversations and Workbench are ready to use.
      </p>
      {home?.conversations.length ? (
        <div className="alloy-card-grid">
          {home.conversations.map((c) => (
            <ConversationCard key={c.id} conversation={c} />
          ))}
        </div>
      ) : (
        <Empty title="Your Conversations Will Appear Here">
          <Link to="/alloy/messages">Start a Conversation</Link>
        </Empty>
      )}
    </div>
  );
}
