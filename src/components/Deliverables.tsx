import type { ProductDeliverables } from "../domain/marketplace";
import "./deliverables.css";

/**
 * What a product's buyer receives: the summary, then each item's name in code style with its
 * description under it. Free text from before deliverables were structured (an unconverted product
 * or an older order) shows as written. Everything is plain text; nothing is read as Markdown.
 */
export function Deliverables({
  value,
  className = "",
  keepLines = false
}: {
  value: ProductDeliverables | string | undefined;
  className?: string;
  /** Free text keeps its line breaks. */
  keepLines?: boolean;
}) {
  if (!value) return null;
  if (typeof value === "string") {
    const text = value.trim();
    return text ? (
      <p className={[keepLines && "preserve-lines", className].filter(Boolean).join(" ")}>{text}</p>
    ) : null;
  }
  if (!value.summary && !value.items.length) return null;
  return (
    <div className={["deliverables", className].filter(Boolean).join(" ")}>
      {value.summary && <p className="deliverables-summary">{value.summary}</p>}
      {value.items.length > 0 && (
        <ul className="deliverables-items">
          {value.items.map((item, index) => (
            <li key={index}>
              {item.name && <code>{item.name}</code>}
              {item.description && <p>{item.description}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
