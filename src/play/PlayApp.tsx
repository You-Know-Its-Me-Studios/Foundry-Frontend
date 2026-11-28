import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useState, type FormEvent } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Bell, Books, GameController, House, List, MagnifyingGlass, Star, X } from "@/components/icons";
import { useApp } from "../app/state";
import { Avatar } from "../components/ui/cards";
import { authClient } from "../services/api";
import { FOUNDRY_ORIGIN, playPath } from "../domain/origins";
import { authenticationPath } from "../domain/application";
import { durationLabel, playApi, type PlayMe } from "./api";
import { PlayEmpty, PlayLoader, PlayWordmark } from "./brand";
import { PlaySurface } from "./surface";
import "./play.css";

const Authentication = lazy(() => import("../pages/Authentication").then(module => ({ default: module.Authentication })));
const EmailVerification = lazy(() => import("../pages/Authentication").then(module => ({ default: module.EmailVerification })));
const PasswordRecovery = lazy(() => import("../pages/Authentication").then(module => ({ default: module.PasswordRecovery })));
const MfaChallenge = lazy(() => import("../pages/Security").then(module => ({ default: module.MfaChallenge })));
const PlayHome = lazy(() => import("./PlayPages").then(module => ({ default: module.PlayHome })));
const PlayBrowse = lazy(() => import("./PlayPages").then(module => ({ default: module.PlayBrowse })));
const PlayCreator = lazy(() => import("./PlayPages").then(module => ({ default: module.PlayCreator })));
const PlayLibrary = lazy(() => import("./PlayPages").then(module => ({ default: module.PlayLibrary })));
const PlayNotifications = lazy(() => import("./PlayPages").then(module => ({ default: module.PlayNotifications })));
const PlayHelp = lazy(() => import("./PlayPages").then(module => ({ default: module.PlayHelp })));
const PlayPassPage = lazy(() => import("./PlayPages").then(module => ({ default: module.PlayPassPage })));
const PlayGamePage = lazy(() => import("./PlayGame").then(module => ({ default: module.PlayGamePage })));
const PlayFullScreen = lazy(() => import("./PlayGame").then(module => ({ default: module.PlayFullScreen })));
const StudioHome = lazy(() => import("./PlayStudio").then(module => ({ default: module.StudioHome })));
const StudioGamePage = lazy(() => import("./PlayStudio").then(module => ({ default: module.StudioGamePage })));
const PlayAccount = lazy(() => import("./PlayAccount").then(module => ({ default: module.PlayAccount })));

type MeState = { me: PlayMe | null; reload: () => void };
const MeContext = createContext<MeState>({ me: null, reload: () => {} });
export const usePlayMe = () => useContext(MeContext);

/** Sends a signed-out player to Foundry Play sign-in, returning to their current path. */
export function useSignIn() {
  const navigate = useNavigate(), location = useLocation();
  return useCallback(
    () => navigate(authenticationPath(playPath("/sign-in"), "foundry", location.pathname + location.search)),
    [navigate, location],
  );
}

const CONSUMER_NAV = [
  { to: "/", label: "Home", end: true },
  { to: "/search", label: "Browse" },
  { to: "/library", label: "Library" },
  { to: "/play-pass", label: "Play Pass" },
];

const STUDIO_NAV = [
  { to: "/studio", label: "Games", end: true },
  { to: "/studio#orders", label: "Orders" },
  { to: "/studio#storage", label: "Storage" },
  { to: "/studio#payouts", label: "Payouts" },
];

