// @vitest-environment jsdom
import { act, createElement, Fragment, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AuthSession } from "../services/api";
import type { Profile, ViewData } from "../domain/models";
import type { PublicSnapshot } from "./publicSnapshot";

const mocks = vi.hoisted(() => ({
  user: null as string | null,
  view: vi.fn(),
  session: vi.fn(),
  summary: vi.fn(),
  notifications: vi.fn(),
  notificationSummary: vi.fn(),
  reconcile: vi.fn(),
  retryListeners: new Set<() => void>()
}));
vi.mock("../services", () => ({ services: { view: mocks.view } }));
vi.mock("../services/workspace", () => ({
  workspaceServices: { summary: mocks.summary }
}));
vi.mock("../services/api", () => ({
  authClient: { session: mocks.session, reconcileIdentity: mocks.reconcile },


}));
vi.mock("../services/connection", () => ({
  connectionRecovery: {
    getSnapshot: () => ({ status: "idle" }),
    // Matches the real recovery: with no failed connection there is nothing to retry.
    retry: () => false,
    subscribeRetry: (listener: () => void) => {
      mocks.retryListeners.add(listener);
      return () => mocks.retryListeners.delete(listener);
    }
  },
  withReadScope: (_signal: AbortSignal, loader: () => Promise<unknown>) => loader(),
  isRequestCancelled: (error: Error) => error.name === "AbortError"
}));
vi.mock("../services/data", async importOriginal => ({
  ...(await importOriginal<typeof import("../services/data")>()),
  notificationServices: { list: mocks.notifications, summary: mocks.notificationSummary }
}));
import { AppProvider, useApp, useNotificationSummary } from "./state";
import { RequireSession } from "../components/ui";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => {
    resolve = done;
  });
  return { promise, resolve };
}
function session(profileId: string | null): AuthSession {
  return {
    application: "foundry",
    providers: [],
    profileId,
    csrfToken: "isolated-csrf",
    account: profileId
      ? {
          email: `${profileId}@example.test`,
          emailVerified: true,
          hasPassword: true,
          providers: [],
          emailNotifications: false,
          identityRevision: 1,
          identityVerified: false
        }
      : null
  };
}
function profile(id: string): Profile {
  return {
    id,
    name: id,
    handle: id,
    headline: "",
    bio: "",
    disciplines: [],
    skills: [],
    tools: [],
    interests: [],
    availability: "unset",
    hours: 0,
    timezone: "",
    workingHours: "",
    overlapStart: 0,
    overlapEnd: 0,
    compensationPreferences: [],
    aiWorkflow: [],
    portfolio: [],
    visibility: "private",
    showTimezone: false,
    notifications: { recruitment: true, messages: true },
    blockedIds: [],
    onboardingComplete: false,
    intent: "explore",
    projectInterests: [],
    technologyExperience: [],
    professionalExperience: [],
    shippedWork: [],
    education: [],
    openness: []
  };
}
function view(profileId: string | null, revision = 1): ViewData {
  return {
    schemaVersion: 6,
    revision,
    session: { profileId },

    profiles: profileId ? [profile(profileId)] : [],
    projects: [],
    roles: [],
    applications: [],
    expressionsOfInterest: [],
    savedSearches: [],
    invitations: [],
    offers: [],
    memberships: [],
    updates: [],
    milestones: [],
    saved: [],
    notifications: [],
    media: [],
    reports: [],
    blockedPeople: []
  };
}
let root: Root, container: HTMLDivElement;
let latest: ReturnType<typeof useApp>, latestSummary: ReturnType<typeof useNotificationSummary>;
let observed: string[];
function Probe() {
  const state = useApp();
  latest = state;
  latestSummary = useNotificationSummary();
  useEffect(() => {
    observed.push(`${state.data.session.profileId || "none"}/${state.account?.email || "none"}`);
  }, [state.data, state.account]);
  return createElement(
    Fragment,
    {},
    createElement(
      "span",
      { "data-status": true },
      state.appLoading
        ? "unknown"
        : state.mfaChallenge
          ? "mfa"
          : state.data.session.profileId || "anonymous"
    ),
    createElement("span", { "data-error": true }, state.loadError),
    createElement("input", {
      "aria-label": "Unfinished Draft",
      defaultValue: ""
    }),
    createElement(RequireSession, {
      children: createElement("p", {}, "Protected Content")
    })
  );
}
async function mount(publicSnapshot?: PublicSnapshot) {
  await act(async () =>
    root.render(
      createElement(
        MemoryRouter,
        {},
        createElement(AppProvider, { children: createElement(Probe), publicSnapshot })
      )
    )
  );
}
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  vi.clearAllMocks();
  mocks.user = null;
  mocks.view.mockReset().mockImplementation(() => Promise.resolve(view(mocks.user)));
  mocks.session.mockReset().mockImplementation(() => Promise.resolve(session(mocks.user)));
  mocks.summary
    .mockReset()
    .mockImplementation(() => Promise.resolve({ profileId: mocks.user, areas: [], stores: [] }));
  mocks.notifications.mockReset().mockImplementation(async () => ({
    profileId: mocks.user,
    items: [],
    total: 0,
    unread: 0,
    cutoff: "boundary",
    page: 1,
    pageSize: 6
  }));
  mocks.notificationSummary.mockReset().mockImplementation(async () => ({
    profileId: mocks.user,
    unread: 0,
    total: 0,
    cutoff: "boundary"
  }));
  observed = [];
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  expect(mocks.retryListeners.size).toBe(0);
});
it("renders children immediately but keeps an unresolved account distinct from signed out", async () => {
  const pending = deferred<AuthSession>();
  mocks.session.mockReturnValueOnce(pending.promise);
  await mount();
  expect(container.querySelector("[data-status]")?.textContent).toBe("unknown");
  expect(container.querySelector("input")).not.toBeNull();
  expect(container.textContent).not.toContain("Sign In to Continue");
  // The view is read alongside the session, not after it.
  expect(mocks.view).toHaveBeenCalledOnce();
  await act(async () => pending.resolve(session(null)));
  expect(container.querySelector("[data-status]")?.textContent).toBe("anonymous");
  expect(container.textContent).toContain("Sign In to Continue");
  expect(mocks.summary).not.toHaveBeenCalled();
});

