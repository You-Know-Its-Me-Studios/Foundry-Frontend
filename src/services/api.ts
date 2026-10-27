import { ServiceError, type ErrorCode, type Profile } from "../domain/models";
import { isDemoHost } from "../domain/site-hosts";
import type { FoundryServices } from "./contracts";
import type { AccountIdentity } from "../domain/identity";
const configured =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";
export const API_ROOT = configured.replace(/\/+$/, "");
export const isLocalMockMode = import.meta.env.VITE_DATA_SOURCE === "mock";
export const isDemoSite =
  (typeof window !== "undefined" && isDemoHost(window.location.hostname)) ||
  (import.meta.env.DEV &&
    (import.meta.env.VITE_SHOWCASE === "true" ||
      import.meta.env.MODE === "showcase"));
export const API_BASE = API_ROOT + (isDemoSite ? "/showcase/domain" : "");
export const isDemoMode = isLocalMockMode || isDemoSite;
export type Account = AccountIdentity & {
  email: string;
  emailVerified: boolean;
  hasPassword: boolean;
  providers: string[];
  emailNotifications: boolean;
};
export type AuthSession = {
  profileId: string | null;
  csrfToken: string;
  account: Account | null;
  mfaChallenge?: { expiresAt: string; next: string };
};
export type MfaStatus = {
  enabled: boolean;
  configured: boolean;
  recoveryRemaining: number;
  enrolledAt?: string;
  adminRequired: boolean;
  recentPrimaryAuthentication: boolean;
  setupPending: boolean;
  emailConfirmation?: { confirmationId: string; expiresAt: string };
  revision: number;
};
export type MfaEnrollment = {
  enrollmentId: string;
  secret: string;
  uri: string;
  expiresAt: string;
  replacing: boolean;
};
export type MfaEnrollmentStart = MfaEnrollment | { confirmationRequired: true };
export type LoginResult =
  | { profileId: string; emailVerified: boolean; mfaRequired?: false }
  | { mfaRequired: true; expiresAt: string; next: string };
