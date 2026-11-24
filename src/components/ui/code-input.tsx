import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Field, useFieldControl } from "./field";
import "./code-input.css";

/** A numeric verification code entered one digit per box. The value is always the digits entered
 * so far, in order: focus moves to the first empty box, so no gaps can form. Pasting or autofilling
 * a whole code (including from an SMS or password manager) fills the boxes from where it lands. */
export function CodeInput({
  length,
  value,
  onChange,
  disabled = false,
  required = true,
  autoFocus = false,
  onComplete,
  refocusOnClear = true
}: {
  length: number;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  autoFocus?: boolean;
  /** Called once when typing or pasting fills the last box, after that value has rendered. */
  onComplete?: (code: string) => void;
  /** Return focus to the first box when the value is cleared, as after a rejected code. */
  refocusOnClear?: boolean;
}) {
  const control = useFieldControl();
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const code = value.replace(/\D/g, "").slice(0, length);
  const complete = code.length === length;
  // The form's own required check: it stops submission and points at the first box.
  useEffect(() => {
    boxes.current[0]?.setCustomValidity(required && !complete ? `Enter all ${length} digits.` : "");
  }, [required, complete, length]);
  // Set by input that fills the last box; a re-render with the same value never submits again.
  const filled = useRef(false),
    previous = useRef(code),
    completed = useRef(onComplete);
  completed.current = onComplete;
  useEffect(() => {
    if (filled.current && complete) {
      filled.current = false;
      completed.current?.(code);
    }
    if (refocusOnClear && previous.current && !code) {
      boxes.current[0]?.focus();
      boxes.current[0]?.select();
    }
    previous.current = code;
  }, [code, complete, refocusOnClear]);
  useEffect(() => {
    if (autoFocus) boxes.current[Math.min(code.length, length - 1)]?.focus();
    // Only when the field first appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const focus = (index: number) =>
    window.setTimeout(() => {
      const box = boxes.current[Math.max(0, Math.min(index, length - 1))];
      box?.focus();
      box?.select();
    });
  const write = (from: number, text: string) => {
    const digits = text.replace(/\D/g, "");
    if (!digits) return;
    const next = (code.slice(0, from) + digits + code.slice(from + digits.length)).slice(0, length);
    if (next.length === length && next !== code) filled.current = true;
    onChange(next);
    focus(Math.min(from + digits.length, length - 1));
  };
  const remove = (index: number) => {
    onChange(code.slice(0, index) + code.slice(index + 1));
    focus(index);
  };
  return (
    <div
      className="code-input"
      role="group"
      aria-labelledby={control?.["aria-labelledby"]}
      aria-describedby={control?.["aria-describedby"]}
      style={{ "--code-length": length } as CSSProperties}
    >
      {Array.from({ length }, (_, index) => (
        <input
          key={index}
          ref={element => {
            boxes.current[index] = element;
          }}
          id={index === 0 ? control?.id : undefined}
          aria-label={`Digit ${index + 1} of ${length}`}
          aria-invalid={control?.["aria-invalid"]}
          value={code[index] || ""}
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          autoCapitalize="none"
          spellCheck={false}
          required={required && index === 0}
          disabled={disabled}
          onFocus={event => {
            // Keep the digits contiguous: a later empty box sends focus back to the first gap.
            if (index > code.length) focus(code.length);
            else event.target.select();
          }}
          onChange={event => write(index, event.target.value)}
          onPaste={event => {
            event.preventDefault();
            write(index, event.clipboardData.getData("text"));
          }}
          onKeyDown={event => {
            if (event.key === "Backspace") {
              event.preventDefault();
              if (code[index]) remove(index);
              else if (index > 0) remove(index - 1);
            } else if (event.key === "Delete") {
              event.preventDefault();
              if (code[index]) remove(index);
            } else if (event.key === "ArrowLeft" && index > 0) {
              event.preventDefault();
              focus(index - 1);
            } else if (event.key === "ArrowRight" && index < code.length) {
              event.preventDefault();
              focus(index + 1);
            }
          }}
        />
      ))}
    </div>
  );
}

/** A six-digit authenticator code, with the option to switch to a recovery code where those are
 * accepted. Switching clears what was entered. */
export function FactorField({
  value,
  onChange,
  recovery = true,
  disabled = false,
  error,
  onComplete,
  refocusOnClear = true
}: {
  value: string;
  onChange: (value: string) => void;
  recovery?: boolean;
  disabled?: boolean;
  error?: string;
  /** Called when all six authenticator digits are in; a recovery code never completes early. */
  onComplete?: (code: string) => void;
  refocusOnClear?: boolean;
}) {
  const [useRecovery, setUseRecovery] = useState(false);
  return (
    <div className="factor-field">
      {useRecovery ? (
        <Field label="Recovery Code" required error={error}>
          <input
            value={value}
            onChange={event => onChange(event.target.value)}
            autoComplete="one-time-code"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={64}
            disabled={disabled}
            required
            autoFocus
          />
        </Field>
      ) : (
        <Field label="Authenticator Code" required error={error}>
          <CodeInput
            length={6}
            value={value}
            onChange={onChange}
            disabled={disabled}
            autoFocus
            onComplete={onComplete}
            refocusOnClear={refocusOnClear}
          />
        </Field>
      )}
      {recovery && (
        <button
          type="button"
          className="text-link"
          disabled={disabled}
          onClick={() => {
            setUseRecovery(!useRecovery);
            onChange("");
          }}
        >
          {useRecovery ? "Use your authenticator app" : "Use a recovery code"}
        </button>
      )}
    </div>
  );
}
