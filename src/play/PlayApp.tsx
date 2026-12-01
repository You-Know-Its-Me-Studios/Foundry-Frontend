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
  type FormEvent
} from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  Bell,
  Books,
  GameController,
  MagnifyingGlass,
  UsersThree
} from "@/components/icons";
import { useApp } from "../app/state";
import { useTheme, type ThemePreference } from "../app/theme";
import {
  FamilyAccountPortrait,
  FamilyOwnershipLine,
  FamilySwitchProduct
} from "../components/FamilyAccountCues";
import { authClient } from "../services/api";
import { FOUNDRY_ORIGIN, playPath } from "../domain/origins";
import { authenticationPath } from "../domain/application";
import { durationLabel, playApi, type PlayMe } from "./api";
import { kidsApi } from "./kids/api";
import { PlayEmpty, PlayLoader, PlayWordmark } from "./brand";
import { AmityHeaderButton, AmityWidgetHost } from "../amity/AmityWidget";
import { PlaySurface } from "./surface";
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

/** Sends a signed-out player to Foundry Play sign-in, returning to their current path. */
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

/** Play Studio's destinations. Releases also covers every game sheet under it. */
const STUDIO_DESTINATIONS = [
  { to: "/studio", label: "Releases" },
  { to: "/studio/orders", label: "Orders" },
  { to: "/studio/payouts", label: "Payouts" },
  { to: "/studio/storage", label: "Storage" },
  { to: "/studio/docs", label: "Docs" }
] as const;

/** The arcade's top edge: the mark, search, free time left and notices. Destinations live in the dock. */
function ArcadeSearchStrip() {
  const { me } = usePlayMe(),
    { account } = useApp();
  const navigate = useNavigate(),
    location = useLocation(),
    signIn = useSignIn();
  const [query, setQuery] = useState(() => new URLSearchParams(location.search).get("q") || "");

  const search = (event: FormEvent) => {
    event.preventDefault();
    const q = query.trim();
    navigate(q ? `${playPath("/search")}?${new URLSearchParams({ q })}` : playPath("/search"));
  };

  const profile = me?.signedIn ? me.profile : null;
  const unread = me?.signedIn ? me.unread : 0;
  const free = me?.meter && !me.meter.pass ? me.meter.free : null;

  return (
    <header className="play-arcade-strip">
      <div className="play-arcade-strip-inner">
        <Link className="play-top-brand" to={playPath("/")} aria-label="Foundry Play">
          <PlayWordmark decorative />
          <span className="play-brand-powered">Powered by Foundry</span>
        </Link>

        <form className="play-search" role="search" onSubmit={search}>
          <MagnifyingGlass size={18} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search games"
            aria-label="Search games"
          />
        </form>

        <div className="play-top-actions">
          {free && (
            <Link
              className={`play-ticket-stub${free.remaining <= (me?.meter?.guest || me?.meter?.needsVerification ? 600 : 1800) ? " is-low" : ""}`}
              to={playPath("/library")}
              aria-label={`${durationLabel(free.remaining)} of free play left this month`}
            >
              <span className="play-num">{durationLabel(free.remaining)}</span> free
            </Link>
          )}
          {profile ? (
            <Link
              className="play-icon-button play-top-notices"
              to={playPath("/notifications")}
              aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
            >
              <Bell size={18} />
              {unread > 0 && <span className="play-badge play-num">{unread > 9 ? "9+" : unread}</span>}
            </Link>
          ) : (
            !account && (
              <button type="button" className="play-button play-button-small" onClick={signIn}>
                Sign In
              </button>
            )
          )}
        </div>
      </div>
    </header>
  );
}

/**
 * The dock: Arcade, Rooms, Library and Account. It floats centered from 640px and spans the bottom
 * edge below that. Account opens the product switcher and the account links.
 */
