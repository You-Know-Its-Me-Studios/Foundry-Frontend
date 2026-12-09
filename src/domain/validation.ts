import { textIssue } from "./profile-publication";
import { DISCIPLINE_OPTIONS, validateWeekly, weeklyOf } from "./collaboration";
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
  summary: "$40-60/hr, paid monthly",
  cashMin: 40,
  cashMax: 60,
  cashBasis: "hourly",
  paymentSchedule: "Monthly, within 14 days of an approved invoice"
});

export function hasCompensationDetail(c: Compensation): boolean {
  if (typeof c.summary === "string" && c.summary.trim().length > 0) return true;
  if (c.kinds.includes("cash") && typeof c.cashMin === "number" && Number.isFinite(c.cashMin) && c.cashMin > 0)
    return true;
  if (
    c.kinds.includes("revenue share") &&
    typeof c.revenuePercent === "number" &&
    Number.isFinite(c.revenuePercent) &&
    c.revenuePercent > 0
  )
    return true;
  if (
    c.kinds.includes("profit share") &&
    typeof c.profitPercent === "number" &&
    Number.isFinite(c.profitPercent) &&
    c.profitPercent > 0
  )
    return true;
  if (
    c.kinds.includes("equity") &&
    typeof c.equityPercent === "number" &&
    Number.isFinite(c.equityPercent) &&
    c.equityPercent > 0
  )
    return true;
  if (
    c.kinds.includes("deferred cash") &&
    typeof c.deferredAmount === "number" &&
    Number.isFinite(c.deferredAmount) &&
    c.deferredAmount > 0
  )
    return true;
  if (c.kinds.includes("skill exchange") && typeof c.exchangeScope === "string" && c.exchangeScope.trim().length > 0)
    return true;
  if (c.kinds.includes("unpaid") && typeof c.unpaidCredit === "string" && c.unpaidCredit.trim().length > 0)
    return true;
  return false;
}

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
      "Unpaid collaboration can't be combined with other compensation types. Remove the other selections.";
  const checkOptionalAmount = (key: keyof Compensation, label: string, max = Infinity) => {
    const val = c[key];
    if (val === undefined) return;
    if (
      typeof val !== "number" ||
      !Number.isFinite(val) ||
      Number(val) <= 0 ||
      Number(val) > max
    )
      errors[key] =
        `${label} must be greater than 0${max !== Infinity ? ` and no more than ${max}` : ""}.`;
  };
  if ((c.kinds.includes("cash") || c.kinds.includes("deferred cash")) && c.currency) {
    if (!/^[A-Z]{3}$/.test(c.currency))
      errors.currency = "Use a three-letter currency code, such as USD.";
  }
  if (c.kinds.includes("cash")) {
    checkOptionalAmount("cashMin", "Minimum cash amount");
    checkOptionalAmount("cashMax", "Maximum cash amount");
    if (
      typeof c.cashMin === "number" &&
      typeof c.cashMax === "number" &&
      Number(c.cashMax) < Number(c.cashMin)
    )
      errors.cashMax = "Maximum must be at least the minimum.";
    if (
      c.cashBasis &&
      !["hourly", "fixed fee", "milestone", "retainer", "salary", "task bounty"].includes(
        c.cashBasis
      )
    )
      errors.cashBasis = "Choose a valid rate basis.";
  }
  if (c.kinds.includes("revenue share")) checkOptionalAmount("revenuePercent", "Revenue percentage", 100);
  if (c.kinds.includes("profit share")) checkOptionalAmount("profitPercent", "Profit percentage", 100);
  if (c.kinds.includes("equity")) checkOptionalAmount("equityPercent", "Equity percentage", 100);
  if (c.kinds.includes("deferred cash")) checkOptionalAmount("deferredAmount", "Deferred amount");
  if (!errors.kinds && !hasCompensationDetail(c)) {
    errors.summary = "Add a 1-line compensation summary or amount.";
  }
  if (Object.keys(errors).length)
    throw new ServiceError("VALIDATION", "Review the compensation details.", errors);
}

