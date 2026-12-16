import { Fragment, useLayoutEffect, useRef } from "react";
import { normalizeText } from "../homeText";

/** A text section that applies the whitespace rules as the member types or pastes. */
export function TextSection({
  value,
  onChange,
  label,
  placeholder,
  disabled,
  autoFocus,
  rows = 2,
  overFrom,
  fade
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  disabled: boolean;
  autoFocus?: boolean;
  rows?: number;
  /** Where the text passes the post limit; from there it shows in red. Display only. */
  overFrom?: number;
  /** What gives way to a trailing link's card once posted (hiddenForCard, the rule posts hide
   * by); it shows faded. Display only. */
  fade?: [number, number][];
}) {
  const field = useRef<HTMLTextAreaElement>(null),
    caret = useRef<number | undefined>(undefined);
  useLayoutEffect(() => {
    if (caret.current !== undefined && field.current) {
      field.current.setSelectionRange(caret.current, caret.current);
      caret.current = undefined;
    }
  });
  const mirrored = overFrom !== undefined || !!fade?.length;
  // A copy of the text under the field shows what is over the limit in red and a link that will
  // become its card faded, while the field's own text turns transparent; the member's text itself
  // is never changed.
  const cuts = [
    ...new Set([0, value.length, overFrom ?? value.length, ...(fade ?? []).flat()])
  ].sort((a, b) => a - b);
  return (
    <div className="alloy-home-input-wrap" data-mirror={mirrored || undefined}>
      {mirrored && (
        <div className="alloy-home-input alloy-home-input-mirror" aria-hidden="true">
          {cuts.slice(0, -1).map((from, index) => {
            const part = value.slice(from, cuts[index + 1]);
            const marked = overFrom !== undefined && from >= overFrom ? <mark>{part}</mark> : part;
            return fade?.some(([start, end]) => from >= start && from < end) ? (
              <span key={from} className="alloy-home-input-faded">
                {marked}
              </span>
            ) : (
              <Fragment key={from}>{marked}</Fragment>
            );
          })}
        </div>
      )}
      <textarea
        ref={field}
        className="alloy-home-input"
        aria-label={label}
        placeholder={placeholder}
        rows={rows}
        disabled={disabled}
        autoFocus={autoFocus}
        value={value}
        onChange={event => {
          const raw = event.target.value,
            next = normalizeText(raw);
          // The caret stays after what was typed even when spaces or blank lines were removed: it
          // goes where the normalized text before it and the whole normalized text still agree.
          if (next !== raw) {
            const before = normalizeText(raw.slice(0, event.target.selectionStart));
            let at = 0;
            while (at < before.length && at < next.length && before[at] === next[at]) at++;
            caret.current = at;
          }
          onChange(next);
        }}
      />
    </div>
  );
}
