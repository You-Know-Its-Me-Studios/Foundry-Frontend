import { SellerNetPreview, useSellerFeeTerms } from "../components/SellerNetPreview";
import { useEffect, useRef, useState } from "react";
import { dollars, MoneyInput } from "../components/ExpansionUI";
import { ErrorBox, Field } from "../components/ui";
import type { Course } from "../domain/courses";
import { courseServices } from "../services/courses";

const localDateTime = (value?: string) => {
  if (!value) return "";
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}T${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
};
/** A paid course's temporary sale price, from its start to its end. */
export function CourseSale({ course, refresh }: { course: Course; refresh: () => void }) {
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
  const sellerTerms = useSellerFeeTerms(true);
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
        <SellerNetPreview priceLabel="Sale price" price={amount} terms={sellerTerms} />
        <ErrorBox error={error} />
        {saved && <p role="status">Sale Updated</p>}
        <div className="actions">
          <button className="button" disabled={pending}>
            {"Save Sale"}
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
