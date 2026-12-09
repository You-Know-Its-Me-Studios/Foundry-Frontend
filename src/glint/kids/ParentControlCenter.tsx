import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  Copy,
  DownloadSimple,
  Eye,
  LockSimple,
  Microphone,
  Monitor,
  Pause,
  Play,
  Plus,
  ShieldCheck,
  Sun,
  Trash,
  X,
} from "@/components/icons";
import { glintPath } from "../../domain/origins";
import { glintApi, type GlintCard } from "../api";
import { useSignIn } from "../sign-in";
import { useGlintMe } from "../GlintApp";
import {
  kidsApi,
  type KidAgeBand,
  type KidParentDashboard,
  type KidProfileSummary,
  type ParentBreadcrumb,
  type ParentStatusResponse,
} from "./api";
import { AVATAR_META, KidAvatarBadge, KidSymbolIcon, SYMBOL_META } from "./KidsIcons";
import { ParentInsightsTab } from "./parent/ParentInsightsTab";
import { ParentCoPlayTab } from "./parent/ParentCoPlayTab";
import { ParentPrivacyTab } from "./parent/ParentPrivacyTab";
import "./kids.css";

const AVATAR_LIST = Object.keys(AVATAR_META);
const PASSCODE_ICONS = ["rocket", "frog", "star", "cloud", "acorn", "whale", "kite", "lantern"];
const AGE_BANDS: { id: KidAgeBand; label: string }[] = [
  { id: "2-4", label: "Sprouts (2-4)" },
  { id: "4-6", label: "Explorers (4-6)" },
  { id: "6-8", label: "Inventors (6-8)" },
];

type ParentTab = "insights" | "kids" | "devices" | "coplay" | "privacy";

