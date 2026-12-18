import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useApp, usePerson } from "../app/state";
import { ServiceError } from "../domain/models";
import { ProfilePhotoField } from "../components/ProfilePhotoField";
import { PurchaseConfirmationBox, usePurchaseConfirmationState } from "../components/PurchaseConfirmation";
import { GlintEmpty, GlintLoader } from "./brand";
import { ControllerRemapper } from "./ControllerRemapper";
import {
  loadLocalControllerSettings,
  mergeControllerSettings,
  saveLocalControllerSettings,
  type GlintControllerSettings,
} from "./controller";
import { RefundRequest } from "./support";
import { authClient, request } from "../services/api";
import { foundryUrl, glintPath } from "../domain/origins";
import { dollars, glintApi } from "./api";
import { GlintError, useGlintResource } from "./GlintPages";
import { useGlintMe } from "./GlintApp";
import { useSignIn } from "./sign-in";

/** Updates the player's separate Glint display name and shared profile photo. */
const updateProfile = (patch: { name?: string; avatarMediaId?: string }) =>
  request<{ name: string; glintDisplayName?: string | null }>("/glint/profile", "PATCH", patch);

function ProfileForm() {
  const person = usePerson(), { refresh, toast } = useApp(), { me, reload } = useGlintMe();
  const glintProfile = me?.signedIn ? me.profile : null;
  const currentGlintName = glintProfile?.glintDisplayName || glintProfile?.name || person?.name || "";
  const foundryName = glintProfile?.foundryName || person?.name || "";
  const hasCustomGlintName = Boolean(glintProfile?.glintDisplayName);
  const [name, setName] = useState(currentGlintName), [error, setError] = useState(""), [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false);
  useEffect(() => setName(currentGlintName), [person?.id, currentGlintName]);
  if (!person || !me) return <GlintLoader label="Loading your profile…" />;
  const normalized = name.trim().replace(/\s+/g, " ");
  const unchanged = hasCustomGlintName && normalized === glintProfile?.glintDisplayName;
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
    <section className="glint-card glint-profile-form" id="profile" aria-label="Glint Display Name">
      <h2>Glint Display Name</h2>
      <p className="glint-muted">Your Glint display name appears across Glint, separate from your Foundry and Alloy name. Your profile photo is shared across all three.</p>
      <ProfilePhotoField
        profile={{ ...person, name: currentGlintName }}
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
        <label className="glint-field">
          <span>Glint display name</span>
          <input value={name} minLength={2} maxLength={40} required autoComplete="nickname" aria-invalid={!!error} onChange={event => { setName(event.target.value); setError(""); }} />
        </label>
        {foundryName && (
          <p className="glint-muted">
            {hasCustomGlintName
              ? `Separate from your Foundry and Alloy name (${foundryName}).`
              : `Using your Foundry and Alloy name (${foundryName}) until you save a separate Glint name.`}
          </p>
        )}
        {error && <p className="glint-form-error" role="alert">{error}</p>}
        <button type="submit" className="glint-button glint-button-accent" disabled={busy || uploading || normalized.length < 2 || unchanged}>Save Glint name</button>
      </form>
    </section>
  );
}

