import { alloyPath, legacyAlloyPath } from "../domain/origins";
import { HomeScreen } from "./AlloyHome";
import { AlloyPublicHome, HomeFeedPage, HomeProfilePage, HomeRoutes, HomeThreadPage } from "./AlloyHomeFeed";
import { isSharePath, shareReturnPath, shareValues } from "./homeShare";
import { isHomePath, treelessMode, type SpineMode } from "./spineModes";
import "./theme.css";
import "./alloy.css";
import "./alloy-shell.css";
import "./home.css";
import { usePageScroll } from "../app/usePageScroll";
import { usePrimaryShortcut } from "../app/keyboardShortcuts";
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
import { Link, Navigate, useNavigate } from "../components/ApplicationNavigation";
import {
  Compass,
  Pulse,
  SquaresFour,
  Plus,
  UsersThree,
  GearSix,
  Sparkle,
  Stack,
  LinkBreak,
  SignIn,
  Tray
} from "@/components/icons";
import { useApp, usePerson } from "../app/state";
import { AlloyProvider, useAlloy } from "./state";
import { Empty, ErrorNotice, PagePending, spaceTypeLabel } from "./ui";
import { ShellPending } from "./ShellPending";
import { FamilyBar, FamilyBarSignedOut } from "../components/FamilyBar";
import { AppRail } from "../components/shell/AppRail";
import { PhoneNav, type PhoneTab } from "../components/shell/PhoneNav";
import { AccountMenu, DrawerAccount, type AccountLinkGroup } from "../components/shell/AccountMenu";
import {
  countLabel,
  type ShellGroup,
  type ShellLinkItem
} from "../components/shell/ShellLink";
import {
  useShellBreadcrumb,
  useUnifiedShellContext,
  type ShellBreadcrumbInput
} from "../components/shell/shellContext";
import { PageLoader, PageLoadingScope } from "../components/loading/Loaders";
import { PlatformSearch } from "../components/search/PlatformSearch";
import { NotificationMenu } from "../components/NotificationMenu";
import { AmityHeaderButton, AmityWidgetHost } from "../amity/AmityWidget";
import { profilePath } from "../domain/profile-path";
import { Conversations, ConversationScreen, NewConversationScreen } from "./Conversation";
import { InboxShell, countInboxBadge } from "./ConversationDirectory";
import { HubHeader, type HubTab } from "./HubHeader";
import { AlloyPreferencesProvider, useAlloyPreferences } from "./preferences";
import { AmityScreen, AmityUsageScreen } from "./Amity";
import { isDirectConversation } from "./conversations";
import { AlloyTooltips } from "./Tooltips";
import { removeRetiredMessageDrafts } from "./retiredMessageDrafts";
import { authClient } from "../services/api";
import { authenticationPath } from "../domain/application";
import { UploadManagerHost } from "../uploads/UploadManager";
import { UsageLimitNotice } from "../usage/UsageLimitNotice";
import { MaintenanceNotice } from "../platform/MaintenanceNotice";
import { AlloyCommandPalette } from "./AlloyCommandPalette";
import {
  AlloyPageContextSetter,
  type AlloyPageContext,
  useIsTransientRailCollapsed,
  useRememberedHubRoom
} from "./PageContext";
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
  if (/^\/alloy\/settings(?:\/notifications)?$/.test(path))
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
  "/alloy/settings/agreements": "/workspace/agreements",
  "/alloy/settings/profile": "/workspace/settings",
  "/alloy/settings/communication": "/workspace/settings",
  "/alloy/settings/agents": "/workspace/agents"
};
export const foundryDestination = (pathname: string) =>
  FOUNDRY_DESTINATIONS[legacyAlloyPath(pathname).replace(/\/+$/, "")];

export function AlloyApp({ embedded }: { embedded?: boolean } = {}) {
  const { isInsideUnifiedLayout } = useUnifiedShellContext();
  const isEmbedded = embedded ?? isInsideUnifiedLayout;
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
      <AlloyContent embedded={isEmbedded} />
    </AlloyProvider>
  );
}

