// @vitest-environment jsdom
import { act, createContext } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  let releasePeople = () => {};
  return {
    app: {
      appLoading: false,
      loadError: undefined as string | undefined,
      refresh: async () => {},
      mfaChallenge: undefined,
      account: {
        id: "acc-me",
        profileId: "me",
        email: "me@example.test",
        emailVerified: true
      },
      data: { session: { profileId: "me" } }
    },
    alloy: {} as Record<string, unknown>,
    settings: {} as Record<string, unknown>,
    platform: null as unknown,
    openAmityWidget: vi.fn(),
    /** People's code arrives only once a test releases it. */
    peopleCode: new Promise<void>(resolve => {
      releasePeople = resolve;
    }),
    releasePeople: () => releasePeople()
  };
});
vi.mock("../app/state", () => ({
  AppContext: createContext(null),
  useApp: () => mocks.app,
  usePerson: () => (mocks.app.appLoading ? undefined : { id: "me", name: "Morgan Lee", avatar: "" }),
  useWorkspaceSummary: () => ({ workspaceLoading: false })
}));
vi.mock("../components/NotificationMenu", () => ({ NotificationMenu: () => null }));
vi.mock("../app/usePageScroll", () => ({ usePageScroll: () => {} }));
vi.mock("./state", () => ({
  useAlloy: () => mocks.alloy,
  useResource: () => ({
    data: undefined,
    loading: false,
    loaded: false,
    error: "",
    refresh: async () => {},
    loadMore: async () => {}
  }),
  useAction: () => ({
    run: async (action: () => Promise<unknown>) => action(),
    pending: false,
    error: "",
    clearError: () => {}
  }),
  AlloyProvider: ({ children }: { children: unknown }) => children,
  humanDate: () => ""
}));
vi.mock("./preferences", () => ({
  AlloyPreferencesProvider: ({ children }: { children: unknown }) => children,
  useAlloyPreferences: () => mocks.settings
}));
vi.mock("./Tooltips", () => ({ AlloyTooltips: () => null }));
vi.mock("../platform/state", () => ({
  usePlatformState: () => mocks.platform
}));
vi.mock("./api", () => ({ alloyApi: { activity: vi.fn(async () => ({ conversations: [], requests: [] })) } }));
vi.mock("./homeApi", async importOriginal => {
  const actual = await importOriginal<typeof import("./homeApi")>();
  return {
    ...actual,
    homeApi: {
      ...actual.homeApi,
      feed: vi.fn(async () => ({ items: [] })),
      rail: vi.fn(async () => ({ marketplace: [], projects: [], builders: [] })),
      unread: vi.fn(async () => ({ unread: 0 }))
    }
  };
});
vi.mock("../amity/amityWidgetStore", async importOriginal => {
  const actual = await importOriginal<typeof import("../amity/amityWidgetStore")>();
  return {
    ...actual,
    useAmityAvailability: () => ({ checked: true, enabled: true }),
    openAmityWidget: (...args: unknown[]) => mocks.openAmityWidget(...args)
  };
});
vi.mock("./Conversation", () => ({
  Conversations: () => <h1>Direct Messages</h1>,
  NewConversationScreen: () => null,
  ConversationScreen: () => <h1>Conversation Screen</h1>
}));
vi.mock("./Communities", () => ({ Communities: () => null, CommunitySetup: () => null }));
vi.mock("./CommunityManagement", () => ({
  CommunityScreen: () => <h1>Hub Screen</h1>,
  CommunitySettings: () => null,
  InviteScreen: () => null
}));
vi.mock("./Amity", () => ({ AmityScreen: () => null, AmityUsageScreen: () => null }));
vi.mock("./Settings", () => ({ AlloySettings: () => <h1>Alloy Settings</h1> }));
vi.mock("./People", async () => {
  await mocks.peopleCode;
  return { PeopleDirectory: () => <h1>People Directory</h1> };
});
vi.mock("./Search", () => ({ SearchScreen: () => null }));
vi.mock("../uploads/UploadManager", () => ({ UploadManagerHost: () => null }));
vi.mock("../usage/UsageLimitNotice", () => ({ UsageLimitNotice: () => null }));
import { AlloyApp } from "./AlloyApp";
import { AlloyCommandPalette } from "./AlloyCommandPalette";
import {
  ShellBreadcrumbProvider,
  UnifiedShellProvider,
  useCurrentShellBreadcrumb
} from "../components/shell/shellContext";
import { AgentAccessSettings } from "./AgentAccess";
import {
  countInboxAttention,
  countInboxBadge,
  countInboxMessages
} from "./ConversationDirectory";
import { rememberHubRoom, useTransientRailCollapse } from "./PageContext";

