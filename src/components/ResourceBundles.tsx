import { PageNavigation } from "./PageNavigation";
import { useState } from "react";
import { Link } from "./ApplicationNavigation";
import { usePerson, useTask } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";

import { Badge, DateLabel, ErrorBox } from "./ui";
import { DataState, dollars, label, recordPath } from "./ExpansionUI";
export function ResourceBundles() {
  const [page, setPage] = useState(1);
  const person = usePerson(),
    task = useTask(),
    state = useExpansion(`creator-bundles:${page}`, () => expansionServices.bundles.list(page));
  if (state.data && !state.data.items.length) return null;
  return (
    <section className="resource-bundles content-stack">
      <h2>Creator Resource Bundles</h2>
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data?.items.map(b => (
          <article className="panel form-stack" key={b.id}>
            <Link className="text-link" to={recordPath("resources", b.resourceId)}>
              {b.resourceTitle || "Creator Resource"}
            </Link>
            <Badge>{label(b.status)}</Badge>
            <p className="preserve-lines">{b.terms}</p>
            <p>
              {dollars(b.amount)} · <DateLabel value={b.startsAt} /> to{" "}
              <DateLabel value={b.endsAt} />
            </p>
            {b.status === "proposed" && person?.id === b.creatorId && (
              <button
                className="button subtle"
                disabled={task.pending}
                onClick={() =>
                  void task.run(async () => {
                    await expansionServices.bundles.action(b.id, "accept");
                    await state.refresh();
                  })
                }
              >
                Accept Bundle Terms
              </button>
            )}
            {b.status !== "withdrawn" && (
              <button
                className="text-link"
                disabled={task.pending}
                onClick={() =>
                  void task.run(async () => {
                    await expansionServices.bundles.action(b.id, "withdraw");
                    await state.refresh();
                  })
                }
              >
                Withdraw Bundle Inclusion
              </button>
            )}
          </article>
        ))}
        {state.data && <PageNavigation {...state.data} pending={state.loading} onPage={setPage} />}
      </DataState>
      <ErrorBox error={task.error} />
    </section>
  );
}
