import { useEffect, useId, useState } from "react";
import { ContentRatingSummary, RatingBadge } from "./RatingBadge";
import {
  contentRatingLabel,
  contentTagList,
  rateAnswers,
  type ContentRatingView,
  type RatingAnswersInput,
  type RatingQuestionnaire
} from "../domain/content-rating";
import { contentRatingApi } from "../services/content-rating";

/** The "Rate your game" step. Creators answer the questions; Foundry works out the rating and tags,
 * which they apply but can't edit. Once applied, it shows the current rating and the saved answers. */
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
  const [editing, setEditing] = useState(!answered);
  const [answers, setAnswers] = useState<Record<string, string>>(value?.answers || {});
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    contentRatingApi
      .questions()
      .then(result => {
        if (!live) return;
        setQuestionnaire(result);
        // Answers given to an earlier version of the questions are asked again.
        if (value?.questionnaire !== result.version) {
          setAnswers({});
          if (answered) setEditing(true);
        }
      })
      .catch(failure => live && setLoadError(failure instanceof Error ? failure.message : "The rating questions didn't load."));
    return () => {
      live = false;
    };
  }, [value?.questionnaire, answered]);
  const floor = value?.moderated;
  const complete = !!questionnaire && questionnaire.questions.every(question => !!answers[question.id]);
  const result = questionnaire && complete ? rateAnswers(questionnaire, answers, floor) : null;
  const apply = async () => {
    if (!questionnaire || !complete) return;
    setBusy(true);
    setError("");
    try {
      await onApply({ questionnaire: questionnaire.version, answers });
      setEditing(false);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The rating didn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };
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
      {!editing && answered ? (
        <>
          <p className="rating-questions-current">Current rating</p>
          <ContentRatingSummary value={value} />
          {questionnaire && value?.answers && (
            <details className="rating-questions-saved">
              <summary>Your saved answers</summary>
              <dl>
                {questionnaire.questions.map(question => (
                  <div key={question.id}>
                    <dt>{question.prompt}</dt>
                    <dd>{question.options.find(option => option.id === value.answers?.[question.id])?.label || "Not answered"}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
          <p className="rating-questions-note">
            Answered {new Date(value!.answeredAt!).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}.
          </p>
          <button type="button" className="button subtle" onClick={() => setEditing(true)}>
            Change answers
          </button>
        </>
      ) : (
        <>
          {!answered && (
            <p className="rating-questions-note">
              Required before publishing. Answer every question truthfully; Foundry works out the rating and content tags from
              your answers.
            </p>
          )}
          {!questionnaire && !loadError && <p className="rating-questions-note">Loading the questions…</p>}
          {questionnaire?.questions.map(question => (
            <fieldset key={question.id} className="rating-question">
              <legend>{question.prompt}</legend>
              {question.example && <p className="rating-question-example">For example: {question.example}</p>}
              <div className="rating-question-options">
                {question.options.map(option => (
                  <label key={option.id} className="rating-question-option" data-selected={answers[question.id] === option.id || undefined}>
                    <input
                      type="radio"
                      name={`${id}-${question.id}`}
                      checked={answers[question.id] === option.id}
                      onChange={() => setAnswers(current => ({ ...current, [question.id]: option.id }))}
                    />
                    <span>
                      <strong>{option.label}</strong>
                      {option.example && <small>{option.example}</small>}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          {result ? (
            <div className="rating-questions-result" role="status">
              <RatingBadge rating={result.rating} tags={result.tags} />
              <p>
                <strong>
                  This rates {contentRatingLabel(result.rating)}
                  {result.tags.length ? `: ${contentTagList(result.tags)}` : ""}
                </strong>
              </p>
            </div>
          ) : (
            questionnaire && <p className="rating-questions-note">Answer every question to see the rating.</p>
          )}
          {error && <p className="field-error" role="alert">{error}</p>}
          <div className="rating-questions-actions">
            <button type="button" className="button" disabled={!result || busy} onClick={apply}>
              {busy ? "Applying…" : "Apply rating"}
            </button>
            {answered && (
              <button
                type="button"
                className="button subtle"
                disabled={busy}
                onClick={() => {
                  setAnswers(value?.answers || {});
                  setEditing(false);
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