let root: Root, container: HTMLDivElement;
const home = { profileId: "me", conversations: [], communities: [], requests: [], pages: {} };
const appearance = { textSize: "standard", density: "comfortable" };
const render = (path: string) =>
  act(async () =>
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="alloy/*" element={<AlloyApp />} />
        </Routes>
      </MemoryRouter>
    )
  );
const rerender = () =>
  act(async () =>
    root.render(
      <MemoryRouter>
        <Routes>
          <Route path="alloy/*" element={<AlloyApp />} />
        </Routes>
      </MemoryRouter>
    )
  );
const main = () => container.querySelector<HTMLElement>("#alloy-main")!;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  // jsdom lacks showModal/close on HTMLDialogElement; stub cleanly for PhoneNav & CommandPalette tests.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {}
  }));
  mocks.app.appLoading = false;
  mocks.app.loadError = undefined;
  mocks.platform = null;
  mocks.openAmityWidget.mockReset();
  mocks.alloy = {
    home,
    loading: false,
    error: "",
    routeContext: undefined,
    refresh: vi.fn(async () => {}),
    loadPage: vi.fn(async () => {})
  };
  mocks.settings = {
    preferences: { appearance },
    appearanceReady: true,
    error: "",
    refresh: vi.fn(async () => {})
  };
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  document.documentElement.removeAttribute("data-rail");
  vi.unstubAllGlobals();
});

it("renders the single-rail shell with no legacy sidebar or context toolbar and opens mobile Your Hubs sheet", async () => {
  mocks.alloy = {
    ...mocks.alloy,
    home: {
      ...home,
      communities: [
        {
          id: "orbit",
          name: "Orbit Crew",
          joined: true,
          template: "project",
          memberCount: 4,
          unread: 3,
          permissions: {}
        }
      ]
    }
  };
  await render("/alloy");
  expect(container.querySelector(".alloy-sidebar")).toBeNull();
  expect(container.querySelector(".alloy-context-toolbar")).toBeNull();

  const railLabels = [...container.querySelectorAll(".app-rail .app-rail-label")].map(el =>
    el.textContent?.trim()
  );
  expect(railLabels).toEqual(
    expect.arrayContaining(["Pulse", "Home", "Inbox", "Orbit Crew, 3 unread", "Create a Hub", "Explore Hubs", "Settings"])
  );
  expect(railLabels).not.toContain("Jump to…");

  // Mobile PhoneNav bottom tabs: Home, Pulse, Inbox, Hubs, More
  const tabLabels = [...container.querySelectorAll(".phone-tabs .phone-tab-label")].map(el =>
    el.textContent?.trim()
  );
  expect(tabLabels).toEqual(["Home", "Pulse", "Inbox", "Hubs, 3 unread", "More"]);

  const hubsTab = [...container.querySelectorAll<HTMLButtonElement>(".phone-tabs button.phone-tab")].find(
    btn => btn.textContent?.includes("Hubs")
  )!;
  await act(async () => hubsTab.click());
  const openDialog = container.querySelector<HTMLDialogElement>("dialog.phone-drawer[open]");
  expect(openDialog?.textContent).toContain("Your Hubs");
  expect(openDialog?.textContent).toContain("Orbit Crew");
  expect(openDialog?.textContent).toContain("Create a Hub");
  expect(openDialog?.textContent).toContain("Explore Hubs");
});

it("applies transient rail collapse locally without mutating the shared foundry_rail cookie", async () => {
  function TransientTrigger({ active }: { active: boolean }) {
    useTransientRailCollapse(active);
    return null;
  }
  const cookieBefore = document.cookie;
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/alloy"]}>
        <TransientTrigger active />
        <Routes>
          <Route path="alloy/*" element={<AlloyApp />} />
        </Routes>
      </MemoryRouter>
    )
  );
  const rail = container.querySelector(".app-rail");
  expect(rail?.getAttribute("data-rail-transient")).toBe("collapsed");
  expect(document.documentElement.getAttribute("data-rail")).toBeNull();
  expect(document.cookie).toBe(cookieBefore);

  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/alloy"]}>
        <TransientTrigger active={false} />
        <Routes>
          <Route path="alloy/*" element={<AlloyApp />} />
        </Routes>
      </MemoryRouter>
    )
  );
  expect(container.querySelector(".app-rail")?.getAttribute("data-rail-transient")).toBeNull();
});

