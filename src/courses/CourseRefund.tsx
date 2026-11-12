import { useState } from "react";
import { useExpansion } from "../app/expansion";
import { DataState, dollars, label } from "../components/ExpansionUI";
import { ErrorBox, Field } from "../components/ui";
import { courseOperations } from "./courseOperations";
import { useCourseAction } from "./useCourseAction";
import { InlineLoader } from "../components/loading/Loaders";
import "./courseLearner.css";
export function CourseRefund({ orderId }: { orderId: string }) {
  const state = useExpansion(`course-refund:${orderId}`, () =>
      courseOperations.refundStatus(orderId)
    ),
    [reason, setReason] = useState(""),
    [evidence, setEvidence] = useState(""),
    task = useCourseAction(),
    evidenceTask = useCourseAction();
  const data = state.data;
  return (
    <section className="course-refund">
      <h3>Course Refund Request</h3>
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {data && (
          <>
            {data.requests.map(item => (
              <article className="course-refund-request" key={item.key}>
                <strong>
                  {label(item.status)} · {dollars(item.amount)}
                </strong>
                <p>{item.reason}</p>
                {item.decision && <p>{item.decision}</p>}
                <time dateTime={item.createdAt} className="small muted">
                  {new Intl.DateTimeFormat(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short"
                  }).format(new Date(item.createdAt))}
                </time>
              </article>
            ))}
            {data.mayRequest && !data.requests.length && (
              <form
                className="form-stack"
                onSubmit={event => {
                  event.preventDefault();
                  void task.run(
                    { reason },
                    input => courseOperations.refund(orderId, input),
                    () => state.refresh()
                  );
                }}
              >
                <Field label="Reason" required>
                  <textarea
                    required
                    minLength={15}
                    maxLength={2000}
                    rows={4}
                    value={reason}
                    disabled={task.pending}
                    onChange={event => setReason(event.target.value)}
                  />
                </Field>
                <ErrorBox error={task.error} />
                <button className="button subtle" disabled={task.pending}>
                  {task.pending ? <InlineLoader label="Submitting…" /> : "Request Refund"}
                </button>
              </form>
            )}
            {data.mayProvideEvidence && data.requests.length > 0 && (
              <form
                className="form-stack"
                onSubmit={event => {
                  event.preventDefault();
                  void evidenceTask.run(
                    { text: evidence },
                    input => courseOperations.refundEvidence(orderId, input),
                    () => {
                      setEvidence("");
                      return state.refresh();
                    }
                  );
                }}
              >
                <Field label="Creator Evidence" required>
                  <textarea
                    required
                    maxLength={5000}
                    rows={4}
                    value={evidence}
                    disabled={evidenceTask.pending}
                    onChange={event => setEvidence(event.target.value)}
                  />
                </Field>
                <ErrorBox error={evidenceTask.error} />
                <button className="button subtle" disabled={evidenceTask.pending}>
                  {evidenceTask.pending ? <InlineLoader label="Saving…" /> : "Send Evidence"}
                </button>
              </form>
            )}
            {data.evidence.map(item => (
              <article className="course-refund-request" key={item.id}>
                <strong>Creator Evidence</strong>
                <p className="preserve-lines">{item.text}</p>
              </article>
            ))}
            {!data.requests.length && !data.mayRequest && (
              <p>No refund request is available for this order.</p>
            )}
          </>
        )}
      </DataState>
    </section>
  );
}
