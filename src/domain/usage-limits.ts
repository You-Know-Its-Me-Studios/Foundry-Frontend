export type UsageLimitId =
  | "project-bids"
  | "introductions"
  | "amity-credits"
  | "amity-monthly-cap"
  | "paid-releases"
  | "portfolio-publishing"
  | "matching-alerts"
  | "engagement-analytics"
  | "session-capacity"
  | "cart-capacity"
  | "test-attempts"
  | "exercise-feedback"
  | "promotion-capacity"
  | "campaign-budget"
  | "discount-uses";
export type UsageMetric = {
  label: string;
  used?: number;
  limit?: number | null;
  balance?: number;
  required?: number;
  unit?: string;
};
export type UsageLimit = {
  id: UsageLimitId;
  title: string;
  description: string;
  metrics: UsageMetric[];
  resourceId?: string;
  version?: number;
  assessmentId?: string;
  exerciseId?: string;
  resetAt?: string;
  blocked: boolean;
  actions: { label: string; href: string; detail?: string }[];
};
export type UsageLimitInput = Omit<UsageLimit, "blocked" | "actions">;
