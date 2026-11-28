import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useState, type FormEvent } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Bell, Books, GameController, MagnifyingGlass, Star, X } from "@/components/icons";
import { useApp } from "../app/state";
import { Avatar } from "../components/ui/cards";
import { authClient } from "../services/api";
import { FOUNDRY_ORIGIN, playPath } from "../domain/origins";
import { authenticationPath } from "../domain/application";
import { durationLabel, playApi, type PlayMe } from "./api";
import { PlayEmpty, PlayLoader, PlayWordmark, SignalIcon } from "./brand";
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
/** Sends a signed-out player to Play's sign-in, coming back to where they are. */
export function useSignIn() {
  const navigate = useNavigate(), location = useLocation();
  return useCallback(() => navigate(authenticationPath(playPath("/sign-in"), "foundry", location.pathname + location.search)), [navigate, location]);
}

const NAV = [
  { to: "/", label: "On air", end: true },
  { to: "/search", label: "All games" },
  { to: "/library", label: "Library" },
  { to: "/play-pass", label: "Play Pass" },
  { to: "/studio", label: "Play Studio" },
];

function Rail() {
  return (
    <aside className="play-rail">
      <Link to={playPath("/")} aria-label="Play home">
        <PlayWordmark />
      </Link>
      <nav className="play-rail-nav" aria-label="Play">
        {NAV.map(item => (
          <NavLink key={item.to} to={playPath(item.to)} end={item.end}>
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="play-rail-signal" aria-hidden="true">
        <SignalIcon />
      </div>
    </aside>
  );
}

function TopBar() {
  const { me, reload } = usePlayMe(), { account, toast } = useApp();
  const navigate = useNavigate(), location = useLocation(), signIn = useSignIn();
  const [query, setQuery] = useState(() => new URLSearchParams(location.search).get("q") || "");
  const [menu, setMenu] = useState(false), [searching, setSearching] = useState(false);
  useEffect(() => {
    setMenu(false);
    setSearching(false);
  }, [location.pathname]);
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
      <Link className="play-top-brand" to={playPath("/")} aria-label="Play home">
        <PlayWordmark />
      </Link>
      <form className="play-search" role="search" onSubmit={search}>
        <MagnifyingGlass size={18} aria-hidden="true" />
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search games" aria-label="Search games" />
      </form>
      <div className="play-top-actions">
        <button type="button" className="play-icon-button play-search-toggle" aria-expanded={searching} aria-label={searching ? "Close search" : "Search games"} onClick={() => setSearching(open => !open)}>
          {searching ? <X size={20} /> : <MagnifyingGlass size={20} />}
        </button>
        {free && (
          <Link className={`play-pill${free.remaining <= (me?.meter?.guest || me?.meter?.needsVerification ? 600 : 1800) ? " is-low" : ""}`} to={playPath("/library")} aria-label={`${durationLabel(free.remaining)} of free play left this month`}>
            {durationLabel(free.remaining)} free
          </Link>
        )}
        {!me?.meter?.pass && (
          <Link className="play-button play-button-accent play-top-pass" to={playPath("/play-pass")}>
            Get Play Pass
          </Link>
        )}
        {profile ? (
          <>
            <Link className="play-icon-button play-top-notices" to={playPath("/notifications")} aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
              <Bell size={20} />
              {unread > 0 && <span className="play-badge">{unread > 9 ? "9+" : unread}</span>}
            </Link>
            <div className="play-account">
              <button type="button" className="play-avatar-button" aria-expanded={menu} aria-haspopup="menu" onClick={() => setMenu(open => !open)}>
                <Avatar person={profile} size="small" />
                <span className="sr-only">Account menu</span>
              </button>
              {menu && (
                <div className="play-menu" role="menu">
                  <p className="play-menu-name">{profile.name}</p>
                  <Link role="menuitem" to={playPath("/studio")}>Play Studio</Link>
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
            <button type="button" className="play-button play-button-lavender" onClick={signIn}>
              Sign In
            </button>
          )
        )}
      </div>
    </header>
  );
}

/** The phone's bottom tab bar. Share a game lives in the account menu there. */
function TabBar() {
  return (
    <nav className="play-tabbar" aria-label="Play">
      <NavLink to={playPath("/")} end>
        <SignalIcon />
        On air
      </NavLink>
      <NavLink to={playPath("/search")}>
        <GameController size={22} aria-hidden="true" />
        All games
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
      <span className="play-footer-name">Play</span>
      <nav aria-label="About Play">
        <Link to={playPath("/help")}>Help</Link>
        <a href={`${FOUNDRY_ORIGIN}/terms`}>Terms</a>
        <a href={`${FOUNDRY_ORIGIN}/privacy`}>Privacy</a>
      </nav>
    </footer>
  );
}

function NotFound() {
  return (
    <div className="play-page">
      <PlayEmpty heading="h1" title="Nothing on this channel" action={<Link className="play-button play-button-accent" to={playPath("/")}>Back to On air</Link>}>
        <p>This page isn't on Play. It may have moved, or the game may no longer be available.</p>
      </PlayEmpty>
    </div>
  );
}

/** Play's own site: a game channel with its own rail, pages and account screens, sharing the
 * Foundry account and session. */
export function PlayApp() {
  const { account } = useApp();
  const [me, setMe] = useState<PlayMe | null>(null);
  const [version, setVersion] = useState(0);
  const location = useLocation();
  const reload = useCallback(() => setVersion(value => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    playApi.me(controller.signal).then(value => !controller.signal.aborted && setMe(value), () => !controller.signal.aborted && setMe({ signedIn: false }));
    return () => controller.abort();
  }, [account?.email, version]);
  // The full-screen player is a page of its own, loaded with cross-origin isolation.
  if (/\/games\/[^/]+\/play$/.test(location.pathname))
    return (
      <PlaySurface.Provider value>
        <MeContext.Provider value={{ me, reload }}>
          <Suspense fallback={<PlayLoader page label="Tuning in…" />}>
            <Routes>
              <Route path="games/:slug/play" element={<PlayFullScreen />} />
            </Routes>
          </Suspense>
        </MeContext.Provider>
      </PlaySurface.Provider>
    );
  return (
    <PlaySurface.Provider value>
      <MeContext.Provider value={{ me, reload }}>
        <div className="play-site" data-surface="play" data-theme="dark" data-density="comfortable">
          <Rail />
          <TopBar />
          <main className="play-main" id="main">
            <Suspense fallback={<PlayLoader label="Tuning in…" />}>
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
          </main>
          <Footer />
          <TabBar />
        </div>
      </MeContext.Provider>
    </PlaySurface.Provider>
  );
}
