import { lazy, Suspense, useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useApp, usePerson } from "../app/state";
import { ServiceError } from "../domain/models";
import { ProfilePhotoField } from "../components/ProfilePhotoField";
import { SectionLoader } from "../components/loading/Loaders";
import { authClient, request } from "../services/api";
import { playPath } from "../domain/origins";
import { playApi } from "./api";
import { PlayError, usePlayResource } from "./PlayPages";
import { usePlayMe, useSignIn } from "./PlayApp";

const SecurityControls = lazy(() => import("../pages/Security").then(module => ({ default: module.SecurityControls })));
/** The same profile record Foundry and Alloy edit. */
const updateProfile = (patch: { name?: string; avatarMediaId?: string }) => request<{ name: string }>("/play/profile", "PATCH", patch);

function ProfileForm() {
  const person = usePerson(), { refresh, toast } = useApp(), { reload } = usePlayMe();
  const [name, setName] = useState(person?.name || ""), [error, setError] = useState(""), [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false);
  useEffect(() => setName(person?.name || ""), [person?.id, person?.name]);
  if (!person) return <SectionLoader label="Loading your profile…" />;
  const saved = async (message: string) => {
    await refresh();
    reload();
    toast(message);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const next = name.trim();
    if (next === person.name) return;
    setBusy(true);
    setError("");
    try {
      await updateProfile({ name: next });
      await saved("Your name was saved.");
    } catch (failure) {
      setError(failure instanceof ServiceError && failure.fields.name ? failure.fields.name : failure instanceof Error ? failure.message : "Your name didn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="play-card play-profile-form" aria-label="Profile">
      <h2>Profile</h2>
      <p className="play-muted">Your name and photo on Play, Foundry and Alloy.</p>
      <ProfilePhotoField
        profile={person}
        actionLabel="Change Photo"
        removeLabel="Remove"
        disabled={busy}
        onUploading={setUploading}
        onChange={id => {
          setBusy(true);
          updateProfile({ avatarMediaId: id || "" })
            .then(() => saved(id ? "Your photo was saved." : "Your photo was removed."), failure => toast(failure instanceof Error ? failure.message : "Your photo didn't save. Try again."))
            .finally(() => setBusy(false));
        }}
      />
      <form onSubmit={submit} noValidate>
        <label className="play-field">
          <span>Display name</span>
          <input value={name} minLength={2} maxLength={80} required autoComplete="name" aria-invalid={!!error} onChange={event => { setName(event.target.value); setError(""); }} />
        </label>
        {error && <p className="play-form-error" role="alert">{error}</p>}
        <button type="submit" className="play-button play-button-accent" disabled={busy || uploading || name.trim().length < 2 || name.trim() === person.name}>Save name</button>
      </form>
    </section>
  );
}

function PasswordForm() {
  const { account, toast } = useApp();
  const [current, setCurrent] = useState(""), [next, setNext] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await authClient.password(current, next);
      setCurrent("");
      setNext("");
      toast("Your password was changed.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Your password didn't change. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="play-card" onSubmit={submit} aria-label="Password">
      <h2>Password</h2>
      {account?.hasPassword && (
        <label className="play-field">
          <span>Current password</span>
          <input type="password" autoComplete="current-password" value={current} onChange={event => setCurrent(event.target.value)} required />
        </label>
      )}
      <label className="play-field">
        <span>{account?.hasPassword ? "New password" : "Choose a password"}</span>
        <input type="password" autoComplete="new-password" value={next} onChange={event => setNext(event.target.value)} required />
      </label>
      {error && <p className="play-form-error" role="alert">{error}</p>}
      <button type="submit" className="play-button play-button-accent" disabled={busy}>{account?.hasPassword ? "Change password" : "Set password"}</button>
    </form>
  );
}

function EmailSettings() {
  const { toast } = useApp();
  const preferences = usePlayResource(() => playApi.preferences(), []);
  if (preferences.loading && !preferences.value) return <SectionLoader label="Loading email settings…" />;
  if (preferences.error || !preferences.value) return <PlayError message={preferences.error || "Email settings couldn't load."} retry={preferences.retry} />;
  const { email, labels } = preferences.value;
  const toggle = async (kind: string, on: boolean) => {
    try {
      preferences.set(await playApi.savePreferences({ [kind]: on }));
    } catch (error) {
      toast(error instanceof Error ? error.message : "Your setting didn't save. Try again.");
    }
  };
  return (
    <section className="play-card" id="notifications" aria-label="Email notifications">
      <h2>Email notifications</h2>
      <p className="play-muted">You always see these in Notifications. Choose which ones are also emailed.</p>
      {Object.keys(labels).map(kind => (
        <label key={kind} className="play-check">
          <input type="checkbox" checked={!!email[kind]} onChange={event => toggle(kind, event.target.checked)} />
          <span>{labels[kind]}</span>
        </label>
      ))}
    </section>
  );
}

/** The player's account on Play: profile, sign-in security, Play emails and sign-out. Each
 * setting writes to the one Foundry account, so it matches on Foundry and Alloy. */
export function PlayAccount() {
  const { account, toast } = useApp(), { reload } = usePlayMe(), signIn = useSignIn(), navigate = useNavigate();
  if (!account)
    return (
      <section className="play-page play-empty">
        <h1>Account</h1>
        <p>Sign in to manage your Foundry Play account.</p>
        <button type="button" className="play-button play-button-accent" onClick={signIn}>Sign In</button>
      </section>
    );
  const signOut = async () => {
    try {
      await authClient.logout();
      reload();
      navigate(playPath("/"));
    } catch {
      toast("You couldn't be signed out. Try again.");
    }
  };
  return (
    <div className="play-page play-narrow play-account-page">
      <h1>Account</h1>
      <p className="play-muted">{account.email}</p>
      <ProfileForm />
      <PasswordForm />
      <section className="play-card play-security" aria-label="Two-step verification">
        <Suspense fallback={<SectionLoader label="Loading security settings…" />}>
          <SecurityControls />
        </Suspense>
      </section>
      <EmailSettings />
      <section className="play-card" aria-label="Sign out">
        <h2>Sign out</h2>
        <p className="play-muted">Signs you out on this browser.</p>
        <button type="button" className="play-button" onClick={signOut}>Sign Out</button>
      </section>
    </div>
  );
}