function triggerJsonDownload(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isKidsCatalogCard(game: GlintCard): boolean {
  const audience = (game.manifest as { audience?: { branch?: string } } | undefined)?.audience;
  return audience?.branch === "kids";
}

function formatSlugFallback(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function ParentControlCenter() {
  const navigate = useNavigate();
  const signIn = useSignIn();
  const { reload: reloadGlintMe, clearKidsSession, lockKidsSession } = useGlintMe();

  const [status, setStatus] = useState<ParentStatusResponse | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Parent Gate unlock state
  const [gatePin, setGatePin] = useState("");
  const [gateBusy, setGateBusy] = useState(false);

  // VPC Onboarding state
  const [setupPin, setSetupPin] = useState("");
  const [setupCoppa, setSetupCoppa] = useState(false);
  const [setupOath, setSetupOath] = useState(false);
  const [setupBusy, setSetupBusy] = useState(false);

  // Active tab + selected child
  const [tab, setTab] = useState<ParentTab>("insights");
  const [selectedKidId, setSelectedKidId] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<KidParentDashboard | null>(null);
  const [dashLoading, setDashLoading] = useState(false);

  // New / Edit Kid form state
  const [showAddKid, setShowAddKid] = useState(false);
  const [editingKid, setEditingKid] = useState<KidProfileSummary | null>(null);
  const [kidNickname, setKidNickname] = useState("");
  const [kidAvatar, setKidAvatar] = useState("gloop");
  const [kidAgeBand, setKidAgeBand] = useState<KidAgeBand>("4-6");
  const [kidBudget, setKidBudget] = useState(20);
  const [kidWindDown, setKidWindDown] = useState(true);
  const [kidMic, setKidMic] = useState(false);
  const [kidVision, setKidVision] = useState(false);
  const [kidMotion, setKidMotion] = useState(false);
  const [kidPasscode, setKidPasscode] = useState<string[]>([]);
  const [clearPasscode, setClearPasscode] = useState(false);
  const [kidSaving, setKidSaving] = useState(false);

  // Magic Pair token state
  const [pairKidId, setPairKidId] = useState("");
  const [pairLabel, setPairLabel] = useState("Family Tablet");
  const [pairResult, setPairResult] = useState<{
    kidNickname: string;
    icons: string[];
    code: string;
    pairUrl: string;
    expiresAt: string;
    qrDataUrl: string | null;
  } | null>(null);
  const [pairBusy, setPairBusy] = useState(false);
  const [copiedPair, setCopiedPair] = useState(false);

  // Co-Play & Breadcrumbs state
  const [breadcrumbs, setBreadcrumbs] = useState<ParentBreadcrumb[]>([]);
  const [catalogKidsGames, setCatalogKidsGames] = useState<Array<{ slug: string; title: string }>>([]);
  const [gamesLoading, setGamesLoading] = useState(false);
  const [crumbGameSlug, setCrumbGameSlug] = useState("");
  const [crumbKind, setCrumbKind] = useState<"treasure" | "riddle" | "cheer" | "challenge">("treasure");
  const [crumbIcon, setCrumbIcon] = useState("star");
  const [crumbText, setCrumbText] = useState("");
  const [crumbBusy, setCrumbBusy] = useState(false);

  // Permanent deletion modal state
  const [deleteTarget, setDeleteTarget] = useState<KidProfileSummary | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await kidsApi.parentStatus();
      setStatus(data);
      setSignedOut(false);
      if (data.kioskLocked) {
        lockKidsSession();
      }
      if (data.kids.length > 0) {
        setSelectedKidId(prev => (prev && data.kids.some(k => k.id === prev) ? prev : data.kids[0].id));
        setPairKidId(prev => (prev && data.kids.some(k => k.id === prev) ? prev : data.kids[0].id));
      } else {
        setSelectedKidId(null);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not load Parent Control Center.";
      if (/sign in/i.test(msg)) setSignedOut(true);
      else setError(msg);
    } finally {
      setLoading(false);
    }
  }, [lockKidsSession]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (!status?.configured || status.kioskLocked) {
      setCatalogKidsGames([]);
      return;
    }
    let cancelled = false;
    setGamesLoading(true);
    void glintApi
      .list({ sort: "title" })
      .then(result => {
        if (cancelled) return;
        const items = (result.items || [])
          .filter(isKidsCatalogCard)
          .map(game => ({ slug: game.slug, title: game.title }));
        setCatalogKidsGames(items);
      })
      .catch(() => {
        if (!cancelled) setCatalogKidsGames([]);
      })
      .finally(() => {
        if (!cancelled) setGamesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [status?.configured, status?.kioskLocked]);

  const availableCoPlayGames = useMemo(() => {
    const bySlug = new Map<string, string>();
    for (const game of catalogKidsGames) {
      bySlug.set(game.slug, game.title);
    }
    for (const played of dashboard?.fieldNote.gamesPlayedToday || []) {
      if (played.slug && !bySlug.has(played.slug)) {
        bySlug.set(played.slug, played.title || formatSlugFallback(played.slug));
      }
    }
    for (const room of status?.activeCoPlayRooms || []) {
      if (room.slug && !bySlug.has(room.slug)) {
        bySlug.set(room.slug, formatSlugFallback(room.slug));
      }
    }
    return [...bySlug.entries()].map(([slug, title]) => ({ slug, title }));
  }, [catalogKidsGames, dashboard?.fieldNote.gamesPlayedToday, status?.activeCoPlayRooms]);

  useEffect(() => {
    setCrumbGameSlug(prev => {
      if (availableCoPlayGames.length === 0) return "";
      if (prev && availableCoPlayGames.some(game => game.slug === prev)) return prev;
      return availableCoPlayGames[0].slug;
    });
  }, [availableCoPlayGames]);

  useEffect(() => {
    if (!status?.configured || status.kioskLocked || !selectedKidId) {
      setDashboard(null);
      return;
    }
    let cancelled = false;
    setDashLoading(true);
    void Promise.all([
      kidsApi.kidDashboard(selectedKidId),
      kidsApi.listParentBreadcrumbs(selectedKidId),
    ])
      .then(([dash, crumbs]) => {
        if (cancelled) return;
        setDashboard(dash);
        setBreadcrumbs(crumbs.items);
      })
      .catch(err => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load child dashboard.");
      })
      .finally(() => {
        if (!cancelled) setDashLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [status?.configured, status?.kioskLocked, selectedKidId]);

  const handleUnlockGate = async (e: FormEvent) => {
    e.preventDefault();
    setGateBusy(true);
    setError(null);
    try {
      await kidsApi.verifyParentGate(gatePin);
      clearKidsSession();
      reloadGlintMe();
      setGatePin("");
      setNotice("Parent Gate unlocked for 15 minutes.");
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Parent Gate PIN did not match.");
    } finally {
      setGateBusy(false);
    }
  };

  const handleSetup = async (e: FormEvent) => {
    e.preventDefault();
    setSetupBusy(true);
    setError(null);
    try {
      const next = await kidsApi.setupHousehold({
        coppaNoticeAccepted: true,
        oathAcknowledged: true,
        parentGatePin: setupPin,
      });
      setStatus(next);
      setSetupPin("");
      setNotice("Parental consent saved. Your Parent Gate PIN is on.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete household setup.");
    } finally {
      setSetupBusy(false);
    }
  };

  const openCreateKid = () => {
    setEditingKid(null);
    setKidNickname("");
    setKidAvatar("gloop");
    setKidAgeBand("4-6");
    setKidBudget(20);
    setKidWindDown(true);
    setKidMic(false);
    setKidVision(false);
    setKidMotion(false);
    setKidPasscode([]);
    setClearPasscode(false);
    setShowAddKid(true);
  };

  const openEditKid = (kid: KidProfileSummary) => {
    setEditingKid(kid);
    setKidNickname(kid.nickname);
    setKidAvatar(kid.avatarId);
    setKidAgeBand(kid.ageBand);
    setKidBudget(kid.dailyBudgetMinutes);
    setKidWindDown(kid.bedtimeWindDownEnabled);
    setKidMic(kid.allowedSensors.localMicDSP);
    setKidVision(kid.allowedSensors.localVision);
    setKidMotion(kid.allowedSensors.motionSensors);
    setKidPasscode([]);
    setClearPasscode(false);
    setShowAddKid(true);
  };

  const togglePasscodeIcon = (icon: string) => {
    setClearPasscode(false);
    setKidPasscode(prev => (prev.length >= 3 ? [icon] : [...prev, icon]));
  };

  const handleSaveKid = async (e: FormEvent) => {
    e.preventDefault();
    setKidSaving(true);
    setError(null);
    try {
      const passcodePayload =
        clearPasscode ? null : kidPasscode.length === 3 ? kidPasscode : undefined;
      if (editingKid) {
        await kidsApi.updateKid(editingKid.id, {
          nickname: kidNickname,
          avatarId: kidAvatar,
          ageBand: kidAgeBand,
          dailyBudgetMinutes: kidBudget,
          bedtimeWindDownEnabled: kidWindDown,
          allowedSensors: { localMicDSP: kidMic, localVision: kidVision, motionSensors: kidMotion },
          ...(passcodePayload !== undefined ? { picturePasscode: passcodePayload } : {}),
        });
        setNotice(`Saved settings for ${kidNickname}.`);
      } else {
        const created = await kidsApi.createKid({
          nickname: kidNickname,
          avatarId: kidAvatar,
          ageBand: kidAgeBand,
          dailyBudgetMinutes: kidBudget,
          bedtimeWindDownEnabled: kidWindDown,
          allowedSensors: { localMicDSP: kidMic, localVision: kidVision, motionSensors: kidMotion },
          ...(passcodePayload ? { picturePasscode: passcodePayload } : {}),
        });
        setSelectedKidId(created.kid.id);
        setNotice(`Created a profile for ${created.kid.nickname}.`);
      }
      setShowAddKid(false);
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save Kid Profile.");
    } finally {
      setKidSaving(false);
    }
  };

  const handleTogglePauseKid = async (kid: KidProfileSummary) => {
    setError(null);
    try {
      await kidsApi.updateKid(kid.id, { paused: !kid.paused });
      setNotice(kid.paused ? `Resumed playtime for ${kid.nickname}.` : `Paused playtime for ${kid.nickname}.`);
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update pause state.");
    }
  };

  const handleGeneratePair = async (e: FormEvent) => {
    e.preventDefault();
    if (!pairKidId) return;
    setPairBusy(true);
    setError(null);
    try {
      const res = await kidsApi.createPairToken(pairKidId, pairLabel.trim() || "Child Tablet");
      let qrDataUrl: string | null = null;
      try {
        const { default: QRCode } = await import("qrcode");
        qrDataUrl = await QRCode.toDataURL(res.pairUrl, { width: 168, margin: 1 });
      } catch {
        qrDataUrl = null;
      }
      setPairResult({
        kidNickname: res.kidNickname,
        icons: res.icons,
        code: res.code,
        pairUrl: res.pairUrl,
        expiresAt: res.expiresAt,
        qrDataUrl,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate pairing code.");
    } finally {
      setPairBusy(false);
    }
  };

  const handleDeviceStatus = async (sessionId: string, nextStatus: "active" | "paused" | "revoked") => {
    setError(null);
    try {
      await kidsApi.setDeviceStatus(sessionId, nextStatus);
      setNotice(
        nextStatus === "revoked"
          ? "Device disconnected."
          : nextStatus === "paused"
            ? "Device paused."
            : "Device resumed.",
      );
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update device status.");
    }
  };

  const handleCreateBreadcrumb = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedKidId || !crumbGameSlug.trim()) return;
    setCrumbBusy(true);
    setError(null);
    try {
      await kidsApi.createBreadcrumb({
        kidId: selectedKidId,
        gameSlug: crumbGameSlug.trim(),
        clueKind: crumbKind,
        clueIcon: crumbIcon,
        clueText: crumbText,
      });
      setCrumbText("");
      const refreshed = await kidsApi.listParentBreadcrumbs(selectedKidId);
      setBreadcrumbs(refreshed.items);
      setNotice("Note saved. It will show up in their next play session.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the note.");
    } finally {
      setCrumbBusy(false);
    }
  };

  const handleDeleteBreadcrumb = async (id: string) => {
    try {
      await kidsApi.deleteBreadcrumb(id);
      setBreadcrumbs(prev => prev.filter(item => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the note.");
    }
  };

  const handleExportKid = async (kid: KidProfileSummary) => {
    setError(null);
    try {
      const payload = await kidsApi.exportKidData(kid.id);
      triggerJsonDownload(`glint-kids-${kid.nickname.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-data.json`, payload);
      setNotice(`Downloaded all of ${kid.nickname}'s data as a JSON file.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export child data.");
    }
  };

  const handleDownloadAndDeleteKid = async (downloadFirst: boolean) => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    setError(null);
    try {
      if (downloadFirst) {
        const payload = await kidsApi.exportKidData(deleteTarget.id);
        triggerJsonDownload(
          `glint-kids-${deleteTarget.nickname.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-final-export.json`,
          payload,
        );
      }
      await kidsApi.deleteKidData(deleteTarget.id);
      setNotice(`Permanently deleted all data for ${deleteTarget.nickname}.`);
      setDeleteTarget(null);
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete child data.");
    } finally {
      setDeleteBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="kids-shell" data-surface="kids">
        <div className="kids-container">
          <div className="kids-card">Loading Parent Control Center...</div>
        </div>
      </div>
    );
  }

  if (signedOut) {
    return (
      <div className="kids-shell" data-surface="kids">
        <header className="kids-topbar">
          <Link className="kids-brand" to={glintPath("/kids")}>
            Glint Kids
            <span className="kids-brand-badge">Calm &amp; Safe</span>
          </Link>
        </header>
        <div className="kids-container">
          <div className="kids-page-head">
            <p className="kids-eyebrow">Family Household</p>
            <h1>Sign In With Your Parent Foundry Account</h1>
            <p className="kids-muted">
              Child profiles live inside a verified parent household. Kids don&apos;t get an email address or see a store,
              and Glint Kids follows the 2026 COPPA transparency rules.
            </p>
          </div>
          <div className="kids-row">
            <button type="button" className="kids-btn kids-btn-primary" onClick={signIn}>
              Sign In as Parent
            </button>
            <Link className="kids-btn" to={glintPath("/kids/pair")}>
              Pair a Child Device Instead
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="kids-shell" data-surface="kids">
      <header className="kids-topbar">
        <Link className="kids-brand" to={glintPath("/kids")}>
          Glint Kids
          <span className="kids-brand-badge">Calm &amp; Safe</span>
        </Link>
        <div className="kids-topbar-actions">
          {status?.kioskLocked ? (
            <Link className="kids-btn" to={glintPath("/kids")}>
              <ArrowLeft size={16} /> Return to Kids Mode
            </Link>
          ) : (
            <Link className="kids-btn" to={glintPath("/kids")}>
              <Play size={16} /> Open Kids Mode
            </Link>
          )}
        </div>
      </header>

      <div className="kids-container">
        {error && <div className="kids-alert">{error}</div>}
        {notice && <div className="kids-notice">{notice}</div>}

        {/* Parent Gate lock screen when Kiosk Mode is active on this shared device */}
        {status?.kioskLocked ? (
          <div className="kids-card kids-panel kids-gate-card">
            <div className="kids-row">
              <LockSimple size={24} className="kids-accent-icon" />
              <h2>Unlock Parent Gate</h2>
            </div>
            <p className="kids-muted">
              Kids Mode is active on this device. Enter your Parent Gate PIN to manage settings, view insights, or exit Kids Mode.
            </p>
            <form className="kids-stack" autoComplete="off" onSubmit={e => void handleUnlockGate(e)}>
              <div className="kids-field">
                <label htmlFor="parent-gate-pin">Parent Gate PIN (4-8 digits)</label>
                <input
                  id="parent-gate-pin"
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
                  value={gatePin}
                  onChange={e => setGatePin(e.target.value.replace(/\D/g, ""))}
                  placeholder="Enter PIN"
                  autoFocus
                  required
                />
              </div>
              <div className="kids-row">
                <button type="submit" className="kids-btn kids-btn-primary" disabled={gateBusy || gatePin.length < 4}>
                  {gateBusy ? "Checking..." : "Unlock Parent Controls"}
                </button>
                <button type="button" className="kids-btn" onClick={() => navigate(glintPath("/kids"))}>
                  Return to Kids Mode
                </button>
              </div>
            </form>
          </div>
        ) : !status?.configured ? (
          /* COPPA 2026 Verifiable Parental Consent + Parent Gate Setup */
          <>
            <div className="kids-page-head">
              <p className="kids-eyebrow">Parent Setup &amp; Consent</p>
              <h1>Set Up Family Controls</h1>
              <p className="kids-muted">
                Before you add a child, read how we handle family data, give parental consent and set a Parent Gate PIN.
                The PIN keeps Kids Mode locked on shared devices.
              </p>
              {status?.eligibility && (
                <div className="kids-row kids-hero-block">
                  <span className="kids-pill">
                    <ShieldCheck size={16} /> Verification:{" "}
                    {status.eligibility.hasVerifiedIdentity
                      ? "Verified Parent Identity"
                      : status.eligibility.hasVerifiedBilling
                        ? "Verified Billing Account"
                        : "Verified Adult Email + Parent Attestation"}
                  </span>
                </div>
              )}
            </div>

            <form className="kids-card kids-panel" autoComplete="off" onSubmit={e => void handleSetup(e)}>
              <h2>Verifiable Parental Consent &amp; Parent Gate</h2>
              <div className="kids-card-soft">
                <strong>{status?.retention.title}</strong>
                <p className="kids-meta" style={{ marginTop: 6 }}>
                  {status?.retention.zeroPiiGuarantee} {status?.retention.retentionSchedule}
                </p>
              </div>

              <label className="kids-check">
                <input type="checkbox" checked={setupCoppa} onChange={e => setSetupCoppa(e.target.checked)} required />
                <span>
                  I am the parent or legal guardian, and I grant Verifiable Parental Consent for Glint Kids to store
                  zero-PII developmental play metrics inside Foundry&apos;s first-party educational boundary (90-day raw event
                  retention, 1-click export &amp; deletion).
                </span>
              </label>

              <label className="kids-check">
                <input type="checkbox" checked={setupOath} onChange={e => setSetupOath(e.target.checked)} required />
                <span>
                  I understand optional Microphone DSP and Camera Vision run 100% locally in browser RAM and remain off until
                  I explicitly turn them on per child.
                </span>
              </label>

              <div className="kids-field kids-field-short">
                <label htmlFor="setup-pin">Create Parent Gate PIN (4-8 digits)</label>
                <input
                  id="setup-pin"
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
                  value={setupPin}
                  onChange={e => setSetupPin(e.target.value.replace(/\D/g, ""))}
                  placeholder="e.g. 2468"
                  required
                />
              </div>

              <div className="kids-row">
                <button
                  type="submit"
                  className="kids-btn kids-btn-primary"
                  disabled={setupBusy || !setupCoppa || !setupOath || setupPin.length < 4}
                >
                  {setupBusy ? "Saving..." : "Give Consent & Continue"}
                </button>
              </div>
            </form>
          </>
        ) : (
          /* Configured Parent Control Center */
          <>
            <div className="kids-page-head">
              <p className="kids-eyebrow">Family Household</p>
              <h1>Parent Control Center</h1>
            </div>
            <div className="kids-parent-body">
              <div className="kids-row-between">
                <div className="kids-tabs" role="tablist" aria-label="Parent Control Center sections">
                  <button type="button" role="tab" aria-selected={tab === "insights"} className={`kids-tab ${tab === "insights" ? "is-active" : ""}`} onClick={() => setTab("insights")}>
                    Play Insights
                  </button>
                  <button type="button" role="tab" aria-selected={tab === "kids"} className={`kids-tab ${tab === "kids" ? "is-active" : ""}`} onClick={() => setTab("kids")}>
                    Child Profiles ({status.kids.length})
                  </button>
                  <button type="button" role="tab" aria-selected={tab === "devices"} className={`kids-tab ${tab === "devices" ? "is-active" : ""}`} onClick={() => setTab("devices")}>
                    Pair &amp; Devices ({status.devices.length})
                  </button>
                  <button type="button" role="tab" aria-selected={tab === "coplay"} className={`kids-tab ${tab === "coplay" ? "is-active" : ""}`} onClick={() => setTab("coplay")}>
                    Co-Play &amp; Notes
                  </button>
                  <button type="button" role="tab" aria-selected={tab === "privacy"} className={`kids-tab ${tab === "privacy" ? "is-active" : ""}`} onClick={() => setTab("privacy")}>
                    Privacy &amp; Safety
                  </button>
                </div>
                <button type="button" className="kids-btn kids-btn-primary" onClick={openCreateKid}>
                  <Plus size={16} /> Add Kid Profile
                </button>
              </div>

              {/* Child selector bar when multiple kids exist */}
              {status.kids.length > 0 && (tab === "insights" || tab === "coplay") && (
                <div className="kids-row">
                  {status.kids.map(k => (
                    <button
                      key={k.id}
                      type="button"
                      className={`kids-btn kids-btn-sm ${selectedKidId === k.id ? "kids-btn-primary" : ""}`}
                      onClick={() => setSelectedKidId(k.id)}
                    >
                      <KidAvatarBadge avatarId={k.avatarId} size={24} />
                      {k.nickname} (Ages {k.ageBand})
                    </button>
                  ))}
                </div>
              )}

              {tab === "insights" && (
                <ParentInsightsTab
                  hasKids={status.kids.length > 0}
                  dashLoading={dashLoading}
                  dashboard={dashboard}
                  onCreateKid={openCreateKid}
                />
              )}

              {/* TAB 2: KID PROFILES & SENSOR TOGGLES */}
              {tab === "kids" && (
                <div className="kids-grid kids-grid-2">
                  {status.kids.map(kid => (
                    <div className="kids-card kids-panel" key={kid.id}>
                      <div className="kids-panel-row">
                        <KidAvatarBadge avatarId={kid.avatarId} size={56} />
                        <div className="kids-panel-identity">
                          <h2>{kid.nickname}</h2>
                          <p className="kids-meta">
                            Ages {kid.ageBand} · {kid.dailyBudgetMinutes}m/day {kid.hasPasscode ? "· 3-Picture Passcode" : ""}
                          </p>
                        </div>
                        {kid.paused && <span className="kids-pill kids-pill-danger">Paused</span>}
                        <button type="button" className="kids-btn" onClick={() => openEditKid(kid)}>
                          Edit Settings
                        </button>
                      </div>

                      <div className="kids-row">
                        <span className={`kids-pill ${kid.allowedSensors.localMicDSP ? "" : "kids-pill-muted"}`}>
                          <Microphone size={14} /> Microphone: {kid.allowedSensors.localMicDSP ? "On" : "Off"}
                        </span>
                        <span className={`kids-pill ${kid.allowedSensors.localVision ? "" : "kids-pill-muted"}`}>
                          <Eye size={14} /> Camera: {kid.allowedSensors.localVision ? "On" : "Off"}
                        </span>
                        <span className={`kids-pill ${kid.bedtimeWindDownEnabled ? "" : "kids-pill-muted"}`}>
                          <Sun size={14} /> Bedtime Wind-Down: {kid.bedtimeWindDownEnabled ? "On" : "Off"}
                        </span>
                      </div>

                      <div className="kids-row">
                        <button type="button" className="kids-btn kids-btn-sm" onClick={() => void handleTogglePauseKid(kid)}>
                          {kid.paused ? <Play size={16} /> : <Pause size={16} />}
                          {kid.paused ? "Resume" : "Pause"}
                        </button>
                        <button type="button" className="kids-btn kids-btn-sm" onClick={() => void handleExportKid(kid)}>
                          <DownloadSimple size={16} /> Export JSON
                        </button>
                        <button type="button" className="kids-btn kids-btn-danger kids-btn-sm" onClick={() => setDeleteTarget(kid)}>
                          <Trash size={16} /> Delete Data
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* TAB 3: MAGIC PAIR & ACTIVE DEVICES */}
              {tab === "devices" && (
                <div className="kids-grid kids-grid-2">
                  <section className="kids-card kids-panel">
                    <p className="kids-eyebrow">Dedicated Child Tablet or Chromebook</p>
                    <h2>Generate 6-Icon Magic Pair Code</h2>
                    <p className="kids-meta">
                      Signs your child&apos;s browser in to their child profile only. It can&apos;t reach your account or billing, and you can pause or disconnect it from here at any time.
                    </p>
                    <form className="kids-stack" onSubmit={e => void handleGeneratePair(e)}>
                      <div className="kids-field">
                        <label htmlFor="pair-kid-select">Child Profile</label>
                        <select
                          id="pair-kid-select"
                          className="kids-select"
                          value={pairKidId}
                          onChange={e => setPairKidId(e.target.value)}
                          required
                        >
                          {status.kids.map(k => (
                            <option key={k.id} value={k.id}>{k.nickname} (Ages {k.ageBand})</option>
                          ))}
                        </select>
                      </div>
                      <div className="kids-field">
                        <label htmlFor="pair-device-label">Device Name</label>
                        <input
                          id="pair-device-label"
                          className="kids-input"
                          value={pairLabel}
                          onChange={e => setPairLabel(e.target.value)}
                          placeholder="e.g. Living Room iPad"
                          maxLength={60}
                        />
                      </div>
                      <button type="submit" className="kids-btn kids-btn-primary" disabled={pairBusy || !pairKidId}>
                        {pairBusy ? "Generating..." : "Generate Pair Code"}
                      </button>
                    </form>

                    {pairResult && (
                      <div className="kids-card-soft kids-stack">
                        <strong>Pair code for {pairResult.kidNickname} (expires in 10 min)</strong>
                        <div className="kids-slot-strip">
                          {pairResult.icons.map((icon, idx) => (
                            <div className="kids-slot is-filled" key={`${icon}-${idx}`}>
                              <KidSymbolIcon iconId={icon} size={26} />
                              <span>{SYMBOL_META[icon]?.label || icon}</span>
                            </div>
                          ))}
                        </div>
                        <div className="kids-qr-box">
                          {pairResult.qrDataUrl && (
                            <img className="kids-qr-img" src={pairResult.qrDataUrl} alt={`QR code to pair ${pairResult.kidNickname}'s device`} />
                          )}
                          <div className="kids-stack kids-stack-tight">
                            <span className="kids-meta">
                              Open <code>{glintPath("/kids/pair")}</code> on the child&apos;s tablet and tap these 6 icons, or scan the QR code.
                            </span>
                            <button
                              type="button"
                              className="kids-btn kids-btn-sm"
                              onClick={() => {
                                void navigator.clipboard?.writeText(pairResult.pairUrl);
                                setCopiedPair(true);
                                window.setTimeout(() => setCopiedPair(false), 2000);
                              }}
                            >
                              {copiedPair ? <Check size={16} /> : <Copy size={16} />}
                              {copiedPair ? "Pair Link Copied" : "Copy Pair Link"}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </section>

                  <section className="kids-card kids-panel">
                    <p className="kids-eyebrow">Remote Controls</p>
                    <h2>Active Child Devices</h2>
                    <p className="kids-meta">
                      Pause playtime on any paired tablet or shared family device, or disconnect it.
                    </p>
                    {status.devices.length === 0 ? (
                      <div className="kids-card-soft kids-muted">No child devices paired yet.</div>
                    ) : (
                      status.devices.map(dev => (
                        <div className="kids-panel-row" key={dev.id}>
                          <Monitor size={20} className="kids-accent-icon" />
                          <div className="kids-panel-identity">
                            <strong>{dev.deviceLabel}</strong>
                            <span className="kids-meta">
                              {dev.kidNickname} · {dev.deviceKind === "paired" ? "Paired Child Device" : "Shared Family Device"}
                            </span>
                          </div>
                          <span className={`kids-pill ${dev.status === "paused" ? "kids-pill-warm" : ""}`}>
                            {dev.status === "paused" ? "Paused" : "Active"}
                          </span>
                          <button
                            type="button"
                            className="kids-btn"
                            onClick={() => void handleDeviceStatus(dev.id, dev.status === "paused" ? "active" : "paused")}
                          >
                            {dev.status === "paused" ? "Resume" : "Pause"}
                          </button>
                          <button
                            type="button"
                            className="kids-btn kids-btn-danger"
                            onClick={() => void handleDeviceStatus(dev.id, "revoked")}
                          >
                            Revoke
                          </button>
                        </div>
                      ))
                    )}
                  </section>
                </div>
              )}

              {tab === "coplay" && (
                <ParentCoPlayTab
                  activeCoPlayRooms={status.activeCoPlayRooms}
                  selectedKidId={selectedKidId}
                  breadcrumbs={breadcrumbs}
                  availableGames={availableCoPlayGames}
                  gamesLoading={gamesLoading}
                  crumbGameSlug={crumbGameSlug}
                  setCrumbGameSlug={setCrumbGameSlug}
                  crumbKind={crumbKind}
                  setCrumbKind={setCrumbKind}
                  crumbText={crumbText}
                  setCrumbText={setCrumbText}
                  crumbIcon={crumbIcon}
                  setCrumbIcon={setCrumbIcon}
                  crumbBusy={crumbBusy}
                  onCreateBreadcrumb={handleCreateBreadcrumb}
                  onDeleteBreadcrumb={handleDeleteBreadcrumb}
                  onNotice={setNotice}
                  onError={setError}
                />
              )}

              {tab === "privacy" && (
                <ParentPrivacyTab
                  status={status}
                  onExportKid={handleExportKid}
                  onRequestDeleteKid={setDeleteTarget}
                />
              )}
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Kid Profile Modal */}
      {showAddKid && (
        <div className="kids-modal-backdrop" role="dialog" aria-modal="true" aria-label={editingKid ? "Edit Kid Profile" : "Add Kid Profile"}>
          <div className="kids-modal kids-modal-scroll kids-stack">
            <div className="kids-row-between">
              <h2>{editingKid ? `Edit ${editingKid.nickname}` : "New Child Profile"}</h2>
              <button type="button" className="kids-btn kids-btn-sm" aria-label="Close" onClick={() => setShowAddKid(false)}>
                <X size={16} />
              </button>
            </div>
            <form className="kids-stack" onSubmit={e => void handleSaveKid(e)}>
              <div className="kids-field">
                <label htmlFor="kid-nickname">Nickname (not their full name, email, or birthdate)</label>
                <input
                  id="kid-nickname"
                  className="kids-input"
                  value={kidNickname}
                  onChange={e => setKidNickname(e.target.value)}
                  maxLength={24}
                  placeholder="e.g. Maya or Captain Sprout"
                  required
                />
              </div>

              <div className="kids-field">
                <label>Avatar</label>
                <div className="kids-icon-grid">
                  {AVATAR_LIST.map(av => (
                    <button
                      key={av}
                      type="button"
                      className={`kids-icon-tile ${kidAvatar === av ? "is-selected" : ""}`}
                      onClick={() => setKidAvatar(av)}
                    >
                      <KidAvatarBadge avatarId={av} size={38} />
                      <span>{AVATAR_META[av].label.split(" ").pop()}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="kids-grid kids-grid-2">
                <div className="kids-field">
                  <label htmlFor="kid-ageband">Age Group</label>
                  <select
                    id="kid-ageband"
                    className="kids-select"
                    value={kidAgeBand}
                    onChange={e => setKidAgeBand(e.target.value as KidAgeBand)}
                  >
                    {AGE_BANDS.map(b => (
                      <option key={b.id} value={b.id}>{b.label}</option>
                    ))}
                  </select>
                </div>
                <div className="kids-field">
                  <label htmlFor="kid-budget">Daily Play Limit: {kidBudget} min</label>
                  <input
                    id="kid-budget"
                    type="range"
                    min={5}
                    max={120}
                    step={5}
                    value={kidBudget}
                    onChange={e => setKidBudget(Number(e.target.value))}
                  />
                </div>
              </div>

              <label className="kids-check">
                <input type="checkbox" checked={kidWindDown} onChange={e => setKidWindDown(e.target.checked)} />
                <span>Turn on Bedtime Wind-Down (Golden Hour 3 minutes before the daily limit, Twilight at 1 minute, then a calm Tuck-In)</span>
              </label>

              <div className="kids-card-soft kids-stack" style={{ gap: 10 }}>
                <strong>Sensors (Off by Default, Processed Only on the Device)</strong>
                <label className="kids-check">
                  <input type="checkbox" checked={kidMic} onChange={e => setKidMic(e.target.checked)} />
                  <span>Allow Microphone (games react to voice and breath; audio stays in the browser and is never uploaded)</span>
                </label>
                <label className="kids-check">
                  <input type="checkbox" checked={kidVision} onChange={e => setKidVision(e.target.checked)} />
                  <span>Allow Camera (games react to objects and poses; video stays in the browser and is never uploaded)</span>
                </label>
                <label className="kids-check">
                  <input type="checkbox" checked={kidMotion} onChange={e => setKidMotion(e.target.checked)} />
                  <span>Allow Motion Sensors (tilt controls on tablets)</span>
                </label>
              </div>

              <div className="kids-card-soft kids-stack kids-stack-tight">
                <div className="kids-row-between">
                  <strong>Optional 3-Picture Passcode</strong>
                  {editingKid?.hasPasscode && (
                    <button
                      type="button"
                      className="kids-btn kids-btn-sm"
                      onClick={() => {
                        setKidPasscode([]);
                        setClearPasscode(true);
                      }}
                    >
                      Remove Passcode
                    </button>
                  )}
                </div>
                <div className="kids-slot-strip">
                  {[0, 1, 2].map(i => (
                    <div key={i} className={`kids-slot ${kidPasscode[i] ? "is-filled" : ""}`}>
                      {kidPasscode[i] ? <KidSymbolIcon iconId={kidPasscode[i]} size={26} /> : i + 1}
                    </div>
                  ))}
                </div>
                <div className="kids-icon-grid">
                  {PASSCODE_ICONS.map(ic => (
                    <button key={ic} type="button" className="kids-icon-tile" onClick={() => togglePasscodeIcon(ic)}>
                      <KidSymbolIcon iconId={ic} size={24} />
                      <span>{SYMBOL_META[ic]?.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="kids-row">
                <button type="submit" className="kids-btn kids-btn-primary" disabled={kidSaving}>
                  {kidSaving ? "Saving..." : editingKid ? "Save Changes" : "Create Kid Profile"}
                </button>
                <button type="button" className="kids-btn" onClick={() => setShowAddKid(false)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* COPPA Permanent Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="kids-modal-backdrop" role="dialog" aria-modal="true" aria-label="Permanently delete child data">
          <div className="kids-modal kids-stack">
            <h2>Permanently Delete {deleteTarget.nickname}&apos;s Data?</h2>
            <p className="kids-muted">
              This deletes {deleteTarget.nickname}&apos;s profile, paired device sessions, cloud saves, growth history,
              Field Comic panels and your notes and clues. You can&apos;t undo this.
            </p>
            <div className="kids-stack" style={{ gap: 10 }}>
              <button
                type="button"
                className="kids-btn kids-btn-danger"
                disabled={deleteBusy}
                onClick={() => void handleDownloadAndDeleteKid(true)}
              >
                <DownloadSimple size={16} />
                {deleteBusy ? "Deleting..." : "Download JSON & Permanently Delete"}
              </button>
              <button
                type="button"
                className="kids-btn"
                disabled={deleteBusy}
                onClick={() => void handleDownloadAndDeleteKid(false)}
              >
                Delete Without Downloading
              </button>
              <button type="button" className="kids-btn" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
