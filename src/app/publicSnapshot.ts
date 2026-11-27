import type { ViewData } from "../domain/models";

/** Anonymous presentation only. This is never account, session or assurance evidence. */
export interface PublicSnapshot {
  version: 1;
  /** Public edge rendering origin, not a credential or authenticated endpoint. */
  apiBase?: string;
  location: string;
  data: ViewData;
  resources: { key: string; data: unknown }[];
}

export const PUBLIC_SNAPSHOT_ID = "foundry-public-snapshot";
export function emptyPublicView(): ViewData {
  return {
    schemaVersion: 6,
    revision: 0,
    profiles: [],
    projects: [],
    roles: [],
    applications: [],
    expressionsOfInterest: [],
    savedSearches: [],
    invitations: [],
    offers: [],
    memberships: [],
    updates: [],
    milestones: [],
    saved: [],
    notifications: [],
    media: [],
    reports: [],
    blockedPeople: [],
    session: { profileId: null },
  };
}
export function publicResourceKey(key: string): boolean {
  return /^(?:catalog:|data:(?:home|project|person|options):|course(?:s:false:|-overview:|-read-overview:|-lesson:|-completions:|-reviews:|-history:|-linked-records:)|profile-portfolio:|learning:(?:resources|sessions):|record:(?:resources|sessions):|market-(?:search|product|store):|portfolio:|news:|policy:|pricing$|blog-(?:index$|post:|author:)|help-(?:index$|article:))/.test(
    key
  );
}

export function readPublicSnapshot(): PublicSnapshot | undefined {
  if (typeof document === "undefined") return;
  const element = document.getElementById(PUBLIC_SNAPSHOT_ID);
  if (!element) return;
  element.remove();
  try {
    const value: unknown = JSON.parse(element.textContent || "null");
    if (!value || typeof value !== "object") return;
    const snapshot = value as PublicSnapshot;
    if (
      snapshot.version !== 1 ||
      snapshot.location !== location.pathname + location.search ||
      !snapshot.data ||
      snapshot.data.session?.profileId !== null ||
      !Array.isArray(snapshot.resources) ||
      snapshot.resources.length > 80 ||
      snapshot.resources.some(
        entry => !entry || typeof entry.key !== "string" || !publicResourceKey(entry.key)
      )
    )
      return;
    return snapshot;
  } catch {
    return;
  }
}
