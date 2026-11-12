import { Check } from "@phosphor-icons/react";
import { Link } from "../components/ApplicationNavigation";
import { useApp, usePerson } from "../app/state";
import { useExpansion } from "../app/expansion";
import { ErrorBox } from "../components/ui";
import { isLocalMockMode, request } from "../services/api";
import { currentApplication } from "../services/application";
import type { Application } from "../domain/application";
import { SectionLoader } from "../components/loading/Loaders";
import "./onboarding.css";

type Suggestions = {
  application: Application;
  optional: true;
  completed: number;
  total: number;
  items: {
    id: string;
    title: string;
    description: string;
    href: string;
    action: string;
    complete: boolean;
  }[];
};
/** Mounted by the two home pages only. Completion comes from saved records. */
export function NextSteps() {
  const person = usePerson(),
    { account } = useApp(),
    application = currentApplication();
  const enabled = !!person && !account?.onboardingRequired && !isLocalMockMode;
  const state = useExpansion(
    `next-steps:${application}:${person?.id || "public"}`,
    () => request<Suggestions>("/workspace/next-steps"),
    { enabled }
  );
  if (!enabled) return null;
  return (
    <section className="setup-suggestions" aria-labelledby="next-steps-heading">
      <header>
        <div>
          <h2 id="next-steps-heading">Suggested Next Steps</h2>
          <p>Optional ways to get started with your goals. Go at your own pace.</p>
        </div>
        {state.data && (
          <span>
            {state.data.completed} of {state.data.total} complete
          </span>
        )}
      </header>
      <ErrorBox error={state.error} />
      {state.error && (
        <button className="text-link" onClick={() => void state.refresh()}>
          Retry Next Steps
        </button>
      )}
      {!state.data && !state.error && <SectionLoader label="Loading Your Suggested Next Steps…" />}
      {state.data?.total === 0 && <p>No suggested next steps right now.</p>}
      {!!state.data?.total && (
        <>
          <progress
            aria-label="Suggested next steps completed"
            value={state.data.completed}
            max={state.data.total}
          />
          <ul>
            {state.data.items.map(item => (
              <li key={item.id} className={item.complete ? "is-complete" : undefined}>
                <span
                  className="setup-suggestion-check"
                  role="img"
                  aria-label={item.complete ? "Complete" : "Not completed"}
                >
                  {item.complete && <Check size={14} weight="bold" aria-hidden="true" />}
                </span>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
                <Link className="text-link" to={item.href}>
                  {item.action}
                  <span aria-hidden="true"> →</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
