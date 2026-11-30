import { textIssue } from "./profile-publication";
import { DISCIPLINE_OPTIONS, roleDisciplines, validateWeekly, weeklyOf } from "./collaboration";
import { validateOpportunities } from "./opportunities";
import { enumLabel } from "./labels";
import {
  ServiceError,
  type Compensation,
  type CollaborationTerms,
  type Project,
  type Role
} from "./models";
export const COMPENSATION_KINDS = [
  "cash",
  "revenue share",
  "profit share",
  "equity",
  "deferred cash",
  "unpaid",
  "skill exchange"
] as const;
export const DISCIPLINES = DISCIPLINE_OPTIONS.map(o => o.value);
export const defaultTerms = (): CollaborationTerms => ({
  ownership:
    "Contributors retain pre-existing work. Project-specific deliverables are licensed to the project after the agreed compensation conditions are met.",
  portfolioUse:
    "Publicly released work may be shown in a portfolio with project credit. Unreleased material needs written approval.",
  credit: "Named credit in the project and release notes for accepted contributions.",
  access: "Access is limited to the repositories, files and tools needed for the agreed scope.",
  departure:
    "Give seven days of notice where possible. Document work in progress and remove project access at handover. Agreed earned compensation remains due.",
  review: "Weekly asynchronous review with the project owner; one scheduled call by agreement.",
  deliverables: "",
  hours: 8,
  duration: "6 weeks"
});
export const defaultCompensation = (): Compensation => ({
  kinds: ["cash"],
  negotiable: false,
  currency: "USD",
  cashMin: 40,
  cashMax: 60,
  cashBasis: "hourly",
  paymentSchedule: "Monthly, within 14 days of an approved invoice"
});
export function validateCompensation(c: Compensation) {
  const errors: Record<string, string> = {};
  if (!c.kinds.length) errors.kinds = "Select at least one compensation category.";
  if (
    new Set(c.kinds).size !== c.kinds.length ||
    c.kinds.some(k => !COMPENSATION_KINDS.includes(k))
  )
    errors.kinds = "Choose valid, distinct compensation categories.";
  if (c.kinds.includes("unpaid") && c.kinds.some(k => k !== "unpaid"))
    errors.kinds =
      "Unpaid collaboration must be a standalone category. Remove the other compensation categories.";
  const required = (key: keyof Compensation, label: string) => {
    if (typeof c[key] !== "string" || !String(c[key]).trim()) errors[key] = `${label} is required.`;
  };
  const amount = (key: keyof Compensation, label: string, max = Infinity) => {
    if (
      typeof c[key] !== "number" ||
      !Number.isFinite(c[key]) ||
      Number(c[key]) <= 0 ||
      Number(c[key]) > max
    )
      errors[key] =
        `${label} must be greater than 0${max !== Infinity ? ` and no more than ${max}` : ""}.`;
  };
  if (c.kinds.includes("cash") || c.kinds.includes("deferred cash")) {
    if (!/^[A-Z]{3}$/.test(c.currency))
      errors.currency = "Use a three-letter currency code, such as USD.";
  }
  if (c.kinds.includes("cash")) {
    amount("cashMin", "Minimum cash amount");
    amount("cashMax", "Maximum cash amount");
    if (Number(c.cashMax) < Number(c.cashMin))
      errors.cashMax = "Maximum must be at least the minimum.";
    required("cashBasis", "Rate basis");
    if (
      c.cashBasis &&
      !["hourly", "fixed fee", "milestone", "retainer", "salary", "task bounty"].includes(
        c.cashBasis
      )
    )
      errors.cashBasis = "Choose a valid rate basis.";
    required("paymentSchedule", "Payment schedule");
  }
  if (c.kinds.includes("revenue share")) {
    amount("revenuePercent", "Revenue percentage", 100);
    required("revenueBasis", "Revenue calculation basis");
    required("revenueDeductions", "Deductions");
    required("revenueDuration", "Revenue share duration");
  }
  if (c.kinds.includes("profit share")) {
    amount("profitPercent", "Profit percentage", 100);
    required("profitExpenses", "Defined expense basis");
  }
  if (c.kinds.includes("equity")) {
    amount("equityPercent", "Equity percentage", 100);
    required("vesting", "Proposed vesting");
  }
  if (c.kinds.includes("deferred cash")) {
    amount("deferredAmount", "Deferred amount");
    required("deferredTrigger", "Payment date or trigger");
  }
  if (c.kinds.includes("skill exchange")) {
    required("exchangeScope", "Exchange scope");
    required("reciprocalObligations", "Reciprocal obligations");
  }
  if (c.kinds.includes("unpaid")) required("unpaidCredit", "Proposed credit");
  if (Object.keys(errors).length)
    throw new ServiceError("VALIDATION", "Review the compensation details.", errors);
}
export function validateTerms(t: CollaborationTerms) {
  const errors: Record<string, string> = {};
  try {
    validateWeekly(weeklyOf(t));
  } catch {
    errors.hours =
      "Use a valid weekly range up to 168 whole hours, or choose Flexible / Negotiable.";
  }
  for (const key of [
    "duration",
    "deliverables",
    "review",
    "ownership",
    "portfolioUse",
    "credit",
    "access",
    "departure"
  ] as const)
    if (!t[key]?.trim()) errors[key] = "Complete this collaboration term.";
  if (Object.keys(errors).length)
    throw new ServiceError(
      "VALIDATION",
      "Complete the work expectations and collaboration terms.",
      errors
    );
}
/** A published showcase that accepts no applications, bids or offers needs only its basics. */
export function showcaseChecklist(p: Project): string[] {
  const missing: string[] = [];
  if (!p.categories.length && !p.legacyCategory)
    missing.push("Select at least one project category");
  if (p.name.trim().length < 3) missing.push("A project name of at least 3 characters");
  if (p.tagline.trim().length < 15) missing.push("A clear pitch of at least 15 characters");
  return missing;
}
/** Recruiting (active or interest-only) projects need the full recruitment checklist,
 * including complete roles, compensation and terms. Every other project is a showcase. */
