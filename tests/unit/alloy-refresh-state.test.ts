// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocked = vi.hoisted(() => ({
  app: {
    data: { session: { profileId: "first" }, blockedPeople: [] },
    appLoading: false,
    resources: { get: () => ({ snapshot: () => ({ data: mocked.access.data }) }) },
    account: undefined
  },
  access: {
    data: { full: true, active: false } as
      undefined | { full: boolean; active: boolean; amityConversationId?: string },
    error: undefined as Error | undefined,
    enabled: true,
    refresh: vi.fn(async () => {})
  },
  connections: 0,
  accountEvent: vi.fn(),
  liveExpired: undefined as undefined | (() => void),
  liveDenied: undefined as undefined | (() => void),
  bootstrap: vi.fn(),
  navigation: vi.fn(),
  preferences: vi.fn(),
  savePreferences: vi.fn(),
  summary: vi.fn(),
  conversationSummary: vi.fn(),
  community: vi.fn(),
  receiveBatch: undefined as undefined | ((batch: unknown) => Promise<void>),
  session: undefined as undefined | { receive: (event: unknown) => void }
}));
vi.mock("../../src/app/state", () => ({
  useApp: () => mocked.app,
  usePerson: () => ({ id: mocked.app.data.session.profileId, blockedIds: [] })
}));
vi.mock("../../src/app/usePageResource", () => ({
  usePageResource: () => ({ loading: false, error: undefined, refresh: vi.fn(), data: undefined })
}));
// Shared header and card modules construct the service clients, so the rest of the module stays real.
vi.mock("../../src/services/api", async importOriginal => ({
  ...(await importOriginal<typeof import("../../src/services/api")>()),
  request: vi.fn(),
  authClient: {}
}));
vi.mock("../../src/services/workspace", () => ({ workspaceServices: { preferences: vi.fn() } }));
vi.mock("../../src/components/ProfilePhotoField", () => ({ ProfilePhotoField: () => null }));
vi.mock("../../src/services/application", async importOriginal => ({
  ...(await importOriginal<typeof import("../../src/services/application")>()),
  currentApplication: () => "alloy",
  dispatchAccountEvent: mocked.accountEvent
}));
vi.mock("../../src/alloy/access", async importOriginal => ({
  ...(await importOriginal<typeof import("../../src/alloy/access")>()),
  useAlloyAccess: () => mocked.access
}));
vi.mock("../../src/alloy/live", () => ({
  connectAlloyLive: (
    _cursor: number,
    receive: (batch: unknown) => Promise<void>,
    expired: () => void,
    denied: () => void
  ) => {
    mocked.connections++;
    mocked.receiveBatch = receive;
    mocked.liveExpired = expired;
    mocked.liveDenied = denied;
    return () => {};
  }
}));
vi.mock("../../src/alloy/pageResources", () => ({ reconcilePageResources: vi.fn() }));
vi.mock("../../src/alloy/api", () => ({ alloyApi: mocked }));
vi.mock("../../src/alloy/delivery", () => ({
  MessagingSession: class {
    listeners = new Set<(event: unknown) => void>();
    conversations = {
      ids: () => [],
      messages: () => [],
      revision: () => 0,
      revalidate: async () => {}
    };
    constructor() {
      mocked.session = this;
    }
    resume() {}
    dispose() {}
    snapshot() {
      return [];
    }
    onEvent(listener: (event: unknown) => void) {
      this.listeners.add(listener);
      return () => this.listeners.delete(listener);
    }
    receive(event: unknown) {
      for (const listener of this.listeners) listener(event);
    }
  }
}));
import { AlloyProvider, useAlloy } from "../../src/alloy/state";
import { AlloyPreferencesProvider, useAlloyPreferences } from "../../src/alloy/preferences";
import { AlloySettings } from "../../src/alloy/Settings";
import { directConversations } from "../../src/alloy/conversations";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
const preferences = (textSize = "large") => ({
  revision: 1,
  appearance: { textSize, density: "comfortable", reducedMotion: false },
  notifications: { messages: true, mentions: true, communities: {} }
});
const base = (profileId = "first", textSize = "large") => ({
  profileId,
  preferences: preferences(textSize),
  messageNotificationsEnabled: true,
  departedOverrideIds: []
});
const empty = { conversations: [], communities: [] };
let root: Root,
  container: HTMLDivElement,
  state: ReturnType<typeof useAlloy>,
  settings: ReturnType<typeof useAlloyPreferences>;
