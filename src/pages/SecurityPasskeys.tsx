import { useRef, useState } from "react";
import { useApp } from "../app/state";
import { Confirm } from "../components/ui/core";
import { ErrorBox } from "../components/ui/errors";
import { Field } from "../components/ui/field";
import { VerificationDialog } from "../components/ui/verification";
import {
  authClient,
  type MfaStatus,
  type Passkey,
  type PasskeyChange,
  type PasskeyStatus
} from "../services/api";
import {
  createPasskey,
  passkeysSupported,
  type PublicKeyCredentialCreationOptionsJSON
} from "../services/webauthn";
import { ServiceError } from "../domain/models";

const NAME_LENGTH = 60;
/** How long a prepared passkey request is reused. The server keeps it for five minutes. */
const PREPARED_MS = 4 * 60_000;
const asError = (error: unknown) =>
  error instanceof Error ? error : new Error("This action could not be completed. Please retry.");
const day = (value: string) => new Date(value).toLocaleDateString();

/** The passkeys on the account: add, rename and remove. Adding or removing one first needs the
 * same recent sign-in confirmation as an authenticator change, which this section asks for itself. */
export function PasskeySettings({
  state,
  onState,
  status,
  blocked,
  busy,
  run,
  reload,
  onConfirmationSettled
}: {
  /** `null` when the passkeys could not be loaded. */
  state: PasskeyStatus | null;
  onState: (update: (current: PasskeyStatus) => PasskeyStatus) => void;
  /** Whether the account has an authenticator, whether the sign-in was confirmed recently, and
   * an emailed code that is waiting. */
  status: Pick<MfaStatus, "enabled" | "recentPrimaryAuthentication" | "emailConfirmation">;
  /** An authenticator change is under way; it keeps the sign-in confirmation until it ends. */
  blocked: boolean;
  busy: boolean;
  /** The page's one-action-at-a-time lock. */
  run: (task: () => Promise<void>) => Promise<void>;
  reload: () => Promise<void>;
  /** A sign-in confirmation this section asked for was used or dropped. */
  onConfirmationSettled: () => void;
}) {
  const { account, providers } = useApp();
  const [error, setError] = useState<Error>();
  const [message, setMessage] = useState("");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [emailDialog, setEmailDialog] = useState(true);
  const [renaming, setRenaming] = useState<{ id: string; name: string }>();
  const [removing, setRemoving] = useState<Passkey>();
  const removed = useRef(false);
  // An account with an authenticator enters a code from it to add a passkey.
  const [factorPrompt, setFactorPrompt] = useState(false);
  // A request the server already prepared, kept so a dismissed device prompt can be tried again
  // without spending another authenticator or recovery code.
  const prepared = useRef<
    { options: PublicKeyCredentialCreationOptionsJSON; expires: number } | undefined
  >(undefined);
  const preparedOptions = () =>
    prepared.current && prepared.current.expires > Date.now() ? prepared.current.options : undefined;

  /** Failures show here, beside the passkeys, and the server's view is read again. */
  const act = (task: () => Promise<void>) =>
    run(async () => {
      setError(undefined);
      setMessage("");
      try {
        await task();
      } catch (failure) {
        setError(asError(failure));
        await reload().catch(() => undefined);
      }
    });

  if (!state)
    return (
      <section className="settings-band security-passkeys-band" aria-labelledby="passkeys-heading">
        <div className="settings-band-meta">
          <h2 id="passkeys-heading">Passkeys</h2>
          <p className="settings-band-desc">
            Sign in with your fingerprint, face, or device PIN instead of your password.
          </p>
        </div>
        <div className="settings-band-body panel form-stack security-passkeys settings-card">
          <p role="alert">Your passkeys could not be loaded.</p>
          <div className="actions">
            <button type="button" className="button subtle small" disabled={busy} onClick={() => void run(reload)}>
              Retry Loading
            </button>
          </div>
        </div>
      </section>
    );

  const recent = status.recentPrimaryAuthentication;
  const pending = blocked ? undefined : state.pending;
  const confirming = !!pending && !recent;
  const naming = !blocked && !confirming && (adding || pending?.action === "add");
  const removal =
    blocked || confirming
      ? undefined
      : removing ||
        (pending?.action === "remove"
          ? state.passkeys.find(passkey => passkey.id === pending.id)
          : undefined);
  const full = state.passkeys.length >= state.limit;
  const supported = passkeysSupported();
  const idle = !blocked && !pending && !adding && !renaming;

  const settleConfirmation = () => {
    setPassword("");
    setEmailDialog(true);
    onConfirmationSettled();
  };
  /** Asks for the change. When the sign-in must be confirmed first, the change waits with the
   * session and this section shows the confirmation; otherwise it goes straight on. */
  const begin = (change: PasskeyChange, proceed: () => void) =>
    act(async () => {
      const { confirmationRequired } = await authClient.passkeys.change(change);
      if (confirmationRequired) await reload();
      else {
        onState(current => ({ ...current, pending: undefined }));
        proceed();
      }
    });
  const create = (code?: string) =>
    act(async () => {
      // The form stays open when the device prompt is dismissed or fails.
      setAdding(true);
      let passkey: Passkey;
      try {
        let options = preparedOptions();
        if (!options) {
          options = await authClient.passkeys.registrationOptions(code);
          prepared.current = { options, expires: Date.now() + PREPARED_MS };
        }
        // Any code asked for was accepted.
        setFactorPrompt(false);
        const response = await createPasskey(options);
        passkey = await authClient.passkeys.register(name.trim(), response);
      } catch (failure) {
        if (failure instanceof ServiceError) {
          // The confirmation lasts five minutes; one that lapsed while naming the passkey is asked
          // for again. A prepared request is kept for after it.
          if (failure.code === "PERMISSION") {
            const { confirmationRequired } = await authClient.passkeys.change({ action: "add" });
            if (confirmationRequired) {
              setFactorPrompt(false);
              await reload();
              return;
            }
          }
          // Any other refusal means the prepared request is spent or was never made.
          prepared.current = undefined;
        }
        throw failure;
      }
      prepared.current = undefined;
      onState(current => ({
        ...current,
        passkeys: [...current.passkeys, passkey],
        pending: undefined
      }));
      setAdding(false);
      setName("");
      settleConfirmation();
      setMessage("Passkey added.");
    });
  const cancel = () =>
    act(async () => {
      await authClient.passkeys.cancelChange();
      prepared.current = undefined;
      setFactorPrompt(false);
      setAdding(false);
      setName("");
      setRemoving(undefined);
      settleConfirmation();
      await reload();
    });

  return (
    <section className="settings-band security-passkeys-band" aria-labelledby="passkeys-heading">
      <div className="settings-band-meta">
        <div className="settings-band-head">
          <h2 id="passkeys-heading">Passkeys</h2>
          <span className="settings-meta-count">
            {state.passkeys.length} / {state.limit}
          </span>
        </div>
        <p className="settings-band-desc">
          Sign in with your fingerprint, face, or device PIN instead of your password.
        </p>
      </div>
      <div className="settings-band-body panel form-stack security-passkeys settings-card">
        {state.passkeys.length ? (
          <div className="settings-table-wrap">
            <table className="settings-table passkey-table" aria-label="Registered passkeys">
              <thead>
                <tr>
                  <th scope="col">Passkey</th>
                  <th scope="col">Added</th>
                  <th scope="col">Last Used</th>
                  <th scope="col" className="is-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {state.passkeys.map(passkey => (
                  <tr key={passkey.id}>
                    {renaming?.id === passkey.id ? (
                      <td colSpan={4}>
                        <form
                          className="form-stack passkey-rename-form"
                          onSubmit={event => {
                            event.preventDefault();
                            void act(async () => {
                              const updated = await authClient.passkeys.rename(
                                passkey.id,
                                renaming.name.trim()
                              );
                              onState(current => ({
                                ...current,
                                passkeys: current.passkeys.map(item =>
                                  item.id === updated.id ? updated : item
                                )
                              }));
                              setRenaming(undefined);
                              setMessage("Passkey renamed.");
                            });
                          }}
                        >
                          <Field label="Passkey Name" required>
                            <input
                              value={renaming.name}
                              maxLength={NAME_LENGTH}
                              autoComplete="off"
                              autoFocus
                              required
                              onChange={event => setRenaming({ id: passkey.id, name: event.target.value })}
                            />
                          </Field>
                          <div className="actions">
                            <button className="button small" disabled={busy || !renaming.name.trim()}>
                              Save Name
                            </button>
                            <button
                              type="button"
                              className="button subtle small"
                              disabled={busy}
                              onClick={() => setRenaming(undefined)}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      </td>
                    ) : (
                      <>
                        <td className="passkey-col-primary">
                          <strong className="passkey-name">{passkey.name}</strong>
                        </td>
                        <td className="passkey-col-added settings-tabular muted">
                          <span className="passkey-mobile-prefix">Added </span>
                          {day(passkey.createdAt)}
                        </td>
                        <td className="passkey-col-used settings-tabular muted">
                          {passkey.lastUsedAt ? (
                            <>
                              <span className="passkey-mobile-prefix">Last used </span>
                              {day(passkey.lastUsedAt)}
                            </>
                          ) : (
                            "Not used yet"
                          )}
                        </td>
                        <td className="passkey-col-actions is-actions">
                          <div className="actions">
                            <button
                              type="button"
                              className="button subtle small"
                              disabled={busy || !idle}
                              onClick={() => {
                                setError(undefined);
                                setMessage("");
                                setRenaming({ id: passkey.id, name: passkey.name });
                              }}
                            >
                              Rename
                            </button>
                            <button
                              type="button"
                              className="button subtle small"
                              disabled={busy || !idle}
                              onClick={() =>
                                void begin({ action: "remove", id: passkey.id }, () => setRemoving(passkey))
                              }
                            >
                              Remove
                            </button>
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted small">No passkeys registered on this account yet.</p>
        )}
        <ErrorBox error={error} />
        {message && <p role="status">{message}</p>}
        {confirming && pending && (
          <section className="security-reauth form-stack" aria-labelledby="passkey-confirm-heading">
            <h3 id="passkey-confirm-heading">Confirm Your Sign-In</h3>
            <p>
              {pending.action === "add"
                ? "Confirm it’s you before adding a passkey."
                : "Confirm it’s you before removing this passkey."}
            </p>
            {status.emailConfirmation && emailDialog && (
              <VerificationDialog
                title="Confirm Your Sign-In"
                description="Enter the 6-digit code sent to your account email."
                verifyLabel="Confirm Code"
                busy={busy || undefined}
                error={error}
                onCancel={() => setEmailDialog(false)}
                onVerify={code => {
                  const confirmation = status.emailConfirmation!;
                  return act(async () => {
                    await authClient.mfa.confirmEmail(confirmation.confirmationId, code);
                    settleConfirmation();
                    await reload();
                  });
                }}
              />
            )}
            {account?.hasPassword && (
              <form
                id="passkey-password-confirmation"
                className="form-stack"
                onSubmit={event => {
                  event.preventDefault();
                  void act(async () => {
                    await authClient.reauthenticate(password);
                    settleConfirmation();
                    await reload();
                  });
                }}
              >
                <Field label="Current Password" required>
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    maxLength={128}
                    onChange={event => setPassword(event.target.value)}
                    required
                  />
                </Field>
              </form>
            )}
            <div className="actions">
              {status.emailConfirmation && (
                <button
                  type="button"
                  className="button"
                  disabled={busy}
                  onClick={() => setEmailDialog(true)}
                >
                  Enter Email Code
                </button>
              )}
              {account?.hasPassword && (
                <button form="passkey-password-confirmation" className="button" disabled={busy}>
                  Confirm Password
                </button>
              )}
              {!account?.hasPassword &&
                (["google", "github"] as const)
                  .filter(
                    provider => account?.providers.includes(provider) && providers.includes(provider)
                  )
                  .map(provider => (
                    <a
                      className="button subtle"
                      key={provider}
                      href={authClient.reauthenticationURL(provider, "/workspace/security")}
                    >
                      Confirm with {provider === "google" ? "Google" : "GitHub"}
                    </a>
                  ))}
              <button
                type="button"
                className="button subtle"
                disabled={busy}
                onClick={() => void cancel()}
              >
                Cancel
              </button>
            </div>
          </section>
        )}
        {naming && (
          <form
            className="security-change form-stack"
            onSubmit={event => {
              event.preventDefault();
              if (status.enabled && !preparedOptions()) {
                setError(undefined);
                setMessage("");
                setFactorPrompt(true);
              } else void create();
            }}
          >
            <Field
              label="Passkey Name"
              hint="A name helps you tell your passkeys apart, like “Work laptop”."
              required
            >
              <input
                value={name}
                maxLength={NAME_LENGTH}
                autoComplete="off"
                autoFocus
                required
                onChange={event => setName(event.target.value)}
              />
            </Field>
            <div className="actions">
              <button className="button" disabled={busy || !name.trim() || !supported}>
                Create Passkey
              </button>
              <button
                type="button"
                className="button subtle"
                disabled={busy}
                onClick={() => void cancel()}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
        {!supported ? (
          <p className="small muted">This browser does not support passkeys.</p>
        ) : full ? (
          <p className="small muted">
            You have {state.limit} passkeys, the most an account can hold. Remove one to add another.
          </p>
        ) : (
          !confirming &&
          !naming && (
            <div className="actions">
              <button
                type="button"
                className="button subtle small"
                disabled={busy || !idle}
                onClick={() => void begin({ action: "add" }, () => setAdding(true))}
              >
                Add a Passkey
              </button>
            </div>
          )
        )}
        {naming && factorPrompt && (
          <VerificationDialog
            title="Create Passkey"
            description="Enter a code from your authenticator app to add this passkey."
            kind="authenticator"
            recovery
            verifyLabel="Create Passkey"
            busy={busy || undefined}
            error={error}
            onCancel={() => setFactorPrompt(false)}
            onVerify={code => create(code)}
          />
        )}
        {removal && (
          <Confirm
            title="Remove This Passkey?"
            body={`You won’t be able to sign in with “${removal.name}” anymore. Delete it from your device or password manager too.`}
            confirmLabel="Remove Passkey"
            onConfirm={async () => {
              await authClient.passkeys.remove(removal.id);
              removed.current = true;
            }}
            onClose={() => {
              const done = removed.current;
              removed.current = false;
              if (!done) {
                // A removal that waited on a confirmation is dropped with it; a failed one may have
                // left the list out of date.
                if (state.pending) void cancel();
                else {
                  setRemoving(undefined);
                  void run(reload);
                }
                return;
              }
              setRemoving(undefined);
              onState(current => ({
                ...current,
                passkeys: current.passkeys.filter(passkey => passkey.id !== removal.id),
                pending: undefined
              }));
              settleConfirmation();
              setError(undefined);
              setMessage("Passkey removed.");
            }}
          />
        )}
      </div>
    </section>
  );
}
