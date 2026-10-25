import { API_ROOT } from "./api";
import { ServiceError } from "../domain/models";
import type { PublishedPolicy } from "../domain/policies";
export const policyClient = {
  async get(
    kind: "terms" | "privacy",
    version?: string,
  ): Promise<PublishedPolicy> {
    let r: Response;
    try {
      r = await fetch(
        `${API_ROOT}/policies/${kind}${version ? `?version=${encodeURIComponent(version)}` : ""}`,
        { signal: AbortSignal.timeout(30000) },
      );
    } catch {
      throw new ServiceError(
        "STORAGE",
        "The policy could not be loaded. Check your connection and retry.",
      );
    }
    if (!r.ok)
      throw new ServiceError(
        r.status === 404 ? "NOT_FOUND" : "STORAGE",
        "The published policy is unavailable. Please retry shortly.",
      );
    return r.json();
  },
};
