import type { UsageLimit } from "../domain/usage-limits";
import type { Application } from "../domain/application";

export type LimitEvent = { application: Application; profileId: string; notice: UsageLimit };
const ids = new Set([
  "project-bids",
  "introductions",
  "amity-credits",
  "paid-releases",
  "portfolio-publishing",
  "matching-alerts",
  "engagement-analytics",
  "session-capacity",
  "cart-capacity",
  "test-attempts",
  "exercise-feedback",
  "promotion-capacity",
  "campaign-budget",
  "discount-uses"
]);
const text = (value: unknown, max: number) => typeof value === "string" && value.length <= max;
const number = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
export function parseUsageLimit(value: unknown): UsageLimit | undefined {
  if (!value || typeof value !== "object") return;
  const v = value as Partial<UsageLimit>;
  if (
    !ids.has(v.id || "") ||
    !text(v.title, 160) ||
    !text(v.description, 1000) ||
    typeof v.blocked !== "boolean" ||
    !Array.isArray(v.metrics) ||
    !v.metrics.length ||
    v.metrics.length > 6 ||
    !Array.isArray(v.actions) ||
    v.actions.length > 6
  )
    return;
  if (
    (v.resourceId !== undefined && !text(v.resourceId, 200)) ||
    (v.assessmentId !== undefined && !text(v.assessmentId, 200)) ||
    (v.exerciseId !== undefined && !text(v.exerciseId, 200)) ||
    (v.version !== undefined &&
      (!number(v.version) || !Number.isInteger(v.version) || v.version < 1)) ||
    (v.resetAt !== undefined && (!text(v.resetAt, 100) || !Number.isFinite(Date.parse(v.resetAt))))
  )
    return;
  for (const m of v.metrics) {
    if (
      !m ||
      !text(m.label, 120) ||
      (m.unit !== undefined && !text(m.unit, 30)) ||
      (m.used !== undefined && !number(m.used)) ||
      (m.balance !== undefined && !number(m.balance)) ||
      (m.required !== undefined && !number(m.required)) ||
      (m.limit !== undefined && m.limit !== null && !number(m.limit))
    )
      return;
  }
  for (const a of v.actions)
    if (
      !a ||
      !text(a.label, 100) ||
      !text(a.href, 1000) ||
      !a.href.startsWith("/") ||
      a.href.startsWith("//") ||
      /[\\\u0000-\u0020]/.test(a.href) ||
      (a.detail !== undefined && !text(a.detail, 400))
    )
      return;
  return v as UsageLimit;
}
export function announceUsageLimit(detail: LimitEvent) {
  window.dispatchEvent(new CustomEvent<LimitEvent>("foundry-usage-limit", { detail }));
}
