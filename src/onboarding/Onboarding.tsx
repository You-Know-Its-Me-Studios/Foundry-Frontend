import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useBlocker, useNavigate, useSearchParams } from "react-router-dom";
import { useApp, usePerson } from "../app/state";
import { ErrorBox, PageHead, Pending, RequireSession } from "../components/ui";
import { ProfileBasics, focusProfileField } from "../components/ProfileBasics";
import { ProfilePreview, ProfileVisibility } from "../components/JourneyControls";
import { profileIssues } from "../domain/profile-publication";
import { ServiceError } from "../domain/models";
import { SetupChecklist } from "./GetStarted";
import { setupServices, useOnboarding, type Goal, type SetupDraft, type SetupState } from "./state";
import "./onboarding.css";

const profileDraft = (value: SetupDraft): SetupDraft => ({ headline: value.headline, bio: value.bio, disciplines: value.disciplines, visibility: value.visibility });
const safeDestination = (value: string | null) => {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/workspace";
  const url = new URL(value, "https://joinfoundry.xyz");
  return url.origin === "https://joinfoundry.xyz" && !["/onboarding", "/sign-in", "/register"].includes(url.pathname) ? `${url.pathname}${url.search}${url.hash}` : "/workspace";
};
export function GoalsSettings({ initial = false }: { initial?: boolean }) {
  return <RequireSession><SetupContent initial={initial} /></RequireSession>;
}
function SetupContent({ initial }: { initial: boolean }) {
  const state = useOnboarding(), person = usePerson()!;
  if (!state.data) return <div className="container section"><PageHead title="Goals & Setup" /><ErrorBox error={state.error} />{state.error ? <button className="button subtle" onClick={() => void state.refresh()}>Retry</button> : <Pending label="Loading Setup…" />}</div>;
  return <SetupForm key={person.id} initial={initial} initialState={state.data} />;
}
function SetupForm({ initial, initialState }: { initial: boolean; initialState: SetupState }) {
  const person = usePerson()!, app = useApp(), setup = useOnboarding(), navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [goals, setGoals] = useState<Goal[]>(initialState.goals);
  const [draft, setDraft] = useState<SetupDraft>(() => initialState.draft || profileDraft(person));
  const [saving, setSaving] = useState(false), [error, setError] = useState<Error>(), [feedback, setFeedback] = useState("");
  const [issues, setIssues] = useState<Record<string, string>>({}), [preview, setPreview] = useState(false), [publishing, setPublishing] = useState(false);
  const revision = useRef(initialState.revision), saved = useRef(JSON.stringify({ goals: initialState.goals, draft: initialState.draft || profileDraft(person) }));
  const current = useRef({ goals, draft }), alive = useRef(true), flight = useRef<Promise<SetupState> | undefined>(undefined);
  const pending = useRef<Parameters<typeof setupServices.save>[0] | undefined>(undefined);
  const permanent = useRef(false);
  current.current = { goals, draft };
  const dirty = JSON.stringify({ goals, draft }) !== saved.current;
  const showProfile = params.get("step") === "profile";
  const next = safeDestination(params.get("next"));
  const blocker = useBlocker(({ currentLocation, nextLocation }) => JSON.stringify(current.current) !== saved.current && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const persist = useCallback(async (): Promise<SetupState> => {
    if (!alive.current) throw new DOMException("Setup was closed.", "AbortError");
    if (flight.current) { await flight.current; return persist(); }
    const snapshot = structuredClone(current.current), fingerprint = JSON.stringify(snapshot);
    if (!pending.current && fingerprint === saved.current) return setup.data || initialState;
    if (permanent.current) throw new Error("Reload saved setup before saving again.");
    const input = pending.current || { revision: revision.current, requestId: crypto.randomUUID(), ...snapshot };
    pending.current = input;
    if (alive.current) { setSaving(true); setError(undefined); }
    const operation = setupServices.save(input).then(result => {
      revision.current = result.revision;
      saved.current = JSON.stringify({ goals: input.goals, draft: input.draft });
      pending.current = undefined;
      if (alive.current) { setup.update(result); setFeedback("Setup saved."); }
      window.dispatchEvent(new Event("foundry-onboarding-changed"));
      return result;
    }).catch(cause => {
      if (cause instanceof ServiceError && cause.code !== "STORAGE") { pending.current = undefined; permanent.current = cause.code === "CONFLICT"; }
      if (alive.current) setError(cause instanceof Error ? cause : new Error("Setup could not be saved. Try again."));
      throw cause;
    }).finally(() => { flight.current = undefined; if (alive.current) setSaving(false); });
    flight.current = operation;
    const result = await operation;
    return alive.current && JSON.stringify(current.current) !== saved.current ? persist() : result;
  }, [setup.update, initialState]);
  useEffect(() => {
    if (!dirty || permanent.current) return;
    const timer = setTimeout(() => { void persist().catch(() => undefined); }, 800);
    return () => clearTimeout(timer);
  }, [goals, draft, dirty, persist]);
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    let active = true;
    void persist().then(() => { if (active) blocker.proceed(); }, () => { /* Failed navigation stays on the form with its save error. */ });
    return () => { active = false; };
  }, [blocker.state, persist]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (JSON.stringify(current.current) !== saved.current) { event.preventDefault(); event.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  const pause = async () => { try { await persist(); navigate(next); } catch { /* The local error and unchanged values remain available. */ } };
  const saveProfile = async () => {
    if (publishing) return;
    setPublishing(true); setError(undefined);
    try {
      const snapshot = structuredClone(current.current.draft);
      const savedState = await persist();
      if (!alive.current) return;
      await app.services.profiles.update({ ...snapshot, onboardingComplete: true });
      if (!alive.current) return;
      const state = await setupServices.clearDraft(savedState.revision);
      if (!alive.current) return;
      revision.current = state.revision;
      setup.update(state);
      saved.current = JSON.stringify(current.current);
      setPreview(false); setFeedback(snapshot.visibility === "private" ? "Profile preferences saved." : "Profile published.");
      await app.refresh();
      if (!alive.current) return;
      setParams(params => { const next = new URLSearchParams(params); next.delete("step"); return next; });
    } catch (cause) { if (alive.current) setError(cause instanceof Error ? cause : new Error("Your profile could not be saved.")); }
    finally { if (alive.current) setPublishing(false); }
  };
  const validateProfile = () => {
    const fields = profileIssues({ ...person, ...draft }, draft.visibility !== "private");
    setIssues(fields);
    if (Object.keys(fields).length) focusProfileField(Object.keys(fields)[0]);
    else if (draft.visibility === "private") void saveProfile();
    else setPreview(true);
  };
  const reload = async () => {
    try {
      const value = await setupServices.state(), nextDraft = value.draft || profileDraft(person);
      revision.current = value.revision; pending.current = undefined; permanent.current = false;
      saved.current = JSON.stringify({ goals: value.goals, draft: nextDraft });
      setGoals(value.goals); setDraft(nextDraft); setup.update(value); setError(undefined);
    } catch (cause) { setError(cause instanceof Error ? cause : new Error("Saved setup could not be loaded.")); }
  };
  return <div className="container section setup-page">
    <PageHead title={initial ? "Get Started" : "Goals & Setup"} body="Choose what you want to do. You can pause and explore at any time." />
    {blocker.state === "blocked" && error && <div role="alert"><p>Your setup could not be saved.</p><div className="actions"><button className="button subtle" onClick={() => blocker.reset()}>Stay</button><button className="button subtle" onClick={() => blocker.proceed()}>Leave Without Saving</button></div></div>}
    <div className="setup-layout"><div>
      <fieldset className="setup-goals"><legend>Your Goals</legend>
        {initialState.options.map(goal => <label className="setup-goal" key={goal.id}>
          <input type="checkbox" checked={goals.includes(goal.id)} disabled={publishing} onChange={event => { setFeedback(""); setGoals(previous => event.target.checked ? [...previous, goal.id] : previous.filter(id => id !== goal.id)); }} />
          <span><strong>{goal.label}</strong><small>{goal.description}</small></span>
        </label>)}
      </fieldset>
      <div className="setup-feedback small muted" role="status">{saving ? "Saving Setup…" : feedback}</div>
      <ErrorBox error={error} />
      {error && <div className="actions">{permanent.current ? <button className="button subtle" onClick={() => void reload()}>Reload Saved Setup</button> : <button className="button subtle" disabled={saving} onClick={() => void persist().catch(() => undefined)}>Retry Save</button>}</div>}
      {showProfile && <section className="setup-section"><h2>Profile & Privacy</h2>
        <fieldset disabled={publishing} className="setup-profile-fields">
        <ProfileVisibility value={draft.visibility} onChange={visibility => setDraft(previous => ({ ...previous, visibility }))} />
        {draft.visibility !== "private" && <ProfileBasics value={{ ...person, ...draft }} onChange={patch => setDraft(previous => ({ ...previous, ...patch }))} errors={issues} publication />}
        <div className="actions"><button className="button" disabled={publishing || saving} onClick={validateProfile}>{publishing ? "Saving…" : draft.visibility === "private" ? "Save Preferences" : "Preview Profile"}</button></div>
        </fieldset>
      </section>}
      <div className="actions setup-section"><button className="button subtle" disabled={publishing || saving} onClick={() => void pause()}>Save & Explore</button><Link className="text-link" to="/workspace">Workspace</Link></div>
    </div><aside><h2>Your Setup</h2><SetupChecklist />
      {!!Object.keys(setup.data?.history || {}).length && <details className="setup-section"><summary>Setup History</summary><ul>{Object.entries(setup.data?.history || {}).map(([id, at]) => <li key={id}>{setup.data?.steps.find(step => step.id === id)?.label || ({ project: "Create Your Project", learning: "Start Your Learning Material", storefront: "Create Your Storefront", identity: "Verify Your Seller Identity", "seller-agreement": "Sign the Seller Agreement", payments: "Set Up Product Payments" }[id] || "Setup Step")} · {new Date(at).toLocaleDateString()}</li>)}</ul></details>}
      {!!goals.length && <section className="setup-section"><h2>Explore</h2><div className="control-list">{initialState.options.filter(goal => goals.includes(goal.id)).map(goal => <Link key={goal.id} to={goal.href}>{goal.label}</Link>)}</div></section>}
    </aside></div>
    {preview && <ProfilePreview profile={{ ...person, ...draft }} onClose={() => setPreview(false)} onPublish={() => void saveProfile()} pending={publishing} error={error instanceof ServiceError ? error : undefined} onCorrect={field => { setPreview(false); focusProfileField(field); }} />}
  </div>;
}
