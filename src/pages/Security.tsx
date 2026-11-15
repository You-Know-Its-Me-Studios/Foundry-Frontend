import { AccountPage } from "../app/AccountLayout";
import { ShieldCheck } from "@phosphor-icons/react";
import "./foundry-workspace.css";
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
import { ErrorBox, Field, PageHead, Pending } from "../components/ui";
import { authClient, isDemoMode, type MfaEnrollment, type MfaStatus } from "../services/api";
import { SectionLoader } from "../components/loading/Loaders";
import { supportContactEmail } from "../content/legal-contact";
import "./security.css";

const asError = (error: unknown) =>
  error instanceof Error ? error : new Error("This action could not be completed. Please retry.");

export function FactorField({
  value,
  onChange,
  recovery = true
}: {
  value: string;
  onChange: (value: string) => void;
  recovery?: boolean;
}) {
  return (
    <Field label={recovery ? "Authenticator or Recovery Code" : "Authenticator Code"} required>
      <input
        value={value}
        onChange={e => onChange(e.target.value)}
        autoComplete="one-time-code"
        autoCapitalize="none"
        spellCheck={false}
        inputMode={recovery ? "text" : "numeric"}
        maxLength={recovery ? 64 : 6}
        pattern={recovery ? undefined : "[0-9]{6}"}
        required
      />
    </Field>
  );
}

export function MfaChallenge() {
  const { mfaChallenge, data, refresh, application, account } = useApp();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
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
              {busy ? <Pending label="Opening Your Account…" /> : "Continue to Your Account"}
            </button>
          </div>
        </div>
      ) : !mfaChallenge || expired ? (
        <div className="panel form-stack">
          <p>Your sign-in request has expired. Sign in again to continue.</p>
          <ErrorBox error={error} />
          <div className="actions">
            <button className="button" disabled={busy} onClick={() => void cancel()}>
              {busy ? <Pending label="Returning…" /> : "Return to Sign In"}
            </button>
          </div>
        </div>
      ) : (
        <form
          className="panel form-stack"
          onSubmit={e => {
            e.preventDefault();
            if (lock.current) return;
            lock.current = true;
            setBusy(true);
            setError(undefined);
            void authClient.mfa
              .challenge(code.trim())
              .then(async result => {
                returnTo.current = authenticationResultDestination(result.next, application);
                setCompleted(returnTo.current);
                setCode("");
                await finishSignIn(returnTo.current);
              })
              .catch(e => {
                setCode("");
                setError(asError(e));
              })
              .finally(() => {
                lock.current = false;
                setBusy(false);
              });
          }}
        >
          <p>Enter a code from your authenticator app, or use one of your recovery codes.</p>
          <FactorField value={code} onChange={setCode} />
          <ErrorBox error={error} />
          <div className="actions">
            <button className="button" disabled={busy}>
              {busy ? <Pending label="Verifying…" /> : "Verify Sign-In"}
            </button>
            <button
              className="button subtle"
              type="button"
              disabled={busy}
              onClick={() => void cancel()}
            >
              Cancel Sign-In
            </button>
          </div>
        </form>
      )}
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
      <p>Keep these somewhere safe. Each code works once. These codes will not be shown again.</p>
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
          className="button subtle"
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
          Copy Codes
        </button>
        <button
          type="button"
          className="button subtle"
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
          Download Codes
        </button>
        <button type="button" className="button" onClick={onDone}>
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
          <p>
            Scan with Google Authenticator, Microsoft Authenticator, or another TOTP authenticator
            app.
          </p>
          {enrollment.replacing && (
            <p>Your current authenticator stays active until you confirm the new one.</p>
          )}
          {qr ? (
            <img
              className="authenticator-qr"
              src={qr}
              alt="Foundry authenticator setup QR code"
              width="256"
              height="256"
            />
          ) : (
            !qrError && <p>Preparing QR code…</p>
          )}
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
            <FactorField value={code} onChange={setCode} recovery={false} />
            <ErrorBox error={error} />
            <div className="actions">
              <button className="button" disabled={busy}>
                {busy ? (
                  <Pending label="Confirming…" />
                ) : enrollment.replacing ? (
                  "Confirm New Authenticator"
                ) : (
                  "Enable MFA"
                )}
              </button>
              <button className="button subtle" type="button" disabled={busy} onClick={onCancel}>
                Cancel Setup
              </button>
            </div>
          </form>
        </>
      )}
    </section>
  );
}

