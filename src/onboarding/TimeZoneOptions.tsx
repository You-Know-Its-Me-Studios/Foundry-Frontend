import { Fragment, useMemo } from "react";
import {
  profileTimeZones,
  profileTimeZoneLabel,
} from "../domain/profile-timezone";

const regions = [
  "Americas",
  "Europe",
  "Africa",
  "Asia",
  "Australia & Pacific",
  "UTC & Other Regions",
] as const;
const commonChoices = [
  ["America/New_York", "Eastern Time"],
  ["America/Chicago", "Central Time"],
  ["America/Denver", "Mountain Time"],
  ["America/Los_Angeles", "Pacific Time"],
  ["America/Phoenix", "Arizona Time"],
  ["America/Anchorage", "Alaska Time"],
  ["Pacific/Honolulu", "Hawaii Time"],
  ["America/Mexico_City", "Mexico City Time"],
  ["America/Sao_Paulo", "São Paulo Time"],
  ["Europe/London", "United Kingdom Time"],
  ["Europe/Paris", "Central European Time"],
  ["Africa/Johannesburg", "South Africa Time"],
  ["Africa/Lagos", "West Africa Time"],
  ["Africa/Nairobi", "East Africa Time"],
  ["Asia/Dubai", "Gulf Time"],
  ["Asia/Kolkata", "India Time"],
  ["Asia/Singapore", "Singapore Time"],
  ["Asia/Tokyo", "Japan Time"],
  ["Australia/Perth", "Perth Time"],
  ["Australia/Sydney", "Sydney Time"],
  ["Pacific/Auckland", "New Zealand Time"],
  ["UTC", "Coordinated Universal Time"],
] as const;

// Both sections use the same IANA values, independent of their display labels.
const common = commonChoices.map(([zone, label]) => ({ zone, label }));
function regionOf(zone: string): (typeof regions)[number] {
  if (zone.startsWith("America/")) return "Americas";
  if (zone.startsWith("Europe/")) return "Europe";
  if (zone.startsWith("Africa/")) return "Africa";
  if (zone.startsWith("Asia/")) return "Asia";
  if (/^(?:Australia|Pacific)\//.test(zone)) return "Australia & Pacific";
  return "UTC & Other Regions";
}

/** Native options retain the select's existing keyboard and type-ahead behavior. */
export function TimeZoneOptions({ value }: { value?: string }) {
  const sections = useMemo(() => {
    const at = new Date();
    const friendly = new Map<string, string>(
      common.map(({ zone, label }) => [zone, label]),
    );
    const all = [
      ...new Set([
        ...profileTimeZones,
        ...common.map((choice) => choice.zone),
        ...(value && profileTimeZoneLabel(value, at) ? [value] : []),
      ]),
    ];
    const choices = [
      {
        id: "common",
        title: "Common Time Zones",
        options: common.map(({ zone, label }) => ({
          zone,
          label: `${label} — ${profileTimeZoneLabel(zone, at)}`,
        })),
      },
      // Canonical-first labels also make native type-ahead recognize IANA IDs.
      {
        id: "all",
        title: "All Time Zones",
        options: all.map((zone) => ({
          zone,
          label: `${profileTimeZoneLabel(zone, at)}${friendly.has(zone) ? ` — ${friendly.get(zone)}` : ""}`,
        })),
      },
    ];
    return choices.map((section) => ({
      ...section,
      groups: regions
        .map((region) => ({
          region,
          options: section.options
            .filter((option) => regionOf(option.zone) === region)
            .sort((a, b) => a.label.localeCompare(b.label, "en-US")),
        }))
        .filter((group) => group.options.length),
    }));
  }, [value]);
  return (
    <>
      <option value="">Not Set</option>
      {sections.map((section) => (
        <Fragment key={section.id}>
          <hr className="timezone-divider" aria-hidden="true" />
          <option
            className="timezone-section"
            value={`__${section.id}`}
            disabled
          >
            {section.title}
          </option>
          {section.groups.map((group, index) => (
            <Fragment key={group.region}>
              <optgroup label={group.region}>
                {group.options.map((option) => (
                  <option key={option.zone} value={option.zone}>
                    {option.label}
                  </option>
                ))}
              </optgroup>
              {index < section.groups.length - 1 && (
                <hr className="timezone-divider" aria-hidden="true" />
              )}
            </Fragment>
          ))}
        </Fragment>
      ))}
    </>
  );
}
