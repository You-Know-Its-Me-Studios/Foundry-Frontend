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

export function AccountSettings({ embedded = false }: { embedded?: boolean }) {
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
  if (!embedded && (location.hash === "#identity" || new URLSearchParams(location.search).has("identity")))
    return <Navigate replace to={`${securityPath}${location.search}#identity`} />;
  if (!embedded && location.hash === "#agreements") return <Navigate replace to="/workspace/agreements" />;
  const Heading = embedded ? "h3" : "h2";
  const content = a ? (
    <div className="account-settings-columns">
      <div className="account-settings-primary settings-stack">
        <section className="settings-band" aria-labelledby="account-email-heading">
          <div className="settings-band-meta">
            <Heading id="account-email-heading">Email</Heading>
            <p className="settings-band-desc">
              Used for sign-in, account recovery, and required service notices.
            </p>
          </div>
              <div className="settings-band-body settings-card">
                <div className="settings-row">
                  <div className="settings-row-main">
                    <p className="account-email">{a.email}</p>
                    <p className="small muted">Primary account address</p>
                  </div>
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
                {!a.emailVerified && (
                  <div className="actions">
                    <Link
                      className="button subtle small"
                      to={authenticationPath("/verify-email", application, accountPath)}
                    >
                      Verify Email
                    </Link>
                  </div>
                )}
                {a.emailVerified && <AccountEmailChange />}
              </div>
            </section>

            <section className="settings-band" aria-labelledby="account-providers-heading">
              <div className="settings-band-meta">
                <Heading id="account-providers-heading">Connected Accounts</Heading>
                <p className="settings-band-desc">
                  Sign in with Google or GitHub using the same Foundry identity.
                </p>
              </div>
              <div className="settings-band-body settings-card">
                <div className="account-provider-group">
                  {(["google", "github"] as const)
                    .filter(
                      provider => providers.includes(provider) || a.providers.includes(provider)
                    )
                    .map(provider => (
                      <div className="account-provider-row" key={provider}>
                        {provider === "google" ? <GoogleLogo size={20} /> : <GitHubLogo size={20} />}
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
              </div>
            </section>

            <section className="settings-band" aria-labelledby="account-password-heading">
              <div className="settings-band-meta">
                <Heading id="account-password-heading">
                  {a.hasPassword ? "Password" : "Email Sign-In"}
                </Heading>
                <p className="settings-band-desc">
                  {a.hasPassword
                    ? "Rotate your password periodically to protect your studio account."
                    : "Add a password to sign in directly with your email address."}
                </p>
              </div>
              <div className="settings-band-body settings-card">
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
                    <div className="settings-field-grid">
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
                    </div>
                    <div className="actions">
                      <button className="button" disabled={task.pending}>
                        {"Update Password"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="actions">
                    <Link
                      className="button subtle small"
                      to={authenticationPath("/forgot-password", application, accountPath)}
                    >
                      Enable Email Sign-In
                    </Link>
                  </div>
                )}
              </div>
            </section>

            <section className="settings-band" aria-labelledby="account-appearance-heading">
              <div className="settings-band-meta">
                <Heading id="account-appearance-heading">Appearance</Heading>
                <p className="settings-band-desc">
                  Choose light or dark mode across Foundry, Alloy, and Glint on this device.
                </p>
              </div>
              <div className="settings-band-body settings-card">
                <div className="settings-row">
                  <div className="settings-row-main">
                    <strong>Theme</strong>
                    <p className="small muted">Applies immediately to this browser.</p>
                  </div>
                  <ThemeToggle />
                </div>
              </div>
            </section>

            <ErrorBox error={task.error} />

            <div className="settings-band settings-band--delegated">
              <div className="settings-band-meta">
                <p className="settings-band-title">Signed-In Devices</p>
                <p className="settings-band-desc">
                  Inspect active browser sessions across Foundry and Alloy and revoke access anytime.
                </p>
              </div>
              <div className="settings-band-body">
                <SignedInDevices />
              </div>
            </div>

            <div className="settings-band settings-band--delegated">
              <div className="settings-band-meta">
                <p className="settings-band-title">Data Export</p>
                <p className="settings-band-desc">
                  Download a complete archive of your account records, uploads, and owned Hubs.
                </p>
              </div>
              <div className="settings-band-body">
                <AccountExport />
              </div>
            </div>

            <div className="settings-band settings-band--delegated settings-band--danger">
              <div className="settings-band-meta">
                <p className="settings-band-title is-danger">Danger Zone</p>
                <p className="settings-band-desc">
                  Schedule account deletion or stop a pending deletion before it runs.
                </p>
              </div>
              <div className="settings-band-body">
                <DangerZone />
              </div>
            </div>

            <p className="small muted account-help-line">
              Authenticator and recovery options are in{" "}
              {embedded ? (
                <a className="text-link small" href="#security">
                  Security
                </a>
              ) : (
                <Link className="text-link small" to={securityPath}>
                  Security
                </Link>
              )}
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
  );
  if (embedded) {
    return <div className="unified-settings-subpage foundry-account-settings">{content}</div>;
  }
  return (
    <AccountPage
      title="Account & Sign-In"
      body="Manage the account you use to sign in to Foundry, Alloy, and Glint."
      className="foundry-account-settings"
    >
      {content}
    </AccountPage>
  );
}
