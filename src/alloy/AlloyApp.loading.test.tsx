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
vi.mock("./api", () => ({ alloyApi: {} }));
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
vi.mock("../onboarding/NextSteps", () => ({ NextSteps: () => null }));
vi.mock("../uploads/UploadManager", () => ({ UploadManagerHost: () => null }));
vi.mock("../usage/UsageLimitNotice", () => ({ UsageLimitNotice: () => null }));
import { AlloyApp } from "./AlloyApp";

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
const sidebar = () => container.querySelector("#alloy-navigation");
const main = () => container.querySelector<HTMLElement>("#alloy-main")!;

// On phones (matchMedia answers false here) the context bar's button opens the tree as a page.
it("closes mobile navigation with its toggle or Escape and restores focus", async () => {
  await render("/alloy/messages");
  const toggle = container.querySelector<HTMLButtonElement>(".alloy-sidebar-collapse")!;
  const back = container.querySelector<HTMLButtonElement>(".alloy-navigation-back")!;
  await act(async () => toggle.click());
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  expect(document.activeElement).toBe(back);
  await act(async () => toggle.click());
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  await act(async () => new Promise<void>(resolve => requestAnimationFrame(() => resolve())));
  expect(document.activeElement).toBe(toggle);
  await act(async () => toggle.click());
  await act(async () =>
    back.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  );
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  await act(async () => new Promise<void>(resolve => requestAnimationFrame(() => resolve())));
  expect(document.activeElement).toBe(toggle);
});

it("does not consume Escape intended for a nested menu", async () => {
  await render("/alloy/messages");
  const toggle = container.querySelector<HTMLButtonElement>(".alloy-sidebar-collapse")!;
  await act(async () => toggle.click());
  const menu = document.createElement("div");
  menu.setAttribute("role", "menu");
  const item = document.createElement("button");
  menu.append(item);
  sidebar()?.append(menu);
  const escape = new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true,
    cancelable: true
  });
  await act(async () => item.dispatchEvent(escape));
  expect(escape.defaultPrevented).toBe(false);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  menu.remove();
});

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {}
  }));
  mocks.app.appLoading = false;
  mocks.app.loadError = undefined;
  mocks.platform = null;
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
  vi.unstubAllGlobals();
});

it("shows one loading state on entry while a conversation's context resolves, then the shell", async () => {
  await render("/alloy/messages/launch");
  expect(sidebar()).toBeNull();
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
      conversation: { id: "launch", kind: "dm", subject: "Launch plan", unread: 0 }
    }
  };
  await rerender();
  expect(sidebar()?.querySelector('a[href="/alloy/messages"]')).not.toBeNull();
  expect(container.querySelector(".alloy-pending")).toBeNull();
  expect(main().hasAttribute("aria-busy")).toBe(false);
  expect(main().querySelector("h1")?.textContent).toBe("Conversation Screen");
});

it("shows one loading state on entry while a Hub's context resolves, then the shell", async () => {
  await render("/alloy/communities/orbit");
  expect(sidebar()).toBeNull();
  expect(main().querySelector('[role="status"]')?.textContent).toBe("Opening Alloy…");
  expect(container.textContent).not.toContain("Hub Screen");
  mocks.alloy = {
    ...mocks.alloy,
    home: {
      ...home,
      communities: [
        { id: "orbit", name: "Orbit Crew", joined: true, template: "project", permissions: {} }
      ]
    }
  };
  await rerender();
  expect(sidebar()?.getAttribute("aria-label")).toBe("Orbit Crew navigation");
  expect(main().querySelector("h1")?.textContent).toBe("Hub Screen");
});

it("waits for a first-visit appearance in its one loading state and reports a failure inside the shell with retry", async () => {
  mocks.settings = { ...mocks.settings, appearanceReady: false };
  await render("/alloy/settings");
  expect(sidebar()).toBeNull();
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

it("keeps Amity AI out of Alloy's left rail and Home sidebar while opening it from the navbar button", async () => {
  await render("/alloy");
  const rail = container.querySelector(".app-rail");
  const homeTree = sidebar();
  const navBtn = container.querySelector<HTMLButtonElement>(
    'header.family-bar button.family-bar-amity[data-surface="alloy"]'
  );
  expect(rail?.textContent).not.toContain("Amity");
  expect(homeTree?.textContent).not.toContain("Amity");
  expect(container.querySelector("header.family-bar a.family-bar-amity")).toBeNull();
  expect(navBtn).not.toBeNull();
  expect(navBtn?.classList.contains("amity-mobile-header-btn")).toBe(false);
  expect(document.querySelector('.amity-floating-launcher[data-surface="alloy"]')).toBeNull();
});
