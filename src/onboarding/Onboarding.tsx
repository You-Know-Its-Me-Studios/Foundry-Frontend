import {
  UsersThree,
  Briefcase,
  BookOpen,
  ChalkboardTeacher,
  ShoppingBag,
  Storefront,
  type Icon,
} from "@phosphor-icons/react";
import { Modal, Field } from "../components/ui";
import { PolicyNotices } from "../components/PolicyNotices";
import {
  profileTimeZones,
  profileTimeZoneLabel,
} from "../domain/profile-timezone";
import "../pages/foundry-workspace.css";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
  type ReactNode,
} from "react";
import { useSearchParams } from "react-router-dom";
import {
  Link,
  Navigate,
  useNavigate,
} from "../components/ApplicationNavigation";
import { useApp, usePerson } from "../app/state";
import {
  Avatar,
  ErrorBox,
  PageHead,
  Pending,
  RequireSession,
} from "../components/ui";
import { ProfilePhotoField } from "../components/ProfilePhotoField";
import { focusProfileField } from "../components/ProfileBasics";
import { AccountIdentity } from "../components/AccountIdentity";
import { ServiceError } from "../domain/models";
import { authClient } from "../services/api";
import { currentApplication } from "../services/application";
import { safeAuthenticationDestination } from "../domain/authentication";
import { marketplaceServices } from "../services/marketplace";
import {
  clearSetupReturn,
  restoredSetupNext,
  rememberSetupReturn,
} from "../services/setupReturn";
import { useExpansion } from "../app/expansion";
import { SellerIdentity, StorefrontForm } from "../pages/SellerSetup";
import {
  setupServices,
  useOnboarding,
  type SetupDraft,
  type SetupInput,
  type SetupSave,
  type SetupState,
  type SetupStep,
} from "./state";
import "./onboarding.css";

const editable = (step: SetupStep) =>
  ["goals", "profile", "identity", "storefront"].includes(step);
const stepIds: SetupStep[] = [
  "goals",
  "email",
  "profile",
  "identity",
  "seller-agreement",
  "storefront",
  "finish",
];
const descriptions: Record<SetupStep, string> = {
  email: "Confirm the address you use to sign in.",
  goals: "Choose what you want to do here.",
  profile: "Choose how people see you.",
  identity: "Verify your identity to sell paid products.",
  "seller-agreement": "Review and sign the current seller agreement.",
  storefront: "Set up the storefront for your products.",
  finish: "You are ready to get started.",
};
const fields = (
  step: SetupStep,
  input: SetupInput,
): Pick<
  SetupSave,
  "goals" | "salesIntent" | "profile" | "legalName" | "storefront"
> =>
  step === "goals"
    ? {
        goals: [...input.goals].sort(),
        ...(input.goals.includes("sell") && input.salesIntent
          ? { salesIntent: input.salesIntent }
          : {}),
      }
    : step === "profile"
      ? { profile: input.profile }
      : step === "identity"
        ? { legalName: input.legalName || "" }
        : step === "storefront"
          ? { storefront: input.storefront || { name: "", handle: "" } }
          : {};
function destinationFor(
  state: SetupState | undefined,
  requested: string | null | undefined,
  application: "foundry" | "alloy",
) {
  if (
    requested &&
    safeAuthenticationDestination(requested, application) === requested
  )
    return requested;
  if (application === "alloy")
    return safeAuthenticationDestination(undefined, application);
  const goal = state?.options.find((option) =>
    state.input.goals.includes(option.id),
  );
  return goal?.href || "/people";
}
export function RequiredOnboarding() {
  const { appLoading } = useApp(),
    navigate = useNavigate();
  if (appLoading && currentApplication() === "foundry")
    return (
      <FoundrySetupFrame
        title="Account Setup"
        onClose={() => navigate("/", { replace: true })}
      >
        <div className="setup-modal-body">
          <h1 id="setup-step-heading">Account Setup</h1>
          <div
            className="content-skeleton"
            aria-label="Loading account setup"
            role="status"
          >
            <i />
            <i />
            <i />
          </div>
        </div>
        <footer className="setup-modal-footer">
          <span />
          <button className="button" disabled>
            Continue
          </button>
        </footer>
      </FoundrySetupFrame>
    );
  return (
    <RequireSession>
      <SetupContent />
    </RequireSession>
  );
}

