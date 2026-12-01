import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import QRCode from "qrcode";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Clock,
  Compass,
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
  Sparkle,
  Sun,
  Trash,
  UsersThree,
  X,
} from "@/components/icons";
import { playPath } from "../../domain/origins";
import { useSignIn } from "../PlayApp";
import {
  kidsApi,
  type KidAgeBand,
  type KidParentDashboard,
  type KidProfileSummary,
  type ParentBreadcrumb,
  type ParentStatusResponse,
} from "./api";
import { ConstellationBloom } from "./ConstellationBloom";
import { AVATAR_META, KidAvatarBadge, KidSymbolIcon, SYMBOL_META } from "./KidsIcons";
import "./kids.css";

const AVATAR_LIST = Object.keys(AVATAR_META);
const PASSCODE_ICONS = ["rocket", "frog", "star", "cloud", "acorn", "whale", "kite", "lantern"];
const PAIR_ICONS = ["sun", "boat", "owl", "moon", "drum", "leaf", "star", "kite", "frog", "bell", "shell", "spark"];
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

export function ParentControlCenter() {
  const navigate = useNavigate();
  const signIn = useSignIn();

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
  const [crumbGameSlug, setCrumbGameSlug] = useState("whisper-compass");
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
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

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
      setNotice("Household Verifiable Parental Consent saved and Parent Gate PIN active.");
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
        setNotice(`Created Zero-PII Explorer profile for ${created.kid.nickname}.`);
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
          ? "Device disconnected immediately."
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
    if (!selectedKidId) return;
    setCrumbBusy(true);
    setError(null);
    try {
      await kidsApi.createBreadcrumb({
        kidId: selectedKidId,
        gameSlug: crumbGameSlug.trim() || "whisper-compass",
        clueKind: crumbKind,
        clueIcon: crumbIcon,
        clueText: crumbText,
      });
      setCrumbText("");
      const refreshed = await kidsApi.listParentBreadcrumbs(selectedKidId);
      setBreadcrumbs(refreshed.items);
      setNotice("Parent Breadcrumb tucked into their next session.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save Parent Breadcrumb.");
    } finally {
      setCrumbBusy(false);
    }
  };

  const handleDeleteBreadcrumb = async (id: string) => {
    try {
      await kidsApi.deleteBreadcrumb(id);
      setBreadcrumbs(prev => prev.filter(item => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove breadcrumb.");
    }
  };

  const handleExportKid = async (kid: KidProfileSummary) => {
    setError(null);
    try {
      const payload = await kidsApi.exportKidData(kid.id);
      triggerJsonDownload(`foundry-play-kids-${kid.nickname.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-data.json`, payload);
      setNotice(`Downloaded complete JSON archive for ${kid.nickname}.`);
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
          `foundry-play-kids-${deleteTarget.nickname.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-final-export.json`,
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
      <div className="kids-shell">
        <div className="kids-container">
          <div className="kids-card">Loading Parent Control Center...</div>
        </div>
      </div>
    );
  }

  if (signedOut) {
    return (
      <div className="kids-shell">
        <header className="kids-topbar">
          <Link className="kids-brand" to={playPath("/kids")}>
            <Sparkle size={20} color="#0f766e" />
            Foundry Play Kids
            <span className="kids-brand-badge">Parents</span>
          </Link>
          <Link className="kids-btn kids-btn-sm" to={playPath("/")}>
            <ArrowLeft size={15} /> Adult Foundry Play
          </Link>
        </header>
        <div className="kids-container">
          <div className="kids-hero">
            <p className="kids-eyebrow">Parent-Owned Household Graph</p>
            <h1>Sign In With Your Parent Foundry Account</h1>
            <p className="kids-muted">
              Kids sub-accounts live strictly inside a verified parent household with zero child emails, zero storefronts,
              and full COPPA 2026 transparency.
            </p>
            <div className="kids-row" style={{ marginTop: 18 }}>
              <button type="button" className="kids-btn kids-btn-primary" onClick={signIn}>
                Sign In as Parent
              </button>
              <Link className="kids-btn" to={playPath("/kids/pair")}>
                Pair a Child Device Instead
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="kids-shell">
      <header className="kids-topbar">
        <Link className="kids-brand" to={playPath("/kids")}>
          <Sparkle size={20} color="#0f766e" />
          Foundry Play Kids
          <span className="kids-brand-badge">Parent Control Center</span>
        </Link>
        <div className="kids-topbar-actions">
          {status?.kioskLocked ? (
            <Link className="kids-btn kids-btn-sm" to={playPath("/kids")}>
              <ArrowLeft size={14} /> Return to Kids Mode
            </Link>
          ) : (
            <>
              <Link className="kids-btn kids-btn-sm" to={playPath("/kids")}>
                <Play size={14} /> Open Kiosk Switcher
              </Link>
              <Link className="kids-btn kids-btn-sm" to={playPath("/")}>
                <ArrowLeft size={14} /> Adult Play
              </Link>
            </>
          )}
        </div>
      </header>

      <div className="kids-container">
        {error && <div className="kids-alert" style={{ marginBottom: 16 }}>{error}</div>}
        {notice && <div className="kids-notice" style={{ marginBottom: 16 }}>{notice}</div>}

        {/* Parent Gate lock screen when Kiosk Mode is active on this shared device */}
        {status?.kioskLocked ? (
          <div className="kids-card" style={{ maxWidth: 480, margin: "24px auto" }}>
            <div className="kids-row">
              <LockSimple size={22} color="#0f766e" />
              <h2>Unlock Parent Gate</h2>
            </div>
            <p className="kids-muted">
              Kids Mode is active on this device. Enter your Parent Gate PIN to manage settings, view insights, or exit Kids Mode.
            </p>
            <form className="kids-stack" onSubmit={e => void handleUnlockGate(e)} style={{ marginTop: 14 }}>
              <div className="kids-field">
                <label htmlFor="parent-gate-pin">Parent Gate PIN (4-8 digits)</label>
                <input
                  id="parent-gate-pin"
                  className="kids-input"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]{4,8}"
                  maxLength={8}
                  value={gatePin}
                  onChange={e => setGatePin(e.target.value.replace(/\D/g, ""))}
                  placeholder="Enter PIN"
                  required
                />
              </div>
              <div className="kids-row">
                <button type="submit" className="kids-btn kids-btn-primary" disabled={gateBusy}>
                  {gateBusy ? "Checking..." : "Unlock Parent Controls"}
                </button>
                <button type="button" className="kids-btn" onClick={() => navigate(playPath("/kids"))}>
                  Return to Kids Mode
                </button>
              </div>
            </form>
          </div>
        ) : !status?.configured ? (
          /* COPPA 2026 Verifiable Parental Consent + Parent Gate Setup */
          <div className="kids-stack">
            <div className="kids-hero">
              <p className="kids-eyebrow">COPPA 2026 Household Setup</p>
              <h1>Set Up Your Parent-Owned Kids Household</h1>
              <p className="kids-muted">
                Before creating any Zero-PII Kid Profile, confirm Verifiable Parental Consent, review our 8-point Kids Oath,
                and set a Parent Gate PIN that locks Kids Mode on shared family devices.
              </p>
              {status?.eligibility && (
                <div className="kids-row" style={{ marginTop: 12 }}>
                  <span className="kids-pill">
                    <ShieldCheck size={14} /> Verification signal:{" "}
                    {status.eligibility.hasVerifiedIdentity
                      ? "Verified Parent Identity"
                      : status.eligibility.hasVerifiedBilling
                        ? "Verified Billing Account"
                        : "Verified Adult Email + Parent Attestation"}
                  </span>
                </div>
              )}
            </div>

            <form className="kids-card kids-stack" onSubmit={e => void handleSetup(e)}>
              <h2>Verifiable Parental Consent &amp; Parent Gate</h2>
              <div className="kids-card-soft">
                <strong>{status?.retention.title}</strong>
                <p className="kids-muted" style={{ margin: "6px 0 0", fontSize: "0.9rem" }}>
                  {status?.retention.zeroPiiGuarantee} {status?.retention.retentionSchedule}
                </p>
              </div>

              <label className="kids-check">
                <input type="checkbox" checked={setupCoppa} onChange={e => setSetupCoppa(e.target.checked)} required />
                <span>
                  I am the parent or legal guardian, and I grant Verifiable Parental Consent for Foundry Play Kids to store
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

              <div className="kids-field" style={{ maxWidth: 320 }}>
                <label htmlFor="setup-pin">Create Parent Gate PIN (4-8 digits)</label>
                <input
                  id="setup-pin"
                  className="kids-input"
                  type="password"
                  inputMode="numeric"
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
                  {setupBusy ? "Saving Household..." : "Complete Parental Consent & Continue"}
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* Configured Parent Control Center */
          <>
            <div className="kids-row-between" style={{ marginBottom: 18 }}>
              <div className="kids-tabs" role="tablist" aria-label="Parent Control Center sections" style={{ marginBottom: 0 }}>
                <button type="button" role="tab" aria-selected={tab === "insights"} className={`kids-tab ${tab === "insights" ? "is-active" : ""}`} onClick={() => setTab("insights")}>
                  5-Layer Insights
                </button>
                <button type="button" role="tab" aria-selected={tab === "kids"} className={`kids-tab ${tab === "kids" ? "is-active" : ""}`} onClick={() => setTab("kids")}>
                  Kid Profiles ({status.kids.length})
                </button>
                <button type="button" role="tab" aria-selected={tab === "devices"} className={`kids-tab ${tab === "devices" ? "is-active" : ""}`} onClick={() => setTab("devices")}>
                  Pair &amp; Devices ({status.devices.length})
                </button>
                <button type="button" role="tab" aria-selected={tab === "coplay"} className={`kids-tab ${tab === "coplay" ? "is-active" : ""}`} onClick={() => setTab("coplay")}>
                  Co-Pilot &amp; Breadcrumbs
                </button>
                <button type="button" role="tab" aria-selected={tab === "privacy"} className={`kids-tab ${tab === "privacy" ? "is-active" : ""}`} onClick={() => setTab("privacy")}>
                  Kids Oath &amp; Privacy Vault
                </button>
              </div>
              <button type="button" className="kids-btn kids-btn-primary kids-btn-sm" onClick={openCreateKid}>
                <Plus size={15} /> Add Kid Profile
              </button>
            </div>

            {/* Child selector bar when multiple kids exist */}
            {status.kids.length > 0 && (tab === "insights" || tab === "coplay") && (
              <div className="kids-row" style={{ marginBottom: 18 }}>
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

            {/* TAB 1: 5-LAYER PLAY METRICS DASHBOARD */}
            {tab === "insights" && (
              status.kids.length === 0 ? (
                <div className="kids-hero">
                  <p className="kids-eyebrow">Step 1</p>
                  <h1>Create Your First Zero-PII Explorer Profile</h1>
                  <p className="kids-muted">
                    Add a nickname, pick a friendly mascot avatar, choose a developmental age band, and set a daily play budget.
                  </p>
                  <button type="button" className="kids-btn kids-btn-primary" style={{ marginTop: 12 }} onClick={openCreateKid}>
                    <Plus size={16} /> Create Kid Profile
                  </button>
                </div>
              ) : dashLoading || !dashboard ? (
                <div className="kids-card">Building developmental constellation and field notes...</div>
              ) : (
                <div className="kids-stack">
                  {/* Layer 5: Today's Field Note & Dinner-Table Transfer Feed */}
                  <section className="kids-card">
                    <div className="kids-row-between">
                      <div>
                        <p className="kids-eyebrow">Layer 5 · Dinner-Table Transfer Feed</p>
                        <h2>Today&apos;s Field Note: {dashboard.fieldNote.headline}</h2>
                      </div>
                      <div className="kids-row">
                        <span className="kids-pill">
                          <Clock size={14} /> {dashboard.fieldNote.activeMinutesToday}m active today
                        </span>
                        <span className={`kids-pill ${dashboard.fieldNote.tuckInCompletedToday ? "" : "kids-pill-muted"}`}>
                          <Sun size={14} /> Bedtime Sunset: {dashboard.fieldNote.tuckInCompletedToday ? "Completed" : "Waiting"}
                        </span>
                      </div>
                    </div>
                    <p style={{ marginTop: 10 }}>{dashboard.fieldNote.breakthroughMoment}</p>

                    {dashboard.fieldNote.comicPanels.length > 0 && (
                      <div style={{ marginTop: 14 }}>
                        <p className="kids-eyebrow" style={{ marginBottom: 8 }}>Auto-Captured Explorer&apos;s Field Comic</p>
                        <div className="kids-comic-strip">
                          {dashboard.fieldNote.comicPanels.map(p => (
                            <div className="kids-comic-panel" key={p.panelIndex}>
                              <img src={p.imageDataUrl} alt={p.caption} />
                              <div className="kids-comic-caption">{p.caption}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="kids-card-soft" style={{ marginTop: 16 }}>
                      <strong>Try at Dinner Tonight (2 Minutes, Zero Prep):</strong>
                      <ol style={{ margin: "8px 0 0", paddingLeft: 20 }}>
                        {dashboard.fieldNote.dinnerTablePrompts.map((prompt, i) => (
                          <li key={i} style={{ marginBottom: 6 }}>{prompt}</li>
                        ))}
                      </ol>
                    </div>
                  </section>

                  {/* Layer 1: Developmental Constellation (6-Petal Growth Bloom) */}
                  <section className="kids-card">
                    <p className="kids-eyebrow">Layer 1 · Developmental Constellation (Never a Report Card)</p>
                    <h2>Growth Bloom</h2>
                    <p className="kids-muted" style={{ marginBottom: 16 }}>
                      Tracks personal momentum from Emerging to Teaching Others across six developmental petals with zero peer percentiles or grades.
                    </p>
                    <ConstellationBloom petals={dashboard.constellation} />
                  </section>

                  {/* Layer 2 & Layer 3 */}
                  <div className="kids-grid kids-grid-2">
                    <section className="kids-card">
                      <p className="kids-eyebrow">Layer 2 · Thinking-Style Fingerprint</p>
                      <h3>How {dashboard.kid.nickname} Thinks</h3>
                      <div className="kids-stack" style={{ marginTop: 12 }}>
                        <div className="kids-card-soft">
                          <strong>Surprise Resilience</strong>
                          <p className="kids-muted" style={{ margin: "4px 0 0", fontSize: "0.88rem" }}>
                            {dashboard.thinkingStyle.surpriseResilience.summary}
                          </p>
                        </div>
                        <div className="kids-card-soft">
                          <strong>Pause-Before-Leap Trend</strong>
                          <p className="kids-muted" style={{ margin: "4px 0 0", fontSize: "0.88rem" }}>
                            {dashboard.thinkingStyle.pauseBeforeLeap.summary}
                          </p>
                        </div>
                        <div className="kids-card-soft">
                          <strong>Play Style: {dashboard.thinkingStyle.explorationVsExploitation.label}</strong>
                          <p className="kids-muted" style={{ margin: "4px 0 0", fontSize: "0.88rem" }}>
                            Exploration balance: {Math.round(dashboard.thinkingStyle.explorationVsExploitation.ratio * 100)}% inventive exploration.
                          </p>
                        </div>
                        {dashboard.thinkingStyle.curiosityMagnets.length > 0 && (
                          <div className="kids-row">
                            <span className="kids-muted" style={{ fontSize: "0.84rem" }}>Curiosity Magnets:</span>
                            {dashboard.thinkingStyle.curiosityMagnets.map(m => (
                              <span key={m.channel} className="kids-pill">{m.label}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    </section>

                    <div className="kids-stack">
                      <section className="kids-card">
                        <p className="kids-eyebrow">Layer 3 · Cross-Game ZPD Calibration</p>
                        <h3>Shared Skill DNA</h3>
                        <p className="kids-muted" style={{ fontSize: "0.88rem", marginBottom: 12 }}>
                          Automatically adapts upcoming Kids games into {dashboard.kid.nickname}&apos;s Zone of Proximal Development.
                        </p>
                        <div className="kids-row">
                          <span className="kids-pill">Subitizing up to {dashboard.skillHints.subitizingMax}</span>
                          <span className="kids-pill">Reading: {dashboard.skillHints.readingStage.replace(/_/g, " ")}</span>
                          <span className="kids-pill">Causal L{dashboard.skillHints.causalLevel}</span>
                          <span className="kids-pill">Executive L{dashboard.skillHints.inhibitionLevel}</span>
                          <span className="kids-pill">Empathy L{dashboard.skillHints.empathyLevel}</span>
                          <span className="kids-pill">Logic L{dashboard.skillHints.logicLevel}</span>
                        </div>
                      </section>

                      <section className="kids-card">
                        <p className="kids-eyebrow">Layer 4 · Healthy Screen-Time Rhythm</p>
                        <h3>Daily Balance &amp; Sunset Calmness</h3>
                        <div className="kids-grid kids-grid-2" style={{ marginTop: 12 }}>
                          <div className="kids-card-soft">
                            <strong>{dashboard.screenTimeRhythm.activeMinutesToday} / {dashboard.screenTimeRhythm.dailyBudgetMinutes}m</strong>
                            <div className="kids-muted" style={{ fontSize: "0.82rem" }}>Today&apos;s active budget</div>
                          </div>
                          <div className="kids-card-soft">
                            <strong>{dashboard.screenTimeRhythm.activeAgencyRatio}%</strong>
                            <div className="kids-muted" style={{ fontSize: "0.82rem" }}>Active-agency ratio (7d)</div>
                          </div>
                          <div className="kids-card-soft">
                            <strong>{dashboard.screenTimeRhythm.tuckInCompleted7d}</strong>
                            <div className="kids-muted" style={{ fontSize: "0.82rem" }}>Calm Sunset tuck-ins (7d)</div>
                          </div>
                          <div className="kids-card-soft">
                            <strong>{dashboard.screenTimeRhythm.coPlaySessions7d}</strong>
                            <div className="kids-muted" style={{ fontSize: "0.82rem" }}>Household Co-Play sessions</div>
                          </div>
                        </div>
                      </section>
                    </div>
                  </div>
                </div>
              )
            )}

            {/* TAB 2: KID PROFILES & SENSOR TOGGLES */}
            {tab === "kids" && (
              <div className="kids-grid kids-grid-2">
                {status.kids.map(kid => (
                  <div className="kids-card kids-stack" key={kid.id}>
                    <div className="kids-row-between">
                      <div className="kids-row">
                        <KidAvatarBadge avatarId={kid.avatarId} size={56} />
                        <div>
                          <h3>{kid.nickname}</h3>
                          <span className="kids-muted" style={{ fontSize: "0.86rem" }}>
                            Band {kid.ageBand} · {kid.dailyBudgetMinutes}m/day {kid.hasPasscode ? "· 3-Picture Passcode" : ""}
                          </span>
                        </div>
                      </div>
                      {kid.paused && <span className="kids-pill kids-pill-danger">Paused</span>}
                    </div>

                    <div className="kids-row">
                      <span className={`kids-pill ${kid.allowedSensors.localMicDSP ? "" : "kids-pill-muted"}`}>
                        <Microphone size={13} /> Local Mic DSP: {kid.allowedSensors.localMicDSP ? "On" : "Off"}
                      </span>
                      <span className={`kids-pill ${kid.allowedSensors.localVision ? "" : "kids-pill-muted"}`}>
                        <Eye size={13} /> Local Camera Vision: {kid.allowedSensors.localVision ? "On" : "Off"}
                      </span>
                      <span className={`kids-pill ${kid.bedtimeWindDownEnabled ? "" : "kids-pill-muted"}`}>
                        <Sun size={13} /> Bedtime Sunset: {kid.bedtimeWindDownEnabled ? "On" : "Off"}
                      </span>
                    </div>

                    <div className="kids-row">
                      <button type="button" className="kids-btn kids-btn-sm" onClick={() => openEditKid(kid)}>
                        Edit Settings
                      </button>
                      <button type="button" className="kids-btn kids-btn-sm" onClick={() => void handleTogglePauseKid(kid)}>
                        {kid.paused ? <Play size={14} /> : <Pause size={14} />}
                        {kid.paused ? "Resume" : "Pause"}
                      </button>
                      <button type="button" className="kids-btn kids-btn-sm" onClick={() => void handleExportKid(kid)}>
                        <DownloadSimple size={14} /> Export JSON
                      </button>
                      <button type="button" className="kids-btn kids-btn-danger kids-btn-sm" onClick={() => setDeleteTarget(kid)}>
                        <Trash size={14} /> Delete Data
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* TAB 3: MAGIC PAIR & ACTIVE DEVICES */}
            {tab === "devices" && (
              <div className="kids-grid kids-grid-2">
                <section className="kids-card kids-stack">
                  <div>
                    <p className="kids-eyebrow">Dedicated Child Tablet or Chromebook</p>
                    <h2>Generate 6-Icon Magic Pair Code</h2>
                    <p className="kids-muted" style={{ fontSize: "0.9rem" }}>
                      Binds a child&apos;s browser with a strictly scoped Kid Session Token. Zero adult sign-in, zero billing access, and 1-tap remote revoke.
                    </p>
                  </div>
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
                      {pairBusy ? "Generating..." : "Generate 6-Icon Pair Sequence"}
                    </button>
                  </form>

                  {pairResult && (
                    <div className="kids-card-soft kids-stack">
                      <strong>Pair code for {pairResult.kidNickname} (expires in 10 min)</strong>
                      <div className="kids-slot-strip" style={{ justifyContent: "flex-start" }}>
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
                        <div className="kids-stack" style={{ gap: 8 }}>
                          <span className="kids-muted" style={{ fontSize: "0.84rem" }}>
                            Open <code>/play/kids/pair</code> on the child&apos;s tablet and tap these 6 icons, or scan the QR code.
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
                            {copiedPair ? <Check size={14} /> : <Copy size={14} />}
                            {copiedPair ? "Pair Link Copied" : "Copy Pair Link"}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </section>

                <section className="kids-card kids-stack">
                  <div>
                    <p className="kids-eyebrow">Live Remote Controls</p>
                    <h2>Active Child Devices</h2>
                    <p className="kids-muted" style={{ fontSize: "0.9rem" }}>
                      Pause playtime or disconnect any paired tablet or family kiosk immediately in one tap.
                    </p>
                  </div>
                  {status.devices.length === 0 ? (
                    <div className="kids-card-soft kids-muted">No child devices paired yet.</div>
                  ) : (
                    status.devices.map(dev => (
                      <div className="kids-card-soft kids-row-between" key={dev.id}>
                        <div className="kids-row">
                          <Monitor size={20} color="#0f766e" />
                          <div>
                            <strong>{dev.deviceLabel}</strong>
                            <div className="kids-muted" style={{ fontSize: "0.82rem" }}>
                              {dev.kidNickname} · {dev.deviceKind === "paired" ? "Paired Child Device" : "Family Kiosk"}
                            </div>
                          </div>
                        </div>
                        <div className="kids-row">
                          <span className={`kids-pill ${dev.status === "paused" ? "kids-pill-warm" : ""}`}>
                            {dev.status === "paused" ? "Paused" : "Active"}
                          </span>
                          <button
                            type="button"
                            className="kids-btn kids-btn-sm"
                            onClick={() => void handleDeviceStatus(dev.id, dev.status === "paused" ? "active" : "paused")}
                          >
                            {dev.status === "paused" ? "Resume" : "Pause"}
                          </button>
                          <button
                            type="button"
                            className="kids-btn kids-btn-danger kids-btn-sm"
                            onClick={() => void handleDeviceStatus(dev.id, "revoked")}
                          >
                            Revoke
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </section>
              </div>
            )}

            {/* TAB 4: HOUSEHOLD CO-PILOT & ASYNC PARENT BREADCRUMBS */}
            {tab === "coplay" && (
              <div className="kids-grid kids-grid-2">
                <section className="kids-card kids-stack">
                  <div className="kids-row">
                    <UsersThree size={22} color="#0f766e" />
                    <div>
                      <p className="kids-eyebrow">Household-Only Asymmetric Co-Play</p>
                      <h2>Active Family Worlds</h2>
                    </div>
                  </div>
                  <p className="kids-muted" style={{ fontSize: "0.9rem" }}>
                    Co-Play rooms are strictly scoped to your household. Public matchmaking is hard-disabled.
                  </p>
                  {status.activeCoPlayRooms.length === 0 ? (
                    <div className="kids-card-soft kids-muted">
                      No active Co-Play rooms right now. When your child opens a Co-Play adventure, their room appears here for 1-tap Parent Co-Pilot drop-in.
                    </div>
                  ) : (
                    status.activeCoPlayRooms.map(room => (
                      <div className="kids-card-soft kids-row-between" key={room.code}>
                        <div>
                          <strong>{room.kidNickname || "Explorer"} in {room.slug}</strong>
                          <div className="kids-muted" style={{ fontSize: "0.82rem" }}>Room {room.code} · {room.playerCount}/{room.maxPlayers} connected</div>
                        </div>
                        <button
                          type="button"
                          className="kids-btn kids-btn-primary kids-btn-sm"
                          onClick={async () => {
                            try {
                              await kidsApi.parentJoinCoPlayRoom(room.slug, room.code);
                              setNotice(`Joined ${room.kidNickname || "your child"}'s Co-Play room (${room.code}) as Parent Co-Pilot!`);
                            } catch (err) {
                              setError(err instanceof Error ? err.message : "Could not join Co-Play room.");
                            }
                          }}
                        >
                          <Compass size={14} /> Join Child&apos;s World
                        </button>
                      </div>
                    ))
                  )}
                </section>

                <section className="kids-card kids-stack">
                  <div>
                    <p className="kids-eyebrow">Async Joint Media Engagement</p>
                    <h2>Drop a Parent Breadcrumb</h2>
                    <p className="kids-muted" style={{ fontSize: "0.9rem" }}>
                      Leave a secret quest clue or cheerful note for your child&apos;s next adventure. Delivered in-world by their courier bird.
                    </p>
                  </div>
                  <form className="kids-stack" onSubmit={e => void handleCreateBreadcrumb(e)}>
                    <div className="kids-grid kids-grid-2">
                      <div className="kids-field">
                        <label htmlFor="crumb-slug">Game Slug</label>
                        <input
                          id="crumb-slug"
                          className="kids-input"
                          value={crumbGameSlug}
                          onChange={e => setCrumbGameSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                          required
                        />
                      </div>
                      <div className="kids-field">
                        <label htmlFor="crumb-kind">Clue Style</label>
                        <select
                          id="crumb-kind"
                          className="kids-select"
                          value={crumbKind}
                          onChange={e => setCrumbKind(e.target.value as typeof crumbKind)}
                        >
                          <option value="treasure">Treasure Clue</option>
                          <option value="riddle">Playful Riddle</option>
                          <option value="cheer">Cheer Postcard</option>
                          <option value="challenge">Family Challenge</option>
                        </select>
                      </div>
                    </div>
                    <div className="kids-field">
                      <label htmlFor="crumb-text">Secret Message (max 140 chars)</label>
                      <input
                        id="crumb-text"
                        className="kids-input"
                        maxLength={140}
                        value={crumbText}
                        onChange={e => setCrumbText(e.target.value)}
                        placeholder="e.g. Look behind the blue waterfall for a hidden shiny frog!"
                        required
                      />
                    </div>
                    <div className="kids-row">
                      {PAIR_ICONS.slice(0, 6).map(symbol => (
                        <button
                          key={symbol}
                          type="button"
                          className={crumbIcon === symbol ? "kids-btn kids-btn-sm kids-btn-primary" : "kids-btn kids-btn-sm"}
                          onClick={() => setCrumbIcon(symbol)}
                        >
                          <KidSymbolIcon iconId={symbol} size={18} />
                        </button>
                      ))}
                    </div>
                    <button type="submit" className="kids-btn kids-btn-primary" disabled={crumbBusy || !selectedKidId}>
                      {crumbBusy ? "Sending..." : "Save Parent Breadcrumb"}
                    </button>
                  </form>

                  {breadcrumbs.length > 0 && (
                    <div className="kids-stack" style={{ gap: 8 }}>
                      {breadcrumbs.map(b => (
                        <div className="kids-card-soft kids-row-between" key={b.id}>
                          <div className="kids-row">
                            <KidSymbolIcon iconId={b.clueIcon} size={22} />
                            <div>
                              <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>{b.clueText}</div>
                              <div className="kids-muted" style={{ fontSize: "0.78rem" }}>
                                {b.gameSlug} · {b.deliveredAt ? "Delivered" : "Waiting for next session"}
                              </div>
                            </div>
                          </div>
                          <button type="button" className="kids-btn kids-btn-sm" aria-label="Remove breadcrumb" onClick={() => void handleDeleteBreadcrumb(b.id)}>
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* TAB 5: FOUNDRY PLAY KIDS OATH & COPPA 2026 VAULT */}
            {tab === "privacy" && (
              <div className="kids-stack">
                <section className="kids-card">
                  <p className="kids-eyebrow">Anti-Dark-Pattern Constitution</p>
                  <h2>The Foundry Play Kids Oath</h2>
                  <div className="kids-oath-list" style={{ marginTop: 14 }}>
                    {status.oath.map(item => (
                      <div className="kids-oath-item" key={item.number}>
                        <div style={{ marginBottom: 6 }}>
                          <span className="kids-oath-num">{item.number}</span>
                          <strong>{item.title}</strong>
                        </div>
                        <p className="kids-muted" style={{ margin: 0, fontSize: "0.86rem" }}>{item.summary}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="kids-card kids-stack">
                  <div className="kids-row">
                    <BookOpen size={20} color="#0f766e" />
                    <h2>{status.retention.title}</h2>
                  </div>
                  <p style={{ margin: 0 }}>{status.retention.zeroPiiGuarantee}</p>
                  <p style={{ margin: 0 }}>{status.retention.firstPartyOnly}</p>
                  <p style={{ margin: 0 }}>{status.retention.edgeSensorGuarantee}</p>
                  <p style={{ margin: 0 }}><strong>Retention Schedule:</strong> {status.retention.retentionSchedule}</p>
                  {status.vpc && (
                    <div className="kids-row">
                      <span className="kids-pill">
                        <ShieldCheck size={14} /> VPC Verified ({status.vpc.method.replace(/_/g, " ")}) · Policy v{status.vpc.coppaNoticeVersion}
                      </span>
                    </div>
                  )}
                  {status.kids.length > 0 && (
                    <div className="kids-stack" style={{ gap: 10 }}>
                      <strong>Per-Child COPPA Data Controls</strong>
                      {status.kids.map(k => (
                        <div className="kids-card-soft kids-row-between" key={k.id}>
                          <div className="kids-row">
                            <KidAvatarBadge avatarId={k.avatarId} size={36} />
                            <strong>{k.nickname}</strong>
                          </div>
                          <div className="kids-row">
                            <button type="button" className="kids-btn kids-btn-sm" onClick={() => void handleExportKid(k)}>
                              <DownloadSimple size={14} /> Download Child Data
                            </button>
                            <button type="button" className="kids-btn kids-btn-danger kids-btn-sm" onClick={() => setDeleteTarget(k)}>
                              <Trash size={14} /> Download &amp; Permanently Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </div>

      {/* Add / Edit Kid Profile Modal */}
      {showAddKid && (
        <div className="kids-modal-backdrop" role="dialog" aria-modal="true" aria-label={editingKid ? "Edit Kid Profile" : "Add Kid Profile"}>
          <div className="kids-modal" style={{ maxHeight: "90vh", overflowY: "auto" }}>
            <div className="kids-row-between" style={{ marginBottom: 14 }}>
              <h2>{editingKid ? `Edit ${editingKid.nickname}` : "New Zero-PII Kid Profile"}</h2>
              <button type="button" className="kids-btn kids-btn-sm" aria-label="Close" onClick={() => setShowAddKid(false)}>
                <X size={16} />
              </button>
            </div>
            <form className="kids-stack" onSubmit={e => void handleSaveKid(e)}>
              <div className="kids-field">
                <label htmlFor="kid-nickname">Playful Nickname (no real full name, email, or birthdate)</label>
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
                  <label htmlFor="kid-ageband">Developmental Band</label>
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
                  <label htmlFor="kid-budget">Daily Play Budget: {kidBudget} min</label>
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
                <span>Enable Bedtime Sunset Wind-Down (Golden Hour at T-3:00, Twilight at T-1:00, calm Tuck-In at 0:00)</span>
              </label>

              <div className="kids-card-soft kids-stack" style={{ gap: 10 }}>
                <strong>100% On-Device Edge Sensors (Off by Default)</strong>
                <label className="kids-check">
                  <input type="checkbox" checked={kidMic} onChange={e => setKidMic(e.target.checked)} />
                  <span>Allow Local Microphone DSP (vowel/breath physics in browser RAM, zero cloud audio)</span>
                </label>
                <label className="kids-check">
                  <input type="checkbox" checked={kidVision} onChange={e => setKidVision(e.target.checked)} />
                  <span>Allow Local Camera Vision (object/pose portals in browser RAM, zero video uploads)</span>
                </label>
                <label className="kids-check">
                  <input type="checkbox" checked={kidMotion} onChange={e => setKidMotion(e.target.checked)} />
                  <span>Allow Local Motion Sensors (device tilt on tablets)</span>
                </label>
              </div>

              <div className="kids-card-soft kids-stack" style={{ gap: 8 }}>
                <div className="kids-row-between">
                  <strong>Optional 3-Picture Kiosk Passcode</strong>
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
                <div className="kids-slot-strip" style={{ margin: "4px 0" }}>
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
              This permanently deletes {deleteTarget.nickname}&apos;s profile, paired device sessions, cloud saves,
              developmental constellation history, Field Comic panels, and Parent Breadcrumbs. This cannot be undone.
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
