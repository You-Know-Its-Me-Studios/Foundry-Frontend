import { useLocation } from "react-router-dom";
import { SignedInDevices } from "../components/SignedInDevices";
import { DangerZone } from "../components/DangerZone";
import { AccountEmailChange } from "../components/AccountEmailChange";
import { useState } from "react";
import { Link, Navigate, useNavigate } from "../components/ApplicationNavigation";
import {
  CheckCircle,
  WarningCircle,
  GithubLogo,
  GoogleLogo,
  ShieldCheck
} from "@phosphor-icons/react";
import { useApp, useTask } from "../app/state";
import { AccountPage } from "../app/AccountLayout";
import { AuthenticationPassword } from "../components/AuthenticationFrame";
import { ErrorBox } from "../components/ui";
import { authClient } from "../services/api";
import { authenticationPath } from "../domain/application";
import { supportContactEmail } from "../content/legal-contact";
import "./foundry-workspace.css";

export function AccountSettings() {
  const [current, setCurrent] = useState("");
  const [passwordCurrent, setPasswordCurrent] = useState("");
  const [password, setPassword] = useState("");
  const task = useTask();
  const { refresh, application, providers, account: a } = useApp();
  const navigate = useNavigate(),
    location = useLocation();
  const accountPath = "/workspace/account",
    securityPath = "/workspace/security";
  if (location.hash === "#identity" || new URLSearchParams(location.search).has("identity"))
    return <Navigate replace to={`${securityPath}${location.search}#identity`} />;
  if (location.hash === "#agreements") return <Navigate replace to="/workspace/agreements" />;
  return (
    <AccountPage
      title="Account & Sign-In"
      body="Manage the account you use to sign in to Foundry and Alloy."
      className="foundry-account-settings"
    >
      {a ? (
        <div className="account-settings-columns">
          <div className="account-settings-primary">
            <section className="account-form-section">
              <h2>Email</h2>
              <p className="account-email">
                {a.email}
                <span className="account-verification" data-verified={a.emailVerified}>
                  {a.emailVerified ? <CheckCircle size={17} /> : <WarningCircle size={17} />}
                  {a.emailVerified ? "Verified" : "Unverified"}
                </span>
              </p>
              <p className="muted">
                Used for sign-in, account recovery and required service notices.
              </p>
              {!a.emailVerified && (
                <Link
                  className="button subtle"
                  to={authenticationPath("/verify-email", application, accountPath)}
                >
                  Verify Email
                </Link>
              )}
              {a.emailVerified && <AccountEmailChange />}
            </section>
            <section className="account-form-section">
              <h2>Connected Accounts</h2>
              <p className="muted">Use a connected provider to sign in to the same account.</p>
              <div className="account-provider-group">
                {(["google", "github"] as const)
                  .filter(
                    provider => providers.includes(provider) || a.providers.includes(provider)
                  )
                  .map(provider => (
                    <div className="account-provider-row" key={provider}>
                      {provider === "google" ? <GoogleLogo size={22} /> : <GithubLogo size={22} />}
                      <strong>{provider === "google" ? "Google" : "GitHub"}</strong>
                      {a.providers.includes(provider) ? (
                        <span className="account-provider-status">
                          <CheckCircle size={16} />
                          Connected
                        </span>
                      ) : (
                        <button
                          className="button subtle small"
                          disabled={task.pending}
                          onClick={() =>
                            void task.run(async () => {
                              if (a.hasPassword) await authClient.reauthenticate(current);
                              const result = await authClient.link(provider);
                              window.location.assign(result.url);
                            })
                          }
                        >
                          Connect
                        </button>
                      )}
                    </div>
                  ))}
              </div>
              {a.hasPassword && (
                <div className="account-current-password">
                  <AuthenticationPassword
                    label="Current Password"
                    value={current}
                    onChange={setCurrent}
                  />
                  <p className="muted small">
                    Confirm your current password when connecting another sign-in provider.
                  </p>
                </div>
              )}
            </section>
            <section className="account-form-section">
              <h2>{a.hasPassword ? "Change Password" : "Email Sign-In"}</h2>
              {a.hasPassword ? (
                <form
                  className="account-password-form"
                  onSubmit={event => {
                    event.preventDefault();
                    if (task.pending) return;
                    void task.run(async () => {
                      await authClient.password(passwordCurrent, password);
                      await refresh();
                      navigate(authenticationPath("/sign-in", application));
                    });
                  }}
                >
                  <AuthenticationPassword
                    label="Current Password"
                    value={passwordCurrent}
                    onChange={setPasswordCurrent}
                  />
                  <AuthenticationPassword
                    label="New Password"
                    value={password}
                    onChange={setPassword}
                    newPassword
                  />
                  <button className="button" disabled={task.pending}>
                    {"Update Password"}
                  </button>
                </form>
              ) : (
                <Link
                  className="button subtle"
                  to={authenticationPath("/forgot-password", application, accountPath)}
                >
                  Enable Email Sign-In
                </Link>
              )}
            </section>
            <ErrorBox error={task.error} />
            <SignedInDevices />
            <DangerZone />
          </div>
          <aside className="account-settings-help">
            <ShieldCheck size={24} />
            <h2>Keep Your Account Secure</h2>
            <p>Manage your authenticator and recovery options in Security.</p>
            <Link className="text-link" to={securityPath}>
              Account Security
            </Link>
            <a className="text-link" href={`mailto:${supportContactEmail}?subject=Account%20Assistance`}>Contact Account Support</a>
            <h3>Notification Preferences</h3>
            <p>Choose optional in-app and email notifications.</p>
            <Link className="text-link" to="/workspace/notifications/preferences">
              Notification Preferences
            </Link>
          </aside>
        </div>
      ) : (
        <Link className="button" to={authenticationPath("/sign-in", application, accountPath)}>
          Sign In
        </Link>
      )}
    </AccountPage>
  );
}
