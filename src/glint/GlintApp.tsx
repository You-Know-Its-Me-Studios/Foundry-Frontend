import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode
} from "react";
import { useSyncStickyHeight } from "../app/stickyMeasure";
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowUp,
  Bell,
  BookOpen,
  Books,
  Clock,
  Code,
  CreditCard,
  Cube,
  Flask,
  GameController,
  GearSix,
  Smiley,
  Star,
  Trophy,
  UserCircle,
  UsersThree
} from "@/components/icons";
import { useApp } from "../app/state";
import { useTheme } from "../app/theme";
import { FamilyBar, FamilyBarSignedOut } from "../components/FamilyBar";
import { NotificationMenu } from "../components/NotificationMenu";
import { AppRail } from "../components/shell/AppRail";
import { PhoneNav } from "../components/shell/PhoneNav";
import { AccountMenu, DrawerAccount, type AccountLinkGroup } from "../components/shell/AccountMenu";
import type { ShellGroup, ShellLinkItem } from "../components/shell/ShellLink";
import { TheaterModeButton } from "../components/shell/TheaterModeButton";
import {
  useShellBreadcrumb,
  useUnifiedShellContext,
  type ShellBreadcrumbInput
} from "../components/shell/shellContext";
import { PlatformSearch } from "../components/search/PlatformSearch";
import { ServiceError } from "../domain/models";
import { authClient } from "../services/api";
import { foundryUrl, glintPath } from "../domain/origins";
import { authenticationPath } from "../domain/application";
import { profilePath } from "../domain/profile-path";
import {
  durationLabel,
  glintApi,
  type GlintGenre,
  type GlintMe
} from "./api";
import { FoundryRedirect, GlintEmpty, GlintLoader } from "./brand";
import { GlintFooter } from "./footer";
import { AmityHeaderButton, AmityWidgetHost } from "../amity/AmityWidget";
import { GlintSurface } from "./surface";
import "./glint.css";

const Authentication = lazy(() =>
  import("../pages/Authentication").then(module => ({ default: module.Authentication }))
);
const EmailVerification = lazy(() =>
  import("../pages/Authentication").then(module => ({ default: module.EmailVerification }))
);
const PasswordRecovery = lazy(() =>
  import("../pages/Authentication").then(module => ({ default: module.PasswordRecovery }))
);
const MfaChallenge = lazy(() =>
  import("../pages/Security").then(module => ({ default: module.MfaChallenge }))
);
const GlintHome = lazy(() => import("./GlintPages").then(module => ({ default: module.GlintHome })));
const GlintKids = lazy(() => import("./kids/KidsApp").then(module => ({ default: module.KidsApp })));
const GlintBrowse = lazy(() =>
  import("./GlintPages").then(module => ({ default: module.GlintBrowse }))
);
const GlintCreator = lazy(() =>
  import("./GlintPages").then(module => ({ default: module.GlintCreator }))
);
const GlintRooms = lazy(() =>
  import("./GlintPages").then(module => ({ default: module.GlintRooms }))
);
const GlintLibrary = lazy(() =>
  import("./GlintPages").then(module => ({ default: module.GlintLibrary }))
);
const GlintNotifications = lazy(() =>
  import("./GlintPages").then(module => ({ default: module.GlintNotifications }))
);
const GlintHelp = lazy(() => import("./GlintPages").then(module => ({ default: module.GlintHelp })));
const GlintPassPage = lazy(() =>
  import("./GlintPages").then(module => ({ default: module.GlintPassPage }))
);
const GlintGamePage = lazy(() =>
  import("./GlintGame").then(module => ({ default: module.GlintGamePage }))
);
const GlintFullScreen = lazy(() =>
  import("./GlintGame").then(module => ({ default: module.GlintFullScreen }))
);
const StudioHome = lazy(() =>
  import("./GlintStudio").then(module => ({ default: module.StudioHome }))
);
const StudioGamePage = lazy(() =>
  import("./GlintStudio").then(module => ({ default: module.StudioGamePage }))
);
const StudioOrdersPage = lazy(() =>
  import("./GlintStudio").then(module => ({ default: module.StudioOrdersPage }))
);
const StudioPayoutsPage = lazy(() =>
  import("./GlintStudio").then(module => ({ default: module.StudioPayoutsPage }))
);
const StudioStoragePage = lazy(() =>
  import("./GlintStudio").then(module => ({ default: module.StudioStoragePage }))
);
const StudioDocsPage = lazy(() =>
  import("./GlintStudio").then(module => ({ default: module.StudioDocsPage }))
);
const StudioJamsPage = lazy(() =>
  import("./GlintStudio").then(module => ({ default: module.StudioJamsPage }))
);
const GlintAccount = lazy(() =>
  import("./GlintAccount").then(module => ({ default: module.GlintAccount }))
);
const GlintJamsPage = lazy(() =>
  import("../pages/GlintJamsPage").then(module => ({ default: module.GlintJamsPage }))
);

