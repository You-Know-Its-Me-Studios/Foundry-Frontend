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
  type ReactNode,
  type RefObject
} from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowUp,
  ArrowUpRight,
  Bell,
  BookOpen,
  Books,
  CaretDown,
  Clock,
  CreditCard,
  Cube,
  FolderSimple,
  GameController,
  ListBullets,
  MagnifyingGlass,
  UsersThree,
  X
} from "@/components/icons";
import { useApp } from "../app/state";
import { setThemePreference, useTheme, type ThemePreference } from "../app/theme";
import { FamilyBar } from "../components/FamilyBar";
import {
  FamilyAccountPortrait,
  FamilyOwnershipLine,
  FamilySwitchProduct
} from "../components/FamilyAccountCues";
import { ServiceError } from "../domain/models";
import { authClient } from "../services/api";
import { foundryUrl, playPath } from "../domain/origins";
import { authenticationPath } from "../domain/application";
import {
  durationLabel,
  playApi,
  priceLabel,
  type PlayCard,
  type PlayGenre,
  type PlayMe,
  type PlayProfile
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

/** Glint Studio's destinations. Releases also covers every game sheet (including per-game Manuals). */
const STUDIO_DESTINATIONS = [
  { to: "/studio", label: "Releases", Icon: Cube },
  { to: "/studio/orders", label: "Orders", Icon: ListBullets },
  { to: "/studio/payouts", label: "Payouts", Icon: CreditCard },
  { to: "/studio/storage", label: "Storage", Icon: FolderSimple }
] as const;

/** Closes an open menu on Escape and on a press outside `ref`. */
function useMenuDismiss(open: boolean, close: () => void, ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) close();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, close, ref]);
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

