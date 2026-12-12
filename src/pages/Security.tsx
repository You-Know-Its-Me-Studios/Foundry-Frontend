import { AccountPage } from "../app/AccountLayout";
import { Check, Copy, DownloadSimple } from "@/components/icons";
import "./foundry-workspace.css";
import "./foundry-settings.css";
import {
  authenticationPath,
  authenticationResultDestination,
  safeApplicationDestination
} from "../domain/application";
import { AuthenticationFrame } from "../components/AuthenticationFrame";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link, Navigate, useNavigate } from "../components/ApplicationNavigation";
import QRCode from "qrcode";
import { useApp } from "../app/state";
import { PageHead } from "../components/ui/core";
import { ErrorBox } from "../components/ui/errors";
import { Field } from "../components/ui/field";
import {
  authClient,
  type MfaEnrollment,
  type MfaStatus,
  type PasskeyStatus
} from "../services/api";
import { SectionLoader } from "../components/loading/Loaders";
import { supportContactEmail } from "../content/legal-contact";
import { FactorField } from "../components/ui/code-input";
import { VerificationCode, VerificationDialog } from "../components/ui/verification";
import { AccountIdentity } from "../components/AccountIdentity";
import { PasskeySettings } from "./SecurityPasskeys";
import "./security.css";

const actionTitle = {
  replace: "Replace Authenticator",
  recovery: "Regenerate Recovery Codes",
  disable: "Disable MFA"
} as const;
const asError = (error: unknown) =>
  error instanceof Error ? error : new Error("This action could not be completed. Please retry.");