function ArcadeBottomDock() {
  const { me, reload } = usePlayMe(),
    { toast } = useApp();
  const navigate = useNavigate(),
    location = useLocation(),
    signIn = useSignIn();
  const [menuOpen, setMenuOpen] = useState(false);
  const dockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [menuOpen]);

  const signOut = async () => {
    try {
      await authClient.logout();
      setMenuOpen(false);
      reload();
      navigate(playPath("/"));
    } catch {
      toast("You couldn't be signed out. Try again.");
    }
  };

  const profile = me?.signedIn ? me.profile : null;
  const unread = me?.signedIn ? me.unread : 0;

  return (
    <div className="play-dock-wrap" ref={dockRef}>
      <nav className="play-dock" aria-label="Foundry Play navigation">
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
      {profile && menuOpen && (
        <div className="play-menu" role="menu" aria-label="Account menu">
          <div className="play-menu-identity">
            <FamilyAccountPortrait
              name={profile.name}
              avatarMediaId={profile.avatarMediaId}
            />
            <div>
              <strong>{profile.name}</strong>
              {profile.handle && <small>@{profile.handle}</small>}
            </div>
          </div>
          <FamilySwitchProduct current="play" onSelect={() => setMenuOpen(false)} />
          <div className="play-menu-links">
            <Link role="menuitem" to={playPath("/kids/parent")}>
              Foundry Play Kids (Parents)
            </Link>
            <Link role="menuitem" to={playPath("/account")}>
              Play Account &amp; Pass
            </Link>
            <Link role="menuitem" to={playPath("/notifications")}>
              Notifications{unread ? ` (${unread})` : ""}
            </Link>
            <button role="menuitem" type="button" onClick={signOut}>
              Sign Out
            </button>
          </div>
          <FamilyOwnershipLine onNavigate={() => setMenuOpen(false)} />
        </div>
      )}
    </div>
  );
}

/**
 * Play Studio's frame: a dark context strip (which studio, whose, the theme, the way back to the
 * arcade), a utility line of its four destinations, and one register column underneath.
 */