function AlloyEmbeddedBar({
  mode,
  amityRoute,
  inboxCount,
  hubsCount
}: {
  mode: SpineMode | undefined;
  amityRoute: boolean;
  inboxCount: number;
  hubsCount: number;
}) {
  return (
    <nav className="alloy-embedded-bar" aria-label="Alloy navigation">
      <div className="alloy-embedded-tabs">
        <Link
          className={`alloy-embedded-tab${mode === "alloy" && !amityRoute ? " is-active" : ""}`}
          aria-current={mode === "alloy" && !amityRoute ? "page" : undefined}
          to={alloyPath("/alloy")}
        >
          <SquaresFour size={15} aria-hidden="true" />
          <span>Hubs</span>
          {hubsCount > 0 && <span className="alloy-embedded-count">{hubsCount}</span>}
        </Link>
        <Link
          className={`alloy-embedded-tab${mode === "messages" ? " is-active" : ""}`}
          aria-current={mode === "messages" ? "page" : undefined}
          to={alloyPath("/alloy/messages")}
        >
          <Tray size={15} aria-hidden="true" />
          <span>Inbox</span>
          {inboxCount > 0 && <span className="alloy-embedded-badge">{countLabel(inboxCount)}</span>}
        </Link>
        <Link
          className={`alloy-embedded-tab${mode === "pulse" ? " is-active" : ""}`}
          aria-current={mode === "pulse" ? "page" : undefined}
          to={alloyPath("/alloy/pulse")}
        >
          <Pulse size={15} aria-hidden="true" />
          <span>Pulse</span>
        </Link>
        <Link
          className={`alloy-embedded-tab${amityRoute ? " is-active" : ""}`}
          aria-current={amityRoute ? "page" : undefined}
          to={alloyPath("/alloy/amity")}
        >
          <Sparkle size={15} aria-hidden="true" />
          <span>Amity AI</span>
        </Link>
        <Link
          className={`alloy-embedded-tab${mode === "explore" || mode === "create" ? " is-active" : ""}`}
          aria-current={mode === "explore" ? "page" : undefined}
          to={alloyPath("/alloy/communities")}
        >
          <Compass size={15} aria-hidden="true" />
          <span>Explore</span>
        </Link>
      </div>
      <div className="alloy-embedded-actions">
        <Link className="alloy-embedded-action" to={alloyPath("/alloy/communities/new")}>
          <Plus size={14} aria-hidden="true" />
          <span>New Hub</span>
        </Link>
        <Link
          className={`alloy-embedded-icon${mode === "settings" ? " is-active" : ""}`}
          aria-label="Alloy Settings"
          to={alloyPath("/alloy/settings")}
        >
          <GearSix size={16} aria-hidden="true" />
        </Link>
      </div>
    </nav>
  );
}

