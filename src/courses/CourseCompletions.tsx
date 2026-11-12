import { Link } from "../components/ApplicationNavigation";
import { useExpansion } from "../app/expansion";
import { request } from "../services/api";
import { ErrorBox } from "../components/ui";
import { usePerson } from "../app/state";
import { useRef, useState } from "react";
export function CourseCompletions({ profileId }: { profileId: string }) {
  const person = usePerson(),
    locked = useRef(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState<Error>();
  const state = useExpansion(`course-completions:${profileId}`, () =>
    request<{ items: { courseId: string; version: number; title: string; completedAt: string }[] }>(
      `/courses/completions/${encodeURIComponent(profileId)}`
    )
  );
  async function hide(courseId: string) {
    if (locked.current) return;
    locked.current = true;
    setPending(true);
    setError(undefined);
    try {
      await request(`/courses/${encodeURIComponent(courseId)}/completion-display`, "PUT", {
        showOnProfile: false
      });
      await state.refresh({ background: true });
    } catch (error) {
      setError(error as Error);
    } finally {
      locked.current = false;
      setPending(false);
    }
  }
  if (!state.data?.items.length && !state.error) return null;
  return (
    <section className="detail-section">
      <h2>Courses Completed</h2>
      <ErrorBox error={state.error || error} />
      {state.error && (
        <button type="button" className="text-link" onClick={() => void state.refresh()}>
          Retry
        </button>
      )}
      <ul>
        {state.data?.items.map(item => (
          <li key={item.courseId}>
            <Link to={`/learning/courses/${encodeURIComponent(item.courseId)}`}>{item.title}</Link>
            <span className="muted">
              {" "}
              · Version {item.version} ·{" "}
              <time dateTime={item.completedAt}>
                {new Date(item.completedAt).toLocaleDateString()}
              </time>
            </span>
            {person?.id === profileId && (
              <button
                className="text-link"
                disabled={pending}
                onClick={() => void hide(item.courseId)}
              >
                Hide from Profile
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
