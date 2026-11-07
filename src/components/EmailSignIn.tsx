import { useEffect, useState } from "react";
import { useApp, useTask } from "../app/state";
import { authClient } from "../services/api";
import { ErrorBox, Pending } from "./ui";
export function EmailSignIn({ offer = false }: { offer?: boolean }) {
  const { account, application } = useApp(), task = useTask();
  const [dismissed, setDismissed] = useState(false), [sent, setSent] = useState(false);
  const key = `email-sign-in-offer:${application}`;
  const [requested, setRequested] = useState(() => { try { return sessionStorage.getItem(key) === "pending"; } catch { return false; /* Optional offer state never blocks account access. */ } });
  useEffect(() => { try { setRequested(sessionStorage.getItem(key) === "pending"); } catch { setRequested(false); } }, [key, account?.email]);
  if (!account || offer && (!requested || dismissed || account.hasPassword)) return null;
  const clearOffer = () => { try { sessionStorage.removeItem(key); } catch { /* Optional dismissal is also retained in component state. */ } };
  const dismiss = () => { clearOffer(); setDismissed(true); };
  return <section className="panel email-sign-in-methods" aria-label="Email sign-in"><h2>{account.hasPassword ? "Sign-in Methods" : "Enable Email Sign-In"}</h2><p>Account email: <strong>{account.email}</strong></p><p>{[...(account.hasPassword ? ["Email and password"] : []), ...account.providers.map(provider => provider === "github" ? "GitHub" : provider === "google" ? "Google" : provider)].join(" · ") || "No sign-in method is available."}</p><p>Enabled methods sign in to this same account, with the same profile, purchases and activity.</p>{!account.hasPassword && <><p>Adding a password is optional. Continue using your connected provider whenever you prefer.</p><button className="button subtle" disabled={task.pending || sent} onClick={() => void task.run(async () => { await authClient.forgot(account.email, application === "alloy" ? "/alloy/settings/account" : "/workspace/account"); setSent(true); clearOffer(); })}>{task.pending ? <Pending /> : sent ? "Email Requested" : "Enable Email Sign-In by Email"}</button>{sent && <p role="status">Check {account.email} for a single-use link to choose your password. The link expires in one hour.</p>}</>}<ErrorBox error={task.error} />{offer && <button className="text-link" onClick={dismiss}>Continue Without a Password</button>}</section>;
}