export function MfaChallenge() {
  const { mfaChallenge, data, refresh, application, account } = useApp();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error>();
  const [completed, setCompleted] = useState<string>();
  const lock = useRef(false);
  const returnTo = useRef(authenticationResultDestination(mfaChallenge?.next, application));
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    if (!mfaChallenge) return;
    returnTo.current = authenticationResultDestination(mfaChallenge.next, application);
    const remaining = Date.parse(mfaChallenge.expiresAt) - Date.now();
    setExpired(remaining <= 0);
    const timer = setTimeout(() => setExpired(true), Math.max(0, remaining));
    return () => clearTimeout(timer);
  }, [mfaChallenge, application]);
  if (data.session.profileId)
    return (
      <Navigate
        replace
        to={
          account && !account.emailVerified
            ? authenticationPath(
                "/verify-email",
                application,
                safeApplicationDestination(returnTo.current, application)
              )
            : returnTo.current
        }
      />
    );
  const finishSignIn = async (next: string) => {
    await authClient.session();
    await refresh();
    navigate(next, { replace: true });
  };
  const cancel = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await authClient.mfa.cancel();
      await refresh();
      navigate(authenticationPath("/sign-in", application, returnTo.current), { replace: true });
    } catch (e) {
      setError(asError(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <AuthenticationFrame>
      <div className="mfa-challenge">
        <PageHead variant="operational" title="Verify Your Sign-In" />
        {completed ? (
          <div className="panel form-stack">
            <p role="status">Your code was accepted.</p>
            <ErrorBox error={error} />
            <div className="actions">
              <button
                className="button"
                disabled={busy}
                onClick={() => {
                  if (lock.current) return;
                  lock.current = true;
                  setBusy(true);
                  setError(undefined);
                  void finishSignIn(completed)
                    .catch(e => setError(asError(e)))
                    .finally(() => {
                      lock.current = false;
                      setBusy(false);
                    });
                }}
              >
                {"Continue to Your Account"}
              </button>
            </div>
          </div>
        ) : !mfaChallenge || expired ? (
          <div className="panel form-stack">
            <p>Your sign-in request has expired. Sign in again to continue.</p>
            <ErrorBox error={error} />
            <div className="actions">
              <button className="button" disabled={busy} onClick={() => void cancel()}>
                {"Return to Sign In"}
              </button>
            </div>
          </div>
        ) : (
          <div className="panel">
            <VerificationCode
              title="Two-Factor Authentication"
              showTitle={false}
              description="Enter the 6-digit code from your authenticator app."
              kind="authenticator"
              recovery
              verifyLabel="Verify Sign-In"
              cancelLabel="Cancel Sign-In"
              busy={busy || undefined}
              error={error}
              onCancel={() => void cancel()}
              onVerify={async code => {
                const result = await authClient.mfa.challenge(code);
                returnTo.current = authenticationResultDestination(result.next, application);
                setCompleted(returnTo.current);
                // The code is spent; a failed session refresh offers Continue instead of a retry.
                await finishSignIn(returnTo.current).catch(e => setError(asError(e)));
              }}
            />
          </div>
        )}
      </div>
    </AuthenticationFrame>
  );
}

export function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState<Error>();
  const contents = [
    "Foundry Recovery Codes",
    "Each code can be used once. Keep these codes somewhere safe.",
    "",
    ...codes
  ].join("\n");
  return (
    <section className="panel form-stack security-recovery" aria-labelledby="recovery-heading">
      <h2 id="recovery-heading">Save Your Recovery Codes</h2>
      <p className="muted">
        Keep these somewhere safe and separate from your authenticator, and never share them. Each
        code works once. These codes will not be shown again.
      </p>
      <ul className="recovery-codes">
        {codes.map(code => (
          <li key={code}>
            <code>{code}</code>
          </li>
        ))}
      </ul>
      <ErrorBox error={error} />
      {message && <p role="status">{message}</p>}
      <div className="actions">
        <button
          type="button"
          className="button subtle small"
          onClick={() => {
            setError(undefined);
            void Promise.resolve()
              .then(() => navigator.clipboard.writeText(contents))
              .then(() => setMessage("Recovery codes copied."))
              .catch(() =>
                setError(
                  new Error("Could not copy the codes. Download them or copy them manually.")
                )
              );
          }}
        >
          <Copy size={18} />
          Copy Codes
        </button>
        <button
          type="button"
          className="button subtle small"
          onClick={() => {
            const url = URL.createObjectURL(
              new Blob([contents], { type: "text/plain;charset=utf-8" })
            );
            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = "foundry-recovery-codes.txt";
            anchor.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}
        >
          <DownloadSimple size={18} />
          Download Codes
        </button>
        <button type="button" className="button small" onClick={onDone}>
          I Have Saved These Codes
        </button>
      </div>
    </section>
  );
}

export function EnrollmentSetup({
  enrollment,
  busy,
  error,
  onConfirm,
  onCancel
}: {
  enrollment: MfaEnrollment;
  busy: boolean;
  error?: Error;
  onConfirm: (code: string) => void;
  onCancel: () => void;
}) {
  const [qr, setQr] = useState("");
  const [qrError, setQrError] = useState<Error>();
  const [code, setCode] = useState("");
  // A rejected code is cleared; the code boxes return focus to the first one.
  useEffect(() => {
    if (error) setCode("");
  }, [error]);
  const [expired, setExpired] = useState(Date.parse(enrollment.expiresAt) <= Date.now());
  useEffect(() => {
    let current = true;
    void QRCode.toDataURL(enrollment.uri, {
      width: 256,
      margin: 4,
      errorCorrectionLevel: "M"
    })
      .then(value => {
        if (current) setQr(value);
      })
      .catch(() => {
        if (current)
          setQrError(new Error("The QR code could not be displayed. Use the manual setup key."));
      });
    const timer = setTimeout(
      () => setExpired(true),
      Math.max(0, Date.parse(enrollment.expiresAt) - Date.now())
    );
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [enrollment]);
  return (
    <section className="panel form-stack security-enrollment">
      <h2>
        {enrollment.replacing ? "Set Up Your New Authenticator" : "Set Up Your Authenticator"}
      </h2>
      {expired ? (
        <>
          <p role="alert">This setup key has expired. Start setup again.</p>
          <ErrorBox error={error} />
          <div className="actions">
            <button className="button" type="button" disabled={busy} onClick={onCancel}>
              Return to Security
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="muted">
            Scan with Google Authenticator, Microsoft Authenticator, or another TOTP authenticator
            app.
          </p>
          {enrollment.replacing && (
            <p>Your current authenticator stays active until you confirm the new one.</p>
          )}
          <div className="authenticator-setup">
            {qr ? (
              <img
                className="authenticator-qr"
                src={qr}
                alt="Foundry authenticator setup QR code"
                width="256"
                height="256"
              />
            ) : (
              !qrError && <p className="authenticator-qr-pending">Preparing QR code…</p>
            )}
            <div className="authenticator-setup-fields">
              <ErrorBox error={qrError} />
              <Field label="Manual Setup Key">
                <input
                  className="authenticator-secret"
                  readOnly
                  value={enrollment.secret}
                  autoComplete="off"
                  spellCheck={false}
                  onFocus={e => e.target.select()}
                />
              </Field>
              <p className="small muted">Time-Based · Six Digits · 30 Seconds</p>
              <form
                className="form-stack"
                onSubmit={e => {
                  e.preventDefault();
                  if (!busy) onConfirm(code);
                }}
              >
                <FactorField
                  value={code}
                  onChange={setCode}
                  recovery={false}
                  disabled={busy}
                  onComplete={value => {
                    if (!busy) onConfirm(value);
                  }}
                />
                <ErrorBox error={error} />
                <div className="actions">
                  <button className="button" disabled={busy}>
                    {enrollment.replacing ? "Confirm New Authenticator" : "Enable MFA"}
                  </button>
                  <button
                    className="button subtle"
                    type="button"
                    disabled={busy}
                    onClick={onCancel}
                  >
                    Cancel Setup
                  </button>
                </div>
              </form>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

export function Security({
  embedded = false,
  showIdentity = true
}: {
  embedded?: boolean;
  showIdentity?: boolean;
}) {
  const { data } = useApp();
  return (
    <SecuritySettings
      key={data.session.profileId}
      framed={!embedded}
      singleColumn={false}
      showIdentity={showIdentity}
    />
  );
}
/** Two-step verification, recovery and passkeys on their own, for the account pages of Foundry
 * Glint and Alloy: the same account settings, without Foundry's account layout. */
export function SecurityControls({
  reauthReturnPath = "/workspace/security"
}: {
  reauthReturnPath?: Parameters<typeof authClient.reauthenticationURL>[1];
} = {}) {
  const { data } = useApp();
  return (
    <SecuritySettings
      key={data.session.profileId}
      framed={false}
      singleColumn
      showIdentity={false}
      reauthReturnPath={reauthReturnPath}
    />
  );
}

function SecuritySettings({
  framed = true,
  singleColumn = false,
  showIdentity = true,
  reauthReturnPath = "/workspace/security"
}: {
  framed?: boolean;
  singleColumn?: boolean;
  showIdentity?: boolean;
  reauthReturnPath?: Parameters<typeof authClient.reauthenticationURL>[1];
}) {
  const { account, refreshAccount, providers } = useApp();
  const [params] = useSearchParams();
  const [status, setStatus] = useState<MfaStatus>();
  // `null` when the passkeys could not be loaded; the rest of the page does not depend on them.
  const [passkeys, setPasskeys] = useState<PasskeyStatus | null>(null);
  const [error, setError] = useState<Error>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [emailDialog, setEmailDialog] = useState(true);
  const [emailConfirmationStarted, setEmailConfirmationStarted] = useState(false);
  const [action, setAction] = useState<"replace" | "recovery" | "disable">();
  const [enrollment, setEnrollment] = useState<MfaEnrollment>();
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>();
  const resumeAttempted = useRef(false);
  const locked = useRef(false),
    generation = useRef(0),
    mounted = useRef(true);
  const load = useCallback(async () => {
    const epoch = ++generation.current;
    const [value, keys] = await Promise.all([
      authClient.mfa.status(),
      authClient.passkeys.status().catch(() => null)
    ]);
    if (mounted.current && epoch === generation.current) {
      setStatus(value);
      setPasskeys(keys);
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    const statusGeneration = generation;

    const reload = () => {
      if (!locked.current)
        void load().catch(e => {
          if (mounted.current) setError(asError(e));
        });
    };
    reload();
    window.addEventListener("focus", reload);
    return () => {
      mounted.current = false;
      ++statusGeneration.current;
      window.removeEventListener("focus", reload);
    };
  }, [load]);
  const confirmationId = status?.emailConfirmation?.confirmationId;
  const confirmationExpiresAt = status?.emailConfirmation?.expiresAt;
  useEffect(() => {
    if (!confirmationId || !confirmationExpiresAt) {
      setEmailDialog(true);
      return;
    }
    setEmailConfirmationStarted(true);
    const timeout = setTimeout(
      () => {
        setEmailDialog(true);
        setStatus(current =>
          current?.emailConfirmation?.confirmationId === confirmationId
            ? { ...current, emailConfirmation: undefined }
            : current
        );
        setError(
          new Error("Your email confirmation expired. Confirm with your connected account again.")
        );
      },
      Math.max(0, Date.parse(confirmationExpiresAt) - Date.now())
    );
    return () => clearTimeout(timeout);
  }, [confirmationId, confirmationExpiresAt]);
  const run = useCallback(
    async (task: () => Promise<void>) => {
      if (locked.current) return;
      locked.current = true;
      ++generation.current;
      setBusy(true);
      setError(undefined);
      setMessage("");
      try {
        await task();
      } catch (e) {
        if (mounted.current) setError(asError(e));
        // Refresh reauthentication requirements after expiry without hiding the failed action.
        try {
          await load();
        } catch {
          if (mounted.current)
            setError(
              new Error(
                `${asError(e).message} Security status could not be refreshed. Please retry.`
              )
            );
        }
      } finally {
        locked.current = false;
        if (mounted.current) setBusy(false);
      }
    },
    [load]
  );
  async function refreshSecurity() {
    await authClient.session();
    await refreshAccount();
    await load();
  }
  const startEnrollment = useCallback(async () => {
    resumeAttempted.current = true;
    const result = await authClient.mfa.enrollment();
    if (!mounted.current) return;
    if ("confirmationRequired" in result) {
      setStatus(current =>
        current
          ? {
              ...current,
              setupPending: true,
              recentPrimaryAuthentication: false
            }
          : current
      );
    } else setEnrollment(result);
  }, []);
  async function cancelAction() {
    await cancelSetup();
    setAction(undefined);
  }
  async function cancelSetup() {
    await authClient.mfa.cancelEnrollment();
    if (!mounted.current) return;
    setEnrollment(undefined);
    setPassword("");
    setEmailDialog(true);
    setEmailConfirmationStarted(false);
    resumeAttempted.current = false;
    setStatus(current =>
      current ? { ...current, setupPending: false, emailConfirmation: undefined } : current
    );
    await load();
  }
  useEffect(() => {
    if (!status?.setupPending) resumeAttempted.current = false;
    if (
      !status?.configured ||
      status.enabled ||
      !status.setupPending ||
      !status.recentPrimaryAuthentication ||
      enrollment ||
      recoveryCodes ||
      busy ||
      error ||
      resumeAttempted.current
    )
      return;
    // Only the session-bound server intent and fresh server assurance resume setup.
    // Redirect query parameters are not evidence of either.
    void run(startEnrollment);
  }, [status, enrollment, recoveryCodes, busy, error, run, startEnrollment]);

  // One change waits on a sign-in confirmation at a time. An authenticator change under way keeps
  // it; otherwise a passkey change that is waiting has it, and asks for it in its own section.
  const authenticatorChange = !!(status?.setupPending || action || enrollment || recoveryCodes);
  const passkeyConfirmation = !!passkeys?.pending && !authenticatorChange;

  const controls = (
      <div className={`security-settings security-columns${singleColumn ? " is-embedded" : ""}`}>
        <div className="security-primary settings-stack">
          {params.get("reauth") === "failed" && !status?.recentPrimaryAuthentication && (
            <ErrorBox error="We could not confirm your sign-in. Try again with an account already connected to Foundry." />
          )}
          {!enrollment && <ErrorBox error={error} />}
          {message && <p role="status">{message}</p>}
          {recoveryCodes && (
            <RecoveryCodes codes={recoveryCodes} onDone={() => setRecoveryCodes(undefined)} />
          )}
          {!status ? (
            error ? (
              <div className="actions">
                <button className="button" disabled={busy} onClick={() => void run(load)}>
                  Retry Loading
                </button>
              </div>
            ) : (
              <SectionLoader label="Loading security settings…" />
            )
          ) : (
            <>
              <section className="settings-band security-mfa-band" aria-labelledby="security-mfa-heading">
                <div className="settings-band-meta">
                  <div className="settings-band-head">
                    <h2 id="security-mfa-heading">Multi-Factor Authentication</h2>
                    <span className="security-state" data-enabled={status.enabled} role="status">
                      {status.enabled && <Check size={14} weight="bold" />}
                      {status.enabled ? "Enabled" : "Not Enabled"}
                    </span>
                  </div>
                  <p className="settings-band-desc">
                    {status.enabled
                      ? "An authenticator code protects your sign-in."
                      : "Add an authenticator app to protect your sign-in."}
                  </p>
                </div>
                <div className="settings-band-body panel form-stack security-mfa settings-card">
                  {status.enabled && (
                    <p className="security-recovery-count">
                      {status.recoveryRemaining} Recovery Codes Remaining
                      {status.enrolledAt
                        ? ` · Enabled ${new Date(status.enrolledAt).toLocaleDateString()}`
                        : ""}
                    </p>
                  )}
                  {status.adminRequired && <p>MFA is required for administrative access.</p>}
                  {!status.configured ? (
                    <p role="alert">
                      Security settings are temporarily unavailable. Please try again later.
                    </p>
                  ) : (
                    !enrollment &&
                    !recoveryCodes && (
                      <>
                        {!status.recentPrimaryAuthentication &&
                          !passkeyConfirmation &&
                          (status.setupPending ||
                            action ||
                            status.emailConfirmation ||
                            emailConfirmationStarted) && (
                            <section
                              className="security-reauth form-stack"
                              aria-labelledby="confirm-signin-heading"
                            >
                              <h3 id="confirm-signin-heading">Confirm Your Sign-In</h3>
                              {!status.enabled && (
                                <p>
                                  Confirm it’s you before adding an authenticator to your account.
                                </p>
                              )}
                              {status.emailConfirmation && emailDialog && (
                                <VerificationDialog
                                  title="Confirm Your Sign-In"
                                  description="Enter the 6-digit code sent to your account email."
                                  verifyLabel="Confirm Code"
                                  busy={busy || undefined}
                                  error={error}
                                  onCancel={() => setEmailDialog(false)}
                                  onVerify={code => {
                                    const confirmation = status.emailConfirmation!;
                                    return run(async () => {
                                      await authClient.mfa.confirmEmail(confirmation.confirmationId, code);
                                      setEmailConfirmationStarted(false);
                                      setStatus(current =>
                                        current
                                          ? {
                                              ...current,
                                              emailConfirmation: undefined,
                                              recentPrimaryAuthentication: true
                                            }
                                          : current
                                      );
                                      if (!status.enabled && status.setupPending)
                                        await startEnrollment();
                                      else await refreshSecurity();
                                    });
                                  }}
                                />
                              )}
                              {account?.hasPassword && (
                                <form
                                  id="mfa-password-confirmation"
                                  className="form-stack"
                                  onSubmit={e => {
                                    e.preventDefault();
                                    void run(async () => {
                                      await authClient.reauthenticate(password);
                                      setPassword("");
                                      if (!status.enabled && status.setupPending)
                                        await startEnrollment();
                                      else await refreshSecurity();
                                    });
                                  }}
                                >
                                  {params.get("reauth") === "password" && (
                                    <p>Confirm your current Foundry password to continue.</p>
                                  )}
                                  <Field label="Current Password" required>
                                    <input
                                      type="password"
                                      autoComplete="current-password"
                                      value={password}
                                      maxLength={128}
                                      onChange={e => setPassword(e.target.value)}
                                      required
                                    />
                                  </Field>
                                </form>
                              )}
                              <div className="actions">
                                {status.emailConfirmation && (
                                  <button
                                    type="button"
                                    className="button"
                                    disabled={busy}
                                    onClick={() => setEmailDialog(true)}
                                  >
                                    Enter Email Code
                                  </button>
                                )}
                                {account?.hasPassword && (
                                  <button
                                    form="mfa-password-confirmation"
                                    className="button"
                                    disabled={busy}
                                  >
                                    {"Confirm Password"}
                                  </button>
                                )}
                                {!account?.hasPassword &&
                                  (["google", "github"] as const)
                                    .filter(
                                      provider =>
                                        account?.providers.includes(provider) &&
                                        providers.includes(provider)
                                    )
                                    .map(provider => (
                                      <a
                                        className="button subtle"
                                        key={provider}
                                        href={authClient.reauthenticationURL(
                                          provider,
                                          reauthReturnPath
                                        )}
                                      >
                                        Confirm with {provider === "google" ? "Google" : "GitHub"}
                                      </a>
                                    ))}
                                {((!status.enabled && status.setupPending) ||
                                  (status.enabled && !action && emailConfirmationStarted)) && (
                                  <button
                                    type="button"
                                    className="button subtle"
                                    disabled={busy}
                                    onClick={() => void run(cancelSetup)}
                                  >
                                    {status.enabled ? "Cancel Confirmation" : "Cancel Setup"}
                                  </button>
                                )}
                              </div>
                            </section>
                          )}
                        {!status.enabled && !status.setupPending && (
                          <div className="actions">
                            <button
                              className="button"
                              disabled={busy}
                              onClick={() => void run(startEnrollment)}
                            >
                              {"Set Up Authenticator App"}
                            </button>
                          </div>
                        )}
                        {!status.enabled &&
                          status.setupPending &&
                          status.recentPrimaryAuthentication && (
                            <div className="actions">
                              <button
                                className="button"
                                disabled={busy}
                                onClick={() => void run(startEnrollment)}
                              >
                                {"Retry Setup"}
                              </button>
                              <button
                                type="button"
                                className="button subtle"
                                disabled={busy}
                                onClick={() => void run(cancelSetup)}
                              >
                                Cancel Setup
                              </button>
                            </div>
                          )}
                        {status.enabled && !action && (
                          <div className="security-action-list">
                            <section>
                              <div>
                                <h3>Replace Authenticator</h3>
                                <p>
                                  Set up a different authenticator app. You'll need to confirm your
                                  sign-in and current authenticator first.
                                </p>
                              </div>
                              <button
                                type="button"
                                className="button subtle small"
                                disabled={busy}
                                onClick={() => {
                                  setAction("replace");
                                }}
                              >
                                Replace Authenticator
                              </button>
                            </section>
                            <section>
                              <div>
                                <h3>Recovery Codes</h3>
                                <p>
                                  Generate a new set if your saved codes are missing or have been
                                  used. Existing codes will be replaced.
                                </p>
                              </div>
                              <button
                                type="button"
                                className="button subtle small"
                                disabled={busy}
                                onClick={() => {
                                  setAction("recovery");
                                }}
                              >
                                Regenerate Recovery Codes
                              </button>
                            </section>
                            {!status.adminRequired && (
                              <section>
                                <div>
                                  <h3>Disable Two-Step Verification</h3>
                                  <p>
                                    Remove the authenticator requirement after confirming it’s you.
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  className="button danger small"
                                  disabled={busy}
                                  onClick={() => {
                                    setAction("disable");
                                  }}
                                >
                                  Disable MFA
                                </button>
                              </section>
                            )}
                          </div>
                        )}
                        {action && !status.recentPrimaryAuthentication && (
                          <section className="security-change form-stack">
                            <h3>{actionTitle[action]}</h3>
                            <p>Confirm your sign-in above to continue.</p>
                            <div className="actions">
                              <button
                                type="button"
                                className="button subtle"
                                disabled={busy}
                                onClick={() => void run(cancelAction)}
                              >
                                Cancel
                              </button>
                            </div>
                          </section>
                        )}
                        {action && status.recentPrimaryAuthentication && (
                          <VerificationDialog
                            title={actionTitle[action]}
                            description={
                              action === "recovery"
                                ? "Your previous recovery codes will stop working. Enter a code from your authenticator app."
                                : action === "disable"
                                  ? "Your account will no longer require an authenticator code at sign-in. Enter a code from your authenticator app."
                                  : "Enter a code from your current authenticator app."
                            }
                            kind="authenticator"
                            recovery
                            verifyLabel={
                              action === "replace"
                                ? "Set Up Replacement"
                                : action === "recovery"
                                  ? "Generate New Codes"
                                  : "Disable MFA"
                            }
                            busy={busy || undefined}
                            error={error}
                            onCancel={() => void run(cancelAction)}
                            onVerify={factor =>
                              run(async () => {
                                if (action === "replace") {
                                  const result = await authClient.mfa.enrollment(factor);
                                  if ("confirmationRequired" in result)
                                    throw new Error(
                                      "Confirm your sign-in again before replacing your authenticator."
                                    );
                                  setError(undefined);
                                  setEnrollment(result);
                                } else if (action === "recovery") {
                                  const result = await authClient.mfa.recoveryCodes(factor);
                                  setRecoveryCodes(result.recoveryCodes);
                                  setStatus(current =>
                                    current
                                      ? {
                                          ...current,
                                          recoveryRemaining: result.recoveryCodes.length
                                        }
                                      : current
                                  );
                                  setMessage("Your previous recovery codes no longer work.");
                                } else {
                                  await authClient.mfa.disable(factor);
                                  setStatus(current =>
                                    current
                                      ? {
                                          ...current,
                                          enabled: false,
                                          enrolledAt: undefined,
                                          recoveryRemaining: 0
                                        }
                                      : current
                                  );
                                  setMessage("MFA is disabled.");
                                }
                                setAction(undefined);
                                await refreshSecurity();
                              })
                            }
                          />
                        )}
                      </>
                    )
                  )}
                  {enrollment && (
                    <EnrollmentSetup
                      key={enrollment.enrollmentId}
                      enrollment={enrollment}
                      busy={busy}
                      error={error}
                      onCancel={() => void run(cancelSetup)}
                      onConfirm={code =>
                        void run(async () => {
                          const result = await authClient.mfa.confirm(enrollment.enrollmentId, code);
                          setRecoveryCodes(result.recoveryCodes);
                          setStatus(current =>
                            current
                              ? {
                                  ...current,
                                  enabled: true,
                                  setupPending: false,
                                  recoveryRemaining: result.recoveryCodes.length
                                }
                              : current
                          );
                          setEnrollment(undefined);
                          setMessage("Your authenticator is enabled.");
                          await refreshSecurity();
                        })
                      }
                    />
                  )}
                </div>
              </section>
              <PasskeySettings
                state={passkeys}
                onState={update => setPasskeys(current => (current ? update(current) : current))}
                status={status}
                blocked={authenticatorChange}
                busy={busy}
                run={run}
                reload={load}
                onConfirmationSettled={() => {
                  setEmailConfirmationStarted(false);
                  setEmailDialog(true);
                }}
              />
              {showIdentity && (
                <div className="settings-band settings-band--delegated">
                  <div className="settings-band-meta">
                    <p className="settings-band-title">Identity Verification</p>
                    <p className="settings-band-desc">
                      One-time government ID check required for paid listings, payouts, and signed
                      agreements.
                    </p>
                  </div>
                  <div className="settings-band-body">
                    <AccountIdentity />
                  </div>
                </div>
              )}
              <p className="small security-help-links">
                {showIdentity && (
                  <Link className="text-link small" to="/workspace/agents?section=activity">
                    Security &amp; Studio Audit Log
                  </Link>
                )}
                <Link className="text-link small" to="/help">
                  Account Help
                </Link>
                <a
                  className="text-link small security-support-link"
                  href={`mailto:${supportContactEmail}?subject=Account%20Assistance`}
                >
                  Contact Account Support
                </a>
              </p>
            </>
          )}
        </div>
      </div>
  );
  if (!framed) {
    return singleColumn ? (
      controls
    ) : (
      <div className="unified-settings-subpage foundry-security">{controls}</div>
    );
  }
  return (
    <AccountPage
      title="Security"
      body="Manage two-step verification, passkeys, identity verification, and account recovery."
      className="foundry-security"
    >
      {controls}
    </AccountPage>
  );
}
