import type { Course } from "../domain/courses";
import { CheckField, TextField, type EditorFields } from "./CourseEditorFields";
import { CoursePricingFields } from "./CoursePricingFields";
import { ReadyToSellChecklist, useSellingReadiness } from "../components/ReadyToSell";
import { CourseSale } from "./CourseSale";

/** Rights to the included material; a paid course lists it in its checklist. */
export const courseSellItems = (rightsAttested: boolean) => [
  { id: "rights", label: "Rights to All Included Material Confirmed", complete: rightsAttested }
];

/** Section B of Course Details & Pricing: price and license, a paid course's temporary sale, the
 * paid-course checklist and the final confirmations. Readiness and the publish action are in the
 * editor's footer. */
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
  // A paid course passes this checklist; the server enforces it again on publish.
  const paid = data.pricing.mode === "paid";
  const readiness = useSellingReadiness("learning", paid);
  return (
    <div className="course-publish">
      <CoursePricingFields {...fields} course={course} />
      {course.pricingMode === "paid" && <CourseSale course={course} refresh={onSaleSaved} />}
      {paid && (
        <ReadyToSellChecklist
          scope="learning"
          readiness={readiness}
          items={courseSellItems(data.rightsAttested)}
          onSetup={setupSelling}
        />
      )}
      <section className="course-publish-confirmations" aria-labelledby="publication-confirmations">
        <h2 id="publication-confirmations">Final Confirmations</h2>
        <CheckField
          path="rightsAttested"
          label="I have the rights to publish all included material."
          required
          checked={data.rightsAttested}
          change={rightsAttested => change(current => ({ ...current, rightsAttested }))}
          error={error("rightsAttested")}
        />
        {paid && (
          <>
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
              label="All lessons and listed learning outcomes are complete."
              required
              checked={data.outcomeCompleteAttested}
              change={outcomeCompleteAttested =>
                change(current => ({ ...current, outcomeCompleteAttested }))
              }
              error={error("outcomeCompleteAttested")}
            />
          </>
        )}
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
