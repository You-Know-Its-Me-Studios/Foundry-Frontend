import { alloyPath } from "../domain/origins";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { useApp, usePerson } from "../app/state";
import { ServiceError, type Profile } from "../domain/models";
import { authClient } from "../services/api";
import { alloyApi, type EmailChange } from "./api";
import { errorText, useAction, useAlloy, useResource } from "./state";
import { ErrorNotice, Select } from "./ui";
import { ProfilePhotoField } from "../components/ProfilePhotoField";

export function ProfileVisibility({
  onStateChange,
}: { onStateChange?: (state: "saving" | "saved" | "failed") => void } = {}) {
  const person = usePerson()!,
    { refresh } = useApp();
  const saved = useRef(person.visibility);
  const [value, setValue] = useState(person.visibility),
    [feedback, setFeedback] = useState("");
  const action = useAction();
  useEffect(() => {
    saved.current = person.visibility;
    if (!action.pending) setValue(person.visibility);
  }, [person.visibility]);
  return (
    <div className="alloy-visibility-setting">
      <label className="alloy-setting-row">
        <span>
          <strong>Profile Visibility</strong>
          <small>
            Uses your shared Foundry profile visibility. Existing conversations
            remain available.
          </small>
        </span>
        <Select
          aria-label="Profile Visibility"
          aria-describedby="alloy-visibility-status"
          value={value}
          disabled={action.pending}
          onChange={(event) => {
            const next = event.target.value as Profile["visibility"];
            setValue(next);
            setFeedback("");
            onStateChange?.("saving");
            void action.run(async () => {
              try {
                const profile = await alloyApi.updateProfile({
                  visibility: next,
                });
                saved.current = profile.visibility;
                setValue(profile.visibility);
                setFeedback("Profile visibility saved.");
                onStateChange?.("saved");
              } catch (error) {
                setValue(saved.current);
                onStateChange?.("failed");
                throw error;
              }
              await refresh();
            });
          }}
        >
          <option value="public">Public</option>
          <option value="members">Foundry Members</option>
          <option value="private">Private</option>
        </Select>
      </label>
      <div id="alloy-visibility-status">
        {action.error ? (
          <p className="alloy-field-error" role="alert">
            {action.error}
          </p>
        ) : (
          <p className="alloy-form-feedback" role="status">
            {action.pending ? "Saving…" : feedback}
          </p>
        )}
      </div>
    </div>
  );
}