let pendingBase: ReturnType<typeof deferred<ReturnType<typeof base>>>,
  pendingNavigation: ReturnType<typeof deferred<typeof empty>>;
function Consumer() {
  state = useAlloy();
  settings = useAlloyPreferences();
  return createElement(AlloySettings);
}
function render(path = "/alloy/settings") {
  root.render(
    createElement(
      MemoryRouter,
      { initialEntries: [path] },
      createElement(AlloyProvider, {
        children: createElement(AlloyPreferencesProvider, { children: createElement(Consumer) })
      })
    )
  );
}
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  mocked.app.data.session.profileId = "first";
  mocked.app.appLoading = false;
  localStorage.clear();
  pendingBase = deferred();
  pendingNavigation = deferred();
  mocked.bootstrap.mockReset().mockImplementation(() => pendingBase.promise);
  mocked.preferences.mockReset().mockResolvedValue(preferences());
  mocked.savePreferences.mockReset().mockResolvedValue({ ...preferences("small"), revision: 2 });
  mocked.navigation.mockReset().mockImplementation(() => pendingNavigation.promise);
  mocked.summary
    .mockReset()
    .mockResolvedValue({ profileId: "first", unread: 0, directUnread: 0, alerts: [] });
  mocked.conversationSummary.mockReset();
  mocked.community
    .mockReset()
    .mockResolvedValue({ community: { id: "other-hub", name: "Other Hub" } });
  mocked.receiveBatch = undefined;
  mocked.liveExpired = undefined;
  mocked.liveDenied = undefined;
  mocked.connections = 0;
  mocked.access.data = { full: true, active: false };
  mocked.access.error = undefined;
  mocked.access.enabled = true;
  mocked.access.refresh.mockReset().mockResolvedValue(undefined);
  mocked.accountEvent.mockReset();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

it("keeps the first settings read pending, then uses authorized preferences before unrelated navigation completes", async () => {
  await act(async () => render());
  expect(container.textContent).toContain("Loading Your Alloy Settings");
  expect(container.textContent).not.toContain("could not be loaded");
  expect(settings.ready).toBe(false);
  expect(settings.appearanceReady).toBe(false);
  await act(async () => pendingBase.resolve(base()));
  expect(state.home).toBeUndefined();
  expect(state.loading).toBe(true);
  expect(settings.ready).toBe(true);
  expect(settings.preferences.appearance.textSize).toBe("large");
  expect(container.textContent).toContain("Saved to your account across devices.");
  expect(mocked.bootstrap).toHaveBeenCalledTimes(1);
  expect(mocked.preferences).not.toHaveBeenCalled();
  await act(async () => pendingNavigation.resolve(empty));
  expect(state.home?.profileId).toBe("first");
});

it("uses only the current actor's appearance cache and ignores a previous actor's late bootstrap", async () => {
  localStorage.setItem("foundry:alloy:appearance:first", JSON.stringify(preferences().appearance));
  await act(async () => render());
  expect(settings.appearanceReady).toBe(true);
  expect(settings.ready).toBe(false);
  const previous = pendingBase,
    next = deferred<ReturnType<typeof base>>();
  mocked.bootstrap.mockImplementation(() => next.promise);
  mocked.app.data.session.profileId = "second";
  await act(async () => render());
  expect(settings.appearanceReady).toBe(false);
  expect(settings.ready).toBe(false);
  expect(state.bootstrap).toBeUndefined();
  await act(async () => previous.resolve(base("first")));
  expect(settings.ready).toBe(false);
  expect(state.bootstrap).toBeUndefined();
  await act(async () => next.resolve(base("second", "small")));
  expect(settings.ready).toBe(true);
  expect(settings.preferences.appearance.textSize).toBe("small");
  expect(JSON.parse(localStorage.getItem("foundry:alloy:appearance:first")!).textSize).toBe(
    "large"
  );
  expect(JSON.parse(localStorage.getItem("foundry:alloy:appearance:second")!).textSize).toBe(
    "small"
  );
});

it("shows a real failed bootstrap and recovers on retry without fabricating settings", async () => {
  await act(async () => render());
  await act(async () => pendingBase.reject(new Error("Settings service unavailable")));
  expect(settings.ready).toBe(false);
  expect(settings.appearanceReady).toBe(false);
  expect(container.textContent).toContain("Settings service unavailable");
  mocked.bootstrap.mockResolvedValue(base());
  pendingNavigation.resolve(empty);
  await act(async () => state.refresh());
  expect(settings.ready).toBe(true);
  expect(container.textContent).not.toContain("Settings service unavailable");
});

