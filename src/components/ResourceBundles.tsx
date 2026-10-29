import { useState } from "react";
import { Link } from "react-router-dom";
import { usePerson, useTask } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import { isDemoSite } from "../services/api";
import { Badge, DateLabel, ErrorBox, Field, Pending } from "./ui";
import { DataState, dollars, MoneyInput, label } from "./ExpansionUI";
export function ResourceBundles({
  administrator = false,
}: {
  administrator?: boolean;
}) {
  const person = usePerson(),
    task = useTask(),
    state = useExpansion("creator-bundles", () =>
      expansionServices.bundles.list(),
    ),
    resources = useExpansion("bundle-resources", () =>
      expansionServices.community.list("resources", { pageSize: 50 }),
    ),
    [resourceId, setResourceId] = useState(""),
    [terms, setTerms] = useState(""),
    [amount, setAmount] = useState({ amount: 0, currency: "usd" as const }),
    [startsAt, setStartsAt] = useState(""),
    [endsAt, setEndsAt] = useState(""),
    [references, setReferences] = useState<Record<string, string>>({});
  if (!administrator && state.data && !state.data.length) return null;
  return (
    <section className="resource-bundles content-stack">
      <h2>Creator Resource Bundles</h2>
      <DataState
        loading={state.loading}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {!state.data?.length ? (
          <p>No bundle proposals.</p>
        ) : (
          state.data.map((b) => (
            <article className="panel form-stack" key={b.id}>
              <Link className="text-link" to={`/learning/${b.resourceId}`}>
                {resources.data?.items.find((r) => r.id === b.resourceId)
                  ?.title || "Creator Resource"}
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
              {administrator && b.status === "accepted" && (
                <>
                  <Field label="Confirmed Funding Reference">
                    <textarea
                      rows={3}
                      minLength={15}
                      value={references[b.id] || ""}
                      onChange={(e) =>
                        setReferences({ ...references, [b.id]: e.target.value })
                      }
                    />
                  </Field>
                  <p className="small muted">
                    Record funding already provided. This action does not send
                    money.
                  </p>
                  <button
                    className="button subtle"
                    disabled={
                      task.pending ||
                      (references[b.id] || "").trim().length < 15
                    }
                    onClick={() =>
                      void task.run(async () => {
                        await expansionServices.bundles.action(
                          b.id,
                          "fund",
                          references[b.id],
                        );
                        await state.refresh();
                      })
                    }
                  >
                    {isDemoSite
                      ? "Record Demo Funding"
                      : "Record Existing Funding"}
                  </button>
                </>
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
          ))
        )}
      </DataState>
      {administrator && (
        <details className="panel">
          <summary>Propose a Funded Resource Bundle</summary>
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void task.run(async () => {
                await expansionServices.bundles.propose({
                  resourceId,
                  terms,
                  amount: amount.amount,
                  startsAt: startsAt + ":00.000Z",
                  endsAt: endsAt + ":00.000Z",
                });
                setTerms("");
                await state.refresh();
              });
            }}
          >
            <Field label="Creator Resource" required>
              <select
                required
                value={resourceId}
                onChange={(e) => setResourceId(e.target.value)}
              >
                <option value="">Choose a Resource</option>
                {resources.data?.items
                  .filter((r) => r.authorKind === "member")
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Bundle Terms" required>
              <textarea
                minLength={40}
                required
                rows={5}
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
              />
            </Field>
            <Field label="Agreed Creator Funding (USD)">
              <MoneyInput value={amount} onChange={setAmount} />
            </Field>
            <Field label="Access Starts at (UTC)" required>
              <input
                type="datetime-local"
                required
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </Field>
            <Field label="Access Ends at (UTC)" required>
              <input
                type="datetime-local"
                required
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
              />
            </Field>
            <button className="button" disabled={task.pending}>
              {task.pending ? (
                <Pending />
              ) : (
                "Save Proposal for Creator Acceptance"
              )}
            </button>
          </form>
        </details>
      )}
      <ErrorBox error={task.error} />
    </section>
  );
}