it("shows one loading state on entry while a conversation's context resolves, then wraps DMs in the unified Inbox", async () => {
  await render("/alloy/messages/launch");
  expect(container.querySelector(".alloy-inbox-shell")).toBeNull();
  expect(container.querySelector(".alloy-pending .family-bar")).not.toBeNull();
  expect(main().querySelector('[role="status"]')?.textContent).toBe("Opening Alloy…");
  expect(container.textContent).not.toContain("Conversation Screen");
  mocks.alloy = {
    ...mocks.alloy,
    routeContext: {
      profileId: "me",
      route: "/alloy/messages/launch",
      resolved: true,
      error: "",
      conversation: { id: "launch", kind: "dm", subject: "Launch plan", unread: 0, participantIds: ["me", "sam"], readAt: {}, permissions: {} }
    }
  };
  await rerender();
  expect(container.querySelector(".alloy-inbox-shell")).not.toBeNull();
  expect(container.querySelector('.alloy-inbox-shell a[href="/alloy/messages"]')).not.toBeNull();
  expect(container.querySelector(".alloy-pending")).toBeNull();
  expect(main().hasAttribute("aria-busy")).toBe(false);
  expect(main().querySelector("h1")?.textContent).toBe("Conversation Screen");
});

it("shows one loading state on entry while a Hub's context resolves, then renders HubHeader with remembered room", async () => {
  rememberHubRoom("orbit", "room-dev");
  await render("/alloy/communities/orbit");
  expect(container.querySelector(".alloy-hub-header")).toBeNull();
  expect(main().querySelector('[role="status"]')?.textContent).toBe("Opening Alloy…");
  expect(container.textContent).not.toContain("Hub Screen");
  mocks.alloy = {
    ...mocks.alloy,
    home: {
      ...home,
      communities: [
        { id: "orbit", name: "Orbit Crew", joined: true, template: "project", ownerId: "me", permissions: { owner: true }, roles: [], visibility: "private", description: "" }
      ],
      conversations: [
        { id: "room-general", kind: "room", subject: "general", communityId: "orbit", unread: 0, participantIds: [], readAt: {}, permissions: {} },
        { id: "room-dev", kind: "room", subject: "dev", communityId: "orbit", unread: 2, participantIds: [], readAt: {}, permissions: {} }
      ]
    }
  };
  await rerender();
  const hubHeader = container.querySelector(".alloy-hub-header");
  expect(hubHeader?.getAttribute("aria-label")).toBe("Orbit Crew Hub Navigation");
  expect(hubHeader?.querySelector('a[href="/alloy/messages/room-dev"]')).not.toBeNull();
  expect(container.querySelector(".alloy-sidebar")).toBeNull();
  expect(main().querySelector("h1")?.textContent).toBe("Hub Screen");
});

it("waits for a first-visit appearance in its one loading state and reports a failure inside the shell with retry", async () => {
  mocks.settings = { ...mocks.settings, appearanceReady: false };
  await render("/alloy/settings");
  expect(container.querySelector(".app-rail")).toBeNull();
  expect(main().querySelector('[role="status"]')?.textContent).toBe("Opening Alloy…");
  expect(main().querySelector("h1")).toBeNull();
  const refresh = vi.fn(async () => {});
  mocks.settings = { ...mocks.settings, error: "Your Alloy settings could not load.", refresh };
  await rerender();
  const rail = container.querySelector(".app-rail");
  expect(rail).not.toBeNull();
  expect(main().hasAttribute("aria-busy")).toBe(false);
  const alert = main().querySelector('[role="alert"]');
  expect(alert?.textContent).toContain("Your Alloy settings could not load.");
  await act(async () => alert!.querySelector("button")!.click());
  expect(refresh).toHaveBeenCalledOnce();
  mocks.settings = { ...mocks.settings, appearanceReady: true, error: "" };
  await rerender();
  expect(container.querySelector(".app-rail")).toBe(rail);
  expect(main().querySelector("h1")?.textContent).toBe("Alloy Settings");
});

it("keeps the one entry loader until a page's code loads, so the page opens without a second loader", async () => {
  await render("/alloy/people");
  expect(container.querySelector(".alloy-pending .family-bar")).not.toBeNull();
  expect(container.querySelector(".app-rail")).toBeNull();
  expect(main().querySelector('[role="status"]')?.textContent).toBe("Opening Alloy…");
  expect(container.textContent).not.toContain("Opening…");
  await act(async () => {
    mocks.releasePeople();
    await import("./People");
    await new Promise(resolve => setTimeout(resolve, 0));
  });
  expect(container.querySelector(".alloy-pending")).toBeNull();
  expect(container.querySelector(".app-rail")).not.toBeNull();
  expect(main().querySelector('[role="status"]')).toBeNull();
  expect(main().querySelector("h1")?.textContent).toBe("People Directory");
});

