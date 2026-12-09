import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { ContentRatingSummary, RatingBadge, ratingMeaning } from "./RatingBadge";
import "./content-rating.css";
import {
  contentRatingLabel,
  contentTagList,
  rateAnswers,
  type ContentRatingView,
  type RatingAnswersInput,
  type RatingQuestionnaire
} from "../domain/content-rating";
import { contentRatingApi } from "../services/content-rating";

type Step = number | "result";
type Move = { from: Step; dir: "forward" | "back" };

/** The "Rate your game" card: one question at a time, then the result, which the creator applies but
 * can't edit. Every step sits in the same grid cell, so the card keeps the height of its tallest
 * step and the page doesn't jump. An item that is already rated shows a summary instead. */
export function RatingQuestions({
  title,
  value,
  onApply
}: {
  title: string;
  value?: ContentRatingView | null;
  onApply: (input: RatingAnswersInput) => Promise<void>;
}) {
  const id = useId();
  const [questionnaire, setQuestionnaire] = useState<RatingQuestionnaire | null>(null);
  const [loadError, setLoadError] = useState("");
  const answered = !!value?.answeredAt;
  const [open, setOpen] = useState(!answered);
  const [step, setStep] = useState<Step>(0);
  const [move, setMove] = useState<Move | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>(value?.answers || {});
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const steps = useRef<HTMLDivElement>(null),
    moved = useRef(false),
    // A choice made by mouse or touch moves on by itself; arrow keys only change the choice.
    pointer = useRef(false),
    advance = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(advance.current), []);
  useEffect(() => {
    let live = true;
    contentRatingApi
      .questions()
      .then(result => {
        if (!live) return;
        setQuestionnaire(result);
        // Answers given to an earlier version of the questions are asked again.
        if (value?.questionnaire !== result.version) setAnswers({});
      })
      .catch(failure => live && setLoadError(failure instanceof Error ? failure.message : "The rating questions didn't load."));
    return () => {
      live = false;
    };
  }, [value?.questionnaire]);
  // After each slide, focus moves to the new question (its chosen answer, or its first), or to the result.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    const panel = steps.current?.querySelector<HTMLElement>("[data-active]");
    const target =
      step === "result"
        ? panel?.querySelector<HTMLElement>(".rating-result-title")
        : panel?.querySelector<HTMLInputElement>("input:checked") || panel?.querySelector<HTMLInputElement>("input");
    target?.focus({ preventScroll: true });
  }, [step, open]);
  // The outgoing step is removed when its animation ends; this covers an animation that never ends.
  useEffect(() => {
    if (!move) return;
    const timer = window.setTimeout(() => setMove(null), 500);
    return () => window.clearTimeout(timer);
  }, [move]);

  const questions = questionnaire?.questions || [];
  const total = questions.length;
  const floor = value?.moderated;
  const complete = total > 0 && questions.every(question => !!answers[question.id]);
  const result = complete && questionnaire ? rateAnswers(questionnaire, answers, floor) : null;
  const go = (next: Step, dir: Move["dir"]) => {
    window.clearTimeout(advance.current);
    setMove({ from: step, dir });
    setStep(next);
    moved.current = true;
  };
  const next = () => {
    if (step === "result") return;
    const question = questions[step];
    if (!question || !answers[question.id]) return;
    go(step === total - 1 ? "result" : step + 1, "forward");
  };
  /** A tapped or clicked answer: selected, shown for a moment, then the next question (or the result). */
  const choose = (questionIndex: number, questionId: string, optionId: string) => {
    setAnswers(current => ({ ...current, [questionId]: optionId }));
    window.clearTimeout(advance.current);
    advance.current = window.setTimeout(() => go(questionIndex === total - 1 ? "result" : questionIndex + 1, "forward"), 180);
  };
  const back = () => {
    if (typeof step === "number" && step > 0) go(step - 1, "back");
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    pointer.current = false;
    // Enter on an answer goes to the next question instead of submitting the surrounding form.
    if (event.key === "Enter" && (event.target as HTMLElement).tagName === "INPUT") {
      event.preventDefault();
      next();
    }
  };
  const apply = async () => {
    if (!questionnaire || !complete) return;
    setBusy(true);
    setError("");
    try {
      await onApply({ questionnaire: questionnaire.version, answers });
      setOpen(false);
      setStep(0);
      setMove(null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The rating didn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const applyAllAges = async () => {
    if (!questionnaire || busy) return;
    const allAgesAnswers: Record<string, string> = {};
    for (const question of questionnaire.questions) {
      const safeOption =
        question.options.find(option => !option.rating && !option.tag) || question.options[0];
      if (safeOption) allAgesAnswers[question.id] = safeOption.id;
    }
    setAnswers(allAgesAnswers);
    setBusy(true);
    setError("");
    try {
      await onApply({ questionnaire: questionnaire.version, answers: allAgesAnswers });
      setOpen(false);
      setStep(0);
      setMove(null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The rating didn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const retake = () => {
    setStep(0);
    setMove(null);
    setError("");
    setOpen(true);
    moved.current = true;
  };
  const stepState = (key: Step) =>
    key === step
      ? { "data-active": "", "data-enter": move ? move.dir : undefined }
      : move && key === move.from
        ? { "data-leaving": move.dir }
        : {};

  return (
    <section className="rating-questions" id="rating" aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`}>{title}</h3>
      {floor && (
        <p className="rating-questions-note">
          Foundry rated this {contentRatingLabel(floor.rating)}. Your answers can't lower it or remove the tags Foundry
          added. To ask for a review, contact Foundry support with a link to it.
        </p>
      )}
      {loadError && <p className="field-error" role="alert">{loadError}</p>}
      {!open && answered ? (
        <div className="rating-summary">
          <ContentRatingSummary value={value} />
          {questionnaire && value?.answers && (
            <details className="rating-questions-saved">
              <summary>Your saved answers</summary>
              <dl>
                {questions.map(question => (
                  <div key={question.id}>
                    <dt>{question.prompt}</dt>
                    <dd>{question.options.find(option => option.id === value.answers?.[question.id])?.label || "Not answered"}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
          <button type="button" className="button subtle" onClick={retake}>
            Retake questions
          </button>
        </div>
      ) : !questionnaire ? (
        !loadError && <p className="rating-questions-note">Loading the questions…</p>
      ) : (
        <>
          {!answered && (
            <p className="rating-questions-note">
              Required before publishing. Answer every question truthfully; Foundry works out the rating and content tags
              from your answers.
            </p>
          )}
          {!floor && (
            <div className="rating-quick-fill">
              <button
                type="button"
                className="button subtle small"
                disabled={busy}
                onClick={() => void applyAllAges()}
              >
                {busy ? "Applying…" : "All Ages / General (No Mature Content)"}
              </button>
              <span className="rating-questions-note">
                1-click rating for tools, UI kits, and general content with no mature themes or AI-generated material.
              </span>
            </div>
          )}
          {error && step !== "result" && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          <div className="rating-steps" ref={steps} onKeyDown={onKeyDown}>
            {questions.map((question, index) => (
              <div
                key={question.id}
                className="rating-step"
                aria-hidden={index !== step}
                onAnimationEnd={event => event.currentTarget.hasAttribute("data-leaving") && setMove(null)}
                {...stepState(index)}
              >
                <p className="rating-step-progress">
                  Question {index + 1} of {total}
                </p>
                <fieldset className="rating-step-question">
                  <legend>{question.prompt}</legend>
                  {question.example && <p className="rating-step-example">For example: {question.example}</p>}
                  <div className="rating-choices">
                    {question.options.map(option => (
                      <label
                        key={option.id}
                        className="rating-choice"
                        data-selected={answers[question.id] === option.id || undefined}
                        onPointerDown={() => {
                          pointer.current = true;
                        }}
                      >
                        <input
                          type="radio"
                          name={`${id}-${question.id}`}
                          checked={answers[question.id] === option.id}
                          tabIndex={index === step ? undefined : -1}
                          onChange={() => setAnswers(current => ({ ...current, [question.id]: option.id }))}
                          onClick={() => {
                            // Clicking also covers choosing the same answer again after going Back.
                            if (!pointer.current || index !== step) return;
                            pointer.current = false;
                            choose(index, question.id, option.id);
                          }}
                        />
                        <span>
                          <strong>{option.label}</strong>
                          {option.example && <small>{option.example}</small>}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="rating-step-nav">
                  {index > 0 ? (
                    <button type="button" className="button subtle" tabIndex={index === step ? undefined : -1} onClick={back}>
                      Back
                    </button>
                  ) : answered ? (
                    <button type="button" className="button subtle" tabIndex={index === step ? undefined : -1} onClick={() => setOpen(false)}>
                      Cancel
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    className="button"
                    tabIndex={index === step ? undefined : -1}
                    disabled={!answers[question.id]}
                    onClick={next}
                  >
                    {index === total - 1 ? "Done" : "Next"}
                  </button>
                </div>
              </div>
            ))}
            <div
              className="rating-step rating-result"
              aria-hidden={step !== "result"}
              onAnimationEnd={event => event.currentTarget.hasAttribute("data-leaving") && setMove(null)}
              {...stepState("result")}
            >
              {result ? (
                <>
                  <p className="rating-result-title" tabIndex={-1}>
                    <strong>This rates {contentRatingLabel(result.rating)}</strong>
                  </p>
                  <RatingBadge rating={result.rating} tags={result.tags} />
                  <p className="rating-result-tags">{result.tags.length ? contentTagList(result.tags) : "No content tags"}</p>
                  <p className="rating-result-meaning">{ratingMeaning(result.rating)}</p>
                </>
              ) : (
                <p className="rating-result-title" tabIndex={-1}>
                  Answer every question to see the rating.
                </p>
              )}
              {error && <p className="field-error" role="alert">{error}</p>}
              <div className="rating-step-nav">
                <button
                  type="button"
                  className="rating-link"
                  tabIndex={step === "result" ? undefined : -1}
                  onClick={() => go(0, "back")}
                >
                  Change answers
                </button>
                <button
                  type="button"
                  className="button"
                  tabIndex={step === "result" ? undefined : -1}
                  disabled={!result || busy}
                  onClick={apply}
                >
                  {busy ? "Applying…" : "Apply Rating"}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
