import { API_ROOT, fetchJsonWithRecovery } from "./connection";
import { ServiceError } from "../domain/models";
import type { PublishedPolicy, PolicyKind } from "../domain/policies";
export const policyClient = {
  async get(
    kind: PolicyKind,
    version?: string,
    signal?: AbortSignal,
  ): Promise<PublishedPolicy> {
    const { response: r, data } = await fetchJsonWithRecovery<PublishedPolicy>(
      `${API_ROOT}/policies/${kind}${version ? `?version=${encodeURIComponent(version)}` : ""}`,
      { credentials: "omit", cache: "no-store" },
      { signal },
    );
    if (!r.ok)
      throw new ServiceError(
        r.status === 404 ? "NOT_FOUND" : "STORAGE",
        "The published policy is unavailable. Please retry shortly.",
      );
    return data;
  },
};
