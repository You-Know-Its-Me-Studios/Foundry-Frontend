import { sessionTypeFromEntry } from "../../domain/learning";
import type { CommunityKind } from "../../domain/expansion";
import type { FieldDefinition } from "../../components/CommunityFields";
import { label } from "../../components/ExpansionUI";
import type { Profile, Project } from "../../domain/models";

export function stateKindFromEntry(params: URLSearchParams) {
  const kind = params.get("sessionType") || params.get("kind");
  return kind === "challenge" ? kind : sessionTypeFromEntry(kind);
}

export function textValue(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function inputValue(value: unknown): string | number {
  return typeof value === "string" || typeof value === "number" ? value : "";
}

export function stringValues(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export function arrayValues(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function moneyValue(value: unknown): { amount: number; currency: string } | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const amount = Reflect.get(value, "amount");
  const currency = Reflect.get(value, "currency");
  return typeof amount === "number" && typeof currency === "string"
    ? { amount, currency }
    : undefined;
}

export function isPublicationRequired(
  kind: CommunityKind,
  challenge: boolean,
  form: Record<string, unknown> | undefined,
  key: string
): boolean {
  if (challenge) return form?.access === "paid" && ["price", "files"].includes(key);
  if (kind !== "resources") return false;
  if (key === "contents" || (key === "access" && form?.access === "plus")) return true;
  if (form?.format === "video" && ["sources", "files"].includes(key))
    return key === "sources"
      ? !arrayValues(form?.files).length
      : !arrayValues(form?.sources).length;
  if (form?.kind === "example") {
    if (arrayValues(form?.objectives).length && ["objectives", "deliverables"].includes(key))
      return true;
    if (
      !arrayValues(form?.objectives).length &&
      form?.problem &&
      ["problem", "approach", "humanDecisions", "failures", "verification", "outcome"].includes(key)
    )
      return true;
  }
  return form?.access === "paid" && key === "price";
}

export function filterVisibleFields(
  definitions: FieldDefinition[],
  kind: CommunityKind,
  challenge: boolean,
  form: Record<string, unknown> | undefined
): FieldDefinition[] {
  return definitions.filter(f => {
    if (challenge && ["price", "taxCode"].includes(f.key)) return form?.access === "paid";
    {
      if (kind === "alerts") return false;
      if (kind === "references" && f.key === "subjectId") return false;
      if (kind === "engagements") {
        if (f.key === "offerRevision" || f.key === "buyerId") return false;
        if (["projectId", "sellerId"].includes(f.key)) return false;
      }
    }
    if (kind === "resources") {
      if (f.key === "kind") return false;
      if (f.group === "Practice") return form?.kind === "example";
      if (f.group === "Breakdown") return form?.kind === "example";
      if (f.key === "price" || f.key === "taxCode") return form?.access === "paid";
      if (f.key === "plusIncluded") return form?.access !== "free" && !!form?.plusIncluded;
    }
    if (kind === "rolePlans" && f.group === "Mentoring" && f.key !== "mentoring")
      return !!form?.mentoring;
    return true;
  });
}

export function buildInitialNewForm({
  kind,
  challenge,
  definitions,
  params,
  personId,
  personPortfolio,
  projects
}: {
  kind: CommunityKind;
  challenge: boolean;
  definitions: FieldDefinition[];
  params: URLSearchParams;
  personId: string;
  personPortfolio: Profile["portfolio"];
  projects: Project[];
}): Record<string, unknown> {
  const initial: Record<string, unknown> = {
    title: "",
    summary: "",
    visibility: kind === "engagements" ? "private" : "public"
  };
  for (const f of definitions) if (f.type === "select") initial[f.key] = f.options?.[0];
  for (const key of [
    "projectId",
    "roleId",
    "milestoneId",
    "offerId",
    "resourceId",
    "sessionId",
    "sellerId",
    "buyerId",
    "targetId"
  ])
    if (!challenge && params.get(key) && !(kind === "products" && key === "projectId"))
      initial[key] = params.get(key);
  if (params.get("kind")) initial.kind = params.get("kind");
  if (
    kind === "campaigns" &&
    ["project", "product", "portfolio"].includes(params.get("targetKind") || "")
  )
    initial.targetKind = params.get("targetKind");
  if (params.get("offerRevision")) initial.offerRevision = Number(params.get("offerRevision"));
  if (params.get("inventoryId")) initial.inventoryId = params.get("inventoryId");
  if (kind === "alerts" && params.has("query")) initial.query = params.get("query");
  if (kind === "alerts")
    Object.assign(initial, {
      visibility: "private",
      title: params.get("title") || `${initial.kind === "people" ? "Creator" : "Project"} Search`,
      summary: "New matches for the selected discovery filters.",
      enabled: true
    });
  if (kind === "contributions") initial.memberId = personId;
  if (kind === "engagements") initial.buyerId ||= personId;
  if (kind === "sessions") {
    if (stateKindFromEntry(params) === "challenge")
      Object.assign(initial, {
        kind: "challenge",
        access: "free",
        price: { amount: 0, currency: "usd" },
        files: []
      });
    else
      Object.assign(initial, {
        capacity: 20,
        kind: sessionTypeFromEntry(stateKindFromEntry(params))
      });
  }
  if (kind === "references" && initial.projectId)
    initial.subjectId = projects.find(p => p.id === initial.projectId)?.ownerId;
  const source = personPortfolio.find(p => p.id === params.get("portfolioId"));
  if (source && kind === "resources") {
    Object.assign(initial, {
      kind: "example",
      title: source.title,
      summary: source.description,
      aiInvolvement: source.aiContribution || "",
      humanDecisions: source.humanContribution || "",
      verification: source.review || "",
      visibility: "private"
    });
  }
  return initial;
}

export function formatFieldErrorTitle(
  path: string,
  definitions: FieldDefinition[],
  challenge: boolean
): string {
  const [key, index, child] = path.split("."),
    definition = definitions.find(field => field.key === key);
  if (key === "thumbnailMediaId") return "Resource Thumbnail";
  if (key === "files" && index !== undefined) {
    const childLabel = child
      ? ` · ${{ mediaId: "File", version: "Version", notes: "Release Notes", createdAt: "Upload Details" }[child] || "Details"}`
      : "";
    return `File Versions · File ${Number(index) + 1}${childLabel}`;
  }
  const groupLabel =
    definition?.group ||
    (key === "title" || key === "summary"
      ? challenge
        ? "Challenge Details"
        : "Resource Details"
      : "Requirements");
  const fieldLabel =
    definition?.label ||
    ({ title: "Title", summary: "Summary" } as Record<string, string>)[key] ||
    label(key);
  return `${groupLabel} · ${fieldLabel}`;
}
