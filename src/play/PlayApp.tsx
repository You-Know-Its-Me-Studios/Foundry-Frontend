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
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode
} from "react";
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowUp,
  Bell,
  BookOpen,
  Books,
  Clock,
  CreditCard,
  Cube,
  FolderSimple,
  GameController,
  GearSix,
  Hash,
  ListBullets,
  MagnifyingGlass,
  Smiley,
  Star,
  UserCircle,
  UsersThree,
  X
} from "@/components/icons";
import { useApp } from "../app/state";
import { useTheme } from "../app/theme";
import { FamilyBar, FamilyBarSignedOut } from "../components/FamilyBar";
import { NotificationMenu } from "../components/NotificationMenu";
import { AppRail } from "../components/shell/AppRail";
import { PhoneNav } from "../components/shell/PhoneNav";
import { AccountMenu, DrawerAccount, type AccountLinkGroup } from "../components/shell/AccountMenu";
import type { ShellGroup, ShellLinkItem } from "../components/shell/ShellLink";
import { MessagesButton } from "../messaging/MessagesButton";
import { ServiceError } from "../domain/models";
import { authClient } from "../services/api";
import { alloyPath, canonicalDestination, foundryUrl, playPath } from "../domain/origins";
import { authenticationPath } from "../domain/application";
import { profilePath } from "../domain/profile-path";
import {
  durationLabel,
  playApi,
  priceLabel,
  type PlayCard,
  type PlayGenre,
  type PlayMe
} from "./api";
import { GlintWordmark, PlayEmpty, PlayLoader } from "./brand";
import { AmityHeaderButton, AmityWidgetHost } from "../amity/AmityWidget";
import { PlaySurface, usePlayMobileScreen } from "./surface";
import "./play.css";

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
const PlayHome = lazy(() => import("./PlayPages").then(module => ({ default: module.PlayHome })));
const PlayKids = lazy(() => import("./kids/KidsApp").then(module => ({ default: module.KidsApp })));
const PlayBrowse = lazy(() =>
  import("./PlayPages").then(module => ({ default: module.PlayBrowse }))
);
const PlayCreator = lazy(() =>
  import("./PlayPages").then(module => ({ default: module.PlayCreator }))
);
const PlayRooms = lazy(() =>
  import("./PlayPages").then(module => ({ default: module.PlayRooms }))
);
const PlayLibrary = lazy(() =>
  import("./PlayPages").then(module => ({ default: module.PlayLibrary }))
);
const PlayNotifications = lazy(() =>
  import("./PlayPages").then(module => ({ default: module.PlayNotifications }))
);
const PlayHelp = lazy(() => import("./PlayPages").then(module => ({ default: module.PlayHelp })));
const PlayPassPage = lazy(() =>
  import("./PlayPages").then(module => ({ default: module.PlayPassPage }))
);
const PlayGamePage = lazy(() =>
  import("./PlayGame").then(module => ({ default: module.PlayGamePage }))
);
const PlayFullScreen = lazy(() =>
  import("./PlayGame").then(module => ({ default: module.PlayFullScreen }))
);
const StudioHome = lazy(() =>
  import("./PlayStudio").then(module => ({ default: module.StudioHome }))
);
const StudioGamePage = lazy(() =>
  import("./PlayStudio").then(module => ({ default: module.StudioGamePage }))
);
const StudioOrdersPage = lazy(() =>
  import("./PlayStudio").then(module => ({ default: module.StudioOrdersPage }))
);
const StudioPayoutsPage = lazy(() =>
  import("./PlayStudio").then(module => ({ default: module.StudioPayoutsPage }))
);
const StudioStoragePage = lazy(() =>
  import("./PlayStudio").then(module => ({ default: module.StudioStoragePage }))
);
const StudioDocsPage = lazy(() =>
  import("./PlayStudio").then(module => ({ default: module.StudioDocsPage }))
);
const PlayAccount = lazy(() =>
  import("./PlayAccount").then(module => ({ default: module.PlayAccount }))
);

type MeState = { me: PlayMe | null; reload: () => void };
const MeContext = createContext<MeState>({ me: null, reload: () => {} });
export const usePlayMe = () => useContext(MeContext);