it("shows the operator's maintenance notice above the page content and removes it when it ends", async () => {
  const state = (maintenance: object) => ({
    maintenance,
    registrationOpen: true,
    features: []
  });
  mocks.platform = state({ active: true, message: "Scheduled maintenance tonight.", level: "warning" });
  await render("/alloy/messages");
  const notice = container.querySelector(".alloy-content > .maintenance-notice");
  expect(notice?.textContent).toContain("Scheduled maintenance tonight.");
  expect(notice?.getAttribute("role")).toBe("alert");
  expect(notice?.nextElementSibling?.className).toBe("alloy-shell-status");
  expect(main().querySelector("h1")?.textContent).toBe("Direct Messages");
  mocks.platform = state({ active: false, message: "", level: "info" });
  await rerender();
  expect(container.querySelector(".maintenance-notice")).toBeNull();
});

it("shows the bar over one loader while the session first loads, with no Hub layout or gate", async () => {
  mocks.app.appLoading = true;
  await render("/alloy");
  expect(container.querySelector(".alloy-pending .family-bar")).not.toBeNull();
  expect(container.querySelector(".alloy-sidebar, .app-rail, .alloy-context-toolbar")).toBeNull();
  expect(container.querySelector(".alloy-gate")).toBeNull();
  expect(main().querySelector('[role="status"]')?.textContent).toBe("Opening Alloy…");
  mocks.app.loadError = "Alloy could not load. Please retry.";
  await rerender();
  expect(main().querySelector('[role="status"][aria-busy="true"]')).toBeNull();
  expect(main().querySelector('[role="alert"]')?.textContent).toContain("Alloy could not load.");
});

it("keeps Amity AI out of Alloy's left rail while keeping the navbar button", async () => {
  await render("/alloy");
  const rail = container.querySelector(".app-rail");
  const navBtn = container.querySelector<HTMLButtonElement>(
    'header.family-bar button.family-bar-amity[data-surface="alloy"]'
  );
  expect(rail?.textContent).not.toContain("Amity");
  expect(container.querySelector("header.family-bar a.family-bar-amity")).toBeNull();
  expect(navBtn).not.toBeNull();
  expect(navBtn?.classList.contains("amity-mobile-header-btn")).toBe(false);
  expect(document.querySelector('.amity-floating-launcher[data-surface="alloy"]')).toBeNull();
});

it("prioritizes joined Hubs and unread rooms ahead of static Navigate items in AlloyCommandPalette", async () => {
  await act(async () =>
    root.render(
      <MemoryRouter>
        <AlloyCommandPalette
          open
          onClose={() => {}}
          communities={[
            { id: "h1", name: "Starlight", description: "", ownerId: "me", visibility: "private", roles: [], unread: 2 }
          ]}
          conversations={[
            { id: "r1", kind: "room", subject: "shaders", communityId: "h1", participantIds: [], readAt: {}, unread: 4, permissions: {} },
            { id: "d1", kind: "dm", subject: "Alex", participantIds: ["me", "alex"], readAt: {}, unread: 0, permissions: {} }
          ]}
        />
      </MemoryRouter>
    )
  );
  const options = [...container.querySelectorAll<HTMLButtonElement>('[role="option"]')].map(
    el => el.textContent || ""
  );
  const hubIdx = options.findIndex(t => t.includes("Starlight"));
  const unreadIdx = options.findIndex(t => t.includes("shaders"));
  const studioHomeIdx = options.findIndex(t => t.includes("Studio Home"));
  expect(hubIdx).toBeGreaterThanOrEqual(0);
  expect(unreadIdx).toBeGreaterThan(hubIdx);
  expect(studioHomeIdx).toBeGreaterThan(unreadIdx);
  expect(container.textContent).not.toContain("Studio Floor");

  const amityOption = [...container.querySelectorAll<HTMLButtonElement>('[role="option"]')].find(
    el => el.textContent?.includes("Amity AI")
  )!;
  await act(async () => amityOption.click());
  expect(mocks.openAmityWidget).toHaveBeenCalledOnce();
});

