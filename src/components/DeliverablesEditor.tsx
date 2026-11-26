import { useId } from "react";
import {
  DELIVERABLE_DESCRIPTION_LIMIT,
  DELIVERABLE_ITEM_LIMIT,
  DELIVERABLE_NAME_LIMIT,
  DELIVERABLES_SUMMARY_LIMIT,
  type DeliverableItem,
  type ProductDeliverables
} from "../domain/marketplace";
import { Field } from "./ui";

// Rows keep their identity while they are edited and moved, so focus stays with the moved row.
const rowKeys = new WeakMap<DeliverableItem, string>();
function rowKey(item: DeliverableItem) {
  let key = rowKeys.get(item);
  if (!key) {
    key = crypto.randomUUID();
    rowKeys.set(item, key);
  }
  return key;
}
function edited(current: DeliverableItem, next: DeliverableItem) {
  rowKeys.set(next, rowKey(current));
  return next;
}

const Count = ({ value, max }: { value: string; max: number }) => (
  <span className="market-field-count">
    {value.length} / {max}
  </span>
);

/** "What Buyers Receive": an optional one-line summary and the included items, each a name and a
 * description, in order. The server trims each value and drops rows left blank. */
export function DeliverablesEditor({
  value,
  onChange
}: {
  value: ProductDeliverables;
  onChange: (value: ProductDeliverables) => void;
}) {
  const hintId = useId();
  const items = value.items;
  const setItems = (next: DeliverableItem[]) => onChange({ ...value, items: next });
  const update = (index: number, patch: Partial<DeliverableItem>) =>
    setItems(items.map((item, n) => (n === index ? edited(item, { ...item, ...patch }) : item)));
  const move = (index: number, by: -1 | 1) => {
    const next = [...items];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setItems(next);
  };
  return (
    <fieldset className="market-deliverables-editor" aria-describedby={hintId}>
      <legend>
        What Buyers Receive
        <span className="required" aria-hidden="true">
          {" "}
          *
        </span>
      </legend>
      <small id={hintId}>The files or playable product included.</small>
      <Field label="Summary">
        <input
          value={value.summary}
          maxLength={DELIVERABLES_SUMMARY_LIMIT}
          onChange={e => onChange({ ...value, summary: e.target.value })}
        />
        <Count value={value.summary} max={DELIVERABLES_SUMMARY_LIMIT} />
      </Field>
      <h3>Included Items</h3>
      {items.map((item, index) => (
        <div
          className="market-editor-row market-deliverable-row"
          role="group"
          aria-label={`Item ${index + 1}`}
          key={rowKey(item)}
        >
          <Field label="Name">
            <input
              value={item.name}
              maxLength={DELIVERABLE_NAME_LIMIT}
              placeholder="README.md"
              onChange={e => update(index, { name: e.target.value })}
            />
            <Count value={item.name} max={DELIVERABLE_NAME_LIMIT} />
          </Field>
          <Field label="Description">
            <textarea
              value={item.description}
              rows={2}
              maxLength={DELIVERABLE_DESCRIPTION_LIMIT}
              onChange={e => update(index, { description: e.target.value })}
            />
            <Count value={item.description} max={DELIVERABLE_DESCRIPTION_LIMIT} />
          </Field>
          <div className="market-deliverable-actions">
            <button
              type="button"
              className="text-link"
              disabled={index === 0}
              aria-label={`Move Item ${index + 1} Up`}
              onClick={() => move(index, -1)}
            >
              Move Up
            </button>
            <button
              type="button"
              className="text-link"
              disabled={index === items.length - 1}
              aria-label={`Move Item ${index + 1} Down`}
              onClick={() => move(index, 1)}
            >
              Move Down
            </button>
            <button
              type="button"
              className="text-link"
              aria-label={`Remove Item ${index + 1}`}
              onClick={() => setItems(items.filter((_, n) => n !== index))}
            >
              Remove
            </button>
          </div>
        </div>
      ))}
      <button
        type="button"
        className="button subtle"
        disabled={items.length >= DELIVERABLE_ITEM_LIMIT}
        onClick={() => setItems([...items, { name: "", description: "" }])}
      >
        Add Item
      </button>
    </fieldset>
  );
}
