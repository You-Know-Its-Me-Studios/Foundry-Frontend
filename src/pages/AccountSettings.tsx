import { useLocation } from "react-router-dom";
import { SignedInDevices } from "../components/SignedInDevices";
import { DangerZone } from "../components/DangerZone";
import { AccountExport } from "../components/DataExport";
import { AccountEmailChange } from "../components/AccountEmailChange";
import { useState } from "react";
import { Link, Navigate, useNavigate } from "../components/ApplicationNavigation";
import { Check, WarningCircle } from "@/components/icons";
import { GitHubLogo, GoogleLogo } from "../components/ProviderLogos";
import { useApp, useTask } from "../app/state";
import { AccountPage } from "../app/AccountLayout";
import { AuthenticationPassword } from "../components/AuthenticationFrame";
import { ThemeToggle } from "../components/ThemeToggle";
import { ErrorBox } from "../components/ui";
import { authClient } from "../services/api";
import { authenticationPath } from "../domain/application";
import { supportContactEmail } from "../content/legal-contact";
import "./foundry-workspace.css";
import "./foundry-settings.css";

export function AccountSettings() {
  const [current, setCurrent] = useState("");
  // Connecting a provider asks for the current password only once a provider is chosen.
  const [connecting, setConnecting] = useState<"google" | "github">();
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
      body="Manage the account you use to sign in to Foundry, Alloy, and Glint."
      className="foundry-account-settings"
    >
      {a ? (
        <div className="account-settings-columns">
          <div className="account-settings-primary">
            <section className="account-form-section">
              <div className="account-card-head">
                <h2>Email</h2>
                <span
                  className={`account-verification badge ${a.emailVerified ? "active" : "warning"}`}
                  data-verified={a.emailVerified}
                >
                  {a.emailVerified ? (
                    <Check size={14} weight="bold" />
                  ) : (
                    <WarningCircle size={14} />
                  )}
                  {a.emailVerified ? "Verified" : "Unverified"}
                </span>
              </div>
              <p className="account-email">{a.email}</p>
              <p className="muted">
                Used for sign-in, account recovery and required service notices.
              </p>
              {!a.emailVerified && (
                <Link
                  className="button subtle small"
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
                      {provider === "google" ? <GoogleLogo size={22} /> : <GitHubLogo size={22} />}
                      <strong>{provider === "google" ? "Google" : "GitHub"}</strong>
                      {a.providers.includes(provider) ? (
                        <span className="account-provider-status badge active">
                          <Check size={14} weight="bold" />
                          Connected
                        </span>
                      ) : (
                        <button
                          className="button subtle small"
                          disabled={task.pending}
                          aria-expanded={a.hasPassword ? connecting === provider : undefined}
                          onClick={() =>
                            a.hasPassword
                              ? setConnecting(connecting === provider ? undefined : provider)
                              : void task.run(async () => {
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
              {a.hasPassword && connecting && (
                <form
                  className="account-current-password"
                  onSubmit={event => {
                    event.preventDefault();
                    void task.run(async () => {
                      await authClient.reauthenticate(current);
                      const result = await authClient.link(connecting);
                      window.location.assign(result.url);
                    });
                  }}
                >
                  <AuthenticationPassword
                    label="Current Password"
                    value={current}
                    onChange={setCurrent}
                  />
                  <p className="muted small">
                    Confirm your current password to connect{" "}
                    {connecting === "google" ? "Google" : "GitHub"}.
                  </p>
                  <div className="actions">
                    <button className="button" disabled={task.pending}>
                      Continue to {connecting === "google" ? "Google" : "GitHub"}
                    </button>
                    <button
                      type="button"
                      className="button subtle"
                      onClick={() => {
                        setConnecting(undefined);
                        setCurrent("");
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </section>
            <section className="account-form-section">
              <h2>{a.hasPassword ? "Password" : "Email Sign-In"}</h2>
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
                  className="button subtle small"
                  to={authenticationPath("/forgot-password", application, accountPath)}
                >
                  Enable Email Sign-In
                </Link>
              )}
            </section>
            <section className="account-form-section">
              <h2>Appearance</h2>
              <p className="muted">Choose how Foundry looks on this device.</p>
              <ThemeToggle />
            </section>
            <ErrorBox error={task.error} />
            <SignedInDevices />
            <AccountExport />
            <DangerZone />
            <p className="small muted account-help-line">
              Authenticator and recovery options are in{" "}
              <Link className="text-link small" to={securityPath}>
                Security
              </Link>
              . Need help?{" "}
              <a
                className="text-link small account-support-link"
                href={`mailto:${supportContactEmail}?subject=Account%20Assistance`}
              >
                Contact Account Support
              </a>
            </p>
          </div>
        </div>
      ) : (
        <Link className="button" to={authenticationPath("/sign-in", application, accountPath)}>
          Sign In
        </Link>
      )}
    </AccountPage>
  );
}
