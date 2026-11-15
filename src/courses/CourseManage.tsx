import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { useExpansion } from "../app/expansion";
import { DataState, dollars, MoneyInput } from "../components/ExpansionUI";
import { Badge, ErrorBox, Field, Modal, PageHead } from "../components/ui";
import type { Course } from "../domain/courses";
import { courseServices } from "../services/courses";
import { coursePath } from "./coursePaths";
import { courseAuthoringTitle } from "./courseAuthoring";
import { CourseDeleteDialog } from "./CourseDeleteDialog";
import { InlineLoader } from "../components/loading/Loaders";
import "./courses.css";
import "./courseLearner.css";
import "./foundry-learning.css";
export function CourseManage() {
  const { courseId = "" } = useParams();
  return <Manage key={courseId} courseId={courseId} />;
}
function Manage({ courseId }: { courseId: string }) {
  const state = useExpansion(`course-manage:${courseId}`, () => courseServices.manage(courseId)),
    navigate = useNavigate();
  const [action, setAction] = useState<"unpublish" | "delete">(),
    [pending, setPending] = useState(false),
    [error, setError] = useState<Error>(),
    busy = useRef(false);
  const cancelAction = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (action) cancelAction.current?.focus();
  }, [action]);
  const execute = async () => {
    if (action !== "unpublish" || !state.data || busy.current) return;
    busy.current = true;
    setPending(true);
    setError(undefined);
    try {
      await courseServices.action(courseId, state.data.course.revision, "unpublish");
      setAction(undefined);
      await state.refresh();
    } catch (e) {
      setError(e instanceof Error ? e : new Error("The course could not be updated. Retry."));
    } finally {
      busy.current = false;
      setPending(false);
    }
  };
  const course = state.data?.course;
  const title = courseAuthoringTitle(state.data?.draft.data.title ?? course?.title);
  const closeAction = () => {
    if (!busy.current) {
      setAction(undefined);
      setError(undefined);
    }
  };
  const openAction = (next: "unpublish" | "delete") => {
    setError(undefined);
    setAction(next);
  };
  return (
    <div className="course-page course-operational">
      <Link to="/workspace/courses" className="text-link">
        Back to My Courses
      </Link>
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {course && (
          <>
            <PageHead
              variant="operational"
              title={title}
              actions={
                <>
                  {course.demo && <Badge>Sample</Badge>}
                  <Link
                    className="button"
                    to={`/workspace/courses/${encodeURIComponent(courseId)}/edit`}
                  >
                    Edit Course
                  </Link>
                  <Link
                    className="button subtle"
                    to={`/workspace/courses/${encodeURIComponent(courseId)}/dashboard`}
                  >
                    Dashboard
                  </Link>
                  {course.publishedVersion > 0 && (
                    <Link className="button subtle" to={coursePath(courseId)}>
                      View Published Course
                    </Link>
                  )}
                  <Link className="button subtle" to={coursePath(courseId, { preview: true })}>
                    Preview as Learner
                  </Link>
                </>
              }
            />
            <p>
              {course.state === "draft"
                ? "Private Draft"
                : course.state === "published"
                  ? `Published · Version ${course.publishedVersion}`
                  : "Unpublished"}
              {state.data?.hasDraft && course.publishedVersion > 0 && " · Unpublished Changes"}
            </p>
            {course.pricingMode === "paid" && (
              <CourseSale course={course} refresh={() => void state.refresh()} />
            )}
            {course.state === "published" && (
              <section className="course-secondary-actions">
                <h2>Publication</h2>
                <button
                  type="button"
                  className="button subtle"
                  disabled={pending}
                  onClick={() => openAction("unpublish")}
                >
                  Unpublish Course
                </button>
              </section>
            )}
            <section className="course-secondary-actions">
              <h2>Delete Course</h2>
              <p>
                {state.data?.deletion.canDelete
                  ? "Delete this course and its drafts permanently."
                  : state.data?.deletion.reason || "Course deletion is unavailable."}
              </p>
              <button
                type="button"
                className="button subtle danger"
                disabled={pending || !state.data?.deletion.canDelete}
                onClick={() => openAction("delete")}
              >
                Delete Course
              </button>
            </section>
            {action === "delete" && (
              <CourseDeleteDialog
                courseId={courseId}
                title={title}
                onClose={closeAction}
                onDeleted={() =>
                  navigate("/workspace/courses", { replace: true, state: { deletedCourse: title } })
                }
              />
            )}
            {action === "unpublish" && (
              <Modal title="Unpublish Course" onClose={closeAction} dismissible={!pending}>
                <p>
                  Unpublish <strong>{title}</strong>? It will leave the public catalogue. Existing
                  learners retain access.
                </p>
                <ErrorBox error={error} />
                <div className="actions end">
                  <button
                    ref={cancelAction}
                    type="button"
                    className="button subtle"
                    autoFocus
                    disabled={pending}
                    onClick={closeAction}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="button danger"
                    disabled={pending}
                    onClick={() => void execute()}
                  >
                    {pending ? <InlineLoader label="Unpublishing…" /> : "Unpublish Course"}
                  </button>
                </div>
              </Modal>
            )}
          </>
        )}
      </DataState>
    </div>
  );
}
const localDateTime = (value?: string) => {
  if (!value) return "";
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}T${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
};
function CourseSale({ course, refresh }: { course: Course; refresh: () => void }) {
  const [amount, setAmount] = useState(course.sale?.amount ?? 0),
    [startsAt, setStarts] = useState(localDateTime(course.sale?.startsAt)),
    [endsAt, setEnds] = useState(localDateTime(course.sale?.endsAt)),
    [pending, setPending] = useState(false),
    [error, setError] = useState<Error>(),
    [saved, setSaved] = useState(false),
    busy = useRef(false);
  useEffect(() => {
    setAmount(course.sale?.amount ?? 0);
    setStarts(localDateTime(course.sale?.startsAt));
    setEnds(localDateTime(course.sale?.endsAt));
  }, [course.sale?.amount, course.sale?.startsAt, course.sale?.endsAt]);
  const save = async (remove = false) => {
    if (busy.current) return;
    setError(undefined);
    setSaved(false);
    if (
      !remove &&
      (!startsAt ||
        !endsAt ||
        !Number.isFinite(Date.parse(startsAt)) ||
        !Number.isFinite(Date.parse(endsAt)))
    ) {
      setError(new Error("Choose the sale start and end."));
      return;
    }
    busy.current = true;
    setPending(true);
    try {
      await courseServices.sale(
        course.id,
        course.revision,
        remove
          ? undefined
          : {
              amount,
              startsAt: new Date(startsAt).toISOString(),
              endsAt: new Date(endsAt).toISOString()
            }
      );
      setSaved(true);
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e : new Error("The sale could not be saved. Retry."));
    } finally {
      busy.current = false;
      setPending(false);
    }
  };
  return (
    <section className="course-secondary-actions">
      <h2>Temporary Sale</h2>
      <p>Regular price: {dollars(course.price?.amount || 0)}</p>
      <form
        className="form-stack"
        onSubmit={event => {
          event.preventDefault();
          void save();
        }}
      >
        <div className="form-grid">
          <Field label="Sale Price (USD)" required>
            <MoneyInput
              value={{ amount, currency: "usd" }}
              onChange={value => setAmount(value.amount)}
              required
              disabled={pending}
            />
          </Field>
          <Field label="Starts" required>
            <input
              type="datetime-local"
              required
              value={startsAt}
              disabled={pending}
              onChange={event => setStarts(event.target.value)}
            />
          </Field>
          <Field label="Ends" required>
            <input
              type="datetime-local"
              required
              value={endsAt}
              disabled={pending}
              onChange={event => setEnds(event.target.value)}
            />
          </Field>
        </div>
        <ErrorBox error={error} />
        {saved && <p role="status">Sale Updated</p>}
        <div className="actions">
          <button className="button" disabled={pending}>
            {pending ? <InlineLoader label="Saving…" /> : "Save Sale"}
          </button>
          {course.sale && (
            <button
              type="button"
              className="button subtle"
              disabled={pending}
              onClick={() => void save(true)}
            >
              Remove Sale
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
