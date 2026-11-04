import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CheckCircle, GithubLogo, GoogleLogo, ShieldCheck } from "@phosphor-icons/react";
import { useApp, useTask } from "../app/state";
import { AccountPage } from "../app/AccountLayout";
import { AccountIdentity } from "../components/AccountIdentity";
import { AccountAgreements } from "../components/AccountAgreements";
import { AuthenticationPassword } from "../components/AuthenticationFrame";
import { UploadLibrary } from "../components/UploadLibrary";
import { ErrorBox, Pending } from "../components/ui";
import { authClient, isDemoSite, type AuthSession } from "../services/api";
import { authenticationPath } from "../domain/application";
import "./foundry-workspace.css";

export function AccountSettings() {
  const [session, setSession] = useState<AuthSession>();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [loadError, setLoadError] = useState<Error>();
  const task = useTask();
  const { refresh, application, providers, data } = useApp();
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setSession(undefined); setLoadError(undefined);
    void authClient.session().then(value => { if (active) setSession(value); }).catch(cause => { if (active) setLoadError(cause); });
    return () => { active = false; };
  }, [data.session.profileId, attempt]);
  const a = session?.account;
  return <AccountPage title="Account & Sign-In" body="Manage the account you use to sign in to Foundry and Alloy." className="foundry-account-settings">
    {isDemoSite && <p className="demo-note">Demo Account · Passwords Are Not Stored · <Link to="/demo/inbox">Demo Inbox</Link></p>}
    {a ? <div className="account-settings-columns">
      <div className="account-settings-primary">
        <section className="account-form-section"><h2>Email</h2><p className="account-email">{a.email}<span className="account-verification"><CheckCircle size={17} />{a.emailVerified ? "Verified" : "Unverified"}</span></p><p className="muted">Used for sign-in, account recovery and required service notices.</p>{!a.emailVerified && <Link className="button subtle" to={authenticationPath("/verify-email", application, "/workspace/account")}>Verify Email</Link>}</section>
        <section className="account-form-section"><h2>Connected Accounts</h2><p className="muted">Use a connected provider to sign in to the same account.</p>
          <div className="account-provider-group">{(["google", "github"] as const).filter(provider => providers.includes(provider) || a.providers.includes(provider)).map(provider => <div className="account-provider-row" key={provider}>
            {provider === "google" ? <GoogleLogo size={22} /> : <GithubLogo size={22} />}<strong>{provider === "google" ? "Google" : "GitHub"}</strong>
            {a.providers.includes(provider) ? <span className="account-provider-status"><CheckCircle size={16} />Connected</span> : <button className="button subtle small" disabled={task.pending} onClick={() => void task.run(async () => { if (a.hasPassword) await authClient.reauthenticate(current); const result = await authClient.link(provider); window.location.assign(result.url); })}>Connect</button>}
          </div>)}</div>
          {a.hasPassword && <div className="account-current-password"><AuthenticationPassword label="Current Password" value={current} onChange={setCurrent} /><p className="muted small">Confirm your current password when connecting another sign-in provider.</p></div>}
        </section>
        <section className="account-form-section"><h2>{a.hasPassword ? "Change Password" : "Set a Password"}</h2>{a.hasPassword ? <form className="account-password-form" onSubmit={event => { event.preventDefault(); if (task.pending) return; void task.run(async () => { await authClient.password(current, password); await refresh(); navigate(authenticationPath("/sign-in", application)); }); }}><AuthenticationPassword label="New Password" value={password} onChange={setPassword} newPassword /><button className="button" disabled={task.pending}>{task.pending ? <Pending /> : "Update Password"}</button></form> : <Link className="button subtle" to={authenticationPath("/forgot-password", application, "/workspace/account")}>Set a Password by Email</Link>}</section>
        <details className="account-advanced"><summary>Account Agreements</summary><AccountAgreements /></details>
        {!isDemoSite && <details className="account-advanced"><summary>Identity Verification</summary><AccountIdentity /></details>}
        <ErrorBox error={task.error} />
        <details className="account-upload-history"><summary>Uploaded Files</summary><UploadLibrary /></details>
      </div>
      <aside className="account-settings-help"><ShieldCheck size={24} /><h2>Keep Your Account Secure</h2><p>Manage your authenticator and recovery options in Security.</p><Link className="text-link" to="/workspace/security">Account Security</Link><h3>Your Files</h3><p>Find uploads, organise folders and manage files in one place.</p><Link className="text-link" to="/workspace/files">Open My Files</Link><h3>Notification Preferences</h3><p>Choose optional In-app and Email deliveries.</p><Link className="text-link" to="/workspace/notifications/preferences">Notification Preferences</Link></aside>
    </div> : loadError ? <><ErrorBox error={loadError} /><button className="button subtle" onClick={() => setAttempt(value => value + 1)}>Retry Loading</button></> : session ? <Link className="button" to={authenticationPath("/sign-in", application, "/workspace/account")}>Sign In</Link> : <Pending label="Loading Account…" />}
  </AccountPage>;
}
