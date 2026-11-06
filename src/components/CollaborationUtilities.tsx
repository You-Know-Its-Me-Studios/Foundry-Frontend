import { WorkReportList } from "../work/Reports";
import { WorkMeasurement } from "../work/WorkOutcomes";
import { PageNavigation } from "./PageNavigation";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import { isLocalMockMode } from "../services/api";
import { Badge, DateLabel, ErrorBox, Field, Pending } from "./ui";
import { DataState, recordPath, label } from "./ExpansionUI";
export function useEngagementTracking(
  kind: "profile" | "project",
  id?: string,
) {
  const person = usePerson();
  useEffect(() => {
    if (!isLocalMockMode && id && person)
      void expansionServices.analytics.view(kind, id).catch(() => {});
  }, [kind, id, person?.id]);
}
export function Freshness({
  personId,
  projectId,
}: {
  personId?: string;
  projectId?: string;
}) {
  const { data, refresh } = useApp(),
    person = usePerson(),
    task = useTask(),
    record = personId
      ? data.profiles.find((p) => p.id === personId)
      : data.projects.find((p) => p.id === projectId);
  if (isLocalMockMode || !record) return null;
  const confirmed = personId
      ? (record as any).availabilityConfirmedAt
      : (record as any).recruitmentConfirmedAt,
    own = personId === person?.id || (record as any).ownerId === person?.id;
  return (
    <div className="freshness small">
      {record.updatedAt && (
        <span>
          Last Activity <DateLabel value={record.updatedAt} />
        </span>
      )}
      <span>
        {personId ? "Availability" : "Recruitment"} Reconfirmed{" "}
        {confirmed ? <DateLabel value={confirmed} /> : "Not Yet"}
      </span>
      {own && (
        <button
          type="button"
          className="text-link"
          disabled={task.pending}
          onClick={() =>
            void task.run(async () => {
              if (personId) await expansionServices.collaboration.reconfirm();
              else
                await expansionServices.collaboration.reconfirmProject(
                  projectId!,
                );
              await refresh();
            })
          }
        >
          Reconfirm {personId ? "Availability" : "Recruitment"}
        </button>
      )}
      <ErrorBox error={task.error} />
    </div>
  );
}
export function CommunityModeration() {
  const [page, setPage] = useState(1);
  const state = useExpansion(`community-moderation:${page}`, async () =>
      isLocalMockMode ? undefined : expansionServices.moderation.list(page),
    ),
    task = useTask(),
    [notes, setNotes] = useState<Record<string, string>>({});
  if (isLocalMockMode) return null;
  return (
    <section className="community-moderation">
      <WorkReportList queue />
      <WorkMeasurement />
      <h2>Learning, Products & Community Reports</h2>
      <Link className="text-link" to="/moderation/courses">Course Reports</Link>
      <DataState
        loading={state.loading} hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data?.items.length ? (
          state.data.items.map((r) => (
            <article className="panel" key={r.id}>
              <Link className="text-link" to={r.kind === "courses" || r.kind === "courseReviews" ? `/moderation/courses/${encodeURIComponent(r.courseId || r.targetId)}?report=${encodeURIComponent(r.id)}` : recordPath(r.kind, r.targetId)}>
                Open Reported Listing
              </Link>
              <Badge>{label(r.status)}</Badge>
              <p>{r.reason}</p>
              {r.status === "open" && r.kind !== "courses" && r.kind !== "courseReviews" && (
                <>
                  <Field label="Decision Note">
                    <textarea
                      minLength={10}
                      rows={3}
                      value={notes[r.id] || ""}
                      onChange={(e) =>
                        setNotes({ ...notes, [r.id]: e.target.value })
                      }
                    />
                  </Field>
                  <div className="actions">
                    {[
                      ["dismissed", "Dismiss Report"],
                      ["hidden", "Hide Listing"],
                    ].map(([outcome, title]) => (
                      <button
                        className={`button ${outcome === "hidden" ? "danger" : "subtle"}`}
                        key={outcome}
                        disabled={
                          task.pending || (notes[r.id] || "").trim().length < 10
                        }
                        onClick={() =>
                          void task.run(async () => {
                            await expansionServices.moderation.resolve(
                              r.id,
                              outcome,
                              notes[r.id],
                            );
                            await state.refresh();
                          })
                        }
                      >
                        {title}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {r.note && <p>{r.note}</p>}
            </article>
          ))
        ) : (
          <p>No community reports.</p>
        )}
        {state.data && <PageNavigation {...state.data} pending={state.loading} onPage={setPage} />}
      </DataState>
      <ErrorBox error={task.error} />
    </section>
  );
}
