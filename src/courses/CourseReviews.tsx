import { useState } from "react";
import { Link } from "../components/ApplicationNavigation";
import { usePerson } from "../app/state";
import { useExpansion } from "../app/expansion";
import { DataState } from "../components/ExpansionUI";
import { ErrorBox, Field } from "../components/ui";
import { courseOperations, type CourseReview } from "./courseOperations";
import { useCourseAction } from "./useCourseAction";
import { CoursePagination } from "./CourseCatalog";
import { InlineLoader } from "../components/loading/Loaders";

export function CourseReviews({ courseId, ownerId }: { courseId: string; ownerId: string }) {
  const person = usePerson(),
    [page, setPage] = useState(1),
    [editing, setEditing] = useState(false);
  const state = useExpansion(`course-reviews:${courseId}:${page}`, () =>
      courseOperations.reviews(courseId, page)
    ),
    data = state.data;
  return (
    <section className="course-reviews">
      <h2>Learner Reviews</h2>
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {data && (
          <>
            <p>
              {data.rating.count
                ? `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(data.rating.average || 0)} / 5 · ${data.rating.count} ${data.rating.count === 1 ? "Review" : "Reviews"}`
                : "No reviews yet."}
            </p>
            {person &&
              person.id !== ownerId &&
              data.eligible &&
              !data.own?.hidden &&
              (editing ? (
                <ReviewForm
                  key={data.own?.revision || 0}
                  courseId={courseId}
                  previous={data.own}
                  done={() => {
                    setEditing(false);
                    void state.refresh();
                  }}
                  cancel={() => setEditing(false)}
                />
              ) : (
                <button className="button subtle" onClick={() => setEditing(true)}>
                  {data.own ? "Edit My Review" : "Write a Review"}
                </button>
              ))}
            {data.items.map(review => (
              <article className="course-review" key={review.id}>
                <header>
                  <strong>{review.author?.name || "Member"}</strong>
                  <span>{review.rating} / 5</span>
                  <time dateTime={review.updatedAt}>
                    {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
                      new Date(review.updatedAt)
                    )}
                  </time>
                </header>
                <p className="preserve-lines">{review.text}</p>
                {review.reply && (
                  <div className="course-review-reply">
                    <strong>Creator Response</strong>
                    <p className="preserve-lines">{review.reply.text}</p>
                  </div>
                )}
                {person?.id === ownerId && (
                  <ReplyForm
                    courseId={courseId}
                    review={review}
                    refresh={() => void state.refresh()}
                  />
                )}
                {person && person.id !== review.profileId && (
                  <CourseReportForm courseId={courseId} reviewId={review.id} />
                )}
              </article>
            ))}
            <CoursePagination
              page={page}
              next={data.next}
              pending={state.loading}
              onPage={setPage}
            />
          </>
        )}
      </DataState>
    </section>
  );
}
function ReviewForm({
  courseId,
  previous,
  done,
  cancel
}: {
  courseId: string;
  previous: CourseReview | null;
  done: () => void;
  cancel: () => void;
}) {
  const [rating, setRating] = useState(previous?.rating || 0),
    [text, setText] = useState(previous?.text || ""),
    task = useCourseAction();
  return (
    <form
      className="form-stack course-review-form"
      onSubmit={event => {
        event.preventDefault();
        void task.run(
          { rating, text, revision: previous?.revision || 0 },
          input => courseOperations.review(courseId, input),
          done
        );
      }}
    >
      <Field label="Rating" required>
        <select
          value={rating || ""}
          required
          disabled={task.pending}
          onChange={event => setRating(Number(event.target.value))}
        >
          <option value="">Select a Rating</option>
          {[1, 2, 3, 4, 5].map(value => (
            <option value={value} key={value}>
              {value} {value === 1 ? "Star" : "Stars"}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Review" required>
        <textarea
          value={text}
          onChange={event => setText(event.target.value)}
          maxLength={5000}
          required
          disabled={task.pending}
          rows={4}
        />
      </Field>
      <ErrorBox error={task.error} />
      <div className="actions">
        <button className="button" disabled={task.pending}>
          {task.pending ? <InlineLoader label="Saving…" /> : "Save Review"}
        </button>
        <button className="button subtle" type="button" disabled={task.pending} onClick={cancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
function ReplyForm({
  courseId,
  review,
  refresh
}: {
  courseId: string;
  review: CourseReview;
  refresh: () => void;
}) {
  const [open, setOpen] = useState(false),
    [text, setText] = useState(review.reply?.text || ""),
    task = useCourseAction();
  return open ? (
    <form
      className="form-stack"
      onSubmit={event => {
        event.preventDefault();
        void task.run(
          { text, revision: review.revision },
          input => courseOperations.reply(courseId, review.id, input),
          () => {
            setOpen(false);
            refresh();
          }
        );
      }}
    >
      <Field label="Creator Response" required>
        <textarea
          value={text}
          onChange={event => setText(event.target.value)}
          maxLength={5000}
          rows={3}
          required
          disabled={task.pending}
        />
      </Field>
      <ErrorBox error={task.error} />
      <div className="actions">
        <button className="button subtle" disabled={task.pending}>
          Save Response
        </button>
        <button
          type="button"
          className="text-link"
          onClick={() => setOpen(false)}
          disabled={task.pending}
        >
          Cancel
        </button>
      </div>
    </form>
  ) : (
    <button className="text-link" onClick={() => setOpen(true)}>
      {review.reply ? "Edit Response" : "Reply"}
    </button>
  );
}
export function CourseReportForm({ courseId, reviewId }: { courseId: string; reviewId?: string }) {
  const person = usePerson(),
    [open, setOpen] = useState(false),
    [reason, setReason] = useState(reviewId ? "abusive-review" : ""),
    [details, setDetails] = useState(""),
    task = useCourseAction();
  if (!person)
    return (
      <Link
        className="text-link"
        to={`/sign-in?next=${encodeURIComponent(`/learning/courses/${courseId}`)}`}
      >
        Sign In to Report
      </Link>
    );
  if (!open)
    return (
      <button className="text-link" onClick={() => setOpen(true)}>
        {reviewId ? "Report Review" : "Report Course"}
      </button>
    );
  return (
    <form
      className="form-stack course-report-form"
      onSubmit={event => {
        event.preventDefault();
        void task.run({ reason, details, ...(reviewId ? { reviewId } : {}) }, input =>
          courseOperations.report(courseId, input)
        );
      }}
    >
      <h3>{reviewId ? "Report Review" : "Report Course"}</h3>
      {task.saved ? (
        <p role="status">Report Submitted</p>
      ) : (
        <>
          <Field label="Reason" required>
            <select
              value={reason}
              onChange={event => setReason(event.target.value)}
              disabled={task.pending}
              required
            >
              <option value="">Select a Reason</option>
              {(reviewId
                ? [
                    ["abusive-review", "Abusive Review"],
                    ["other", "Other"]
                  ]
                : [
                    ["misleading-claims", "Misleading Claims"],
                    ["missing-instruction", "Missing Instruction"],
                    ["policy-breach", "Policy Breach"],
                    ["publishing-standards", "Publishing Standards"],
                    ["other", "Other"]
                  ]
              ).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Details" required>
            <textarea
              value={details}
              onChange={event => setDetails(event.target.value)}
              maxLength={5000}
              required
              disabled={task.pending}
              rows={3}
            />
          </Field>
          <ErrorBox error={task.error} />
          <button className="button subtle" disabled={task.pending}>
            {task.pending ? <InlineLoader label="Submitting…" /> : "Submit Report"}
          </button>
        </>
      )}
      <button
        type="button"
        className="text-link"
        disabled={task.pending}
        onClick={() => setOpen(false)}
      >
        {task.saved ? "Close" : "Cancel"}
      </button>
    </form>
  );
}
