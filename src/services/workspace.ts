import { request, isLocalMockMode } from "./api";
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
  operations?: { moderation: boolean; administration: boolean };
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
}
async function localPreferences(value?: NotificationSettings): Promise<NotificationSettings> {
  const { services } = await import("./index"),
    { BrowserPersistence } = await import("./persistence"),
    adapter = new BrowserPersistence(),
    view = await services.view(),
    person = view.profiles.find(p => p.id === view.session.profileId);
  if (!person) throw new Error("Sign in to manage notification preferences.");
  if (value) {
    await services.profiles.update({
      notifications: {
        ...person.notifications,
        recruitment: value.recruitment,
        messages: value.messages
      }
    });
    await adapter.notificationPreferences(person.id, value);
  }
  const saved = await adapter.notificationPreferences(person.id);
  return {
    emailEnabled: value?.emailEnabled ?? saved?.emailEnabled ?? true,
    recruitment: value?.recruitment ?? person.notifications.recruitment,
    messages: value?.messages ?? person.notifications.messages,
    recruitmentEmail: value?.recruitmentEmail ?? saved?.recruitmentEmail ?? true,
    messagesEmail: value?.messagesEmail ?? saved?.messagesEmail ?? true,
    creatorInApp: value?.creatorInApp ?? saved?.creatorInApp ?? true,
    creatorEmail: value?.creatorEmail ?? saved?.creatorEmail ?? false
  };
}
export const workspaceServices = {
  async summary(signal?: AbortSignal): Promise<WorkspaceSummary> {
    if (!isLocalMockMode) return request("/workspace/summary", "GET", undefined, { signal });
    const { services } = await import("./index"),
      d = await services.view(),
      id = d.session.profileId!;
    const projects = d.projects.filter(
      p => p.ownerId === id || d.memberships.some(m => m.profileId === id && m.projectId === p.id)
    );
    return {
      profileId: id,
      areas: [
        ...(projects.length ? ["projects" as const] : []),
        ...(d.applications.length || d.invitations.length || d.offers.length
          ? ["recruitment" as const]
          : [])
      ],
      ownedProjectIds: d.projects.filter(p => p.ownerId === id).map(p => p.id),
      stores: [],
      attention: [],
      counts: {
        projects: projects.length,
        resources: 0,
        sessions: 0,
        feedback: 0,
        submissions: 0,
        orders: 0
      }
    };
  },
  preferences: () =>
    isLocalMockMode ? localPreferences() : request<NotificationSettings>("/workspace/preferences"),
  savePreferences: (value: NotificationSettings) =>
    isLocalMockMode
      ? localPreferences(value)
      : request<NotificationSettings>("/workspace/preferences", "PATCH", value),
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
