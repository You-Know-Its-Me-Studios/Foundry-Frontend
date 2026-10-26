import { useEffect, useState } from "react";
import { DiscordAccount } from "../components/Discord";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useApp, useTask } from "../app/state";
import { identityLabels } from "../domain/identity";
import { authClient, isDemoSite, type AuthSession } from "../services/api";
import { ErrorBox, Field, Pending } from "../components/ui";
import type { Profile } from "../domain/models";
import { UploadLibrary } from "../components/UploadLibrary";
const destination = (v: string | null) =>
  v?.startsWith("/") && !v.startsWith("//") && !v.includes("\\")
    ? v
    : "/workspace";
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
    { refresh } = useApp(),
    task = useTask();
  const next = destination(params.get("next"));
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [handle, setHandle] = useState(""),
    [intent, setIntent] = useState<Profile["intent"]>("both");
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
        {params.get("error") && (
          <p role="alert" className="error-box">
            {providerErrors[params.get("error")!] ||
              "Sign-in could not be completed."}
          </p>
        )}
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
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void task.run(async () => {
              if (register) {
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
                await authClient.login(email, password);
                await refresh();
                navigate(next);
              }
            });
          }}
        >
          {register && (
            <>
              <Field label="Display Name" required>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  required
                />
              </Field>
              <Field
                label="Handle"
                required
                hint="3–30 lowercase letters, numbers or underscores."
              >
                <input
                  value={handle}
                  onChange={(e) => setHandle(e.target.value.toLowerCase())}
                  pattern="[a-z0-9_]{3,30}"
                  autoComplete="username"
                  required
                />
              </Field>
            </>
          )}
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
          {register && (
            <Field label="What Brings You Here?">
              <select
                value={intent}
                onChange={(e) => setIntent(e.target.value as Profile["intent"])}
              >
                <option value="contribute">Looking for Projects</option>
                <option value="recruit">Recruiting Collaborators</option>
                <option value="both">Both</option>
              </select>
            </Field>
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
    <div className="container narrow section">
      <p className="eyebrow">Account</p>
      <h1>Verify Your Email</h1>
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
    <div className="container narrow section">
      <p className="eyebrow">Account Recovery</p>
      <h1>{reset ? "Choose a New Password" : "Reset Your Password"}</h1>
      {message ? (
        <>
          <p role="status">{message}</p>
          <Link className="button" to="/sign-in">
            Sign In
          </Link>
        </>
      ) : (
        <form
          className="panel"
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
    { refresh, account: sharedAccount } = useApp(),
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
      <h1>Account Settings</h1>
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
            {!a.emailVerified && (
              <Link className="button subtle" to="/verify-email">
                Verify Email
              </Link>
            )}
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={a.emailNotifications}
                onChange={(e) => {
                  const value = e.target.checked;
                  void task.run(async () => {
                    await authClient.settings(value);
                    setSession({
                      ...session,
                      account: { ...a, emailNotifications: value },
                    });
                  });
                }}
              />{" "}
              Email Notifications
            </label>
          </div>
          {!isDemoSite && (
            <section className="panel" aria-label="Account Identity">
              <h2>Identity Verification</h2>
              <p role="status">
                {identityLabels[sharedAccount?.identityStatus || "not-started"]}
              </p>
              {!sharedAccount?.identityVerified && (
                <Link className="text-link" to="/workspace/storefront">
                  Verify Identity
                </Link>
              )}
            </section>
          )}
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
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              void task.run(async () => {
                await authClient.password(current, password);
                await refresh();
                navigate("/sign-in");
              });
            }}
          >
            <h2>Change Password</h2>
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
          <DiscordAccount />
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
