import { SOFTWARE_ARTWORK } from "./project-artwork";
import {
  ServiceError,
  type DomainData,
  type Profile,
  type WeeklyCommitment
} from "../domain/models";
import type { OpennessKind } from "../domain/labels";
type LegacyProfile = Omit<Profile, "aiWorkflow"> & {
  aiWorkflow: string[] | string | undefined;
  interests?: Profile["legacyInterests"];
  opennessMatch?: unknown;
};
type LegacyDomain = Omit<DomainData, "profiles"> & {
  profiles: LegacyProfile[];
  follows?: unknown;
};
export const DATA_SCHEMA_VERSION = 6;
export const legacyOpenness = (values: string[] = []) =>
  Array.from(
    new Set(
      values
        .map(
          value =>
            (
              ({
                cash: "paid-work",
                "revenue share": "revenue-share",
                "profit share": "profit-share",
                equity: "equity-ownership",
                unpaid: "hobby-collaboration",
                "skill exchange": "skill-exchange"
              }) as Record<string, OpennessKind>
            )[value]
        )
        .filter(Boolean)
    )
  ).map(kind => ({ kind }));
export function emptyProfessionalProfile(): Pick<
  Profile,
  | "technologyExperience"
  | "professionalExperience"
  | "shippedWork"
  | "education"
  | "openness"
  | "projectInterests"
> {
  return {
    technologyExperience: [],
    professionalExperience: [],
    shippedWork: [],
    education: [],
    openness: [],
    projectInterests: []
  };
}
/** Additive v1 → v2 migration. Unknown and user-created fields/records are retained. */
export function migrateDomain(raw: unknown): DomainData {
  if (!raw || typeof raw !== "object")
    throw new ServiceError(
      "STORAGE",
      "Saved demo data is unreadable. Use Preview to restore the sample deliberately."
    );
  const d = structuredClone(raw) as LegacyDomain;
  if (![1, 2, 3, 4, 5, 6].includes(d.schemaVersion))
    throw new ServiceError(
      "STORAGE",
      "This saved demo uses an unsupported data version. Reset it from Preview only if you want to remove those changes."
    );
  delete d.follows;
  d.notifications = (d.notifications || []).filter(
    item =>
      !(
        item.kind === "updates" &&
        /^\/projects\/[^/?#]+(?:#updates)?$/.test(item.href || "") &&
        !item.id?.startsWith("market:")
      )
  );
  d.expressionsOfInterest ??= [];
  d.savedSearches ??= [];
  const migrateHours = (record: { hours: number; weeklyCommitment?: WeeklyCommitment }) => {
    record.weeklyCommitment ??= { min: 0, max: record.hours, flexible: false };
  };
  for (const p of d.projects || []) {
    p.applicationAccess ??= "open-applications";
    p.recruitmentType ??= "fixed";
    p.earlyAccess ??= false;
    migrateHours(p.terms);
    for (const t of p.termsHistory || []) migrateHours(t.terms);
    const art = SOFTWARE_ARTWORK[p.id];
    if (
      d.schemaVersion < 3 &&
      art &&
      p.category === "software" &&
      ["threadline", "relay", "software"].includes(p.preview) &&
      ["/media/threadline.webp", "/media/relay.webp", "/media/software.webp"].includes(p.cover)
    ) {
      p.cover = art.cover;
      p.coverAlt = art.alt;
      p.preview = "product";
    }
    if (!Array.isArray(p.categories)) {
      p.categories = p.category === "game" ? ["games"] : [];
      if (p.category) p.legacyCategory = p.category;
    }
  }
  for (const p of d.profiles || []) {
    if (!Array.isArray(p.aiWorkflow))
      p.aiWorkflow =
        typeof p.aiWorkflow === "string" && p.aiWorkflow.trim() ? [p.aiWorkflow.trim()] : [];
    migrateHours(p);
    const missingOpenness = !Array.isArray(p.openness);
    const defaults = emptyProfessionalProfile();
    for (const key of Object.keys(defaults) as (keyof typeof defaults)[])
      if (p[key] === undefined) Object.assign(p, { [key]: defaults[key] });
    if (!p.legacyInterests && Array.isArray(p.interests)) {
      p.legacyInterests = [...p.interests];
      if (p.interests.includes("game") && !p.projectInterests.length)
        p.projectInterests = ["games"];
    }
    if (missingOpenness) p.openness = legacyOpenness(p.compensationPreferences);
  }
  for (const r of d.roles || []) {
    r.opportunities ??= [];
    r.disciplines ??= r.discipline ? [r.discipline] : [];
    migrateHours(r.terms);
  }
  for (const o of d.offers || [])
    for (const revision of o.revisions || []) {
      revision.opportunities ??= [];
      migrateHours(revision.terms);
    }
  // v5 removes matching rules while retaining each selected arrangement.
  for (const p of d.profiles || []) {
    p.openness = Array.from(new Set((p.openness || []).map(item => item.kind))).map(kind => ({
      kind
    }));
    delete p.opennessMatch;
  }
  for (const saved of d.savedSearches || []) {
    const query = new URLSearchParams(saved.query);
    query.delete("opennessMode");
    saved.query = query.toString();
  }
  d.schemaVersion = DATA_SCHEMA_VERSION;
  return d as DomainData;
}
