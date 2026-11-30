import { request, API_ROOT } from "./api";
import { fetchJsonWithRecovery } from "./connection";
import type { PortfolioResolution } from "./portfolioDestination";
import type { Profile } from "../domain/models";
import type {
  ExpansionServices,
  CommunityKind,
  CommunityMap,
  CommunityInput,
  CommunityFilters,
  ListResult,
  CommunityReadOptions,
  Order,
  PortfolioSite
} from "../domain/expansion";
export class HttpExpansion implements ExpansionServices {
  bundles: ExpansionServices["bundles"] = {
    list: (page = 1) => request(`/creator-bundles?page=${page}`),
    action: (id, action) => request(`/creator-bundles/${id}/actions`, "POST", { action })
  };
  community: ExpansionServices["community"] = {
    list: <K extends CommunityKind>(kind: K, filters: CommunityFilters = {}) =>
      request<ListResult<CommunityMap[K]>>(`/community/${kind}/search`, "POST", filters, {
        safeRead: true
      }),
    get: <K extends CommunityKind>(kind: K, id: string, options: CommunityReadOptions = {}) => {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(options))
        if (value !== undefined) params.set(key, String(value));
      return request<CommunityMap[K]>(`/community/${kind}/${id}?${params}`);
    },
    save: <K extends CommunityKind>(kind: K, input: CommunityInput<K>, id?: string) =>
      request<CommunityMap[K]>(
        `/community/${kind}${id ? `/${id}` : ""}`,
        id ? "PATCH" : "POST",
        input
      ),
    action: <K extends CommunityKind>(
      kind: K,
      id: string,
      action: string,
      input: Record<string, unknown> = {}
    ) =>
      request<CommunityMap[K]>(`/community/${kind}/${id}/actions`, "POST", {
        action,
        input
      }),
    download: (kind, id, versionId) => request(`/community/${kind}/${id}/download/${versionId}`)
  };
  commerce: ExpansionServices["commerce"] = {
    pricing: () => request("/commerce/pricing"),
    account: (page = 1, history = false) =>
      request(`/commerce/account?page=${page}&history=${history}`),
    quote: input => request("/commerce/quote", "POST", input),
    checkout: (quoteId, requestId, anonymous, renewalConsent, purchaseConfirmation) =>
      request("/commerce/checkout", "POST", {
        quoteId,
        requestId,
        anonymous,
        ...(renewalConsent ? { renewalConsent: true } : {}),
        ...(purchaseConfirmation ? { purchaseConfirmation } : {})
      }),
    portal: () => request("/commerce/portal", "POST"),
    cancel: () => request("/commerce/cancel", "POST"),
    seller: action => request("/commerce/seller", "POST", { action }),
    refund: (id, requestId, reason, amount) =>
      request(`/commerce/orders/${id}/refund`, "POST", { requestId, reason, amount }),
    projectBids: () => request("/commerce/project-bids"),
    introduction: id => request(`/commerce/introduction/${id}`)
  };
  collaboration: ExpansionServices["collaboration"] = {
    reconfirmProject: id => request(`/recruitment/${id}/reconfirm`, "POST"),
    fit: (roleId: string, personId: string) => request(`/fit/${roleId}/${personId}`),
    reconfirm: () => request("/availability/reconfirm", "POST"),
    feedback: (id: string) => request(`/application-feedback/${id}`),
    saveFeedback: (id: string, text: string, resourceIds: string[]) =>
      request(`/application-feedback/${id}`, "POST", { text, resourceIds }),
    breakdown: (id: string) =>
      request<CommunityMap["resources"]>(`/work/${id}/to-breakdown`, "POST", {
        confirm: true
      })
  };
  domains: ExpansionServices["domains"] = {
    claim: (id: string, domain: string) => request(`/portfolio/${id}/domain`, "POST", { domain }),
    verify: (id: string) => request(`/portfolio/${id}/domain/verify`, "POST"),
    disconnect: (id: string) => request(`/portfolio/${id}/domain`, "DELETE")
  };
  promotion: ExpansionServices["promotion"] = {
    placements: (placement: string, categories: string[] = [], disciplines: string[] = []) =>
      request(
        "/placements",
        "POST",
        {
          placement,
          categories,
          disciplines
        },
        { safeRead: true }
      ),
    event: (ticket: string, type: "impression" | "click") =>
      request("/placement-events", "POST", { ticket, type }),
    partner: (id: string) => request<{ url: string }>(`/partners/${id}/click`, "POST")
  };
  analytics: ExpansionServices["analytics"] = {
    view: (kind: string, targetId: string) => request("/analytics", "POST", { kind, targetId }),
    read: (kind: string, id: string, page = 1) => request(`/analytics/${kind}/${id}?page=${page}`)
  };
  orders: ExpansionServices["orders"] = {
    resume: id => request(`/commerce/orders/${id}/resume`, "POST"),
    declineRefund: (id, reason) =>
      request(`/commerce/orders/${id}/refund-decision`, "POST", { reason }),
    get: (id: string) => request<Order>(`/commerce/orders/${id}`),
    reconcile: (id: string) => request(`/commerce/orders/${id}/reconcile`, "POST")
  };
  async customPortfolio(host: string, signal?: AbortSignal) {
    const { response: r, data } = await fetchJsonWithRecovery<{
      portfolio?: PortfolioSite;
      profile: Profile;
      destination?: PortfolioResolution;
    }>(
      `${API_ROOT}/portfolio-host/${encodeURIComponent(host)}`,
      { credentials: "omit", cache: "no-store" },
      { signal }
    );
    if (!r.ok) throw new Error("This portfolio is unavailable.");
    return data;
  }
}
