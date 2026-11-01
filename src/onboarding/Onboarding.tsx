import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useApp, usePerson } from "../app/state";
import { ErrorBox, PageHead, Pending, RequireSession } from "../components/ui";
import { ProfileBasics, focusProfileField } from "../components/ProfileBasics";
import { ProfilePreview, ProfileVisibility } from "../components/JourneyControls";
import { profileIssues } from "../domain/profile-publication";
import { AccountIdentity } from "../components/AccountIdentity";
import { ServiceError } from "../domain/models";
import { authClient } from "../services/api";
import { safeAuthenticationDestination } from "../domain/authentication";
import { marketplaceServices } from "../services/marketplace";
import { useExpansion } from "../app/expansion";
import { SellerIdentity, StorefrontForm } from "../pages/MarketplaceStudio";
import { setupServices, useOnboarding, type SetupInput, type SetupSave, type SetupState, type SetupStep } from "./state";
import "./onboarding.css";

const editable = (step: SetupStep) => ["goals", "profile", "identity", "storefront"].includes(step);
const stepIds: SetupStep[] = ["goals", "email", "profile", "identity", "seller-agreement", "storefront", "finish"];
const fields = (step: SetupStep, input: SetupInput): Pick<SetupSave, "goals" | "profile" | "legalName" | "storefront"> => step === "goals" ? { goals: [...input.goals].sort() } : step === "profile" ? { profile: input.profile } : step === "identity" ? { legalName: input.legalName || "" } : step === "storefront" ? { storefront: input.storefront || { name: "", handle: "" } } : {};
export function RequiredOnboarding() { return <RequireSession><SetupContent /></RequireSession>; }
function SetupContent() {
  const state = useOnboarding(), person = usePerson()!, { account } = useApp(), [params] = useSearchParams();
  const destination = safeAuthenticationDestination(params.get("next"));
  if (!account?.onboardingRequired) return <Navigate replace to={destination.startsWith("/onboarding") ? "/workspace" : destination} />;
  if (!state.data) return <div className="container section setup-page"><PageHead title="Set Up Your Account" /><ErrorBox error={state.error} />{state.error ? <button className="button subtle" onClick={() => void state.refresh()}>Retry</button> : <Pending label="Loading Setup…" />}</div>;
  return <SetupForm key={person.id} initialState={state.data} />;
}
function SetupForm({ initialState }: { initialState: SetupState }) {
  const person = usePerson()!, app = useApp(), setup = useOnboarding(), navigate = useNavigate(), [params, setParams] = useSearchParams();
  const [input, setInput] = useState(initialState.input), [selected, setSelected] = useState<SetupStep>(initialState.activeStep);
  const [saving, setSaving] = useState(false), [error, setError] = useState<Error>(), [feedback, setFeedback] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [preview, setPreview] = useState(false);
  const revision = useRef(initialState.revision), current = useRef(input), alive = useRef(true), continuing = useRef(false), flight = useRef<Promise<SetupState> | undefined>(undefined), pending = useRef<SetupSave | undefined>(undefined);
  const saved = useRef(new Map(stepIds.map(step => [step, JSON.stringify(fields(step, initialState.input))])));
  current.current = input;
  const state = setup.data || initialState, selectedStep = state.steps.find(step => step.id === selected), step = selectedStep?.available ? selected : state.activeStep;
  const dirty = editable(step) && JSON.stringify(fields(step, input)) !== saved.current.get(step);
  const firstDirty = state.steps.findIndex(item => editable(item.id) && JSON.stringify(fields(item.id, input)) !== saved.current.get(item.id));
  const next = safeAuthenticationDestination(params.get("next"));
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { if (selected !== step) setSelected(step); }, [selected, step]);
  useEffect(() => { setFeedback(""); if (!blocked) setError(undefined); }, [input]);
  const persist = useCallback(async (action: "draft" | "continue", at: SetupStep): Promise<SetupState> => {
    if (!alive.current) throw new DOMException("Setup was closed.", "AbortError");
    if (flight.current) await flight.current;
    if (blocked) throw new Error("Reload saved setup before continuing.");
    if (!pending.current && action === "draft" && JSON.stringify(fields(at, current.current)) === saved.current.get(at)) return setup.data || initialState;
    const request = pending.current || { revision: revision.current, requestId: crypto.randomUUID(), action, step: at, ...structuredClone(fields(at, current.current)) };
    pending.current = request;
    setSaving(true); setError(undefined);
    const operation = setupServices.save(request).then(result => {
      revision.current = result.revision; pending.current = undefined;
      saved.current.set(request.step, JSON.stringify(fields(request.step, result.input)));
      if (alive.current) { setup.update(result); setFeedback(request.action === "draft" ? "Progress saved." : ""); }
      return result;
    }).catch(cause => {
      if (cause instanceof ServiceError && cause.code !== "STORAGE") { pending.current = undefined; if (cause.code === "CONFLICT") setBlocked(true); }
      if (alive.current) { setError(cause instanceof Error ? cause : new Error("Setup could not be saved. Try again.")); if (cause instanceof ServiceError && Object.keys(cause.fields).length) focusProfileField(Object.keys(cause.fields)[0]); }
      throw cause;
    }).finally(() => { flight.current = undefined; if (alive.current) setSaving(false); });
    flight.current = operation;
    const result = await operation;
    if (request.step !== at || request.action !== action || JSON.stringify(fields(at, current.current)) !== saved.current.get(at)) return persist(action, at);
    return result;
  }, [setup.update, initialState, blocked]);
  useEffect(() => {
    if (!dirty || blocked || saving || error) return;
    const timer = setTimeout(() => { void persist("draft", step).catch(() => undefined); }, 800);
    return () => clearTimeout(timer);
  }, [input, dirty, blocked, saving, error, step, persist]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (editable(step) && JSON.stringify(fields(step, current.current)) !== saved.current.get(step)) { event.preventDefault(); event.returnValue = ""; } };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, [step]);
  const changeStep = async (target: SetupStep) => {
    const targetIndex = state.steps.findIndex(item => item.id === target);
    if (saving || !state.steps.some(item => item.id === target && item.available) || (firstDirty >= 0 && targetIndex > firstDirty)) return;
    try { if (dirty) await persist("draft", step); setSelected(target); setError(undefined); setFeedback(""); }
    catch { /* The unchanged form and save error remain visible. */ }
  };
  const advance = async (destination = next, publishProfile = false) => {
    if (saving || blocked || continuing.current) return;
    continuing.current = true;
    try {
      if (step === "profile" && input.profile.visibility !== "private" && !publishProfile) {
        const issues = profileIssues({ ...person, ...input.profile }, true);
        if (Object.keys(issues).length) { setError(new ServiceError("VALIDATION", "Check the highlighted profile fields.", issues)); focusProfileField(Object.keys(issues)[0]); return; }
        if (dirty) await persist("draft", step);
        setPreview(true); return;
      }
      if (dirty) await persist("draft", step);
      const result = await persist("continue", step);
      if (!alive.current) return;
      setPreview(false);
      if (result.complete) {
        const target = destination.startsWith("/onboarding") ? "/workspace" : safeAuthenticationDestination(destination);
        setParams(previous => { const updated = new URLSearchParams(previous); updated.set("next", target); return updated; }, { replace: true });
        await app.refresh(); navigate(target, { replace: true });
      }
      else setSelected(result.activeStep);
    } catch { /* Values and actionable save errors remain in place. */ }
    finally { continuing.current = false; }
  };
  const reload = async () => {
    try {
      const value = await setupServices.state(); revision.current = value.revision; pending.current = undefined; setBlocked(false);
      saved.current = new Map(stepIds.map(item => [item, JSON.stringify(fields(item, value.input))]));
      setInput(value.input); setSelected(value.activeStep); setup.update(value); setError(undefined);
    } catch (cause) { setError(cause instanceof Error ? cause : new Error("Saved setup could not be loaded.")); }
  };
  const stepComplete = state.steps.find(item => item.id === step)?.complete;
  const canAdvance = step === "goals" || step === "profile" || step === "finish" || stepComplete;
  const errors = error instanceof ServiceError ? error.fields : {};
  return <div className="container section setup-page">
    <PageHead title="Set Up Your Account" />
    <nav className="setup-steps" aria-label="Account Setup Steps">{state.steps.map((item, index) => <button key={item.id} className="setup-step" disabled={!item.available || saving || (firstDirty >= 0 && index > firstDirty)} aria-current={item.id === step ? "step" : undefined} onClick={() => void changeStep(item.id)}><span aria-hidden="true">{index + 1}</span>{item.label}</button>)}</nav>
    <section className="setup-stage" aria-labelledby="setup-step-heading">
      <h2 id="setup-step-heading" tabIndex={-1}>{state.steps.find(item => item.id === step)?.label}</h2>
      {step === "goals" && <fieldset className="setup-goals"><legend>What Would You Like to Do?</legend>{state.options.map(goal => <label className="setup-goal" key={goal.id}><input type="checkbox" checked={input.goals.includes(goal.id)} onChange={event => setInput(previous => ({ ...previous, goals: event.target.checked ? [...previous.goals, goal.id] : previous.goals.filter(id => id !== goal.id) }))} /><span><strong>{goal.label}</strong><small>{goal.description}</small></span></label>)}</fieldset>}
      {step === "email" && <div className="form-stack"><p>{app.account?.email}</p><p>{app.account?.emailVerified ? "Your email is verified." : "Open the verification link in your inbox to continue."}</p><div className="actions"><button className="button subtle" disabled={saving} onClick={() => { setSaving(true); setError(undefined); void authClient.resend().then(() => setFeedback("Verification email accepted for delivery."), cause => setError(cause)).finally(() => setSaving(false)); }}>Resend Verification Email</button><button className="button subtle" disabled={saving} onClick={() => { setSaving(true); void app.refresh().then(() => setup.refresh()).catch(setError).finally(() => setSaving(false)); }}>Check Verification</button></div></div>}
      {step === "profile" && <div className="setup-profile-fields"><ProfileVisibility value={input.profile.visibility} onChange={visibility => setInput(previous => ({ ...previous, profile: { ...previous.profile, visibility } }))} />{input.profile.visibility !== "private" && <ProfileBasics value={{ ...person, ...input.profile }} onChange={patch => setInput(previous => ({ ...previous, profile: { headline: patch.headline ?? previous.profile.headline, bio: patch.bio ?? previous.profile.bio, disciplines: patch.disciplines ?? previous.profile.disciplines, visibility: previous.profile.visibility } }))} errors={errors} publication />}</div>}
      {step === "identity" && <AccountIdentity onboarding initialName={input.legalName} onNameChange={legalName => setInput(previous => ({ ...previous, legalName }))} beforeStart={() => persist("draft", "identity").then(() => undefined)} />}
      {(step === "seller-agreement" || step === "storefront") && <SellerSetup key={step} step={step} draft={input.storefront} onDraft={storefront => setInput(previous => ({ ...previous, storefront }))} beforeSave={() => persist("draft", "storefront").then(() => undefined)} refresh={() => setup.refresh({ background: true, reportError: true })} />}
      {step === "finish" && <><p>Your account setup is ready. Choose where to begin.</p><ul className="setup-next-steps">{state.options.filter(goal => input.goals.includes(goal.id)).map(goal => <li key={goal.id}><button className="text-link" disabled={saving || blocked} onClick={() => void advance(goal.href)}>{goal.label}</button><span>{goal.description}</span></li>)}</ul></>}
      <ErrorBox error={error || setup.error} />
      <div className="setup-feedback small muted" role="status">{saving ? "Saving…" : feedback}</div>
      <div className="actions">{state.steps.findIndex(item => item.id === step) > 0 && <button className="button subtle" disabled={saving} onClick={() => void changeStep(state.steps[state.steps.findIndex(item => item.id === step) - 1].id)}>Back</button>}{blocked ? <button className="button" onClick={() => void reload()}>Reload Saved Setup</button> : <button className="button" disabled={saving || !canAdvance} onClick={() => void advance()}>{step === "finish" ? "Finish Setup" : step === "profile" && input.profile.visibility !== "private" ? "Preview Profile" : "Continue"}</button>}{dirty && !blocked && <button className="button subtle" disabled={saving} onClick={() => void persist("draft", step).catch(() => undefined)}>Save Progress</button>}</div>
    </section>
    {preview && <ProfilePreview profile={{ ...person, ...input.profile }} onClose={() => setPreview(false)} onPublish={() => void advance(next, true)} pending={saving} error={error instanceof ServiceError ? error : undefined} onCorrect={field => { setPreview(false); focusProfileField(field); }} />}
  </div>;
}
function SellerSetup({ step, draft, onDraft, beforeSave, refresh }: { step: "seller-agreement" | "storefront"; draft?: { name: string; handle: string }; onDraft: (value: { name: string; handle: string }) => void; beforeSave: () => Promise<void>; refresh: () => Promise<unknown> }) {
  const person = usePerson()!, state = useExpansion(`onboarding-seller:${person.id}:${step}`, () => marketplaceServices.account());
  if (!state.data) return <><ErrorBox error={state.error} />{state.error ? <button className="button subtle" onClick={() => void state.refresh()}>Retry</button> : <Pending label="Loading Seller Setup…" />}</>;
  return step === "seller-agreement" ? <SellerIdentity onboarding account={state.data} onSaved={async () => { await state.refresh(); await refresh(); }} /> : <StorefrontForm onboarding store={state.data.stores.find(store => store.permission === "owner")} canCreate={!state.data.stores.some(store => store.permission === "owner")} initialDraft={draft} onDraftChange={onDraft} beforeSave={beforeSave} onSaved={async () => { await state.refresh(); await refresh(); }} />;
}
