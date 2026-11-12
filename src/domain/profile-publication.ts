// Keep this contract aligned in the separate frontend/backend repositories.
import type { Profile } from "./models";
export const PROFILE_RULES = {
  name: { min: 2, max: 80 },
  headline: { min: 3, max: 200 },
  bio: { min: 20, max: 12000 },
} as const;
export const PROFILE_FIELD_LABELS: Record<string, string> = {
  name: "Display Name",
  handle: "Handle",
  headline: "Headline",
  bio: "Bio",
  disciplines: "Disciplines",
  portfolio: "Work Samples",
};
export function textIssue(
  value: string,
  min: number,
  max: number,
  label: string,
  required = true,
): string | undefined {
  if (value.length > max)
    return `${label} must be no more than ${max.toLocaleString("en-US")} characters.`;
  if (!value.trim()) return required ? `${label} is required.` : undefined;
  if (required && value.trim().length < min)
    return `${label} must be at least ${min} characters.`;
  return undefined;
}
export function profileIssues(
  profile: Pick<
    Profile,
    "name" | "handle" | "headline" | "bio" | "disciplines" | "portfolio"
  >,
  publication: boolean,
): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const key of ["name", "headline", "bio"] as const) {
    const rule = PROFILE_RULES[key],
      issue = textIssue(
        profile[key],
        rule.min,
        rule.max,
        PROFILE_FIELD_LABELS[key],
        key === "name" || publication,
      );
    if (issue) fields[key] = issue;
  }
  if (!profile.handle.trim()) fields.handle = "Handle is required.";
  else if (!/^[a-z0-9_]{3,30}$/.test(profile.handle))
    fields.handle =
      "Use 3–30 lowercase letters, numbers or underscores for your handle.";
  if (publication && !profile.disciplines.length && !profile.portfolio.length)
    fields.disciplines =
      "Choose at least one discipline or add a work sample before publishing.";
  return fields;
}
export function needsPublicationRequirements(
  previous: Pick<Profile, "visibility" | "profileSetupVersion">,
  next: Pick<Profile, "visibility">,
) {
  return (
    previous.profileSetupVersion === 2 &&
    previous.visibility === "private" &&
    next.visibility !== "private"
  );
}