let csrfToken: string | undefined;
let initialization: Promise<AuthSession> | undefined;
async function session(): Promise<AuthSession> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/auth/session`, {
      credentials: "include",
      signal: AbortSignal.timeout(45000),
    });
  } catch {
    throw new ServiceError(
      "STORAGE",
      "Foundry could not open your session. Please retry.",
    );
  }
  if (!response.ok)
    throw new ServiceError(
      "STORAGE",
      "Foundry could not open your session. Please retry.",
    );
  const value = (await response.json()) as AuthSession;
  csrfToken = value.csrfToken;
  return value;
}
async function ready() {
  initialization ??= session().catch((e) => {
    initialization = undefined;
    throw e;
  });
  return initialization;
}
export async function request<T = void>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  if (!csrfToken) await ready();
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      credentials: "include",
      signal: AbortSignal.timeout(45000),
      headers: {
        ...(body instanceof FormData
          ? {}
          : body === undefined
            ? {}
            : { "Content-Type": "application/json" }),
        ...(method === "GET" ? {} : { "X-CSRF-Token": csrfToken! }),
      },
      ...(body === undefined
        ? {}
        : { body: body instanceof FormData ? body : JSON.stringify(body) }),
    });
  } catch {
    throw new ServiceError(
      "STORAGE",
      "Foundry could not be reached. Check your connection and retry.",
    );
  }
  if (!response.ok) {
    const result = await response.json().catch(() => undefined);
    const error = result?.error;
    if (response.status === 401) {
      csrfToken = undefined;
      initialization = undefined;
      window.dispatchEvent(new Event("foundry-session-expired"));
    }
    throw new ServiceError(
      (error?.code || "STORAGE") as ErrorCode,
      error?.message || "The request failed. Please retry.",
      error?.fields || {},
    );
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
const reinitialize = async () => {
  csrfToken = undefined;
  initialization = undefined;
  const value = await ready();
  window.dispatchEvent(new Event("foundry-account-changed"));
  return value;
};
export const authClient = {
  names: (name: string, handle: string) =>
    request<{ name: boolean; handle: boolean }>(
      `/auth/names?${new URLSearchParams({ name, handle })}`,
    ),
  registration: () =>
    request<{ name: string; next: string }>("/auth/registration"),
  async completeRegistration(name: string, handle: string) {
    const result = await request<{ next: string }>(
      "/auth/registration",
      "POST",
      { name, handle },
    );
    await reinitialize();
    return result;
  },
  session: () => session(),
  reconcileIdentity: () =>
    request<AccountIdentity>("/auth/identity/reconcile", "POST"),
  async login(email: string, password: string, next?: string) {
    const value = await request<LoginResult>("/auth/login", "POST", {
      email,
      password,
      ...(next ? { next } : {}),
    });
    await reinitialize();
    return value;
  },
  async register(input: {
    email: string;
    password: string;
    name: string;
    handle: string;
    intent: Profile["intent"];
  }) {
    const value = await request<{
      profile: Profile;
      emailStatus: "sent" | "failed";
    }>("/auth/register", "POST", input);
    await reinitialize();
    return value;
  },
  async logout() {
    await request("/auth/logout", "POST");
    await reinitialize();
  },
  verify: (token: string) => request("/auth/verify", "POST", { token }),
  resend: () => request("/auth/verification", "POST"),
  forgot: (email: string) =>
    request<{ message: string }>("/auth/forgot-password", "POST", { email }),
  async reset(token: string, password: string) {
    await request("/auth/reset-password", "POST", { token, password });
    await reinitialize();
  },
  async password(currentPassword: string, password: string) {
    await request("/auth/password", "POST", { currentPassword, password });
    await reinitialize();
  },
  settings: (emailNotifications: boolean) =>
    request("/auth/settings", "PATCH", { emailNotifications }),
  reauthenticate: (password: string) =>
    request("/auth/reauthenticate", "POST", { password }),
  link: (provider: "google" | "github") =>
    request<{ url: string }>(`/auth/link/${provider}`, "POST"),
  providerURL: (provider: "google" | "github", next: string) =>
    `${API_BASE}/auth/${provider}?next=${encodeURIComponent(next)}`,
  reauthenticationURL: (provider: "google" | "github") =>
    `${API_BASE}/auth/${provider}?reauth=true&next=${encodeURIComponent("/workspace/security")}`,
  mfa: {
    status: () => request<MfaStatus>("/auth/mfa"),
    enrollment: (code?: string) =>
      request<MfaEnrollmentStart>("/auth/mfa/enrollment", "POST", { code }),
    cancelEnrollment: () => request("/auth/mfa/enrollment/cancel", "POST"),
    confirmEmail: (confirmationId: string, code: string) =>
      request<{ confirmed: true }>("/auth/mfa/confirmation/email", "POST", {
        confirmationId,
        code,
      }),
    async confirm(enrollmentId: string, code: string) {
      const result = await request<{ recoveryCodes: string[] }>(
        "/auth/mfa/enrollment/confirm",
        "POST",
        { enrollmentId, code },
      );
      return result;
    },
    async recoveryCodes(code: string) {
      const result = await request<{ recoveryCodes: string[] }>(
        "/auth/mfa/recovery-codes",
        "POST",
        { code },
      );
      return result;
    },
    async disable(code: string) {
      await request("/auth/mfa/disable", "POST", { code });
    },
    async challenge(code: string) {
      const result = await request<{ profileId: string; next: string }>(
        "/auth/mfa/challenge",
        "POST",
        { code },
      );
      return result;
    },
    async cancel() {
      await request("/auth/mfa/cancel", "POST");
      await reinitialize();
    },
  },
};
export class HttpFoundry implements FoundryServices {
  async view() {
    await ready();
    return request<Awaited<ReturnType<FoundryServices["view"]>>>("/view");
  }
  session: FoundryServices["session"] = {
    enter: async (profileId) => {
      if (isDemoSite) {
        await request("/auth/demo", "POST", { profileId });
        await reinitialize();
        return;
      }
      throw new ServiceError("PERMISSION", "Sign in with your account.");
    },
    leave: () => authClient.logout(),
    register: async (input) => {
      if (isDemoSite) {
        const result = await request<Profile>(
          "/auth/demo-register",
          "POST",
          input,
        );
        await reinitialize();
        return result;
      }
      throw new ServiceError(
        "PERMISSION",
        "Create an account with an email address.",
      );
    },
  };
  catalog: FoundryServices["catalog"] = {
    projects: (f) => request("/catalog/projects", "POST", f || {}),
    people: (f) => request("/catalog/people", "POST", f || {}),
  };
  profiles: FoundryServices["profiles"] = {
    update: (b) => request("/profiles/me", "PATCH", b),
    block: (id, blocked) =>
      request(`/profiles/${id}/block`, "POST", { blocked }),
  };
  projects: FoundryServices["projects"] = {
    save: (input, roles, id) =>
      request(`/projects${id ? `/${id}` : ""}`, id ? "PATCH" : "POST", {
        input,
        roles,
      }),
    publish: (id) => request(`/projects/${id}/publish`, "POST"),
    setRecruitment: (id, state) =>
      request(`/projects/${id}/recruitment`, "PATCH", { state }),
    archive: (id) => request(`/projects/${id}/archive`, "POST"),
    setRoleStatus: (id, state) => request(`/roles/${id}`, "PATCH", { state }),
    updateTerms: (id, b) => request(`/projects/${id}/terms`, "POST", b),
  };
  recruitment: FoundryServices["recruitment"] = {
    expressInterest: (b) => request("/interest", "POST", b),
    reviewInterest: (id, action) =>
      request(`/interest/${id}`, "PATCH", { action }),
    apply: (b) => request("/applications", "POST", b),
    review: (id, status, trial) =>
      request(`/applications/${id}`, "PATCH", { status, trial }),
    withdraw: (id) => request(`/applications/${id}/withdraw`, "POST"),
    invite: (b) => request("/invitations", "POST", b),
    respondInvitation: (id, accept) =>
      request(`/invitations/${id}/respond`, "POST", { accept }),
    offer: (b, id) =>
      request(`/offers${id ? `/${id}/revisions` : ""}`, "POST", b),
    respondOffer: (id, revision, action, note) =>
      request(`/offers/${id}/respond`, "POST", { revision, action, note }),
    withdrawOffer: (id) => request(`/offers/${id}/withdraw`, "POST"),
  };
  progress: FoundryServices["progress"] = {
    saveUpdate: (pid, b, id) =>
      request(
        `/projects/${pid}/updates${id ? `/${id}` : ""}`,
        id ? "PATCH" : "POST",
        b,
      ),
    milestone: (pid, b, id) =>
      request(
        `/projects/${pid}/milestones${id ? `/${id}` : ""}`,
        id ? "PATCH" : "POST",
        b,
      ),
  };
  messaging: FoundryServices["messaging"] = {
    start: (projectId, personId, roleId) =>
      request("/conversations", "POST", { projectId, personId, roleId }),
    send: (id, body, mediaIds, clientId) =>
      request(`/conversations/${id}/messages`, "POST", {
        body,
        mediaIds,
        clientId,
      }),
    read: (id) => request(`/conversations/${id}/read`, "POST"),
  };
  library: FoundryServices["library"] = {
    saveSearch: (b) => request("/saved-searches", "POST", b),
    removeSearch: (id) => request(`/saved-searches/${id}`, "DELETE"),
    save: (kind, targetId, saved) =>
      request("/saved", "POST", { kind, targetId, saved }),
    follow: (projectId, followed) =>
      request("/follows", "POST", { projectId, followed }),
  };
  notifications: FoundryServices["notifications"] = {
    read: (id) => request("/notifications/read", "POST", { id }),
  };
  media: FoundryServices["media"] = {
    upload: (file) => {
      const body = new FormData();
      body.set("file", file);
      return request("/media", "POST", body);
    },
    url: async (id) => (await request<{ url: string }>(`/media/${id}/url`)).url,
    remove: (id) => request(`/media/${id}`, "DELETE"),
  };
  moderation: FoundryServices["moderation"] = {
    report: (b) => request("/reports", "POST", b),
    resolve: (id, outcome, note) =>
      request(`/reports/${id}/resolve`, "POST", { outcome, note }),
  };
  preview: FoundryServices["preview"] = {
    configure: async (input) => {
      if (isDemoSite) {
        await request("/preview/configure", "POST", input);
        return;
      }
      throw new ServiceError("PERMISSION", "Preview controls are unavailable.");
    },
    reset: async () => {
      if (isDemoSite) {
        await request("/preview/reset", "POST", { confirm: true });
        await reinitialize();
        return;
      }
      throw new ServiceError("PERMISSION", "Reset is unavailable.");
    },
  };
}
