import { useState } from "react";
import { isDemoMode } from "../services/api";
import type { Project, WeeklyCommitment } from "../domain/models";
import {
  APPLICATION_ACCESS,
  DISCIPLINE_OPTIONS,
  RECRUITMENT_OPTIONS,
  RECRUITMENT_TYPES,
  STAGE_OPTIONS,
} from "../domain/collaboration";
import { enumLabel } from "../domain/labels";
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
}) {
  return (
    <MultiSelect
      label={label}
      name={name}
      error={error}
      hint={hint}
      required={required}
      options={
        includeLegacy
          ? [
              ...DISCIPLINE_OPTIONS,
              { value: "AI workflows", label: "AI Workflows", group: "Other" },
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
export function WeeklyEditor({
  value,
  onChange,
}: {
  value: WeeklyCommitment;
  onChange: (value: WeeklyCommitment) => void;
}) {
  const [mode, setMode] = useState(
    value.min === undefined
      ? !isDemoMode && !value.flexible
        ? "unspecified"
        : "flexible"
      : value.min === value.max
        ? "exact"
        : "range",
  );
  return (
    <fieldset className="weekly-editor">
      <legend>Weekly Commitment</legend>
      <Field label="Commitment Format">
        <select
          value={mode}
          onChange={(e) => {
            setMode(e.target.value);
            onChange(
              e.target.value === "unspecified"
                ? { flexible: false }
                : e.target.value === "flexible"
                  ? { flexible: true }
                  : e.target.value === "exact"
                    ? {
                        min: value.max ?? (isDemoMode ? 8 : undefined),
                        max: value.max ?? (isDemoMode ? 8 : undefined),
                        flexible: value.flexible,
                      }
                    : {
                        min: value.min ?? (isDemoMode ? 1 : undefined),
                        max: isDemoMode
                          ? Math.min(
                              168,
                              Math.max(value.max ?? 10, (value.min ?? 1) + 1),
                            )
                          : value.max,
                        flexible: value.flexible,
                      },
            );
          }}
        >
          {!isDemoMode && <option value="unspecified">Not Specified</option>}
          <option value="exact">Exact Hours</option>
          <option value="range">Custom Range</option>
          <option value="flexible">Flexible Only</option>
        </select>
      </Field>
      {mode === "exact" ? (
        <Field label="Hours per Week" required>
          <input
            type="number"
            min={0}
            max={168}
            step={1}
            required
            value={value.max ?? ""}
            onChange={(e) =>
              onChange({
                ...value,
                min: e.target.value === "" ? undefined : Number(e.target.value),
                max: e.target.value === "" ? undefined : Number(e.target.value),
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
              onChange={(e) =>
                onChange({
                  ...value,
                  min:
                    e.target.value === "" ? undefined : Number(e.target.value),
                })
              }
            />
          </Field>
          <Field label="Maximum Weekly Hours" required>
            <input
              type="number"
              min={0}
              max={168}
              step={1}
              required
              value={value.max ?? ""}
              onChange={(e) =>
                onChange({
                  ...value,
                  max:
                    e.target.value === "" ? undefined : Number(e.target.value),
                })
              }
            />
          </Field>
        </div>
      ) : null}
      {mode !== "flexible" && mode !== "unspecified" && (
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={value.flexible}
            onChange={(e) => onChange({ ...value, flexible: e.target.checked })}
          />
          Flexible / Negotiable
        </label>
      )}
    </fieldset>
  );
}
export function StageFields({
  value,
  onChange,
}: {
  value: Pick<Project, "stage" | "earlyAccess">;
  onChange: (value: Partial<Project>) => void;
}) {
  return (
    <div>
      <Field label="Development Stage">
        <select
          value={value.stage}
          onChange={(e) =>
            onChange({ stage: e.target.value as Project["stage"] })
          }
        >
          {![...STAGE_OPTIONS.map((o) => String(o[0]))].includes(
            value.stage,
          ) && <option value={value.stage}>{enumLabel(value.stage)}</option>}
          {STAGE_OPTIONS.map(([id, label]) => (
            <option value={id} key={id}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={!!value.earlyAccess}
          onChange={(e) => onChange({ earlyAccess: e.target.checked })}
        />
        Early Access
      </label>
    </div>
  );
}
export function RecruitmentFields({
  value,
  onChange,
}: {
  value: Pick<
    Project,
    "recruitment" | "applicationAccess" | "recruitmentType" | "interestNeeds"
  >;
  onChange: (value: Partial<Project>) => void;
}) {
  return (
    <div className="recruitment-settings-fields">
      <Field label="Recruitment Status" hint="Public discovery requires an available role and active recruitment or interest-only status. Closing recruitment keeps the project available to its owner and team.">
        <select
          value={value.recruitment}
          onChange={(e) =>
            onChange({ recruitment: e.target.value as Project["recruitment"] })
          }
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
            onChange={(e) => onChange({ interestNeeds: e.target.value })}
          />
        </Field>
      )}
      <div className="form-row">
        <Field label="Application Access">
          <select
            value={value.applicationAccess || "open-applications"}
            onChange={(e) =>
              onChange({
                applicationAccess: e.target
                  .value as Project["applicationAccess"],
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
            onChange={(e) =>
              onChange({
                recruitmentType: e.target.value as Project["recruitmentType"],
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
