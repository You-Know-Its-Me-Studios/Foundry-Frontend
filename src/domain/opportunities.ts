import { OPENNESS_OPTIONS } from "./labels";
import { ServiceError, type Compensation, type Opportunity } from "./models";
export function validateOpportunities(
  values: Opportunity[],
  compensation: Compensation,
) {
  const errors: Record<string, string> = {};
  for (const value of values) {
    if (!OPENNESS_OPTIONS.some(([id]) => id === value.kind))
      errors[value.id] = "Choose a valid opportunity.";
    if (value.timing === "potential" && !value.conditions.trim())
      errors[value.id] =
        "A potential opportunity needs its funding, timing or other conditions.";
    if (value.conditions.length > 500)
      errors[value.id] = "Keep opportunity conditions under 500 characters.";
    if (value.timing === "current") {
      const financial: Record<string, string> = {
        "paid-work": "cash",
        "revenue-share": "revenue share",
        "profit-share": "profit share",
        "equity-ownership": "equity",
        "skill-exchange": "skill exchange",
        "hobby-collaboration": "unpaid",
      };
      if (
        financial[value.kind] &&
        !compensation.kinds.includes(financial[value.kind] as never)
      )
        errors[value.id] =
          "Current financial opportunities must match the structured compensation.";
      if (
        value.kind === "full-time" &&
        (!compensation.kinds.includes("cash") ||
          compensation.cashBasis !== "salary")
      )
        errors[value.id] =
          "An existing full-time position needs salary compensation. Otherwise select Potential.";
    }
  }
  if (Object.keys(errors).length)
    throw new ServiceError(
      "VALIDATION",
      "Review the current and potential opportunities.",
      errors,
    );
}