type MeState = {
  me: GlintMe | null;
  kidsBeta: boolean;
  reload: () => void;
  clearKidsSession: () => void;
  lockKidsSession: () => void;
};
const MeContext = createContext<MeState>({
  me: null,
  kidsBeta: false,
  reload: () => {},
  clearKidsSession: () => {},
  lockKidsSession: () => {},
});
export const useGlintMe = () => useContext(MeContext);

const KIDS_BETA_STORAGE_KEY = "glint_kids_beta";

function readKidsBetaOverride(search: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const param = new URLSearchParams(search).get("kidsBeta");
    if (param === "1" || param === "true") {
      window.localStorage.setItem(KIDS_BETA_STORAGE_KEY, "1");
      return true;
    }
    if (param === "0" || param === "false") {
      window.localStorage.removeItem(KIDS_BETA_STORAGE_KEY);
      return false;
    }
    return window.localStorage.getItem(KIDS_BETA_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

let genreCache: Promise<GlintGenre[]> | undefined;
/** Genre names, fetched once per visit. The rail and the pages share them. */
export function useGenres() {
  const [genres, setGenres] = useState<GlintGenre[]>();
  useEffect(() => {
    let live = true;
    (genreCache ??= glintApi.genres().then(
      result => result.items,
      error => {
        genreCache = undefined;
        throw error;
      }
    )).then(items => live && setGenres(items), () => {});
    return () => {
      live = false;
    };
  }, []);
  return genres;
}

/** The right of the family bar after the theme control: Amity (Glint Studio only),
 * Notifications and the account, or Sign In and Sign Up. */
function GlintBarActions({ studio = false }: { studio?: boolean }) {
  const { me, kidsBeta, reload } = useGlintMe(),
    { account } = useApp();
  const navigate = useNavigate(),
    location = useLocation();
  const profile = me?.signedIn ? me.profile : null;
  const unread = me?.signedIn ? me.unread : 0;
  const returnTo = location.pathname + location.search;
  if (!profile)
    return account ? null : (
      <FamilyBarSignedOut
        signIn={authenticationPath(glintPath("/sign-in"), "foundry", returnTo)}
        signUp={authenticationPath(glintPath("/register"), "foundry", returnTo)}
      />
    );
  return (
    <>
      {studio && <AmityHeaderButton surface="glint-studio" />}
      <NotificationMenu
        app={studio ? "studio" : "glint"}
        footer={
          <Link to={glintPath("/notifications")}>
            Glint notifications{unread ? ` (${unread > 99 ? "99+" : unread})` : ""}
          </Link>
        }
      />
      <AccountMenu
        app={studio ? "studio" : "glint"}
        person={{
          name: profile.name,
          handle: profile.handle,
          avatarMediaId: profile.avatarMediaId,
          profilePath: profilePath(profile)
        }}
        appLinks={studio ? studioLinks() : glintLinks(unread, kidsBeta)}
        onSignOut={async () => {
          await authClient.logout();
          reload();
          navigate(glintPath("/"));
        }}
      />
    </>
  );
}

/** Glint's own pages in the account menu and the phone drawer. */
function glintLinks(unread: number, kidsBeta: boolean): AccountLinkGroup {
  return {
    label: "Glint",
    links: [
      { label: "Library", href: glintPath("/library"), Icon: Books },
      { label: "Player Pass", href: glintPath("/glint-pass"), Icon: Star },
      { label: "Glint Account", href: glintPath("/account"), Icon: UserCircle },
      { label: "Glint Notifications", href: glintPath("/notifications"), Icon: Bell, count: unread },
      ...(kidsBeta ? [{ label: "Glint Kids (Parents)", href: glintPath("/kids/parent"), Icon: Smiley }] : [])
    ]
  };
}
function studioLinks(): AccountLinkGroup {
  return {
    label: "Glint Studio",
    links: [
      { label: "Glint Account", href: glintPath("/account"), Icon: UserCircle },
      { label: "Publisher Docs", href: glintPath("/help#make-games"), Icon: BookOpen }
    ]
  };
}

/** The account section of Glint's phone drawer. */
function GlintDrawerAccount({ studio = false }: { studio?: boolean }) {
  const { me, kidsBeta, reload } = useGlintMe();
  const location = useLocation();
  const navigate = useNavigate();
  const returnTo = location.pathname + location.search;
  const signedIn = !!(me?.signedIn && me.profile);
  const unread = me?.signedIn ? me.unread : 0;
  const mobileGlintLinks: AccountLinkGroup = {
    label: "Glint",
    links: [
      { label: "Glint Account", href: glintPath("/account"), Icon: UserCircle },
      { label: "Glint Notifications", href: glintPath("/notifications"), Icon: Bell, count: unread },
      ...(kidsBeta ? [{ label: "Glint Kids (Parents)", href: glintPath("/kids/parent"), Icon: Smiley }] : [])
    ]
  };
  return (
    <DrawerAccount
      app={studio ? "studio" : "glint"}
      signedIn={signedIn}
      appLinks={studio ? undefined : mobileGlintLinks}
      onSignOut={async () => {
        await authClient.logout();
        reload();
        navigate(glintPath("/"));
      }}
      signIn={authenticationPath(glintPath("/sign-in"), "foundry", returnTo)}
      signUp={authenticationPath(glintPath("/register"), "foundry", returnTo)}
    />
  );
}

/** Free play left this month, ahead of the bar's controls. */
function FreePlayLeft() {
  const { me } = useGlintMe();
  const free = me?.meter && !me.meter.pass ? me.meter.free : null;
  if (!free) return null;
  return (
    <Link
      className={`glint-ticket-stub${free.remaining <= (me?.meter?.guest || me?.meter?.needsVerification ? 600 : 1800) ? " is-low" : ""}`}
      to={glintPath("/library")}
      aria-label={`${durationLabel(free.remaining)} of free play left this month`}
    >
      <Clock size={14} aria-hidden="true" />
      <span>
        <span className="glint-num">{durationLabel(free.remaining)}</span> free
      </span>
    </Link>
  );
}

const glyph = (Icon: typeof GameController) => <Icon size={20} />;

/** Lean Glint Arcade navigation: 5 player items on desktop, quiet bottom For Creators rail
 * footer, Settings hidden when signed out, and zero duplicate Genres links. */
function useArcadeNavigation() {
  const { me } = useGlintMe();
  const signedIn = Boolean(me?.signedIn && me.profile);
  const location = useLocation();
  const path = location.pathname.replace(/^\/glint(?=\/|$)/, "") || "/";
  const games = path === "/" || /^\/(?:search|genres|games|creators)(?:\/|$)/.test(path);
  const at = (match: boolean, exact: boolean) => (match ? (exact ? ("page" as const) : ("true" as const)) : undefined);
  const destinations: ShellLinkItem[] = [
    { href: glintPath("/"), label: "Games", icon: glyph(GameController), current: at(games, path === "/") },
    { href: glintPath("/rooms"), label: "Rooms", icon: glyph(UsersThree), current: at(/^\/rooms(?:\/|$)/.test(path), path === "/rooms") },
    { href: glintPath("/jams"), label: "Jams", icon: glyph(Star), current: at(/^\/jams(?:\/|$)/.test(path), path === "/jams") },
    { href: glintPath("/library"), label: "Library", icon: glyph(Books), current: at(/^\/library(?:\/|$)/.test(path), path === "/library") },
    { href: glintPath("/glint-pass"), label: "Player Pass", icon: glyph(CreditCard), current: at(path === "/glint-pass", true) }
  ];
  // Lean 4-tab phone bar; Jams and quiet For Creators links live inside More.
  const phoneTabs: ShellLinkItem[] = [
    destinations[0],
    destinations[1],
    destinations[3],
    destinations[4]
  ];
  const phoneGroups: ShellGroup[] = [
    {
      id: "glint-more",
      label: "Explore Glint",
      items: [destinations[2]]
    },
    {
      id: "glint-creators",
      label: "For Creators",
      items: [
        { href: glintPath("/studio"), label: "Creator Studio", icon: glyph(ArrowUp) },
        {
          href: foundryUrl("/testing?target=glint"),
          label: "Test Unreleased Games",
          icon: glyph(Flask),
          crossApp: true
        }
      ]
    }
  ];
  const groups: ShellGroup[] = [{ id: "glint", items: destinations }];
  const footerLinks: ShellLinkItem[] = [
    { href: glintPath("/studio"), label: "Publish a game", icon: glyph(ArrowUp) },
    {
      href: foundryUrl("/testing?target=glint"),
      label: "Test Unreleased Games",
      icon: glyph(Flask),
      crossApp: true
    }
  ];
  const settings: ShellLinkItem | undefined = signedIn
    ? {
        href: glintPath("/account"),
        label: "Settings",
        icon: glyph(GearSix),
        current: at(/^\/account(?:\/|$)/.test(path), true)
      }
    : undefined;
  return { groups, footerLinks, settings, tabs: phoneTabs, phoneGroups };
}

/** Glint Studio's 4 focused destinations: Releases (with per-game Manuals & Playtesters),
 * Game Jams, Sales & Payouts (shared with Foundry Store), and SDK Docs. */
const STUDIO_DESTINATIONS = [
  { to: "/studio", label: "Releases", Icon: Cube },
  { to: "/studio/jams", label: "Game Jams", Icon: Trophy },
  { to: "/studio/payouts", label: "Sales & Payouts", Icon: CreditCard }
] as const;

/** Slim internal Glint navigation bar rendered when mounted inside Foundry's unified <Layout>. */
function GlintEmbeddedNav({
  studio = false,
  showTheaterToggle = false
}: {
  studio?: boolean;
  showTheaterToggle?: boolean;
}) {
  const headerRef = useRef<HTMLDivElement>(null);
  const resolveGlintSite = useCallback((el: HTMLElement) => el.closest<HTMLElement>(".glint-site"), []);
  useSyncStickyHeight(headerRef, "--glint-embedded-nav-height", resolveGlintSite);
  const location = useLocation();
  const path = location.pathname.replace(/^\/glint(?=\/|$)/, "") || "/";
  const isArcade = path === "/" || /^\/(?:search|genres|games|creators)(?:\/|$)/.test(path);
  const isJams = /^\/jams(?:\/|$)/.test(path);
  const isRooms = /^\/rooms(?:\/|$)/.test(path);
  const isLibrary = /^\/library(?:\/|$)/.test(path);
  const isPass = path === "/glint-pass";
  const isStudio = /^\/studio(?:\/|$)/.test(path);
  const isSalesPayouts =
    path.startsWith("/studio/payouts") ||
    path.startsWith("/studio/orders") ||
    path.startsWith("/studio/storage");
  const isStudioJams = path.startsWith("/studio/jams");
  const isStudioReleases = isStudio && !isStudioJams && !isSalesPayouts;
  return (
    <div ref={headerRef} className="glint-embedded-header">
      <nav className="glint-embedded-bar" aria-label="Glint navigation">
        <div className="glint-embedded-tabs">
          <Link
            className={`glint-embedded-tab${isArcade ? " is-active" : ""}`}
            aria-current={isArcade ? "page" : undefined}
            to={glintPath("/")}
          >
            <GameController size={15} aria-hidden="true" />
            <span>Arcade</span>
          </Link>
          <Link
            className={`glint-embedded-tab${isJams ? " is-active" : ""}`}
            aria-current={isJams ? "page" : undefined}
            to={glintPath("/jams")}
          >
            <Trophy size={15} aria-hidden="true" />
            <span>Game Jams</span>
          </Link>
          <Link
            className={`glint-embedded-tab${isRooms ? " is-active" : ""}`}
            aria-current={isRooms ? "page" : undefined}
            to={glintPath("/rooms")}
          >
            <UsersThree size={15} aria-hidden="true" />
            <span>Rooms</span>
          </Link>
          <Link
            className={`glint-embedded-tab${isLibrary ? " is-active" : ""}`}
            aria-current={isLibrary ? "page" : undefined}
            to={glintPath("/library")}
          >
            <Books size={15} aria-hidden="true" />
            <span>Library</span>
          </Link>
          <Link
            className={`glint-embedded-tab${isPass ? " is-active" : ""}`}
            aria-current={isPass ? "page" : undefined}
            to={glintPath("/glint-pass")}
          >
            <CreditCard size={15} aria-hidden="true" />
            <span>Player Pass</span>
          </Link>
          <Link
            className={`glint-embedded-tab${isStudio ? " is-active" : ""}`}
            aria-current={isStudio ? "page" : undefined}
            to={glintPath("/studio")}
          >
            <Cube size={15} aria-hidden="true" />
            <span>Studio &amp; SDK</span>
          </Link>
        </div>
        <div className="glint-embedded-actions">
          {!studio && <FreePlayLeft />}
          {showTheaterToggle && <TheaterModeButton compact />}
        </div>
      </nav>
      {studio && (
        <nav className="glint-embedded-subbar" aria-label="Glint Studio navigation">
          <Link
            className={`glint-embedded-sublink${isStudioReleases ? " is-active" : ""}`}
            aria-current={isStudioReleases ? "page" : undefined}
            to={glintPath("/studio")}
          >
            Releases
          </Link>
          <Link
            className={`glint-embedded-sublink${isStudioJams ? " is-active" : ""}`}
            aria-current={isStudioJams ? "page" : undefined}
            to={glintPath("/studio/jams")}
          >
            Game Jams
          </Link>
          <Link
            className={`glint-embedded-sublink${isSalesPayouts ? " is-active" : ""}`}
            aria-current={isSalesPayouts ? "page" : undefined}
            to={glintPath("/studio/payouts")}
          >
            Sales &amp; Payouts
          </Link>
          <Link className="glint-embedded-sublink" to={foundryUrl("/help/developers/glint-sdk")}>
            SDK Docs
          </Link>
        </nav>
      )}
    </div>
  );
}

/**
 * Glint Studio's frame: renders cleanly inside Foundry's unified Layout when embedded,
 * or with its legacy standalone frame when opened directly on the legacy host.
 */
function StudioShell({ children, embedded = false }: { children: ReactNode; embedded?: boolean }) {
  const { me } = useGlintMe(),
    { account } = useApp();
  const theme = useTheme();
  const location = useLocation();
  const profile = me?.signedIn ? me.profile : null;
  const publisherName = profile?.foundryName || profile?.name || account?.email || null;
  const resolvedTheme = theme.value === 1 ? "dark" : "light";
  const studioPath = location.pathname.replace(/^\/glint(?=\/)/, "");
  const isSalesPayoutsPath =
    studioPath.startsWith("/studio/payouts") ||
    studioPath.startsWith("/studio/orders") ||
    studioPath.startsWith("/studio/storage");
  const current = studioPath.startsWith("/studio/jams")
    ? "/studio/jams"
    : isSalesPayoutsPath
      ? "/studio/payouts"
      : "/studio";
  if (embedded) {
    return (
      <div
        className="glint-site glint-studio-site glint-embedded"
        data-surface="glint-studio"
        data-theme={resolvedTheme}
        data-density="comfortable"
      >
        <GlintEmbeddedNav studio />
        <div className="studio-body">
          <div className="studio-register-main">{children}</div>
        </div>
      </div>
    );
  }
  const destinations: ShellLinkItem[] = [
    ...STUDIO_DESTINATIONS.map(({ to, label, Icon }) => ({
      href: glintPath(to),
      label,
      icon: glyph(Icon),
      current: current === to ? (studioPath.replace(/\/+$/, "") === to ? ("page" as const) : ("true" as const)) : undefined
    })),
    {
      href: foundryUrl("/help/developers/glint-sdk"),
      label: "SDK Docs",
      icon: glyph(Code),
      crossApp: true
    }
  ];
  const settings: ShellLinkItem = {
    href: glintPath("/account"),
    label: "Settings",
    icon: glyph(GearSix)
  };
  return (
    <div
      className="glint-site glint-studio-site"
      data-surface="glint-studio"
      data-theme={resolvedTheme}
      data-density="comfortable"
    >
      <FamilyBar
        app="studio"
        home={glintPath("/studio")}
        search={<PlatformSearch app="studio" />}
        actions={<GlintBarActions studio />}
      />
      <div className="studio-body">
        <AppRail
          label="Glint Studio"
          groups={[{ id: "studio", items: destinations }]}
          settings={settings}
          head={
            publisherName && (
              <p className="studio-publisher">
                <span className="studio-publisher-label">Publisher</span>
                <span className="studio-publisher-name">{publisherName}</span>
              </p>
            )
          }
        />
        <main className="studio-register-main" id="main">
          {children}
        </main>
      </div>
      <PhoneNav
        app="studio"
        label="Glint Studio"
        tabs={destinations}
        groups={[
          {
            id: "studio-more",
            label: "Glint",
            items: [
              { href: glintPath("/"), label: "Switch to Arcade", icon: glyph(GameController) },
              settings
            ]
          }
        ]}
        account={<GlintDrawerAccount studio />}
      />
      {profile && <AmityWidgetHost surface="glint-studio" />}
    </div>
  );
}

function NotFound() {
  return (
    <div className="glint-page">
      <GlintEmpty
        heading="h1"
        title="Page not found"
        action={
          <Link className="glint-button glint-button-accent" to={glintPath("/")}>
            Browse Glint
          </Link>
        }
      >
        <p>This page is not on Glint. It may have moved, or the game may no longer be available.</p>
      </GlintEmpty>
    </div>
  );
}

/** Glint: the arcade for players and Glint Studio for the people who publish, on one Foundry session. */
export function GlintApp({ embedded }: { embedded?: boolean } = {}) {
  const { isInsideUnifiedLayout } = useUnifiedShellContext();
  const isEmbedded = embedded ?? isInsideUnifiedLayout;
  const { account } = useApp();
  const [me, setMe] = useState<GlintMe | null>(null);
  const [version, setVersion] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();
  const reload = useCallback(() => setVersion(value => value + 1), []);
  const clearKidsSession = useCallback(
    () => setMe(prev => (prev ? { ...prev, kidsSession: null } : prev)),
    [],
  );
  const lockKidsSession = useCallback(
    () =>
      setMe(prev =>
        prev ? { ...prev, kidsSession: prev.kidsSession || "active" } : { signedIn: false, kidsSession: "active" },
      ),
    [],
  );

  const kidsBetaOverride = readKidsBetaOverride(location.search);
  const kidsBeta = Boolean(me?.kidsBeta === true || kidsBetaOverride);

  const isFullscreenPlayer = /\/games\/[^/]+\/play$/.test(location.pathname);
  const isKidsRoute = /^\/(?:glint\/)?kids(?:\/|$)/i.test(location.pathname);
  // A parent's pages in Glint Kids sit in the arcade's frame once unlocked; a child's active
  // session (including the locked Parent Gate screen and initial session check) keeps adult chrome hidden.
  const isKidsParentRoute = /^\/(?:glint\/)?kids\/parent(?:\/|$)/i.test(location.pathname);
  const isStudioRoute = /^\/(?:glint\/)?studio(?:\/|$)/i.test(location.pathname);
  const hideArcadeChromeForKids =
    isKidsRoute &&
    (!isKidsParentRoute || me === null || me.kidsSession === "active" || me.kidsSession === "paused");

  const glintSubpath = location.pathname.replace(/^\/glint(?=\/|$)/, "") || "/";
  const glintBreadcrumb: ShellBreadcrumbInput[] = (() => {
    const jamMatch = /^\/jams\/([^/]+)/.exec(glintSubpath);
    if (jamMatch) return [{ label: "Glint", href: "/glint" }, { label: "Game Jams", href: "/glint/jams" }, { label: decodeURIComponent(jamMatch[1]) }];
    if (glintSubpath === "/jams") return [{ label: "Glint", href: "/glint" }, { label: "Game Jams" }];
    if (glintSubpath.startsWith("/rooms")) return [{ label: "Glint", href: "/glint" }, { label: "Rooms" }];
    if (glintSubpath.startsWith("/library")) return [{ label: "Glint", href: "/glint" }, { label: "Library" }];
    if (glintSubpath === "/glint-pass") return [{ label: "Glint", href: "/glint" }, { label: "Player Pass" }];
    if (glintSubpath.startsWith("/studio/jams")) return [{ label: "Glint", href: "/glint" }, { label: "Studio & SDK", href: "/glint/studio" }, { label: "Game Jams" }];
    if (glintSubpath.startsWith("/studio/payouts") || glintSubpath.startsWith("/studio/orders") || glintSubpath.startsWith("/studio/storage")) {
      return [{ label: "Glint", href: "/glint" }, { label: "Studio & SDK", href: "/glint/studio" }, { label: "Sales & Payouts" }];
    }
    if (glintSubpath.startsWith("/studio")) return [{ label: "Glint", href: "/glint" }, { label: "Studio & SDK" }];
    const gameMatch = /^\/games\/([^/]+)(\/play)?/.exec(glintSubpath);
    if (gameMatch) {
      const slug = decodeURIComponent(gameMatch[1]);
      return gameMatch[2]
        ? [{ label: "Glint", href: "/glint" }, { label: "Arcade", href: "/glint" }, { label: slug, href: `/glint/games/${encodeURIComponent(slug)}` }, { label: "Play" }]
        : [{ label: "Glint", href: "/glint" }, { label: "Arcade", href: "/glint" }, { label: slug }];
    }
    if (glintSubpath.startsWith("/account")) return [{ label: "Glint", href: "/glint" }, { label: "Account" }];
    if (glintSubpath.startsWith("/notifications")) return [{ label: "Glint", href: "/glint" }, { label: "Notifications" }];
    if (glintSubpath.startsWith("/help")) return [{ label: "Glint", href: "/glint" }, { label: "Help" }];
    if (glintSubpath.startsWith("/search") || glintSubpath.startsWith("/genres/")) return [{ label: "Glint", href: "/glint" }, { label: "Browse" }];
    return [{ label: "Glint", href: "/glint" }, { label: "Arcade" }];
  })();
  useShellBreadcrumb(isEmbedded && !hideArcadeChromeForKids ? glintBreadcrumb : null);

  useEffect(() => {
    const controller = new AbortController();
    glintApi
      .me(controller.signal)
      .then(
        value => {
          if (controller.signal.aborted) return;
          setMe(value);
          if (!isKidsRoute && (value.kidsSession === "active" || value.kidsSession === "paused")) {
            navigate(glintPath("/kids"), { replace: true });
          }
        },
        error => {
          if (controller.signal.aborted) return;
          if (error instanceof ServiceError && error.fields?.reason === "kid_mode_locked") {
            setMe(prev =>
              prev ? { ...prev, kidsSession: prev.kidsSession || "active" } : { signedIn: false, kidsSession: "active" },
            );
            if (!isKidsRoute) {
              navigate(glintPath("/kids"), { replace: true });
            }
            return;
          }
          setMe({ signedIn: false });
        }
      );
    return () => controller.abort();
  }, [account?.email, version, isKidsRoute, navigate]);

  // glint.html paints a static family bar before the app loads; from here the app draws its own.
  useLayoutEffect(() => {
    document.getElementById("family-bar-static")?.remove();
  }, []);

  // The document's surface (arcade or Studio) and theme follow the route before paint.
  useLayoutEffect(() => {
    (
      window as Window & {
        applyApplicationBranding?: (path: string, target: Document, title?: string) => void;
      }
    ).applyApplicationBranding?.(location.pathname, document);
  }, [location.pathname, isStudioRoute]);

  useEffect(() => {
    if (isFullscreenPlayer) return;
    if (isKidsRoute) {
      document.title = "Glint Kids";
    } else if (isStudioRoute) {
      document.title = "Glint Studio";
    } else if (!/^\/(?:glint\/)?games\/[^/]+/i.test(location.pathname)) {
      document.title = "Glint";
    }
  }, [isFullscreenPlayer, isKidsRoute, isStudioRoute, location.pathname]);

  const meValue: MeState = { me, kidsBeta, reload, clearKidsSession, lockKidsSession };

  if (hideArcadeChromeForKids) {
    return (
      <GlintSurface.Provider value>
        <MeContext.Provider value={meValue}>
          <Suspense fallback={<GlintLoader page label="Loading Glint Kids…" />}>
            <Routes>
              <Route path="kids/*" element={<GlintKids />} />
            </Routes>
          </Suspense>
        </MeContext.Provider>
      </GlintSurface.Provider>
    );
  }

  if (isFullscreenPlayer) {
    return (
      <GlintSurface.Provider value>
        <MeContext.Provider value={meValue}>
          <Suspense fallback={<GlintLoader page label="Loading game…" />}>
            <Routes>
              <Route path="games/:slug/play" element={<GlintFullScreen />} />
            </Routes>
          </Suspense>
        </MeContext.Provider>
      </GlintSurface.Provider>
    );
  }

  const routes = (
    <Suspense fallback={<GlintLoader label="Loading…" />}>
      <Routes>
        <Route index element={<GlintHome />} />
        <Route path="search" element={<GlintBrowse />} />
        <Route path="genres/:genre" element={<GlintBrowse />} />
        <Route path="rooms" element={<GlintRooms />} />
        <Route path="games/:slug" element={<GlintGamePage />} />
        <Route path="creators/:handle" element={<GlintCreator />} />
        <Route path="library" element={<GlintLibrary />} />
        <Route path="glint-pass" element={<GlintPassPage />} />
        <Route path="jams" element={<GlintJamsPage />} />
        <Route path="jams/:slug" element={<GlintJamsPage />} />
        <Route path="notifications" element={<GlintNotifications />} />
        <Route path="account" element={<GlintAccount />} />
        <Route path="help/*" element={<GlintHelp />} />
        <Route path="kids/*" element={<GlintKids />} />
        <Route path="studio" element={<StudioHome />} />
        <Route path="studio/playtests" element={<FoundryRedirect to={`/testing${location.search}`} />} />
        <Route path="studio/playtests/*" element={<FoundryRedirect to={`/testing${location.search}`} />} />
        <Route path="studio/jams" element={<StudioJamsPage />} />
        <Route path="studio/orders" element={<StudioOrdersPage />} />
        <Route path="studio/payouts" element={<StudioPayoutsPage />} />
        <Route path="studio/storage" element={<StudioStoragePage />} />
        <Route path="studio/docs" element={<StudioDocsPage />} />
        <Route path="studio/games/:id" element={<StudioGamePage />} />
        <Route path="studio/:id" element={<StudioGamePage />} />
        <Route path="sign-in" element={<Authentication />} />
        <Route path="sign-in/mfa" element={<MfaChallenge />} />
        <Route path="register" element={<Authentication register />} />
        <Route path="sign-up" element={<Navigate to={glintPath("/register") + location.search} replace />} />
        <Route path="verify-email" element={<EmailVerification />} />
        <Route path="forgot-password" element={<PasswordRecovery />} />
        <Route path="reset-password" element={<PasswordRecovery reset />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );

  if (isStudioRoute) {
    return (
      <GlintSurface.Provider value>
        <MeContext.Provider value={meValue}>
          <StudioShell embedded={isEmbedded}>{routes}</StudioShell>
        </MeContext.Provider>
      </GlintSurface.Provider>
    );
  }

  return (
    <GlintSurface.Provider value>
      <MeContext.Provider value={meValue}>
        <ArcadeShell embedded={isEmbedded}>{routes}</ArcadeShell>
      </MeContext.Provider>
    </GlintSurface.Provider>
  );
}

/** The arcade's frame: renders cleanly inside Foundry's unified Layout when embedded,
 * or with its standalone frame on legacy host access. */
function ArcadeShell({ children, embedded = false }: { children: ReactNode; embedded?: boolean }) {
  const navigation = useArcadeNavigation();
  const { pathname } = useLocation();
  // Sign-in pages keep the bar and leave the rail and tabs out.
  const signIn = /^\/(?:glint\/)?(?:sign-in|register|sign-up|verify-email|forgot-password|reset-password)(?:\/|$)/.test(pathname);
  const isGamePage = /^\/(?:glint\/)?games\/[^/]+(?:\/play)?$/.test(pathname);
  if (embedded) {
    return (
      <div className="glint-site glint-arcade-site glint-embedded" data-surface="glint" data-density="comfortable">
        {!signIn && <GlintEmbeddedNav showTheaterToggle={isGamePage} />}
        <div className="glint-arcade-body">
          <div className="glint-arcade-column">
            <div className="glint-main">{children}</div>
            <GlintFooter />
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="glint-site glint-arcade-site" data-surface="glint" data-density="comfortable">
      <FamilyBar
        app="glint"
        home={glintPath("/")}
        quietApps
        search={<PlatformSearch app="glint" />}
        status={<FreePlayLeft />}
        actions={<GlintBarActions />}
      />
      <div className="glint-arcade-body">
        {!signIn && (
          <AppRail
            label="Glint"
            groups={navigation.groups}
            footerLinks={navigation.footerLinks}
            footerLabel="For Creators"
            footerQuiet
            settings={navigation.settings}
          />
        )}
        <div className="glint-arcade-column">
          <main className="glint-main" id="main">
            {children}
          </main>
          <GlintFooter />
        </div>
      </div>
      {!signIn && (
        <PhoneNav
          app="glint"
          label="Glint"
          tabs={navigation.tabs}
          groups={navigation.phoneGroups}
          account={<GlintDrawerAccount />}
        />
      )}
    </div>
  );
}