function StudioShell({ children }: { children: React.ReactNode }) {
  const { me, reload } = usePlayMe(),
    { account, toast } = useApp();
  const theme = useTheme();
  const navigate = useNavigate(),
    location = useLocation(),
    signIn = useSignIn();
  const [menu, setMenu] = useState(false);
  const studioMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMenu(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menu) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (studioMenuRef.current && !studioMenuRef.current.contains(event.target as Node)) {
        setMenu(false);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [menu]);

  const profile = me?.signedIn ? me.profile : null;
  const publisherName = profile?.foundryName || profile?.name || account?.email || null;
  // Isolate Play Studio's theme switch from Foundry/Alloy's account theme preference.
  const [studioPref, setStudioPref] = useState<ThemePreference>(() => {
    try {
      const saved = window.localStorage.getItem("foundry.play-studio-theme");
      return saved === "light" || saved === "dark" || saved === "system" ? saved : "system";
    } catch {
      return "system";
    }
  });
  const updateStudioPref = (next: ThemePreference) => {
    setStudioPref(next);
    try {
      window.localStorage.setItem("foundry.play-studio-theme", next);
    } catch {
      // Ignore storage errors in private browsing.
    }
  };
  const systemDark = typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  const resolvedTheme =
    studioPref === "dark" ? "dark" : studioPref === "light" ? "light" : systemDark || theme.value === 1 ? "dark" : "light";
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
      <header className="studio-context-strip">
        <div className="studio-context-inner">
          <Link className="studio-brand" to={playPath("/studio")} aria-label="Foundry Play Studio">
            <PlayWordmark decorative />
            <span className="studio-brand-title">Studio</span>
            <span className="play-brand-powered">Powered by Foundry</span>
          </Link>
          {publisherName && (
            <span className="studio-publisher-name" aria-label="Publisher">
              {publisherName}
            </span>
          )}

          <div className="studio-context-right">
            <div className="studio-theme-switch" role="group" aria-label="Play Studio theme">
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

            <Link className="studio-live-link" to={playPath("/")}>
              Foundry Play <ArrowUpRight size={15} aria-hidden="true" />
            </Link>

            <AmityHeaderButton surface="play-studio" />

            {profile ? (
              <div className="play-account" ref={studioMenuRef}>
                <button
                  type="button"
                  className="studio-account-trigger"
                  aria-expanded={menu}
                  aria-haspopup="menu"
                  aria-label={`Account, ${profile.name}`}
                  onClick={() => setMenu(open => !open)}
                >
                  <FamilyAccountPortrait name={profile.name} avatarMediaId={profile.avatarMediaId} />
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
                    <FamilySwitchProduct current="play-studio" onSelect={() => setMenu(false)} />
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
                    <FamilyOwnershipLine onNavigate={() => setMenu(false)} />
                  </div>
                )}
              </div>
            ) : (
              !account && (
                <button type="button" className="play-button play-button-small" onClick={signIn}>
                  Sign In
                </button>
              )
            )}
          </div>
        </div>
      </header>

      <nav className="studio-utility-line" aria-label="Play Studio">
        <div className="studio-utility-inner">
          {STUDIO_DESTINATIONS.map(item => (
            <Link
              key={item.to}
              to={playPath(item.to)}
              className={`studio-utility-tab${current === item.to ? " is-active" : ""}`}
              aria-current={current === item.to ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </div>
      </nav>

      <main className="studio-register-main" id="main">
        {children}
      </main>
      <AmityWidgetHost surface="play-studio" />
    </div>
  );
}

function Footer() {
  return (
    <footer className="play-footer">
      <div className="play-footer-inner">
        <div className="play-footer-brand">
          <PlayWordmark decorative />
          <span className="play-footer-parent">
            Browser games that start in seconds. Nothing to install. · A product of You Know Its Me Studios.
          </span>
        </div>
        <nav aria-label="About Foundry Play">
          <Link to={playPath("/search")}>All Games</Link>
          <Link to={playPath("/rooms")}>Rooms</Link>
          <Link to={playPath("/play-pass")}>Play Pass</Link>
          <Link to={playPath("/studio")}>Publish a game</Link>
          <Link to={playPath("/help")}>Help</Link>
          <a href={`${FOUNDRY_ORIGIN}/terms`}>Terms</a>
          <a href={`${FOUNDRY_ORIGIN}/privacy`}>Privacy</a>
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
            Back to Foundry Play
          </Link>
        }
      >
        <p>This page is not on Foundry Play. It may have moved, or the game may no longer be available.</p>
      </PlayEmpty>
    </div>
  );
}

/** Foundry Play: the arcade for players and Play Studio for the people who publish, on one Foundry session. */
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

  // Enforce Kids Mode boundary in the browser: if an active or paused Kid Session is present,
  // redirect out of adult Play back into /kids so children cannot browse adult storefronts (H1).
  useEffect(() => {
    if (isKidsRoute) return;
    let cancelled = false;
    void kidsApi
      .session()
      .then(s => {
        if (!cancelled && (s.state === "active" || s.state === "paused")) {
          navigate(playPath("/kids"), { replace: true });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isKidsRoute, location.pathname, navigate]);

  useEffect(() => {
    const controller = new AbortController();
    playApi
      .me(controller.signal)
      .then(
        value => !controller.signal.aborted && setMe(value),
        () => !controller.signal.aborted && setMe({ signedIn: false })
      );
    return () => controller.abort();
  }, [account?.email, version]);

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
      document.title = "Foundry Play Kids";
    } else if (isStudioRoute) {
      document.title = "Foundry Play Studio";
    } else if (!/^\/(?:play\/)?games\/[^/]+/i.test(location.pathname)) {
      document.title = "Foundry Play";
    }
  }, [isFullscreenPlayer, isKidsRoute, isStudioRoute, location.pathname]);

  if (isKidsRoute) {
    return (
      <PlaySurface.Provider value>
        <MeContext.Provider value={{ me, reload }}>
          <Suspense fallback={<PlayLoader page label="Loading Foundry Play Kids…" />}>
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
          <ArcadeSearchStrip />
          <main className="play-main" id="main">
            {routes}
          </main>
          <Footer />
          <ArcadeBottomDock />
        </div>
      </MeContext.Provider>
    </PlaySurface.Provider>
  );
}
