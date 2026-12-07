import { lazy, Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, Route, Routes, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  GameController,
  LockSimple,
  Play,
  ShieldCheck,
  Sparkle,
  Sun,
  X,
} from "@/components/icons";
import { glintPath } from "../../domain/origins";
import { MediaImage } from "../../components/ui/media";
import { SectionLoader } from "../../components/loading/Loaders";
import { useSignIn } from "../sign-in";
import { useGlintMe } from "../GlintApp";
import {
  kidsApi,
  windDownTheme,
  type KidCatalogGame,
  type KidSessionResponse,
} from "./api";
import { KidAvatarBadge, KidSymbolIcon, SYMBOL_META } from "./KidsIcons";
import "./kids.css";

const KidsPlayer = lazy(() => import("./KidsPlayer").then(module => ({ default: module.KidsPlayer })));
const ParentControlCenter = lazy(() =>
  import("./ParentControlCenter").then(module => ({ default: module.ParentControlCenter })),
);

const PASSCODE_ICONS = ["rocket", "frog", "star", "cloud", "acorn", "whale", "kite", "lantern"];
const PAIR_ICONS = ["sun", "boat", "owl", "moon", "drum", "leaf", "star", "kite", "frog", "bell", "shell", "spark"];

function MagicPairScreen() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { reload: reloadGlintMe } = useGlintMe();
  const [sequence, setSequence] = useState<string[]>(() => {
    const hashParams =
      typeof window !== "undefined" && window.location.hash.startsWith("#")
        ? new URLSearchParams(window.location.hash.slice(1))
        : null;
    const raw = hashParams?.get("code") || params.get("code") || "";
    const parts = raw
      .toLowerCase()
      .split("-")
      .filter(p => PAIR_ICONS.includes(p))
      .slice(0, 6);
    return parts;
  });
  const [deviceLabel, setDeviceLabel] = useState("Child Tablet");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pushIcon = (id: string) => {
    setError(null);
    setSequence(prev => (prev.length < 6 ? [...prev, id] : prev));
  };

  const redeem = async (e: FormEvent) => {
    e.preventDefault();
    if (sequence.length !== 6) return;
    setBusy(true);
    setError(null);
    try {
      await kidsApi.redeemPairToken(sequence, deviceLabel.trim() || "Child Tablet");
      reloadGlintMe();
      navigate(glintPath("/kids"), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Those 6 pictures did not match. Try again!");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="kids-shell" data-surface="kids">
      <header className="kids-topbar">
        <Link className="kids-brand" to={glintPath("/kids")}>
          Glint Kids
          <span className="kids-brand-badge">Calm &amp; Safe</span>
        </Link>
        <Link className="kids-btn" to={glintPath("/kids")}>
          <ArrowLeft size={16} /> Back
        </Link>
      </header>

      <div className="kids-container">
        <div className="kids-card kids-pair-card">
          <div className="kids-page-head">
            <p className="kids-eyebrow">Easy Device Setup</p>
            <h1>Tap Your 6 Magic Pair Icons</h1>
            <p className="kids-muted">
              Look at the 6 pictures on your parent&apos;s screen and tap them in the same order to pair this device.
            </p>
          </div>

          {error && <div className="kids-alert">{error}</div>}

          <div className="kids-slot-strip" aria-label="Selected pairing sequence">
            {[0, 1, 2, 3, 4, 5].map(idx => (
              <div className={`kids-slot ${sequence[idx] ? "is-filled" : ""}`} key={idx}>
                {sequence[idx] ? (
                  <>
                    <KidSymbolIcon iconId={sequence[idx]} size={26} />
                    <span>{SYMBOL_META[sequence[idx]]?.label}</span>
                  </>
                ) : (
                  idx + 1
                )}
              </div>
            ))}
          </div>

          <div className="kids-icon-grid kids-icon-grid-6">
            {PAIR_ICONS.map(icon => (
              <button key={icon} type="button" className="kids-icon-tile" onClick={() => pushIcon(icon)}>
                <KidSymbolIcon iconId={icon} size={36} />
                <span>{SYMBOL_META[icon]?.label}</span>
              </button>
            ))}
          </div>

          <form className="kids-pair-form" onSubmit={e => void redeem(e)}>
            <div className="kids-field kids-field-short">
              <label htmlFor="pair-name">Device Name (optional)</label>
              <input
                id="pair-name"
                className="kids-input"
                value={deviceLabel}
                onChange={e => setDeviceLabel(e.target.value)}
                maxLength={60}
              />
            </div>
            <div className="kids-row">
              <button type="submit" className="kids-btn kids-btn-primary kids-btn-lg" disabled={busy || sequence.length !== 6}>
                {busy ? "Pairing..." : "Pair This Device"}
              </button>
              <button type="button" className="kids-btn kids-btn-lg" onClick={() => setSequence(prev => prev.slice(0, -1))} disabled={!sequence.length}>
                Backspace
              </button>
              <button type="button" className="kids-btn kids-btn-lg" onClick={() => setSequence([])} disabled={!sequence.length}>
                Clear
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

function KidsHomeView() {
  const navigate = useNavigate();
  const signIn = useSignIn();
  const { reload: reloadGlintMe, clearKidsSession } = useGlintMe();

  const [session, setSession] = useState<KidSessionResponse | null>(null);
  const [catalog, setCatalog] = useState<KidCatalogGame[]>([]);
  const [kioskKids, setKioskKids] = useState<Array<{ id: string; nickname: string; avatarId: string; ageBand: string; hasPasscode: boolean; paused: boolean }>>([]);
  const [kioskConfigured, setKioskConfigured] = useState(false);
  const [parentSignedIn, setParentSignedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 3-Picture Passcode modal state
  const [passcodeKid, setPasscodeKid] = useState<{ id: string; nickname: string; avatarId: string } | null>(null);
  const [passcodeSeq, setPasscodeSeq] = useState<string[]>([]);
  const [entering, setEntering] = useState(false);

  // Parent Gate Exit modal state
  const [exitOpen, setExitOpen] = useState(false);
  const [exitPin, setExitPin] = useState("");
  const [exitBusy, setExitBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const s = await kidsApi.session();
      setSession(s);
      if (s.state === "active") {
        const games = await kidsApi.catalog();
        setCatalog(games.items);
      } else if (s.state === "none") {
        try {
          const kiosk = await kidsApi.kioskProfiles();
          setParentSignedIn(true);
          setKioskConfigured(kiosk.configured);
          setKioskKids(kiosk.kids);
        } catch {
          setParentSignedIn(false);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load Glint Kids.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const enterKidProfile = async (kidId: string, passcode?: string[]) => {
    setEntering(true);
    setError(null);
    try {
      await kidsApi.enterKiosk(kidId, passcode);
      reloadGlintMe();
      setPasscodeKid(null);
      setPasscodeSeq([]);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Try those 3 pictures again!");
      setPasscodeSeq([]);
    } finally {
      setEntering(false);
    }
  };

  const openParentGateModal = () => {
    setError(null);
    setExitPin("");
    setExitOpen(true);
  };

  const closeParentGateModal = () => {
    setExitOpen(false);
    setExitPin("");
    setError(null);
  };

  const submitParentGate = async (destination: "exit" | "parent") => {
    if (exitPin.length < 4) {
      setError("Enter your 4-8 digit Parent Gate PIN.");
      return;
    }
    setExitBusy(true);
    setError(null);
    try {
      if (destination === "parent") {
        await kidsApi.verifyParentGate(exitPin);
        clearKidsSession();
        reloadGlintMe();
        setExitOpen(false);
        setExitPin("");
        navigate(glintPath("/kids/parent"));
      } else {
        await kidsApi.exitSession(exitPin);
        clearKidsSession();
        reloadGlintMe();
        setExitOpen(false);
        setExitPin("");
        await load();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Incorrect Parent Gate PIN.");
    } finally {
      setExitBusy(false);
    }
  };

  const handleExitKidsMode = async (e: FormEvent) => {
    e.preventDefault();
    await submitParentGate("exit");
  };

  if (loading) {
    return (
      <div className="kids-shell" data-surface="kids">
        <div className="kids-container">
          <div className="kids-card"><SectionLoader label="Opening Glint Kids…" /></div>
        </div>
      </div>
    );
  }

  const isKioskSession = session?.state !== "none" && session?.deviceKind === "kiosk";

  const parentGateModal = exitOpen ? (
    <div className="kids-modal-backdrop" role="dialog" aria-modal="true" aria-label="Parent Gate">
      <div className="kids-modal kids-stack">
        <div className="kids-row-between">
          <h2>Parent Gate</h2>
          <button type="button" className="kids-btn kids-btn-sm" aria-label="Close" onClick={closeParentGateModal}>
            <X size={16} />
          </button>
        </div>
        <p className="kids-muted">
          {isKioskSession
            ? "Enter your Parent Gate PIN to switch profiles, open Parent Controls, or leave Kids Mode."
            : "Enter your Parent Gate PIN to leave Kids Mode on this device."}
        </p>
        {error && <div className="kids-alert">{error}</div>}
        <form className="kids-stack" autoComplete="off" onSubmit={e => void handleExitKidsMode(e)}>
          <div className="kids-field">
            <label htmlFor="exit-pin">Parent Gate PIN</label>
            <input
              id="exit-pin"
              className="kids-input kids-pin-input"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              data-1p-ignore="true"
              data-lpignore="true"
              data-bwignore="true"
              data-form-type="other"
              pattern="[0-9]{4,8}"
              maxLength={8}
              value={exitPin}
              onChange={e => setExitPin(e.target.value.replace(/\D/g, ""))}
              placeholder="4-8 digit PIN"
              autoFocus
              required
            />
          </div>
          <div className="kids-row">
            <button type="submit" className="kids-btn kids-btn-primary" disabled={exitBusy || exitPin.length < 4}>
              {exitBusy ? "Checking..." : "Exit Kids Mode"}
            </button>
            {isKioskSession && (
              <button
                type="button"
                className="kids-btn"
                disabled={exitBusy || exitPin.length < 4}
                onClick={() => void submitParentGate("parent")}
              >
                {exitBusy ? "Checking..." : "Parent Control Center"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  ) : null;

  // 1. Paused-by-Parent state
  if (session?.state === "paused") {
    return (
      <div className="kids-shell" data-surface="kids" data-theme="dark" data-phase="tuck_in">
        <div className="kids-container">
          <div className="kids-hero kids-hero-center">
            <KidAvatarBadge avatarId={session.kid.avatarId} size={96} />
            <h1>Cozy Pause for {session.kid.nickname}</h1>
            <p className="kids-muted">
              A parent paused playtime on this device. Everything you made is saved.
            </p>
            <div className="kids-row kids-hero-block">
              <button type="button" className="kids-btn kids-btn-primary" onClick={() => void load()}>
                Check Again
              </button>
              <button type="button" className="kids-btn" onClick={openParentGateModal}>
                <LockSimple size={16} /> Parent Gate
              </button>
            </div>
          </div>
        </div>
        {parentGateModal}
      </div>
    );
  }

  // 2. Active Kid Session — Zero price tags, zero upsells, zero adult chrome!
  if (session?.state === "active") {
    const minsLeft = Math.max(0, Math.ceil(session.windDown.remainingSeconds / 60));
    return (
      <div
        className="kids-shell"
        data-surface="kids"
        data-theme={windDownTheme(session.windDown.phase)}
        data-phase={session.windDown.phase}
      >
        <header className="kids-topbar">
          <div className="kids-brand kids-brand-kid">
            <KidAvatarBadge avatarId={session.profile.avatarId} size={40} />
            <span>Hi, {session.profile.nickname}!</span>
            <span className="kids-brand-badge">Ages {session.profile.ageBand}</span>
          </div>
          <div className="kids-topbar-actions">
            <span className={`kids-pill ${session.windDown.phase !== "active" ? "kids-pill-warm" : ""}`}>
              <Sun size={16} /> {session.windDown.phase === "tuck_in" ? "Bedtime Tuck-In" : `${minsLeft}m left today`}
            </span>
            <button type="button" className="kids-btn" onClick={openParentGateModal}>
              <LockSimple size={16} /> Parents
            </button>
          </div>
        </header>

        <div className="kids-container">
          {error && <div className="kids-alert">{error}</div>}

          <div className="kids-page-head">
            <p className="kids-eyebrow">Explorer Shelf</p>
            <h1>Choose Your Adventure</h1>
            <p className="kids-muted">
              Every game here is calm and goes at your pace. You won&apos;t see ads or pop-ups, and strangers can&apos;t reach you.
            </p>
          </div>

          {catalog.length === 0 ? (
            <div className="kids-card kids-empty">
              <GameController size={42} />
              <h2>No Games Here Yet</h2>
              <p className="kids-muted">
                Glint Kids games for ages {session.profile.approvedAgeBands.join(", ")} will show up here when
                they come out.
              </p>
            </div>
          ) : (
            <div className="kids-grid kids-grid-3">
              {catalog.map(game => (
                <Link key={game.id} className="kids-game-card" to={glintPath(`/kids/play/${encodeURIComponent(game.slug)}`)}>
                  <div className="kids-game-cover">
                    {game.cover ? <MediaImage mediaId={game.cover.id} media={game.cover} alt={game.title} sizes="(max-width: 720px) 100vw, 33vw" /> : <Sparkle size={42} />}
                  </div>
                  <h2 className="kids-game-title">{game.title}</h2>
                  <span className="kids-game-meta">Ages {game.ageBands.join(", ")}</span>
                  <p className="kids-game-desc">{game.description.slice(0, 110)}</p>
                  <span className="kids-btn kids-btn-primary kids-btn-lg kids-game-play">
                    <Play size={16} /> Play Now
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        {parentGateModal}
      </div>
    );
  }

  // 3. Shared Family Device Kiosk Switcher (parent signed in) OR Child Device Welcome
  return (
    <div className="kids-shell" data-surface="kids">
      <header className="kids-topbar">
        <Link className="kids-brand" to={glintPath("/kids")}>
          Glint Kids
          <span className="kids-brand-badge">Calm &amp; Safe</span>
        </Link>
        <div className="kids-topbar-actions">
          <Link className="kids-btn" to={glintPath("/kids/pair")}>
            Pair Child Device
          </Link>
          <Link className="kids-btn kids-btn-primary" to={glintPath("/kids/parent")}>
            <ShieldCheck size={16} /> Parent Controls
          </Link>
        </div>
      </header>

      <div className="kids-container">
        {error && <div className="kids-alert">{error}</div>}

        {parentSignedIn && kioskConfigured && kioskKids.length > 0 ? (
          <>
            <div className="kids-page-head">
              <p className="kids-eyebrow">Shared Family Device</p>
              <h1>Who Is Exploring Today?</h1>
              <p className="kids-muted">
                Tap your avatar to enter Kids Mode. Leaving Kids Mode always needs the Parent Gate PIN.
              </p>
            </div>
            <div className="kids-avatar-grid">
              {kioskKids.map(kid => (
                <button
                  key={kid.id}
                  type="button"
                  className={`kids-avatar-tile${kid.paused ? " is-paused" : ""}`}
                  disabled={kid.paused || entering}
                  onClick={() => {
                    if (kid.hasPasscode) {
                      setPasscodeKid(kid);
                      setPasscodeSeq([]);
                    } else {
                      void enterKidProfile(kid.id);
                    }
                  }}
                >
                  <KidAvatarBadge avatarId={kid.avatarId} size={96} />
                  <span className="kids-avatar-name">{kid.nickname}</span>
                  <span className={`kids-avatar-meta${kid.paused ? " is-paused" : ""}`}>
                    {kid.paused ? "Paused by Parent" : kid.hasPasscode ? `Ages ${kid.ageBand} · 3-Pic Lock` : `Ages ${kid.ageBand}`}
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="kids-page-head">
              <p className="kids-eyebrow">Ad-Free Games for Kids</p>
              <h1>Games for Kids, With Parent Controls</h1>
              <p className="kids-muted">
                Child profiles live inside your family account. Kids don&apos;t need an email and never see a store, and
                camera and microphone input stays on the device. You set bedtime wind-downs and get a summary of what
                each child is learning.
              </p>
            </div>
            <div className="kids-row">
              {parentSignedIn ? (
                <Link className="kids-btn kids-btn-primary" to={glintPath("/kids/parent")}>
                  <ShieldCheck size={16} /> Set Up Your Family Household
                </Link>
              ) : (
                <button type="button" className="kids-btn kids-btn-primary" onClick={signIn}>
                  Parent Sign In &amp; Setup
                </button>
              )}
              <Link className="kids-btn" to={glintPath("/kids/pair")}>
                Pair This Child Device (6 Icons)
              </Link>
              <Link className="kids-btn" to={glintPath("/")}>
                Back to Glint
              </Link>
            </div>
          </>
        )}
      </div>

      {/* Pre-Reader 3-Picture Passcode Modal */}
      {passcodeKid && (
        <div className="kids-modal-backdrop" role="dialog" aria-modal="true" aria-label={`Enter 3-picture passcode for ${passcodeKid.nickname}`}>
          <div className="kids-modal kids-stack" style={{ textAlign: "center" }}>
            <div className="kids-row-between">
              <div className="kids-row">
                <KidAvatarBadge avatarId={passcodeKid.avatarId} size={42} />
                <h2>{passcodeKid.nickname}&apos;s Secret Pictures</h2>
              </div>
              <button type="button" className="kids-btn kids-btn-sm" aria-label="Close" onClick={() => setPasscodeKid(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="kids-slot-strip">
              {[0, 1, 2].map(i => (
                <div className={`kids-slot ${passcodeSeq[i] ? "is-filled" : ""}`} key={i}>
                  {passcodeSeq[i] ? <KidSymbolIcon iconId={passcodeSeq[i]} size={28} /> : i + 1}
                </div>
              ))}
            </div>
            <div className="kids-icon-grid">
              {PASSCODE_ICONS.map(ic => (
                <button
                  key={ic}
                  type="button"
                  className="kids-icon-tile"
                  disabled={entering}
                  onClick={() => {
                    const next = [...passcodeSeq, ic].slice(0, 3);
                    setPasscodeSeq(next);
                    if (next.length === 3) {
                      void enterKidProfile(passcodeKid.id, next);
                    }
                  }}
                >
                  <KidSymbolIcon iconId={ic} size={28} />
                  <span>{SYMBOL_META[ic]?.label}</span>
                </button>
              ))}
            </div>
            <button type="button" className="kids-btn kids-btn-sm" onClick={() => setPasscodeSeq([])}>
              Start Over
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Isolated Glint Kids branch (`/glint/kids/*` or `glint.joinfoundry.xyz/kids/*`). */
export function KidsApp() {
  return (
    <Suspense
      fallback={
        <div className="kids-shell" data-surface="kids">
          <div className="kids-container">
            <div className="kids-card"><SectionLoader label="Opening Glint Kids…" /></div>
          </div>
        </div>
      }
    >
      <Routes>
        <Route index element={<KidsHomeView />} />
        <Route path="pair" element={<MagicPairScreen />} />
        <Route path="parent" element={<ParentControlCenter />} />
        <Route path="play/:slug" element={<KidsPlayer />} />
        <Route path="*" element={<KidsHomeView />} />
      </Routes>
    </Suspense>
  );
}
export default KidsApp;
