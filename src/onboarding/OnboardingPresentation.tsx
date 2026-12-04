import {
  UsersThree,
  Briefcase,
  BookOpen,
  ChalkboardTeacher,
  ShoppingBag,
  Storefront,
  type Icon
} from "@/components/icons";
import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
  type ReactNode
} from "react";
import { useSearchParams } from "react-router-dom";
import { useApp } from "../app/state";
import { Modal } from "../components/ui/core";
import { Field } from "../components/ui/field";
import { PolicyNotices } from "../components/PolicyNotices";
import { authClient } from "../services/api";
import { SellerSetup } from "./OnboardingSteps";
import { TimeZoneOptions } from "./TimeZoneOptions";
import type { SetupDraft, SetupInput, SetupState, SetupStep } from "./state";
import { supportContactEmail } from "../content/legal-contact";
import { RootFlag } from "../app/rootFlags";

const goalIcons: Record<string, Icon> = {
  collaborate: UsersThree,
  recruit: Briefcase,
  learn: BookOpen,
  "publish-learning": ChalkboardTeacher,
  buy: ShoppingBag,
  sell: Storefront
};
export function FoundrySetupFrame({
  title,
  onClose,
  children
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
          <img className="foundry-wordmark" src="/media/foundry-wordmark.png" alt="Foundry" width="431" height="144" decoding="async" />
        </span>
      }
    >
      <RootFlag name="onboardingOpen" />
      {children}
    </Modal>
  );
}
export function FoundrySetupView({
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
  beforeStoreSave,
  refresh,
  onChildBusy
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
  advance: () => Promise<void>;
  back: () => void;
  retry: () => void;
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
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const heading =
    step === "goals"
      ? "What Would You Like to Do?"
      : state.steps.find(item => item.id === step)?.label || "Set Up Your Profile";
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
    stepHeading.current?.focus({ preventScroll: true });
  }, [step]);
  const profile = input.profile;
  // Sign-up already asks for the display name and username, so setup asks again only for a
  // missing one or one the last save rejected, and keeps showing it once shown.
  const [askNames, setAskNames] = useState(() => ({
    name: !state.input.profile.name?.trim(),
    handle: !state.input.profile.handle?.trim()
  }));
  useEffect(() => {
    if (errors.name || errors.handle)
      setAskNames(previous => ({
        name: previous.name || !!errors.name,
        handle: previous.handle || !!errors.handle
      }));
  }, [errors.name, errors.handle]);
  const changeProfile = (patch: Partial<SetupDraft>) =>
    setInput(previous => ({
      ...previous,
      profile: { ...previous.profile, ...patch }
    }));
  const form = complete
    ? undefined
    : step === "storefront"
      ? "onboarding-storefront-form"
      : step === "profile"
        ? "onboarding-profile-form"
        : undefined;
  const hasFieldError = Object.keys(errors).some(key =>
    ["name", "handle", "timezone", "visibility", "goals"].includes(key)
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
        <h1 id="setup-step-heading" tabIndex={-1} ref={stepHeading}>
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
                {state.options.map(goal => {
                  const Icon = goalIcons[goal.id];
                  return (
                    <label
                      className={`setup-modal-goal${input.goals.includes(goal.id) ? " is-selected" : ""}`}
                      key={goal.id}
                    >
                      <Icon size={24} aria-hidden="true" />
                      <span className="setup-modal-goal-copy">
                        <span>{goal.label}</span>
                        <small>{goal.description}</small>
                      </span>
                      <input
                        type="checkbox"
                        checked={input.goals.includes(goal.id)}
                        onChange={event => {
                          const checked = event.target.checked;
                          setInput(previous => ({
                            ...previous,
                            goals: checked
                              ? previous.goals.includes(goal.id)
                                ? previous.goals
                                : [...previous.goals, goal.id]
                              : previous.goals.filter(id => id !== goal.id)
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
            </>
          )}
          {step === "profile" && (
            <form
              id="onboarding-profile-form"
              noValidate
              autoComplete="off"
              onSubmit={event => {
                event.preventDefault();
                advance();
              }}
            >
              <div className="setup-modal-profile">
                {askNames.name && (
                  <Field label="Display Name" name="name" error={errors.name} required>
                    <input
                      autoComplete="off"
                      value={profile.name}
                      minLength={2}
                      maxLength={80}
                      disabled={saving}
                      onChange={event => changeProfile({ name: event.target.value })}
                    />
                  </Field>
                )}
                {askNames.handle && (
                  <Field label="Username" name="handle" error={errors.handle} required>
                    <input
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={profile.handle}
                      minLength={3}
                      maxLength={30}
                      pattern="[a-z0-9_]{3,30}"
                      disabled={saving}
                      onChange={event => changeProfile({ handle: event.target.value })}
                    />
                  </Field>
                )}
                <Field label="Time Zone" name="timezone" error={errors.timezone}>
                  <select
                    className="onboarding-timezone-select"
                    autoComplete="off"
                    value={profile.timezone || ""}
                    disabled={saving}
                    onChange={event => changeProfile({ timezone: event.target.value })}
                  >
                    <TimeZoneOptions value={profile.timezone} />
                  </select>
                </Field>
                <Field label="Profile Visibility" name="visibility" error={errors.visibility}>
                  <select
                    autoComplete="off"
                    value={profile.visibility}
                    disabled={saving}
                    onChange={event =>
                      changeProfile({
                        visibility: event.target.value as SetupDraft["visibility"]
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
                    onChange={event => changeProfile({ showTimezone: event.target.checked })}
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
                        () => setEmailError(true)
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
              {emailSent && <p role="status">Verification email sent.</p>}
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
          {step === "storefront" && (
            <SellerSetup
              key={reloadGeneration}
              draft={input.storefront}
              onDraft={storefront => setInput(previous => ({ ...previous, storefront }))}
              beforeSave={beforeStoreSave}
              refresh={refresh}
              onContinue={advance}
              onPendingChange={onChildBusy}
              errors={errors}
              error={error}
            />
          )}
        </fieldset>
        {error && !hasFieldError && (
          <div className="setup-inline-error" role="alert">
            <span>
              {blocked
                ? "Your setup changed in another window. Reload your saved setup."
                : error.message}
            </span>
            <button type="button" className="button subtle" disabled={saving} onClick={retry}>
              {blocked ? "Reload Saved Setup" : "Retry"}
            </button>
          </div>
        )}
      </div>
      <footer className="setup-modal-footer">
        <a className="text-link" href={`mailto:${supportContactEmail}?subject=Onboarding%20Assistance`}>Setup Help</a>
        <button
          type="button"
          className="button subtle"
          disabled={complete || stepIndex === 0 || saving || checking}
          onClick={back}
        >
          Back
        </button>
        <span className="sr-only" role="status">
          {saving ? null : feedback}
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
