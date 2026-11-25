import { request } from "./api";
export type WorkspaceArea =
  | "projects"
  | "recruitment"
  | "learning"
  | "content"
  | "storefront"
  | "library"
  | "teams"
  | "publishing";
export interface WorkspaceSummary {
  profileId: string;
  areas: WorkspaceArea[];
  ownedProjectIds: string[];
  ownedStoreCount?: number;
  managedStoreCount?: number;
  storeCount?: number;
  storeInvitationsCount?: number;
  stores: {
    id: string;
    name: string;
    owner: boolean;
    invitation: boolean;
    published: boolean;
  }[];
  attention: { label: string; count: number; href: string }[];
  counts: {
    projects: number;
    resources: number;
    sessions: number;
    feedback: number;
    submissions: number;
    promotions?: number;
    sponsorships?: number;
    bundles?: number;
    orders: number;
    /** 1 when the member has made any Marketplace product, otherwise 0. */
    products?: number;
  };
}
export interface NotificationSettings {
  emailEnabled: boolean;
  recruitment: boolean;
  messages: boolean;
  recruitmentEmail: boolean;
  messagesEmail: boolean;
  creatorInApp: boolean;
  creatorEmail: boolean;
  /** Alloy Home Activity: in the bell unless turned off; by email only when turned on. */
  home: boolean;
  homeEmail: boolean;
}

export const workspaceServices = {
  async summary(signal?: AbortSignal): Promise<WorkspaceSummary> {
    return request("/workspace/summary", "GET", undefined, { signal });

  },
  preferences: () =>
    request<NotificationSettings>("/workspace/preferences"),
  savePreferences: (value: NotificationSettings) =>
    request<NotificationSettings>("/workspace/preferences", "PATCH", value),
  resources: (page = 1, pageSize = 20, targetId?: string) =>
    request<{
      items: { id: string; title: string; summary: string; available: boolean }[];
      total: number;
      page: number;
      pageSize: number;
    }>(
      `/workspace/saved-resources?page=${page}&pageSize=${pageSize}${targetId ? `&targetId=${encodeURIComponent(targetId)}` : ""}`
    ),
  saveResource: (id: string, active: boolean) =>
    request("/workspace/saved-resources/" + encodeURIComponent(id), "POST", {
      active
    }),
  sessions: (page = 1, pageSize = 20, targetId?: string) =>
    request<{
      items: {
        id: string;
        title: string;
        summary: string;
        available: boolean;
        kind?: string;
        access?: "free" | "paid";
        price?: { amount: number; currency: "usd" };
        startsAt?: string;
        endsAt?: string;
        cancelledAt?: string;
      }[];
      total: number;
      page: number;
      pageSize: number;
    }>(
      `/workspace/saved-sessions?page=${page}&pageSize=${pageSize}${targetId ? `&targetId=${encodeURIComponent(targetId)}` : ""}`
    ),
  saveSession: (id: string, active: boolean) =>
    request<{ active: boolean; targetId: string }>(
      `/workspace/saved-sessions/${encodeURIComponent(id)}`,
      "POST",
      { active }
    )
};
