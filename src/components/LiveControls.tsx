import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "@phosphor-icons/react";
import { useSearchParams } from "react-router-dom";
import { isDemoMode } from "../services/api";
import { Modal, Field } from "./ui";
import {
  enumLabel,
  PROJECT_CATEGORIES,
  OPENNESS_OPTIONS,
} from "../domain/labels";
import {
  COMMITMENT_OPTIONS,
  STAGE_OPTIONS,
  RECRUITMENT_OPTIONS,
} from "../domain/collaboration";
import {
  localClock,
  timezoneOffset,
  utcWindow,
  type WorkingWindow,
} from "../domain/working-time";

export function FilterPanel({
  children,
  open,
  onClose,
}: {
  children: ReactNode;
  open: boolean;
  onClose: () => void;
}) {
  const [mobile, setMobile] = useState(
    () => matchMedia("(max-width:900px)").matches,
  );
  useEffect(() => {
    const q = matchMedia("(max-width:900px)");
    const change = () => setMobile(q.matches);
    q.addEventListener("change", change);
    return () => q.removeEventListener("change", change);
  }, []);
  if (isDemoMode)
    return (
      <aside className={`filters ${open ? "show" : ""}`} id="discovery-filters">
        {children}
      </aside>
    );
  if (!mobile)
    return (
      <aside className="filters" id="discovery-filters">
        {children}
      </aside>
    );
  return open ? (
    <Modal title="Filters" onClose={onClose}>
      <div className="live-filter-content" id="discovery-filters">
        {children}
      </div>
    </Modal>
  ) : null;
}
const optionLabels = new Map<string, string>([
  ...PROJECT_CATEGORIES,
  ...OPENNESS_OPTIONS.map(([a, b]) => [a, b] as const),
  ...STAGE_OPTIONS,
  ...RECRUITMENT_OPTIONS,
  ...COMMITMENT_OPTIONS.map((o) => [o.value, o.label] as const),
]);
export function searchSummary(
  query: string,
): { key: string; value: string; label: string }[] {
  return [...new URLSearchParams(query)]
    .filter(
      ([key]) =>
        ![
          "sort",
          "page",
          "workingStart",
          "workingEnd",
          "workingTimezone",
          "overlap",
        ].includes(key),
    )
    .flatMap(([key, values]) =>
      values
        .split(",")
        .filter(Boolean)
        .map((value) => ({
          key,
          value,
          label: optionLabels.get(value) || enumLabel(value),
        })),
    )
    .concat(
      new URLSearchParams(query).has("overlap")
        ? [
            {
              key: "overlap",
              value: "",
              label: `${new URLSearchParams(query).get("overlap")}+ Hours Overlap · ${new URLSearchParams(query).get("workingStart") || "14:00"}–${new URLSearchParams(query).get("workingEnd") || "18:00"} ${new URLSearchParams(query).get("workingTimezone") || "UTC"}`,
            },
          ]
        : [],
    );
}
export function ActiveFilters() {
  const [params, setParams] = useSearchParams();
  const values = searchSummary(params.toString());
  const host = useRef<HTMLDivElement>(null);
  if (!values.length) return null;
  return (
    <div className="live-active-filters" ref={host} aria-label="Active Filters">
      {values.map(({ key, value, label }) => (
        <button
          key={`${key}:${value}`}
          type="button"
          aria-label={`Remove Filter ${label}`}
          onClick={() => {
            const next = new URLSearchParams(params);
            if (key === "overlap")
              [
                "overlap",
                "workingStart",
                "workingEnd",
                "workingTimezone",
              ].forEach((k) => next.delete(k));
            else {
              const left = (next.get(key) || "")
                .split(",")
                .filter((v) => v !== value);
              if (left.length) next.set(key, left.join(","));
              else next.delete(key);
            }
            next.delete("page");
            setParams(next);
            requestAnimationFrame(() => {
              const nextButton =
                host.current?.querySelector<HTMLButtonElement>("button");
              if (nextButton) nextButton.focus();
              else
                document
                  .querySelector<HTMLInputElement>(".discovery-toolbar input")
                  ?.focus();
            });
          }}
        >
          {label}
          <X size={13} />
        </button>
      ))}
    </div>
  );
}
export function WorkingWindowFields({
  value,
  onChange,
}: {
  value: WorkingWindow;
  onChange: (next: WorkingWindow) => void;
}) {
  const error = (() => {
    try {
      utcWindow(value);
      return "";
    } catch (e) {
      return (e as Error).message;
    }
  })();
  return (
    <fieldset className="working-window">
      <legend>Working Window</legend>
      <Field
        label="Timezone"
        hint="Use a timezone such as America/New_York or UTC+01:00."
      >
        <input
          list="foundry-timezones"
          value={value.timeZone}
          onChange={(e) => onChange({ ...value, timeZone: e.target.value })}
        />
      </Field>
      <datalist id="foundry-timezones">
        {[
          "UTC",
          "America/New_York",
          "America/Chicago",
          "America/Denver",
          "America/Los_Angeles",
          "Europe/London",
          "Europe/Berlin",
          "Asia/Kolkata",
          "Asia/Tokyo",
          "Australia/Sydney",
        ].map((z) => (
          <option key={z} value={z} />
        ))}
      </datalist>
      <div className="form-row">
        <Field label="Start Time">
          <input
            type="time"
            value={value.start}
            onChange={(e) => onChange({ ...value, start: e.target.value })}
          />
        </Field>
        <Field label="End Time">
          <input
            type="time"
            value={value.end}
            onChange={(e) => onChange({ ...value, end: e.target.value })}
          />
        </Field>
      </div>
      {error && (
        <p className="small" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
export function profileWorkingWindow(profile: {
  timezone: string;
  overlapStart: number;
  overlapEnd: number;
  workingWindow?: WorkingWindow;
}): WorkingWindow {
  if (profile.workingWindow) return profile.workingWindow;
  let timeZone = profile.timezone;
  try {
    timezoneOffset(timeZone);
  } catch {
    timeZone = "UTC";
  }
  return {
    timeZone,
    start: localClock(profile.overlapStart, timeZone),
    end: localClock(profile.overlapEnd, timeZone),
  };
}