function publicSnapshot(): PublicSnapshot {
  const data = view(null);
  data.profiles = [{ ...profile("public-orientation"), visibility: "public" }];
  return {
    version: 1,
    location: window.location.pathname + window.location.search,
    data,
    resources: [{ key: "catalog:false:", data: { items: [], total: 0 } }]
  };
}
it("uses public orientation only initially and never resurrects it after an account clear", async () => {
  mocks.user = "member-a";
  const initial = deferred<AuthSession>();
  mocks.session.mockReturnValueOnce(initial.promise);
  await mount(publicSnapshot());
  expect(latest.data.profiles.map(profile => profile.id)).toEqual(["public-orientation"]);
  expect(latest.account).toBeNull();
  expect(latest.appLoading).toBe(true);
  expect(latest.publicPresentation).toBe(true);
  await act(async () => initial.resolve(session("member-a")));
  expect(latest.account?.email).toBe("member-a@example.test");
  const next = deferred<AuthSession>();
  mocks.user = "member-b";
  mocks.session.mockReturnValueOnce(next.promise);
  await act(async () =>
    window.dispatchEvent(
      new CustomEvent("foundry-account-changed", { detail: { application: "foundry" } })
    )
  );
  expect(latest.appLoading).toBe(true);
  expect(latest.account).toBeNull();
  expect(latest.data.profiles).toEqual([]);
  expect(latest.publicPresentation).toBe(false);
  expect(latest.resources.get("catalog:false:").snapshot().data).toBeUndefined();
  await act(async () => next.resolve(session("member-b")));
  expect(latest.data.profiles.map(profile => profile.id)).toEqual(["member-b"]);
});
it("clears public orientation when the initial session and view do not agree", async () => {
  mocks.user = "member-a";
  mocks.view.mockResolvedValueOnce(view("member-b"));
  await mount(publicSnapshot());
  expect(latest.loadError).toContain("session changed");
  expect(latest.data.profiles).toEqual([]);
  expect(latest.account).toBeNull();
  expect(latest.publicPresentation).toBe(false);
});
it("coalesces focus while pending and installs account and scoped view together", async () => {
  mocks.user = "member-a";
  const pending = deferred<ViewData>();
  mocks.view.mockReturnValueOnce(pending.promise);
  await mount();
  await act(async () => {
    window.dispatchEvent(new Event("focus"));
    window.dispatchEvent(new Event("focus"));
  });
  expect(mocks.session).toHaveBeenCalledOnce();
  expect(latest.account).toBeNull();
  expect(latest.appLoading).toBe(true);
  await act(async () => pending.resolve(view("member-a")));
  expect(latest.data.session.profileId).toBe("member-a");
  expect(latest.account?.email).toBe("member-a@example.test");
  expect(observed).toEqual(["none/none", "member-a/member-a@example.test"]);
  const signal = mocks.session.mock.calls[0][0];
  expect(mocks.view.mock.calls[0][0]).toBe(signal);
  expect(mocks.summary).not.toHaveBeenCalled();
});
it("preserves loaded content and draft input after a transient background failure", async () => {
  mocks.user = "member-a";
  await mount();
  const input = container.querySelector("input")!;
  input.value = "Keep these edits";
  mocks.session.mockRejectedValueOnce(new Error("Connection interrupted"));
  await act(async () => {
    window.dispatchEvent(new Event("focus"));
  });
  expect(latest.appLoading).toBe(false);
  expect(latest.data.session.profileId).toBe("member-a");
  expect(container.textContent).toContain("Protected Content");
  expect(container.querySelector("input")).toBe(input);
  expect(input.value).toBe("Keep these edits");
  expect(latest.loadError).toBe("Connection interrupted");
  const resumed = deferred<AuthSession>();
  mocks.session.mockReturnValueOnce(resumed.promise);
  await act(async () => {
    mocks.retryListeners.forEach(listener => listener());
  });
  expect(latest.loadError).toBeUndefined();
  expect(latest.appLoading).toBe(false);
  expect(container.querySelector("input")).toBe(input);
  await act(async () => resumed.resolve(session("member-a")));
  expect(mocks.summary).not.toHaveBeenCalled();
});
it("keeps workspace summaries outside account bootstrap", async () => {
  mocks.user = "member-a";
  mocks.summary.mockRejectedValueOnce(new Error("Workspace could not load"));
  await mount();
  expect(latest.appLoading).toBe(false);
  expect(latest.account?.email).toBe("member-a@example.test");
  expect(container.textContent).toContain("Protected Content");
  expect(mocks.summary).not.toHaveBeenCalled();
  expect(latest.loadError).toBeUndefined();
});
it("clears old private state on account changes and ignores a late old-account response", async () => {
  mocks.user = "member-a";
  await mount();
  const oldRead = deferred<ViewData>();
  mocks.view.mockReturnValueOnce(oldRead.promise);
  await act(async () => {
    void latest.refresh();
  });
  const oldSignal = mocks.view.mock.calls[1][0] as AbortSignal;
  const newRead = deferred<ViewData>();
  mocks.user = "member-b";
  mocks.view.mockReturnValueOnce(newRead.promise);
  await act(async () => {
    window.dispatchEvent(new Event("foundry-account-changed"));
  });
  expect(oldSignal.aborted).toBe(true);
  expect(latest.appLoading).toBe(true);
  expect(latest.account).toBeNull();
  expect(latest.data.profiles).toEqual([]);
  expect(container.textContent).not.toContain("Protected Content");
  await act(async () => newRead.resolve(view("member-b")));
  await act(async () => oldRead.resolve(view("member-a", 100)));
  expect(latest.account?.email).toBe("member-b@example.test");
  expect(latest.data.session.profileId).toBe("member-b");
  expect(latest.data.revision).toBe(1);
});
it("does not install mismatched session/view identities and recovers through a fresh read", async () => {
  mocks.user = "member-a";
  mocks.view.mockResolvedValueOnce(view("member-b"));
  await mount();
  expect(latest.appLoading).toBe(true);
  expect(latest.account).toBeNull();
  expect(latest.loadError).toContain("session changed");
  expect(container.textContent).not.toContain("Protected Content");
  await act(async () => latest.refresh());
  expect(latest.data.session.profileId).toBe("member-a");
  expect(latest.loadError).toBeUndefined();
});
it("retries /view once when /auth/session adopts a sign-in while parallel /view returned anonymous", async () => {
  mocks.user = "member-a";
  mocks.view.mockResolvedValueOnce(view(null));
  await mount();
  expect(mocks.view).toHaveBeenCalledTimes(2);
  expect(latest.appLoading).toBe(false);
  expect(latest.loadError).toBeUndefined();
  expect(latest.data.session.profileId).toBe("member-a");
  expect(latest.account?.email).toBe("member-a@example.test");
});
it("exposes only the MFA challenge until authentication completes", async () => {
  mocks.session.mockResolvedValueOnce({
    ...session(null),
    mfaChallenge: {
      expiresAt: "2030-01-01T00:00:00Z",
      next: "/workspace"
    }
  });
  await mount();
  expect(latest.appLoading).toBe(false);
  expect(latest.account).toBeNull();
  expect(container.querySelector("[data-status]")?.textContent).toBe("mfa");
  expect(container.querySelector('a[href="/sign-in/mfa"]')).not.toBeNull();
  expect(container.textContent).not.toContain("Protected Content");
  expect(mocks.summary).not.toHaveBeenCalled();
});
it("queues a fresh read after a concurrent mutation without replaying the mutation", async () => {
  mocks.user = "member-a";
  await mount();
  const olderRead = deferred<ViewData>();
  mocks.view.mockReturnValueOnce(olderRead.promise).mockResolvedValueOnce(view("member-a", 3));
  await act(async () => {
    void latest.refresh();
  });
  const mutation = vi.fn(async () => {
    const reads: Promise<unknown>[] = [];
    window.dispatchEvent(
      new CustomEvent("foundry-data-mutated", {
        detail: { path: "/profiles/me", waitUntil: (read: Promise<unknown>) => reads.push(read) }
      })
    );
    await Promise.all(reads);
    return "saved";
  });
  let completion!: Promise<string>;
  await act(async () => {
    completion = latest.act(mutation);
  });
  expect(mocks.view).toHaveBeenCalledTimes(2);
  await act(async () => {
    olderRead.resolve(view("member-a", 2));
    await completion;
  });
  expect(mutation).toHaveBeenCalledOnce();
  expect(mocks.view).toHaveBeenCalledTimes(3);
  expect(latest.data.revision).toBe(3);
  expect(mocks.summary).not.toHaveBeenCalled();
});
it("does not let an initial failure become an anonymous account or sign-in prompt", async () => {
  mocks.session.mockRejectedValueOnce(new Error("Connection interrupted"));
  await mount();
  expect(latest.appLoading).toBe(true);
  expect(latest.data.session.profileId).toBeNull();
  expect(container.textContent).not.toContain("Sign In to Continue");
  expect(latest.loadError).toBe("Connection interrupted");
});
it("cancels a dismissed notification read and cannot install its late result", async () => {
  mocks.user = "member-a";
  await mount();
  const pending = deferred<{
    profileId: string;
    items: ViewData["notifications"];
    total: number;
    unread: number;
    cutoff: string;
    page: number;
    pageSize: number;
  }>();
  mocks.notifications.mockReturnValueOnce(pending.promise);
  const controller = new AbortController();
  let completion!: Promise<void>;
  await act(async () => {
    completion = latest.refreshNotifications(controller.signal);
  });
  controller.abort();
  expect(controller.signal.aborted).toBe(true);
  const late = {
    profileId: "member-a",
    items: [{ id: "stale" }] as ViewData["notifications"],
    total: 1,
    unread: 1,
    cutoff: "late",
    page: 1,
    pageSize: 6
  };
  await act(async () => {
    pending.resolve(late);
    await completion;
  });
  expect(latest.data.notifications).toEqual([]);
});

