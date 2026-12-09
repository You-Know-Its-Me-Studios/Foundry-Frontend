import type { Course } from "../domain/courses";
import { CheckField, TextField, type EditorFields } from "./CourseEditorFields";
import { CoursePricingFields } from "./CoursePricingFields";
import { ReadyToSellChecklist, useSellingReadiness } from "../components/ReadyToSell";
import { CourseSale } from "./CourseSale";

/** Rights and accuracy confirmation; a paid course lists it in its checklist. */
export const courseSellItems = (rightsAttested: boolean) => [
  { id: "rights", label: "Rights & Course Accuracy Confirmed", complete: rightsAttested }
];

/** Section B of Course Details & Pricing: price and license, a paid course's temporary sale, the
 * unified payout checklist and one combined confirmation checkbox. */
export function CoursePublish({
  course,
  setupSelling,
  onSaleSaved,
  ...fields
}: EditorFields & {
  course: Course;
  setupSelling: () => void;
  /** Reloads the course after its sale changes. */
  onSaleSaved: () => void;
}) {
  const { data, change, error } = fields;
  // A paid course passes the unified payout checklist; the server enforces it again on publish.
  const paid = data.pricing.mode === "paid";
  const readiness = useSellingReadiness("learning", paid);
  const confirmed = paid
    ? Boolean(data.rightsAttested && data.testedAttested && data.outcomeCompleteAttested)
    : Boolean(data.rightsAttested);
  const combinedError =
    error("rightsAttested") || error("testedAttested") || error("outcomeCompleteAttested");
  return (
    <div className="course-publish">
      <CoursePricingFields {...fields} course={course} />
      {course.pricingMode === "paid" && <CourseSale course={course} refresh={onSaleSaved} />}
      {paid && (
        <ReadyToSellChecklist
          scope="learning"
          readiness={readiness}
          items={courseSellItems(confirmed)}
          onSetup={setupSelling}
        />
      )}
      <section className="course-publish-confirmations" aria-labelledby="publication-confirmations">
        <h2 id="publication-confirmations">Final Confirmation</h2>
        <CheckField
          path="rightsAttested"
          label={
            paid
              ? "I have the rights to publish all included material, and all lessons, instructions, and listed learning outcomes are checked and complete."
              : "I have the rights to publish all included material."
          }
          required
          checked={confirmed}
          change={checked =>
            change(current => ({
              ...current,
              rightsAttested: checked,
              ...(paid
                ? { testedAttested: checked, outcomeCompleteAttested: checked }
                : {})
            }))
          }
          error={combinedError}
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
    </div>
  );
}
