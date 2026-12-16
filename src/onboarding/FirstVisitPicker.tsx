import { useEffect, useId, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  ArrowRight,
  Check,
  ClipboardText,
  Compass,
  GameController,
  IdentificationCard,
  SquaresFour,
  Tag,
  UserPlus,
  type Icon
} from "@/components/icons";
import { useApp, usePerson } from "../app/state";
import { useNavigate } from "../components/ApplicationNavigation";
import { onboardingApi } from "./api";
import {
  closeFirstVisitPicker,
  PICKER_OPTIONS,
  resolveSelectedGoalIntent,
  selectPickerGoal,
  setGlintSubChoice,
  startGuidedTour,
  useOnboardingOverlayState,
  writeLocalPickerSeen,
  type PickerGoalId
} from "./tourStore";
import "./first-visit-picker.css";

const GOAL_ICONS: Record<PickerGoalId, Icon> = {
  "launch-project": UserPlus,
  testing: ClipboardText,
  sell: Tag,
  glint: GameController,
  community: SquaresFour,
  "business-card": IdentificationCard
};

/** First-visit intent picker rendered over Discover: centered 3x2 modal on desktop (>= 960px)
 * and expandable radio bottom sheet on mobile (< 960px). */
export function FirstVisitPicker() {
  const overlay = useOnboardingOverlayState();
  const person = usePerson();
  const { resources } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedIntent = resolveSelectedGoalIntent(overlay.selectedGoalId, overlay.glintSubChoice);

  useEffect(() => {
    if (!overlay.pickerOpen) {
      setError(null);
      setSaving(false);
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [overlay.pickerOpen]);

  const handleSkip = () => {
    if (saving) return;
    writeLocalPickerSeen(person?.id, true);
    closeFirstVisitPicker({ showNudge: true });
    if (location.pathname === "/welcome") {
      navigate("/", { replace: true });
    }
    if (person?.id) {
      void onboardingApi
        .saveGoal({ primaryGoal: "explore" })
        .then(() => {
          resources.invalidate(key => key.startsWith("onboarding:"));
        })
        .catch(() => {
          // Local seen flag prevents nagging even if the network request fails.
        });
    }
  };

  useEffect(() => {
    if (!overlay.pickerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        handleSkip();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  });

  if (!overlay.pickerOpen) return null;

  const handleContinue = async () => {
    if (!selectedIntent || saving) return;
    setSaving(true);
    setError(null);
    try {
      if (person?.id) {
        await onboardingApi.saveGoal({ primaryGoal: selectedIntent.backendGoal });
        writeLocalPickerSeen(person.id, true);
        resources.invalidate(key => key.startsWith("onboarding:"));
      }
      closeFirstVisitPicker({ showNudge: false });
      navigate(selectedIntent.destinationPath);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not save your choice. Try again or skip for now."
      );
      setSaving(false);
    }
  };

  const handleStartTour = () => {
    if (saving) return;
    startGuidedTour({
      source: "picker",
      stepIndex: 0,
      targetPath: location.pathname === "/welcome" ? "/" : null,
      pendingGoal: selectedIntent
    });
  };

  const handleRadioKeyDown = (event: React.KeyboardEvent<HTMLDivElement>, index: number) => {
    const option = PICKER_OPTIONS[index];
    if (event.key === " " || event.key === "Enter") {
      if ((event.target as HTMLElement).tagName === "BUTTON") return;
      event.preventDefault();
      selectPickerGoal(option.id);
      return;
    }
    const delta =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (!delta) return;
    event.preventDefault();
    const nextIndex = (index + delta + PICKER_OPTIONS.length) % PICKER_OPTIONS.length;
    const nextOption = PICKER_OPTIONS[nextIndex];
    selectPickerGoal(nextOption.id);
    const radios = dialogRef.current?.querySelectorAll<HTMLElement>('[role="radio"]');
    radios?.[nextIndex]?.focus();
  };

  return (
    <div
      className="first-visit-backdrop"
      data-testid="first-visit-picker"
      onClick={event => {
        if (event.target === event.currentTarget) handleSkip();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        tabIndex={-1}
        className="first-visit-dialog"
        data-shortcut-boundary
      >
        <div className="first-visit-handle" aria-hidden="true" />
        <div className="first-visit-scroll">
          <header className="first-visit-head">
            <p className="first-visit-eyebrow">Welcome to Foundry</p>
            <h2 id={titleId} className="first-visit-title">
              What do you want to do first?
            </h2>
            <p id={descId} className="first-visit-subtitle first-visit-subtitle-desktop">
              Pick one and we&apos;ll take you straight there. Everything else stays a click away:
              it&apos;s all one account.
            </p>
            <p className="first-visit-subtitle first-visit-subtitle-mobile">
              Pick one and we&apos;ll take you straight there.
            </p>
          </header>

          <div
            className="first-visit-grid"
            role="radiogroup"
            aria-labelledby={titleId}
          >
            {PICKER_OPTIONS.map((option, index) => {
              const IconComp = GOAL_ICONS[option.id];
              const selected = overlay.selectedGoalId === option.id;
              return (
                <div
                  key={option.id}
                  role="radio"
                  aria-checked={selected}
                  tabIndex={selected || (!overlay.selectedGoalId && index === 0) ? 0 : -1}
                  className="first-visit-card"
                  data-goal={option.id}
                  onClick={() => selectPickerGoal(option.id)}
                  onKeyDown={event => handleRadioKeyDown(event, index)}
                >
                  <div className="first-visit-card-head">
                    <span className="first-visit-card-icon" aria-hidden="true">
                      <IconComp size={18} />
                    </span>
                    <div className="first-visit-card-heading">
                      <span className="first-visit-card-title">{option.title}</span>
                      <span className="first-visit-card-path-mobile">{option.pathLabel}</span>
                    </div>
                  </div>
                  <span className="first-visit-card-radio" aria-hidden="true">
                    {selected && <Check size={12} weight="bold" />}
                  </span>
                  <div className="first-visit-card-body">
                    <p className="first-visit-card-desc">{option.description}</p>
                    {selected && option.subChoices && (
                      <div
                        className="first-visit-subchoices"
                        role="group"
                        aria-label="Choose browser games destination"
                      >
                        {option.subChoices.map(choice => (
                          <button
                            key={choice.id}
                            type="button"
                            className="first-visit-subchoice"
                            aria-pressed={overlay.glintSubChoice === choice.id}
                            onClick={event => {
                              event.stopPropagation();
                              setGlintSubChoice(choice.id);
                            }}
                          >
                            {choice.label}
                          </button>
                        ))}
                      </div>
                    )}
                    <span className="first-visit-card-path">{option.pathLabel}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {error && (
            <p className="first-visit-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <footer className="first-visit-footer">
          <button
            type="button"
            className="first-visit-skip"
            disabled={saving}
            onClick={handleSkip}
          >
            Skip for now
          </button>
          <button
            type="button"
            className="first-visit-tour-btn"
            disabled={saving}
            onClick={handleStartTour}
          >
            <Compass size={16} aria-hidden="true" />
            <span>Take the 1-minute tour</span>
          </button>
          <button
            type="button"
            className="button first-visit-continue"
            disabled={!selectedIntent || saving}
            onClick={() => void handleContinue()}
          >
            <span>
              {selectedIntent
                ? `Go to ${selectedIntent.destinationLabel}`
                : "Pick one to continue"}
            </span>
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </footer>
      </div>
    </div>
  );
}
