import { alloyPath, legacyAlloyPath } from "../domain/origins";
import { HomeScreen } from "./AlloyHome";
import { AlloyPublicHome, HomeFeedPage, HomeProfilePage, HomeThreadPage } from "./AlloyHomeFeed";
import { isSharePath, shareReturnPath, shareValues } from "./homeShare";
import { isHomePath, treelessMode, type SpineMode } from "./spineModes";
import "./theme.css";
import "./alloy.css";
import "./alloy-shell.css";
import "./home.css";
import { usePageScroll } from "../app/usePageScroll";
import { shouldDismissOnEscape, usePrimaryShortcut } from "../app/keyboardShortcuts";
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType
} from "react";
import { Route, Routes, useLocation, useMatch } from "react-router-dom";
import { Link, NavLink, Navigate, useNavigate } from "../components/ApplicationNavigation";
import {
  ChatCircle,
  Compass,
  Pulse,
  SquaresFour,
  MagnifyingGlass,
  Plus,
  UsersThree,
  GearSix,
  Hash,
  ArrowLeft,
  FileText,
  Cube,
  Stack,
  Kanban,
  CaretDown,
  LinkBreak,
  SidebarSimple,
  SignIn
} from "@/components/icons";
import { useApp, usePerson } from "../app/state";
import { AlloyProvider, useAction, useAlloy } from "./state";
import {
  AMITY_AVATAR,
  AmityWordmark,
  ConversationAvatar,
  Empty,
  ErrorNotice,
  PagePending,
  spaceTypeLabel
} from "./ui";
import { ShellPending } from "./ShellPending";
import { FamilyBar, FamilyBarSignedOut } from "../components/FamilyBar";
import { AppRail } from "../components/shell/AppRail";
import { PhoneNav } from "../components/shell/PhoneNav";
import { AccountMenu, DrawerAccount, type AccountLinkGroup } from "../components/shell/AccountMenu";
import type { ShellAction, ShellGroup, ShellLinkItem } from "../components/shell/ShellLink";
import { PlatformSearch } from "../components/search/PlatformSearch";
import { NotificationMenu } from "../components/NotificationMenu";
import { MessagesButton } from "../messaging/MessagesButton";
import { AmityHeaderLink } from "../amity/AmityWidget";
import { profilePath } from "../domain/profile-path";
import { Conversations, ConversationScreen, NewConversationScreen } from "./Conversation";
import { AlloyPreferencesProvider, useAlloyPreferences } from "./preferences";
import { AmityScreen, AmityUsageScreen } from "./Amity";
import { directConversations, isDirectConversation } from "./conversations";
import { alloyApi, type Community } from "./api";
import { AlloyTooltips } from "./Tooltips";
import { removeRetiredMessageDrafts } from "./retiredMessageDrafts";
import { authClient } from "../services/api";
import { authenticationPath } from "../domain/application";
import { UploadManagerHost } from "../uploads/UploadManager";
import { UsageLimitNotice } from "../usage/UsageLimitNotice";
import { MaintenanceNotice } from "../platform/MaintenanceNotice";
import { ActionPopover } from "./ActionPopover";
import { AlloyCommandPalette } from "./AlloyCommandPalette";
import { AlloyPageContextSetter, type AlloyPageContext, type AlloyBreadcrumb } from "./PageContext";
import { InlineLoader } from "../components/loading/Loaders";
import { PageLoadingScope } from "../components/loading/Loaders";
import { RootFlag } from "../app/rootFlags";

/** A screen whose code loads when it is first opened. `preload` settles once the code is here or
 * its download has failed; rendering then loads it again and reports the failure. A screen mounted
 * once its code is here renders directly, since React.lazy would still suspend for a tick on its
 * first render and show the frame's loader. */
function screen<P extends object>(load: () => Promise<ComponentType<P>>) {
  let loaded: ComponentType<P> | undefined;
  let loading: Promise<ComponentType<P>> | undefined;
  const download = () =>
    (loading ??= load().then(
      component => (loaded = component),
      error => {
        loading = undefined;
        throw error;
      }
    ));
  const Lazy = lazy(() => download().then(component => ({ default: component })));
  function Screen(props: P) {
    // Chosen once per mount: a screen that opened through React.lazy keeps it, so it is not
    // remounted when its code arrives.
    const [Loaded] = useState(() => loaded);
    return Loaded ? <Loaded {...props} /> : <Lazy {...props} />;
  }
  return Object.assign(Screen, {
    preload: () => download().then(() => undefined, () => undefined),
    ready: () => !!loaded
  });
}

// Screens outside messaging and Home Base load when first opened.
const Communities = screen(() => import("./Communities").then(module => module.Communities));
const CommunitySetup = screen(() =>
  import("./CommunitySetup").then(module => module.CommunitySetup)
);
const CommunityScreen = screen(() =>
  import("./CommunityManagement").then(module => module.CommunityScreen)
);
const CommunitySettings = screen(() =>
  import("./CommunityManagement").then(module => module.CommunitySettings)
);
const InviteScreen = screen(() =>
  import("./CommunityManagement").then(module => module.InviteScreen)
);
const SearchScreen = screen(() => import("./Search").then(module => module.SearchScreen));
const AlloySettings = screen(() => import("./Settings").then(module => module.AlloySettings));
const PeopleDirectory = screen(() => import("./People").then(module => module.PeopleDirectory));

