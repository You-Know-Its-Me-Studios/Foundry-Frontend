import { currentApplication } from "../services/application";
import { ProfileNames } from "../components/ProfileNames";
import { useEffect, useState } from "react";
import { AccountAgreements } from "../components/AccountAgreements";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useApp, useTask } from "../app/state";
import { AccountIdentity } from "../components/AccountIdentity";
import { authClient, isDemoSite, type AuthSession, type LoginResult, type RegistrationTerms } from "../services/api";
import { ServiceError } from "../domain/models";
import { ErrorBox, Field, Pending, PageHead } from "../components/ui";
import { UploadLibrary } from "../components/UploadLibrary";
import { AuthenticationFrame, AuthenticationPassword } from "../components/AuthenticationFrame";
import { authenticationPath, authenticationResultDestination, onboardingPath, safeApplicationDestination } from "../domain/application";
const providerErrors: Record<string, string> = {
  "oauth-state": "Your sign-in request expired. Please try again.",
  "oauth-cancelled": "Sign-in was cancelled.",
  "oauth-failed": "Provider sign-in could not be completed. Please try again.",
  "verified-email-required": "Your provider must share a verified email address.",
  "account-link-required": "Sign in to your existing account, then link this provider in Account Settings.",
};
export function Authentication({ register = false }: { register?: boolean }) {
  const [params] = useSearchParams(), navigate = useNavigate(), app = useApp(), task = useTask();
  const { application, refresh, mfaChallenge, providers, appLoading, loadError } = app;
  const appName = application === "alloy" ? "Alloy" : "Foundry", next = safeApplicationDestination(params.get("next"), application);
  const [providerError, setProviderError] = useState<Error>(), [ssoNotice, setSsoNotice] = useState("");
  const [email, setEmail] = useState(""), [password, setPassword] = useState(""), [name, setName] = useState(""), [handle, setHandle] = useState("");
  const [terms, setTerms] = useState<RegistrationTerms>(), [termsError, setTermsError] = useState<Error>(), [termsRevision, setTermsRevision] = useState(0);
  const reloadTerms = () => { setTerms(undefined); setTermsError(undefined); setTermsRevision(value => value + 1); };
  useEffect(() => {
    if (!register) return;
    const controller = new AbortController();
    setTerms(undefined); setTermsError(undefined);
    void authClient.registrationTerms(controller.signal).then(value => { if (!controller.signal.aborted) setTerms(value); }).catch(error => { if (!controller.signal.aborted) setTermsError(error); });
    return () => controller.abort();
  }, [register, application, termsRevision]);
  const providerRegistration = register && params.get("provider") === "connected";
  useEffect(() => {
    if (!providerRegistration) return;
    let active = true;
    void authClient.registration().then(value => { if (active) setName(value.name); }).catch(error => { if (active) setProviderError(error); });
    return () => { active = false; };
  }, [providerRegistration]);
  async function finish(result: LoginResult) {
    await refresh();
    if (currentApplication() !== application) return;
    if (result.mfaRequired) { navigate(authenticationPath("/sign-in/mfa", application, next)); return; }
    navigate(result.emailVerified ? authenticationResultDestination(result.next, application, next) : authenticationPath("/verify-email", application, next));
  }
  if (mfaChallenge) return <Navigate replace to={authenticationPath("/sign-in/mfa", application, next)} />;
  return <AuthenticationFrame>
    <h1>{register ? `Create Your ${appName} Account` : `Sign In to ${appName}`}</h1>
    <p>{register ? "Use one account for Foundry and Alloy. Each app keeps its own sign-in session." : "Welcome back. Continue with your account."}</p>
    <ErrorBox error={providerError} />
    {params.get("error") && <p role="alert" className="error-box">{providerErrors[params.get("error")!] || "Sign-in could not be completed."}</p>}
    {!register && <div className="authentication-sso"><button type="button" className="button subtle full" disabled={task.pending || appLoading} onClick={() => void task.run(async () => {
      setSsoNotice("");
      try { await finish(await authClient.sso(next)); }
      catch (error) { if (error && typeof error === "object" && "code" in error && error.code === "NO_SSO_SESSION") setSsoNotice(providers.length ? "Enter your email and password, or use a sign-in provider below." : "Enter your email and password to continue."); else throw error; }
    })}>Continue with Your Signed-In Account</button><p role={ssoNotice ? "status" : undefined}>{ssoNotice || `Already signed in to ${application === "alloy" ? "Foundry" : "Alloy"}? Continue without entering your password.`}</p></div>}
    <form className="form-stack" onSubmit={event => {
      event.preventDefault();
      if (register && !terms) return;
      void task.run(async () => {
        try {
        const acceptedTerms = terms && { policyId: terms.policyId, digest: terms.digest, statement: terms.statement };
        if (providerRegistration) {
          const result = await authClient.completeRegistration(name, handle, acceptedTerms!);
          await refresh();
          if (currentApplication() !== application) return;
          navigate(authenticationResultDestination(result.next, application, next));
        } else if (register) {
          const result = await authClient.register({ email, password, name, handle, intent: "explore", next, terms: acceptedTerms! });
          await refresh();
          if (currentApplication() !== application) return;
          navigate(authenticationPath("/verify-email", application, next, result.emailStatus === "failed" ? { delivery: "failed" } : {}));
        } else await finish(await authClient.login(email, password, next));
        } catch (error) {
          if (register && error instanceof ServiceError && error.fields?.terms) reloadTerms();
          throw error;
        }
      });
    }}>
      {register && <ProfileNames name={name} handle={handle} errors={task.error?.fields} onChange={value => { if (value.name !== undefined) setName(value.name); if (value.handle !== undefined) setHandle(value.handle); task.clearError(); }} />}
      {!providerRegistration && <><Field label="Email" required><input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" maxLength={254} required /></Field><AuthenticationPassword value={password} onChange={setPassword} newPassword={register} />{!register && <div className="authentication-recovery"><Link to={authenticationPath("/forgot-password", application, next)}>Forgot Password?</Link></div>}</>}
      <ErrorBox error={task.error} />
      <button className="button full" disabled={task.pending || appLoading || register && !terms}>{task.pending ? <Pending /> : register ? "Create Account" : "Sign In"}</button>
    </form>
    {!providerRegistration && providers.length > 0 && <><div className="authentication-divider">Or Continue with</div><div className="authentication-providers">{providers.map(provider => <a key={provider} className="button subtle" href={authClient.providerURL(provider, next)}>{provider === "google" ? "Google" : "GitHub"}</a>)}</div></>}
    {appLoading && !loadError && <p role="status" className="small muted">Loading Sign-In Options…</p>}
    {loadError && <><ErrorBox error={loadError} /><button className="button subtle" onClick={() => void refresh()}>Retry Sign-In Options</button></>}
    <p className="authentication-alternative">{register ? "Already have an account?" : "New here?"} <Link to={authenticationPath(register ? "/sign-in" : "/register", application, next)}>{register ? "Sign In" : "Create an Account"}</Link></p>
    {register && <div className="authentication-consent">
      <p>Accounts are for adults aged 18 and older. {terms && terms.statement.split(/(Terms of Service|Community Guidelines)/).map((part, index) => part === "Terms of Service" ? <Link key={index} to={terms.url}>{part}</Link> : part === "Community Guidelines" ? <Link key={index} to="/guidelines">{part}</Link> : part)} See our <Link to="/privacy">Privacy Policy</Link>.</p>
      {!terms && !termsError && <p role="status">Loading the Terms of Service…</p>}
      {termsError && <><ErrorBox error={termsError} /><button type="button" className="button subtle" onClick={reloadTerms}>Retry Terms of Service</button></>}
    </div>}
  </AuthenticationFrame>;
}
export function EmailVerification() {
  const [params] = useSearchParams(), [done, setDone] = useState(false), [continueTo, setContinueTo] = useState<string>(), task = useTask(), { application, refresh } = useApp();
  const token = params.get("token"), next = safeApplicationDestination(params.get("next"), application);
  return <AuthenticationFrame><h1>Verify Your Email</h1>{done ? <><p>Your email is verified.</p><Link className="button full" to={continueTo || authenticationPath("/sign-in", application, next)}>Continue</Link></> : <>
    <p>{params.get("delivery") === "failed" ? "Your verification email could not be sent. Try again below." : token ? "Confirm the email address for your account." : "Check your inbox for a verification link."}</p>
    <button className="button full" disabled={task.pending} onClick={() => void task.run(async () => {
      if (token) {
        const result = await authClient.verify(token);
        const session = await authClient.session();
        await refresh();
        const final = safeApplicationDestination(result.next || next, application);
        setContinueTo(!session.profileId ? authenticationPath("/sign-in", application, final) : session.account?.onboardingRequired ? onboardingPath(application, final) : final);
        setDone(true);
      } else await authClient.resend(next);
    }, token ? undefined : "Verification email accepted for delivery.")}>{task.pending ? <Pending /> : token ? "Verify Email" : "Resend Verification Email"}</button>
    <ErrorBox error={task.error} /><p className="authentication-alternative"><Link to={authenticationPath("/sign-in", application, next)}>Back to Sign In</Link></p>
  </>}</AuthenticationFrame>;
}
export function PasswordRecovery({ reset = false }: { reset?: boolean }) {
  const [params] = useSearchParams(), [email, setEmail] = useState(""), [password, setPassword] = useState(""), [message, setMessage] = useState(""), [resetNext, setResetNext] = useState<string>(), task = useTask(), { application } = useApp();
  const next = safeApplicationDestination(params.get("next"), application);
  return <AuthenticationFrame><h1>{reset ? "Choose Your Password" : "Reset Your Password"}</h1>{message ? <><p role="status">{message}</p><Link className="button full" to={resetNext || authenticationPath("/sign-in", application, next)}>Sign In</Link></> : <>
    <p>{reset ? "Choose a password with at least 12 characters." : "Enter your account email to request a password reset link."}</p>
    <form className="form-stack" onSubmit={event => { event.preventDefault(); void task.run(async () => {
      if (reset) { const result = await authClient.reset(params.get("token") || "", password); if (result.next.startsWith("/sign-in?")) { const restored = new URLSearchParams(result.next.split("?")[1]); setResetNext(authenticationPath("/sign-in", application, restored.get("next") || next)); } setMessage("Your password has been updated. Sign in again."); }
      else setMessage((await authClient.forgot(email, next)).message);
    }); }}>
      {reset ? <AuthenticationPassword label="New Password" value={password} onChange={setPassword} newPassword /> : <Field label="Email" required><input type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required maxLength={254} /></Field>}
      <ErrorBox error={task.error} /><button className="button full" disabled={task.pending}>{task.pending ? <Pending /> : reset ? "Update Password" : "Request Reset Link"}</button>
    </form><p className="authentication-alternative"><Link to={authenticationPath("/sign-in", application, next)}>Back to Sign In</Link></p>
  </>}</AuthenticationFrame>;
}
export function AccountSettings() {
  const [session, setSession] = useState<AuthSession>(),
    [current, setCurrent] = useState(""),
    [password, setPassword] = useState(""),
    task = useTask(),
    { refresh, application, providers } = useApp(),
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
      <PageHead variant="operational" title="Account Settings" />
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
                <Link className="button subtle" to={authenticationPath("/verify-email", application, "/workspace/account")}>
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
            {(["google", "github"] as const).filter(p => providers.includes(p) || a.providers.includes(p)).map((p) => (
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
                navigate(authenticationPath("/sign-in", application));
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
              <Link to={authenticationPath("/forgot-password", application, "/workspace/account")} className="text-link">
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
        <Link className="button" to={authenticationPath("/sign-in", application, "/workspace/account")}>
          Sign In
        </Link>
      ) : (
        <p>Loading account…</p>
      )}
    </>
  );
}
