import { useState } from "react";

import type { Project, WeeklyCommitment } from "../domain/models";
import {
  APPLICATION_ACCESS,
  DISCIPLINE_OPTIONS,
  RECRUITMENT_OPTIONS,
  RECRUITMENT_TYPES
} from "../domain/collaboration";
import { MultiSelect } from "./ProfileMultiSelect";
import { Field } from "./ui";

export function DisciplineSelect({
  value,
  onChange,
  label = "Disciplines",
  includeLegacy = false,
  resetKey,
  name,
  error,
  hint,
  required,
  collapsible
}: {
  value: readonly string[];
  onChange: (value: string[]) => void;
  label?: string;
  includeLegacy?: boolean;
  resetKey?: number;
  name?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  collapsible?: boolean;
}) {
  return (
    <MultiSelect
      label={label}
      name={name}
      error={error}
      hint={hint}
      required={required}
      collapsible={collapsible}
      options={
        includeLegacy
          ? [
              ...DISCIPLINE_OPTIONS,
              { value: "AI workflows", label: "AI Workflows", group: "Other" }
            ]
          : DISCIPLINE_OPTIONS
      }
      value={value}
      onChange={onChange}
      searchable
      resetKey={resetKey}
    />
  );
}
const WEEKLY_PRESETS: { value: string; label: string; commitment: WeeklyCommitment }[] = [
  { value: "flexible", label: "Flexible / Negotiable", commitment: { flexible: true } },
  { value: "up-to-5", label: "Up to 5 Hours / Week", commitment: { min: 0, max: 5, flexible: false } },
  { value: "6-10", label: "6-10 Hours / Week", commitment: { min: 6, max: 10, flexible: false } },
  { value: "11-20", label: "11-20 Hours / Week", commitment: { min: 11, max: 20, flexible: false } },
  { value: "21-30", label: "21-30 Hours / Week", commitment: { min: 21, max: 30, flexible: false } },
  { value: "31-40", label: "31-40 Hours / Week", commitment: { min: 31, max: 40, flexible: false } }
];

function detectWeeklyMode(value: WeeklyCommitment): string {
  if (value.min === undefined && value.max === undefined) {
    return value.flexible ? "flexible" : "unspecified";
  }
  const preset = WEEKLY_PRESETS.find(
    p => p.commitment.min === value.min && p.commitment.max === value.max
  );
  if (preset) return preset.value;
  return value.min === value.max ? "exact" : "range";
}

export function WeeklyEditor({
  value,
  onChange,
  bare = false
}: {
  /** Without its own box: the format field is labeled Weekly Commitment and sits in a row. */
  bare?: boolean;
  value: WeeklyCommitment;
  onChange: (value: WeeklyCommitment) => void;
}) {
  const [mode, setMode] = useState(() => detectWeeklyMode(value));
  return (
    <fieldset className={bare ? "weekly-editor is-bare" : "weekly-editor"}>
      {bare ? <legend className="sr-only">Weekly Commitment</legend> : <legend>Weekly Commitment</legend>}
      <Field label="Weekly Commitment" required={!bare}>
        <select
          value={mode}
          onChange={e => {
            const next = e.target.value;
            setMode(next);
            const preset = WEEKLY_PRESETS.find(p => p.value === next);
            if (preset) {
              onChange({ ...preset.commitment });
              return;
            }
            onChange(
              next === "unspecified"
                ? { flexible: false }
                : next === "exact"
                  ? {
                      min: value.max ?? 10,
                      max: value.max ?? 10,
                      flexible: value.flexible
                    }
                  : {
                      min: value.min ?? 5,
                      max: value.max ?? 15,
                      flexible: value.flexible
                    }
            );
          }}
        >
          <option value="unspecified">Select Weekly Commitment</option>
          {WEEKLY_PRESETS.map(p => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
          <option value="exact">Custom Exact Hours</option>
          <option value="range">Custom Hour Range</option>
        </select>
      </Field>
      {mode === "exact" ? (
        <Field label="Hours per Week" required>
          <input
            type="number"
            min={1}
            max={168}
            step={1}
            required
            value={value.max ?? ""}
            onChange={e =>
              onChange({
                ...value,
                min: e.target.value === "" ? undefined : Number(e.target.value),
                max: e.target.value === "" ? undefined : Number(e.target.value)
              })
            }
          />
        </Field>
      ) : mode === "range" ? (
        <div className="form-row">
          <Field label="Minimum Weekly Hours" required>
            <input
              type="number"
              min={0}
              max={168}
              step={1}
              required
              value={value.min ?? ""}
              onChange={e =>
                onChange({
                  ...value,
                  min: e.target.value === "" ? undefined : Number(e.target.value)
                })
              }
            />
          </Field>
          <Field label="Maximum Weekly Hours" required>
            <input
              type="number"
              min={1}
              max={168}
              step={1}
              required
              value={value.max ?? ""}
              onChange={e =>
                onChange({
                  ...value,
                  max: e.target.value === "" ? undefined : Number(e.target.value)
                })
              }
            />
          </Field>
        </div>
      ) : null}
      {(mode === "exact" || mode === "range") && (
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={value.flexible}
            onChange={e => onChange({ ...value, flexible: e.target.checked })}
          />
          Flexible / Negotiable
        </label>
      )}
    </fieldset>
  );
}
export function RecruitmentFields({
  value,
  onChange
}: {
  value: Pick<Project, "recruitment" | "applicationAccess" | "recruitmentType" | "interestNeeds">;
  onChange: (value: Partial<Project>) => void;
}) {
  return (
    <div className="recruitment-settings-fields">
      <Field
        label="Recruitment Status"
        hint="To appear in public search, add an open role and set recruitment to open or interest-only. Closing recruitment hides the project from search while you and your team keep access."
      >
        <select
          value={value.recruitment}
          onChange={e => onChange({ recruitment: e.target.value as Project["recruitment"] })}
        >
          {RECRUITMENT_OPTIONS.map(([id, label]) => (
            <option value={id} key={id}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      {value.recruitment === "interest" && (
        <Field
          label="Collaboration Interests"
          hint="Private notes about interest messages for future roles."
        >
          <textarea
            rows={3}
            value={value.interestNeeds || ""}
            onChange={e => onChange({ interestNeeds: e.target.value })}
          />
        </Field>
      )}
      <div className="form-row">
        <Field label="Application Access">
          <select
            value={value.applicationAccess || "open-applications"}
            onChange={e =>
              onChange({
                applicationAccess: e.target.value as Project["applicationAccess"]
              })
            }
          >
            {APPLICATION_ACCESS.map(([id, label]) => (
              <option value={id} key={id}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Recruitment Type">
          <select
            value={value.recruitmentType || "fixed"}
            onChange={e =>
              onChange({
                recruitmentType: e.target.value as Project["recruitmentType"]
              })
            }
          >
            {RECRUITMENT_TYPES.map(([id, label]) => (
              <option value={id} key={id}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </div>
  );
}