it("finishes a confirmed preference save while unrelated navigation remains pending", async () => {
  await act(async () => render());
  await act(async () => pendingBase.resolve(base()));
  await act(async () => settings.update({ appearance: { textSize: "small" } }));
  expect(settings.saving).toBe(false);
  expect(settings.preferences.appearance.textSize).toBe("small");
  expect(state.home).toBeUndefined();
});

it("does not apply an old account's late preference save to its replacement", async () => {
  await act(async () => render());
  await act(async () => pendingBase.resolve(base()));
  const response = deferred<ReturnType<typeof preferences>>();
  mocked.savePreferences.mockImplementation(() => response.promise);
  let saving!: Promise<void>;
  await act(async () => {
    saving = settings.update({ appearance: { textSize: "small" } });
  });
  mocked.app.data.session.profileId = "second";
  mocked.bootstrap.mockResolvedValue(base("second", "small"));
  await act(async () => render());
  await act(async () => {
    response.resolve(preferences("large"));
    await saving;
  });
  expect(state.bootstrap?.profileId).toBe("second");
  expect(settings.preferences.appearance.textSize).toBe("small");
});

it.each(["AUTH", "UNAUTHENTICATED", "MFA_REQUIRED", "PERMISSION", "NOT_FOUND"])(
  "clears confirmed preference readiness for an access failure: %s",
  async code => {
    await act(async () => render());
    await act(async () => pendingBase.resolve(base()));
    expect(settings.ready).toBe(true);
    await act(async () =>
      pendingNavigation.reject(Object.assign(new Error("Sign in again"), { code }))
    );
    expect(state.home).toBeUndefined();
    expect(settings.ready).toBe(false);
    expect(container.textContent).toContain("Sign in again");
  }
);

it("does not restore an in-flight bootstrap after an account access failure", async () => {
  await act(async () => render());
  await act(async () =>
    pendingNavigation.reject(
      Object.assign(new Error("Account unavailable"), { code: "PERMISSION" })
    )
  );
  await act(async () => pendingBase.resolve(base()));
  expect(state.bootstrap).toBeUndefined();
  expect(settings.ready).toBe(false);
  expect(container.textContent).toContain("Account unavailable");
});

it("clears current bootstrap evidence when the account summary denies access and fences admitted responses", async () => {
  const summary = deferred<unknown>();
  mocked.summary.mockImplementation(() => summary.promise);
  await act(async () => render());
  await act(async () => pendingBase.resolve(base()));
  expect(settings.ready).toBe(true);
  await act(async () =>
    summary.reject(Object.assign(new Error("Current assurance required"), { code: "MFA_REQUIRED" }))
  );
  expect(state.bootstrap).toBeUndefined();
  expect(state.routeContext).toBeUndefined();
  expect(settings.ready).toBe(false);
  expect(container.textContent).toContain("Current assurance required");
  // The still-admitted navigation cannot restore its earlier bootstrap snapshot.
  mocked.bootstrap.mockImplementation(() => new Promise(() => {}));
  await act(async () => pendingNavigation.resolve(empty));
  expect(state.bootstrap).toBeUndefined();
  expect(state.home).toBeUndefined();
});

it("resolves private route context without waiting for global navigation and clears it on revocation", async () => {
  const conversation = { id: "room", kind: "room", subject: "Authorized room", communityId: "hub" };
  const community = { id: "hub", name: "Authorized hub", permissions: {} };
  mocked.conversationSummary.mockResolvedValue(conversation);
  mocked.navigation.mockImplementation((scope: string) =>
    scope === "rooms"
      ? Promise.resolve({ conversations: [conversation], communities: [community] })
      : pendingNavigation.promise
  );
  await act(async () => render("/alloy/messages/room"));
  expect(state.home).toBeUndefined();
  expect(state.routeContext?.conversation?.subject).toBe("Authorized room");
  await act(async () =>
    mocked.session!.receive({ type: "community.revoked", communityId: "hub", seq: 1 })
  );
  expect(state.routeContext?.conversation).toBeUndefined();
  expect(state.routeContext?.community).toBeUndefined();
});

