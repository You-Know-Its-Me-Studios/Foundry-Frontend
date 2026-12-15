import { Fragment } from "react";
import { Link } from "./ApplicationNavigation";
import { usePerson } from "../app/state";
import { useViewerTimeZone } from "./ui";
import { enumLabel } from "../domain/labels";
import { weeklyLabel, type WeeklyCommitment } from "../domain/collaboration";
import type { CompensationKind } from "../domain/models";
import type { WorkingWindow } from "../domain/working-time";
import {
  coveredHours,
  hoursLabel,
  sharedCompensation,
  sharedHours,
  weeklyFit
} from "../domain/overlap";
import styles from "./OverlapBar.module.css";

type Side = {
  window?: WorkingWindow;
  weekly: { weeklyCommitment?: WeeklyCommitment; hours: number };
  compensation: CompensationKind[];
};
const AXIS = [
  [0, "12 AM"],
  [6, "6 AM"],
  [12, "12 PM"],
  [18, "6 PM"]
] as const;

/** Plain arithmetic on what both sides stated: shared daily hours, weekly range and compensation. */
export function OverlapBar({
  other,
  otherLabel,
  otherId,
  mode
}: {
  other: Side;
  /** How the other side is named in sentences, such as "the project owner" or "Ada". */
  otherLabel: string;
  otherId?: string;
  /** A role offers compensation; a person is open to it. */
  mode: "role" | "person";
}) {
  const viewer = usePerson(),
    clientZone = useViewerTimeZone();
  if (viewer && otherId && viewer.id === otherId) return null;
  const zone =
    viewer?.workingWindow?.timeZone ||
    clientZone ||
    Intl.DateTimeFormat().resolvedOptions().timeZone;
  let mine: boolean[] | undefined, theirs: boolean[] | undefined, shared: number | undefined;
  try {
    theirs = other.window ? coveredHours(other.window, zone) : undefined;
    mine = viewer?.workingWindow ? coveredHours(viewer.workingWindow, zone) : undefined;
    shared =
      viewer?.workingWindow && other.window
        ? sharedHours(viewer.workingWindow, other.window)
        : undefined;
  } catch {
    theirs = mine = shared = undefined;
  }
  const hoursFact = !other.window
    ? `${capitalize(otherLabel)} has not shared working hours.`
    : !viewer
      ? `Sign in to compare ${otherLabel}'s hours with yours.`
      : !viewer.workingWindow
        ? undefined
        : shared
          ? `${capitalize(hoursLabel(shared))} a day overlap with ${otherLabel}, shown in your time zone.`
          : `Your working hours and ${otherLabel}'s do not overlap.`;
  const weekly = viewer ? weeklyFit(viewer, other.weekly) : "unknown";
  const weeklyFact = !viewer
    ? `${capitalize(otherLabel)} works ${weeklyLabel(other.weekly).toLowerCase()}.`
    : weekly === "unknown"
      ? "Both sides haven't listed weekly hours yet."
      : `Weekly hours ${weekly === "match" ? "match" : "differ"}: you offer ${weeklyLabel(viewer).toLowerCase()}, ${mode === "role" ? "the role asks for" : `${otherLabel} offers`} ${weeklyLabel(other.weekly).toLowerCase()}.`;
  const common = viewer
    ? mode === "role"
      ? sharedCompensation(other.compensation, viewer.compensationPreferences || [])
      : sharedCompensation(viewer.compensationPreferences || [], other.compensation)
    : [];
  const compensationFact = !viewer
    ? undefined
    : !other.compensation.length
      ? mode === "role"
        ? "This role does not list compensation types."
        : `${capitalize(otherLabel)} has not listed compensation preferences.`
      : common.length
        ? mode === "role"
          ? `Open to ${common.map(enumLabel).join(", ")}: matches your preferences.`
          : `You are both open to ${common.map(enumLabel).join(", ")}.`
        : mode === "role"
          ? "None of this role's compensation types are in your preferences."
          : "No compensation type in common yet.";
  // Hide empty overlap boilerplate when neither side has shared schedule, weekly hours, or matching compensation.
  if (!theirs && weekly === "unknown" && !common.length) return null;

  const zoneName =
    new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "short" })
      .formatToParts(new Date())
      .find(part => part.type === "timeZoneName")?.value || zone;
  return (
    <section
      className={`detail-section role-section-card ${styles.overlap}`}
      aria-labelledby="overlap-heading"
    >
      <h2 id="overlap-heading">Working Overlap</h2>
      {theirs && (
        <div className={styles.chart}>
          {(
            [
              ["You", mine],
              [capitalize(otherLabel), theirs]
            ] as const
          ).map(([label, cells]) => (
            <Fragment key={label}>
              <span className={styles.rowLabel}>{label}</span>
              <div className={styles.cells} aria-hidden="true">
                {Array.from({ length: 24 }, (_, hour) => (
                  <span
                    key={hour}
                    className={
                      cells?.[hour]
                        ? mine?.[hour] && theirs?.[hour]
                          ? styles.shared
                          : styles.on
                        : undefined
                    }
                  />
                ))}
              </div>
            </Fragment>
          ))}
          <span aria-hidden="true" />
          <div className={styles.axis} aria-hidden="true">
            {AXIS.map(([hour, label]) => (
              <span key={hour} style={{ left: `${(hour / 24) * 100}%` }}>
                {label}
              </span>
            ))}
          </div>
          <p className={styles.zone}>Hours shown in {zoneName}</p>
        </div>
      )}
      <ul className={styles.facts}>
        {hoursFact && <li>{hoursFact}</li>}
        {viewer && !viewer.workingWindow && other.window && (
          <li>
            <Link to="/workspace/settings">Add your working hours</Link> to see where they overlap.
          </li>
        )}
        <li>{weeklyFact}</li>
        {compensationFact && <li>{compensationFact}</li>}
      </ul>
    </section>
  );
}
const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