type LoadedOnFirstUse = { preload: () => Promise<void>; ready: () => boolean };
/** The screen above that an address opens, matched as Shell's routes match it. Entering Alloy at
 * one downloads its code alongside the session check and inside the one entry loader, so the page
 * never opens on a second loader of its own. */
function screenFor(pathname: string): LoadedOnFirstUse | undefined {
  const path = legacyAlloyPath(pathname).toLowerCase().replace(/\/+$/, "");
  if (path === "/alloy/people") return PeopleDirectory;
  if (path === "/alloy/search") return SearchScreen;
  if (/^\/alloy\/settings(?:\/(?:notifications|communication|profile|agents))?$/.test(path))
    return AlloySettings;
  if (path === "/alloy/communities") return Communities;
  if (path === "/alloy/communities/new") return CommunitySetup;
  if (/^\/alloy\/communities\/[^/]+$/.test(path)) return CommunityScreen;
  if (/^\/alloy\/communities\/[^/]+\/settings(?:\/[^/]+)?$/.test(path)) return CommunitySettings;
  if (/^\/alloy\/invites\/[^/]+$/.test(path)) return InviteScreen;
  return undefined;
}

function hubMonogram(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "HB";
  return words.length === 1
    ? words[0].slice(0, 2).toUpperCase()
    : `${words[0][0]}${words[1][0]}`.toUpperCase();
}

/** Foundry owns files, templates, analytics and account management. Older Alloy
 * links to those screens continue to the Foundry destination instead. */
const FOUNDRY_DESTINATIONS: Record<string, string> = {
  "/alloy/files": "/workspace/files",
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
    <AlloyProvider>
      <AlloyTooltips />
      <AlloyContent />
    </AlloyProvider>
  );
}

function AlloyContent() {
  useLayoutEffect(() => {
    document.documentElement.removeAttribute("data-alloy-startup");
  }, []);
  const { appLoading, loadError, refresh, mfaChallenge, account } = useApp();
  const person = usePerson(),
    location = useLocation();
  // The page Alloy is entered at downloads its code while the session loads; Shell waits for it.
  const [entryScreen] = useState(() => screenFor(location.pathname));
  useEffect(() => {
    void entryScreen?.preload();
  }, [entryScreen]);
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
  const emailUnverified = !!person && account?.emailVerified === false;
  if (!person && !mfaChallenge && isSharePath(location.pathname))
    return (
      <Navigate
        replace
        to={authenticationPath(
          "/register",
          "alloy",
          shareReturnPath(shareValues(new URLSearchParams(location.search)))
        )}
      />
    );
  if ((!person || emailUnverified) && !mfaChallenge && isHomePath(location.pathname))
    return <AlloyPublicHome signedIn={!!person} verifyRequired={emailUnverified} />;
  if (!person || mfaChallenge || emailUnverified)
    return (
      <div className="alloy-app alloy-gate" data-surface="alloy">
        <RootFlag name="alloySurface" />
        <FamilyBar
          app="alloy"
          home={alloyPath("/alloy")}
          search={<PlatformSearch app="alloy" />}
          actions={
            !person && !mfaChallenge ? (
              <FamilyBarSignedOut
                signIn={authenticationPath("/sign-in", "alloy", location.pathname + location.search)}
                signUp={authenticationPath("/register", "alloy", location.pathname + location.search)}
              />
            ) : undefined
          }
        />
        <main id="alloy-main" className="alloy-gate-body" tabIndex={-1}>
          <div className="alloy-gate-prompt">
            <SignIn size={24} aria-hidden="true" />
            <h1>
              {emailUnverified
                ? "Verify Your Email to Open Alloy"
                : mfaChallenge
                  ? "Complete Your Sign-in"
                  : "A Place to Make Things Together"}
            </h1>
            <p>
              {emailUnverified
                ? "Confirm your email address to open Hubs, Rooms, and direct messages."
                : mfaChallenge
                  ? "Sign in to continue."
                  : "Create a free account or sign in to open Hubs, Rooms, and direct messages."}
            </p>
            {emailUnverified || mfaChallenge ? (
              <Link
                className="alloy-primary"
                to={
                  emailUnverified
                    ? authenticationPath("/verify-email", "alloy", location.pathname + location.search)
                    : authenticationPath("/sign-in/mfa", "alloy", location.pathname + location.search)
                }
              >
                {emailUnverified ? "Verify Email" : "Complete Sign-In"}
              </Link>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 4 }}>
                <Link
                  className="alloy-primary"
                  style={{ marginTop: 0 }}
                  to={authenticationPath("/register", "alloy", location.pathname + location.search)}
                >
                  Create Free Account
                </Link>
                <Link
                  className="alloy-secondary"
                  to={authenticationPath("/sign-in", "alloy", location.pathname + location.search)}
                >
                  Sign In
                </Link>
              </div>
            )}
          </div>
        </main>
      </div>
    );
  return (
    <AlloyPreferencesProvider key={person.id}>
      <Shell />
    </AlloyPreferencesProvider>
  );
}

