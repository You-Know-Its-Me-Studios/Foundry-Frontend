import { useState } from "react";
import { useExpansion } from "../app/expansion";
import { request } from "../services/api";
import { DataState } from "../components/ExpansionUI";
import { ErrorBox, Field } from "../components/ui";
import "./member-tools.css";
type ResponseData = {
  enough: boolean;
  eligible: number;
  respondedWithin48Hours?: number;
  stillWaiting?: number;
  rate: number | null;
  medianHours: number | null;
  periodStart: string;
  periodEnd: string;
  eligibleThrough: string;
  explanation: string;
};
export function OwnerResponsiveness({ ownerId }: { ownerId: string }) {
  const state = useExpansion(`owner-response:${ownerId}`, () =>
    request<ResponseData>(`/public/owners/${encodeURIComponent(ownerId)}/responsiveness`)
  );
  const value = state.data;
  if (!value?.enough || value.rate === null) return null;
  const tone = value.rate >= 80 ? "green" : value.rate >= 50 ? "yellow" : "red";
  const responded = value.respondedWithin48Hours ?? Math.round((value.rate * value.eligible) / 100);
  const medianPart = value.medianHours !== null ? ` · median ${Math.round(value.medianHours)}h` : "";
  const waitingPart = value.stillWaiting ? ` · ${value.stillWaiting} waiting` : "";
  return (
    <span className={`responsiveness-badge responsiveness-${tone}`} title={value.explanation}>
      {value.rate}% responded within 48h ({responded} of {value.eligible}
      {medianPart}
      {waitingPart})
    </span>
  );
}
export function RecruitmentCardTools({ projectId }: { projectId: string }) {
  const state = useExpansion(`recruitment-card:${projectId}`, () =>
    request<{
      destination: string;
      image: string;
      markdown: string;
      html: string;
    }>(`/member-tools/projects/${encodeURIComponent(projectId)}/card`)
  );
  const [message, setMessage] = useState(""),
    [error, setError] = useState<Error>();
  const copy = async (text: string) => {
    setError(undefined);
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Snippet copied.");
    } catch {
      setError(new Error("Clipboard access is unavailable. Select and copy the snippet below."));
    }
  };
  return (
    <details className="member-tools">
      <summary>Live Recruitment Card</summary>
      <p>
        Use this public card on a README or website. Private, hidden, closed or unavailable projects
        show an unavailable card. External image proxies, including GitHub, can delay image
        refreshes.
      </p>
      <DataState
        loading={state.loading}
        hasData={!!state.data}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && (
          <>
            <img
              src={state.data.image}
              alt="Current public recruitment card"
              width="640"
              height="190"
              className="recruitment-card-preview"
            />
            {(["markdown", "html"] as const).map(kind => (
              <div key={kind}>
                <Field label={kind === "markdown" ? "GitHub / Markdown" : "Website HTML"}>
                  <textarea
                    readOnly
                    rows={3}
                    value={state.data![kind]}
                    onFocus={event => event.currentTarget.select()}
                  />
                </Field>
                <button
                  type="button"
                  className="button subtle"
                  onClick={() => void copy(state.data![kind])}
                >
                  Copy {kind === "html" ? "HTML" : "Markdown"}
                </button>
              </div>
            ))}
            <a href={state.data.destination}>View Recruitment Destination</a>
          </>
        )}
      </DataState>
      <p role="status">{message}</p>
      <ErrorBox error={error} />
    </details>
  );
}