function SetupContent() {
  const navigate = useNavigate();
  const state = useOnboarding(),
    person = usePerson()!,
    { account } = useApp(),
    [params, setParams] = useSearchParams();
  const application = currentApplication();
  const enteredRequired = useRef(account?.onboardingRequired === true);
  const [recovered] = useState(() => restoredSetupNext(application, person.id));
  const destination = destinationFor(
    state.data,
    params.get("next") || recovered,
    application,
  );
  useEffect(() => {
    if (!account?.onboardingRequired) return;
    const requested = params.get("next");
    if (
      requested &&
      safeAuthenticationDestination(requested, application) === requested
    )
      rememberSetupReturn(
        `${application === "alloy" ? "/alloy/onboarding" : "/onboarding"}?app=${application}&next=${encodeURIComponent(requested)}`,
        application,
        person.id,
      );
    if (!params.has("next") && recovered)
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          next.set("app", application);
          next.set("next", recovered);
          return next;
        },
        { replace: true },
      );
  }, [
    account?.onboardingRequired,
    application,
    person.id,
    recovered,
    params,
    setParams,
  ]);
  if (!account?.onboardingRequired && !enteredRequired.current)
    return (
      <Navigate
        replace
        to={destination.startsWith("/onboarding") ? "/workspace" : destination}
      />
    );
  if (!state.data)
    return application === "foundry" ? (
      <FoundrySetupFrame
        title="Account Setup"
        onClose={() => navigate("/", { replace: true })}
      >
        <div className="setup-modal-body">
          <h1 id="setup-step-heading">Account Setup</h1>
          {state.error ? (
            <div className="setup-inline-error" role="alert">
              <span>Couldn’t load account setup.</span>
              <button
                className="button subtle"
                onClick={() => void state.refresh()}
              >
                Retry
              </button>
            </div>
          ) : (
            <div
              className="content-skeleton"
              aria-label="Loading account setup"
              role="status"
            >
              <i />
              <i />
              <i />
            </div>
          )}
        </div>
        <footer className="setup-modal-footer">
          <span />
          <button className="button" disabled>
            Continue
          </button>
        </footer>
      </FoundrySetupFrame>
    ) : (
      <div className="container section setup-page">
        <PageHead title="Set Up Your Account" />
        <ErrorBox error={state.error} />
        {state.error ? (
          <button
            className="button subtle"
            onClick={() => void state.refresh()}
          >
            Retry
          </button>
        ) : (
          <Pending label="Loading Setup…" />
        )}
      </div>
    );
  return <SetupForm key={person.id} initialState={state.data} />;
}
function SetupForm({ initialState }: { initialState: SetupState }) {
  const application = currentApplication();
  const app = useApp(),
    setup = useOnboarding(),
    navigate = useNavigate(),
    [params, setParams] = useSearchParams();
  const [input, setInput] = useState(initialState.input),
    [selected, setSelected] = useState<SetupStep>(initialState.activeStep);
  const [saving, setSaving] = useState(false),
    [submitting, setSubmitting] = useState(false),
    [error, setError] = useState<Error>(),
    [feedback, setFeedback] = useState("");
  const [blocked, setBlocked] = useState(false),
    [autosavePaused, setAutosavePaused] = useState(false),
    [reloadGeneration, setReloadGeneration] = useState(0);
  const [photoUploading, setPhotoUploading] = useState(false),
    [childBusy, setChildBusy] = useState(false),
    [completing, setCompleting] = useState(false);
  const closing = useRef(false),
    presented = useRef(new Set<SetupStep>()),
    lastIncomplete = useRef(initialState),
    retryOperation = useRef<(() => void) | undefined>(undefined);
  const revision = useRef(initialState.revision),
    confirmed = useRef(initialState),
    current = useRef(input),
    alive = useRef(true),
    continuing = useRef(false),
    flight = useRef<Promise<SetupState> | undefined>(undefined),
    pending = useRef<SetupSave | undefined>(undefined);
  const saved = useRef(
    new Map(
      stepIds.map((step) => [
        step,
        JSON.stringify(fields(step, initialState.input)),
      ]),
    ),
  );
  current.current = input;
  if (setup.data && setup.data.revision >= confirmed.current.revision)
    confirmed.current = setup.data;
  const authoritative = confirmed.current;
  if (!authoritative.complete) lastIncomplete.current = authoritative;
  const state = authoritative.complete ? lastIncomplete.current : authoritative,
    selectedStep = state.steps.find((step) => step.id === selected);
  const resume =
    state.activeStep === "finish" && application === "foundry"
      ? [...state.steps]
          .reverse()
          .find(
            (item) =>
              ["profile", "storefront"].includes(item.id) && item.available,
          )?.id || "profile"
      : state.activeStep;
  const step =
    selectedStep?.available &&
    !(application === "foundry" && selected === "finish")
      ? selected
      : resume;
  presented.current.add(step);
  const visibleSteps = state.steps.filter(
    (item) =>
      item.id !== "finish" &&
      (["goals", "profile"].includes(item.id) ||
        !item.complete ||
        presented.current.has(item.id)),
  );
  const stepIndex = visibleSteps.findIndex((item) => item.id === step);
  const last = stepIndex === visibleSteps.length - 1;
  const dirty =
    editable(step) &&
    JSON.stringify(fields(step, input)) !== saved.current.get(step);
  const firstDirty = state.steps.findIndex(
    (item) =>
      editable(item.id) &&
      JSON.stringify(fields(item.id, input)) !== saved.current.get(item.id),
  );
  const next = destinationFor(
    state,
    params.get("next") ||
      restoredSetupNext(application, app.data.session.profileId),
    application,
  );
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (selected !== step) setSelected(step);
  }, [selected, step]);
  useEffect(() => {
    setFeedback("");
    if (!blocked) setError(undefined);
  }, [input]);
  const persist = useCallback(
    (action: "draft" | "continue", at: SetupStep): Promise<SetupState> => {
      // Each caller queues behind the complete drain, including edits made in flight.
      const previous = flight.current;
      const operation: Promise<SetupState> = (async () => {
        if (previous) await previous;
        while (true) {
          if (!alive.current)
            throw new DOMException("Setup was closed.", "AbortError");
          if (blocked) throw new Error("Reload saved setup before continuing.");
          if (
            !pending.current &&
            action === "draft" &&
            JSON.stringify(fields(at, current.current)) ===
              saved.current.get(at)
          )
            return confirmed.current;
          const request = pending.current || {
            revision: revision.current,
            requestId: crypto.randomUUID(),
            action,
            step: at,
            ...structuredClone(fields(at, current.current)),
          };
          pending.current = request;
          const result = await setupServices.save(request, application);
          revision.current = result.revision;
          confirmed.current = result;
          pending.current = undefined;
          saved.current.set(
            request.step,
            JSON.stringify(fields(request.step, result.input)),
          );
          if (alive.current) {
            setup.update(result);
            setFeedback(request.action === "draft" ? "Progress saved." : "");
          }
          // A retried request keeps its original ID/payload. Only acknowledge that
          // snapshot; newer local changes are sent with the returned revision.
          const {
            revision: _revision,
            requestId: _requestId,
            action: savedAction,
            step: savedStep,
            ...snapshot
          } = request;
          if (
            savedStep === at &&
            savedAction === action &&
            JSON.stringify(fields(at, current.current)) ===
              JSON.stringify(snapshot)
          )
            return result;
        }
      })()
        .catch((cause) => {
          if (cause instanceof ServiceError && cause.code !== "STORAGE") {
            pending.current = undefined;
            if (cause.code === "CONFLICT" && !Object.keys(cause.fields).length)
              setBlocked(true);
          }
          if (alive.current) {
            setError(
              cause instanceof Error
                ? cause
                : new Error("Setup could not be saved. Try again."),
            );
            if (action === "draft" && !continuing.current && !closing.current)
              retryOperation.current = () => {
                void persist("draft", at).catch(() => undefined);
              };
            if (
              action === "continue" &&
              cause instanceof ServiceError &&
              Object.keys(cause.fields).length
            )
              focusProfileField(Object.keys(cause.fields)[0], {
                preventScroll: true,
              });
          }
          throw cause;
        })
        .finally(() => {
          if (flight.current === operation) {
            flight.current = undefined;
            if (alive.current) setSaving(false);
          }
        });
      flight.current = operation;
      setSaving(true);
      setError(undefined);
      return operation;
    },
    [setup.update, blocked, application],
  );
  useEffect(() => {
    if (
      !dirty ||
      blocked ||
      autosavePaused ||
      saving ||
      submitting ||
      error ||
      closing.current
    )
      return;
    const timer = setTimeout(() => {
      void persist("draft", step).catch(() => undefined);
    }, 800);
    return () => clearTimeout(timer);
  }, [
    input,
    dirty,
    blocked,
    autosavePaused,
    saving,
    submitting,
    error,
    step,
    persist,
  ]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (
        editable(step) &&
        JSON.stringify(fields(step, current.current)) !==
          saved.current.get(step)
      ) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [step]);
  const changeStep = async (target: SetupStep) => {
    retryOperation.current = () => void changeStep(target);
    const targetIndex = state.steps.findIndex((item) => item.id === target);
    if (
      continuing.current ||
      closing.current ||
      childBusy ||
      !state.steps.some((item) => item.id === target && item.available) ||
      (firstDirty >= 0 && targetIndex > firstDirty)
    )
      return;
    continuing.current = true;
    setSubmitting(true);
    try {
      if (dirty || flight.current) await persist("draft", step);
      setSelected(target);
      setError(undefined);
      setFeedback("");
    } catch {
      /* The unchanged form and save error remain visible. */
    } finally {
      continuing.current = false;
      if (alive.current) setSubmitting(false);
    }
  };
  const advance = async () => {
    retryOperation.current = () => void advance();
    if (photoUploading || blocked || continuing.current || closing.current)
      return;
    continuing.current = true;
    setSubmitting(true);
    try {
      if (!authoritative.complete && (dirty || flight.current))
        await persist("draft", step);
      let result = authoritative.complete
        ? authoritative
        : await persist(
            "continue",
            pending.current?.step === "finish" ? "finish" : step,
          );
      if (
        application === "foundry" &&
        !result.complete &&
        result.activeStep === "finish"
      )
        result = await persist("continue", "finish");
      if (!alive.current) return;
      setAutosavePaused(false);
      if (result.complete) {
        setCompleting(true);
        const target = destinationFor(
          result,
          params.get("next") ||
            restoredSetupNext(application, app.data.session.profileId),
          application,
        );
        await app.refreshAccount();
        if (application === "alloy") await app.refresh();
        if (!alive.current) return;
        closing.current = true;
        clearSetupReturn(application, app.data.session.profileId);
        navigate(target, { replace: true });
        if (application === "foundry") void app.refresh();
      } else setSelected(result.activeStep);
    } catch (cause) {
      if (alive.current)
        setError(
          cause instanceof Error
            ? cause
            : new Error("Setup could not be completed."),
        );
    } finally {
      continuing.current = false;
      if (alive.current) {
        setCompleting(false);
        setSubmitting(false);
      }
    }
  };
  const close = async () => {
    retryOperation.current = () => void close();
    if (closing.current || !alive.current || continuing.current || childBusy)
      return;
    closing.current = true;
    setSubmitting(true);
    try {
      if (flight.current) await flight.current;
      if (!authoritative.complete && (dirty || flight.current))
        await persist("draft", step);
      navigate("/", { replace: true });
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLAnchorElement>('header a[href="/"]')
          ?.focus({ preventScroll: true }),
      );
    } catch {
      closing.current = false;
    } finally {
      if (alive.current) setSubmitting(false);
    }
  };
  const reload = async () => {
    try {
      const value = await setupServices.state(application);
      // Keep local edits while refreshing the concurrency revision and other steps.
      const before = JSON.parse(saved.current.get(step) || "{}");
      const local = fields(step, current.current);
      const merged = { ...value.input };
      if (local.profile) {
        const changes = Object.fromEntries(
          Object.entries(local.profile).filter(
            ([key, value]) =>
              JSON.stringify(value) !== JSON.stringify(before.profile?.[key]),
          ),
        );
        merged.profile = { ...value.input.profile, ...changes };
      } else if (local.storefront) {
        const changes = Object.fromEntries(
          Object.entries(local.storefront).filter(
            ([key, value]) =>
              JSON.stringify(value) !==
              JSON.stringify(before.storefront?.[key]),
          ),
        );
        merged.storefront = {
          name: "",
          handle: "",
          ...value.input.storefront,
          ...changes,
        };
      } else {
        Object.assign(
          merged,
          Object.fromEntries(
            Object.entries(local).filter(
              ([key, value]) =>
                JSON.stringify(value) !== JSON.stringify(before[key]),
            ),
          ),
        );
      }
      revision.current = value.revision;
      confirmed.current = value;
      pending.current = undefined;
      setBlocked(false);
      saved.current = new Map(
        stepIds.map((item) => [
          item,
          JSON.stringify(fields(item, value.input)),
        ]),
      );
      setInput(merged);
      setSelected(
        value.steps.some((item) => item.id === step && item.available)
          ? step
          : value.activeStep,
      );
      setAutosavePaused(true);
      setReloadGeneration((previous) => previous + 1);
      setup.update(value);
      setError(undefined);
      setFeedback("Saved changes reloaded. Review your entries and continue.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause
          : new Error("Saved setup could not be loaded."),
      );
    }
  };
  const stepComplete = state.steps.find((item) => item.id === step)?.complete;
  const canAdvance =
    step === "goals"
      ? input.goals.length > 0 &&
        (!input.goals.includes("sell") || !!input.salesIntent)
      : step === "profile" || step === "finish" || stepComplete;
  const errors =
    error instanceof ServiceError
      ? Object.fromEntries(
          Object.entries(error.fields).map(([key, value]) => [
            key.replace(/^profile\./, ""),
            value,
          ]),
        )
      : {};
  if (application === "foundry")
    return (
      <FoundrySetupView
        state={state}
        complete={authoritative.complete}
        reloadGeneration={reloadGeneration}
        input={input}
        setInput={setInput}
        step={step}
        stepIndex={stepIndex}
        visibleSteps={visibleSteps}
        saving={submitting || childBusy || completing}
        blocked={blocked}
        errors={errors}
        error={error || setup.error}
        feedback={feedback}
        last={last}
        canAdvance={!!canAdvance}
        close={() => void close()}
        advance={() => void advance()}
        back={() => {
          const previous = visibleSteps
            .slice(0, stepIndex)
            .reverse()
            .find(
              (item) =>
                ["goals", "profile", "storefront"].includes(item.id) &&
                item.available,
            );
          if (previous) void changeStep(previous.id);
        }}
        retry={() => {
          if (blocked) void reload();
          else if (retryOperation.current) retryOperation.current();
          else void advance();
        }}
        persistIdentity={() =>
          persist("draft", "identity").then(() => undefined)
        }
        beforeStoreSave={() =>
          persist("draft", "storefront").then(() => undefined)
        }
        refresh={() => setup.refresh({ background: true, reportError: true })}
        onChildBusy={setChildBusy}
      />
    );
  const Frame = "div";
  return (
    <Frame className="container section setup-page">
      <PageHead
        variant="operational"
        title="Set Up Your Account"
        body="A few details to help you get started."
        actions={
          <Link className="text-link" to={next}>
            Return to Your Destination
          </Link>
        }
      />
      <div className="setup-layout">
        <nav className="setup-steps" aria-label="Account Setup Steps">
          <p className="setup-mobile-progress">
            Step {state.steps.findIndex((item) => item.id === step) + 1} of{" "}
            {state.steps.length}
          </p>
          {state.steps.map((item, index) => (
            <button
              key={item.id}
              className="setup-step"
              disabled={
                !item.available ||
                saving ||
                photoUploading ||
                (firstDirty >= 0 && index > firstDirty)
              }
              aria-current={item.id === step ? "step" : undefined}
              onClick={() => void changeStep(item.id)}
            >
              <span className="setup-step-number" aria-hidden="true">
                {item.complete ? "✓" : index + 1}
              </span>
              <span>
                <strong>{item.label}</strong>
                <small>{descriptions[item.id]}</small>
              </span>
            </button>
          ))}
        </nav>
        <section className="setup-stage" aria-labelledby="setup-step-heading">
          <h2 id="setup-step-heading" tabIndex={-1}>
            {state.steps.find((item) => item.id === step)?.label}
          </h2>
          <p className="setup-stage-description">{descriptions[step]}</p>
          {step === "goals" && (
            <>
              <fieldset className="setup-goals" data-field="goals">
                <legend>
                  What Would You Like to Do? Choose All That Apply.
                </legend>
                {state.options.map((goal) => (
                  <label
                    className={`setup-goal${input.goals.includes(goal.id) ? " is-selected" : ""}`}
                    key={goal.id}
                  >
                    <input
                      type="checkbox"
                      checked={input.goals.includes(goal.id)}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        setInput((previous) => ({
                          ...previous,
                          goals: checked
                            ? [...previous.goals, goal.id]
                            : previous.goals.filter((id) => id !== goal.id),
                          ...(goal.id === "sell" && !checked
                            ? { salesIntent: undefined }
                            : {}),
                        }));
                      }}
                    />
                    <span>
                      <strong>{goal.label}</strong>
                      <small>{goal.description}</small>
                    </span>
                  </label>
                ))}
              </fieldset>
            </>
          )}
          {step === "email" && (
            <div className="form-stack">
              <p>{app.account?.email}</p>
              <p>
                {app.account?.emailVerified
                  ? "Your email is verified."
                  : "Open the verification link in your inbox to continue."}
              </p>
              <div className="actions">
                <button
                  className="button subtle"
                  disabled={saving}
                  onClick={() => {
                    setSaving(true);
                    setError(undefined);
                    void authClient
                      .resend(next)
                      .then(
                        () =>
                          setFeedback(
                            "Verification email accepted for delivery.",
                          ),
                        (cause) => setError(cause),
                      )
                      .finally(() => setSaving(false));
                  }}
                >
                  Resend Verification Email
                </button>
                <button
                  className="button subtle"
                  disabled={saving}
                  onClick={() => {
                    setSaving(true);
                    void app
                      .refresh()
                      .then(() => setup.refresh())
                      .catch(setError)
                      .finally(() => setSaving(false));
                  }}
                >
                  Check Verification
                </button>
              </div>
            </div>
          )}
          {step === "profile" && (
            <SetupProfile
              value={input.profile}
              onChange={(patch) =>
                setInput((previous) => ({
                  ...previous,
                  profile: { ...previous.profile, ...patch },
                }))
              }
              errors={errors}
              disabled={saving}
              onUploading={setPhotoUploading}
            />
          )}
          {step === "identity" && (
            <AccountIdentity
              onboarding
              initialName={input.legalName}
              onNameChange={(legalName) =>
                setInput((previous) => ({ ...previous, legalName }))
              }
              beforeStart={() =>
                persist("draft", "identity").then(() => undefined)
              }
            />
          )}
          {(step === "seller-agreement" || step === "storefront") && (
            <SellerSetup
              key={step}
              step={step}
              draft={input.storefront}
              onDraft={(storefront) =>
                setInput((previous) => ({ ...previous, storefront }))
              }
              beforeSave={() =>
                persist("draft", "storefront").then(() => undefined)
              }
              refresh={() =>
                setup.refresh({ background: true, reportError: true })
              }
            />
          )}
          {step === "finish" && (
            <p>
              Your details are ready. Finish setup to get started. Your home
              page has optional suggestions based on your goals.
            </p>
          )}
          <ErrorBox error={error || setup.error} />
        </section>
      </div>
      <footer className="setup-save-footer">
        <div className="setup-feedback small muted" role="status">
          {saving ? "Saving…" : feedback}
        </div>
        <div className="actions">
          {state.steps.findIndex((item) => item.id === step) > 0 && (
            <button
              className="button subtle"
              disabled={saving || photoUploading}
              onClick={() =>
                void changeStep(
                  state.steps[
                    state.steps.findIndex((item) => item.id === step) - 1
                  ].id,
                )
              }
            >
              Back
            </button>
          )}
          {blocked ? (
            <button className="button" onClick={() => void reload()}>
              Reload Saved Setup
            </button>
          ) : (
            <button
              className="button"
              disabled={saving || photoUploading || !canAdvance}
              onClick={() => void advance()}
            >
              {step === "finish" ? "Finish Setup" : "Continue"}
            </button>
          )}
          {dirty && !blocked && (
            <button
              className="button subtle"
              disabled={saving || photoUploading}
              onClick={() => void persist("draft", step).catch(() => undefined)}
            >
              Save Progress
            </button>
          )}
        </div>
      </footer>
    </Frame>
  );
}
const goalIcons: Record<string, Icon> = {
  collaborate: UsersThree,
  recruit: Briefcase,
  learn: BookOpen,
  "publish-learning": ChalkboardTeacher,
  buy: ShoppingBag,
  sell: Storefront,
};
function FoundrySetupFrame({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal
      title={title}
      labelledBy="setup-step-heading"
      className="foundry-onboarding-modal"
      portal
      backdropDismissible={false}
      onClose={onClose}
      header={
        <span className="setup-modal-brand">
          <img src="/media/foundry-mark.svg?v=blue" alt="" />
          <span>foundry</span>
        </span>
      }
    >
      {children}
    </Modal>
  );
}
function FoundrySetupView({
  state,
  complete,
  reloadGeneration,
  input,
  setInput,
  step,
  stepIndex,
  visibleSteps,
  saving,
  blocked,
  errors,
  error,
  feedback,
  last,
  canAdvance,
  close,
  advance,
  back,
  retry,
  persistIdentity,
  beforeStoreSave,
  refresh,
  onChildBusy,
}: {
  state: SetupState;
  complete: boolean;
  reloadGeneration: number;
  input: SetupInput;
  setInput: Dispatch<SetStateAction<SetupInput>>;
  step: SetupStep;
  stepIndex: number;
  visibleSteps: SetupState["steps"];
  saving: boolean;
  blocked: boolean;
  errors: Record<string, string>;
  error?: Error;
  feedback: string;
  last: boolean;
  canAdvance: boolean;
  close: () => void;
  advance: () => void;
  back: () => void;
  retry: () => void;
  persistIdentity: () => Promise<void>;
  beforeStoreSave: () => Promise<void>;
  refresh: () => Promise<unknown>;
  onChildBusy: (pending: boolean) => void;
}) {
  const [params] = useSearchParams();
  const app = useApp(),
    [checking, setChecking] = useState(false),
    [emailError, setEmailError] = useState(false),
    [emailSent, setEmailSent] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const heading =
    step === "goals"
      ? "What Would You Like to Do?"
      : state.steps.find((item) => item.id === step)?.label ||
        "Set Up Your Profile";
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
    document
      .getElementById("setup-step-heading")
      ?.focus({ preventScroll: true });
  }, [step]);
  const profile = input.profile;
  const changeProfile = (patch: Partial<SetupDraft>) =>
    setInput((previous) => ({
      ...previous,
      profile: { ...previous.profile, ...patch },
    }));
  const form = complete
    ? undefined
    : step === "storefront"
      ? "onboarding-storefront-form"
      : step === "seller-agreement" &&
          !state.steps.find((item) => item.id === step)?.complete
        ? "onboarding-seller-agreement"
        : step === "profile"
          ? "onboarding-profile-form"
          : undefined;
  const hasFieldError = Object.keys(errors).some((key) =>
    [
      "name",
      "handle",
      "timezone",
      "visibility",
      "goals",
      "salesIntent",
    ].includes(key),
  );
  return (
    <FoundrySetupFrame title={heading} onClose={close}>
      <div className="setup-modal-progress">
        <span>
          Step {stepIndex + 1} of {visibleSteps.length}
        </span>
        <progress
          aria-label="Account Setup Progress"
          value={stepIndex + 1}
          max={visibleSteps.length}
        />
      </div>
      <div className="setup-modal-body" ref={body}>
        <h1 id="setup-step-heading" tabIndex={-1}>
          {heading}
        </h1>
        <fieldset className="setup-modal-controls" disabled={complete}>
          {step === "goals" && (
            <>
              <p>Choose all that apply.</p>
              <fieldset
                className="setup-modal-goals"
                aria-labelledby="setup-step-heading"
                aria-describedby={errors.goals ? "setup-goal-error" : undefined}
                disabled={saving}
              >
                {state.options.map((goal) => {
                  const Icon = goalIcons[goal.id];
                  return (
                    <label
                      className={`setup-modal-goal${input.goals.includes(goal.id) ? " is-selected" : ""}`}
                      key={goal.id}
                    >
                      <Icon size={24} aria-hidden="true" />
                      <span>{goal.label}</span>
                      <input
                        type="checkbox"
                        checked={input.goals.includes(goal.id)}
                        onChange={(event) => {
                          const checked = event.target.checked;
                          setInput((previous) => ({
                            ...previous,
                            goals: checked
                              ? previous.goals.includes(goal.id)
                                ? previous.goals
                                : [...previous.goals, goal.id]
                              : previous.goals.filter((id) => id !== goal.id),
                            ...(goal.id === "sell" && !checked
                              ? { salesIntent: undefined }
                              : {}),
                          }));
                        }}
                      />
                    </label>
                  );
                })}
              </fieldset>
              {errors.goals && (
                <p className="field-error" id="setup-goal-error">
                  {errors.goals}
                </p>
              )}
              {input.goals.includes("sell") && (
                <fieldset
                  className="setup-modal-sales"
                  disabled={saving}
                  aria-describedby={
                    errors.salesIntent ? "setup-sales-error" : undefined
                  }
                >
                  <legend>How Would You Like to Distribute Your Work?</legend>
                  {[
                    ["free", "Free Distribution Only"],
                    ["paid", "Sell Paid Products"],
                  ].map(([value, label]) => (
                    <label className="check-row" key={value}>
                      <input
                        type="radio"
                        name="salesIntent"
                        checked={input.salesIntent === value}
                        onChange={() =>
                          setInput((previous) => ({
                            ...previous,
                            salesIntent: value as "free" | "paid",
                          }))
                        }
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                  {errors.salesIntent && (
                    <p className="field-error" id="setup-sales-error">
                      {errors.salesIntent}
                    </p>
                  )}
                </fieldset>
              )}
            </>
          )}
          {step === "profile" && (
            <form
              id="onboarding-profile-form"
              noValidate
              autoComplete="off"
              onSubmit={(event) => {
                event.preventDefault();
                advance();
              }}
            >
              <div className="setup-modal-profile">
                <Field
                  label="Display Name"
                  name="name"
                  error={errors.name}
                  required
                >
                  <input
                    autoComplete="off"
                    value={profile.name}
                    minLength={2}
                    maxLength={80}
                    disabled={saving}
                    onChange={(event) =>
                      changeProfile({ name: event.target.value })
                    }
                  />
                </Field>
                <Field
                  label="Username"
                  name="handle"
                  error={errors.handle}
                  required
                >
                  <input
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={profile.handle}
                    minLength={3}
                    maxLength={30}
                    pattern="[a-z0-9_]{3,30}"
                    disabled={saving}
                    onChange={(event) =>
                      changeProfile({ handle: event.target.value })
                    }
                  />
                </Field>
                <Field
                  label="Time Zone"
                  name="timezone"
                  error={errors.timezone}
                >
                  <select
                    autoComplete="off"
                    value={profile.timezone || ""}
                    disabled={saving}
                    onChange={(event) =>
                      changeProfile({ timezone: event.target.value })
                    }
                  >
                    <option value="">Not Set</option>
                    {profile.timezone &&
                      !profileTimeZones.includes(profile.timezone) && (
                        <option value={profile.timezone}>
                          {profile.timezone}
                        </option>
                      )}
                    {profileTimeZones.map((zone) => (
                      <option key={zone} value={zone}>
                        {profileTimeZoneLabel(zone)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  label="Profile Visibility"
                  name="visibility"
                  error={errors.visibility}
                >
                  <select
                    autoComplete="off"
                    value={profile.visibility}
                    disabled={saving}
                    onChange={(event) =>
                      changeProfile({
                        visibility: event.target
                          .value as SetupDraft["visibility"],
                      })
                    }
                  >
                    <option value="private">Private</option>
                    <option value="members">Members</option>
                    <option value="public">Public</option>
                  </select>
                </Field>
              </div>
              {profile.timezone && (
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={profile.showTimezone === true}
                    disabled={saving}
                    onChange={(event) =>
                      changeProfile({ showTimezone: event.target.checked })
                    }
                  />
                  <span>Show Time Zone on My Profile</span>
                </label>
              )}
              <PolicyNotices onboarding />
            </form>
          )}
          {step === "email" && (
            <>
              <p>Verify your email to continue.</p>
              <p>
                <strong>{app.account?.email}</strong>
              </p>
              <div className="actions">
                <button
                  type="button"
                  className="button subtle"
                  disabled={checking || saving}
                  onClick={() => {
                    setChecking(true);
                    setEmailError(false);
                    void authClient
                      .resend(params.get("next") || undefined)
                      .then(
                        () => setEmailSent(true),
                        () => setEmailError(true),
                      )
                      .finally(() => setChecking(false));
                  }}
                >
                  Resend Verification Email
                </button>
                <button
                  type="button"
                  className="button subtle"
                  disabled={checking || saving}
                  onClick={() => {
                    setChecking(true);
                    setEmailError(false);
                    void app
                      .refreshAccount()
                      .then(() => refresh())
                      .catch(() => setEmailError(true))
                      .finally(() => setChecking(false));
                  }}
                >
                  Check Verification
                </button>
              </div>
              {emailSent && <p role="status">Verification email requested.</p>}
              {emailError && (
                <div className="setup-inline-error" role="alert">
                  Couldn’t check email verification.{" "}
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      setEmailError(false);
                      void refresh().catch(() => setEmailError(true));
                    }}
                  >
                    Retry
                  </button>
                </div>
              )}
            </>
          )}
          {step === "identity" && (
            <AccountIdentity
              onboarding
              initialName={input.legalName}
              onNameChange={(legalName) =>
                setInput((previous) => ({ ...previous, legalName }))
              }
              beforeStart={persistIdentity}
            />
          )}
          {(step === "seller-agreement" || step === "storefront") && (
            <SellerSetup
              key={`${step}:${reloadGeneration}`}
              step={step}
              draft={input.storefront}
              onDraft={(storefront) =>
                setInput((previous) => ({ ...previous, storefront }))
              }
              beforeSave={beforeStoreSave}
              refresh={refresh}
              onContinue={advance}
              onPendingChange={onChildBusy}
            />
          )}
        </fieldset>
        {error && !hasFieldError && (
          <div className="setup-inline-error" role="alert">
            <span>
              {blocked
                ? "Your setup changed in another window. Reload your saved setup."
                : "Couldn’t save your setup."}
            </span>
            <button
              type="button"
              className="button subtle"
              disabled={saving}
              onClick={retry}
            >
              Retry
            </button>
          </div>
        )}
      </div>
      <footer className="setup-modal-footer">
        <button
          type="button"
          className="button subtle"
          disabled={complete || stepIndex === 0 || saving || checking}
          onClick={back}
        >
          Back
        </button>
        <span className="sr-only" role="status">
          {saving ? "Saving…" : feedback}
        </span>
        <button
          className="button"
          type={form ? "submit" : "button"}
          form={form}
          onClick={form ? undefined : advance}
          disabled={saving || checking || blocked || (!form && !canAdvance)}
        >
          {last ? "Finish Setup" : "Continue"}
        </button>
      </footer>
    </FoundrySetupFrame>
  );
}
function SetupProfile({
  value,
  onChange,
  errors,
  disabled,
  onUploading,
}: {
  value: SetupDraft;
  onChange: (patch: Partial<SetupDraft>) => void;
  errors: Record<string, string>;
  disabled: boolean;
  onUploading: (value: boolean) => void;
}) {
  const person = usePerson()!,
    preview = {
      ...person,
      ...value,
      timezone: value.timezone ?? person.timezone,
      showTimezone: value.showTimezone ?? person.showTimezone,
      avatarMediaId: value.avatarMediaId || undefined,
    };
  return (
    <div className="setup-profile-layout">
      <div className="setup-profile-fields">
        <p className="muted">
          Your display name and profile are shared across Foundry and Alloy.
          Your private legal name is collected separately only if you choose to
          sell.
        </p>
        <ProfilePhotoField
          profile={preview}
          onChange={(avatarMediaId) => onChange({ avatarMediaId })}
          disabled={disabled}
          onUploading={onUploading}
          error={errors.avatarMediaId}
        />
        <label data-field="name">
          Display Name
          <input
            value={value.name}
            maxLength={80}
            disabled={disabled}
            onChange={(event) => onChange({ name: event.target.value })}
            aria-invalid={!!errors.name}
          />
          {errors.name && <small className="field-error">{errors.name}</small>}
        </label>
        <label data-field="handle">
          Username
          <input
            value={value.handle}
            maxLength={30}
            autoCapitalize="none"
            spellCheck={false}
            disabled={disabled}
            onChange={(event) => onChange({ handle: event.target.value })}
            aria-invalid={!!errors.handle}
          />
          <small>3–30 lowercase letters, numbers, or underscores.</small>
          {errors.handle && (
            <small className="field-error">{errors.handle}</small>
          )}
        </label>

        <label data-field="headline">
          Headline <span className="muted">(Optional)</span>
          <input
            value={value.headline}
            maxLength={200}
            disabled={disabled}
            onChange={(event) => onChange({ headline: event.target.value })}
            aria-invalid={!!errors.headline}
          />
          {errors.headline && (
            <small className="field-error">{errors.headline}</small>
          )}
        </label>
        <label data-field="bio">
          About You <span className="muted">(Optional)</span>
          <textarea
            value={value.bio}
            maxLength={12000}
            rows={4}
            disabled={disabled}
            onChange={(event) => onChange({ bio: event.target.value })}
            aria-invalid={!!errors.bio}
          />
          {errors.bio && <small className="field-error">{errors.bio}</small>}
        </label>
        <label>
          Who Can See Your Profile?
          <select
            value={value.visibility}
            disabled={disabled}
            onChange={(event) =>
              onChange({
                visibility: event.target.value as SetupDraft["visibility"],
              })
            }
          >
            <option value="private">Private</option>
            <option value="members">Members — signed-in members</option>
            <option value="public">Public — anyone</option>
          </select>
        </label>
        <p className="muted small">
          You can add work samples and more profile details later.
        </p>
      </div>
      {
        <aside className="setup-profile-preview" aria-label="Profile Preview">
          <Avatar person={preview} />
          <h3>{value.name || "Your Display Name"}</h3>
          <p className="muted">@{value.handle || "username"}</p>
          {value.headline && <p>{value.headline}</p>}
          {value.bio && <p>{value.bio}</p>}
          <small>
            {value.visibility === "private"
              ? "Private Profile"
              : value.visibility === "members"
                ? "Visible to Members"
                : "Public Profile"}
          </small>
        </aside>
      }
    </div>
  );
}
function SellerSetup({
  step,
  draft,
  onDraft,
  beforeSave,
  refresh,
  onContinue,
  onPendingChange,
}: {
  step: "seller-agreement" | "storefront";
  draft?: { name: string; handle: string };
  onDraft: (value: { name: string; handle: string }) => void;
  beforeSave: () => Promise<void>;
  refresh: () => Promise<unknown>;
  onContinue?: () => void;
  onPendingChange?: (pending: boolean) => void;
}) {
  const person = usePerson()!,
    state = useExpansion(`onboarding-seller:${person.id}:${step}`, () =>
      marketplaceServices.account(),
    );
  useEffect(() => {
    onPendingChange?.(!state.data && !state.error);
    return () => onPendingChange?.(false);
  }, [!!state.data, !!state.error, onPendingChange]);
  if (!state.data)
    return (
      <>
        <ErrorBox
          variant="inline"
          error={state.error ? "Couldn’t load seller setup." : undefined}
        />
        {state.error ? (
          <button
            className="button subtle"
            onClick={() => void state.refresh()}
          >
            Retry
          </button>
        ) : (
          <Pending label="Loading Seller Setup…" />
        )}
      </>
    );
  return step === "seller-agreement" ? (
    <SellerIdentity
      onboarding
      account={state.data}
      onPendingChange={onPendingChange}
      onSaved={async () => {
        await state.refresh();
        await refresh();
        onContinue?.();
      }}
    />
  ) : (
    <StorefrontForm
      onboarding
      store={state.data.stores.find((store) => store.permission === "owner")}
      canCreate={
        !state.data.stores.some((store) => store.permission === "owner")
      }
      initialDraft={draft}
      onDraftChange={onDraft}
      beforeSave={beforeSave}
      onPendingChange={onPendingChange}
      onSaved={async () => {
        await state.refresh();
        await refresh();
        onContinue?.();
      }}
    />
  );
}
