import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import QRCode from "qrcode";
import { useApp } from "../app/state";
import { ErrorBox, Field, PageHead, Pending } from "../components/ui";
import {
  authClient,
  isDemoMode,
  type MfaEnrollment,
  type MfaStatus,
} from "../services/api";
import { safeAuthenticationDestination } from "../domain/authentication";
import "./security.css";

const asError = (error: unknown) =>
  error instanceof Error
    ? error
    : new Error("This action could not be completed. Please retry.");

export function FactorField({
  value,
  onChange,
  recovery = true,
}: {
  value: string;
  onChange: (value: string) => void;
  recovery?: boolean;
}) {
  return (
    <Field
      label={recovery ? "Authenticator or Recovery Code" : "Authenticator Code"}
      required
    >
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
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
  const { mfaChallenge, data, refresh } = useApp();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error>();
  const [completed, setCompleted] = useState<string>();
  const lock = useRef(false);
  const returnTo = useRef(safeAuthenticationDestination(mfaChallenge?.next));
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    if (!mfaChallenge) return;
    returnTo.current = safeAuthenticationDestination(mfaChallenge.next);
    const remaining = Date.parse(mfaChallenge.expiresAt) - Date.now();
    setExpired(remaining <= 0);
    const timer = setTimeout(() => setExpired(true), Math.max(0, remaining));
    return () => clearTimeout(timer);
  }, [mfaChallenge]);
  if (data.session.profileId) return <Navigate replace to={returnTo.current} />;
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
      navigate("/sign-in", { replace: true });
    } catch (e) {
      setError(asError(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <div className="container narrow section account-status">
      <PageHead title="Verify Your Sign-In" />
      {completed ? (
        <div className="panel">
          <p role="status">Your code was accepted.</p>
          <ErrorBox error={error} />
          <button
            className="button"
            disabled={busy}
            onClick={() => {
              if (lock.current) return;
              lock.current = true;
              setBusy(true);
              setError(undefined);
              void finishSignIn(completed)
                .catch((e) => setError(asError(e)))
                .finally(() => {
                  lock.current = false;
                  setBusy(false);
                });
            }}
          >
            {busy ? (
              <Pending label="Opening Your Account…" />
            ) : (
              "Continue to Your Account"
            )}
          </button>
        </div>
      ) : !mfaChallenge || expired ? (
        <div className="panel">
          <p>Your sign-in request has expired. Sign in again to continue.</p>
          <ErrorBox error={error} />
          <button
            className="button"
            disabled={busy}
            onClick={() => void cancel()}
          >
            {busy ? <Pending label="Returning…" /> : "Return to Sign In"}
          </button>
        </div>
      ) : (
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            if (lock.current) return;
            lock.current = true;
            setBusy(true);
            setError(undefined);
            void authClient.mfa
              .challenge(code.trim())
              .then(async (result) => {
                returnTo.current = safeAuthenticationDestination(result.next);
                setCompleted(returnTo.current);
                setCode("");
                await finishSignIn(returnTo.current);
              })
              .catch((e) => {
                setCode("");
                setError(asError(e));
              })
              .finally(() => {
                lock.current = false;
                setBusy(false);
              });
          }}
        >
          <p>
            Enter a code from your authenticator app, or use one of your
            recovery codes.
          </p>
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
    </div>
  );
}

export function RecoveryCodes({
  codes,
  onDone,
}: {
  codes: string[];
  onDone: () => void;
}) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState<Error>();
  const contents = [
    "Foundry Recovery Codes",
    "Each code can be used once. Keep these codes somewhere safe.",
    "",
    ...codes,
  ].join("\n");
  return (
    <section
      className="panel security-recovery"
      aria-labelledby="recovery-heading"
    >
      <h2 id="recovery-heading">Save Your Recovery Codes</h2>
      <p>
        Keep these somewhere safe. Each code works once. These codes will not be
        shown again.
      </p>
      <ul className="recovery-codes">
        {codes.map((code) => (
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
                  new Error(
                    "Could not copy the codes. Download them or copy them manually.",
                  ),
                ),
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
              new Blob([contents], { type: "text/plain;charset=utf-8" }),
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
  onCancel,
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
  const [expired, setExpired] = useState(
    Date.parse(enrollment.expiresAt) <= Date.now(),
  );
  useEffect(() => {
    let current = true;
    void QRCode.toDataURL(enrollment.uri, {
      width: 256,
      margin: 4,
      errorCorrectionLevel: "M",
    })
      .then((value) => {
        if (current) setQr(value);
      })
      .catch(() => {
        if (current)
          setQrError(
            new Error(
              "The QR code could not be displayed. Use the manual setup key.",
            ),
          );
      });
    const timer = setTimeout(
      () => setExpired(true),
      Math.max(0, Date.parse(enrollment.expiresAt) - Date.now()),
    );
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [enrollment]);
  return (
    <section className="panel security-enrollment">
      <h2>
        {enrollment.replacing
          ? "Set Up Your New Authenticator"
          : "Set Up Your Authenticator"}
      </h2>
      {expired ? (
        <>
          <p role="alert">This setup key has expired. Start setup again.</p>
          <button className="button" type="button" onClick={onCancel}>
            Return to Security
          </button>
        </>
      ) : (
        <>
          <p>
            Scan with Google Authenticator, Microsoft Authenticator, or another
            TOTP authenticator app.
          </p>
          {enrollment.replacing && (
            <p>
              Your current authenticator stays active until you confirm the new
              one.
            </p>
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
              onFocus={(e) => e.target.select()}
            />
          </Field>
          <p className="small muted">Time-Based · Six Digits · 30 Seconds</p>
          <form
            onSubmit={(e) => {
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
  const { account, refreshAccount } = useApp();
  const [params] = useSearchParams();
  const [status, setStatus] = useState<MfaStatus>();
  const [error, setError] = useState<Error>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [factor, setFactor] = useState("");
  const [action, setAction] = useState<"replace" | "recovery" | "disable">();
  const [enrollment, setEnrollment] = useState<MfaEnrollment>();
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>();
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
    if (isDemoMode) return;
    const reload = () => {
      if (!locked.current)
        void load().catch((e) => {
          if (mounted.current) setError(asError(e));
        });
    };
    reload();
    window.addEventListener("focus", reload);
    return () => {
      mounted.current = false;
      ++generation.current;
      window.removeEventListener("focus", reload);
    };
  }, [load]);
  async function run(task: () => Promise<void>) {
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
              `${asError(e).message} Security status could not be refreshed. Please retry.`,
            ),
          );
      }
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  async function refreshSecurity() {
    await authClient.session();
    await refreshAccount();
    await load();
  }
  if (isDemoMode)
    return (
      <>
        <PageHead title="Security" />
        <p>Manage account security on Foundry.</p>
        <a className="button" href="https://joinfoundry.xyz/workspace/security">
          Open Account Security
        </a>
      </>
    );
  return (
    <div className="security-settings">
      <PageHead
        title="Security"
        body="Protect your account with an authenticator app."
      />
      {params.get("reauth") === "failed" && (
        <ErrorBox error="We could not confirm your sign-in. Try again with an account already connected to Foundry." />
      )}
      {!enrollment && <ErrorBox error={error} />}
      {message && <p role="status">{message}</p>}
      {recoveryCodes && (
        <RecoveryCodes
          codes={recoveryCodes}
          onDone={() => setRecoveryCodes(undefined)}
        />
      )}
      {!status ? (
        error ? (
          <button
            className="button"
            disabled={busy}
            onClick={() => void run(load)}
          >
            Retry Loading
          </button>
        ) : (
          <p>Loading security settings…</p>
        )
      ) : (
        <>
          <section className="panel">
            <h2>Multi-Factor Authentication</h2>
            <p role="status">{status.enabled ? "Enabled" : "Not Enabled"}</p>
            {status.enabled && (
              <p>
                {status.recoveryRemaining} Recovery Codes Remaining
                {status.enrolledAt
                  ? ` · Enabled ${new Date(status.enrolledAt).toLocaleDateString()}`
                  : ""}
              </p>
            )}
            {status.adminRequired && (
              <p>MFA is required for administrative access.</p>
            )}
            {!status.configured ? (
              <p role="alert">
                Security settings are temporarily unavailable. Please try again
                later.
              </p>
            ) : (
              !enrollment &&
              !recoveryCodes && (
                <>
                  {!status.recentPrimaryAuthentication && (
                    <section
                      className="security-reauth"
                      aria-labelledby="confirm-signin-heading"
                    >
                      <h3 id="confirm-signin-heading">Confirm Your Sign-In</h3>
                      {account?.hasPassword && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void run(async () => {
                              await authClient.reauthenticate(password);
                              setPassword("");
                              await refreshSecurity();
                            });
                          }}
                        >
                          <Field label="Current Password" required>
                            <input
                              type="password"
                              autoComplete="current-password"
                              value={password}
                              maxLength={128}
                              onChange={(e) => setPassword(e.target.value)}
                              required
                            />
                          </Field>
                          <button className="button" disabled={busy}>
                            {busy ? (
                              <Pending label="Confirming…" />
                            ) : (
                              "Confirm Password"
                            )}
                          </button>
                        </form>
                      )}
                      <div className="actions">
                        {(["google", "github"] as const)
                          .filter((provider) =>
                            account?.providers.includes(provider),
                          )
                          .map((provider) => (
                            <a
                              className="button subtle"
                              key={provider}
                              href={authClient.reauthenticationURL(provider)}
                            >
                              Confirm with{" "}
                              {provider === "google" ? "Google" : "GitHub"}
                            </a>
                          ))}
                      </div>
                    </section>
                  )}
                  {status.recentPrimaryAuthentication && !status.enabled && (
                    <button
                      className="button"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          setEnrollment(await authClient.mfa.enrollment());
                        })
                      }
                    >
                      {busy ? (
                        <Pending label="Preparing…" />
                      ) : (
                        "Set Up Authenticator"
                      )}
                    </button>
                  )}
                  {status.enabled && !action && (
                    <div className="actions">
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
                      {!status.adminRequired && (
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
                      )}
                    </div>
                  )}
                  {action && (
                    <form
                      className="security-change"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void run(async () => {
                          if (action === "replace")
                            setEnrollment(
                              await authClient.mfa.enrollment(factor.trim()),
                            );
                          else if (action === "recovery") {
                            const result = await authClient.mfa.recoveryCodes(
                              factor.trim(),
                            );
                            setRecoveryCodes(result.recoveryCodes);
                            setStatus((current) =>
                              current
                                ? {
                                    ...current,
                                    recoveryRemaining:
                                      result.recoveryCodes.length,
                                  }
                                : current,
                            );
                            setMessage(
                              "Your previous recovery codes no longer work.",
                            );
                          } else {
                            await authClient.mfa.disable(factor.trim());
                            setStatus((current) =>
                              current
                                ? {
                                    ...current,
                                    enabled: false,
                                    enrolledAt: undefined,
                                    recoveryRemaining: 0,
                                  }
                                : current,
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
                          Your account will no longer require an authenticator
                          code at sign-in.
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
                          onClick={() => {
                            setAction(undefined);
                            setFactor("");
                          }}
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
              onCancel={() => {
                setEnrollment(undefined);
                setFactor("");
                setError(undefined);
              }}
              onConfirm={(code) =>
                void run(async () => {
                  const result = await authClient.mfa.confirm(
                    enrollment.enrollmentId,
                    code,
                  );
                  setRecoveryCodes(result.recoveryCodes);
                  setStatus((current) =>
                    current
                      ? {
                          ...current,
                          enabled: true,
                          recoveryRemaining: result.recoveryCodes.length,
                        }
                      : current,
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
  );
}