function ControllerSettingsCard() {
  const { toast } = useApp();
  const [settings, setSettings] = useState<GlintControllerSettings>(loadLocalControllerSettings);
  const [saving, setSaving] = useState(false);
  const saveTimerRef = useRef<number>(0);

  useEffect(() => {
    let alive = true;
    void glintApi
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

  const handleChange = (next: GlintControllerSettings) => {
    setSettings(next);
    saveLocalControllerSettings(next);
    window.clearTimeout(saveTimerRef.current);
    setSaving(true);
    saveTimerRef.current = window.setTimeout(() => {
      void glintApi
        .saveController(next)
        .catch(error => toast(error instanceof Error ? error.message : "Controller settings didn't save. Try again."))
        .finally(() => setSaving(false));
    }, 350);
  };

  return (
    <section className="glint-card" id="controller" aria-label="Controller">
      <h2>Controller</h2>
      <p className="glint-muted">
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

const longDate = (value: string) => new Date(value).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
/** Glint Pass status, renewal date, the card it bills, and cancelling or keeping it. */
function PassManagement() {
  const { account, toast } = useApp(), { reload } = useGlintMe();
  const pass = useGlintResource(() => glintApi.pass(), []);
  const [busy, setBusy] = useState(false);
  const [confirmResume, setConfirmResume] = useState(false);
  const confirmation = usePurchaseConfirmationState();
  if (pass.loading && !pass.value) return <GlintLoader label="Loading Player Pass…" />;
  if (pass.error || !pass.value) return <GlintError message={pass.error || "Player Pass couldn't load."} retry={pass.retry} />;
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
  const card = () => act(async () => window.location.assign((await glintApi.passCard()).url));
  return (
    <section className="glint-card" id="glint-pass" aria-label="Player Pass">
      <h2>Player Pass</h2>
      {"plan" in status && status.plan && status.active ? (
        <>
          {status.includedVia && (
            <p className="glint-muted">
              Included with your Foundry plan ({status.includedVia}). Your standalone renewal is managed automatically so you are never double-billed.
            </p>
          )}
          <p>
            <strong>Player Pass</strong>
            {status.amount != null && <> · <span className="glint-num">{dollars(status.amount)}</span> a {status.plan === "annual" ? "year" : "month"}</>}
          </p>
          {status.periodEnd && (
            <p className="glint-muted">{status.cancelAtPeriodEnd ? `Ends ${longDate(status.periodEnd)}. You keep unmetered free play until then.` : `Renews ${longDate(status.periodEnd)}.`}</p>
          )}
          {status.status === "past_due" && <p className="glint-form-error">Your last payment didn't go through. Update your card to keep Player Pass.</p>}
          <div className="glint-actions">
            <button type="button" className="glint-button" disabled={busy} onClick={card}>Change card</button>
            {status.cancelAtPeriodEnd ? (
              !confirmResume && (
                <button
                  type="button"
                  className="glint-button glint-button-accent"
                  disabled={busy}
                  onClick={() => {
                    confirmation.reset();
                    setConfirmResume(true);
                  }}
                >
                  Keep Player Pass
                </button>
              )
            ) : (
              <button type="button" className="glint-button" disabled={busy} onClick={() => act(() => glintApi.cancelPass(), "Player Pass will end at the end of this billing period.")}>Cancel Player Pass</button>
            )}
          </div>
          {status.cancelAtPeriodEnd && confirmResume && (
            <div className="glint-pass-confirm">
              <PurchaseConfirmationBox
                state={confirmation}
                variant="glint"
                itemTitle={`Player Pass (${status.plan === "annual" ? "Annual" : "Monthly"})`}
                priceLabel={
                  status.amount != null
                    ? `${dollars(status.amount)}/${status.plan === "annual" ? "year" : "month"} plus tax`
                    : `recurring ${status.plan}`
                }
                accountEmail={account?.email}
                recurring
                renewalLabel={`I agree to resume automatic billing${status.periodEnd ? ` after ${longDate(status.periodEnd)}` : ""} until I cancel in Account settings.`}
              />
              <div className="glint-actions">
                <button
                  type="button"
                  className="glint-button glint-button-accent"
                  disabled={busy || !confirmation.isReady({ recurring: true })}
                  onClick={() => {
                    const payload = confirmation.buildPayload({ recurring: true });
                    void act(
                      () =>
                        glintApi.resumePass({
                          intentAccepted: true,
                          renewalAccepted: true,
                          ...(payload.deviceFingerprint ? { deviceFingerprint: payload.deviceFingerprint } : {})
                        }),
                      "Player Pass will keep renewing."
                    );
                  }}
                >
                  Confirm Automatic Renewal
                </button>
                <button
                  type="button"
                  className="glint-button"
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
      ) : status.active && status.includedVia ? (
        <>
          <p>
            <strong>Player Pass</strong> · Included with Foundry
          </p>
          <p className="glint-muted">
            Unmetered play on every free Glint game, ad-free games and live streams, and live chat perks are included with your Foundry membership ({status.includedVia}). No separate Player Pass subscription is needed.
          </p>
          <div className="glint-actions">
            <a className="glint-button" href={foundryUrl("/workspace/billing")}>
              Manage Foundry Plan
            </a>
          </div>
        </>
      ) : (
        <>
          <p className="glint-muted">Hosting browser builds costs money. Player Pass covers server costs for unmetered free-game play, ad-free games and live streams, and live chat perks.</p>
          <Link className="glint-button glint-button-accent" to={glintPath("/glint-pass")}>See Player Pass</Link>
        </>
      )}
    </section>
  );
}

function Purchases() {
  const purchases = useGlintResource(() => glintApi.purchases(), []);
  if (purchases.loading && !purchases.value) return <GlintLoader label="Loading purchases…" />;
  if (purchases.error || !purchases.value) return <GlintError message={purchases.error || "Purchases couldn't load."} retry={purchases.retry} />;
  return (
    <section className="glint-card" id="purchases" aria-label="Purchases">
      <h2>Purchases</h2>
      {purchases.value.items.length ? (
        <ul className="glint-purchases">
          {purchases.value.items.map(order => (
            <li key={order.id}>
              <div className="glint-purchase-line">
                <span>{order.path ? <Link to={glintPath(order.path)}>{order.title}</Link> : order.title} <span className="glint-muted">· {longDate(order.paidAt || order.createdAt)}</span></span>
                <span>
                  <span className="glint-num">{dollars(order.total)}</span>
                  {order.state === "refunded" ? " · Refunded" : order.state === "partially-refunded" ? " · Partly refunded" : ""}
                  {order.receiptUrl && <> · <a href={order.receiptUrl} target="_blank" rel="noreferrer">Receipt</a></>}
                </span>
              </div>
              {order.total > 0 && order.state !== "refunded" && <RefundRequest order={order} onChange={purchases.retry} />}
            </li>
          ))}
        </ul>
      ) : (
        <p className="glint-muted">Games you buy on Glint show up here with their receipts.</p>
      )}
    </section>
  );
}

const ACCOUNT_SECTIONS = [
  ["controller", "Controller"],
  ["profile", "Glint Display Name"],
  ["glint-pass", "Player Pass"],
  ["purchases", "Purchases"],
  ["foundry-settings", "Foundry Account & Security"],
  ["sign-out", "Sign out"],
] as const;

/** Glint-local account preferences: Controller mapping, Glint Display Name, Glint Pass,
 * and game purchase receipts. Password, MFA/Passkeys, email alerts, and billing live in Foundry. */
export function GlintAccount() {
  const { account, toast } = useApp(), { reload } = useGlintMe(), signIn = useSignIn(), navigate = useNavigate();
  if (!account)
    return (
      <div className="glint-page">
        <GlintEmpty heading="h1" title="Account" action={<button type="button" className="glint-button glint-button-accent" onClick={signIn}>Sign In</button>}>
          <p>Sign in to manage your Glint settings.</p>
        </GlintEmpty>
      </div>
    );
  const signOut = async () => {
    try {
      await authClient.logout();
      reload();
      navigate(glintPath("/"));
    } catch {
      toast("You couldn't be signed out. Try again.");
    }
  };
  return (
    <div className="glint-page glint-account-page">
      <header className="glint-page-head">
        <h1>Glint Settings</h1>
        <p className="glint-muted">{account.email}</p>
      </header>
      <div className="glint-index-layout">
        <nav className="glint-index-nav" aria-label="Account sections">
          {ACCOUNT_SECTIONS.map(([id, label]) => (
            <a key={id} href={`#${id}`}>
              {label}
            </a>
          ))}
        </nav>
        <div className="glint-account-sections">
          <ControllerSettingsCard />
          <ProfileForm />
          <PassManagement />
          <Purchases />
          <section className="glint-card" id="foundry-settings" aria-label="Foundry Account and Security">
            <h2>Account, Password, Security &amp; Notifications</h2>
            <p className="glint-muted">
              Password changes, two-step verification, passkeys, identity verification, email alerts, and billing are managed in one place on Foundry.
            </p>
            <div className="glint-actions">
              <a className="glint-button glint-button-accent" href={foundryUrl("/workspace/settings")}>
                Open Foundry Settings
              </a>
              <a className="glint-button" href={foundryUrl("/workspace/security")}>
                Password &amp; Security
              </a>
              <a className="glint-button" href={foundryUrl("/workspace/billing")}>
                Billing &amp; Plan
              </a>
              <a className="glint-button" href={foundryUrl("/workspace/testing")}>
                My Tests
              </a>
            </div>
          </section>
          <section className="glint-card" id="sign-out" aria-label="Sign out">
            <h2>Sign out</h2>
            <p className="glint-muted">Signs you out on this browser.</p>
            <button type="button" className="glint-button" onClick={signOut}>Sign Out</button>
          </section>
        </div>
      </div>
    </div>
  );
}