it("does not restore private header content from a response admitted before revocation", async () => {
  const selected = deferred<{ id: string; communityId: string; subject: string }>();
  mocked.conversationSummary.mockImplementation(() => selected.promise);
  mocked.navigation.mockImplementation((scope: string) =>
    scope === "rooms"
      ? Promise.resolve({ conversations: [], communities: [{ id: "hub", name: "Revoked hub" }] })
      : pendingNavigation.promise
  );
  await act(async () => render("/alloy/messages/room"));
  await act(async () =>
    mocked.session!.receive({ type: "community.revoked", communityId: "hub", seq: 1 })
  );
  await act(async () =>
    selected.resolve({ id: "room", communityId: "hub", subject: "Revoked room" })
  );
  expect(state.routeContext?.resolved).toBe(true);
  expect(state.routeContext?.conversation).toBeUndefined();
  expect(state.routeContext?.community).toBeUndefined();
});

it("keeps authorized contextual deep links separate from direct pages and live retention", async () => {
  const row = (id: string, input: Record<string, unknown> = {}) => ({
    id,
    kind: "group",
    subject: id,
    participantIds: ["first", "one", "two", "three"],
    unread: 1,
    readAt: {},
    permissions: {},
    updatedAt: "2026-11-03T12:00:00Z",
    ...input
  });
  const direct = Array.from({ length: 50 }, (_, index) =>
    row(`direct-${index}`, index === 0 ? { kind: "dm", service: "amity" } : {})
  );
  const project = row("project", { projectId: "project" });
  const hub = row("hub-chat", { communityId: "other-hub" }),
    support = row("support", { supportTicketId: "case" });
  mocked.bootstrap.mockResolvedValue(base());
  mocked.summary.mockResolvedValue({ profileId: "first", unread: 42, directUnread: 5, alerts: [] });
  mocked.conversationSummary.mockResolvedValue(project);
  const invitations = [direct[1], project, hub, support].map(conversation => ({
    ...conversation,
    id: `invite-${conversation.id}`,
    ownerId: "owner",
    createdAt: "2026-11-03T12:00:00Z"
  }));
  mocked.navigation.mockImplementation((scope: string) =>
    Promise.resolve(
      scope === "direct"
        ? { conversations: [...direct, project, hub, support], communities: [] }
        : scope === "invitations"
          ? { ...empty, conversationRequests: invitations }
          : empty
    )
  );
  await act(async () => render("/alloy/messages/project"));
  expect(state.routeContext?.conversation?.id).toBe("project");
  expect(state.home?.conversations.some(row => row.id === "project")).toBe(true);
  expect(directConversations(state.home!.conversations)).toHaveLength(50);
  expect(state.home?.conversations.some(row => row.id === "hub-chat" || row.id === "support")).toBe(
    false
  );
  expect(state.home?.conversationRequests?.map(row => row.id)).toEqual(["invite-direct-1"]);
  await act(async () => state.loadPage("direct"));
  expect(directConversations(state.home!.conversations)).toHaveLength(50);
  await act(async () => state.loadPage("invitations"));
  expect(state.home?.conversationRequests?.map(row => row.id)).toEqual(["invite-direct-1"]);
  await act(async () =>
    mocked.receiveBatch!({
      cursor: 2,
      events: [{ seq: 1, type: "conversation.updated", conversation: hub }]
    })
  );
  expect(state.home?.conversations.some(row => row.id === "hub-chat")).toBe(false);
  expect(directConversations(state.home!.conversations)).toHaveLength(50);
  await act(async () =>
    mocked.receiveBatch!({
      cursor: 3,
      events: [
        {
          seq: 2,
          type: "conversation.updated",
          conversation: { ...project, subject: "Updated project discussion" }
        }
      ]
    })
  );
  expect(state.home?.conversations.find(row => row.id === "project")?.subject).toBe(
    "Updated project discussion"
  );
  expect(directConversations(state.home!.conversations)).toHaveLength(50);
  expect(state.home?.directUnread).toBe(5);
});

it("uses refreshed navigation cursors while retaining unrelated Hub room pagination", async () => {
  let refreshed = false;
  mocked.bootstrap.mockResolvedValue(base());
  mocked.navigation.mockImplementation((scope: string) =>
    Promise.resolve({
      ...empty,
      next: scope === "rooms" ? "retained-room-page" : refreshed ? `fresh-${scope}` : undefined
    })
  );
  await act(async () => render());
  expect(state.home?.pages?.direct).toBeUndefined();
  await act(async () => state.loadPage("rooms", "retained-hub"));
  expect(state.home?.pages?.["rooms:retained-hub"]).toBe("retained-room-page");
  refreshed = true;
  await act(async () => state.refresh());
  expect(state.home?.pages?.direct).toBe("fresh-direct");
  expect(state.home?.pages?.hubs).toBe("fresh-hubs");
  expect(state.home?.pages?.invitations).toBe("fresh-invitations");
  expect(state.home?.pages?.["rooms:retained-hub"]).toBe("retained-room-page");
});