/** The bell as an icon link to Glint's notifications, with the unread count. */
function NotificationsLink({ unread }: { unread: number }) {
  return (
    <Link
      className="family-bar-icon"
      to={playPath("/notifications")}
      aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
    >
      <Bell size={20} aria-hidden="true" />
      {unread > 0 && (
        <span className="family-bar-count play-num" aria-hidden="true">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}

/** The arcade's account menu: who is signed in, the product switcher and the account links. */
function ArcadeAccountMenu({
  profile,
  unread,
  className,
  onClose
}: {
  profile: PlayProfile;
  unread: number;
  className?: string;
  onClose: () => void;
}) {
  const { reload } = usePlayMe(),
    { toast } = useApp();
  const navigate = useNavigate();

  const signOut = async () => {
    try {
      await authClient.logout();
      onClose();
      reload();
      navigate(playPath("/"));
    } catch {
      toast("You couldn't be signed out. Try again.");
    }
  };

  return (
    <div className={`play-menu${className ? ` ${className}` : ""}`} role="menu" aria-label="Account menu">
      <div className="play-menu-identity">
        <FamilyAccountPortrait name={profile.name} avatarMediaId={profile.avatarMediaId} />
        <div>
          <strong>{profile.name}</strong>
          {profile.handle && <small>@{profile.handle}</small>}
        </div>
      </div>
      <FamilySwitchProduct current="play" onSelect={onClose} />
      <div className="play-menu-links">
        <Link role="menuitem" to={playPath("/kids/parent")}>
          Glint Kids (Parents)
        </Link>
        <Link role="menuitem" to={playPath("/account")}>
          Glint Account &amp; Pass
        </Link>
        <Link role="menuitem" to={playPath("/notifications")}>
          Notifications{unread ? ` (${unread})` : ""}
        </Link>
        <button role="menuitem" type="button" onClick={signOut}>
          Sign Out
        </button>
      </div>
      <FamilyOwnershipLine onNavigate={onClose} />
    </div>
  );
}

/** The account trigger in the family bar. Narrow screens open the same menu from the dock instead. */
function ArcadeBarAccount({ profile, unread }: { profile: PlayProfile; unread: number }) {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);
  useMenuDismiss(open, close, accountRef);

  return (
    <div className="play-account play-bar-account" ref={accountRef}>
      <button
        type="button"
        className="family-bar-account"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account, ${profile.name}`}
        onClick={() => setOpen(value => !value)}
      >
        <FamilyAccountPortrait name={profile.name} avatarMediaId={profile.avatarMediaId} />
        <CaretDown size={14} aria-hidden="true" />
      </button>
      {open && <ArcadeAccountMenu profile={profile} unread={unread} className="play-bar-menu" onClose={close} />}
    </div>
  );
}

/** The right of the family bar: free time left, then the bell and account, or Sign In and Sign Up. */
function ArcadeBarActions() {
  const { me } = usePlayMe(),
    { account } = useApp();
  const location = useLocation();
  const profile = me?.signedIn ? me.profile : null;
  const unread = me?.signedIn ? me.unread : 0;
  const free = me?.meter && !me.meter.pass ? me.meter.free : null;
  const returnTo = location.pathname + location.search;

  return (
    <>
      {free && (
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
      )}
      {profile ? (
        <>
          <NotificationsLink unread={unread} />
          <ArcadeBarAccount profile={profile} unread={unread} />
        </>
      ) : (
        !account && (
          <>
            <Link className="family-bar-signin" to={authenticationPath(playPath("/sign-in"), "foundry", returnTo)}>
              Sign In
            </Link>
            <Link className="family-bar-signup" to={authenticationPath(playPath("/register"), "foundry", returnTo)}>
              Sign Up
            </Link>
          </>
        )
      )}
    </>
  );
}

/** The arcade's left rail on wide screens: the three destinations, the genres, and the way to publish. */
function ArcadeRail() {
  const genres = useGenres();
  const location = useLocation();
  const path = location.pathname.replace(/^\/play(?=\/|$)/, "") || "/";
  const genre = /^\/genres\/([^/]+)/.exec(path)?.[1];
  const games = path === "/" || /^\/(?:search|games|creators)(?:\/|$)/.test(path);
  const current = (match: boolean) => (match ? ("page" as const) : undefined);

  return (
    <aside className="play-rail">
      <div className="play-rail-inner">
        <nav className="play-rail-nav" aria-label="Glint">
          <Link className="play-rail-link" to={playPath("/")} aria-current={current(games)}>
            <GameController size={20} aria-hidden="true" />
            Games
          </Link>
          <Link className="play-rail-link" to={playPath("/rooms")} aria-current={current(/^\/rooms(?:\/|$)/.test(path))}>
            <UsersThree size={20} aria-hidden="true" />
            Rooms
          </Link>
          <Link className="play-rail-link" to={playPath("/library")} aria-current={current(/^\/library(?:\/|$)/.test(path))}>
            <Books size={20} aria-hidden="true" />
            Library
          </Link>
        </nav>
        {genres && genres.length > 0 && (
          <nav className="play-rail-nav" aria-labelledby="play-rail-genres">
            <h2 className="play-rail-label" id="play-rail-genres">
              Genres
            </h2>
            {genres.map(item => (
              <Link
                key={item.value}
                className="play-rail-genre"
                to={playPath(`/genres/${item.value}`)}
                aria-current={current(genre === item.value)}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}
        <Link className="play-rail-publish" to={playPath("/studio")}>
          <ArrowUp size={16} aria-hidden="true" />
          Publish a game
        </Link>
      </div>
    </aside>
  );
}

/**
 * The dock, Glint's navigation on narrow screens where the rail does not fit: Games, Rooms, Library
 * and Account. It floats centered from 640px and spans the bottom edge below that. Account opens the
 * product switcher and the account links.
 */
function ArcadeBottomDock() {
  const { me } = usePlayMe();
  const location = useLocation(),
    signIn = useSignIn();
  const [menuOpen, setMenuOpen] = useState(false);
  const dockRef = useRef<HTMLDivElement>(null);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search]);
  useMenuDismiss(menuOpen, closeMenu, dockRef);

  const profile = me?.signedIn ? me.profile : null;
  const unread = me?.signedIn ? me.unread : 0;

  return (
    <div className="play-dock-wrap" ref={dockRef}>
      <nav className="play-dock" aria-label="Glint navigation">
        <NavLink className="play-dock-item" to={playPath("/")} end>
          <GameController size={20} aria-hidden="true" />
          <span>Games</span>
        </NavLink>
        <NavLink className="play-dock-item" to={playPath("/rooms")}>
          <UsersThree size={20} aria-hidden="true" />
          <span>Rooms</span>
        </NavLink>
        <NavLink className="play-dock-item" to={playPath("/library")}>
          <Books size={20} aria-hidden="true" />
          <span>Library</span>
        </NavLink>
        <div className="play-dock-account">
          {profile ? (
            <button
              type="button"
              className="play-dock-item"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label={`Account, ${profile.name}`}
              onClick={() => setMenuOpen(open => !open)}
            >
              <FamilyAccountPortrait
                name={profile.name}
                avatarMediaId={profile.avatarMediaId}
              />
              <span>Account</span>
            </button>
          ) : (
            <button type="button" className="play-dock-item" onClick={signIn}>
              <FamilyAccountPortrait name="?" />
              <span>Account</span>
            </button>
          )}
        </div>
      </nav>
      {profile && menuOpen && <ArcadeAccountMenu profile={profile} unread={unread} onClose={closeMenu} />}
    </div>
  );
}

/**
 * Glint Studio's frame: the family bar (the way back to the arcade, the bell and the account), then
 * the console rail (whose studio, its four destinations, the theme and the Game Manuals) beside the
 * register column.
 */
function StudioShell({ children }: { children: ReactNode }) {
  const { me, reload } = usePlayMe(),
    { account, toast } = useApp();
  const theme = useTheme();
  const navigate = useNavigate(),
    location = useLocation(),
    signIn = useSignIn();
  const [menu, setMenu] = useState(false);
  const studioMenuRef = useRef<HTMLDivElement>(null);
  const closeMenu = useCallback(() => setMenu(false), []);

  useEffect(() => {
    setMenu(false);
  }, [location.pathname]);
  useMenuDismiss(menu, closeMenu, studioMenuRef);

  const profile = me?.signedIn ? me.profile : null;
  const unread = me?.signedIn ? me.unread : 0;
  const publisherName = profile?.foundryName || profile?.name || account?.email || null;
  const studioPref = theme.preference;
  const resolvedTheme = theme.value === 1 ? "dark" : "light";
  const updateStudioPref = (next: ThemePreference) => {
    setThemePreference(next);
  };
  const studioPath = location.pathname.replace(/^\/play(?=\/)/, "");
  const current =
    STUDIO_DESTINATIONS.find(item => item.to !== "/studio" && studioPath.startsWith(item.to))?.to || "/studio";

  const signOut = async () => {
    try {
      await authClient.logout();
      setMenu(false);
      reload();
      navigate(playPath("/"));
    } catch {
      toast("You couldn't be signed out. Try again.");
    }
  };

  return (
    <div
      className="play-site play-studio-site"
      data-surface="play-studio"
      data-theme={resolvedTheme}
      data-density="comfortable"
    >
      <FamilyBar
        app="studio"
        home={playPath("/studio")}
        actions={
          <>
            <Link className="studio-live-link" to={playPath("/")}>
              Glint <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
            <AmityHeaderButton surface="play-studio" />
            {profile ? (
              <>
                <NotificationsLink unread={unread} />
                <div className="play-account" ref={studioMenuRef}>
                  <button
                    type="button"
                    className="family-bar-account"
                    aria-expanded={menu}
                    aria-haspopup="menu"
                    aria-label={`Account, ${profile.name}`}
                    onClick={() => setMenu(open => !open)}
                  >
                    <FamilyAccountPortrait name={profile.name} avatarMediaId={profile.avatarMediaId} />
                    <CaretDown size={14} aria-hidden="true" />
                  </button>
                  {menu && (
                    <div className="play-menu studio-account-menu" role="menu" aria-label="Account menu">
                      <div className="play-menu-identity">
                        <FamilyAccountPortrait name={profile.name} avatarMediaId={profile.avatarMediaId} />
                        <div>
                          <strong>{publisherName}</strong>
                          {profile.handle && <small>@{profile.handle}</small>}
                        </div>
                      </div>
                      <FamilySwitchProduct current="play-studio" onSelect={closeMenu} />
                      <div className="play-menu-links">
                        <Link role="menuitem" to={playPath("/account")}>
                          Account
                        </Link>
                        <Link role="menuitem" to={playPath("/help#make-games")}>
                          Publisher Docs
                        </Link>
                        <button role="menuitem" type="button" onClick={signOut}>
                          Sign Out
                        </button>
                      </div>
                      <FamilyOwnershipLine onNavigate={closeMenu} />
                    </div>
                  )}
                </div>
              </>
            ) : (
              !account && (
                <button type="button" className="family-bar-signin" onClick={signIn}>
                  Sign In
                </button>
              )
            )}
          </>
        }
      />

      <div className="studio-body">
        <aside className="studio-rail">
          <div className="studio-rail-inner">
            <div className="studio-rail-head">
              <p className="studio-rail-label">Studio</p>
              {publisherName && (
                <span className="studio-publisher-name" aria-label="Publisher">
                  {publisherName}
                </span>
              )}
            </div>
            <nav className="studio-rail-nav" aria-label="Glint Studio">
              {STUDIO_DESTINATIONS.map(({ to, label, Icon }) => (
                <Link
                  key={to}
                  to={playPath(to)}
                  className="studio-rail-link"
                  aria-current={current === to ? "page" : undefined}
                >
                  <Icon size={16} aria-hidden="true" />
                  {label}
                </Link>
              ))}
            </nav>
            <div className="studio-rail-foot">
              <div className="studio-theme-switch" role="group" aria-label="Glint Studio theme">
                {(["light", "dark", "system"] as const).map((pref: ThemePreference) => (
                  <button
                    key={pref}
                    type="button"
                    aria-pressed={studioPref === pref}
                    className={studioPref === pref ? "is-active" : undefined}
                    onClick={() => updateStudioPref(pref)}
                  >
                    {pref[0].toUpperCase() + pref.slice(1)}
                  </button>
                ))}
              </div>
              <Link className="studio-rail-manuals" to={playPath("/studio/docs")}>
                <BookOpen size={16} aria-hidden="true" />
                Game Manuals
              </Link>
            </div>
          </div>
        </aside>

        <main className="studio-register-main" id="main">
          {children}
        </main>
      </div>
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

  if (isKidsRoute) {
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
        <div className="play-site play-arcade-site" data-surface="play" data-theme="dark" data-density="comfortable">
          <FamilyBar app="glint" home={playPath("/")} search={<ArcadeSearch />} actions={<ArcadeBarActions />} />
          <div className="play-arcade-body">
            <ArcadeRail />
            <div className="play-arcade-column">
              <main className="play-main" id="main">
                {routes}
              </main>
              <Footer />
            </div>
          </div>
          <ArcadeBottomDock />
        </div>
      </MeContext.Provider>
    </PlaySurface.Provider>
  );
}
