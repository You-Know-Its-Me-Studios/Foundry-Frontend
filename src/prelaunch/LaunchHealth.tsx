import { usePageResource } from "../app/usePageResource";
import { request } from "../services/api";
import { DataState } from "../components/ExpansionUI";
type Summary = {
  flows: { label: string; started: number; continued: number }[];
  days: number;
  activity: { _id: { area: string; cohort: string }; visits: number }[];
  errors: {
    category: string;
    area: string;
    count: number;
    lastAt: string;
    reference?: string;
  }[];
};
export function LaunchHealth() {
  const state = usePageResource<Summary>(
    "administration:launch-health",
    (signal) =>
      request<Summary>("/administration/launch-health", "GET", undefined, {
        signal,
      }),
  );
  return (
    <section className="panel">
      <h2>Launch Activity & Errors</h2>
      <p className="small muted">
        Last 30 days. Browser navigation is counted once per page category per
        browser session each day. Staff activity is separate. These counts show
        reach through key steps, not completed transactions.
      </p>
      <DataState
        loading={state.loading}
        hasData={!!state.data}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && (
          <>
            <h3>Where Visits Continue</h3>
            <p className="small muted">
              Same browser, same day, in order. These are page transitions, not
              proof of registration or publication. Sessions with no
              continuation remain visible in the denominator.
            </p>
            {state.data.flows.map((flow) => (
              <p key={flow.label}>
                <strong>{flow.label}:</strong> {flow.continued} of{" "}
                {flow.started} continued · {flow.started - flow.continued} have
                no later visit recorded
              </p>
            ))}
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Step</th>
                    <th>Visitors</th>
                    <th>Members</th>
                    <th>Staff</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    "home",
                    "discovery",
                    "registration",
                    "sign-in",
                    "project-editor",
                    "project",
                    "marketplace",
                    "learning",
                    "billing",
                    "workspace",
                    "alloy",
                  ].map((area) => (
                    <tr key={area}>
                      <th>
                        {area
                          .replaceAll("-", " ")
                          .replace(/\b\w/g, (c) => c.toUpperCase())}
                      </th>
                      {["visitor", "member", "staff"].map((cohort) => (
                        <td key={cohort}>
                          {state.data!.activity.find(
                            (row) =>
                              row._id.area === area &&
                              row._id.cohort === cohort,
                          )?.visits || 0}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <h3>Recent Service Errors</h3>
            {state.data.errors.length ? (
              state.data.errors.map((row, i) => (
                <p key={i}>
                  {row.area} · {row.category.replaceAll("-", " ")} · {row.count}{" "}
                  occurrence{row.count === 1 ? "" : "s"} ·{" "}
                  {new Date(row.lastAt).toLocaleString()}
                </p>
              ))
            ) : (
              <p>No errors recorded in this period.</p>
            )}
          </>
        )}
      </DataState>
    </section>
  );
}