it("renders MCP v2, HIVE_CONTEXT.md, and Scope Locks onboarding on Alloy AI Agents settings", async () => {
  await act(async () =>
    root.render(
      <MemoryRouter>
        <AgentAccessSettings />
      </MemoryRouter>
    )
  );
  expect(container.textContent).toContain("MCP v2");
  expect(container.textContent).toContain("HIVE_CONTEXT.md");
  expect(container.textContent).toContain("Scope Locks");
  expect(container.textContent).toContain("Session Capsules");
  const cta = [...container.querySelectorAll("a")].find(
    link => link.textContent === "Open AI Agents Settings"
  );
  expect(cta?.getAttribute("href")).toBe("/workspace/agents");
  expect(container.querySelector("input")).toBeNull();
});

it("resolves both /alloy and / identically when mounted behind alloy/* and * routes", async () => {
  for (const entryPath of ["/alloy", "/alloy/", "/"]) {
    await act(async () =>
      root.render(
        <MemoryRouter initialEntries={[entryPath]}>
          <Routes>
            <Route path="alloy/*" element={<AlloyApp />} />
            <Route path="*" element={<AlloyApp />} />
          </Routes>
        </MemoryRouter>
      )
    );
    expect(container.textContent).not.toContain("This Page Is Unavailable");
  }
});

it("does not double-count an incoming pending DM request across Messages, Attention, and Rail Inbox badges", () => {
  const homeWithPendingDm = {
    profileId: "me",
    directUnread: 1,
    messageNotificationsEnabled: true,
    preferences: {
      revision: 0,
      appearance: { textSize: "standard" as const, density: "comfortable" as const },
      notifications: { messages: true, mentions: true, communities: {} }
    },
    communities: [],
    requests: [],
    invites: [],
    conversationRequests: [],
    conversations: [
      {
        id: "dm-req-1",
        kind: "dm" as const,
        subject: "Samira Okafor",
        participantIds: ["me", "samira"],
        readAt: {},
        unread: 1,
        requestState: "pending" as const,
        requestBy: "samira",
        permissions: {}
      }
    ],
    pages: {}
  };
  expect(countInboxMessages(homeWithPendingDm, "me")).toBe(0);
  expect(countInboxAttention(homeWithPendingDm, "me")).toBe(1);
  expect(countInboxBadge(homeWithPendingDm, "me")).toBe(1);

  const mixedHome = {
    ...homeWithPendingDm,
    directUnread: 3,
    conversations: [
      ...homeWithPendingDm.conversations,
      {
        id: "dm-accepted-1",
        kind: "dm" as const,
        subject: "Alex",
        participantIds: ["me", "alex"],
        readAt: {},
        unread: 2,
        permissions: {}
      }
    ]
  };
  expect(countInboxMessages(mixedHome, "me")).toBe(2);
  expect(countInboxAttention(mixedHome, "me")).toBe(1);
  expect(countInboxBadge(mixedHome, "me")).toBe(3);
});

it("omits duplicate FamilyBar, AppRail, and PhoneNav when mounted inside Foundry's unified Layout and publishes breadcrumbs", async () => {
  function BreadcrumbProbe() {
    const segments = useCurrentShellBreadcrumb();
    return <output data-testid="shell-crumb">{segments?.map(s => s.label).join(" / ") || ""}</output>;
  }
  mocks.alloy = {
    ...mocks.alloy,
    home: {
      ...home,
      communities: [
        { id: "orbit", name: "Orbit Crew", joined: true, template: "project", ownerId: "me", permissions: { owner: true }, roles: [], visibility: "private", description: "" }
      ]
    }
  };
  await act(async () =>
    root.render(
      <UnifiedShellProvider>
        <ShellBreadcrumbProvider>
          <BreadcrumbProbe />
          <MemoryRouter initialEntries={["/alloy/communities/orbit?view=board"]}>
            <Routes>
              <Route path="alloy/*" element={<AlloyApp />} />
            </Routes>
          </MemoryRouter>
        </ShellBreadcrumbProvider>
      </UnifiedShellProvider>
    )
  );
  expect(container.querySelector(".family-bar")).toBeNull();
  expect(container.querySelector(".app-rail")).toBeNull();
  expect(container.querySelector(".phone-tabs")).toBeNull();
  expect(container.querySelector(".alloy-embedded")).not.toBeNull();
  const hubHeader = container.querySelector(".alloy-hub-header");
  expect(hubHeader?.textContent).toContain("Board");
  expect(hubHeader?.textContent).toContain("Workbench");
  expect(hubHeader?.textContent).toContain("Pulse");
  expect(hubHeader?.textContent).not.toContain("Amity AI");
  expect(container.querySelector(".alloy-embedded-bar")?.textContent ?? "").not.toContain("Amity AI");
  expect(container.querySelector('[data-testid="shell-crumb"]')?.textContent).toBe(
    "Alloy / Hubs / Orbit Crew / Board"
  );
});
