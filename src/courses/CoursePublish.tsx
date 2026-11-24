import { CheckCircle, ArrowRight } from "@phosphor-icons/react";
import type { Course, CourseChecklist, CourseIssue } from "../domain/courses";
import { ErrorBox } from "../components/ui";
import { CheckField, TextField, type EditorFields } from "./CourseEditorFields";
import { CoursePricingFields } from "./CoursePricingFields";
import { courseIssueText } from "./courseFormErrors";
import { ReadyToSellChecklist, readyToSell, useSellingReadiness } from "../components/ReadyToSell";

const confirmations = new Set([
  "rightsAttested",
  "testedAttested",
  "outcomeCompleteAttested",
  "updateMessage"
]);

export function CoursePublish({
  course,
  checklist,
  checking,
  checkError,
  retry,
  openIssue,
  publish,
  pending,
  blocked,
  setupSelling,
  ...fields
}: EditorFields & {
  course: Course;
  checklist?: CourseChecklist;
  checking: boolean;
  checkError?: Error;
  retry: () => void;
  openIssue: (issue: CourseIssue) => void;
  publish: () => void;
  pending: boolean;
  blocked?: string;
  setupSelling: () => void;
}) {
  const { data, change, error, files } = fields;
  const issues = (checklist?.issues || []).filter(issue => !confirmations.has(issue.path));
  // A paid course passes the Ready to Sell checklist; the server enforces it again on publish.
  const paid = data.pricing.mode === "paid";
  const readiness = useSellingReadiness("learning", paid);
  const sellItems = [
    { id: "rights", label: "Rights to All Included Material Confirmed", complete: data.rightsAttested }
  ];
  const sellReady = !paid || readyToSell(readiness, sellItems);
  return (
    <div className="course-publish">
      <header className="course-surface-heading">
        <h1>Publish</h1>
        <p>
          Your working draft stays private until you publish it. Publishing releases the saved
          course, lessons and materials together.
        </p>
      </header>
      <CoursePricingFields {...fields} course={course} />
      {paid && (
        <ReadyToSellChecklist
          scope="learning"
          readiness={readiness}
          items={sellItems}
          onSetup={setupSelling}
        />
      )}
      <section className="course-publish-readiness" aria-labelledby="publication-readiness">
        <div className="course-section-heading">
          <h2 id="publication-readiness">Publication readiness</h2>
          <span className="small muted">
            {data.lessons.length} {data.lessons.length === 1 ? "lesson" : "lessons"} ·{" "}
            {data.assessments.length} {data.assessments.length === 1 ? "assessment" : "assessments"}{" "}
            · {data.downloadIds.length} {data.downloadIds.length === 1 ? "download" : "downloads"}
          </span>
        </div>
        {checking ? (
          <p className="muted" role="status">
            Checking your latest changes…
          </p>
        ) : checkError ? (
          <>
            <ErrorBox error={checkError} hideFields />
            <button className="text-link" type="button" onClick={retry}>
              Retry Checking Requirements
            </button>
          </>
        ) : !checklist ? (
          <p className="muted">Checking publication requirements…</p>
        ) : issues.length ? (
          <ul className="course-readiness-list">
            {issues.map((issue, index) => (
              <li key={`${issue.path}:${index}`}>
                <button type="button" onClick={() => openIssue(issue)}>
                  <span>{courseIssueText(issue, data, files)}</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="course-readiness-ready">
            <CheckCircle size={19} aria-hidden="true" />
            The course content is ready. Review the confirmations below.
          </p>
        )}
      </section>
      <section className="course-publish-confirmations" aria-labelledby="publication-confirmations">
        <h2 id="publication-confirmations">Final confirmations</h2>
        <CheckField
          path="rightsAttested"
          label="I have the rights to publish all included material."
          required
          checked={data.rightsAttested}
          change={rightsAttested => change(current => ({ ...current, rightsAttested }))}
          error={error("rightsAttested")}
        />
        <CheckField
          path="testedAttested"
          label="I have checked the included instructions and materials."
          required
          checked={data.testedAttested}
          change={testedAttested => change(current => ({ ...current, testedAttested }))}
          error={error("testedAttested")}
        />
        <CheckField
          path="outcomeCompleteAttested"
          label="The promised instruction and learning outcomes are complete."
          required
          checked={data.outcomeCompleteAttested}
          change={outcomeCompleteAttested =>
            change(current => ({ ...current, outcomeCompleteAttested }))
          }
          error={error("outcomeCompleteAttested")}
        />
        {!!course.publishedVersion && (
          <TextField
            path="updateMessage"
            label="What Changed"
            required
            area
            hint="Tell existing learners what changed in this version."
            value={data.updateMessage}
            change={updateMessage => change(current => ({ ...current, updateMessage }))}
            error={error("updateMessage")}
          />
        )}
      </section>
      <div className="course-publish-action">
        <button
          type="button"
          className="button primary"
          disabled={pending || !!blocked || !sellReady}
          onClick={publish}
        >
          {pending ? "Publishing…" : course.publishedVersion ? (
            "Publish Changes"
          ) : (
            "Publish Course"
          )}
          <ArrowRight size={17} aria-hidden="true" />
        </button>
        {blocked && (
          <p className="small muted" role="status">
            {blocked}
          </p>
        )}
        {!blocked && !sellReady && (
          <p className="small muted" role="status">
            Complete the Ready to Sell checklist to publish this paid course.
          </p>
        )}
      </div>
    </div>
  );
}