const alloyRequests = () =>
  mocked.summary.mock.calls.length +
  mocked.bootstrap.mock.calls.length +
  mocked.navigation.mock.calls.length +
  mocked.preferences.mock.calls.length +
  mocked.connections;

it("waits for the access decision before contacting Alloy", async () => {
  mocked.access.data = undefined;
  await act(async () => render("/alloy/home"));
  expect(alloyRequests()).toBe(0);
  expect(state.loading).toBe(true);
  expect(state.bootstrapLoading).toBe(true);
  mocked.access.data = { full: true, active: false };
  await act(async () => render("/alloy/home"));
  expect(mocked.summary).toHaveBeenCalledTimes(1);
  expect(mocked.connections).toBe(1);
});

it("keeps a Free member without a grant signed in and makes no Alloy request", async () => {
  mocked.access.data = { full: false, active: false };
  await act(async () => render("/alloy/home"));
  await act(async () => {
    window.dispatchEvent(new Event("focus"));
    window.dispatchEvent(new Event("online"));
  });
  expect(alloyRequests()).toBe(0);
  expect(state.loading).toBe(false);
  expect(state.bootstrapLoading).toBe(false);
  expect(state.error).toBe("");
  expect(mocked.accountEvent).not.toHaveBeenCalled();
});

it.each([
  ["Plus or Pro", { full: true, active: false }],
  ["a Free project collaborator", { full: false, active: true }],
  ["a retained Amity conversation", { full: false, active: false, amityConversationId: "amity" }]
])("opens live delivery for %s", async (_label, access) => {
  mocked.access.data = access;
  await act(async () => render("/alloy/home"));
  expect(mocked.summary).toHaveBeenCalledTimes(1);
  expect(mocked.connections).toBe(1);
});

it("treats a rejected live connection as lost access, never as an expired session", async () => {
  await act(async () => render("/alloy/home"));
  await act(async () => pendingBase.resolve(base()));
  await act(async () => pendingNavigation.resolve(empty));
  expect(state.home?.profileId).toBe("first");
  const requests = alloyRequests();
  mocked.access.refresh.mockImplementation(async () => {
    mocked.access.data = { full: false, active: false };
  });
  await act(async () => mocked.liveDenied!());
  expect(mocked.access.refresh).toHaveBeenCalledTimes(1);
  expect(mocked.accountEvent).not.toHaveBeenCalled();
  // The revoked grant arrives through the shared access read; Alloy settles without reloading.
  await act(async () => render("/alloy/home"));
  await act(async () => {
    window.dispatchEvent(new Event("focus"));
  });
  expect(alloyRequests()).toBe(requests);
  expect(state.home).toBeUndefined();
  expect(state.loading).toBe(false);
  expect(mocked.accountEvent).not.toHaveBeenCalled();
});

it("does not reconnect in a loop when a live rejection disagrees with the access read", async () => {
  await act(async () => render("/alloy/home"));
  await act(async () => pendingBase.resolve(base()));
  await act(async () => pendingNavigation.resolve(empty));
  await act(async () => mocked.liveDenied!());
  await act(async () => {
    window.dispatchEvent(new Event("focus"));
    window.dispatchEvent(new Event("online"));
  });
  expect(mocked.connections).toBe(1);
  expect(state.error).toContain("Live updates stopped");
  expect(state.home?.profileId).toBe("first");
  expect(mocked.accountEvent).not.toHaveBeenCalled();
});

it("ends the session only when the live connection reports expired authentication", async () => {
  await act(async () => render("/alloy/home"));
  await act(async () => pendingBase.resolve(base()));
  await act(async () => mocked.liveExpired!());
  expect(mocked.accountEvent).toHaveBeenCalledWith("foundry-session-expired", "alloy");
});

it("starts delivery after an upgrade without remounting the application", async () => {
  mocked.access.data = { full: false, active: false };
  await act(async () => render("/alloy/home"));
  expect(alloyRequests()).toBe(0);
  mocked.access.data = { full: true, active: false };
  await act(async () => render("/alloy/home"));
  await act(async () => pendingBase.resolve(base()));
  await act(async () => pendingNavigation.resolve(empty));
  expect(mocked.connections).toBe(1);
  expect(state.home?.profileId).toBe("first");
  expect(mocked.accountEvent).not.toHaveBeenCalled();
});
