import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useApp, usePerson } from "../app/state";
import { ServiceError } from "../domain/models";
import { ProfilePhotoField } from "../components/ProfilePhotoField";
import { PurchaseConfirmationBox, usePurchaseConfirmationState } from "../components/PurchaseConfirmation";
import { PlayEmpty, PlayLoader } from "./brand";
import { ControllerRemapper } from "./ControllerRemapper";
import {
  loadLocalControllerSettings,
  mergeControllerSettings,
  saveLocalControllerSettings,
  type PlayControllerSettings,
} from "./controller";
import { RefundRequest } from "./support";
import { authClient, request } from "../services/api";
import { playPath } from "../domain/origins";
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_REQUIREMENTS_MESSAGE,
  passwordRequirementsError
} from "../domain/password";
import { dollars, playApi } from "./api";
import { PlayError, usePlayResource } from "./PlayPages";
import { usePlayMe, useSignIn } from "./PlayApp";

const SecurityControls = lazy(() => import("../pages/Security").then(module => ({ default: module.SecurityControls })));
/** Updates the player's separate Play display name and shared profile photo. */
const updateProfile = (patch: { name?: string; avatarMediaId?: string }) =>
  request<{ name: string; playDisplayName?: string | null }>("/play/profile", "PATCH", patch);