function AlloyContent({ embedded }: { embedded: boolean }) {
  const { appLoading, loadError, refresh, mfaChallenge, account } = useApp();
  const person = usePerson(),
    location = useLocation();
  useLayoutEffect(() => {
    document.documentElement.removeAttribute("data-alloy-startup");
  }, []);
  useLayoutEffect(() => {
    (
      window as Window & {
        applyApplicationBranding?: (path: string, target: Document, title?: string) => void;
      }
    ).applyApplicationBranding?.(location.pathname, document);
  }, [location.pathname]);
  const routePath = legacyAlloyPath(location.pathname);
  const signedOutBreadcrumb: ShellBreadcrumbInput[] = /^\/alloy\/(?:pulse|home|posts|people)(?:\/|$)/.test(routePath)
    ? [{ label: "Alloy", href: "/alloy" }, { label: "Pulse" }]
    : [{ label: "Alloy", href: "/alloy" }, { label: "Hubs" }];
  useShellBreadcrumb(embedded && (!person || mfaChallenge || account?.emailVerified === false) ? signedOutBreadcrumb : null);
  // The page Alloy is entered at downloads its code while the session loads; Shell waits for it.
  const [entryScreen] = useState(() => screenFor(location.pathname));
  useEffect(() => {
    void entryScreen?.preload();
  }, [entryScreen]);
  const moved = foundryDestination(location.pathname);
  if (moved) return <Navigate replace to={`${moved}${location.search}${location.hash}`} />;
  if (appLoading) {
    if (embedded) {
      return (
        <div className="alloy-app alloy-pending alloy-embedded" data-surface="alloy">
          <RootFlag name="alloySurface" />
          <div id="alloy-main" className="alloy-main" tabIndex={-1}>
            {loadError ? (
              <div className="alloy-page">
                <ErrorNotice error={loadError} retry={() => void refresh()} />
              </div>
            ) : (
              <PageLoader label="Opening Alloy…" />
            )}
          </div>
        </div>
      );
    }
    return (
      <ShellPending label="Opening Alloy…">
        {loadError && (
          <div className="alloy-page">
            <ErrorNotice error={loadError} retry={() => void refresh()} />
          </div>
        )}
      </ShellPending>
    );
  }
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
  if ((!person || emailUnverified) && !mfaChallenge && isHomePath(location.pathname)) {
    if (embedded) {
      return (
        <div className="alloy-app alloy-public-home alloy-embedded" data-surface="alloy">
          <RootFlag name="alloySurface" />
          <nav className="alloy-embedded-bar" aria-label="Alloy navigation">
            <div className="alloy-embedded-tabs">
              <Link className="alloy-embedded-tab is-active" aria-current="page" to={alloyPath("/alloy/pulse")}>
                <Pulse size={15} aria-hidden="true" />
                <span>Pulse</span>
              </Link>
              <Link className="alloy-embedded-tab" to={alloyPath("/alloy/communities")}>
                <Compass size={15} aria-hidden="true" />
                <span>Explore Hubs</span>
              </Link>
            </div>
            <div className="alloy-embedded-actions">
              {emailUnverified ? (
                <Link
                  className="alloy-embedded-action is-primary"
                  to={authenticationPath("/verify-email", "alloy", location.pathname + location.search)}
                >
                  Verify Email
                </Link>
              ) : (
                <Link
                  className="alloy-embedded-action is-primary"
                  to={authenticationPath("/sign-in", "alloy", location.pathname + location.search)}
                >
                  Sign In to Open Hubs
                </Link>
              )}
            </div>
          </nav>
          <div id="alloy-main" className="alloy-main alloy-public-main" tabIndex={-1}>
            <HomeRoutes />
          </div>
        </div>
      );
    }
    return <AlloyPublicHome signedIn={!!person} verifyRequired={emailUnverified} />;
  }
  if (!person || mfaChallenge || emailUnverified) {
    const GateContainer = embedded ? "div" : "main";
    return (
      <div className={`alloy-app alloy-gate${embedded ? " alloy-embedded" : ""}`} data-surface="alloy">
        <RootFlag name="alloySurface" />
        {!embedded && (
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
        )}
        <GateContainer id="alloy-main" className="alloy-gate-body" tabIndex={-1}>
          <div className="alloy-gate-prompt">
            <SignIn size={24} aria-hidden="true" />
            <h1>
              {emailUnverified
                ? "Verify Your Email to Open Alloy"
                : mfaChallenge
                  ? "Complete Your Sign-in"
                  : "Team rooms built for shipping."}
            </h1>
            <p>
              {emailUnverified
                ? "Confirm your email address to open Hubs, Rooms, and direct messages."
                : mfaChallenge
                  ? "Sign in to continue."
                  : "Sign in with your Foundry account to open Hubs, Kanban boards, visual Workbench reviews, and direct messages."}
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
        </GateContainer>
      </div>
    );
  }
  return (
    <AlloyPreferencesProvider key={person.id}>
      <Shell embedded={embedded} />
    </AlloyPreferencesProvider>
  );
}

