import { useEffect, useRef, useState } from "react";
import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  ArrowUpRight,
  CaretDown,
  ChatCircle,
  House,
  MagnifyingGlass,
  Plus,
  UsersThree,
  Bell,
  GearSix,
  Hash,
  List,
  X,
  SquaresFour,
  FolderOpen,
} from "@phosphor-icons/react";
import { useApp, usePerson } from "../app/state";
import { useAction, useAlloy, useAlloyUnread } from "./state";
import {
  Avatar,
  CommunityArtwork,
  Empty,
  ErrorNotice,
  Loading,
  PageTitle,
  ConversationCard,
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
import { AlloySettings } from "./Settings";
import { alloyApi } from "./api";
import "./alloy.css";

export { useAlloyUnread, AlloyUnreadBridge } from "./state";
export function AlloyApp() {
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
          Alloy<span>by Foundry</span>
        </Link>
        <Empty
          title={
            mfaChallenge
              ? "Complete your sign-in"
              : "A place to make things together"
          }
        >
          <p>Use your Foundry account to open Alloy.</p>
          <Link
            className="alloy-primary"
            to={
              mfaChallenge
                ? "/sign-in/mfa"
                : `/sign-in?next=${encodeURIComponent(location.pathname + location.search)}`
            }
          >
            Continue to Foundry sign-in <ArrowUpRight size={18} />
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
function Shell() {
  const { home, error, refresh } = useAlloy(),
    person = usePerson()!,
    unread = useAlloyUnread();
  const { preferences, resolvedTheme } = useAlloyPreferences();
  const appearance = preferences.appearance;
  const [query, setQuery] = useState(""),
    [navigationOpen, setNavigationOpen] = useState(false),
    [expanded, setExpanded] = useState<string[]>([]);
  const [inputMode, setInputMode] = useState("none");
  const sidebar = useRef<HTMLElement>(null),
    toggle = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate(),
    location = useLocation();
  const current = home?.conversations.find(
    (c) => location.pathname === `/alloy/messages/${c.id}`,
  );
  const communityId =
    current?.communityId ||
    location.pathname.match(/^\/alloy\/communities\/([^/]+)(?:\/|$)/)?.[1];
  const community = home?.communities.find((c) => c.id === communityId);
  const communities = home?.communities.filter((c) => c.joined !== false) || [];
  const conversations =
    home?.conversations.filter((c) => c.kind !== "room") || [];
  const params = new URLSearchParams(location.search);
  const view = current
    ? params.has("artifact")
      ? "work"
      : "conversations"
    : params.get("view") || "overview";
  const title = location.pathname.startsWith("/alloy/settings")
    ? "Settings"
    : location.pathname.startsWith("/alloy/search")
      ? "Search"
      : community
        ? "Community"
        : location.pathname.startsWith("/alloy/messages")
          ? "Messages"
          : location.pathname.startsWith("/alloy/communities")
            ? "Communities"
            : "Your space";
  useEffect(() => {
    document.title = `${current?.subject || community?.name || title} | Alloy`;
  }, [current?.subject, community?.name, title]);
  useEffect(() => {
    setNavigationOpen(false);
    if (navigationOpen)
      requestAnimationFrame(() =>
        document.getElementById("alloy-main")?.focus(),
      );
  }, [location.pathname, location.search]);
  useEffect(() => {
    if (communityId)
      setExpanded((previous) =>
        previous.includes(communityId) ? previous : [...previous, communityId],
      );
  }, [communityId]);
  useEffect(() => {
    if (!navigationOpen) return;
    sidebar.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setNavigationOpen(false);
        requestAnimationFrame(() => toggle.current?.focus());
      }
      if (event.key === "Tab") {
        const controls = sidebar.current?.querySelectorAll<HTMLElement>(
          "a[href], button:not(:disabled)",
        );
        const first = controls?.[0],
          last = controls?.[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    const viewport = window.matchMedia("(min-width: 901px)");
    const resize = () => {
      if (viewport.matches) setNavigationOpen(false);
    };
    document.addEventListener("keydown", keyboard);
    viewport.addEventListener("change", resize);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", keyboard);
      viewport.removeEventListener("change", resize);
    };
  }, [navigationOpen]);
  const closeNavigation = () => {
    setNavigationOpen(false);
    requestAnimationFrame(() => toggle.current?.focus());
  };
  return (
    <div
      className="alloy-app alloy-layout"
      data-theme={resolvedTheme}
      data-accent={appearance.accent}
      data-font-scale={appearance.textSize}
      data-density={appearance.density}
      data-reduced-motion={appearance.reducedMotion ? "true" : "false"}
      data-navigation={navigationOpen ? "open" : "closed"}
      data-input-mode={inputMode}
      onPointerDownCapture={() => setInputMode("pointer")}
      onKeyDownCapture={(event) => {
        if (event.key === "Tab") setInputMode("keyboard");
      }}
    >
      <a className="alloy-skip" href="#alloy-main">
        Skip to content
      </a>
      {navigationOpen && (
        <button
          className="alloy-navigation-scrim"
          aria-label="Close navigation"
          onClick={closeNavigation}
          tabIndex={-1}
        />
      )}
      <aside
        className="alloy-sidebar"
        id="alloy-navigation"
        ref={sidebar}
        aria-label="Alloy navigation"
        role={navigationOpen ? "dialog" : undefined}
        aria-modal={navigationOpen || undefined}
      >
        <div className="alloy-sidebar-brand">
          <Link className="alloy-wordmark" to="/alloy">
            <img src="/media/foundry-mark.webp" alt="" />
            Alloy
          </Link>
          <button
            className="alloy-icon alloy-navigation-close"
            aria-label="Close navigation"
            onClick={closeNavigation}
          >
            <X size={22} />
          </button>
        </div>
        <nav className="alloy-primary-navigation" aria-label="Alloy">
          <NavLink to="/alloy" end>
            <House size={21} />
            <span>Home</span>
          </NavLink>
          <NavLink to="/alloy/messages">
            <ChatCircle size={21} />
            <span>Messages</span>
            {unread > 0 && (
              <b className="alloy-badge">{unread > 99 ? "99+" : unread}</b>
            )}
          </NavLink>
          <NavLink to="/alloy/communities">
            <UsersThree size={21} />
            <span>Communities</span>
          </NavLink>
          <NavLink to="/alloy/search">
            <MagnifyingGlass size={21} />
            <span>Search</span>
          </NavLink>
        </nav>
        <div className="alloy-sidebar-scroll">
          <section className="alloy-sidebar-section">
            <div className="alloy-sidebar-section-title">
              <h2>Your communities</h2>
              <Link
                className="alloy-icon"
                to="/alloy/communities/new"
                aria-label="Create community"
                title="Create community"
              >
                <Plus size={19} />
              </Link>
            </div>
            {communities.length ? (
              communities.map((item) => {
                const open = expanded.includes(item.id),
                  rooms =
                    home?.conversations.filter(
                      (room) => room.communityId === item.id,
                    ) || [];
                return (
                  <div
                    className="alloy-sidebar-community"
                    key={item.id}
                    data-current={item.id === communityId ? "true" : "false"}
                  >
                    <div className="alloy-sidebar-community-title">
                      <Link
                        to={`/alloy/communities/${item.id}`}
                        className="alloy-sidebar-community-link"
                      >
                        {item.artworkMediaId ? (
                          <CommunityArtwork
                            mediaId={item.artworkMediaId}
                            name={item.name}
                          />
                        ) : (
                          <span className="alloy-sidebar-community-icon">
                            <UsersThree size={21} />
                          </span>
                        )}
                        <span>
                          <strong>{item.name}</strong>
                          {typeof item.memberCount === "number" && (
                            <small>
                              {item.memberCount}{" "}
                              {item.memberCount === 1 ? "member" : "members"}
                            </small>
                          )}
                        </span>
                      </Link>
                      <button
                        className="alloy-icon"
                        aria-label={`${open ? "Collapse" : "Expand"} ${item.name} rooms`}
                        aria-expanded={open}
                        aria-controls={`alloy-community-rooms-${item.id}`}
                        onClick={() =>
                          setExpanded((previous) =>
                            open
                              ? previous.filter((id) => id !== item.id)
                              : [...previous, item.id],
                          )
                        }
                      >
                        <CaretDown size={17} />
                      </button>
                    </div>
                    {open && (
                      <nav
                        id={`alloy-community-rooms-${item.id}`}
                        className="alloy-sidebar-rooms"
                        aria-label={`${item.name} rooms`}
                      >
                        {rooms.map((room) => (
                          <NavLink
                            key={room.id}
                            to={`/alloy/messages/${room.id}`}
                          >
                            <Hash size={17} />
                            <span>{room.subject}</span>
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
                        {!rooms.length && <p>No rooms available yet.</p>}
                      </nav>
                    )}
                  </div>
                );
              })
            ) : (
              <p className="alloy-sidebar-empty">
                Communities you join appear here.
              </p>
            )}
          </section>
          <section className="alloy-sidebar-section">
            <div className="alloy-sidebar-section-title">
              <h2>Your conversations</h2>
              <Link
                className="alloy-icon"
                to="/alloy/messages/new"
                aria-label="New conversation"
                title="New conversation"
              >
                <Plus size={19} />
              </Link>
            </div>
            <nav
              className="alloy-sidebar-conversations"
              aria-label="Your conversations"
            >
              {conversations.map((conversation) => (
                <NavLink
                  key={conversation.id}
                  to={`/alloy/messages/${conversation.id}`}
                >
                  <ChatCircle size={18} />
                  <span>{conversation.subject}</span>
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
            {!conversations.length && (
              <p className="alloy-sidebar-empty">
                Start a conversation when you are ready.
              </p>
            )}
          </section>
        </div>
        <div className="alloy-sidebar-account">
          <Link to="/alloy/settings" className="alloy-sidebar-profile">
            <Avatar small person={person} />
            <span>
              <strong>{person.name}</strong>
              <small>Account & settings</small>
            </span>
          </Link>
          <NavLink
            className="alloy-icon"
            to="/alloy/settings"
            aria-label="Alloy settings"
            title="Alloy settings"
          >
            <GearSix size={21} />
          </NavLink>
        </div>
      </aside>
      <div className="alloy-content" inert={navigationOpen || undefined}>
        <header className="alloy-toolbar">
          <button
            ref={toggle}
            className="alloy-icon alloy-navigation-toggle"
            aria-label="Open Alloy navigation"
            aria-expanded={navigationOpen}
            aria-controls="alloy-navigation"
            onClick={() => setNavigationOpen(true)}
          >
            <List size={23} />
          </button>
          <span className="alloy-toolbar-location">{title}</span>
          <form
            className="alloy-toolbar-search"
            onSubmit={(event) => {
              event.preventDefault();
              if (query.trim())
                navigate(`/alloy/search?q=${encodeURIComponent(query.trim())}`);
            }}
          >
            <MagnifyingGlass size={18} />
            <input
              aria-label="Search Alloy"
              placeholder="Search conversations, work, people..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </form>
          <Link
            className="alloy-foundry-link"
            to="/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open Foundry (opens in a new tab)"
          >
            Foundry <ArrowUpRight size={15} />
          </Link>
        </header>
        {community && (
          <header className="alloy-community-header">
            {community.artworkMediaId && (
              <div className="alloy-community-cover">
                <CommunityArtwork
                  mediaId={community.artworkMediaId}
                  name={community.name}
                />
              </div>
            )}
            <div className="alloy-community-heading">
              <div>
                <h1>{community.name}</h1>
                <p>
                  <UsersThree size={16} />
                  {typeof community.memberCount === "number" && (
                    <span>
                      {community.memberCount}{" "}
                      {community.memberCount === 1 ? "member" : "members"}
                    </span>
                  )}
                  <span>{community.visibility} community</span>
                </p>
              </div>
              <div className="alloy-actions">
                {community.permissions?.manageInvites && (
                  <Link
                    className="alloy-primary"
                    to={`/alloy/communities/${community.id}/settings/invitations`}
                  >
                    <Plus size={18} /> Invite
                  </Link>
                )}
                {(community.permissions?.owner ||
                  community.permissions?.manageRooms ||
                  community.permissions?.manageMembers) && (
                  <Link
                    className="alloy-icon"
                    to={`/alloy/communities/${community.id}/settings`}
                    aria-label="Community settings"
                  >
                    <GearSix size={21} />
                  </Link>
                )}
              </div>
            </div>
            <nav
              className="alloy-community-tabs"
              aria-label="Community sections"
            >
              {[
                ["overview", "Overview", SquaresFour],
                ["conversations", "Conversations", ChatCircle],
                ["work", "Shared work", FolderOpen],
                ["rooms", "Rooms", Hash],
              ].map(([key, label, Icon]) => {
                const TabIcon = Icon as typeof House,
                  active =
                    !location.pathname.includes("/settings") && view === key;
                return (
                  <Link
                    key={String(key)}
                    to={`/alloy/communities/${community.id}${key === "overview" ? "" : `?view=${key}`}`}
                    className={active ? "active" : undefined}
                    aria-current={active ? "page" : undefined}
                  >
                    <TabIcon size={18} />
                    {String(label)}
                  </Link>
                );
              })}
            </nav>
          </header>
        )}
        <div className="alloy-shell-status">
          <ErrorNotice error={error} retry={() => void refresh()} />
        </div>
        <main id="alloy-main" className="alloy-main" tabIndex={-1}>
          <Routes>
            <Route index element={<HomeScreen />} />
            <Route path="messages" element={<Conversations />} />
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
            <Route path="settings/*" element={<AlloySettings />} />
            <Route path="invites/:inviteId" element={<InviteScreen />} />
            <Route path="live" element={<LiveScreen />} />
            <Route path="search" element={<SearchScreen />} />
            <Route
              path="*"
              element={
                <Empty title="This space could not be found">
                  <Link to="/alloy">Back to your space</Link>
                </Empty>
              }
            />
          </Routes>
        </main>
      </div>
    </div>
  );
}
function HomeScreen() {
  const { home, loading, refresh } = useAlloy();
  const person = usePerson()!;
  const action = useAction(refresh);
  const communities =
    home?.communities.filter((community) => community.joined !== false) || [];
  if (loading) return <Loading />;
  return (
    <div className="alloy-page">
      <PageTitle
        eyebrow="YOUR SPACE"
        title={`Good to see you, ${person.name.split(" ")[0]}.`}
      >
        <Link className="alloy-primary" to="/alloy/messages">
          <ChatCircle size={18} /> Open messages
        </Link>
      </PageTitle>
      <p className="alloy-lede">
        Your people, your conversations, and the work you’re making together.
      </p>
      <ErrorNotice error={action.error} />
      <section className="alloy-section">
        <div className="alloy-section-title">
          <h2>Needs your attention</h2>
          <span>
            {(home?.requests.length || 0) +
              (home?.invites?.length || 0) +
              (home?.conversationRequests?.length || 0)}{" "}
            items
          </span>
        </div>
        {!home?.requests.length &&
        !home?.invites?.length &&
        !home?.conversationRequests?.length &&
        !home?.conversations.some((c) => c.requestState === "pending") ? (
          <div className="alloy-quiet">
            <Bell size={23} />
            <div>
              <h3>You’re all caught up</h3>
              <p>
                Conversation requests, invitations, and reviews appear here.
              </p>
            </div>
          </div>
        ) : (
          <div className="alloy-card-grid">
            {home?.conversationRequests?.map((item) => (
              <div className="alloy-panel" key={item.id}>
                <span className="alloy-eyebrow">GROUP INVITATION</span>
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
            {home?.conversations
              .filter(
                (c) =>
                  c.requestState === "pending" && c.requestBy !== person.id,
              )
              .map((c) => (
                <ConversationCard key={c.id} conversation={c} />
              ))}
            {home?.invites?.map((invite) => (
              <Link
                key={invite.id}
                className="alloy-panel"
                to={`/alloy/invites/${invite.id}`}
              >
                <span className="alloy-eyebrow">INVITATION</span>
                <h3>{invite.communityName || "Community invitation"}</h3>
                <span>
                  Review invitation <ArrowUpRight size={15} />
                </span>
              </Link>
            ))}
            {home?.requests.map((item) => (
              <Link
                className="alloy-panel"
                key={item.id}
                to={`/alloy/messages/${item.conversationId}`}
              >
                <span className="alloy-eyebrow">
                  {item.kind === "review" ? "REVIEW REQUEST" : "HELP WANTED"}
                </span>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
                <span>{item.state}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
      <section className="alloy-section">
        <div className="alloy-section-title">
          <h2>Pick up the conversation</h2>
          <Link to="/alloy/messages">
            All messages <ArrowUpRight size={15} />
          </Link>
        </div>
        {home?.conversations.length ? (
          <div className="alloy-card-grid">
            {home.conversations.slice(0, 6).map((c) => (
              <ConversationCard key={c.id} conversation={c} />
            ))}
          </div>
        ) : (
          <Empty title="Start with a conversation">
            <p>
              Talk one to one, bring a group together, or create a community for
              your work.
            </p>
            <Link className="alloy-secondary" to="/alloy/messages/new">
              Start a conversation
            </Link>
          </Empty>
        )}
      </section>
      <section className="alloy-section">
        <div className="alloy-section-title">
          <h2>Your communities</h2>
          <Link to="/alloy/communities">
            Explore your spaces <ArrowUpRight size={15} />
          </Link>
        </div>
        {communities.length ? (
          <div className="alloy-card-grid">
            {communities.map((c) => (
              <Link
                className="alloy-panel"
                to={`/alloy/communities/${c.id}`}
                key={c.id}
              >
                <UsersThree size={26} />
                <h3>{c.name}</h3>
                <p>{c.description}</p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="alloy-quiet">
            <UsersThree size={26} />
            <div>
              <h3>Give your people a place to gather</h3>
              <p>
                Create a community for a team, project, studio, or shared
                interest.
              </p>
              <Link to="/alloy/communities/new">
                Create a community <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
function LiveScreen() {
  const { home, loading } = useAlloy();
  if (loading) return <Loading />;
  return (
    <div className="alloy-page">
      <PageTitle eyebrow="LIVE" title="Make room for a conversation." />
      <p className="alloy-lede">
        Voice, video, and screen sharing are not available yet. Your
        conversations and shared work are ready to use.
      </p>
      {home?.conversations.length ? (
        <div className="alloy-card-grid">
          {home.conversations.map((c) => (
            <ConversationCard key={c.id} conversation={c} />
          ))}
        </div>
      ) : (
        <Empty title="Your rooms will appear here">
          <Link to="/alloy/messages">Start a conversation</Link>
        </Empty>
      )}
    </div>
  );
}
