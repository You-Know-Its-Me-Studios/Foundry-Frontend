import { useId } from "react";
import {
  AI_STACK_OPTIONS,
  ART_TOOL_OPTIONS,
  ENGINE_OPTIONS,
  OTHER_OPTION_VALUE,
  resolveSelectWithOther,
} from "./CreatorToolOptions";

export {
  AI_STACK_OPTIONS,
  ART_TOOL_OPTIONS,
  ENGINE_OPTIONS,
  OTHER_OPTION_VALUE,
  resolveSelectWithOther,
};

export function SelectWithOtherField({
  label,
  value,
  otherValue,
  options,
  placeholder,
  otherPlaceholder,
  required = false,
  onChange,
  onOtherChange,
}: {
  label: string;
  value: string;
  otherValue: string;
  options: readonly string[];
  placeholder: string;
  otherPlaceholder: string;
  required?: boolean;
  onChange: (value: string) => void;
  onOtherChange: (value: string) => void;
}) {
  const selectId = useId();
  const isOther = value === OTHER_OPTION_VALUE;

  return (
    <div className="cp-field">
      <label className="cp-label" htmlFor={selectId}>
        {label}
      </label>
      <select
        id={selectId}
        className="cp-select"
        required={required}
        value={value}
        onChange={(e) => {
          const next = e.target.value;
          onChange(next);
          if (next !== OTHER_OPTION_VALUE && otherValue) onOtherChange("");
        }}
      >
        <option value="">{placeholder}</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
        <option value={OTHER_OPTION_VALUE}>Other</option>
      </select>
      {isOther && (
        <input
          className="cp-input"
          style={{ marginTop: 6 }}
          required
          aria-label={`Custom ${label}`}
          placeholder={otherPlaceholder}
          value={otherValue}
          onChange={(e) => onOtherChange(e.target.value)}
        />
      )}
    </div>
  );
}