export function Security() {
  const { data } = useApp();
  return <SecuritySettings key={data.session.profileId} />;
}

function SecuritySettings() {
  const { account, refreshAccount, providers } = useApp();
  const [params] = useSearchParams();
  const [status, setStatus] = useState<MfaStatus>();
  const [error, setError] = useState<Error>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [emailConfirmationStarted, setEmailConfirmationStarted] = useState(false);
  const [factor, setFactor] = useState("");
  const [action, setAction] = useState<"replace" | "recovery" | "disable">();
  const [enrollment, setEnrollment] = useState<MfaEnrollment>();
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>();
  const resumeAttempted = useRef(false);
  const locked = useRef(false),
    generation = useRef(0),
    mounted = useRef(true);
  const load = useCallback(async () => {
    const epoch = ++generation.current;
    const value = await authClient.mfa.status();
    if (mounted.current && epoch === generation.current) setStatus(value);
  }, []);
  useEffect(() => {
    mounted.current = true;
    const statusGeneration = generation;
    if (isDemoMode) return;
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
      setEmailCode("");
      return;
    }
    setEmailConfirmationStarted(true);
    const timeout = setTimeout(
      () => {
        setEmailCode("");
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
  async function cancelSetup() {
    await authClient.mfa.cancelEnrollment();
    if (!mounted.current) return;
    setEnrollment(undefined);
    setFactor("");
    setPassword("");
    setEmailCode("");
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
      isDemoMode ||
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
  if (isDemoMode)
    return (
      <AccountPage
        title="Security"
        body="Manage two-step verification and account recovery."
        className="foundry-security"
      >
        <p>Manage account security on Foundry.</p>
        <a className="button" href="https://joinfoundry.xyz/workspace/security">
          Open Account Security
        </a>
      </AccountPage>
    );
  return (
    <AccountPage
      title="Security"
      body="Manage two-step verification and account recovery."
      className="foundry-security"
    >
      <div className="security-settings security-columns">
        <div className="security-primary">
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
              <section className="panel form-stack">
                <h2>Multi-Factor Authentication</h2>
                <div className="security-status">
                  <ShieldCheck size={64} weight="light" />
                  <div>
                    <strong role="status">{status.enabled ? "Enabled" : "Not Enabled"}</strong>
                    <p className="muted">
                      {status.enabled
                        ? "An authenticator code protects your sign-in."
                        : "Add an authenticator app to protect your sign-in."}
                    </p>
                  </div>
                </div>
                {status.enabled && (
                  <p>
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
                            {status.emailConfirmation && (
                              <form
                                id="mfa-email-confirmation"
                                className="form-stack"
                                onSubmit={e => {
                                  e.preventDefault();
                                  const confirmation = status.emailConfirmation!;
                                  void run(async () => {
                                    await authClient.mfa.confirmEmail(
                                      confirmation.confirmationId,
                                      emailCode.trim()
                                    );
                                    setEmailCode("");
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
                              >
                                <p>Enter the 8-digit code sent to your account email.</p>
                                <Field label="Email Confirmation Code" required>
                                  <input
                                    value={emailCode}
                                    onChange={e => setEmailCode(e.target.value)}
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    pattern="[0-9]{8}"
                                    maxLength={8}
                                    required
                                  />
                                </Field>
                              </form>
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
                                  form="mfa-email-confirmation"
                                  className="button"
                                  disabled={busy}
                                >
                                  {busy ? <Pending label="Confirming…" /> : "Confirm Code"}
                                </button>
                              )}
                              {account?.hasPassword && (
                                <button
                                  form="mfa-password-confirmation"
                                  className="button"
                                  disabled={busy}
                                >
                                  {busy ? <Pending label="Confirming…" /> : "Confirm Password"}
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
                                        "/workspace/security"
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
                            {busy ? <Pending label="Preparing…" /> : "Set Up Authenticator App"}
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
                              {busy ? <Pending label="Preparing Setup…" /> : "Retry Setup"}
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
                                Set up a different authenticator app. Confirm your sign-in and
                                existing factor before replacing it.
                              </p>
                            </div>
                            <button
                              type="button"
                              className="button subtle"
                              disabled={busy}
                              onClick={() => {
                                setAction("replace");
                                setFactor("");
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
                              className="button subtle"
                              disabled={busy}
                              onClick={() => {
                                setAction("recovery");
                                setFactor("");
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
                                className="button subtle"
                                disabled={busy}
                                onClick={() => {
                                  setAction("disable");
                                  setFactor("");
                                }}
                              >
                                Disable MFA
                              </button>
                            </section>
                          )}
                        </div>
                      )}
                      {action && (
                        <form
                          className="security-change form-stack"
                          onSubmit={e => {
                            e.preventDefault();
                            void run(async () => {
                              if (action === "replace") {
                                const result = await authClient.mfa.enrollment(factor.trim());
                                if ("confirmationRequired" in result)
                                  throw new Error(
                                    "Confirm your sign-in again before replacing your authenticator."
                                  );
                                setError(undefined);
                                setEnrollment(result);
                              } else if (action === "recovery") {
                                const result = await authClient.mfa.recoveryCodes(factor.trim());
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
                                await authClient.mfa.disable(factor.trim());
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
                              setFactor("");
                              await refreshSecurity();
                            });
                          }}
                        >
                          <h3>
                            {action === "replace"
                              ? "Replace Authenticator"
                              : action === "recovery"
                                ? "Regenerate Recovery Codes"
                                : "Disable MFA"}
                          </h3>
                          {action === "recovery" && (
                            <p>Your previous recovery codes will stop working.</p>
                          )}
                          {action === "disable" && (
                            <p>
                              Your account will no longer require an authenticator code at sign-in.
                            </p>
                          )}
                          {status.recentPrimaryAuthentication ? (
                            <FactorField value={factor} onChange={setFactor} />
                          ) : (
                            <p>Confirm your sign-in above to continue.</p>
                          )}
                          <div className="actions">
                            <button
                              className="button"
                              disabled={busy || !status.recentPrimaryAuthentication}
                            >
                              {busy ? (
                                <Pending />
                              ) : action === "replace" ? (
                                "Set Up Replacement"
                              ) : action === "recovery" ? (
                                "Generate New Codes"
                              ) : (
                                "Disable MFA"
                              )}
                            </button>
                            <button
                              type="button"
                              className="button subtle"
                              disabled={busy}
                              onClick={() =>
                                void run(async () => {
                                  await cancelSetup();
                                  setAction(undefined);
                                })
                              }
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}
                    </>
                  )
                )}
              </section>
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
              <p className="small">
                <Link to="/help">Account Help</Link>
              </p>
            </>
          )}
        </div>
        <aside className="security-help">
          <h2>Keep Recovery Codes Safe</h2>
          <p>
            Recovery codes let you sign in if you cannot use your authenticator. Each code works
            once.
          </p>
          <p>
            Keep them somewhere secure and separate from your authenticator. Generating new codes
            invalidates the previous set.
          </p>
          <p>Never share a code with another person.</p>
          <Link className="text-link" to="/help">
            Account Help
          </Link>
          <a className="text-link" href={`mailto:${supportContactEmail}?subject=Account%20Assistance`}>Contact Account Support</a>
          <hr />
          <h3>Sign-In Methods</h3>
          <p>Manage your email, password and connected providers in Account & Sign-In.</p>
          <Link className="text-link" to="/workspace/account">
            Account & Sign-In
          </Link>
        </aside>
      </div>
    </AccountPage>
  );
}
