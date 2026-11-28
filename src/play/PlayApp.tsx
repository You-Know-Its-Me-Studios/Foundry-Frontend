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
import { setThemePreference, useTheme, type ThemePreference } from "../app/theme";
import {
  FamilyAccountPortrait,
  FamilyOwnershipLine,
  FamilySwitchProduct
} from "../components/FamilyAccountCues";
import { authClient } from "../services/api";
import { FOUNDRY_ORIGIN, playPath } from "../domain/origins";
import { authenticationPath } from "../domain/application";
import { durationLabel, playApi, type PlayMe } from "./api";
import { PlayEmpty, PlayLoader, PlayWordmark } from "./brand";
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
const PlayBrowse = lazy(() =>
  import("./PlayPages").then(module => ({ default: module.PlayBrowse }))
);
const PlayCreator = lazy(() =>
  import("./PlayPages").then(module => ({ default: module.PlayCreator }))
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

const STUDIO_UTILITY_TABS = [
  { to: "/studio", label: "Releases", hash: "" },
  { to: "/studio#payouts", label: "Pricing", hash: "#payouts" },
  { to: "/studio#orders", label: "Sales", hash: "#orders" },
  { to: "/studio#storage", label: "Access", hash: "#storage" }
] as const;

/**
 * Product C · Consumer Arcade top-edge Search Strip (Page 10):
 * ZERO top navigation bar! Search lives at the top edge (48px tall, 6px lower-right cut, 2px border);
 * primary navigation lives in the floating centered 64px bottom dock.
 */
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
        <Link className="play-top-brand" to={playPath("/")} aria-label="Foundry Play Arcade">
          <PlayWordmark decorative />
        </Link>

        <form className="play-search play-arcade-search" role="search" onSubmit={search}>
          <MagnifyingGlass size={18} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search arcade games, tags, or rooms…"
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
 * Product C · Consumer Arcade Floating Centered 64px Bottom Dock (Page 10):
 * Arcade, Rooms, Library, and Account (24px circular portrait opening Switch Product + Manage Account).
 * Max 560px centered floating dock on desktop (>=640px); full-width 60px + safe area on narrow (<640px).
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
  const isRooms =
    location.pathname.endsWith("/search") &&
    new URLSearchParams(location.search).get("multiplayer") === "1";

  return (
    <div className="play-dock-wrap" ref={dockRef}>
      <nav className="play-dock" aria-label="Arcade navigation">
        <NavLink className="play-dock-item" to={playPath("/")} end>
          <GameController size={20} aria-hidden="true" />
          <span>Arcade</span>
        </NavLink>
        <Link
          className={`play-dock-item${isRooms ? " active" : ""}`}
          to={`${playPath("/search")}?multiplayer=1`}
          aria-current={isRooms ? "page" : undefined}
        >
          <UsersThree size={20} aria-hidden="true" />
          <span>Rooms</span>
        </Link>
        <NavLink className="play-dock-item" to={playPath("/library")}>
          <Books size={20} aria-hidden="true" />
          <span>Library</span>
        </NavLink>
        <div className="play-dock-account">
          {profile ? (
            <button
              type="button"
              className="play-dock-item play-dock-account-trigger"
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
      {/* Sibling of .play-dock (outside clip-path) so the Account menu opens freely above the dock */}
      {profile && menuOpen && (
        <div className="play-menu play-dock-menu" role="menu" aria-label="Account menu">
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
 * Product C · Publisher Portal (Play Studio) — Broadcast Release Log Shell (Pages 13–15):
 * Separate surface (`data-surface="play-studio"`), celadon light & spruce dark with portal-only theme toggle.
 * ZERO left rail, ZERO bottom dock! 56px top context strip + 44px utility line + centered 1160px register.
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
  }, [location.pathname, location.hash]);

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
  const resolvedTheme = theme.value === 1 ? "dark" : "light";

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

  const cyclePref = (pref: ThemePreference) => {
    setThemePreference(pref);
  };

  return (
    <div
      className="play-site play-studio-site"
      data-surface="play-studio"
      data-theme={resolvedTheme}
      data-density="comfortable"
    >
      {/* 56px Top Context Strip (Page 13) */}
      <header className="studio-context-strip">
        <div className="studio-context-inner">
          <div className="studio-context-left">
            <Link className="studio-brand" to={playPath("/studio")} aria-label="Play Studio Release Log">
              <span className="studio-brand-title">Play Studio</span>
              <span className="studio-env-badge">
                <span className="studio-dot" aria-hidden="true" />
                Release Log
              </span>
            </Link>
            {publisherName && (
              <span className="studio-publisher-name" aria-label="Publisher workspace">
                {publisherName}
              </span>
            )}
          </div>

          <div className="studio-context-right">
            {/* Portal-only Light / Dark / System theme switch (Page 13 & 16) */}
            <div className="studio-theme-switch" role="group" aria-label="Play Studio theme">
              {(["light", "dark", "system"] as const).map(pref => (
                <button
                  key={pref}
                  type="button"
                  aria-pressed={theme.preference === pref}
                  className={theme.preference === pref ? "is-active" : undefined}
                  onClick={() => cyclePref(pref)}
                >
                  {pref[0].toUpperCase() + pref.slice(1)}
                </button>
              ))}
            </div>

            <Link className="studio-live-link" to={playPath("/")}>
              View live arcade <ArrowUpRight size={15} aria-hidden="true" />
            </Link>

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
                  <FamilyAccountPortrait
                    name={profile.name}
                    avatarMediaId={profile.avatarMediaId}
                  />
                </button>
                {menu && (
                  <div className="play-menu studio-account-menu" role="menu" aria-label="Account menu">
                    <div className="play-menu-identity">
                      <FamilyAccountPortrait
                        name={profile.name}
                        avatarMediaId={profile.avatarMediaId}
                      />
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

      {/* 44px Utility Line: Releases, Pricing, Sales, Access with 3px underline (Page 13) */}
      <nav className="studio-utility-line" aria-label="Release register sections">
        <div className="studio-utility-inner">
          {STUDIO_UTILITY_TABS.map(item => {
            const active =
              item.hash === ""
                ? location.pathname.startsWith(playPath("/studio")) && !location.hash
                : location.pathname === playPath("/studio") && location.hash === item.hash;
            return (
              <Link
                key={item.label}
                to={playPath(item.to)}
                className={`studio-utility-tab${active ? " is-active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
          <Link className="studio-utility-docs" to={playPath("/help#make-games")}>
            Docs
          </Link>
        </div>
      </nav>

      {/* Single-column centered 1160px Broadcast Release Log */}
      <main className="studio-register-main" id="main">
        {children}
      </main>
    </div>
  );
}

function Footer() {
  return (
    <footer className="play-footer">
      <div className="play-footer-inner">
        <div className="play-footer-brand">
          <span className="play-footer-name">Foundry Play</span>
          <span className="play-footer-parent">Instant browser arcade</span>
        </div>
        <nav aria-label="About Foundry Play">
          <Link to={playPath("/play-pass")}>Play Pass</Link>
          <Link to={playPath("/studio")}>Play Studio</Link>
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
            Back to Arcade
          </Link>
        }
      >
        <p>This page is not on Foundry Play. It may have moved, or the game may no longer be available.</p>
      </PlayEmpty>
    </div>
  );
}

/** Foundry Play consumer arcade and dedicated Play Studio release register, sharing the Foundry session. */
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
        () => !controller.signal.aborted && setMe({ signedIn: false })
      );
    return () => controller.abort();
  }, [account?.email, version]);

  const isFullscreenPlayer = /\/games\/[^/]+\/play$/.test(location.pathname);
  const isStudioRoute = /^\/(?:play\/)?studio(?:\/|$)/i.test(location.pathname);

  // Sync document surface ("play" vs "play-studio") and theme preference synchronously on route transitions.
  useLayoutEffect(() => {
    (
      window as Window & {
        applyApplicationBranding?: (path: string, target: Document, title?: string) => void;
      }
    ).applyApplicationBranding?.(location.pathname, document);
  }, [location.pathname, isStudioRoute]);

  useEffect(() => {
    if (isFullscreenPlayer) return;
    if (isStudioRoute) {
      document.title = "Play Studio · Release Log";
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
