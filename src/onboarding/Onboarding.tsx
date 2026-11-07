import { PageFrame } from "../components/PageFrame";
import "../pages/foundry-workspace.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link, Navigate, useNavigate } from "../components/ApplicationNavigation";
import { useApp, usePerson } from "../app/state";
import { Avatar, ErrorBox, PageHead, Pending, RequireSession } from "../components/ui";
import { ProfilePhotoField } from "../components/ProfilePhotoField";
import { focusProfileField } from "../components/ProfileBasics";
import { AccountIdentity } from "../components/AccountIdentity";
import { ServiceError } from "../domain/models";
import { authClient } from "../services/api";
import { currentApplication } from "../services/application";
import { safeAuthenticationDestination } from "../domain/authentication";
import { marketplaceServices } from "../services/marketplace";
import { clearSetupReturn, restoredSetupNext } from "../services/setupReturn";
import { useExpansion } from "../app/expansion";
import { SellerIdentity, StorefrontForm } from "../pages/SellerSetup";
import { setupServices, useOnboarding, type SetupDraft, type SetupInput, type SetupSave, type SetupState, type SetupStep } from "./state";
import "./onboarding.css";

const editable = (step: SetupStep) => ["goals", "profile", "identity", "storefront"].includes(step);
const stepIds: SetupStep[] = ["goals", "email", "profile", "identity", "seller-agreement", "storefront", "finish"];
const descriptions: Record<SetupStep, string> = { email: "Confirm the address you use to sign in.", goals: "Choose what you want to do here.", profile: "Choose how people see you.", identity: "Verify your identity to sell paid products.", "seller-agreement": "Review and sign the current seller agreement.", storefront: "Set up the storefront for your products.", finish: "You are ready to get started." };
const fields = (step: SetupStep, input: SetupInput): Pick<SetupSave, "goals" | "salesIntent" | "profile" | "legalName" | "storefront"> => step === "goals" ? { goals: [...input.goals].sort(), ...(input.goals.includes("sell") && input.salesIntent ? { salesIntent: input.salesIntent } : {}) } : step === "profile" ? { profile: input.profile } : step === "identity" ? { legalName: input.legalName || "" } : step === "storefront" ? { storefront: input.storefront || { name: "", handle: "" } } : {};
export function RequiredOnboarding() { return <RequireSession><SetupContent /></RequireSession>; }
function SetupContent() {
  const state = useOnboarding(), person = usePerson()!, { account } = useApp(), [params, setParams] = useSearchParams();
  const application = currentApplication();
  const [recovered] = useState(() => restoredSetupNext(application, person.id));
  const destination = safeAuthenticationDestination(params.get("next") || recovered, application);
  useEffect(() => {
    if (!account?.onboardingRequired) { clearSetupReturn(application, person.id); return; }
    if (!params.has("next") && recovered) setParams(previous => { const next = new URLSearchParams(previous); next.set("app", application); next.set("next", recovered); return next; }, { replace: true });
  }, [account?.onboardingRequired, application, person.id, recovered, params, setParams]);
  if (!account?.onboardingRequired) return <Navigate replace to={destination.startsWith("/onboarding") ? "/workspace" : destination} />;
  if (!state.data) return application === "foundry" ? <PageFrame className="foundry-page foundry-setup"><PageHead variant="operational" title="Set Up Your Account" /><ErrorBox error={state.error} />{state.error ? <button className="button subtle" onClick={() => void state.refresh()}>Retry</button> : <Pending label="Loading Setup…" />}</PageFrame> : <div className="container section setup-page"><PageHead title="Set Up Your Account" /><ErrorBox error={state.error} />{state.error ? <button className="button subtle" onClick={() => void state.refresh()}>Retry</button> : <Pending label="Loading Setup…" />}</div>;
  return <SetupForm key={person.id} initialState={state.data} />;
}
function SetupForm({ initialState }: { initialState: SetupState }) {
  const app = useApp(), setup = useOnboarding(), navigate = useNavigate(), [params, setParams] = useSearchParams();
  const [input, setInput] = useState(initialState.input), [selected, setSelected] = useState<SetupStep>(initialState.activeStep);
  const [saving, setSaving] = useState(false), [error, setError] = useState<Error>(), [feedback, setFeedback] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const revision = useRef(initialState.revision), current = useRef(input), alive = useRef(true), continuing = useRef(false), flight = useRef<Promise<SetupState> | undefined>(undefined), pending = useRef<SetupSave | undefined>(undefined);
  const saved = useRef(new Map(stepIds.map(step => [step, JSON.stringify(fields(step, initialState.input))])));
  current.current = input;
  const state = setup.data || initialState, selectedStep = state.steps.find(step => step.id === selected), step = selectedStep?.available ? selected : state.activeStep;
  const dirty = editable(step) && JSON.stringify(fields(step, input)) !== saved.current.get(step);
  const firstDirty = state.steps.findIndex(item => editable(item.id) && JSON.stringify(fields(item.id, input)) !== saved.current.get(item.id));
  const application = currentApplication(), next = safeAuthenticationDestination(params.get("next"), application);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { if (selected !== step) setSelected(step); }, [selected, step]);
  useEffect(() => { setFeedback(""); if (!blocked) setError(undefined); }, [input]);
  const persist = useCallback(async (action: "draft" | "continue", at: SetupStep): Promise<SetupState> => {
    if (!alive.current) throw new DOMException("Setup was closed.", "AbortError");
    if (flight.current) await flight.current;
    if (!alive.current) throw new DOMException("Setup was closed.", "AbortError");
    if (blocked) throw new Error("Reload saved setup before continuing.");
    if (!pending.current && action === "draft" && JSON.stringify(fields(at, current.current)) === saved.current.get(at)) return setup.data || initialState;
    const request = pending.current || { revision: revision.current, requestId: crypto.randomUUID(), action, step: at, ...structuredClone(fields(at, current.current)) };
    pending.current = request;
    setSaving(true); setError(undefined);
    const operation = setupServices.save(request, application).then(result => {
      revision.current = result.revision; pending.current = undefined;
      saved.current.set(request.step, JSON.stringify(fields(request.step, result.input)));
      if (alive.current) { setup.update(result); setFeedback(request.action === "draft" ? "Progress saved." : ""); }
      return result;
    }).catch(cause => {
      if (cause instanceof ServiceError && cause.code !== "STORAGE") { pending.current = undefined; if (cause.code === "CONFLICT" && !Object.keys(cause.fields).length) setBlocked(true); }
      if (alive.current) { setError(cause instanceof Error ? cause : new Error("Setup could not be saved. Try again.")); if (cause instanceof ServiceError && Object.keys(cause.fields).length) focusProfileField(Object.keys(cause.fields)[0]); }
      throw cause;
    }).finally(() => { flight.current = undefined; if (alive.current) setSaving(false); });
    flight.current = operation;
    const result = await operation;
    if (request.step !== at || request.action !== action || JSON.stringify(fields(at, current.current)) !== saved.current.get(at)) return persist(action, at);
    return result;
  }, [setup.update, initialState, blocked, application]);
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
  const advance = async (destination = next) => {
    if (saving || photoUploading || blocked || continuing.current) return;
    continuing.current = true;
    try {
      if (dirty) await persist("draft", step);
      const result = await persist("continue", step);
      if (!alive.current) return;
      if (result.complete) {
        const target = safeAuthenticationDestination(destination, application);
        clearSetupReturn(application, app.data.session.profileId);
        setParams(previous => { const updated = new URLSearchParams(previous); updated.set("next", target); return updated; }, { replace: true });
        await app.refresh(); navigate(target, { replace: true });
      }
      else setSelected(result.activeStep);
    } catch { /* Values and actionable save errors remain in place. */ }
    finally { continuing.current = false; }
  };
  const reload = async () => {
    try {
      const value = await setupServices.state(application); revision.current = value.revision; pending.current = undefined; setBlocked(false);
      saved.current = new Map(stepIds.map(item => [item, JSON.stringify(fields(item, value.input))]));
      setInput(value.input); setSelected(value.activeStep); setup.update(value); setError(undefined);
    } catch (cause) { setError(cause instanceof Error ? cause : new Error("Saved setup could not be loaded.")); }
  };
  const stepComplete = state.steps.find(item => item.id === step)?.complete;
  const canAdvance = step === "goals" ? input.goals.length > 0 && (!input.goals.includes("sell") || !!input.salesIntent) : step === "profile" || step === "finish" || stepComplete;
  const errors = error instanceof ServiceError ? error.fields : {};
  const Frame = application === "foundry" ? PageFrame : "div";
  return <Frame className={application === "foundry" ? "foundry-page foundry-setup" : "container section setup-page"}>
    <PageHead variant="operational" title="Set Up Your Account" body="A few details to help you get started." actions={<Link className="text-link" to={next}>Return to Your Destination</Link>} />
    <div className="setup-layout">
    <nav className="setup-steps" aria-label="Account Setup Steps"><p className="setup-mobile-progress">Step {state.steps.findIndex(item => item.id === step) + 1} of {state.steps.length}</p>{state.steps.map((item, index) => <button key={item.id} className="setup-step" disabled={!item.available || saving || photoUploading || (firstDirty >= 0 && index > firstDirty)} aria-current={item.id === step ? "step" : undefined} onClick={() => void changeStep(item.id)}><span className="setup-step-number" aria-hidden="true">{item.complete ? "✓" : index + 1}</span><span><strong>{item.label}</strong><small>{descriptions[item.id]}</small></span></button>)}</nav>
    <section className="setup-stage" aria-labelledby="setup-step-heading">
      <h2 id="setup-step-heading" tabIndex={-1}>{application === "foundry" && step === "profile" ? "Choose How People See You." : state.steps.find(item => item.id === step)?.label}</h2>
      <p className="setup-stage-description">{descriptions[step]}</p>
      {step === "goals" && <><fieldset className="setup-goals" data-field="goals"><legend>What Would You Like to Do? Choose All That Apply.</legend>{state.options.map(goal => <label className={`setup-goal${input.goals.includes(goal.id) ? " is-selected" : ""}`} key={goal.id}><input type="checkbox" checked={input.goals.includes(goal.id)} onChange={event => { const checked = event.target.checked; setInput(previous => ({ ...previous, goals: checked ? [...previous.goals, goal.id] : previous.goals.filter(id => id !== goal.id), ...(goal.id === "sell" && !checked ? { salesIntent: undefined } : {}) })); }} /><span><strong>{goal.label}</strong><small>{goal.description}</small></span></label>)}</fieldset>
        {application === "foundry" && input.goals.includes("sell") && <fieldset className="setup-sales-intent" data-field="salesIntent" aria-describedby={errors.salesIntent ? "setup-sales-error" : undefined}><legend>How Would You Like to Distribute Your Work?</legend><div className="setup-sales-options"><label className={`setup-goal${input.salesIntent === "free" ? " is-selected" : ""}`}><input type="radio" name="salesIntent" value="free" checked={input.salesIntent === "free"} onChange={() => setInput(previous => ({ ...previous, salesIntent: "free" }))} /><span><strong>Free Distribution Only</strong><small>Start by sharing work samples on your profile.</small></span></label><label className={`setup-goal${input.salesIntent === "paid" ? " is-selected" : ""}`}><input type="radio" name="salesIntent" value="paid" checked={input.salesIntent === "paid"} onChange={() => setInput(previous => ({ ...previous, salesIntent: "paid" }))} /><span><strong>Sell Paid Products</strong><small>Set up identity verification, the seller agreement, and your storefront.</small></span></label></div>{errors.salesIntent && <p id="setup-sales-error" className="field-error">{errors.salesIntent}</p>}</fieldset>}
      </>}
      {step === "email" && <div className="form-stack"><p>{app.account?.email}</p><p>{app.account?.emailVerified ? "Your email is verified." : "Open the verification link in your inbox to continue."}</p><div className="actions"><button className="button subtle" disabled={saving} onClick={() => { setSaving(true); setError(undefined); void authClient.resend(next).then(() => setFeedback("Verification email accepted for delivery."), cause => setError(cause)).finally(() => setSaving(false)); }}>Resend Verification Email</button><button className="button subtle" disabled={saving} onClick={() => { setSaving(true); void app.refresh().then(() => setup.refresh()).catch(setError).finally(() => setSaving(false)); }}>Check Verification</button></div></div>}
      {step === "profile" && <SetupProfile value={input.profile} onChange={patch => setInput(previous => ({ ...previous, profile: { ...previous.profile, ...patch } }))} errors={errors} disabled={saving} onUploading={setPhotoUploading} />}
      {step === "identity" && <AccountIdentity onboarding initialName={input.legalName} onNameChange={legalName => setInput(previous => ({ ...previous, legalName }))} beforeStart={() => persist("draft", "identity").then(() => undefined)} />}
      {(step === "seller-agreement" || step === "storefront") && <SellerSetup key={step} step={step} draft={input.storefront} onDraft={storefront => setInput(previous => ({ ...previous, storefront }))} beforeSave={() => persist("draft", "storefront").then(() => undefined)} refresh={() => setup.refresh({ background: true, reportError: true })} />}
      {step === "finish" && <p>Your details are ready. Finish setup to get started. Your home page has optional suggestions based on your goals.</p>}
      <ErrorBox error={error || setup.error} />

    </section>
    </div>
    <footer className="setup-save-footer">
      <div className="setup-feedback small muted" role="status">{saving ? "Saving…" : feedback}</div>
      <div className="actions">{state.steps.findIndex(item => item.id === step) > 0 && <button className="button subtle" disabled={saving || photoUploading} onClick={() => void changeStep(state.steps[state.steps.findIndex(item => item.id === step) - 1].id)}>Back</button>}{blocked ? <button className="button" onClick={() => void reload()}>Reload Saved Setup</button> : <button className="button" disabled={saving || photoUploading || !canAdvance} onClick={() => void advance()}>{step === "finish" ? "Finish Setup" : "Continue"}</button>}{dirty && !blocked && <button className="button subtle" disabled={saving || photoUploading} onClick={() => void persist("draft", step).catch(() => undefined)}>Save Progress</button>}</div>
    </footer>
  </Frame>;
}
function SetupProfile({ value, onChange, errors, disabled, onUploading }: { value: SetupDraft; onChange: (patch: Partial<SetupDraft>) => void; errors: Record<string, string>; disabled: boolean; onUploading: (value: boolean) => void }) {
  const foundry = currentApplication() === "foundry";
  const person = usePerson()!, preview = { ...person, ...value, avatarMediaId: value.avatarMediaId || undefined };
  return <div className="setup-profile-layout"><div className="setup-profile-fields">
    <p className="muted">Your display name and profile are shared across Foundry and Alloy. Your private legal name is collected separately only if you choose to sell.</p>
    <ProfilePhotoField profile={preview} onChange={avatarMediaId => onChange({ avatarMediaId })} disabled={disabled} onUploading={onUploading} error={errors.avatarMediaId} actionLabel={foundry ? "Upload Photo" : undefined} />
    <label data-field="name">Display Name<input value={value.name} maxLength={80} disabled={disabled} onChange={event => onChange({ name: event.target.value })} aria-invalid={!!errors.name} />{errors.name && <small className="field-error">{errors.name}</small>}</label>
    <label data-field="handle">Username<input value={value.handle} maxLength={30} autoCapitalize="none" spellCheck={false} disabled={disabled} onChange={event => onChange({ handle: event.target.value })} aria-invalid={!!errors.handle} /><small>3–30 lowercase letters, numbers, or underscores.</small>{errors.handle && <small className="field-error">{errors.handle}</small>}</label>

    <label data-field="headline">Headline <span className="muted">(Optional)</span><input value={value.headline} maxLength={200} disabled={disabled} onChange={event => onChange({ headline: event.target.value })} aria-invalid={!!errors.headline} />{errors.headline && <small className="field-error">{errors.headline}</small>}</label>
    <label data-field="bio">About You <span className="muted">(Optional)</span><textarea value={value.bio} maxLength={12000} rows={4} disabled={disabled} onChange={event => onChange({ bio: event.target.value })} aria-invalid={!!errors.bio} />{errors.bio && <small className="field-error">{errors.bio}</small>}</label>
    <label>Who Can See Your Profile?<select value={value.visibility} disabled={disabled} onChange={event => onChange({ visibility: event.target.value as SetupDraft["visibility"] })}><option value="private">Private</option><option value="members">Members — signed-in members</option><option value="public">Public — anyone</option></select></label>
    <p className="muted small">You can add work samples and more profile details later.</p>
  </div>{foundry ? <aside className="setup-profile-aside" aria-label="Profile Preview"><h2>Profile Preview</h2><p>Preview only — not published yet.</p><div className="setup-profile-preview"><Avatar person={preview} /><h3>{value.name || "Your Display Name"}</h3><p className="muted">@{value.handle || "username"}</p>{value.headline && <p>{value.headline}</p>}{value.bio && <p>{value.bio}</p>}<small>{value.visibility === "private" ? "Private Profile" : value.visibility === "members" ? "Visible to Members" : "Public Profile"}</small></div></aside> : <aside className="setup-profile-preview" aria-label="Profile Preview"><Avatar person={preview} /><h3>{value.name || "Your Display Name"}</h3><p className="muted">@{value.handle || "username"}</p>{value.headline && <p>{value.headline}</p>}{value.bio && <p>{value.bio}</p>}<small>{value.visibility === "private" ? "Private Profile" : value.visibility === "members" ? "Visible to Members" : "Public Profile"}</small></aside>}</div>;
}
function SellerSetup({ step, draft, onDraft, beforeSave, refresh }: { step: "seller-agreement" | "storefront"; draft?: { name: string; handle: string }; onDraft: (value: { name: string; handle: string }) => void; beforeSave: () => Promise<void>; refresh: () => Promise<unknown> }) {
  const person = usePerson()!, state = useExpansion(`onboarding-seller:${person.id}:${step}`, () => marketplaceServices.account());
  if (!state.data) return <><ErrorBox error={state.error} />{state.error ? <button className="button subtle" onClick={() => void state.refresh()}>Retry</button> : <Pending label="Loading Seller Setup…" />}</>;
  return step === "seller-agreement" ? <SellerIdentity onboarding account={state.data} onSaved={async () => { await state.refresh(); await refresh(); }} /> : <StorefrontForm onboarding store={state.data.stores.find(store => store.permission === "owner")} canCreate={!state.data.stores.some(store => store.permission === "owner")} initialDraft={draft} onDraftChange={onDraft} beforeSave={beforeSave} onSaved={async () => { await state.refresh(); await refresh(); }} />;
}
