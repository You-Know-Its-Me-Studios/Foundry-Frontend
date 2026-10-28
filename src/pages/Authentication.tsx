import { ProfileNames } from "../components/ProfileNames";
import { useEffect, useState } from "react";
import { AccountAgreements } from "../components/AccountAgreements";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useApp, useTask } from "../app/state";
import { AccountIdentity } from "../components/AccountIdentity";
import { authClient, isDemoSite, type AuthSession } from "../services/api";
import { ErrorBox, Field, Pending, PageHead } from "../components/ui";
import type { Profile } from "../domain/models";
import { UploadLibrary } from "../components/UploadLibrary";
import { safeAuthenticationDestination as destination } from "../domain/authentication";
const providerErrors: Record<string, string> = {
  "oauth-state": "Your sign-in request expired. Please try again.",
  "oauth-cancelled": "Sign-in was cancelled.",
  "oauth-failed": "Provider sign-in could not be completed. Please try again.",
  "verified-email-required":
    "Your provider must share a verified email address.",
  "account-link-required":
    "Sign in to your existing Foundry account, then link this provider in Account Settings.",
};
export function Authentication({ register = false }: { register?: boolean }) {
  const [params] = useSearchParams(),
    navigate = useNavigate(),
    { refresh, mfaChallenge } = useApp(),
    task = useTask();
  const next = destination(params.get("next"));
  const [providerError, setProviderError] = useState<Error>();
  const providerRegistration =
    register && params.get("provider") === "connected";
  useEffect(() => {
    if (providerRegistration)
      void authClient
        .registration()
        .then((v) => setName(v.name))
        .catch(setProviderError);
  }, [providerRegistration]);
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [handle, setHandle] = useState(""),
    [intent, setIntent] = useState<Profile["intent"]>("explore");
  if (mfaChallenge) return <Navigate replace to="/sign-in/mfa" />;
  return (
    <div className="account-page container section">
      <div className="account-intro">
        <p className="eyebrow">Your Foundry Workspace</p>
        <h1>{register ? "Join Foundry" : "Welcome Back"}</h1>
        <p className="lede">
          Find collaborators for AI-led software and games.
        </p>
        <Link className="text-link" to="/projects">
          Explore Projects
        </Link>
      </div>
      <div className="account-form panel">
        <h2>{register ? "Create an Account" : "Sign In"}</h2>
        {register && (
          <p className="small muted">
            Accounts are for adults aged 18 and older. By creating an account,
            you agree to the <Link to="/terms">Terms of Service</Link> and{" "}
            <Link to="/guidelines">Community Guidelines</Link>. See our{" "}
            <Link to="/privacy">Privacy Policy</Link>.
          </p>
        )}
        <ErrorBox error={providerError} />
        {params.get("error") && (
          <p role="alert" className="error-box">
            {providerErrors[params.get("error")!] ||
              "Sign-in could not be completed."}
          </p>
        )}
        {!providerRegistration && (
          <>
            <div className="auth-providers">
              {(["google", "github"] as const).map((p) => (
                <a
                  key={p}
                  className="button subtle full"
                  href={authClient.providerURL(p, next)}
                >
                  Continue with {p === "google" ? "Google" : "GitHub"}
                </a>
              ))}
            </div>
            <div className="form-divider">Or Use Email</div>
          </>
        )}
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void task.run(async () => {
              if (providerRegistration) {
                const result = await authClient.completeRegistration(
                  name,
                  handle,
                );
                await refresh();
                navigate(`/onboarding?next=${encodeURIComponent(result.next)}`);
              } else if (register) {
                const result = await authClient.register({
                  email,
                  password,
                  name,
                  handle,
                  intent,
                });
                await refresh();
                navigate(
                  `/verify-email?next=${encodeURIComponent(next)}${result.emailStatus === "failed" ? "&delivery=failed" : ""}`,
                );
              } else {
                const result = await authClient.login(email, password, next);
                await refresh();
                navigate(result.mfaRequired ? "/sign-in/mfa" : next);
              }
            });
          }}
        >
          {register && (
            <ProfileNames
              name={name}
              handle={handle}
              errors={task.error?.fields}
              onChange={(v) => {
                if (v.name !== undefined) setName(v.name);
                if (v.handle !== undefined) setHandle(v.handle);
                task.clearError();
              }}
            />
          )}
          {!providerRegistration && (
            <>
              <Field label="Email" required>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  maxLength={254}
                  required
                />
              </Field>
              <Field
                label="Password"
                required
                hint={register ? "At least 12 characters." : undefined}
              >
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={12}
                  maxLength={128}
                  autoComplete={register ? "new-password" : "current-password"}
                  required
                />
              </Field>
            </>
          )}
          <ErrorBox error={task.error} />
          <button className="button full" disabled={task.pending}>
            {task.pending ? (
              <Pending />
            ) : register ? (
              "Create Account"
            ) : (
              "Sign In"
            )}
          </button>
        </form>
        <p className="auth-links">
          {register ? "Already have an account?" : "New to Foundry?"}{" "}
          <Link
            to={`${register ? "/sign-in" : "/register"}?next=${encodeURIComponent(next)}`}
          >
            {register ? "Sign In" : "Create Account"}
          </Link>
        </p>
        {!register && (
          <Link className="text-link" to="/forgot-password">
            Forgot Password?
          </Link>
        )}
      </div>
    </div>
  );
}
export function EmailVerification() {
  const [params] = useSearchParams(),
    [done, setDone] = useState(false),
    task = useTask(),
    { refresh } = useApp();
  const token = params.get("token");
  return (
    <div className="container narrow section account-status">
      <PageHead eyebrow="Account" title="Verify Your Email" />
      {done ? (
        <>
          <p>Your email is verified.</p>
          <Link className="button" to={destination(params.get("next"))}>
            Continue
          </Link>
        </>
      ) : (
        <>
          {params.get("delivery") === "failed" ? (
            <p role="alert">
              The email provider could not accept your verification email.
            </p>
          ) : (
            <p>
              {token
                ? "Confirm this email address for your Foundry account."
                : "Check your inbox for a verification link."}
            </p>
          )}
          <button
            className="button"
            disabled={task.pending}
            onClick={() =>
              void task.run(
                async () => {
                  if (token) {
                    await authClient.verify(token);
                    await refresh();
                    setDone(true);
                  } else await authClient.resend();
                },
                token ? undefined : "Verification email accepted for delivery.",
              )
            }
          >
            {task.pending ? (
              <Pending />
            ) : token ? (
              "Verify Email"
            ) : (
              "Resend Verification Email"
            )}
          </button>
          <ErrorBox error={task.error} />
        </>
      )}
    </div>
  );
}
export function PasswordRecovery({ reset = false }: { reset?: boolean }) {
  const [params] = useSearchParams(),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [message, setMessage] = useState(""),
    task = useTask();
  return (
    <div className="container narrow section account-status">
      <PageHead
        eyebrow="Account Recovery"
        title={reset ? "Choose Your Password" : "Set or Reset Your Password"}
      />
      {message ? (
        <>
          <p role="status">{message}</p>
          <Link className="button" to="/sign-in">
            Sign In
          </Link>
        </>
      ) : (
        <form
          className="panel form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void task.run(async () => {
              if (reset) {
                await authClient.reset(params.get("token") || "", password);
                setMessage("Your password has been updated. Sign in again.");
              } else {
                const result = await authClient.forgot(email);
                setMessage(result.message);
              }
            });
          }}
        >
          {reset ? (
            <Field label="New Password" required hint="At least 12 characters.">
              <input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={12}
                maxLength={128}
                required
              />
            </Field>
          ) : (
            <Field label="Email" required>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </Field>
          )}
          <ErrorBox error={task.error} />
          <button className="button" disabled={task.pending}>
            {task.pending ? (
              <Pending />
            ) : reset ? (
              "Update Password"
            ) : (
              "Request Reset Link"
            )}
          </button>
        </form>
      )}
    </div>
  );
}
export function AccountSettings() {
  const [session, setSession] = useState<AuthSession>(),
    [current, setCurrent] = useState(""),
    [password, setPassword] = useState(""),
    task = useTask(),
    { refresh } = useApp(),
    navigate = useNavigate();
  const [loadError, setLoadError] = useState<Error>();
  const load = () => {
    setLoadError(undefined);
    void authClient.session().then(setSession).catch(setLoadError);
  };
  useEffect(() => {
    load();
  }, []);
  const a = session?.account;
  return (
    <>
      <PageHead title="Account Settings" />
      {isDemoSite && (
        <p className="demo-note">
          Demo Account · Passwords Are Not Stored ·{" "}
          <Link to="/demo/inbox">Demo Inbox</Link>
        </p>
      )}
      {a ? (
        <>
          <div className="panel">
            <h2>Email</h2>
            <p>
              {a.email} · {a.emailVerified ? "Verified" : "Unverified"}
            </p>
            <div className="actions">
              {!a.emailVerified && (
                <Link className="button subtle" to="/verify-email">
                  Verify Email
                </Link>
              )}
              <Link
                className="text-link"
                to="/workspace/notifications/preferences"
              >
                Notification Preferences
              </Link>
            </div>
          </div>
          {!isDemoSite && <AccountIdentity />}
          <div className="panel">
            <h2>Connected Accounts</h2>
            {(["google", "github"] as const).map((p) => (
              <div className="setting-row" key={p}>
                <span>{p === "google" ? "Google" : "GitHub"}</span>
                {a.providers.includes(p) ? (
                  <span>Connected</span>
                ) : (
                  <button
                    className="button subtle"
                    disabled={task.pending}
                    onClick={() =>
                      void task.run(async () => {
                        if (a.hasPassword)
                          await authClient.reauthenticate(current);
                        const result = await authClient.link(p);
                        window.location.assign(result.url);
                      })
                    }
                  >
                    Connect
                  </button>
                )}
              </div>
            ))}
            {a.hasPassword && (
              <Field label="Current Password">
                <input
                  type="password"
                  autoComplete="current-password"
                  value={current}
                  onChange={(e) => setCurrent(e.target.value)}
                />
              </Field>
            )}
          </div>
          <form
            className="panel form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void task.run(async () => {
                await authClient.password(current, password);
                await refresh();
                navigate("/sign-in");
              });
            }}
          >
            <h2>{a.hasPassword ? "Change Password" : "Set a Password"}</h2>
            {a.hasPassword ? (
              <>
                <Field label="New Password" required>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={12}
                    maxLength={128}
                    required
                  />
                </Field>
                <button className="button" disabled={task.pending}>
                  Update Password
                </button>
              </>
            ) : (
              <Link to="/forgot-password" className="text-link">
                Set a Password by Email
              </Link>
            )}
          </form>
          <AccountAgreements />
          <ErrorBox error={task.error} />
          <UploadLibrary />
        </>
      ) : loadError ? (
        <>
          <ErrorBox error={loadError} />
          <button className="button" onClick={load}>
            Retry Loading
          </button>
        </>
      ) : session ? (
        <Link className="button" to="/sign-in?next=%2Fworkspace%2Faccount">
          Sign In
        </Link>
      ) : (
        <p>Loading account…</p>
      )}
    </>
  );
}
