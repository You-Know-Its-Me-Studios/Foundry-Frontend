import {
  alloyPath,
  legacyAlloyPath,
  isAlloyHostname,
  browserHostname,
  FOUNDRY_ORIGIN
} from "../domain/origins";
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
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Route, Routes, useLocation, useMatch } from "react-router-dom";
import { Link, NavLink, Navigate, useNavigate } from "../components/ApplicationNavigation";
import {
  ArrowUpRight,
  ChatCircle,
  Compass,
  Pulse,
  SquaresFour,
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
  CaretDown,
  CaretLeft,
  CaretRight,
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
import { AlloyMark, AlloyWordmark, AlloyWordmarkText } from "./AlloyBrand";
import { Conversations, ConversationScreen, NewConversationScreen } from "./Conversation";
import { AlloyPreferencesProvider, useAlloyPreferences } from "./preferences";
import { AmityScreen, AmityUsageScreen } from "./Amity";
import { directConversations, isDirectConversation } from "./conversations";
import { type Community } from "./api";
import { AlloyTooltips } from "./Tooltips";
import { removeRetiredMessageDrafts } from "./retiredMessageDrafts";
import { authClient } from "../services/api";
import { authenticationPath } from "../domain/application";
import { UploadManagerHost } from "../uploads/UploadManager";
import { UsageLimitNotice } from "../usage/UsageLimitNotice";
import { AppearanceMenu } from "../components/AppearanceMenu";
import { FeedbackButton } from "../platform/FeedbackButton";
import { MaintenanceNotice } from "../platform/MaintenanceNotice";
import {
  FamilyAccountPortrait,
  FamilyOwnershipLine,
  FamilySwitchProduct
} from "../components/FamilyAccountCues";
import { ActionPopover } from "./ActionPopover";
import { AlloyPageContextSetter, type AlloyPageContext, type AlloyBreadcrumb } from "./PageContext";
import { InlineLoader } from "../components/loading/Loaders";
import { PageLoadingScope } from "../components/loading/Loaders";
import { RootFlag } from "../app/rootFlags";
import type { Profile } from "../domain/models";

// Screens outside messaging and Home Base load when first opened.
const Communities = lazy(() =>
  import("./Communities").then(module => ({ default: module.Communities }))
);
const CommunitySetup = lazy(() =>
  import("./CommunitySetup").then(module => ({ default: module.CommunitySetup }))
);
const CommunityScreen = lazy(() =>
  import("./CommunityManagement").then(module => ({ default: module.CommunityScreen }))
);
const CommunitySettings = lazy(() =>
  import("./CommunityManagement").then(module => ({ default: module.CommunitySettings }))
);
const InviteScreen = lazy(() =>
  import("./CommunityManagement").then(module => ({ default: module.InviteScreen }))
);
const SearchScreen = lazy(() =>
  import("./Search").then(module => ({ default: module.SearchScreen }))
);
const AlloySettings = lazy(() =>
  import("./Settings").then(module => ({ default: module.AlloySettings }))
);
const PeopleDirectory = lazy(() =>
  import("./People").then(module => ({ default: module.PeopleDirectory }))
);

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
          "/sign-in",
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
        <Link className="alloy-wordmark" to={alloyPath("/alloy")} aria-label="Alloy, Powered by Foundry">
          <AlloyWordmark decorative />
          <span className="alloy-wordmark-powered" aria-hidden="true">
            Powered by Foundry
          </span>
        </Link>
        <Empty
          icon={SignIn}
          title={
            emailUnverified
              ? "Verify Your Email to Open Alloy"
              : mfaChallenge
                ? "Complete Your Sign-in"
                : "A Place to Make Things Together"
          }
        >
          <p>
            {emailUnverified
              ? "Confirm your email address to unlock Alloy rooms, hubs, and direct messages."
              : "Use your Foundry account to open Alloy."}
          </p>
          <Link
            className="alloy-primary"
            to={
              emailUnverified
                ? authenticationPath("/verify-email", "alloy", location.pathname + location.search)
                : mfaChallenge
                  ? authenticationPath("/sign-in/mfa", "alloy", location.pathname + location.search)
                  : authenticationPath("/sign-in", "alloy", location.pathname + location.search)
            }
          >
            {emailUnverified ? "Verify Email" : "Sign In to Alloy"} <ArrowUpRight size={18} />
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

function Shell() {
  const settings = useAlloyPreferences();
  const shell = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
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
  const sidebarKey = `foundry:alloy:sidebar-collapsed:${person.id}`;
  const [collapsedPreference, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem(sidebarKey) === "true";
    } catch {
      return false;
    }
  });
  const desktop = () => window.matchMedia?.("(min-width: 720px)").matches ?? true;
  const [wideViewport, setWideViewport] = useState(desktop);
  useEffect(() => {
    const media = window.matchMedia?.("(min-width: 720px)");
    if (!media) return;
    const update = () => setWideViewport(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  // The spine is wide from 1200px. Collapsing it back to its strip of icons is the member's choice
  // and is kept the same way as the tree's.
  const spineKey = `foundry:alloy:spine-collapsed:${person.id}`;
  const [spineCollapsed, setSpineCollapsed] = useState(() => {
    try {
      return localStorage.getItem(spineKey) === "true";
    } catch {
      return false;
    }
  });
  const collapseSpine = (collapsed: boolean) => {
    setSpineCollapsed(collapsed);
    try {
      localStorage.setItem(spineKey, String(collapsed));
    } catch {
      // Storage unavailable
    }
  };
  // Alloy's tree is how Dashboard, People and Amity are reached, so it follows the same saved choice.
  const sidebarCollapsed = collapsedPreference && wideViewport;
  const collapseSidebar = (collapsed: boolean) => {
    setSidebarCollapsed(collapsed);
    try {
      localStorage.setItem(sidebarKey, String(collapsed));
    } catch {
      // Storage unavailable
    }
  };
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
  const pulseIndex = location.pathname === alloyPath("/alloy") || /^\/alloy\/?$/.test(routePath);
  const dashboardRoute = /^\/alloy\/dashboard\/?$/.test(routePath);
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
              /^\/alloy\/(?:people|search|live)\/?$/.test(routePath)
            ? "alloy"
            : undefined));
  // A Hub's tree needs the Hub; one that cannot be opened has nothing to list.
  const treeShown =
    mode === "alloy" || mode === "messages" || (mode === "hub" && (!!community || contextPending));
  const searchFocus = useRef<number | undefined>(undefined);
  const searchShortcut = usePrimaryShortcut({
    key: "k",
    scope: shell,
    allowFrom: searchField,
    invoke: () => {
      // Without a tree there is no search field beside the page, so the shortcut opens Search.
      if (!treeShown) {
        navigate(alloyPath("/alloy/search"));
        return true;
      }
      if (sidebarCollapsed && desktop()) {
        collapseSidebar(false);
      } else if (!searchField.current || searchField.current.disabled) return false;
      if (window.matchMedia("(max-width:719px)").matches) setNavigationOpen(true);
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
    const viewport = window.matchMedia("(min-width: 720px)");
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
      onClick={() => (navigationOpen ? returnToContent() : setNavigationOpen(true))}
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
      to={isAlloyHostname(browserHostname()) ? FOUNDRY_ORIGIN : "/"}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Open Foundry (Opens in a New Tab)"
    >
      Foundry <ArrowUpRight size={15} />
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
  }, [breadcrumbKey]);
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
        data-surface="alloy"
        data-font-scale={appearance.textSize}
        data-density={appearance.density}
        data-sidebar={sidebarCollapsed ? "collapsed" : "expanded"}
        data-spine={spineCollapsed ? "collapsed" : undefined}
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

        {/* Spine: the brand in the header row; under the header line the three modes; then the
            Hubs: joined Hubs, Explore Hubs and Create a Hub. Amity, Settings and the account sit at
            its foot. Only the current entry is marked. From 1200px it is wide enough to name every
            entry beside its icon and to carry "Powered by Foundry" after the brand, and the member
            can collapse it; collapsed, or under that width, it is a strip of icons and the names
            (alloy-spine-name) are left to the tooltips. */}
        <aside className="alloy-spine" aria-label="Workspaces">
          <Link className="alloy-spine-brand" to={alloyPath("/alloy")} aria-label="Alloy">
            <AlloyMark decorative />
            <span className="alloy-spine-name" aria-hidden="true">
              <AlloyWordmarkText decorative />
              <span className="alloy-wordmark-powered">Powered by Foundry</span>
            </span>
          </Link>
          <div className="alloy-spine-modes">
            <Link
              to={alloyPath("/alloy")}
              className="alloy-spine-item alloy-spine-mode"
              aria-current={mode === "pulse" ? (pulseIndex ? "page" : "true") : undefined}
            >
              <Pulse size={20} aria-hidden="true" />
              <span className="alloy-spine-label">Pulse</span>
            </Link>
            <Link
              to={alloyPath("/alloy/dashboard")}
              className="alloy-spine-item alloy-spine-mode"
              aria-label="Alloy workspace"
              aria-current={mode === "alloy" && !amityRoute ? (dashboardRoute ? "page" : "true") : undefined}
            >
              <SquaresFour size={20} aria-hidden="true" />
              <span className="alloy-spine-label" aria-hidden="true">
                Alloy
              </span>
            </Link>
            <Link
              to={alloyPath("/alloy/messages")}
              className="alloy-spine-item alloy-spine-mode"
              aria-label={
                unread > 0 ? `DMs, Direct Messages, ${unread} unread` : "DMs, Direct Messages"
              }
              aria-current={
                mode === "messages"
                  ? location.pathname === alloyPath("/alloy/messages")
                    ? "page"
                    : "true"
                  : undefined
              }
            >
              <ChatCircle size={20} aria-hidden="true" />
              {unread > 0 && (
                <span className="alloy-spine-badge" aria-hidden="true">
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
              <span className="alloy-spine-label alloy-spine-short" aria-hidden="true">
                DMs
              </span>
              <span className="alloy-spine-name" aria-hidden="true">
                Direct Messages
              </span>
            </Link>
          </div>
          <nav className="alloy-spine-hubs" aria-label="Your Hubs">
            {communities.slice(0, 8).map(hub => (
              <Link
                key={hub.id}
                to={alloyPath(`/alloy/communities/${hub.id}`)}
                className="alloy-spine-item alloy-spine-hub"
                aria-label={hub.unread ? `${hub.name}, ${hub.unread} unread` : hub.name}
                data-tooltip={hub.name}
                aria-current={hub.id === communityId ? "page" : undefined}
              >
                <span>{hubMonogram(hub.name)}</span>
                {!!hub.unread && (
                  <span className="alloy-spine-badge" aria-hidden="true">
                    {hub.unread > 99 ? "99+" : hub.unread}
                  </span>
                )}
                <span className="alloy-spine-name" aria-hidden="true">
                  {hub.name}
                </span>
              </Link>
            ))}
            <Link
              to={alloyPath("/alloy/communities")}
              className="alloy-spine-item"
              aria-label="Explore Hubs"
              data-tooltip="Explore Hubs"
              aria-current={mode === "explore" ? "page" : undefined}
            >
              <Compass size={20} aria-hidden="true" />
              <span className="alloy-spine-name" aria-hidden="true">
                Explore Hubs
              </span>
            </Link>
            <Link
              to={alloyPath("/alloy/communities/new")}
              className="alloy-spine-item"
              aria-label="Create a Hub"
              data-tooltip="Create a Hub"
              aria-current={mode === "create" ? "page" : undefined}
            >
              <Plus size={20} aria-hidden="true" />
              <span className="alloy-spine-name" aria-hidden="true">
                Create a Hub
              </span>
            </Link>
          </nav>
          <div className="alloy-spine-foot">
            <button
              type="button"
              className="alloy-spine-item alloy-spine-toggle"
              aria-label={spineCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
              aria-expanded={!spineCollapsed}
              data-tooltip={spineCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
              onClick={() => collapseSpine(!spineCollapsed)}
            >
              {spineCollapsed ? (
                <CaretRight size={20} aria-hidden="true" />
              ) : (
                <CaretLeft size={20} aria-hidden="true" />
              )}
              <span className="alloy-spine-name" aria-hidden="true">
                Collapse
              </span>
            </button>
            <Link
              to={alloyPath("/alloy/amity")}
              className="alloy-spine-item"
              aria-label="Amity AI"
              data-tooltip="Amity AI"
              aria-current={amityRoute ? "page" : undefined}
            >
              <img src={AMITY_AVATAR} alt="" width={20} height={20} />
              <span className="alloy-spine-name" aria-hidden="true">
                Amity AI
              </span>
            </Link>
            <Link
              to={alloyPath("/alloy/settings")}
              className="alloy-spine-item"
              aria-label="Alloy Settings"
              data-tooltip="Alloy Settings"
              aria-current={mode === "settings" ? "page" : undefined}
            >
              <GearSix size={20} aria-hidden="true" />
              <span className="alloy-spine-name" aria-hidden="true">
                Settings
              </span>
            </Link>
            <AlloyAccountMenu person={person} />
          </div>
        </aside>

        {/* Tree: the contents of the current mode when it has any (Alloy, Direct Messages or a Hub).
            On phones it is also the Navigation page, which keeps Back and the utilities in every mode. */}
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
                  ? "Alloy navigation"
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
          <div className="alloy-drawer-actions">
            <FeedbackButton className="alloy-icon" size={16} />
            {foundryLink}
            <AppearanceMenu buttonClassName="alloy-icon" iconSize={16} />
          </div>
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
                  <h2>{mode === "messages" ? "Direct Messages" : "Alloy"}</h2>
                )}
              </header>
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
                <MagnifyingGlass size={15} aria-hidden="true" />
                <input
                  ref={searchField}
                  type="search"
                  aria-label="Search Alloy"
                  aria-keyshortcuts={searchShortcut}
                  placeholder="Search"
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                />
                <kbd aria-hidden="true">{searchShortcut?.replace("Control", "Ctrl")}</kbd>
              </form>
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
                  <nav className="alloy-workspace-nav" aria-label="Alloy">
                    <Link
                      to={alloyPath("/alloy/dashboard")}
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

        {/* Toolbar: where you are, and the three utilities. */}
        <header
          className="alloy-toolbar alloy-context-toolbar"
          data-context-pending={contextPending || undefined}
          aria-busy={contextPending || undefined}
        >
          {mobileNavigation}
          {treeShown && (
            <button
              type="button"
              className="alloy-icon alloy-sidebar-collapse"
              aria-label={sidebarCollapsed ? "Show Navigation" : "Hide Navigation"}
              aria-controls="alloy-navigation"
              aria-expanded={!sidebarCollapsed}
              aria-keyshortcuts={sidebarShortcut}
              data-tooltip={sidebarCollapsed ? "Show Navigation" : "Hide Navigation"}
              onClick={() => collapseSidebar(!sidebarCollapsed)}
            >
              <SidebarSimple size={16} aria-hidden="true" />
            </button>
          )}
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
          <div id="alloy-mobile-toolbar-actions" className="alloy-mobile-toolbar-actions" />
          <div className="alloy-context-actions">
            <FeedbackButton className="alloy-icon" size={16} />
            {foundryLink}
            <AppearanceMenu buttonClassName="alloy-icon" iconSize={16} />
          </div>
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
                    <Route index element={<HomeFeedPage />} />
                    <Route path="share" element={<HomeFeedPage share />} />
                    {/* Off Alloy's host (locally and on the dev preview) alloyPath("/alloy") links here. */}
                    {!isAlloyHostname(browserHostname()) && (
                      <Route path="home" element={<HomeFeedPage />} />
                    )}
                    <Route path="dashboard" element={<HomeScreen />} />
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
                        <Empty icon={LinkBreak} title="This Page Is Unavailable">
                          <Link to={alloyPath("/alloy")}>Back to Pulse</Link>
                        </Empty>
                      }
                    />
                  </Routes>
                </Suspense>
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

/** Spine-foot 24px circular Account portrait opening Switch Product + Account ownership popover. */
function AlloyAccountMenu({ person }: { person: Profile }) {
  const navigate = useNavigate(),
    location = useLocation(),
    [pending, setPending] = useState(false),
    [error, setError] = useState<string>();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  useEffect(() => {
    setAnchor(null);
  }, [location.key]);
  const logout = async () => {
    if (pending) return;
    setPending(true);
    setError(undefined);
    try {
      await authClient.logout();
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
        className="alloy-spine-account-trigger alloy-account-trigger"
        aria-label={`Account, ${person.name}`}
        data-tooltip={`Account, ${person.name}`}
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
        <FamilyAccountPortrait
          name={person.name}
          avatarUrl={person.avatar}
          avatarMediaId={person.avatarMediaId}
        />
        <span className="alloy-spine-name" aria-hidden="true">
          {person.name}
        </span>
      </button>
      <ActionPopover
        anchor={anchor}
        title="Account"
        close={() => setAnchor(null)}
        menu
        align="start"
        width={300}
        className="alloy-account-actions"
        topLayer
      >
        <div className="alloy-account-identity">
          <FamilyAccountPortrait
            name={person.name}
            avatarUrl={person.avatar}
            avatarMediaId={person.avatarMediaId}
          />
          <div>
            <strong>{person.name}</strong>
            {person.handle && <small>@{person.handle}</small>}
          </div>
        </div>
        <FamilySwitchProduct current="alloy" onSelect={() => setAnchor(null)} />
        <div className="alloy-account-links">
          <Link
            role="menuitem"
            tabIndex={-1}
            to={alloyPath("/alloy/settings")}
            onClick={() => setAnchor(null)}
          >
            Alloy Settings
          </Link>
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            className="is-danger"
            disabled={pending}
            onClick={() => void logout()}
          >
            {pending ? "Signing Out…" : "Sign Out"}
          </button>
          {error && <p role="alert">{error}</p>}
        </div>
        <FamilyOwnershipLine onNavigate={() => setAnchor(null)} />
      </ActionPopover>
    </>
  );
}
