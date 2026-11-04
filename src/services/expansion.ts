import { request, API_ROOT, isDemoSite } from "./api";
import { fetchJsonWithRecovery } from "./connection";
import type { PortfolioResolution } from "./portfolioDestination";
import { ServiceError, type Profile } from "../domain/models";
import type {
  ExpansionServices,
  CommunityKind,
  CommunityMap,
  CommunityInput,
  CommunityFilters,
  ListResult,
  CommunityReadOptions,
  Order,
  OrderKind,
  Quote,
  PortfolioSite,
} from "../domain/expansion";
export class HttpExpansion implements ExpansionServices {
  bundles: ExpansionServices["bundles"] = {
    list: (page = 1) => request(`/creator-bundles?page=${page}`),
    propose: (input) => request("/creator-bundles", "POST", input),
    action: (id, action, reference) =>
      request(`/creator-bundles/${id}/actions`, "POST", { action, reference }),
  };
  community: ExpansionServices["community"] = {
    list: <K extends CommunityKind>(kind: K, filters: CommunityFilters = {}) =>
      request<ListResult<CommunityMap[K]>>(
        `/community/${kind}/search`,
        "POST",
        filters,
        { safeRead: true },
      ),
    get: <K extends CommunityKind>(kind: K, id: string, options: CommunityReadOptions = {}) => {
      const params = new URLSearchParams(); for (const [key, value] of Object.entries(options)) if (value !== undefined) params.set(key, String(value));
      return request<CommunityMap[K]>(`/community/${kind}/${id}?${params}`);
    },
    template: async (id: string) => {
      const resource = await this.community.get("resources", id, { pageSize: 50 });
      if (!resource.accessGranted) return resource;
      const questions = [...resource.questions], rubric = [...resource.rubric];
      for (const key of ["questions", "rubric"] as const) {
        const info = resource.listPages?.[key];
        for (let page = 2; info && (page - 1) * info.pageSize < info.total; page++) {
          const next = await this.community.get("resources", id, { collection: key, page, pageSize: info.pageSize });
          if (!next.accessGranted) throw new ServiceError("PERMISSION", "Access to this template changed. Select it again.");
          if (next.updatedAt !== resource.updatedAt) throw new ServiceError("CONFLICT", "This template changed while loading. Select it again.");
          if (key === "questions") questions.push(...next.questions); else rubric.push(...next.rubric);
        }
      }
      return { ...resource, questions, rubric };
    },
    save: <K extends CommunityKind>(
      kind: K,
      input: CommunityInput<K>,
      id?: string,
    ) =>
      request<CommunityMap[K]>(
        `/community/${kind}${id ? `/${id}` : ""}`,
        id ? "PATCH" : "POST",
        input,
      ),
    action: <K extends CommunityKind>(
      kind: K,
      id: string,
      action: string,
      input: Record<string, unknown> = {},
    ) =>
      request<CommunityMap[K]>(`/community/${kind}/${id}/actions`, "POST", {
        action,
        input,
      }),
    download: (kind, id, versionId) =>
      request(`/community/${kind}/${id}/download/${versionId}`),
  };
  commerce: ExpansionServices["commerce"] = {
    pricing: () => request("/commerce/pricing"),
    account: (page = 1, history = false) => request(`/commerce/account?page=${page}&history=${history}`),
    quote: (input) => request("/commerce/quote", "POST", input),
    checkout: (quoteId, requestId, anonymous) =>
      request("/commerce/checkout", "POST", { quoteId, requestId, anonymous }),
    portal: () => request("/commerce/portal", "POST"),
    cancel: () => request("/commerce/cancel", "POST"),
    seller: (action) => request("/commerce/seller", "POST", { action }),
    refund: (id, requestId, reason, amount) =>
      request(`/commerce/orders/${id}/refund`, "POST", { requestId, reason, amount }),
    introduction: (id) => request(`/commerce/introduction/${id}`),
  };
  administration: ExpansionServices["administration"] = {
    report: (section = "overview", page = 1, query = {}) => {
      const params = new URLSearchParams({ section, page: String(page), pageSize: "25" });
      for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== "") params.set(key, String(value));
      return request(`/administration?${params}`);
    },
    pricing: (input: unknown) =>
      request("/administration/pricing", "POST", input),
    reconcile: () => request("/administration/reconcile", "POST"),
    credits: (input: unknown) =>
      request("/administration/credits", "POST", input),
    reverse: (spendId: string, reason: string) =>
      request("/administration/credits/reverse", "POST", { spendId, reason }),
    conversion: (input: unknown) =>
      request("/administration/partner-conversions", "POST", input),
    reportAction: (id: string, outcome: string, text: string) =>
      request(`/administration/reports/${id}`, "POST", { outcome, text }),
  };
  collaboration: ExpansionServices["collaboration"] = {
    reconfirmProject: (id) => request(`/recruitment/${id}/reconfirm`, "POST"),
    support: (id: string, page = 1) =>
      request<{ total: number; refunds: number; contributions: { amount: number; name: string; createdAt: string }[]; contributionsTotal: number; page: number; pageSize: number }>(`/community/support/${id}/totals?page=${page}`),
    fit: (roleId: string, personId: string) =>
      request(`/fit/${roleId}/${personId}`),
    reconfirm: () => request("/availability/reconfirm", "POST"),
    feedback: (id: string) => request(`/application-feedback/${id}`),
    saveFeedback: (id: string, text: string, resourceIds: string[]) =>
      request(`/application-feedback/${id}`, "POST", { text, resourceIds }),
    breakdown: (id: string) =>
      request<CommunityMap["resources"]>(`/work/${id}/to-breakdown`, "POST", {
        confirm: true,
      }),
  };
  moderation: ExpansionServices["moderation"] = {
    list: (page = 1) => request(`/community-moderation?page=${page}&pageSize=20`),
    resolve: (id: string, outcome: string, note: string) =>
      request(`/community-moderation/${id}`, "POST", { outcome, note }),
  };
  domains: ExpansionServices["domains"] = {
    claim: (id: string, domain: string) =>
      request(`/portfolio/${id}/domain`, "POST", { domain }),
    verify: (id: string) => request(`/portfolio/${id}/domain/verify`, "POST"),
    disconnect: (id: string) => request(`/portfolio/${id}/domain`, "DELETE"),
  };
  promotion: ExpansionServices["promotion"] = {
    placements: (
      placement: string,
      categories: string[] = [],
      disciplines: string[] = [],
    ) =>
      request("/placements", "POST", {
        placement,
        categories,
        disciplines,
      }, { safeRead: true }),
    event: (ticket: string, type: "impression" | "click") =>
      request("/placement-events", "POST", { ticket, type }),
    partner: (id: string) =>
      request<{ url: string }>(`/partners/${id}/click`, "POST"),
  };
  analytics: ExpansionServices["analytics"] = {
    view: (kind: string, targetId: string) =>
      request("/analytics", "POST", { kind, targetId }),
    read: (kind: string, id: string, page = 1) => request(`/analytics/${kind}/${id}?page=${page}`),
  };
  orders: ExpansionServices["orders"] = {
    resume: (id) => request(`/commerce/orders/${id}/resume`, "POST"),
    declineRefund: (id, reason) =>
      request(`/commerce/orders/${id}/refund-decision`, "POST", { reason }),
    get: (id: string) => request<Order>(`/commerce/orders/${id}`),
    reconcile: (id: string) =>
      request(`/commerce/orders/${id}/reconcile`, "POST"),
  };
  // Explicit demo-only endpoints never select a live provider or database.
  demo: ExpansionServices["demo"] = {
    checkout: (id: string) => request<Order>(`/demo-provider/checkout/${id}`),
    pay: (id: string, fail = false) =>
      request(`/demo-provider/checkout/${id}`, "POST", { fail }),
    onboard: () => request("/demo-provider/onboarding", "POST"),
    control: (action: string) =>
      request("/demo-provider/control", "POST", { action }),
    method: (last4: string) =>
      request("/demo-provider/method", "POST", { last4 }),
    readMethod: () => request<{ last4: string }>("/demo-provider/method"),
    inbox: () =>
      request<{ id: string; title: string; url: string; createdAt: string }[]>(
        "/demo-provider/inbox",
      ),
    link: (provider: string) =>
      request(`/auth/link/${provider}/confirm`, "POST"),
  };
  async customPortfolio(host: string, signal?: AbortSignal) {
    const { response: r, data } = await fetchJsonWithRecovery<{
      portfolio?: PortfolioSite;
      profile: Profile;
      destination?: PortfolioResolution;
    }>(
      `${API_ROOT}/portfolio-host/${encodeURIComponent(host)}`,
      { credentials: "omit", cache: "no-store" },
      { signal },
    );
    if (!r.ok) throw new Error("This portfolio is unavailable.");
    return data;
  }
}