function ProfileForm() {
  const person = usePerson(), { refresh, toast } = useApp(), { me, reload } = usePlayMe();
  const playProfile = me?.signedIn ? me.profile : null;
  const currentPlayName = playProfile?.playDisplayName || playProfile?.name || person?.name || "";
  const foundryName = playProfile?.foundryName || person?.name || "";
  const hasCustomPlayName = Boolean(playProfile?.playDisplayName);
  const [name, setName] = useState(currentPlayName), [error, setError] = useState(""), [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false);
  useEffect(() => setName(currentPlayName), [person?.id, currentPlayName]);
  if (!person || !me) return <PlayLoader label="Loading your profile…" />;
  const normalized = name.trim().replace(/\s+/g, " ");
  const unchanged = hasCustomPlayName && normalized === playProfile?.playDisplayName;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (unchanged) return;
    setBusy(true);
    setError("");
    try {
      await updateProfile({ name: normalized });
      setName(normalized);
      reload();
      toast("Your Glint display name was saved.");
    } catch (failure) {
      setError(failure instanceof ServiceError && failure.fields.name ? failure.fields.name : failure instanceof Error ? failure.message : "Your Glint display name didn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="play-card play-profile-form" id="profile" aria-label="Profile">
      <h2>Profile</h2>
      <p className="play-muted">Your Glint display name appears across Glint, separate from your Foundry and Alloy name. Your profile photo is shared across Glint, Foundry, and Alloy.</p>
      <ProfilePhotoField
        profile={{ ...person, name: currentPlayName }}
        actionLabel="Change Photo"
        removeLabel="Remove"
        disabled={busy}
        onUploading={setUploading}
        onChange={id => {
          setBusy(true);
          updateProfile({ avatarMediaId: id || "" })
            .then(async () => {
              await refresh();
              reload();
              toast(id ? "Your photo was saved." : "Your photo was removed.");
            }, failure => toast(failure instanceof Error ? failure.message : "Your photo didn't save. Try again."))
            .finally(() => setBusy(false));
        }}
      />
      <form onSubmit={submit} noValidate>
        <label className="play-field">
          <span>Glint display name</span>
          <input value={name} minLength={2} maxLength={40} required autoComplete="nickname" aria-invalid={!!error} onChange={event => { setName(event.target.value); setError(""); }} />
        </label>
        {foundryName && (
          <p className="play-muted">
            {hasCustomPlayName
              ? `Separate from your Foundry and Alloy name (${foundryName}).`
              : `Using your Foundry and Alloy name (${foundryName}) until you save a separate Glint name.`}
          </p>
        )}
        {error && <p className="play-form-error" role="alert">{error}</p>}
        <button type="submit" className="play-button play-button-accent" disabled={busy || uploading || normalized.length < 2 || unchanged}>Save Glint name</button>
      </form>
    </section>
  );
}

function ControllerSettingsCard() {
  const { toast } = useApp();
  const [settings, setSettings] = useState<PlayControllerSettings>(loadLocalControllerSettings);
  const [saving, setSaving] = useState(false);
  const saveTimerRef = useRef<number>(0);

  useEffect(() => {
    let alive = true;
    void playApi
      .controller()
      .then(res => {
        if (!alive) return;
        const merged = mergeControllerSettings(loadLocalControllerSettings(), res.settings);
        setSettings(merged);
        saveLocalControllerSettings(merged);
      })
      .catch(() => {});
    return () => {
      alive = false;
      window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const handleChange = (next: PlayControllerSettings) => {
    setSettings(next);
    saveLocalControllerSettings(next);
    window.clearTimeout(saveTimerRef.current);
    setSaving(true);
    saveTimerRef.current = window.setTimeout(() => {
      void playApi
        .saveController(next)
        .catch(error => toast(error instanceof Error ? error.message : "Controller settings didn't save. Try again."))
        .finally(() => setSaving(false));
    }, 350);
  };

  return (
    <section className="play-card" id="controller" aria-label="Controller">
      <h2>Controller</h2>
      <p className="play-muted">
        Set your button prompts and controller mappings for all games on Glint.
      </p>
      <ControllerRemapper
        mode="account"
        settings={settings}
        saving={saving}
        signedIn
        onChange={handleChange}
      />
    </section>
  );
}

function PasswordForm() {
  const { account, toast } = useApp();
  const [current, setCurrent] = useState(""), [next, setNext] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const passwordError = passwordRequirementsError(next);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await authClient.password(current, next);
      setCurrent("");
      setNext("");
      toast("Your password was changed.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Your password didn't change. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="play-card" id="password" onSubmit={submit} aria-label="Password">
      <h2>Password</h2>
      {account?.hasPassword && (
        <label className="play-field">
          <span>Current password</span>
          <input type="password" autoComplete="current-password" value={current} onChange={event => setCurrent(event.target.value)} required />
        </label>
      )}
      <label className="play-field">
        <span>{account?.hasPassword ? "New password" : "Choose a password"}</span>
        <input
          type="password"
          autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH}
          maxLength={PASSWORD_MAX_LENGTH}
          value={next}
          onChange={event => {
            setNext(event.target.value);
            if (error) setError("");
          }}
          required
        />
        <small className="play-muted">{PASSWORD_REQUIREMENTS_MESSAGE}</small>
      </label>
      {error && <p className="play-form-error" role="alert">{error}</p>}
      <button type="submit" className="play-button play-button-accent" disabled={busy}>{account?.hasPassword ? "Change password" : "Set password"}</button>
    </form>
  );
}

function EmailSettings() {
  const { toast } = useApp();
  const preferences = usePlayResource(() => playApi.preferences(), []);
  if (preferences.loading && !preferences.value) return <PlayLoader label="Loading email settings…" />;
  if (preferences.error || !preferences.value) return <PlayError message={preferences.error || "Email settings couldn't load."} retry={preferences.retry} />;
  const { email, labels } = preferences.value;
  const toggle = async (kind: string, on: boolean) => {
    try {
      preferences.set(await playApi.savePreferences({ [kind]: on }));
    } catch (error) {
      toast(error instanceof Error ? error.message : "Your setting didn't save. Try again.");
    }
  };
  return (
    <section className="play-card" id="notifications" aria-label="Email notifications">
      <h2>Email notifications</h2>
      <p className="play-muted">You always see these in Notifications. Choose which ones are also emailed.</p>
      {Object.keys(labels).map(kind => (
        <label key={kind} className="play-check">
          <input type="checkbox" checked={!!email[kind]} onChange={event => toggle(kind, event.target.checked)} />
          <span>{labels[kind]}</span>
        </label>
      ))}
    </section>
  );
}

const longDate = (value: string) => new Date(value).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
/** Glint Pass status, renewal date, the card it bills, and cancelling or keeping it. */
function PassManagement() {
  const { account, toast } = useApp(), { reload } = usePlayMe();
  const pass = usePlayResource(() => playApi.pass(), []);
  const [busy, setBusy] = useState(false);
  const [confirmResume, setConfirmResume] = useState(false);
  const confirmation = usePurchaseConfirmationState();
  if (pass.loading && !pass.value) return <PlayLoader label="Loading Glint Pass…" />;
  if (pass.error || !pass.value) return <PlayError message={pass.error || "Glint Pass couldn't load."} retry={pass.retry} />;
  const { status } = pass.value;
  const act = async (work: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try {
      await work();
      setConfirmResume(false);
      confirmation.reset();
      pass.retry();
      reload();
      if (done) toast(done);
    } catch (error) {
      toast(error instanceof Error ? error.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const card = () => act(async () => window.location.assign((await playApi.passCard()).url));
  return (
    <section className="play-card" id="play-pass" aria-label="Glint Pass">
      <h2>Glint Pass</h2>
      {"plan" in status && status.active ? (
        <>
          <p>
            <strong>Glint Pass</strong>
            {status.amount !== null && <> · <span className="play-num">{dollars(status.amount)}</span> a {status.plan === "annual" ? "year" : "month"}</>}
          </p>
          <p className="play-muted">{status.cancelAtPeriodEnd ? `Ends ${longDate(status.periodEnd)}. You keep unlimited free games until then.` : `Renews ${longDate(status.periodEnd)}.`}</p>
          {status.status === "past_due" && <p className="play-form-error">Your last payment didn't go through. Update your card to keep Glint Pass.</p>}
          <div className="play-actions">
            <button type="button" className="play-button play-button-lavender" disabled={busy} onClick={card}>Change card</button>
            {status.cancelAtPeriodEnd ? (
              !confirmResume && (
                <button
                  type="button"
                  className="play-button play-button-accent"
                  disabled={busy}
                  onClick={() => {
                    confirmation.reset();
                    setConfirmResume(true);
                  }}
                >
                  Keep Glint Pass
                </button>
              )
            ) : (
              <button type="button" className="play-button" disabled={busy} onClick={() => act(() => playApi.cancelPass(), "Glint Pass will end at the end of this billing period.")}>Cancel Glint Pass</button>
            )}
          </div>
          {status.cancelAtPeriodEnd && confirmResume && (
            <div className="play-pass-confirm">
              <PurchaseConfirmationBox
                state={confirmation}
                variant="play"
                itemTitle={`Glint Pass (${status.plan === "annual" ? "Annual" : "Monthly"})`}
                priceLabel={
                  status.amount !== null
                    ? `${dollars(status.amount)}/${status.plan === "annual" ? "year" : "month"} plus tax`
                    : `recurring ${status.plan}`
                }
                accountEmail={account?.email}
                recurring
                renewalLabel={`I agree to resume automatic billing after ${longDate(status.periodEnd)} until I cancel in Account settings.`}
              />
              <div className="play-actions">
                <button
                  type="button"
                  className="play-button play-button-accent"
                  disabled={busy || !confirmation.isReady({ recurring: true })}
                  onClick={() => {
                    const payload = confirmation.buildPayload({ recurring: true });
                    void act(
                      () =>
                        playApi.resumePass({
                          intentAccepted: true,
                          renewalAccepted: true,
                          ...(payload.deviceFingerprint ? { deviceFingerprint: payload.deviceFingerprint } : {})
                        }),
                      "Glint Pass will keep renewing."
                    );
                  }}
                >
                  Confirm Automatic Renewal
                </button>
                <button
                  type="button"
                  className="play-button"
                  disabled={busy}
                  onClick={() => {
                    setConfirmResume(false);
                    confirmation.reset();
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="play-muted">You don't have Glint Pass. It gives you unlimited time on every free game.</p>
          <Link className="play-button play-button-accent" to={playPath("/play-pass")}>See Glint Pass</Link>
        </>
      )}
    </section>
  );
}
function Purchases() {
  const purchases = usePlayResource(() => playApi.purchases(), []);
  if (purchases.loading && !purchases.value) return <PlayLoader label="Loading purchases…" />;
  if (purchases.error || !purchases.value) return <PlayError message={purchases.error || "Purchases couldn't load."} retry={purchases.retry} />;
  return (
    <section className="play-card" id="purchases" aria-label="Purchases">
      <h2>Purchases</h2>
      {purchases.value.items.length ? (
        <ul className="play-purchases">
          {purchases.value.items.map(order => (
            <li key={order.id}>
              <div className="play-purchase-line">
                <span>{order.path ? <Link to={playPath(order.path)}>{order.title}</Link> : order.title} <span className="play-muted">· {longDate(order.paidAt || order.createdAt)}</span></span>
                <span>
                  <span className="play-num">{dollars(order.total)}</span>
                  {order.state === "refunded" ? " · Refunded" : order.state === "partially-refunded" ? " · Partly refunded" : ""}
                  {order.receiptUrl && <> · <a href={order.receiptUrl} target="_blank" rel="noreferrer">Receipt</a></>}
                </span>
              </div>
              {order.total > 0 && order.state !== "refunded" && <RefundRequest order={order} onChange={purchases.retry} />}
            </li>
          ))}
        </ul>
      ) : (
        <p className="play-muted">Games you buy on Glint show up here with their receipts.</p>
      )}
    </section>
  );
}

const ACCOUNT_SECTIONS = [
  ["profile", "Profile"],
  ["controller", "Controller"],
  ["play-pass", "Glint Pass"],
  ["purchases", "Purchases"],
  ["password", "Password"],
  ["security", "Sign-in security"],
  ["notifications", "Email notifications"],
  ["sign-out", "Sign out"],
] as const;

/** The player's account on Play: separate Play display name, shared photo and sign-in security,
 * Play emails and sign-out. */
export function PlayAccount() {
  const { account, toast } = useApp(), { reload } = usePlayMe(), signIn = useSignIn(), navigate = useNavigate();
  if (!account)
    return (
      <div className="play-page">
        <PlayEmpty heading="h1" title="Account" action={<button type="button" className="play-button play-button-accent" onClick={signIn}>Sign In</button>}>
          <p>Sign in to manage your Glint account.</p>
        </PlayEmpty>
      </div>
    );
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
    <div className="play-page play-account-page">
      <header className="play-page-head">
        <h1>Account</h1>
        <p className="play-muted">{account.email}</p>
      </header>
      <div className="play-index-layout">
        <nav className="play-index-nav" aria-label="Account sections">
          {ACCOUNT_SECTIONS.map(([id, label]) => (
            <a key={id} href={`#${id}`}>
              {label}
            </a>
          ))}
        </nav>
        <div className="play-account-sections">
          <ProfileForm />
          <ControllerSettingsCard />
          <PassManagement />
          <Purchases />
          <PasswordForm />
          <section className="play-card play-security" id="security" aria-label="Sign-in security">
            <Suspense fallback={<PlayLoader label="Loading security settings…" />}>
              <SecurityControls />
            </Suspense>
          </section>
          <EmailSettings />
          <section className="play-card" id="sign-out" aria-label="Sign out">
            <h2>Sign out</h2>
            <p className="play-muted">Signs you out on this browser.</p>
            <button type="button" className="play-button play-button-lavender" onClick={signOut}>Sign Out</button>
          </section>
        </div>
      </div>
    </div>
  );
}
