import { useRef, useState } from "react";
import { alloyApi, type Artifact } from "./api";
import { useResource } from "./state";
import { ErrorNotice, Field, Loading, Select } from "./ui";
export function ContributionTarget({
  conversationId,
  value,
  choose,
  required = false
}: {
  conversationId: string;
  value: string;
  choose: (id: string) => void;
  required?: boolean;
}) {
  const [cursors, setCursors] = useState([""]),
    selected = useRef<Artifact | undefined>(undefined);
  const after = cursors[cursors.length - 1];
  const state = useResource(
    signal => alloyApi.conversationSection(conversationId, "work", after || undefined, signal),
    `request-targets:${conversationId}:${after}`,
    { roomId: conversationId }
  );
  const artifacts = state.data?.artifacts || [];
  const next = state.data?.next;
  const options = [
    ...new Map(
      [...artifacts, ...(selected.current ? [selected.current] : [])].map(row => [row.id, row])
    ).values()
  ];
  return (
    <>
      <Field
        label={required ? "Contribution to Review (Required)" : "Related Contribution (Optional)"}
      >
        <Select
          required={required}
          value={value}
          disabled={state.loading}
          onChange={event => {
            selected.current = options.find(row => row.id === event.target.value);
            choose(event.target.value);
          }}
        >
          <option value="">{required ? "Choose a contribution" : "No contribution linked"}</option>
          {options.map(row => (
            <option key={row.id} value={row.id}>
              {row.title} · Iteration {row.latestVersion}
            </option>
          ))}
        </Select>
      </Field>
      {state.loading && <Loading label="Loading contributions…" />}
      <ErrorNotice error={state.error} retry={() => void state.refresh()} />
      {state.data && !artifacts.length && (
        <p>
          No contributions are available in this Room. Add one in the Workbench before requesting a
          review.
        </p>
      )}
      <div className="alloy-actions">
        {cursors.length > 1 && (
          <button
            type="button"
            className="alloy-text-action"
            onClick={() => setCursors(current => current.slice(0, -1))}
          >
            Previous Contributions
          </button>
        )}
        {next && (
          <button
            type="button"
            className="alloy-text-action"
            onClick={() => setCursors(current => [...current, next])}
          >
            More Contributions
          </button>
        )}
      </div>
      {required && (
        <p>
          The request will link the contribution's current iteration. Later iterations will not
          change the requested review target.
        </p>
      )}
    </>
  );
}