/** Centered consumer storefront header: no left rail, no Play Studio nav link, no header lime CTA. */
function ConsumerHeader() {
  const { me, reload } = usePlayMe(), { account, toast } = useApp();
  const navigate = useNavigate(), location = useLocation(), signIn = useSignIn();
  const [query, setQuery] = useState(() => new URLSearchParams(location.search).get("q") || "");
  const [menu, setMenu] = useState(false), [searching, setSearching] = useState(false);

  useEffect(() => {
    setMenu(false);
    setSearching(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menu) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu]);

  const search = (event: FormEvent) => {
    event.preventDefault();
    const q = query.trim();
    navigate(q ? `${playPath("/search")}?${new URLSearchParams({ q })}` : playPath("/search"));
  };

  const signOut = async () => {
    try {
      await authClient.logout();
      reload();
      navigate(playPath("/"));
    } catch {
      toast("You couldn't be signed out. Try again.");
    }
  };

  const profile = me?.signedIn ? me.profile : null;
  const unread = me?.signedIn ? me.unread : 0;
  const free = me?.meter && !me.meter.pass ? me.meter.free : null;

  return (
    <header className={`play-top${searching ? " is-searching" : ""}`}>
      <div className="play-top-inner">
        <div className="play-top-left">
          <Link className="play-top-brand" to={playPath("/")} aria-label="Foundry Play home">
            <PlayWordmark decorative />
          </Link>
          <nav className="play-top-nav" aria-label="Foundry Play">
            {CONSUMER_NAV.map(item => (
              <NavLink key={item.to} to={playPath(item.to)} end={item.end}>
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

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
          <button
            type="button"
            className="play-icon-button play-search-toggle"
            aria-expanded={searching}
            aria-label={searching ? "Close search" : "Search games"}
            onClick={() => setSearching(open => !open)}
          >
            {searching ? <X size={20} /> : <MagnifyingGlass size={20} />}
          </button>

          {free && (
            <Link
              className={`play-pill${free.remaining <= (me?.meter?.guest || me?.meter?.needsVerification ? 600 : 1800) ? " is-low" : ""}`}
              to={playPath("/library")}
              aria-label={`${durationLabel(free.remaining)} of free play left this month`}
            >
              <span className="play-num">{durationLabel(free.remaining)}</span> free
            </Link>
          )}

          {profile ? (
            <>
              <Link
                className="play-icon-button play-top-notices"
                to={playPath("/notifications")}
                aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
              >
                <Bell size={20} />
                {unread > 0 && <span className="play-badge play-num">{unread > 9 ? "9+" : unread}</span>}
              </Link>
              <div className="play-account">
                <button
                  type="button"
                  className="play-avatar-button"
                  aria-expanded={menu}
                  aria-haspopup="menu"
                  aria-label="Account menu"
                  onClick={() => setMenu(open => !open)}
                >
                  <Avatar person={profile} size="small" />
                </button>
                {menu && (
                  <div className="play-menu" role="menu">
                    <p className="play-menu-name">{profile.name}</p>
                    <Link role="menuitem" to={playPath("/studio")}>Open Play Studio</Link>
                    <Link role="menuitem" to={playPath("/account")}>Account</Link>
                    <Link role="menuitem" className="play-menu-mobile" to={playPath("/notifications")}>
                      Notifications{unread ? ` (${unread})` : ""}
                    </Link>
                    <button role="menuitem" type="button" onClick={signOut}>Sign Out</button>
                  </div>
                )}
              </div>
            </>
          ) : (
            !account && (
              <button type="button" className="play-button" onClick={signIn}>
                Sign In
              </button>
            )
          )}
        </div>
      </div>
    </header>
  );
}

/** Dedicated Play Studio shell header and 224px creator rail (collapses under 900px). */
function StudioShell({ children }: { children: React.ReactNode }) {
  const { me, reload } = usePlayMe(), { account, toast } = useApp();
  const navigate = useNavigate(), location = useLocation(), signIn = useSignIn();
  const [navOpen, setNavOpen] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    setNavOpen(false);
    setMenu(false);
  }, [location.pathname, location.hash]);

  const profile = me?.signedIn ? me.profile : null;
  const publisherName = profile?.foundryName || profile?.name || account?.email || null;

  const signOut = async () => {
    try {
      await authClient.logout();
      reload();
      navigate(playPath("/"));
    } catch {
      toast("You couldn't be signed out. Try again.");
    }
  };

  return (
    <div className="play-site play-studio-site" data-surface="play" data-theme="dark" data-density="comfortable">
      <header className="play-studio-top">
        <div className="play-studio-top-left">
          <button
            type="button"
            className="play-icon-button play-studio-rail-toggle"
            aria-expanded={navOpen}
            aria-label={navOpen ? "Close Studio menu" : "Open Studio menu"}
            onClick={() => setNavOpen(open => !open)}
          >
            {navOpen ? <X size={20} /> : <List size={20} />}
          </button>
          <Link className="play-studio-brand" to={playPath("/studio")} aria-label="Play Studio home">
            <PlayWordmark decorative className="play-wordmark-compact" />
            <span className="play-studio-badge">Play Studio</span>
          </Link>
          {publisherName && (
            <span className="play-studio-publisher" aria-label="Active publisher account">
              {publisherName}
            </span>
          )}
        </div>
        <div className="play-studio-top-actions">
          <Link className="play-button play-button-small" to={playPath("/")}>
            Back to Foundry Play
          </Link>
          {profile ? (
            <div className="play-account">
              <button
                type="button"
                className="play-avatar-button"
                aria-expanded={menu}
                aria-haspopup="menu"
                aria-label="Account menu"
                onClick={() => setMenu(open => !open)}
              >
                <Avatar person={profile} size="small" />
              </button>
              {menu && (
                <div className="play-menu" role="menu">
                  <p className="play-menu-name">{publisherName}</p>
                  <Link role="menuitem" to={playPath("/account")}>Account</Link>
                  <Link role="menuitem" to={playPath("/")}>Foundry Play</Link>
                  <button role="menuitem" type="button" onClick={signOut}>Sign Out</button>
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
      </header>

      <div className="play-studio-body">
        <aside className={`play-studio-rail${navOpen ? " is-open" : ""}`} aria-label="Play Studio navigation">
          <nav className="play-studio-nav" aria-label="Play Studio">
            {STUDIO_NAV.map(item => {
              const target = playPath(item.to);
              const isHash = item.to.includes("#");
              const active = isHash
                ? location.pathname === playPath("/studio") && location.hash === `#${item.to.split("#")[1]}`
                : location.pathname.startsWith(playPath("/studio")) && !location.hash;
              return (
                <Link
                  key={item.to}
                  to={target}
                  className={`play-studio-nav-link${active ? " is-active" : ""}`}
                  aria-current={active ? "page" : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="play-studio-rail-foot">
            <Link className="play-studio-nav-link" to={playPath("/help#make-games")}>
              Creator docs
            </Link>
            <Link className="play-studio-nav-link" to={playPath("/")}>
              Back to Foundry Play
            </Link>
          </div>
        </aside>
        <main className="play-studio-main" id="main">
          {children}
        </main>
      </div>
    </div>
  );
}

/** Consumer mobile bottom tab bar (<768px only, never shown in Play Studio). */
function TabBar() {
  return (
    <nav className="play-tabbar" aria-label="Foundry Play">
      <NavLink to={playPath("/")} end>
        <House size={22} aria-hidden="true" />
        Home
      </NavLink>
      <NavLink to={playPath("/search")}>
        <GameController size={22} aria-hidden="true" />
        Browse
      </NavLink>
      <NavLink to={playPath("/library")}>
        <Books size={22} aria-hidden="true" />
        Library
      </NavLink>
      <NavLink to={playPath("/play-pass")}>
        <Star size={22} aria-hidden="true" />
        Play Pass
      </NavLink>
    </nav>
  );
}

function Footer() {
  return (
    <footer className="play-footer">
      <div className="play-footer-inner">
        <div className="play-footer-brand">
          <span className="play-footer-name">Foundry Play</span>
          <span className="play-footer-parent">A product of You Know Its Me Studios</span>
        </div>
        <nav aria-label="About Foundry Play">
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
        action={<Link className="play-button play-button-accent" to={playPath("/")}>Back to Foundry Play</Link>}
      >
        <p>This page is not on Foundry Play. It may have moved, or the game may no longer be available.</p>
      </PlayEmpty>
    </div>
  );
}

/** Foundry Play consumer storefront and dedicated Play Studio workspace, sharing the Foundry session. */
export function PlayApp() {
  const { account } = useApp();
  const [me, setMe] = useState<PlayMe | null>(null);
  const [version, setVersion] = useState(0);
  const location = useLocation();
  const reload = useCallback(() => setVersion(value => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    playApi
      .me(controller.signal)
      .then(
        value => !controller.signal.aborted && setMe(value),
        () => !controller.signal.aborted && setMe({ signedIn: false }),
      );
    return () => controller.abort();
  }, [account?.email, version]);

  const isFullscreenPlayer = /\/games\/[^/]+\/play$/.test(location.pathname);
  const isStudioRoute = /^\/(?:play\/)?studio(?:\/|$)/i.test(location.pathname);

  useEffect(() => {
    if (isFullscreenPlayer) return;
    if (isStudioRoute) {
      document.title = "Play Studio · Foundry Play";
    } else if (!/^\/(?:play\/)?games\/[^/]+/i.test(location.pathname)) {
      document.title = "Foundry Play";
    }
  }, [isFullscreenPlayer, isStudioRoute, location.pathname]);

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
        <Route path="games/:slug" element={<PlayGamePage />} />
        <Route path="creators/:handle" element={<PlayCreator />} />
        <Route path="library" element={<PlayLibrary />} />
        <Route path="play-pass" element={<PlayPassPage />} />
        <Route path="notifications" element={<PlayNotifications />} />
        <Route path="account" element={<PlayAccount />} />
        <Route path="help/*" element={<PlayHelp />} />
        <Route path="studio" element={<StudioHome />} />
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
        <div className="play-site" data-surface="play" data-theme="dark" data-density="comfortable">
          <ConsumerHeader />
          <main className="play-main" id="main">
            {routes}
          </main>
          <Footer />
          <TabBar />
        </div>
      </MeContext.Provider>
    </PlaySurface.Provider>
  );
}