function HubSelector({
  hubs,
  selected,
  next,
  loading,
  loadMore,
  collapsed,
  onCurrent
}: {
  hubs: Community[];
  selected?: Community;
  next?: string;
  loading: boolean;
  loadMore: () => Promise<unknown>;
  collapsed: boolean;
  onCurrent: () => void;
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
        data-tooltip={collapsed ? selected?.name || "Your Hubs" : undefined}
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
        <Stack size={16} />
        <span>{selected?.name || "Your Hubs"}</span>
        {!!selected?.unread && (
          <span className="alloy-hub-unread" aria-label={`${selected.unread} Unread`}>
            {selected.unread > 99 ? "99+" : selected.unread}
          </span>
        )}
        <CaretDown size={14} />
      </button>
      <ActionPopover
        anchor={anchor}
        title="Your Hubs"
        close={() => setAnchor(null)}
        menu
        placement="auto"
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
              onClick={() => {
                if (hub.id !== selected?.id) return;
                setAnchor(null);
                onCurrent();
              }}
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
            {action.pending ? "Loading…" : "More Hubs"}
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

const hubsAutoJoinAttempted = new Set<string>();
const hubsAutoJoinKey = (profileId: string) => `foundry:alloy:hubs-entry-attempted:${profileId}`;

function Shell() {
  const settings = useAlloyPreferences();
  const shell = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);

  const { home, loading, error, routeContext, refresh, loadPage } = useAlloy(),
    person = usePerson()!,
    unread =
      home?.directUnread ??
      directConversations(home?.conversations || []).reduce((count, c) => count + c.unread, 0);
  const paging = useAction();
  const { preferences } = settings;
  const appearance = preferences.appearance;
  const location = useLocation();
  const [commandOpen, setCommandOpen] = useState(false);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [roomsOpen, setRoomsOpen] = useState(false);
  const sidebarKey = `foundry:alloy:sidebar-collapsed:${person.id}`;
  const [collapsedPreference, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem(sidebarKey) === "true";
    } catch {
      return false;
    }
  });
  // From 768px the tree is a column beside the rail; on phones it opens as a page of its own.
  const desktop = () => window.matchMedia?.("(min-width: 768px)").matches ?? true;
  const [wideViewport, setWideViewport] = useState(desktop);
  useEffect(() => {
    const media = window.matchMedia?.("(min-width: 768px)");
    if (!media) return;
    const update = () => setWideViewport(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  // Alloy's tree is how Dashboard, People and Amity are reached; hiding it is the member's choice.
  const sidebarCollapsed = collapsedPreference && wideViewport;
  const navigate = useNavigate();
  const collapseSidebar = (collapsed: boolean) => {
    setSidebarCollapsed(collapsed);
    try {
      localStorage.setItem(sidebarKey, String(collapsed));
    } catch {
      // Storage unavailable
    }
  };
  const treeHidden = wideViewport ? sidebarCollapsed : !navigationOpen;
  const [pageContext, setPageContext] = useState<AlloyPageContext>();
  const toggle = useRef<HTMLButtonElement>(null),
    back = useRef<HTMLButtonElement>(null);
  const conversationRoute = useMatch(alloyPath("/alloy/messages/:conversationId"));
  const spaceRoute = useMatch(alloyPath("/alloy/communities/:communityId/*"));
  const conversationId = conversationRoute?.params.conversationId;
  const privateConversation = !!conversationId && conversationId !== "new";
  const current =
    home?.conversations.find(c => c.id === conversationId) || routeContext?.conversation;
  const communityId =
    current?.communityId ||
    (spaceRoute?.params.communityId !== "new" ? spaceRoute?.params.communityId : undefined);
  const community = home?.communities.find(c => c.id === communityId) || routeContext?.community;
  const privateHub = !!spaceRoute?.params.communityId && spaceRoute.params.communityId !== "new";
  const contextResolved = privateConversation
    ? (!!current && (!current.communityId || !!community)) || !!routeContext?.resolved
    : privateHub
      ? !!community || !!routeContext?.resolved
      : true;
  const contextPending = !contextResolved;
  const messagesRoute =
    location.pathname === alloyPath("/alloy/messages") ||
    location.pathname.startsWith(alloyPath("/alloy/messages/")) ||
    (location.pathname === alloyPath("/alloy/search") &&
      new URLSearchParams(location.search).get("scope") === "messages");
  const routePath = legacyAlloyPath(location.pathname);
  const pulseIndex = /^\/alloy\/(?:pulse|home)\/?$/.test(routePath);
  const dashboardRoute = /^\/alloy\/?(?:dashboard\/?)?$/.test(routePath);
  const amityRoute = /^\/alloy\/amity(?:\/|$)/.test(routePath) || current?.service === "amity";
  // Pulse, Settings, Explore Hubs and Create a Hub follow from the address alone. A conversation
  // that is still opening counts as a direct message, so the tree does not drop out and come back
  // once it resolves; a Hub room or Amity takes over as soon as it is known.
  const mode: SpineMode | undefined = communityId
    ? "hub"
    : (treelessMode(location.pathname) ??
      (amityRoute
        ? "alloy"
        : messagesRoute && (!privateConversation || !current || isDirectConversation(current))
          ? "messages"
          : dashboardRoute ||
              privateConversation ||
              /^\/alloy\/(?:people|search)\/?$/.test(routePath)
            ? "alloy"
            : undefined));
  // A Hub's tree needs the Hub; one that cannot be opened has nothing to list.
  const treeShown =
    mode === "alloy" || mode === "messages" || (mode === "hub" && (!!community || contextPending));
  const searchShortcut = usePrimaryShortcut({
    key: "k",
    scope: shell,
    invoke: () => {
      setCommandOpen(open => !open);
      return true;
    }
  });
  const sidebarShortcut = usePrimaryShortcut({
    key: "\\",
    scope: shell,
    invoke: () => {
      if (!desktop() || !treeShown) return false;
      collapseSidebar(!sidebarCollapsed);
      return true;
    }
  });
  usePageScroll("#alloy-main");
  const recentDms = directConversations(home?.conversations || [])
    .filter(dm => dm.service !== "amity")
    .slice(0, 8);
  const amityId = home?.conversations.find(c => c.service === "amity")?.id;
  const dmRowCurrent = !sidebarCollapsed && recentDms.some(dm => dm.id === conversationId);
  const directMessagesCurrent = mode === "messages" && !dmRowCurrent;
  const foldedRooms = useRef(new Set<string>());
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    setRoomsOpen(
      !!communityId &&
        !foldedRooms.current.has(communityId) &&
        !query.has("artifact") &&
        !query.has("uploadWork")
    );
  }, [current?.id, communityId, location.search]);
  const contextLabel = privateConversation ? "Opening Conversation…" : "Opening Hub…";
  const communities = home?.communities.filter(c => c.joined !== false) || [];
  const joinedCommunityCount = communities.length;
  const homeReady = !loading && !!home && home.profileId === person.id;
  useEffect(() => {
    if (!homeReady || !settings.appearanceReady) return;
    if (preferences.hubsEntryCompleted || joinedCommunityCount > 0) return;
    if (typeof alloyApi.enterHubs !== "function") return;
    if (hubsAutoJoinAttempted.has(person.id)) return;
    try {
      if (window.sessionStorage.getItem(hubsAutoJoinKey(person.id)) === "1") {
        hubsAutoJoinAttempted.add(person.id);
        return;
      }
    } catch {
      // Storage unavailable; the module-level Set still prevents duplicate calls.
    }
    hubsAutoJoinAttempted.add(person.id);
    let active = true;
    void alloyApi
      .enterHubs()
      .then(result => {
        try {
          window.sessionStorage.setItem(hubsAutoJoinKey(person.id), "1");
        } catch {
          // Ignore storage errors.
        }
        if (!active) return;
        if (result?.redirectCommunityId || result?.entryCompleted) {
          void Promise.all([refresh(), settings.refresh?.()]).catch(() => undefined);
        }
      })
      .catch(() => {
        // Keep the session guard so transient failures never loop.
      });
    return () => {
      active = false;
    };
  }, [
    homeReady,
    settings.appearanceReady,
    preferences.hubsEntryCompleted,
    joinedCommunityCount,
    person.id,
    refresh,
    settings
  ]);
  const params = new URLSearchParams(location.search);
  const title = location.pathname.startsWith(alloyPath("/alloy/settings"))
    ? "Settings"
    : location.pathname === alloyPath("/alloy/people")
      ? "People"
      : location.pathname === alloyPath("/alloy/messages/new")
        ? "New Conversation"
        : amityRoute
          ? "Amity AI"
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
                  : dashboardRoute
                    ? "Dashboard"
                    : mode === "pulse"
                      ? "Pulse"
                      : "Alloy";
  const navigationWasOpen = useRef(navigationOpen);
  navigationWasOpen.current = navigationOpen;
  useEffect(() => {
    setNavigationOpen(false);
    if (navigationWasOpen.current) requestAnimationFrame(() => main.current?.focus());
  }, [location.key, communityId]);
  useEffect(() => {
    if (!navigationOpen) return;
    back.current?.focus();
    const viewport = window.matchMedia("(min-width: 768px)");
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
  const amityPath = alloyPath(amityId ? `/alloy/messages/${amityId}` : "/alloy/amity");
  const hubsCurrent = mode === "hub" || mode === "explore" || mode === "create";
  const icon = (Glyph: typeof Pulse) => <Glyph size={20} />;
  const homeLink: ShellLinkItem = {
    href: alloyPath("/alloy"),
    label: "Home",
    icon: icon(SquaresFour),
    current: mode === "alloy" && !amityRoute ? (dashboardRoute ? "page" : "true") : undefined
  };
  const directMessages: ShellLinkItem = {
    href: alloyPath("/alloy/messages"),
    label: "Direct Messages",
    icon: icon(ChatCircle),
    count: unread,
    current:
      mode === "messages"
        ? location.pathname === alloyPath("/alloy/messages")
          ? "page"
          : "true"
        : undefined
  };
  const pulse: ShellLinkItem = {
    href: alloyPath("/alloy/pulse"),
    label: "Pulse",
    icon: icon(Pulse),
    current: mode === "pulse" ? (pulseIndex ? "page" : "true") : undefined
  };
  // Alloy's rail: its modes and Amity, then the member's Hubs with Explore Hubs and Create a Hub.
  const railGroups: ShellGroup[] = [
    {
      id: "alloy",
      items: [
        homeLink,
        directMessages,
        pulse,
        {
          href: amityPath,
          label: "Amity AI",
          icon: <img src={AMITY_AVATAR} alt="" width={20} height={20} />,
          current: amityRoute ? "page" : undefined
        }
      ]
    },
    {
      id: "hubs",
      label: "Hubs",
      items: [
        ...communities.slice(0, 8).map(hub => ({
          href: alloyPath(`/alloy/communities/${hub.id}`),
          label: hub.name,
          icon: <span className="app-rail-monogram">{hubMonogram(hub.name)}</span>,
          count: hub.unread,
          current: hub.id === communityId ? ("true" as const) : undefined
        })),
        {
          href: alloyPath("/alloy/communities"),
          label: "Explore Hubs",
          icon: icon(Compass),
          current: mode === "explore" ? "page" : undefined
        },
        {
          href: alloyPath("/alloy/communities/new"),
          label: "Create a Hub",
          icon: icon(Plus),
          current: mode === "create" ? "page" : undefined
        }
      ]
    }
  ];
  const railSettings: ShellLinkItem = {
    href: alloyPath("/alloy/settings"),
    label: "Settings",
    icon: icon(GearSix),
    current: mode === "settings" ? "page" : undefined
  };
  // The command palette by pointer and touch; Ctrl+K (⌘K) opens it from the keyboard.
  const railActions: ShellAction[] = [
    {
      id: "jump-to",
      label: "Jump to…",
      icon: icon(MagnifyingGlass),
      dialog: true,
      keyshortcuts: searchShortcut,
      keyLabel: searchShortcut ? (searchShortcut.startsWith("Meta") ? "⌘K" : "Ctrl K") : undefined,
      onSelect: () => setCommandOpen(true)
    }
  ];
  const alloyLinks: AccountLinkGroup = {
    label: "Alloy",
    links: [{ label: "Alloy Settings", href: alloyPath("/alloy/settings"), Icon: GearSix }]
  };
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
                    : location.pathname.endsWith("/agents")
                      ? "AI Agents"
                      : "Appearance"
            }
          ]
        : privateConversation && current
          ? current.service === "amity"
            ? [{ label: "Amity AI" }]
            : [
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
  const routePending = !settings.appearanceReady ? !settings.error : contextPending;
  // Entering Alloy shows one loading state: the bar and one loader, as before the account was
  // known, until the member's settings, their Hubs and conversations, the addressed Hub or
  // conversation, and the code of a page that loads on first use (screenFor) are ready, so no page
  // opens on a loader of its own after the frame appears. Later waits load inside the frame.
  const [entryScreen] = useState(() => screenFor(location.pathname));
  const [entryScreenReady, setEntryScreenReady] = useState(
    () => !entryScreen || entryScreen.ready()
  );
  useEffect(() => {
    if (!entryScreen || entryScreenReady) return;
    let live = true;
    void entryScreen.preload().then(() => {
      if (live) setEntryScreenReady(true);
    });
    return () => {
      live = false;
    };
  }, [entryScreen, entryScreenReady]);
  const entered = useRef(false);
  const entering =
    !entered.current && (routePending || (loading && !home && !error) || !entryScreenReady);
  useLayoutEffect(() => {
    if (!entering) entered.current = true;
  });
  const contextPath = useRef<HTMLElement>(null);
  const breadcrumbKey = crumbs.map(crumb => `${crumb.label}:${crumb.to || ""}`).join("|");
  useLayoutEffect(() => {
    const nav = contextPath.current;
    if (!nav) return;
    const revealDestination = () => {
      if (!nav.contains(document.activeElement)) nav.scrollLeft = nav.scrollWidth;
    };
    revealDestination();
    const observer = new ResizeObserver(revealDestination);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [breadcrumbKey, entering]);
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const element = shell.current;
    if (!viewport || !element) return;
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
  }, [entering]);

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

  if (entering) return <ShellPending label="Opening Alloy…" />;
  return (
    <AlloyPageContextSetter.Provider value={setPageContext}>
      <div
        ref={shell}
        className="alloy-app alloy-layout"
        data-surface="alloy"
        data-font-scale={appearance.textSize}
        data-density={appearance.density}
        data-sidebar={sidebarCollapsed ? "collapsed" : "expanded"}
        data-tree={treeShown ? undefined : "none"}
        data-navigation={navigationOpen ? "navigation" : "content"}
        onKeyDown={event => {
          if (navigationOpen && shouldDismissOnEscape(event.nativeEvent, shell.current)) {
            event.preventDefault();
            returnToContent();
          }
        }}
      >
        <RootFlag name="alloySurface" />
        <RootFlag name="alloyLayout" />
        <a className="alloy-skip" href="#alloy-main">
          Skip to content
        </a>

        {/* The family bar spans the top, with the platform search. Alloy's command palette opens
            from Jump to… on the rail, or Ctrl+K. */}
        <FamilyBar
          app="alloy"
          home={alloyPath("/alloy")}
          className="alloy-bar"
          search={<PlatformSearch app="alloy" />}
          actions={
            <>
              <AmityHeaderLink to={amityPath} current={amityRoute} />
              <MessagesButton href={alloyPath("/alloy/messages")} crossApp={false} unread={unread} />
              <NotificationMenu app="alloy" />
              <AccountMenu
                app="alloy"
                person={{
                  name: person.name,
                  handle: person.handle,
                  avatar: person.avatar,
                  avatarMediaId: person.avatarMediaId,
                  profilePath: profilePath(person)
                }}
                appLinks={alloyLinks}
                onSignOut={async () => {
                  await authClient.logout();
                  navigate(authenticationPath("/sign-in", "alloy"), { replace: true });
                }}
              />
            </>
          }
        />

        <AppRail
          className="alloy-rail"
          label="Alloy"
          actions={railActions}
          groups={railGroups}
          settings={railSettings}
        />

        {/* Tree: the contents of the current mode when it has any (Alloy, Direct Messages or a Hub), a
            column beside the rail. On phones the context bar's Navigation button opens it as a page. */}
        <aside
          className="alloy-sidebar"
          id="alloy-navigation"
          data-context={treeShown ? mode : undefined}
          aria-label={
            mode === "hub" && community
              ? `${community.name} navigation`
              : mode === "messages"
                ? "Direct Messages navigation"
                : mode === "alloy"
                  ? "Home navigation"
                  : "Navigation"
          }
          onClick={event => {
            if (navigationOpen && (event.target as Element).closest("a[href]")) {
              setNavigationOpen(false);
              requestAnimationFrame(() => main.current?.focus());
            }
          }}
        >
          <button ref={back} className="alloy-navigation-back" onClick={returnToContent}>
            <ArrowLeft size={18} aria-hidden="true" />
            Back to {title}
          </button>
          {treeShown && (
            <>
              <header className="alloy-tree-head">
                {mode === "hub" ? (
                  community && (
                    <HubSelector
                      hubs={communities}
                      selected={community}
                      next={home?.pages?.hubs}
                      loading={loading}
                      loadMore={() => loadPage("hubs", undefined, home?.pages?.hubs)}
                      collapsed={sidebarCollapsed}
                      onCurrent={() => {
                        setNavigationOpen(false);
                        requestAnimationFrame(() => main.current?.focus());
                      }}
                    />
                  )
                ) : (
                  <h2>{mode === "messages" ? "Direct Messages" : "Home"}</h2>
                )}
              </header>
              <div className="alloy-sidebar-scroll">
                {mode === "hub" ? (
                  community && (
                    <nav className="alloy-sidebar-space" aria-label={`${community.name} sections`}>
                      <Link
                        to={alloyPath(`/alloy/communities/${community.id}`)}
                        className={
                          !current &&
                          !params.get("view") &&
                          !location.pathname.includes("/settings")
                            ? "active"
                            : undefined
                        }
                        aria-current={
                          !current &&
                          !params.get("view") &&
                          !location.pathname.includes("/settings")
                            ? "page"
                            : undefined
                        }
                      >
                        <FileText size={16} aria-hidden="true" />
                        <span>Briefing</span>
                      </Link>
                      <Link
                        to={alloyPath(`/alloy/communities/${community.id}?view=board`)}
                        className={params.get("view") === "board" ? "active" : undefined}
                        aria-current={params.get("view") === "board" ? "page" : undefined}
                      >
                        <Kanban size={16} aria-hidden="true" />
                        <span>Kanban Board</span>
                      </Link>
                      {(() => {
                        const workbenchActive = params.get("view") === "work" || params.has("artifact");
                        return (
                          <Link
                            to={alloyPath(`/alloy/communities/${community.id}?view=work`)}
                            className={workbenchActive ? "active" : undefined}
                            aria-current={workbenchActive ? "page" : undefined}
                          >
                            <Cube size={16} aria-hidden="true" />
                            <span>Workbench</span>
                          </Link>
                        );
                      })()}
                      <button
                        type="button"
                        className="alloy-rooms-trigger alloy-sidebar-section-label"
                        aria-expanded={roomsOpen}
                        aria-controls="alloy-context-rooms"
                        onClick={() => {
                          setRoomsOpen(open => {
                            if (open) foldedRooms.current.add(community.id);
                            else foldedRooms.current.delete(community.id);
                            return !open;
                          });
                          if (!Object.hasOwn(home?.pages || {}, `rooms:${community.id}`))
                            void paging.run(() => loadPage("rooms", community.id));
                        }}
                      >
                        <span>Rooms</span>
                        <CaretDown size={14} aria-hidden="true" />
                      </button>
                      {roomsOpen && (
                        <div id="alloy-context-rooms" className="alloy-context-rooms">
                          {home?.conversations
                            .filter(room => room.communityId === community.id)
                            .map(room => (
                              <NavLink key={room.id} to={alloyPath(`/alloy/messages/${room.id}`)}>
                                <Hash size={15} aria-hidden="true" />
                                <span className="alloy-room-label">
                                  <span>{room.subject}</span>
                                  {room.amityEnabled && (
                                    <img
                                      src={AMITY_AVATAR}
                                      className="alloy-room-amity"
                                      width={14}
                                      height={14}
                                      alt="Amity AI Enabled"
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
                                  loadPage(
                                    "rooms",
                                    community.id,
                                    home.pages?.[`rooms:${community.id}`]
                                  )
                                )
                              }
                            >
                              More Rooms
                            </button>
                          )}
                          {community.permissions?.manageRooms && (
                            <Link
                              to={alloyPath(`/alloy/communities/${community.id}/settings/rooms`)}
                            >
                              <Plus size={15} aria-hidden="true" />
                              Manage Rooms
                            </Link>
                          )}
                        </div>
                      )}
                      {community.joined !== false &&
                        (() => {
                          const manages =
                            community.ownerId === person.id ||
                            !!community.permissions?.owner ||
                            !!community.permissions?.manageRooms ||
                            !!community.permissions?.manageInvites ||
                            !!community.permissions?.manageMembers;
                          const label = manages ? "Hub Settings" : "Members & Info";
                          return (
                            <Link
                              to={alloyPath(
                                `/alloy/communities/${community.id}/settings${manages ? "" : "/members"}`
                              )}
                              className={`alloy-tree-foot-link${location.pathname.includes("/settings") ? " active" : ""}`}
                              aria-current={
                                location.pathname.includes("/settings") ? "page" : undefined
                              }
                            >
                              <GearSix size={16} aria-hidden="true" />
                              <span>{label}</span>
                            </Link>
                          );
                        })()}
                    </nav>
                  )
                ) : mode === "messages" ? (
                  <>
                    <nav className="alloy-workspace-nav" aria-label="Direct Messages">
                      <Link
                        to={alloyPath("/alloy/messages")}
                        className={directMessagesCurrent ? "active" : undefined}
                        aria-current={directMessagesCurrent ? "page" : undefined}
                      >
                        <ChatCircle size={16} aria-hidden="true" />
                        <span>All Conversations</span>
                        {unread > 0 && (
                          <span className="alloy-sidebar-unread" aria-label={`${unread} Unread`}>
                            {unread > 99 ? "99+" : unread}
                          </span>
                        )}
                      </Link>
                      <Link to={alloyPath("/alloy/messages/new")}>
                        <Plus size={16} aria-hidden="true" />
                        <span>New Message</span>
                      </Link>
                    </nav>
                    {recentDms.length > 0 && (
                      <>
                        <p className="alloy-sidebar-section-label">Recent</p>
                        <div
                          id="alloy-sidebar-dms"
                          className="alloy-context-rooms alloy-sidebar-dms"
                        >
                          {recentDms.map(dm => (
                            <NavLink key={dm.id} to={alloyPath(`/alloy/messages/${dm.id}`)}>
                              <ConversationAvatar conversation={dm} small initials />
                              <span className="alloy-room-label">
                                <span>{(dm.kind === "dm" && dm.peer?.name) || dm.subject}</span>
                              </span>
                              {dm.unread > 0 && (
                                <span className="alloy-sidebar-unread">
                                  {dm.unread > 99 ? "99+" : dm.unread}
                                </span>
                              )}
                            </NavLink>
                          ))}
                        </div>
                      </>
                    )}
                  </>
                ) : (
                  <nav className="alloy-workspace-nav" aria-label="Home">
                    <Link
                      to={alloyPath("/alloy")}
                      className={dashboardRoute ? "active" : undefined}
                      aria-current={dashboardRoute ? "page" : undefined}
                    >
                      <Stack size={16} aria-hidden="true" />
                      <span>Dashboard</span>
                    </Link>
                    <NavLink to={alloyPath("/alloy/people")}>
                      <UsersThree size={16} aria-hidden="true" />
                      <span>People</span>
                    </NavLink>
                    <Link
                      to={alloyPath(amityId ? `/alloy/messages/${amityId}` : "/alloy/amity")}
                      className={amityRoute ? "active" : undefined}
                      aria-current={amityRoute ? "page" : undefined}
                    >
                      <img src={AMITY_AVATAR} alt="" width={16} height={16} />
                      <AmityWordmark height={20} />
                    </Link>
                  </nav>
                )}
                <ErrorNotice error={paging.error} />
              </div>
            </>
          )}
        </aside>

        {/* Context bar: the tree's button and where you are. On phone top-level views (Dashboard,
            Direct Messages index, Amity AI), the bottom nav and top bar already expose every primary
            destination, so omit the redundant sidebar-toggle-only toolbar row. */}
        <header
          className="alloy-toolbar alloy-context-toolbar"
          data-context-pending={contextPending || undefined}
          aria-busy={contextPending || undefined}
        >
          {treeShown && (wideViewport || mode === "hub" || crumbs.length > 0) && (
            <button
              ref={toggle}
              type="button"
              className="alloy-icon alloy-sidebar-collapse"
              aria-label={treeHidden ? "Show Navigation" : "Hide Navigation"}
              aria-controls="alloy-navigation"
              aria-expanded={!treeHidden}
              aria-keyshortcuts={wideViewport ? sidebarShortcut : undefined}
              data-tooltip={treeHidden ? "Show Navigation" : "Hide Navigation"}
              onClick={() =>
                wideViewport
                  ? collapseSidebar(!sidebarCollapsed)
                  : navigationOpen
                    ? returnToContent()
                    : setNavigationOpen(true)
              }
            >
              <SidebarSimple size={16} aria-hidden="true" />
            </button>
          )}
          {/* A top-level page whose own title says where you are clears its crumbs, so the place
              is named once. */}
          {crumbs.length > 0 && (
            <nav ref={contextPath} className="alloy-context-path" aria-label="Current Location">
              {crumbs.map((crumb, index) => (
                <span className="alloy-breadcrumb" key={`${index}:${crumb.label}`}>
                  {index > 0 && <span aria-hidden="true">/</span>}
                  {crumb.to && index < crumbs.length - 1 ? (
                    <Link to={crumb.to} title={crumb.label}>
                      {crumb.label}
                    </Link>
                  ) : (
                    <strong title={crumb.label}>{crumb.label}</strong>
                  )}
                </span>
              ))}
            </nav>
          )}
          <div id="alloy-mobile-toolbar-actions" className="alloy-mobile-toolbar-actions" />
        </header>

        {/* The work itself. */}
        <div className="alloy-content">
          <MaintenanceNotice />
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
                <Suspense fallback={<PagePending label="Opening…" />}>
                  <Routes>
                    <Route index element={<HomeScreen />} />
                    <Route path="dashboard" element={<HomeScreen />} />
                    <Route path="pulse" element={<HomeFeedPage />} />
                    <Route path="share" element={<HomeFeedPage share />} />
                    <Route path="home" element={<HomeFeedPage />} />
                    <Route path="posts/:postId" element={<HomeThreadPage />} />
                    <Route path="people/:personId" element={<HomeProfilePage />} />
                    <Route path="amity" element={<AmityScreen />} />
                    <Route path="amity/usage" element={<AmityUsageScreen />} />
                    <Route path="messages" element={<Conversations />} />
                    <Route path="people" element={<PeopleDirectory />} />
                    <Route path="messages/new" element={<NewConversationScreen />} />
                    <Route path="messages/:conversationId" element={<ConversationScreen />} />
                    <Route path="communities" element={<Communities />} />
                    <Route path="communities/new" element={<CommunitySetup />} />
                    <Route path="communities/:communityId" element={<CommunityScreen />} />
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
                    <Route path="settings/profile" element={<AlloySettings section="profile" />} />
                    <Route path="settings/agents" element={<AlloySettings section="agents" />} />
                    <Route path="invites/:inviteId" element={<InviteScreen />} />
                    <Route path="search" element={<SearchScreen />} />
                    <Route
                      path="*"
                      element={
                        <div className="alloy-page alloy-pane-page">
                          <Empty icon={LinkBreak} title="This Page Is Unavailable">
                            <Link to={alloyPath("/alloy")}>Back to Dashboard</Link>
                          </Empty>
                        </div>
                      }
                    />
                  </Routes>
                </Suspense>
              )}
            </PageLoadingScope>
          </main>
        </div>
        <AlloyCommandPalette
          open={commandOpen}
          onClose={() => setCommandOpen(false)}
          communities={communities}
          conversations={home?.conversations || []}
          amityId={amityId}
        />
        <UsageLimitNotice />
        <UploadManagerHost />
        <PhoneNav
          app="alloy"
          label="Alloy"
          tabs={[
            homeLink,
            { ...directMessages, label: "Messages" },
            pulse,
            {
              href: alloyPath("/alloy/communities"),
              label: "Hubs",
              icon: icon(UsersThree),
              current: hubsCurrent ? (mode === "explore" ? "page" : "true") : undefined
            }
          ]}
          actions={railActions}
          groups={[
            {
              id: "alloy-extra",
              label: "Alloy",
              items: [
                {
                  href: alloyPath("/alloy/people"),
                  label: "People",
                  icon: icon(UsersThree),
                  current: /^\/alloy\/people\/?$/.test(routePath) ? "page" : undefined
                },
                railGroups[0].items[3],
                railSettings
              ]
            },
            {
              id: "alloy-hubs",
              label: "Hubs",
              items: railGroups[1].items.slice(0, 6)
            }
          ]}
          account={
            <DrawerAccount
              app="alloy"
              signedIn
              onSignOut={async () => {
                await authClient.logout();
                navigate(authenticationPath("/sign-in", "alloy"), { replace: true });
              }}
            />
          }
        />
      </div>
    </AlloyPageContextSetter.Provider>
  );
}
