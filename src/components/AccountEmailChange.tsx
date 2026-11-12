import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { useApp, useTask } from "../app/state";
import { usePageResource } from "../app/usePageResource";
import { ServiceError } from "../domain/models";
import { authClient, request } from "../services/api";
import { ErrorBox, Field, Pending } from "./ui";

type EmailChange = { id: string; email: string; expiresAt: string };
const emailApi = {
  pending: (signal?: AbortSignal) =>
    request<{ pending: EmailChange | null }>("/auth/alloy/email", "GET", undefined, { signal }),
  start: (email: string) => request<EmailChange>("/auth/alloy/email", "POST", { email }),
  cancel: () => request("/auth/alloy/email", "DELETE"),
  confirm: (id: string, emailCode: string, factorCode?: string) =>
    request<{ email: string }>("/auth/alloy/email/confirm", "POST", { id, emailCode, factorCode })
};

/** Change the sign-in email for both apps. The current email stays active until
 * the new address is confirmed with the code sent to it, after a recent sign-in. */
export function AccountEmailChange() {
  const { account, refresh } = useApp(),
    [params] = useSearchParams();
  const state = usePageResource(
    `account-email-change:${account?.email || ""}`,
    async signal => {
      // Changing the sign-in email requires a verified current email (requireVerified),
      // so an unverified account has no pending change to read.
      const [status, email] = await Promise.all([
        authClient.mfa.status(),
        account?.emailVerified === false ? Promise.resolve({ pending: null }) : emailApi.pending(signal)
      ]);
      return { status, pending: email.pending };
    },
    { enabled: !!account }
  );
  const task = useTask();
  const [open, setOpen] = useState(false),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  const [identityCode, setIdentityCode] = useState(""),
    [emailCode, setEmailCode] = useState(""),
    [factorCode, setFactorCode] = useState("");
  const [notice, setNotice] = useState("");
  const pending = state.data?.pending,
    status = state.data?.status;
  const needsIdentity = !status?.recentPrimaryAuthentication;
  const fields = task.error instanceof ServiceError ? task.error.fields : {};
  if (!account) return null;
  const reset = () => {
    setEmail("");
    setPassword("");
    setIdentityCode("");
    setEmailCode("");
    setFactorCode("");
    task.clearError();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (task.pending || !status) return;
    setNotice("");
    void task.run(async () => {
      try {
        if (pending) {
          const result = await emailApi.confirm(
            pending.id,
            emailCode.trim(),
            factorCode.trim() || undefined
          );
          reset();
          setOpen(false);
          await refresh();
          setNotice(`Your sign-in email is now ${result.email}.`);
          return;
        }
        if (needsIdentity) {
          if (account.hasPassword) {
            await authClient.reauthenticate(password);
            setPassword("");
          } else if (status.emailConfirmation) {
            await authClient.mfa.confirmEmail(
              status.emailConfirmation.confirmationId,
              identityCode.trim()
            );
            setIdentityCode("");
          } else throw new Error("Confirm your connected sign-in first.");
        }
        const started = await emailApi.start(email.trim().toLowerCase());
        setNotice(
          `Enter the code sent to ${started.email}. Your current email stays active until you confirm.`
        );
      } finally {
        await state.refresh({ background: true });
      }
    });
  };
  const cancel = () =>
    void task.run(async () => {
      if (pending) await emailApi.cancel();
      reset();
      setOpen(false);
      setNotice("");
      await state.refresh({ background: true });
    });
  if (!open && !pending)
    return (
      <div className="account-email-change">
        <button
          type="button"
          className="button subtle"
          onClick={() => {
            setOpen(true);
            setNotice("");
          }}
        >
          Change Email
        </button>
        {notice && <p role="status">{notice}</p>}
      </div>
    );
  return (
    <form className="account-email-change form-stack" onSubmit={submit}>
      {state.error && <ErrorBox error={state.error} retry={() => void state.refresh()} />}
      {pending ? (
        <>
          <p>
            Enter the 8-digit code sent to <strong>{pending.email}</strong>. Other signed-in devices
            will be signed out.
          </p>
          <Field label="Confirmation Code" required error={fields.emailCode}>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{8}"
              maxLength={8}
              required
              value={emailCode}
              disabled={task.pending}
              onChange={event => setEmailCode(event.target.value)}
            />
          </Field>
          {status?.enabled && (
            <Field label="Authenticator or Recovery Code" required error={fields.factorCode}>
              <input
                autoComplete="one-time-code"
                maxLength={100}
                required
                value={factorCode}
                disabled={task.pending}
                onChange={event => setFactorCode(event.target.value)}
              />
            </Field>
          )}
        </>
      ) : (
        <>
          <Field label="New Email" required error={fields.email}>
            <input
              type="email"
              autoComplete="email"
              maxLength={254}
              required
              value={email}
              disabled={task.pending}
              onChange={event => setEmail(event.target.value)}
            />
          </Field>
          {params.get("reauth") === "failed" && (
            <p className="field-error">Sign-in confirmation did not complete. Try again.</p>
          )}
          {needsIdentity &&
            status &&
            (account.hasPassword ? (
              <Field label="Current Password" required error={fields.password}>
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  disabled={task.pending}
                  onChange={event => setPassword(event.target.value)}
                />
              </Field>
            ) : status.emailConfirmation ? (
              <Field label="Code Sent to Your Current Email" required error={fields.code}>
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{8}"
                  maxLength={8}
                  required
                  value={identityCode}
                  disabled={task.pending}
                  onChange={event => setIdentityCode(event.target.value)}
                />
              </Field>
            ) : (
              <div className="actions">
                {account.providers
                  .filter(
                    (provider): provider is "google" | "github" =>
                      provider === "google" || provider === "github"
                  )
                  .map(provider => (
                    <a
                      className="button subtle"
                      key={provider}
                      href={authClient.reauthenticationURL(provider, "/workspace/account")}
                    >
                      Confirm with {provider === "google" ? "Google" : "GitHub"}
                    </a>
                  ))}
              </div>
            ))}
        </>
      )}
      {!Object.keys(fields).length && <ErrorBox error={task.error} />}
      {notice && <p role="status">{notice}</p>}
      <div className="actions">
        <button className="button" disabled={task.pending || state.loading}>
          {task.pending ? <Pending /> : pending ? "Confirm New Email" : "Send Confirmation Code"}
        </button>
        <button type="button" className="button subtle" disabled={task.pending} onClick={cancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