function Shell({ embedded }: { embedded: boolean }) {
  const settings = useAlloyPreferences();
  const shell = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLDivElement & HTMLElement>(null);

  const { home, loading, error, routeContext, refresh } = useAlloy(),
    person = usePerson()!;
  const { preferences } = settings;
  const appearance = preferences.appearance;
  const location = useLocation();
  const navigate = useNavigate();
  const [commandOpen, setCommandOpen] = useState(false);
  const [, setPageContext] = useState<AlloyPageContext>();
  const transientRailCollapsed = useIsTransientRailCollapsed();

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
    location.pathname === alloyPath("/alloy/people") ||
    (location.pathname === alloyPath("/alloy/search") &&
      new URLSearchParams(location.search).get("scope") === "messages");
  const routePath = legacyAlloyPath(location.pathname);
  const pulseIndex = /^\/alloy\/(?:pulse|home)\/?$/.test(routePath);
  const dashboardRoute = /^\/alloy\/?(?:dashboard\/?)?$/.test(routePath);
  const amityRoute = /^\/alloy\/amity(?:\/|$)/.test(routePath);

  const mode: SpineMode | undefined = communityId
    ? "hub"
    : (treelessMode(location.pathname) ??
      (amityRoute
        ? "alloy"
        : messagesRoute && (!privateConversation || !current || isDirectConversation(current))
          ? "messages"
          : dashboardRoute || privateConversation || /^\/alloy\/search\/?$/.test(routePath)
            ? "alloy"
            : undefined));

  usePrimaryShortcut({
    key: "k",
    scope: shell,
    invoke: () => {
      setCommandOpen(open => !open);
      return true;
    }
  });
  usePageScroll("#alloy-main");

  const contextLabel = privateConversation ? "Opening Conversation…" : "Opening Hub…";
  const communities = home?.communities.filter(c => c.joined !== false) || [];
  const params = new URLSearchParams(location.search);
  const inboxCount = countInboxBadge(home, person.id);
  const hubsUnread = communities.reduce((sum, hub) => sum + (hub.unread || 0), 0);

  const hubRooms = community
    ? (home?.conversations || []).filter(room => room.communityId === community.id)
    : [];
  const roomsUnread = community
    ? home?.pages?.[`rooms:${community.id}`]
      ? community.unread || 0
      : hubRooms.length
        ? hubRooms.reduce((sum, room) => sum + (room.unread || 0), 0)
        : community.unread || 0
    : 0;
  const rememberedRoom = useRememberedHubRoom(community?.id);
  const defaultRoomId =
    (rememberedRoom && (!hubRooms.length || hubRooms.some(room => room.id === rememberedRoom))
      ? rememberedRoom
      : undefined) || hubRooms[0]?.id;
  const canManage =
    !!community &&
    community.joined !== false &&
    (community.ownerId === person.id ||
      !!community.permissions?.owner ||
      !!community.permissions?.manageRooms ||
      !!community.permissions?.manageInvites ||
      !!community.permissions?.manageMembers);
  const hubTab: HubTab = location.pathname.includes("/settings")
    ? "settings"
    : params.get("view") === "board"
      ? "board"
      : params.get("view") === "work" || params.has("artifact")
        ? "workbench"
        : current?.communityId
          ? "rooms"
          : "briefing";

  const isDayOneNewcomer =
    Boolean(home) &&
    communities.length === 0 &&
    (home?.conversations?.length ?? 0) === 0 &&
    (home?.requests?.length ?? 0) === 0 &&
    (home?.invites?.length ?? 0) === 0 &&
    (home?.conversationRequests?.length ?? 0) === 0;

  const hubsCurrent = mode === "hub" || mode === "explore" || mode === "create";
  const icon = (Glyph: typeof Pulse) => <Glyph size={20} />;
  const pulseLink: ShellLinkItem = {
    href: alloyPath("/alloy/pulse"),
    label: "Pulse",
    icon: icon(Pulse),
    current: mode === "pulse" ? (pulseIndex ? "page" : "true") : undefined
  };
  const homeLink: ShellLinkItem = {
    href: alloyPath("/alloy"),
    label: "Home",
    icon: icon(SquaresFour),
    current:
      (mode === "alloy" && !amityRoute) || (isDayOneNewcomer && mode === "pulse")
        ? dashboardRoute || (isDayOneNewcomer && pulseIndex)
          ? "page"
          : "true"
        : undefined
  };
  const inboxLink: ShellLinkItem = {
    href: alloyPath("/alloy/messages"),
    label: "Inbox",
    icon: icon(Tray),
    count: inboxCount,
    current:
      mode === "messages"
        ? location.pathname === alloyPath("/alloy/messages") ||
          location.pathname === alloyPath("/alloy/people")
          ? "page"
          : "true"
        : undefined
  };

  // Single-rail Alloy navigation: on Day 1 (0 Hubs/DMs), Home already lands on unified
  // NewcomerPulseHome without competing Home vs Pulse duplication; active users get both.
  const railGroups: ShellGroup[] = [
    {
      id: "alloy",
      items: isDayOneNewcomer ? [homeLink, inboxLink] : [pulseLink, homeLink, inboxLink]
    },
    {
      id: "hubs",
      label: "Hubs",
      items: [
        ...communities.slice(0, 12).map(hub => ({
          href: alloyPath(`/alloy/communities/${encodeURIComponent(hub.id)}`),
          label: hub.name,
          icon: <span className="app-rail-monogram">{hubMonogram(hub.name)}</span>,
          count: hub.unread,
          current: hub.id === communityId ? ("true" as const) : undefined
        })),
        {
          href: alloyPath("/alloy/communities/new"),
          label: "Create a Hub",
          icon: icon(Plus),
          current: mode === "create" ? "page" : undefined
        },
        {
          href: alloyPath("/alloy/communities"),
          label: "Explore Hubs",
          icon: icon(Compass),
          current: mode === "explore" ? "page" : undefined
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
  const alloyLinks: AccountLinkGroup = {
    label: "Alloy",
    links: [{ label: "Alloy Settings", href: alloyPath("/alloy/settings"), Icon: GearSix }]
  };

  const hubsSheetTab: PhoneTab = {
    kind: "sheet",
    id: "your-hubs",
    label: "Hubs",
    icon: icon(Stack),
    count: hubsUnread,
    current: hubsCurrent ? (mode === "explore" ? "page" : "true") : undefined,
    title: "Your Hubs",
    renderContent: close => (
      <>
        <section className="phone-drawer-group" aria-label="Joined Hubs">
          <h3>Joined Hubs</h3>
          {communities.map(hub => (
            <Link
              key={hub.id}
              to={alloyPath(`/alloy/communities/${encodeURIComponent(hub.id)}`)}
              className="phone-drawer-link"
              aria-current={hub.id === communityId ? "page" : undefined}
              onClick={close}
            >
              <span className="phone-drawer-icon" aria-hidden="true">
                <span className="app-rail-monogram">{hubMonogram(hub.name)}</span>
              </span>
              <span className="phone-drawer-label">
                {hub.name}
                <span className="alloy-phone-hubs-meta">
                  {hub.template === "project" ? "Team Hub" : spaceTypeLabel(hub.template)}
                  {typeof hub.memberCount === "number"
                    ? ` · ${hub.memberCount} ${hub.memberCount === 1 ? "member" : "members"}`
                    : ""}
                </span>
              </span>
              {!!hub.unread && (
                <span className="phone-drawer-count" aria-hidden="true">
                  {countLabel(hub.unread)}
                </span>
              )}
            </Link>
          ))}
          {!communities.length && (
            <p className="alloy-phone-hubs-empty">
              You have not joined any project Hubs yet.
            </p>
          )}
        </section>
        <section className="phone-drawer-group" aria-label="Hub Actions">
          <h3>Actions</h3>
          <Link
            to={alloyPath("/alloy/communities/new")}
            className="phone-drawer-link"
            onClick={close}
          >
            <span className="phone-drawer-icon" aria-hidden="true">
              <Plus size={20} />
            </span>
            <span className="phone-drawer-label">Create a Hub</span>
          </Link>
          <Link
            to={alloyPath("/alloy/communities")}
            className="phone-drawer-link"
            onClick={close}
          >
            <span className="phone-drawer-icon" aria-hidden="true">
              <Compass size={20} />
            </span>
            <span className="phone-drawer-label">Explore Hubs</span>
          </Link>
        </section>
      </>
    )
  };
  const exploreHubsTab: ShellLinkItem = {
    href: alloyPath("/alloy/communities"),
    label: "Explore",
    icon: icon(Compass),
    current: mode === "explore" ? "page" : undefined
  };
  const phoneTabs: PhoneTab[] = isDayOneNewcomer
    ? [homeLink, inboxLink, hubsSheetTab, exploreHubsTab]
    : [homeLink, pulseLink, inboxLink, hubsSheetTab];

  const routePending = !settings.appearanceReady ? !settings.error : contextPending;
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

  const showHubHeader = !content && mode === "hub" && !!community;
  const wrapDirectMessageInInbox =
    privateConversation && !communityId && current?.service !== "amity";

  const shellBreadcrumb: ShellBreadcrumbInput[] = (() => {
    if (mode === "hub" && community) {
      const hubHref = alloyPath(`/alloy/communities/${encodeURIComponent(community.id)}`);
      const tabNames: Record<HubTab, string> = {
        briefing: "Briefing",
        rooms: current?.subject ? `#${current.subject}` : "Rooms",
        board: "Board",
        workbench: "Workbench",
        settings: "Settings"
      };
      return [
        { label: "Alloy", href: "/alloy" },
        { label: "Hubs", href: "/alloy" },
        { label: community.name, href: hubHref },
        ...(hubTab !== "briefing" ? [{ label: tabNames[hubTab] }] : [])
      ];
    }
    if (mode === "pulse") return [{ label: "Alloy", href: "/alloy" }, { label: "Pulse" }];
    if (mode === "messages") return [{ label: "Alloy", href: "/alloy" }, { label: "Inbox" }];
    if (mode === "explore") return [{ label: "Alloy", href: "/alloy" }, { label: "Explore Hubs" }];
    if (mode === "create") return [{ label: "Alloy", href: "/alloy" }, { label: "Create a Hub" }];
    if (mode === "settings") return [{ label: "Alloy", href: "/alloy" }, { label: "Settings" }];
    if (amityRoute) return [{ label: "Alloy", href: "/alloy" }, { label: "Amity AI" }];
    return [{ label: "Alloy", href: "/alloy" }, { label: "Hubs" }];
  })();
  useShellBreadcrumb(embedded ? shellBreadcrumb : null);

  if (entering) {
    return embedded ? (
      <div className="alloy-app alloy-pending alloy-embedded" data-surface="alloy">
        <RootFlag name="alloySurface" />
        <div id="alloy-main" className="alloy-main" tabIndex={-1}>
          <PageLoader label="Opening Alloy…" />
        </div>
      </div>
    ) : (
      <ShellPending label="Opening Alloy…" />
    );
  }
  const MainElement = embedded ? "div" : "main";
  return (
    <AlloyPageContextSetter.Provider value={setPageContext}>
      <div
        ref={shell}
        className={`alloy-app alloy-layout${embedded ? " alloy-embedded" : ""}`}
        data-surface="alloy"
        data-font-scale={appearance.textSize}
        data-density={appearance.density}
        data-hub-header={showHubHeader ? "true" : undefined}
      >
        <RootFlag name="alloySurface" />
        <RootFlag name="alloyLayout" />
        {!embedded && (
          <a className="alloy-skip" href="#alloy-main">
            Skip to content
          </a>
        )}

        {/* Standalone legacy host chrome: omitted when mounted inside Foundry's unified <Layout>. */}
        {!embedded && (
          <>
            <FamilyBar
              app="alloy"
              home={alloyPath("/alloy")}
              className="alloy-bar"
              search={<PlatformSearch app="alloy" disableCommandK />}
              actions={
                <>
                  <AmityHeaderButton surface="alloy" desktopVisible />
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
              groups={railGroups}
              settings={railSettings}
              forceCollapsed={transientRailCollapsed}
            />
          </>
        )}

        {embedded && !showHubHeader && (
          <AlloyEmbeddedBar
            mode={mode}
            amityRoute={amityRoute}
            inboxCount={inboxCount}
            hubsCount={communities.length}
          />
        )}

        {/* The work itself. */}
        <div className="alloy-content">
          {!embedded && <MaintenanceNotice />}
          <div className="alloy-shell-status">
            <ErrorNotice error={routeContext?.error || error} retry={() => void refresh()} />
          </div>
          {showHubHeader && (
            <HubHeader
              community={community}
              communities={communities}
              activeTab={hubTab}
              roomsUnread={roomsUnread}
              defaultRoomId={defaultRoomId}
              canManage={canManage}
            />
          )}
          <MainElement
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
                    <Route
                      path="messages/:conversationId"
                      element={
                        wrapDirectMessageInInbox ? (
                          <InboxShell
                            activeTab="messages"
                            activeConversationId={conversationId}
                            detailOpen
                          >
                            <ConversationScreen />
                          </InboxShell>
                        ) : (
                          <ConversationScreen />
                        )
                      }
                    />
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
                    <Route path="invites/:inviteId" element={<InviteScreen />} />
                    <Route path="search" element={<SearchScreen />} />
                    <Route
                      path="*"
                      element={
                        <div className="alloy-page alloy-pane-page">
                          <Empty icon={LinkBreak} title="This Page Is Unavailable">
                            <Link to={alloyPath("/alloy")}>Back to Studio Home</Link>
                          </Empty>
                        </div>
                      }
                    />
                  </Routes>
                </Suspense>
              )}
            </PageLoadingScope>
          </MainElement>
        </div>
        <AlloyCommandPalette
          open={commandOpen}
          onClose={() => setCommandOpen(false)}
          communities={communities}
          conversations={home?.conversations || []}
        />
        <UsageLimitNotice />
        <UploadManagerHost />
        <AmityWidgetHost surface="alloy" hideLauncher />
        {!embedded && (
          <PhoneNav
            app="alloy"
            label="Alloy"
            tabs={phoneTabs}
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
                  railSettings
                ]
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
        )}
      </div>
    </AlloyPageContextSetter.Provider>
  );
}
