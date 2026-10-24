import type { OpennessKind, ProjectCategory } from "./labels";
import { OPENNESS_OPTIONS, PROFICIENCIES, PROJECT_CATEGORIES } from "./labels";
import {
  ServiceError,
  type Compensation,
  type Opportunity,
  type Profile,
} from "./models";
import { safeUrl } from "./validation";
export function validateCategories(values: ProjectCategory[]) {
  if (
    !Array.isArray(values) ||
    new Set(values).size !== values.length ||
    values.some((x) => !PROJECT_CATEGORIES.some(([id]) => id === x))
  )
    throw new ServiceError(
      "VALIDATION",
      "Choose valid, distinct project categories.",
    );
}
export function validateProfessionalProfile(p: Profile) {
  validateCategories(p.projectInterests);
  const errors: Record<string, string> = {};
  const require = (value: string | undefined, key: string, label: string) => {
    if (!value?.trim()) errors[key] = `${label} is required.`;
  };
  const date = (value: string | undefined, key: string) => {
    if (!value || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value))
      errors[key] = "Use a valid month and year.";
  };
  const link = (value: string | undefined, key: string) => {
    if (value && !safeUrl(value))
      errors[key] = "Use an HTTP(S) or local demonstration link.";
  };
  const unique = (records: { id: string }[], section: string) => {
    if (new Set(records.map((r) => r.id)).size !== records.length)
      errors[section] = "Each record needs a distinct identifier.";
  };
  for (const [section, records] of [
    ["technologyExperience", p.technologyExperience],
    ["professionalExperience", p.professionalExperience],
    ["shippedWork", p.shippedWork],
    ["education", p.education],
    ["portfolio", p.portfolio],
  ] as const)
    unique(records, section);
  p.technologyExperience.forEach((t, i) => {
    const key = `technology-${i + 1}`;
    require(t.name, key, "Tool or technology");
    date(t.startedAt, key + "-date");
    if (t.startedAt > new Date().toISOString().slice(0, 7))
      errors[key + "-date"] = "The starting month cannot be in the future.";
    if (
      t.activeMonths !== undefined &&
      (!Number.isInteger(t.activeMonths) ||
        t.activeMonths < 0 ||
        t.activeMonths > 600)
    )
      errors[key + "-months"] = "Active usage must be 0–600 whole months.";
    if (!PROFICIENCIES.some(([id]) => id === t.proficiency))
      errors[key + "-level"] = "Select a self-assessed proficiency.";
    require(t.purpose, key + "-purpose", "Usage context");
    if (
      t.portfolioIds.some((id) => !p.portfolio.some((item) => item.id === id))
    )
      errors[key + "-examples"] = "Choose examples from the current portfolio.";
  });
  p.professionalExperience.forEach((x, i) => {
    const key = `experience-${i + 1}`;
    require(x.role, key, "Role");
    require(x.organization, key +
      "-organization", "Organization or independent work");
    date(x.startDate, key + "-start");
    if (!x.current) date(x.endDate, key + "-end");
    if (x.current && x.endDate)
      errors[key + "-end"] = "A current position cannot have an end date.";
    if (x.endDate && x.endDate < x.startDate)
      errors[key + "-end"] = "End date must be after the start date.";
    require(x.responsibilities, key + "-responsibilities", "Responsibilities");
    require(x.accomplishments, key +
      "-accomplishments", "Specific contributions");
    link(x.url, key + "-url");
  });
  p.shippedWork.forEach((x, i) => {
    const key = `release-${i + 1}`;
    require(x.title, key, "Release title");
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(x.releasedAt) ||
      Number.isNaN(new Date(x.releasedAt).valueOf()) ||
      x.releasedAt > new Date().toISOString().slice(0, 10)
    )
      errors[key + "-date"] =
        "Use an actual release date, no later than today.";
    require(x.platforms, key + "-platforms", "Release platforms");
    require(x.url, key + "-url", "Release or demonstration link");
    link(x.url, key + "-url");
    require(x.role, key + "-role", "Your role");
    require(x.contribution, key + "-contribution", x.collaboration === "team"
      ? "Your contribution to the team release"
      : "Your contribution");
  });
  p.education.forEach((x, i) => {
    const key = `education-${i + 1}`;
    require(x.title, key, "Education or training title");
    require(x.provider, key +
      "-provider", "Institution, provider or independent study");
    date(x.startDate, key + "-start");
    if (x.endDate) {
      date(x.endDate, key + "-end");
      if (x.endDate < x.startDate)
        errors[key + "-end"] = "End date must be after the start date.";
    }
    link(x.url, key + "-url");
  });
  p.portfolio.forEach((x, i) => {
    require(x.title, `portfolio-${i + 1}`, "Portfolio title");
    require(x.description, `portfolio-${i + 1}-description`, "Portfolio description");
    link(x.url, `portfolio-${i + 1}-url`);
  });
  if (
    new Set(p.openness.map((x) => x.kind)).size !== p.openness.length ||
    p.openness.some((x) => !OPENNESS_OPTIONS.some(([id]) => id === x.kind))
  )
    errors.openness = "Select distinct collaboration preferences.";
  if (p.openness.some((x) => x.conditions.length > 300))
    errors.conditions = "Keep preference conditions to 300 characters.";
  if (Object.keys(errors).length)
    throw new ServiceError(
      "VALIDATION",
      "Review your profile records.",
      errors,
    );
}
export function matchesOpenness(
  p: Pick<Profile, "openness" | "opennessMatch">,
  selected: OpennessKind[] = [],
  mode: "any" | "all" = "any",
) {
  if (!selected.length) return true;
  if (p.opennessMatch === "all")
    return (
      p.openness.length > 0 &&
      p.openness.every((x) => selected.includes(x.kind))
    );
  return mode === "all"
    ? selected.every((x) => p.openness.some((p) => p.kind === x))
    : selected.some((x) => p.openness.some((p) => p.kind === x));
}
export { validateOpportunities } from "./opportunities";