export function publicationChecklist(p: Project, roles: Role[]): string[] {
  return ["active", "interest"].includes(p.recruitment)
    ? recruitmentChecklist(p, roles)
    : showcaseChecklist(p);
}
export function recruitmentChecklist(p: Project, roles: Role[]): string[] {
  const missing = showcaseChecklist(p);
  if (p.overview.trim().length < 80) missing.push("An overview of at least 80 characters");
  if (!p.nextMilestone.trim()) missing.push("A defined next milestone");
  if (!p.stack.some(x => x.trim()) || !p.platforms.trim())
    missing.push("Tools or stack and target platforms");
  if (!p.aiTools.trim() || !p.aiResponsibilities.trim() || !p.humanReview.trim())
    missing.push("AI tools, responsibilities and human review process");
  if (
    !p.evidence.some(
      e =>
        e.kind !== "cover" &&
        e.visibility === "public" &&
        e.title.trim() &&
        (e.url || e.mediaId || e.description.trim().length >= 40)
    )
  )
    missing.push(
      "A public evidence artifact is required (decorative cover images alone do not count). Write a technical note, upload a demo clip, or add a public link or attachment."
    );
  if (!roles.some(r => r.status === "open"))
    missing.push("At least one open role with work expectations and structured compensation");
  for (const r of roles.filter(r => r.status === "open")) {
    if (
      r.title.trim().length < 3 ||
      !r.description.trim() ||
      !r.responsibilities.trim() ||
      !roleDisciplines(r).length ||
      !r.skills.some(x => x.trim())
    )
      missing.push(
        `Role “${r.title || "Untitled"}”: title, discipline, skills, scope and responsibilities`
      );
    if (!Number.isInteger(r.seats) || r.seats < 1 || r.seats > 20)
      missing.push(`Role “${r.title || "Untitled"}”: choose between 1 and 20 seats`);
    try {
      validateCompensation(r.compensation);
      validateTerms(r.terms);
      validateOpportunities(r.opportunities, r.compensation);
    } catch (error) {
      // Name the first actual problem (e.g. weekly hours still "Not Specified")
      // instead of a generic message the owner cannot act on.
      const detail = error instanceof ServiceError ? Object.values(error.fields)[0] : undefined;
      missing.push(
        `Role “${r.title || "Untitled"}”: ${detail ? detail.replace(/\.$/, "") : "valid compensation and complete collaboration terms"}`
      );
    }
  }
  return missing;
}
export function assertText(value: string, min: number, label: string, max = 10000) {
  const issue = textIssue(value || "", min, max, label);
  if (issue) throw new ServiceError("VALIDATION", issue, { [label]: issue });
}
export function safeUrl(url: string) {
  try {
    const u = new URL(url, "https://foundry.invalid");
    return (
      ["http:", "https:"].includes(u.protocol) &&
      (url.startsWith("https://") || url.startsWith("http://") || url.startsWith("/"))
    );
  } catch {
    return false;
  }
}
export function compensationLabel(c: Compensation) {
  return c.kinds
    .map(k =>
      k === "cash"
        ? `${c.currency} ${c.cashMin?.toLocaleString()}${c.cashMax !== c.cashMin ? `–${c.cashMax?.toLocaleString()}` : ""}${c.cashBasis === "hourly" ? "/hr" : ` / ${enumLabel(c.cashBasis)}`}`
        : k === "equity"
          ? `${c.equityPercent}% Equity`
          : k === "revenue share"
            ? `${c.revenuePercent}% Revenue Share`
            : k === "profit share"
              ? `${c.profitPercent}% Profit Share`
              : k === "deferred cash"
                ? `${c.currency} ${c.deferredAmount?.toLocaleString()} deferred`
                : enumLabel(k)
    )
    .join(" + ");
}
