import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useState, type FormEvent } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Bell, MagnifyingGlass } from "@/components/icons";
import { useApp } from "../app/state";
import { Avatar } from "../components/ui/cards";
import { PageLoader } from "../components/loading/Loaders";
import { authClient } from "../services/api";
import { playPath } from "../domain/origins";
import { authenticationPath } from "../domain/application";
import { durationLabel, playApi, type PlayMe } from "./api";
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

function PlayHeader() {
  const { me, reload } = usePlayMe(), { account, toast } = useApp();
  const navigate = useNavigate(), location = useLocation(), signIn = useSignIn();
  const [query, setQuery] = useState(() => new URLSearchParams(location.search).get("q") || "");
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [location.pathname]);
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
  const free = me?.meter && !me.meter.pass ? me.meter.free : null;
  return (
    <header className="play-header">
      <Link className="play-brand" to={playPath("/")} aria-label="Foundry Play home">
        <img src="/media/foundry-f.png" alt="" width={28} height={28} />
        <span>Play</span>
      </Link>
      <nav className="play-nav" aria-label="Foundry Play">
        <NavLink to={playPath("/")} end>Store</NavLink>
        <NavLink to={playPath("/library")}>Library</NavLink>
        <NavLink to={playPath("/play-pass")}>Play Pass</NavLink>
      </nav>
      <form className="play-search" role="search" onSubmit={search}>
        <MagnifyingGlass size={18} aria-hidden="true" />
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search games" aria-label="Search games" />
      </form>
      <div className="play-header-actions">
        {free && (
          <Link className={`play-pill play-mono${free.remaining <= 1800 ? " is-low" : ""}`} to={playPath("/library")} aria-label={`${durationLabel(free.remaining)} of free play left this month`}>
            {durationLabel(free.remaining)} free
          </Link>
        )}
        {!me?.meter?.pass && <Link className="play-button play-button-accent play-header-pass" to={playPath("/play-pass")}>Get Play Pass</Link>}
        {profile ? (
          <>
            <Link className="play-icon-button" to={playPath("/notifications")} aria-label={me?.signedIn && me.unread ? `Notifications, ${me.unread} unread` : "Notifications"}>
              <Bell size={20} />
              {me?.signedIn && me.unread > 0 && <span className="play-badge">{me.unread > 9 ? "9+" : me.unread}</span>}
            </Link>
            <div className="play-account">
              <button type="button" className="play-avatar-button" aria-expanded={menu} aria-haspopup="menu" onClick={() => setMenu(open => !open)}>
                <Avatar person={profile} size="small" />
                <span className="sr-only">Account menu</span>
              </button>
              {menu && (
                <div className="play-menu" role="menu">
                  <p className="play-menu-name">{profile.name}</p>
                  <Link role="menuitem" to={playPath("/account")}>Account</Link>
                  <Link role="menuitem" to={playPath("/library")}>Library</Link>
                  <Link role="menuitem" to={playPath("/studio")}>Play Studio</Link>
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
    </header>
  );
}

function PlayFooter() {
  return (
    <footer className="play-footer">
      <span>Foundry Play</span>
      <nav aria-label="Foundry Play information">
        <Link to={playPath("/help")}>Help</Link>
        <a href="https://joinfoundry.xyz/terms">Terms</a>
        <a href="https://joinfoundry.xyz/privacy">Privacy</a>
      </nav>
    </footer>
  );
}

function NotFound() {
  return (
    <section className="play-page play-empty">
      <h1>This page isn't on Play</h1>
      <p>It may have moved, or the game may no longer be available.</p>
      <Link className="play-button play-button-accent" to={playPath("/")}>Browse games</Link>
    </section>
  );
}

/** Foundry Play's own site: its header, pages and account screens, with none of Foundry's
 * navigation. It shares Foundry's account and session. */
export function PlayApp() {
  const { account } = useApp();
  const [me, setMe] = useState<PlayMe | null>(null);
  const [version, setVersion] = useState(0);
  const location = useLocation();
  const reload = useCallback(() => setVersion(value => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    playApi.me().then(value => !controller.signal.aborted && setMe(value), () => !controller.signal.aborted && setMe({ signedIn: false }));
    return () => controller.abort();
  }, [account?.email, version, location.pathname]);
  // The full-screen player is a page of its own, loaded with cross-origin isolation.
  if (/\/games\/[^/]+\/play$/.test(location.pathname))
    return (
      <PlaySurface.Provider value>
        <MeContext.Provider value={{ me, reload }}>
          <Suspense fallback={<PageLoader label="Opening the game…" />}>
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
        <div className="play-site">
          <PlayHeader />
          <main className="play-main" id="main">
            <Suspense fallback={<PageLoader label="Loading…" />}>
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
          <PlayFooter />
        </div>
      </MeContext.Provider>
    </PlaySurface.Provider>
  );
}