it("does not start optional notification reads during required setup and resumes them after authoritative completion", async () => {
  mocks.user = "member-a";
  mocks.session.mockImplementation(async () => {
    const value = session(mocks.user);
    return { ...value, account: { ...value.account!, onboardingRequired: true } };
  });
  await mount();
  await act(async () => {
    await latestSummary.refreshNotificationSummary();
    await latest.refreshNotifications();
  });
  expect(mocks.notificationSummary).not.toHaveBeenCalled();
  expect(mocks.notifications).not.toHaveBeenCalled();
  expect(latest.account?.onboardingRequired).toBe(true);
  mocks.session.mockImplementation(async () => session(mocks.user));
  await act(async () => {
    await latest.refresh();
    await latestSummary.refreshNotificationSummary();
  });
  expect(mocks.notificationSummary).toHaveBeenCalledOnce();
  expect(latestSummary.notificationSummary?.profileId).toBe("member-a");
});

it("rechecks newly required onboarding in place without clearing the authenticated interface", async () => {
  mocks.user = "member-a";
  await mount();
  const reads = mocks.view.mock.calls.length,
    next = deferred<AuthSession>();
  mocks.session.mockReturnValueOnce(next.promise);
  await act(async () => {
    window.dispatchEvent(
      new CustomEvent("foundry-onboarding-required", { detail: { application: "foundry" } })
    );
  });
  expect(latest.appLoading).toBe(false);
  expect(latest.data.session.profileId).toBe("member-a");
  await act(async () => {
    const value = session("member-a");
    next.resolve({ ...value, account: { ...value.account!, onboardingRequired: true } });
  });
  expect(latest.account?.onboardingRequired).toBe(true);
  expect(mocks.view).toHaveBeenCalledTimes(reads);
  const checks = mocks.session.mock.calls.length;
  await act(async () => {
    window.dispatchEvent(
      new CustomEvent("foundry-onboarding-required", { detail: { application: "foundry" } })
    );
  });
  expect(mocks.session).toHaveBeenCalledTimes(checks);
});
