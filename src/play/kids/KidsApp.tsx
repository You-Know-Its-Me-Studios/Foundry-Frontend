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
import { playPath } from "../../domain/origins";
import { MediaImage } from "../../components/ui/media";
import { useSignIn } from "../PlayApp";
import {
  kidsApi,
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
      navigate(playPath("/kids"), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "That 6-icon sequence did not work. Try again!");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="kids-shell" data-surface="kids" data-theme="light">
      <header className="kids-topbar">
        <Link className="kids-brand" to={playPath("/kids")}>
          <Sparkle size={20} color="#0f766e" />
          Glint Kids
          <span className="kids-brand-badge">Magic Pair</span>
        </Link>
        <Link className="kids-btn kids-btn-sm" to={playPath("/kids")}>
          <ArrowLeft size={14} /> Back
        </Link>
      </header>

      <div className="kids-container" style={{ maxWidth: 640 }}>
        <div className="kids-card kids-stack">
          <div>
            <p className="kids-eyebrow">Easy Device Setup</p>
            <h1>Tap Your 6 Magic Pair Icons</h1>
            <p className="kids-muted">
              Look at the 6 pictures on your parent&apos;s screen and tap them in order to pair this device safely.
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

          <div className="kids-icon-grid">
            {PAIR_ICONS.map(icon => (
              <button key={icon} type="button" className="kids-icon-tile" onClick={() => pushIcon(icon)}>
                <KidSymbolIcon iconId={icon} size={30} />
                <span>{SYMBOL_META[icon]?.label}</span>
              </button>
            ))}
          </div>

          <form className="kids-stack" onSubmit={e => void redeem(e)}>
            <div className="kids-field">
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
              <button type="submit" className="kids-btn kids-btn-primary" disabled={busy || sequence.length !== 6}>
                {busy ? "Pairing..." : "Pair This Device"}
              </button>
              <button type="button" className="kids-btn" onClick={() => setSequence(prev => prev.slice(0, -1))} disabled={!sequence.length}>
                Backspace
              </button>
              <button type="button" className="kids-btn" onClick={() => setSequence([])} disabled={!sequence.length}>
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

  const handleExitKidsMode = async (e: FormEvent) => {
    e.preventDefault();
    setExitBusy(true);
    setError(null);
    try {
      await kidsApi.exitSession(exitPin);
      setExitOpen(false);
      setExitPin("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Incorrect Parent Gate PIN.");
    } finally {
      setExitBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="kids-shell" data-surface="kids" data-theme="light">
        <div className="kids-container">
          <div className="kids-card">Opening Glint Kids...</div>
        </div>
      </div>
    );
  }

  const parentGateModal = exitOpen ? (
    <div className="kids-modal-backdrop" role="dialog" aria-modal="true" aria-label="Parent Gate">
      <div className="kids-modal kids-stack">
        <div className="kids-row-between">
          <h2>Parent Gate</h2>
          <button type="button" className="kids-btn kids-btn-sm" aria-label="Close" onClick={() => setExitOpen(false)}>
            <X size={16} />
          </button>
        </div>
        <p className="kids-muted">Enter your Parent Gate PIN to switch profiles, open Parent Controls, or leave Kids Mode.</p>
        {error && <div className="kids-alert">{error}</div>}
        <form className="kids-stack" onSubmit={e => void handleExitKidsMode(e)}>
          <div className="kids-field">
            <label htmlFor="exit-pin">Parent Gate PIN</label>
            <input
              id="exit-pin"
              className="kids-input"
              type="password"
              inputMode="numeric"
              pattern="[0-9]{4,8}"
              maxLength={8}
              value={exitPin}
              onChange={e => setExitPin(e.target.value.replace(/\D/g, ""))}
              required
            />
          </div>
          <div className="kids-row">
            <button type="submit" className="kids-btn kids-btn-primary" disabled={exitBusy}>
              {exitBusy ? "Checking..." : "Exit Kids Mode"}
            </button>
            <button type="button" className="kids-btn" onClick={() => navigate(playPath("/kids/parent"))}>
              Parent Control Center
            </button>
          </div>
        </form>
      </div>
    </div>
  ) : null;

  // 1. Paused-by-Parent state
  if (session?.state === "paused") {
    return (
      <div className="kids-shell" data-surface="kids" data-theme="light" data-phase="tuck_in">
        <div className="kids-container">
          <div className="kids-hero" style={{ textAlign: "center" }}>
            <KidAvatarBadge avatarId={session.kid.avatarId} size={86} />
            <h1>Cozy Pause for {session.kid.nickname}</h1>
            <p className="kids-muted">
              A parent paused playtime on this device. All worlds and discoveries are safely saved.
            </p>
            <div className="kids-row" style={{ justifyContent: "center", marginTop: 18 }}>
              <button type="button" className="kids-btn kids-btn-primary" onClick={() => void load()}>
                Check Again
              </button>
              <button type="button" className="kids-btn" onClick={() => setExitOpen(true)}>
                <LockSimple size={15} /> Parent Gate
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
      <div className="kids-shell" data-surface="kids" data-theme="light" data-phase={session.windDown.phase}>
        <header className="kids-topbar">
          <div className="kids-brand">
            <KidAvatarBadge avatarId={session.profile.avatarId} size={40} />
            <span>Hi, {session.profile.nickname}!</span>
            <span className="kids-brand-badge">Ages {session.profile.ageBand}</span>
          </div>
          <div className="kids-topbar-actions">
            <span className={`kids-pill ${session.windDown.phase !== "active" ? "kids-pill-warm" : ""}`}>
              <Sun size={14} /> {session.windDown.phase === "tuck_in" ? "Bedtime Tuck-In" : `${minsLeft}m left today`}
            </span>
            <button type="button" className="kids-btn kids-btn-sm" onClick={() => setExitOpen(true)}>
              <LockSimple size={14} /> Parents
            </button>
          </div>
        </header>

        <div className="kids-container">
          {error && <div className="kids-alert" style={{ marginBottom: 16 }}>{error}</div>}

          <div className="kids-hero">
            <p className="kids-eyebrow">Explorer Shelf</p>
            <h1>Choose Your Adventure</h1>
            <p className="kids-muted">
              Every game here is calm, ad-free, and tuned to your exact pace. No ads, no popups, no strangers.
            </p>
          </div>

          {catalog.length === 0 ? (
            <div className="kids-card kids-stack" style={{ textAlign: "center", padding: 36 }}>
              <GameController size={42} color="#0f766e" style={{ margin: "0 auto" }} />
              <h2>Your Kids Adventure Shelf Is Ready!</h2>
              <p className="kids-muted" style={{ maxWidth: 520, margin: "0 auto" }}>
                Glint Kids games published for age bands {session.profile.approvedAgeBands.join(", ")} will
                appear right here automatically as soon as they launch.
              </p>
            </div>
          ) : (
            <div className="kids-grid kids-grid-3">
              {catalog.map(game => (
                <Link key={game.id} className="kids-game-card" to={playPath(`/kids/play/${encodeURIComponent(game.slug)}`)}>
                  <div className="kids-game-cover">
                    {game.cover ? <MediaImage mediaId={game.cover.id} media={game.cover} alt={game.title} sizes="(max-width: 720px) 100vw, 33vw" /> : <Sparkle size={42} />}
                  </div>
                  <div className="kids-game-body">
                    <div className="kids-row-between">
                      <strong>{game.title}</strong>
                      <span className="kids-pill">Ages {game.ageBands.join(", ")}</span>
                    </div>
                    <p className="kids-muted" style={{ margin: 0, fontSize: "0.88rem" }}>
                      {game.description.slice(0, 110)}
                    </p>
                    <span className="kids-btn kids-btn-primary kids-btn-sm" style={{ marginTop: 6 }}>
                      <Play size={14} /> Play Now
                    </span>
                  </div>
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
    <div className="kids-shell" data-surface="kids" data-theme="light">
      <header className="kids-topbar">
        <Link className="kids-brand" to={playPath("/kids")}>
          <Sparkle size={20} color="#0f766e" />
          Glint Kids
          <span className="kids-brand-badge">Calm &amp; Safe</span>
        </Link>
        <div className="kids-topbar-actions">
          <Link className="kids-btn kids-btn-sm" to={playPath("/kids/pair")}>
            Pair Child Device
          </Link>
          <Link className="kids-btn kids-btn-primary kids-btn-sm" to={playPath("/kids/parent")}>
            <ShieldCheck size={15} /> Parent Controls
          </Link>
        </div>
      </header>

      <div className="kids-container">
        {error && <div className="kids-alert" style={{ marginBottom: 16 }}>{error}</div>}

        {parentSignedIn && kioskConfigured && kioskKids.length > 0 ? (
          <div className="kids-hero">
            <p className="kids-eyebrow">Shared Family Device · Kiosk Switcher</p>
            <h1>Who Is Exploring Today?</h1>
            <p className="kids-muted">
              Tap your avatar to enter Kids Mode. Exiting back to adult Glint always requires the Parent Gate PIN.
            </p>
            <div className="kids-avatar-grid">
              {kioskKids.map(kid => (
                <button
                  key={kid.id}
                  type="button"
                  className="kids-avatar-tile"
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
                  <KidAvatarBadge avatarId={kid.avatarId} size={86} />
                  <span className="kids-avatar-name">{kid.nickname}</span>
                  <span className="kids-pill">
                    {kid.paused ? "Paused by Parent" : kid.hasPasscode ? `Ages ${kid.ageBand} · 3-Pic Lock` : `Ages ${kid.ageBand}`}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="kids-hero">
            <p className="kids-eyebrow">No Ads · No Surprises · Built for Family Privacy</p>
            <h1>Play That Builds Real Minds</h1>
            <p className="kids-muted" style={{ maxWidth: 680 }}>
              Glint Kids keeps every child profile inside your family account: no child emails, no storefronts,
              strict on-device privacy, gentle bedtime wind-downs, and clear learning summaries for parents.
            </p>
            <div className="kids-row" style={{ marginTop: 20 }}>
              {parentSignedIn ? (
                <Link className="kids-btn kids-btn-primary" to={playPath("/kids/parent")}>
                  <ShieldCheck size={16} /> Set Up Your Family Household
                </Link>
              ) : (
                <button type="button" className="kids-btn kids-btn-primary" onClick={signIn}>
                  Parent Sign In &amp; Setup
                </button>
              )}
              <Link className="kids-btn kids-btn-warm" to={playPath("/kids/pair")}>
                Pair This Child Device (6 Icons)
              </Link>
              <Link className="kids-btn" to={playPath("/")}>
                Back to Glint
              </Link>
            </div>
          </div>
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

/** Isolated Glint Kids branch (`/play/kids/*` or `glint.joinfoundry.xyz/kids/*`). */
export function KidsApp() {
  return (
    <Suspense
      fallback={
        <div className="kids-shell" data-surface="kids" data-theme="light">
          <div className="kids-container">
            <div className="kids-card">Opening Glint Kids...</div>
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
