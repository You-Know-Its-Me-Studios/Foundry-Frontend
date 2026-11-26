import { useState } from "react";
import { useExpansion, expansionServices } from "../app/expansion";
import { Link } from "../components/ApplicationNavigation";
import { ErrorBox, Field } from "../components/ui";
import { challengeSolutionsApi, solutionPath } from "../services/challengeSolutions";
import { SubmittedLabel } from "./ChallengeSolution";
import styles from "./ChallengeSolution.module.css";

const LIMIT = 3;
const challengePath = (id: string) => `/learning/challenges/${encodeURIComponent(id)}`;

/** Owner control on a role: up to three published Challenges to recommend before applying. */
export function SuggestedPrepEditor({
  value,
  onChange
}: {
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const chosen = useExpansion(
    `suggested-prep-chosen:${value.join(",")}`,
    () => challengeSolutionsApi.prep(value),
    { enabled: value.length > 0 }
  );
  const results = useExpansion(
    `suggested-prep-search:${query.trim()}`,
    () =>
      expansionServices.community.list("sessions", {
        kind: "challenge",
        q: query.trim() || undefined,
        page: 1
      }),
    { enabled: value.length < LIMIT }
  );
  const titles = new Map((chosen.data?.items || []).map(item => [item.id, item.title]));
  return (
    <div className={styles.prepPicker}>
      <span className="field-label">Suggested Prep (Optional)</span>
      <p className="small muted">
        Recommend up to three published Challenges that prepare someone for this role. Applying
        never requires them.
      </p>
      {value.length > 0 && (
        <ul className={styles.prep}>
          {value.map(id => (
            <li key={id}>
              <span>
                {titles.get(id) ||
                  (chosen.loading ? "Loading…" : "Unavailable Challenge: remove it to save")}
                <button
                  type="button"
                  className="text-link"
                  onClick={() => onChange(value.filter(item => item !== id))}
                >
                  {" "}
                  Remove
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {value.length < LIMIT && (
        <>
          <Field label="Find a Challenge">
            <input
              type="search"
              value={query}
              placeholder="Search published Challenges"
              onChange={event => setQuery(event.target.value)}
            />
          </Field>
          <ErrorBox error={results.error} />
          <ul className={styles.prep}>
            {(results.data?.items || [])
              .filter(item => !value.includes(item.id))
              .slice(0, 5)
              .map(item => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => onChange([...value, item.id])}
                  >
                    Add {item.title}
                  </button>
                </li>
              ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** Suggested Prep on a public role, with the viewer's own solution when they have one. */
export function SuggestedPrep({ ids }: { ids?: string[] }) {
  const state = useExpansion(
    `suggested-prep:${(ids || []).join(",")}`,
    () => challengeSolutionsApi.prep(ids || []),
    { enabled: !!ids?.length }
  );
  if (!ids?.length || (!state.data?.items.length && !state.error)) return null;
  return (
    <section className="detail-section" aria-labelledby="suggested-prep-heading">
      <h2 id="suggested-prep-heading">Suggested Prep</h2>
      <p className="small muted">
        The project owner recommends these Challenges. You can apply without them.
      </p>
      <ErrorBox error={state.error} />
      <ul className={styles.prep}>
        {state.data?.items.map(item => (
          <li key={item.id}>
            <Link to={challengePath(item.id)}>{item.title}</Link>
            <span className="small muted">{item.summary}</span>
            {item.viewerSolution && (
              <Link className="small" to={solutionPath(item.viewerSolution.id)}>
                Your solution
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** For the owner reviewing a bid: the applicant's showcased solutions to this role's Suggested Prep. */
export function ApplicantPrep({ applicantId, ids }: { applicantId: string; ids?: string[] }) {
  const state = useExpansion(
    `applicant-prep:${applicantId}:${(ids || []).join(",")}`,
    () => challengeSolutionsApi.forProfile(applicantId, ids),
    { enabled: !!ids?.length }
  );
  if (!ids?.length) return null;
  return (
    <>
      <h3>Suggested Prep</h3>
      <ErrorBox error={state.error} />
      {state.data &&
        (state.data.items.length ? (
          <ul className={styles.prep}>
            {state.data.items.map(item => (
              <li key={item.id}>
                <Link to={solutionPath(item.id)}>{item.challengeTitle}</Link>
                <SubmittedLabel at={item.submittedAt} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="small muted">
            No showcased solutions to this role's Suggested Prep. Applying never requires them.
          </p>
        ))}
    </>
  );
}