let genreCache: Promise<PlayGenre[]> | undefined;
/** Genre names, fetched once per visit. The rail and the pages share them. */
export function useGenres() {
  const [genres, setGenres] = useState<PlayGenre[]>();
  useEffect(() => {
    let live = true;
    (genreCache ??= playApi.genres().then(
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

/** Sends a signed-out player to Glint sign-in, returning to their current path. */
export function useSignIn() {
  const navigate = useNavigate(),
    location = useLocation();
  return useCallback(
    () =>
      navigate(
        authenticationPath(playPath("/sign-in"), "foundry", location.pathname + location.search)
      ),
    [navigate, location]
  );
}

/** The family bar's search on Glint: live matches drop down under the field as the player types. */
function ArcadeSearch() {
  const navigate = useNavigate(),
    location = useLocation();
  const mobileScreen = usePlayMobileScreen();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hits, setHits] = useState<PlayCard[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const seqRef = useRef(0);

  const trimmed = query.trim();

  useEffect(() => {
    setOpen(false);
    setActiveIndex(-1);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!searchRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!trimmed) {
      seqRef.current += 1;
      setHits([]);
      setLoading(false);
      setActiveIndex(-1);
      return;
    }
    const seq = ++seqRef.current;
    setLoading(true);
    const timer = window.setTimeout(() => {
      void playApi
        .list({ q: trimmed, page: 1, ...(mobileScreen ? { screen: "mobile" as const } : {}) })
        .then(result => {
          if (seq !== seqRef.current) return;
          setHits(result.items.slice(0, 8));
          setActiveIndex(-1);
        })
        .catch(() => {
          if (seq !== seqRef.current) return;
          setHits([]);
        })
        .finally(() => {
          if (seq === seqRef.current) setLoading(false);
        });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [trimmed, mobileScreen]);

  const openGame = (game: PlayCard) => {
    setOpen(false);
    setActiveIndex(-1);
    navigate(playPath(`/games/${game.slug}`));
  };

  const search = (event: FormEvent) => {
    event.preventDefault();
    if (!trimmed) {
      setOpen(true);
      return;
    }
    const chosen = activeIndex >= 0 ? hits[activeIndex] : hits[0];
    if (chosen) {
      openGame(chosen);
    } else {
      setOpen(true);
    }
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (!hits.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex(current => (current + 1) % hits.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex(current => (current <= 0 ? hits.length - 1 : current - 1));
    }
  };

  return (
    <div className="play-search-wrap" ref={searchRef}>
      <form className="family-bar-field play-search" role="search" onSubmit={search}>
        <MagnifyingGlass size={16} aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          inputMode="search"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && !!trimmed}
          value={query}
          onFocus={() => {
            if (trimmed) setOpen(true);
          }}
          onChange={event => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search games"
          aria-label="Search games"
        />
        {query && (
          <button
            type="button"
            className="play-search-clear"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              setHits([]);
              setActiveIndex(-1);
              inputRef.current?.focus();
            }}
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </form>

      {open && trimmed && (
        <div className="play-search-panel" role="listbox" aria-label="Matching games">
          {loading && hits.length === 0 ? (
            <div className="play-search-status" role="status">
              Searching games…
            </div>
          ) : hits.length === 0 ? (
            <div className="play-search-status" role="status">
              No games matching “{trimmed}”.
            </div>
          ) : (
            hits.map((game, index) => (
              <Link
                key={game.id}
                to={playPath(`/games/${game.slug}`)}
                role="option"
                aria-selected={index === activeIndex}
                className={`play-search-hit${index === activeIndex ? " is-active" : ""}`}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => setOpen(false)}
              >
                <span className="play-search-hit-copy">
                  <strong>{game.title}</strong>
                  <small>
                    {game.genres.length ? game.genres.join(" · ") : "Browser game"}
                    {game.playingNow ? ` · ${game.playingNow} playing now` : ""}
                  </small>
                </span>
                <span className="play-search-hit-meta">
                  {game.sale ? priceLabel(game.sale.price) : priceLabel(game.price)}
                </span>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}

/** The right of the family bar after the theme control: Amity (Glint Studio), Messages,
 * Notifications and the account, or Sign In and Sign Up. */
function GlintBarActions({ studio = false }: { studio?: boolean }) {
  const { me, reload } = usePlayMe(),
    { account } = useApp();
  const navigate = useNavigate(),
    location = useLocation();
  const profile = me?.signedIn ? me.profile : null;
  const unread = me?.signedIn ? me.unread : 0;
  const returnTo = location.pathname + location.search;
  if (!profile)
    return account ? null : (
      <FamilyBarSignedOut
        signIn={authenticationPath(playPath("/sign-in"), "foundry", returnTo)}
        signUp={authenticationPath(playPath("/register"), "foundry", returnTo)}
      />
    );
  return (
    <>
      {studio && <AmityHeaderButton surface="play-studio" />}
      <MessagesButton href={alloyMessages()} />
      <NotificationMenu
        app={studio ? "studio" : "glint"}
        footer={
          <Link to={playPath("/notifications")}>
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
        appLinks={studio ? studioLinks() : glintLinks(unread)}
        onSignOut={async () => {
          await authClient.logout();
          reload();
          navigate(playPath("/"));
        }}
      />
    </>
  );
}

/** Alloy's direct messages, from Glint: Alloy's own address, opened in this tab. */
const alloyMessages = () => canonicalDestination(alloyPath("/alloy/messages"));

/** Glint's own pages in the account menu and the phone drawer. */
function glintLinks(unread: number): AccountLinkGroup {
  return {
    label: "Glint",
    links: [
      { label: "Library", href: playPath("/library"), Icon: Books },
      { label: "Glint Pass", href: playPath("/play-pass"), Icon: Star },
      { label: "Glint Account", href: playPath("/account"), Icon: UserCircle },
      { label: "Glint Notifications", href: playPath("/notifications"), Icon: Bell, count: unread },
      { label: "Glint Kids (Parents)", href: playPath("/kids/parent"), Icon: Smiley }
    ]
  };
}
function studioLinks(): AccountLinkGroup {
  return {
    label: "Glint Studio",
    links: [
      { label: "Glint Account", href: playPath("/account"), Icon: UserCircle },
      { label: "Publisher Docs", href: playPath("/help#make-games"), Icon: BookOpen }
    ]
  };
}

/** The account section of Glint's phone drawer. */
function GlintDrawerAccount({ studio = false }: { studio?: boolean }) {
  const { me } = usePlayMe();
  const location = useLocation();
  const returnTo = location.pathname + location.search;
  const signedIn = !!(me?.signedIn && me.profile);
  const unread = me?.signedIn ? me.unread : 0;
  return (
    <DrawerAccount
      app={studio ? "studio" : "glint"}
      signedIn={signedIn}
      messages={signedIn ? { href: alloyMessages(), crossApp: true } : undefined}
      appLinks={studio ? studioLinks() : glintLinks(unread)}
      signIn={authenticationPath(playPath("/sign-in"), "foundry", returnTo)}
      signUp={authenticationPath(playPath("/register"), "foundry", returnTo)}
    />
  );
}

/** Free play left this month, ahead of the bar's controls. */
function FreePlayLeft() {
  const { me } = usePlayMe();
  const free = me?.meter && !me.meter.pass ? me.meter.free : null;
  if (!free) return null;
  return (
    <Link
      className={`play-ticket-stub${free.remaining <= (me?.meter?.guest || me?.meter?.needsVerification ? 600 : 1800) ? " is-low" : ""}`}
      to={playPath("/library")}
      aria-label={`${durationLabel(free.remaining)} of free play left this month`}
    >
      <Clock size={14} aria-hidden="true" />
      <span>
        <span className="play-num">{durationLabel(free.remaining)}</span> free
      </span>
    </Link>
  );
}

const glyph = (Icon: typeof GameController) => <Icon size={20} />;

/** Glint's navigation, on the rail and on phones: the arcade's destinations, its genres and the
 * way to publish, with the Glint account as its settings. */
function useArcadeNavigation() {
  const genres = useGenres();
  const location = useLocation();
  const path = location.pathname.replace(/^\/play(?=\/|$)/, "") || "/";
  const genre = /^\/genres\/([^/]+)/.exec(path)?.[1];
  const games = path === "/" || /^\/(?:search|games|creators)(?:\/|$)/.test(path);
  const at = (match: boolean, exact: boolean) => (match ? (exact ? ("page" as const) : ("true" as const)) : undefined);
  const destinations: ShellLinkItem[] = [
    { href: playPath("/"), label: "Games", icon: glyph(GameController), current: at(games, path === "/") },
    { href: playPath("/rooms"), label: "Rooms", icon: glyph(UsersThree), current: at(/^\/rooms(?:\/|$)/.test(path), path === "/rooms") },
    { href: playPath("/library"), label: "Library", icon: glyph(Books), current: at(/^\/library(?:\/|$)/.test(path), path === "/library") },
    { href: playPath("/play-pass"), label: "Glint Pass", icon: glyph(Star), current: at(path === "/play-pass", true) }
  ];
  const groups: ShellGroup[] = [
    { id: "glint", items: destinations },
    {
      id: "genres",
      label: "Genres",
      items: (genres || []).map(item => ({
        href: playPath(`/genres/${item.value}`),
        label: item.label,
        icon: glyph(Hash),
        current: genre === item.value ? ("page" as const) : undefined
      }))
    },
    {
      id: "make",
      label: "Make",
      items: [{ href: playPath("/studio"), label: "Publish a game", icon: glyph(ArrowUp) }]
    }
  ];
  const settings: ShellLinkItem = {
    href: playPath("/account"),
    label: "Settings",
    icon: glyph(GearSix),
    current: at(/^\/account(?:\/|$)/.test(path), true)
  };
  return { groups, settings, tabs: destinations };
}

/** Glint Studio's destinations. Releases also covers every game sheet (including per-game Manuals). */
const STUDIO_DESTINATIONS = [
  { to: "/studio", label: "Releases", Icon: Cube },
  { to: "/studio/orders", label: "Orders", Icon: ListBullets },
  { to: "/studio/payouts", label: "Payouts", Icon: CreditCard },
  { to: "/studio/storage", label: "Storage", Icon: FolderSimple },
  { to: "/studio/docs", label: "Docs", Icon: BookOpen }
] as const;

/**
 * Glint Studio's frame: the family bar with GLINT Studio current, then the shared rail (whose
 * studio, Releases, Orders, Payouts, Storage and Docs) beside the register column.
 */
function StudioShell({ children }: { children: ReactNode }) {
  const { me } = usePlayMe(),
    { account } = useApp();
  const theme = useTheme();
  const location = useLocation();
  const profile = me?.signedIn ? me.profile : null;
  const publisherName = profile?.foundryName || profile?.name || account?.email || null;
  const resolvedTheme = theme.value === 1 ? "dark" : "light";
  const studioPath = location.pathname.replace(/^\/play(?=\/)/, "");
  const current =
    STUDIO_DESTINATIONS.find(item => item.to !== "/studio" && studioPath.startsWith(item.to))?.to || "/studio";
  const destinations: ShellLinkItem[] = STUDIO_DESTINATIONS.map(({ to, label, Icon }) => ({
    href: playPath(to),
    label,
    icon: glyph(Icon),
    current: current === to ? (studioPath.replace(/\/+$/, "") === to ? "page" : "true") : undefined
  }));
  const settings: ShellLinkItem = {
    href: playPath("/account"),
    label: "Settings",
    icon: glyph(GearSix)
  };
  return (
    <div
      className="play-site play-studio-site"
      data-surface="play-studio"
      data-theme={resolvedTheme}
      data-density="comfortable"
    >
      <FamilyBar app="studio" home={playPath("/studio")} actions={<GlintBarActions studio />} />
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
        tabs={destinations.slice(0, 4)}
        groups={[
          { id: "studio", label: "Glint Studio", items: destinations },
          { id: "settings", label: "Settings", items: [settings] }
        ]}
        account={<GlintDrawerAccount studio />}
      />
      <AmityWidgetHost surface="play-studio" />
    </div>
  );
}

function Footer() {
  return (
    <footer className="play-footer">
      <div className="play-footer-inner">
        <div className="play-footer-brand">
          <GlintWordmark decorative />
          <span className="play-footer-parent">
            Browser games that start in seconds. Nothing to install. · A product of You Know Its Me Studios.
          </span>
        </div>
        <nav aria-label="About Glint">
          <Link to={playPath("/search")}>All Games</Link>
          <Link to={playPath("/rooms")}>Rooms</Link>
          <Link to={playPath("/play-pass")}>Glint Pass</Link>
          <Link to={playPath("/studio")}>Publish a game</Link>
          <Link to={playPath("/help")}>Help</Link>
          <a href={foundryUrl("/terms")}>Terms</a>
          <a href={foundryUrl("/privacy")}>Privacy</a>
        </nav>
      </div>
    </footer>
  );
}

function NotFound() {
  return (
    <div className="play-page">
      <PlayEmpty
        heading="h1"
        title="Page not found"
        action={
          <Link className="play-button play-button-accent" to={playPath("/")}>
            Browse Glint
          </Link>
        }
      >
        <p>This page is not on Glint. It may have moved, or the game may no longer be available.</p>
      </PlayEmpty>
    </div>
  );
}

/** Glint: the arcade for players and Glint Studio for the people who publish, on one Foundry session. */
export function PlayApp() {
  const { account } = useApp();
  const [me, setMe] = useState<PlayMe | null>(null);
  const [version, setVersion] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();
  const reload = useCallback(() => setVersion(value => value + 1), []);

  const isFullscreenPlayer = /\/games\/[^/]+\/play$/.test(location.pathname);
  const isKidsRoute = /^\/(?:play\/)?kids(?:\/|$)/i.test(location.pathname);
  // A parent's pages in Glint Kids sit in the arcade's frame; a child's profile has no family bar.
  const isKidsParentRoute = /^\/(?:play\/)?kids\/parent(?:\/|$)/i.test(location.pathname);
  const isStudioRoute = /^\/(?:play\/)?studio(?:\/|$)/i.test(location.pathname);
  const wasKidsRoute = useRef(isKidsRoute);

  // When leaving Glint Kids inside the SPA, refresh /play/me so active/paused kid sessions
  // or server Kiosk locks redirect back into /kids without polling /play/kids/session on
  // every adult navigation.
  useEffect(() => {
    const leftKids = wasKidsRoute.current && !isKidsRoute;
    wasKidsRoute.current = isKidsRoute;
    if (leftKids) reload();
  }, [isKidsRoute, reload]);

  useEffect(() => {
    if (!isKidsRoute && (me?.kidsSession === "active" || me?.kidsSession === "paused")) {
      navigate(playPath("/kids"), { replace: true });
    }
  }, [isKidsRoute, me?.kidsSession, navigate]);

  useEffect(() => {
    const controller = new AbortController();
    playApi
      .me(controller.signal)
      .then(
        value => {
          if (controller.signal.aborted) return;
          setMe(value);
          if (!isKidsRoute && (value.kidsSession === "active" || value.kidsSession === "paused")) {
            navigate(playPath("/kids"), { replace: true });
          }
        },
        error => {
          if (controller.signal.aborted) return;
          if (!isKidsRoute && error instanceof ServiceError && error.fields?.reason === "kid_mode_locked") {
            navigate(playPath("/kids"), { replace: true });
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
    } else if (!/^\/(?:play\/)?games\/[^/]+/i.test(location.pathname)) {
      document.title = "Glint";
    }
  }, [isFullscreenPlayer, isKidsRoute, isStudioRoute, location.pathname]);

  if (isKidsRoute && !isKidsParentRoute) {
    return (
      <PlaySurface.Provider value>
        <MeContext.Provider value={{ me, reload }}>
          <Suspense fallback={<PlayLoader page label="Loading Glint Kids…" />}>
            <Routes>
              <Route path="kids/*" element={<PlayKids />} />
            </Routes>
          </Suspense>
        </MeContext.Provider>
      </PlaySurface.Provider>
    );
  }

  if (isFullscreenPlayer) {
    return (
      <PlaySurface.Provider value>
        <MeContext.Provider value={{ me, reload }}>
          <Suspense fallback={<PlayLoader page label="Loading game…" />}>
            <Routes>
              <Route path="games/:slug/play" element={<PlayFullScreen />} />
            </Routes>
          </Suspense>
        </MeContext.Provider>
      </PlaySurface.Provider>
    );
  }

  const routes = (
    <Suspense fallback={<PlayLoader label="Loading…" />}>
      <Routes>
        <Route index element={<PlayHome />} />
        <Route path="search" element={<PlayBrowse />} />
        <Route path="genres/:genre" element={<PlayBrowse />} />
        <Route path="rooms" element={<PlayRooms />} />
        <Route path="games/:slug" element={<PlayGamePage />} />
        <Route path="creators/:handle" element={<PlayCreator />} />
        <Route path="library" element={<PlayLibrary />} />
        <Route path="play-pass" element={<PlayPassPage />} />
        <Route path="notifications" element={<PlayNotifications />} />
        <Route path="account" element={<PlayAccount />} />
        <Route path="help/*" element={<PlayHelp />} />
        <Route path="kids/*" element={<PlayKids />} />
        <Route path="studio" element={<StudioHome />} />
        <Route path="studio/orders" element={<StudioOrdersPage />} />
        <Route path="studio/payouts" element={<StudioPayoutsPage />} />
        <Route path="studio/storage" element={<StudioStoragePage />} />
        <Route path="studio/docs" element={<StudioDocsPage />} />
        <Route path="studio/games/:id" element={<StudioGamePage />} />
        <Route path="studio/:id" element={<StudioGamePage />} />
        <Route path="sign-in" element={<Authentication />} />
        <Route path="sign-in/mfa" element={<MfaChallenge />} />
        <Route path="register" element={<Authentication register />} />
        <Route path="sign-up" element={<Navigate to={playPath("/register") + location.search} replace />} />
        <Route path="verify-email" element={<EmailVerification />} />
        <Route path="forgot-password" element={<PasswordRecovery />} />
        <Route path="reset-password" element={<PasswordRecovery reset />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );

  if (isStudioRoute) {
    return (
      <PlaySurface.Provider value>
        <MeContext.Provider value={{ me, reload }}>
          <StudioShell>{routes}</StudioShell>
        </MeContext.Provider>
      </PlaySurface.Provider>
    );
  }

  return (
    <PlaySurface.Provider value>
      <MeContext.Provider value={{ me, reload }}>
        <ArcadeShell>{routes}</ArcadeShell>
      </MeContext.Provider>
    </PlaySurface.Provider>
  );
}

/** The arcade's frame: the family bar, the shared rail beside the page, and on phones the tab bar
 * with More. Glint Kids' parent pages use it too. */
function ArcadeShell({ children }: { children: ReactNode }) {
  const navigation = useArcadeNavigation();
  const { pathname } = useLocation();
  // Sign-in pages keep the bar and leave the rail and tabs out.
  const signIn = /^\/(?:play\/)?(?:sign-in|register|sign-up|verify-email|forgot-password|reset-password)(?:\/|$)/.test(pathname);
  return (
    <div className="play-site play-arcade-site" data-surface="play" data-density="comfortable">
      <FamilyBar
        app="glint"
        home={playPath("/")}
        search={<ArcadeSearch />}
        status={<FreePlayLeft />}
        actions={<GlintBarActions />}
      />
      <div className="play-arcade-body">
        {!signIn && <AppRail label="Glint" groups={navigation.groups} settings={navigation.settings} />}
        <div className="play-arcade-column">
          <main className="play-main" id="main">
            {children}
          </main>
          <Footer />
        </div>
      </div>
      {!signIn && (
        <PhoneNav
          app="glint"
          label="Glint"
          tabs={navigation.tabs}
          groups={[...navigation.groups, { id: "settings", label: "Settings", items: [navigation.settings] }]}
          account={<GlintDrawerAccount />}
        />
      )}
    </div>
  );
}