/** Only weekly commitment is required; IP, departure, duration, deliverables, and review fall back
 * to quiet project defaults when omitted. */
export function validateTerms(t: CollaborationTerms) {
  const errors: Record<string, string> = {};
  try {
    validateWeekly(weeklyOf(t));
  } catch {
    errors.hours =
      "Enter a weekly range in whole hours (up to 168), or choose Flexible / Negotiable.";
  }
  if (Object.keys(errors).length)
    throw new ServiceError(
      "VALIDATION",
      "Select a weekly commitment for this role.",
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
/** Recruiting (active or interest-only) projects need the 6-field recruiting checklist. */
export function publicationChecklist(p: Project, roles: Role[]): string[] {
  return ["active", "interest"].includes(p.recruitment)
    ? recruitmentChecklist(p, roles)
    : showcaseChecklist(p);
}
export function isNoAiProject(p: Pick<Project, "aiUsage" | "aiTools">): boolean {
  if (p.aiUsage === "none") return true;
  if (p.aiUsage === "assisted" || p.aiUsage === "generated") return false;
  return /^(none|no ai|none used|n\/a)$/i.test((p.aiTools || "").trim());
}
/** 6-field recruiting checklist: Project Name, Pitch, Overview, Open Role Title, Compensation, and
 * Weekly Commitment (plus showcase category). IP/departure terms use quiet project defaults. */
export function recruitmentChecklist(p: Project, roles: Role[]): string[] {
  const missing = showcaseChecklist(p);
  if (p.overview.trim().length < 40) missing.push("An overview of at least 40 characters");
  if (!roles.some(r => r.status === "open"))
    missing.push("At least one open role with title, compensation, and weekly commitment");
  for (const r of roles.filter(r => r.status === "open")) {
    if (r.title.trim().length < 3)
      missing.push(`Role "${r.title || "Untitled"}": add a role title of at least 3 characters`);
    if (!Number.isInteger(r.seats) || r.seats < 1 || r.seats > 20)
      missing.push(`Role "${r.title || "Untitled"}": choose between 1 and 20 seats`);
    try {
      validateCompensation(r.compensation);
      validateTerms(r.terms);
      validateOpportunities(r.opportunities, r.compensation);
    } catch (error) {
      const detail = error instanceof ServiceError ? Object.values(error.fields)[0] : undefined;
      missing.push(
        `Role "${r.title || "Untitled"}": ${detail ? detail.replace(/\.$/, "") : "valid compensation and weekly commitment"}`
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
  const base = c.kinds
    .map(k =>
      k === "cash"
        ? typeof c.cashMin === "number"
          ? `${c.currency} ${c.cashMin.toLocaleString()}${typeof c.cashMax === "number" && c.cashMax !== c.cashMin ? `-${c.cashMax.toLocaleString()}` : ""}${c.cashBasis === "hourly" ? "/hr" : c.cashBasis ? ` / ${enumLabel(c.cashBasis)}` : ""}`
          : "Cash"
        : k === "equity"
          ? typeof c.equityPercent === "number"
            ? `${c.equityPercent}% Equity`
            : "Equity"
          : k === "revenue share"
            ? typeof c.revenuePercent === "number"
              ? `${c.revenuePercent}% Revenue Share`
              : "Revenue Share"
            : k === "profit share"
              ? typeof c.profitPercent === "number"
                ? `${c.profitPercent}% Profit Share`
                : "Profit Share"
              : k === "deferred cash"
                ? typeof c.deferredAmount === "number"
                  ? `${c.currency} ${c.deferredAmount.toLocaleString()} deferred`
                  : "Deferred Cash"
                : enumLabel(k)
    )
    .join(" + ");
  if (c.summary?.trim() && !base.includes(c.summary.trim())) {
    return base ? `${base} · ${c.summary.trim()}` : c.summary.trim();
  }
  return base || c.summary?.trim() || "Compensation";
}
