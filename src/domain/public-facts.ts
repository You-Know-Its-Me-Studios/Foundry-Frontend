/** Facts a public detail page shows, sent by the discovery API for structured data. */
export interface Breadcrumb { name: string; path: string }
export type PublicFacts =
  | { type: "person"; name: string; description?: string; image?: string; skills: string[] }
  | { type: "product"; name: string; description?: string; image?: string; price: number; currency: string; availability: "InStock" | "PreOrder" }
  | { type: "event"; name: string; description?: string; image?: string; startDate: string; endDate?: string }
  /** A blog post, built at the edge from the post itself (never sent by the discovery API). */
  | { type: "article"; name: string; description?: string; image?: string; datePublished: string; dateModified?: string; author?: { name: string; url: string }; keywords: string[] };

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const optionalString = (value: unknown) => value === undefined || typeof value === "string";
const internalPath = (value: unknown) => typeof value === "string" && value.startsWith("/") && !value.startsWith("//") && value.length <= 1800;
const isDate = (value: unknown) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value));

export function readBreadcrumbs(value: unknown): Breadcrumb[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || !value.length || value.length > 10 || value.some(item => !isObject(item) || typeof item.name !== "string" || !item.name || !internalPath(item.path))) throw Error("Invalid breadcrumbs");
  return value.map(item => ({ name: String(item.name), path: String(item.path) }));
}

export function readPublicFacts(value: unknown): PublicFacts | undefined {
  if (value === undefined) return undefined;
  if (!isObject(value) || typeof value.name !== "string" || !optionalString(value.description) || !optionalString(value.image)) throw Error("Invalid public facts");
  const common = { name: value.name, ...(value.description ? { description: String(value.description) } : {}), ...(value.image ? { image: String(value.image) } : {}) };
  if (value.type === "person" && Array.isArray(value.skills) && value.skills.every(skill => typeof skill === "string"))
    return { type: "person", ...common, skills: value.skills.slice(0, 100) as string[] };
  if (value.type === "product" && Number.isSafeInteger(value.price) && Number(value.price) >= 0 && typeof value.currency === "string" && /^[a-z]{3}$/.test(value.currency) && (value.availability === "InStock" || value.availability === "PreOrder"))
    return { type: "product", ...common, price: Number(value.price), currency: value.currency, availability: value.availability };
  if (value.type === "event" && isDate(value.startDate) && (value.endDate === undefined || isDate(value.endDate)))
    return { type: "event", ...common, startDate: String(value.startDate), ...(value.endDate ? { endDate: String(value.endDate) } : {}) };
  throw Error("Invalid public facts");
}