export function AlloyAccountEditor({ refreshWorkspace = true }: { refreshWorkspace?: boolean } = {}) {
  const person = usePerson()!,
    { account, refresh } = useApp(),
    global = useAlloy();
  const [params] = useSearchParams();
  const draftKey = `foundry:alloy:account-edit:${person.id}`;
  const saved = {
    name: person.name,
    handle: person.handle,
    email: account?.email || "",
  };
  const [draft, setDraft] = useState(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(draftKey) || "null");
      if (
        stored &&
        ["name", "handle", "email"].every(
          (key) => typeof stored[key] === "string",
        )
      )
        return {
          name: stored.name as string,
          handle: stored.handle as string,
          email: stored.email as string,
        };
    } catch {
      /* The form remains usable without browser draft storage. */
    }
    return saved;
  });
  const [fields, setFields] = useState<Record<string, string>>({}),
    [feedback, setFeedback] = useState("");
  const [password, setPassword] = useState(""),
    [identityCode, setIdentityCode] = useState("");
  const [emailCode, setEmailCode] = useState(""),
    [factorCode, setFactorCode] = useState("");
  const action = useAction();
  const security = useResource(async () => {
    const [status, email] = await Promise.all([
      authClient.mfa.status(),
      alloyApi.emailChange(),
    ]);
    return { status, pending: email.pending };
  }, `alloy-account:${person.id}`);
  const pending = security.data?.pending;
  const emailChanged = draft.email.trim().toLowerCase() !== saved.email;
  const needsIdentity =
    (emailChanged || !!pending) &&
    !security.data?.status.recentPrimaryAuthentication;
  const photoAction = useAction();
  const [photoUploading, setPhotoUploading] = useState(false);
  const busy = action.pending || photoAction.pending || photoUploading;
  const dirty =
    draft.name !== saved.name ||
    draft.handle !== saved.handle ||
    draft.email !== saved.email ||
    !!pending;
  useEffect(() => {
    try {
      if (
        draft.name === saved.name &&
        draft.handle === saved.handle &&
        draft.email === saved.email
      )
        sessionStorage.removeItem(draftKey);
      else sessionStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {
      // Keep the in-memory draft if device storage is unavailable.
    }
  }, [draftKey, draft, saved.name, saved.handle, saved.email]);
  useEffect(() => {
    if (pending) setDraft((current) => ({ ...current, email: pending.email }));
  }, [pending?.id]);
  function edit(key: keyof typeof draft, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
    setFields((current) => ({ ...current, [key]: "" }));
    setFeedback("");
    action.clearError();
  }
  function report(error: unknown) {
    if (error instanceof ServiceError && Object.keys(error.fields).length)
      setFields(error.fields);
    else setFields({ form: errorText(error) });
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    await action.run(async () => {
      setFields({});
      setFeedback("");
      try {
        const patch: { name?: string; handle?: string } = {};
        if (draft.name.trim() !== saved.name) patch.name = draft.name;
        if (draft.handle.trim().toLowerCase() !== saved.handle)
          patch.handle = draft.handle;
        if (Object.keys(patch).length) {
          const updated = await alloyApi.updateProfile(patch);
          setDraft((current) => ({
            ...current,
            name: updated.name,
            handle: updated.handle,
          }));
          await refresh();
          if (refreshWorkspace) await global.refresh();
          setFeedback("Name and handle saved.");
        }
        if (emailChanged || pending) {
          if (!security.data)
            throw new Error(
              "Load account security before changing your email.",
            );
          if (needsIdentity) {
            if (account?.hasPassword) {
              await authClient.reauthenticate(password);
              setPassword("");
            } else if (security.data.status.emailConfirmation) {
              await authClient.mfa.confirmEmail(
                security.data.status.emailConfirmation.confirmationId,
                identityCode,
              );
              setIdentityCode("");
            } else
              throw new Error(
                "Confirm your connected sign-in below before changing your email.",
              );
          }
          const next: EmailChange =
            pending ||
            (await alloyApi.startEmailChange(draft.email.trim().toLowerCase()));
          if (pending) {
            const result = await alloyApi.confirmEmailChange(
              pending.id,
              emailCode,
              factorCode || undefined,
            );
            setEmailCode("");
            setFactorCode("");
            setDraft((current) => ({ ...current, email: result.email }));
            setFeedback("Account changes saved. Your new email is verified.");
            await refresh();
          } else
            setFeedback(
              `Enter the confirmation code sent to ${next.email}. Your current email stays active until you confirm.`,
            );
          await security.refresh();
        } else setFeedback("Account changes saved.");
      } catch (error) {
        report(error);
        await security.refresh();
      }
    });
  }
  const fieldError = (key: string) =>
    fields[key] && (
      <p
        className="alloy-field-error"
        id={`alloy-account-${key}-error`}
        role="alert"
      >
        {fields[key]}
      </p>
    );
  return (
    <form className="alloy-account-form" onSubmit={save}>
      <ErrorNotice
        error={security.error}
        retry={() => void security.refresh()}
      />
      <ProfilePhotoField
        profile={person}
        actionLabel="Change Photo"
        removeLabel="Remove"
        disabled={action.pending || photoAction.pending}
        onUploading={setPhotoUploading}
        onChange={(id) => {
          void photoAction.run(async () => {
            await alloyApi.updateProfile({ avatarMediaId: id || "" });
            await refresh();
          });
        }}
      />
      <ErrorNotice error={photoAction.error} />
      {(
        [
          ["name", "Name"],
          ["handle", "Handle"],
          ["email", "Email"],
        ] as const
      ).map(([key, label]) => (
        <div className="alloy-account-edit-row" key={key}>
          <label htmlFor={`alloy-account-${key}`}>{label}</label>
          <div>
            <input
              id={`alloy-account-${key}`}
              value={draft[key]}
              required
              type={key === "email" ? "email" : "text"}
              autoComplete={
                key === "name"
                  ? "name"
                  : key === "handle"
                    ? "username"
                    : "email"
              }
              maxLength={key === "name" ? 80 : key === "handle" ? 30 : 254}
              minLength={key === "name" ? 2 : key === "handle" ? 3 : undefined}
              pattern={key === "handle" ? "[a-z0-9_]{3,30}" : undefined}
              disabled={busy || (key === "email" && !!pending)}
              aria-invalid={!!fields[key]}
              aria-describedby={
                [
                  key === "email" && "alloy-account-email-hint",
                  key === "handle" && "alloy-account-handle-hint",
                  fields[key] && `alloy-account-${key}-error`,
                ]
                  .filter(Boolean)
                  .join(" ") || undefined
              }
              onChange={(event) => edit(key, event.target.value)}
            />
            {key === "handle" && (
              <small className="sr-only" id="alloy-account-handle-hint">
                3–30 lowercase letters, numbers or underscores.
              </small>
            )}
            {key === "email" && (
              <small id="alloy-account-email-hint">
                Changing your email requires identity confirmation.
              </small>
            )}
            {fieldError(key)}
          </div>
        </div>
      ))}
      {(emailChanged || pending) && (
        <div className="alloy-account-email-steps">
          <p>
            Your email changes only after verification. Other signed-in sessions
            will be signed out.
          </p>
          {params.get("reauth") === "failed" && (
            <p className="alloy-field-error">
              Sign-in confirmation did not complete. Try again below.
            </p>
          )}
          {needsIdentity &&
            (account?.hasPassword ? (
              <label className="alloy-field">
                <span>Current Password</span>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  required
                  disabled={busy}
                  onChange={(event) => setPassword(event.target.value)}
                />
                {fieldError("password")}
              </label>
            ) : security.data?.status.emailConfirmation ? (
              <label className="alloy-field">
                <span>Code Sent to Your Current Email</span>
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{8}"
                  maxLength={8}
                  required
                  value={identityCode}
                  disabled={busy}
                  onChange={(event) => setIdentityCode(event.target.value)}
                />
                {fieldError("code")}
              </label>
            ) : (
              <div className="alloy-actions">
                {account?.providers
                  .filter(
                    (provider) =>
                      provider === "google" || provider === "github",
                  )
                  .map((provider) => (
                    <a
                      className="alloy-secondary"
                      key={provider}
                      href={authClient.reauthenticationURL(
                        provider as "google" | "github",
                        alloyPath("/alloy/settings/account"),
                      )}
                    >
                      Confirm with {provider === "google" ? "Google" : "GitHub"}
                    </a>
                  ))}
              </div>
            ))}
          {pending && (
            <>
              <label className="alloy-field">
                <span>Code Sent to {pending.email}</span>
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{8}"
                  maxLength={8}
                  required
                  value={emailCode}
                  disabled={busy}
                  onChange={(event) => setEmailCode(event.target.value)}
                />
                {fieldError("emailCode")}
              </label>
              {security.data?.status.enabled && (
                <label className="alloy-field">
                  <span>Authenticator or Recovery Code</span>
                  <input
                    autoComplete="one-time-code"
                    value={factorCode}
                    required
                    disabled={busy}
                    maxLength={100}
                    onChange={(event) => setFactorCode(event.target.value)}
                  />
                  {fieldError("factorCode")}
                </label>
              )}
            </>
          )}
        </div>
      )}
      {fieldError("form")}
      <p className="alloy-form-feedback" role="status">
        {feedback}
      </p>
      <div className="alloy-account-edit-actions">
        <button
          className="alloy-primary"
          disabled={busy || ((emailChanged || !!pending) && security.loading)}
        >
          {busy ? "Saving…" : pending ? "Confirm Email" : "Save Changes"}
        </button>
        {dirty && (
          <button
            type="button"
            className="alloy-secondary"
            disabled={busy}
            onClick={() =>
              void action.run(async () => {
                try {
                  if (pending) await alloyApi.cancelEmailChange();
                  setDraft(saved);
                  setFields({});
                  setFeedback("");
                  setPassword("");
                  setIdentityCode("");
                  setEmailCode("");
                  setFactorCode("");
                  await security.refresh();
                } catch (error) {
                  report(error);
                }
              })
            }
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
