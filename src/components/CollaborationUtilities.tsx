import { useEffect } from "react";
import { useApp, usePerson, useTask } from "../app/state";
import { expansionServices } from "../app/expansion";
import { DateLabel, ErrorBox } from "./ui";
export function useEngagementTracking(kind: "profile" | "project", id?: string) {
  const personId = usePerson()?.id;
  useEffect(() => {
    if (id && personId)
      void expansionServices.analytics.view(kind, id).catch(() => {});
  }, [kind, id, personId]);
}
export function Freshness({ personId, projectId }: { personId?: string; projectId?: string }) {
  const { data, refresh } = useApp(),
    person = usePerson(),
    task = useTask();
  const record = personId
    ? data.profiles.find(p => p.id === personId)
    : data.projects.find(p => p.id === projectId);
  if (!record) return null;
  const project = projectId ? data.projects.find(p => p.id === projectId) : undefined;
  return (
    <div className="freshness small">
      {record.updatedAt && (
        <span>
          Last Activity <DateLabel value={record.updatedAt} />
        </span>
      )}
      {project && (
        <>
          <span>
            Recruitment Reconfirmed{" "}
            {project.recruitmentConfirmedAt ? (
              <DateLabel value={project.recruitmentConfirmedAt} />
            ) : (
              "Not Yet"
            )}
          </span>
          {project.ownerId === person?.id && (
            <button
              type="button"
              className="text-link"
              disabled={task.pending}
              onClick={() =>
                void task.run(async () => {
                  await expansionServices.collaboration.reconfirmProject(project.id);
                  await refresh();
                })
              }
            >
              Reconfirm Recruitment
            </button>
          )}
        </>
      )}
      <ErrorBox error={task.error} />
    </div>
  );
}

