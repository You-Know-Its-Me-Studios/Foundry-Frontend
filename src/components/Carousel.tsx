import { useEffect, useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";

/** A manually controlled carousel: one item at a time, no automatic rotation.
 * Previous/Next, ArrowLeft/ArrowRight inside the region, and position buttons
 * all change the item; the current position is announced politely. */
export function Carousel<T>({
  label,
  itemLabel,
  items,
  getKey,
  render,
  className = ""
}: {
  label: string;
  /** Singular noun for the position text, such as "Project". */
  itemLabel: string;
  items: readonly T[];
  getKey: (item: T) => string;
  render: (item: T) => ReactNode;
  className?: string;
}) {
  const id = useId(),
    [index, setIndex] = useState(0);
  const count = items.length,
    current = Math.min(index, Math.max(0, count - 1));
  useEffect(() => {
    if (index > count - 1) setIndex(Math.max(0, count - 1));
  }, [count, index]);
  if (!count) return null;
  const go = (next: number) => setIndex(Math.max(0, Math.min(count - 1, next)));
  const keys = (event: KeyboardEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest("input, textarea, select, [contenteditable='true']"))
      return;
    if (event.key === "ArrowLeft" && current > 0) {
      event.preventDefault();
      go(current - 1);
    }
    if (event.key === "ArrowRight" && current < count - 1) {
      event.preventDefault();
      go(current + 1);
    }
  };
  const item = items[current];
  return (
    <section
      className={`carousel ${className}`.trim()}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      onKeyDown={keys}
    >
      <div
        className="carousel-slide"
        id={`${id}-slide`}
        role="group"
        aria-roledescription="slide"
        aria-label={`${itemLabel} ${current + 1} of ${count}`}
        key={getKey(item)}
      >
        {render(item)}
      </div>
      {count > 1 && (
        <div className="carousel-controls">
          <button
            type="button"
            className="icon-button carousel-step"
            aria-controls={`${id}-slide`}
            aria-label={`Previous ${itemLabel}`}
            disabled={current === 0}
            onClick={() => go(current - 1)}
          >
            <CaretLeft size={18} aria-hidden="true" />
          </button>
          <div className="carousel-positions" role="group" aria-label={`Choose a ${itemLabel}`}>
            {items.map((value, position) => (
              <button
                key={getKey(value)}
                type="button"
                className="carousel-position"
                aria-controls={`${id}-slide`}
                aria-label={`${itemLabel} ${position + 1} of ${count}`}
                aria-current={position === current ? "true" : undefined}
                onClick={() => go(position)}
              />
            ))}
          </div>
          <p className="carousel-status" aria-live="polite">
            {current + 1} of {count}
          </p>
          <button
            type="button"
            className="icon-button carousel-step"
            aria-controls={`${id}-slide`}
            aria-label={`Next ${itemLabel}`}
            disabled={current === count - 1}
            onClick={() => go(current + 1)}
          >
            <CaretRight size={18} aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
