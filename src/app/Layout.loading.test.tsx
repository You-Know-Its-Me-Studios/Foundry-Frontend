// @vitest-environment jsdom
import { act, lazy, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createMemoryRouter, RouterProvider, type RouteObject } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ServiceError, type ViewData } from "../domain/models";

const mocks = vi.hoisted(() => ({ readData: vi.fn() }));
vi.mock("../services/data", async importOriginal => ({
  ...(await importOriginal<typeof import("../services/data")>()),
  readData: mocks.readData
}));
vi.mock("../components/PolicyNotices", () => ({ PolicyNotices: () => null }));
import { AppContext, useApp, NotificationSummaryContext, WorkspaceSummaryContext, type AppState } from "./state";
import type { WorkspaceSummary } from "../services/workspace";
import { PageResourceCache } from "./resources";
import { Layout, WorkspaceLayout } from "./Layout";

const PROJECTS_KEY = 'data:workspace-projects:{"page":1,"pageSize":20,"collection":"all"}';
function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
const project = (name: string) => ({ id: "orbit", name, ownerId: "member" });
let root: Root, container: HTMLDivElement, app: AppState, workspace: WorkspaceSummary;

function Projects() {
  const { data } = useApp();
  return (
    <section>
      <h1>Projects</h1>
      <ul>
        {data.projects.map(item => (
          <li key={item.id}>{item.name}</li>
        ))}
      </ul>
    </section>
  );
}
function routes(editor?: ComponentType): RouteObject[] {
  const Editor = editor || (() => null);
  return [
    {
      element: (
        <AppContext.Provider value={app}>
          <NotificationSummaryContext.Provider value={{ refreshNotificationSummary: async () => {} }}>
            <WorkspaceSummaryContext.Provider value={{ workspace, workspaceLoading: false }}>
              <Layout />
            </WorkspaceSummaryContext.Provider>
          </NotificationSummaryContext.Provider>
        </AppContext.Provider>
      ),
      children: [
        {
          path: "workspace",
          element: <WorkspaceLayout />,
          children: [
            { index: true, element: <p>Workspace overview</p> },
            { path: "projects", element: <Projects /> },
            { path: "channel", element: <p>My Channel</p> },
            { path: "settings", element: <p>Workspace settings</p> },
            { path: "notifications", element: <p>Notification history</p> }
          ]
        },
        { path: "pricing", element: <p>Membership pricing</p> },
        { path: "projects/new", element: <Editor /> }
      ]
    }
  ];
}
async function mount(path: string, editor?: ComponentType) {
  const router = createMemoryRouter(routes(editor), { initialEntries: [path] });
  await act(async () => root.render(<RouterProvider router={router} />));
  return router;
}
const frame = () => container.querySelector(".workspace-frame");
const header = () => container.querySelector("header.family-bar");
const workspaceNavigation = () =>
  container.querySelector('.app-rail [role="group"][aria-label="Your Studio"]');

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
  // Synchronous for one-off callbacks; a callback that requests another frame (an
  // animation loop such as the loading artwork) is not re-entered, as no browser would.
  let inFrame = false;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    if (inFrame) return 1;
    inFrame = true;
    try {
      callback(0);
    } finally {
      inFrame = false;
    }
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {});
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: { ready: Promise.resolve() }
  });
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  mocks.readData.mockReset();
  const person = { id: "member", name: "Test Member", avatar: "", moderator: false };
  const collections = Object.fromEntries(
    [
      "projects",
      "roles",
      "applications",
      "expressionsOfInterest",
      "savedSearches",
      "invitations",
      "offers",
      "memberships",
      "updates",
      "milestones",
      "saved",
      "notifications",
      "media",
      "reports",
      "blockedPeople"
    ].map(key => [key, []])
  );
  const data = {
    ...collections,
    profiles: [person],
    schemaVersion: 6,
    revision: 1,

    session: { profileId: person.id }
  } as unknown as ViewData;
  const resources = new PageResourceCache();
  workspace = {
    profileId: person.id,
    areas: ["projects"],
    stores: [],
    ownedProjectIds: [],
    attention: [],
    counts: { projects: 1, resources: 0, sessions: 0, feedback: 0, submissions: 0, orders: 0 }
  };
  resources.get("workspace-navigation").set(() => workspace);
  app = {
    application: "foundry",
    resources,
    providers: [],
    data,
    appLoading: false,
    account: null,
    services: {} as AppState["services"],
    refresh: async () => {},
    refreshAccount: async () => {},
    refreshNotifications: async () => {},
    act: async task => task(),
    toast: () => {}
  } as AppState;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  app.resources.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("keeps the header, workspace navigation and workspace frame mounted while route data loads", async () => {
  const read = deferred<unknown>();
  mocks.readData.mockReturnValue(read.promise);
  const router = await mount("/workspace/notifications");
  const shell = { header: header(), navigation: workspaceNavigation(), frame: frame() };
  expect(shell.header && shell.navigation && shell.frame).toBeTruthy();
  await act(async () => {
    await router.navigate("/workspace/projects");
  });
  expect(mocks.readData).toHaveBeenCalledWith("workspace-projects", {
    page: 1,
    pageSize: 20,
    collection: "all"
  });
  expect(header()).toBe(shell.header);
  expect(workspaceNavigation()).toBe(shell.navigation);
  expect(frame()).toBe(shell.frame);
  // One page loader covers the content area; the frame stays mounted beneath it.
  expect(container.querySelectorAll('main [role="status"][aria-busy="true"]')).toHaveLength(1);
  const placeholder = container.querySelector(
    'main .foundry-loader-page[role="status"][aria-busy="true"]'
  );
  expect(placeholder?.textContent).toMatch(/^Loading .+…$/);
  expect(container.querySelector("main h1")).toBeNull();
  await act(async () => read.resolve({ projects: [project("Orbit Salvage")], pages: {} }));
  expect(frame()).toBe(shell.frame);
  expect(frame()!.querySelector('[aria-busy="true"]')).toBeNull();
  expect(container.querySelector("li")?.textContent).toBe("Orbit Salvage");
});

it("keeps retained route content visible during a background refresh with an inline indicator", async () => {
  mocks.readData.mockResolvedValueOnce({ projects: [project("Orbit Salvage")], pages: {} });
  await mount("/workspace/projects");
  expect(container.querySelector("li")?.textContent).toBe("Orbit Salvage");
  const list = container.querySelector("ul");
  const refresh = deferred<unknown>();
  mocks.readData.mockReturnValueOnce(refresh.promise);
  await act(async () => {
    void app.resources.invalidate(key => key === PROJECTS_KEY);
  });
  expect(mocks.readData).toHaveBeenCalledTimes(2);
  expect(container.querySelector("ul")).toBe(list);
  expect(container.querySelector("li")?.textContent).toBe("Orbit Salvage");
  expect(container.querySelector(".foundry-loader")).toBeNull();
  expect(frame()!.querySelector('.refresh-indicator[role="status"]')?.textContent).toBe(
    "Updating…"
  );
  await act(async () =>
    refresh.resolve({ projects: [project("Orbit Salvage Revised")], pages: {} })
  );
  expect(container.querySelector(".refresh-indicator")).toBeNull();
  expect(container.querySelector("ul")).toBe(list);
  expect(container.querySelector("li")?.textContent).toBe("Orbit Salvage Revised");
});

it("reports a failed route read inline with a working retry while the shell stays mounted", async () => {
  mocks.readData.mockRejectedValueOnce(
    new Error("Your projects could not load. Check your connection and retry.")
  );
  await mount("/workspace/projects");
  const alert = frame()!.querySelector('[role="alert"]');
  expect(alert?.textContent).toContain("Your projects could not load.");
  expect(header()).not.toBeNull();
  expect(workspaceNavigation()).not.toBeNull();
  expect(container.querySelector('[aria-busy="true"]')).toBeNull();
  expect(container.querySelector("main h1")).toBeNull();
  mocks.readData.mockResolvedValueOnce({ projects: [project("Orbit Salvage")], pages: {} });
  await act(async () => alert!.querySelector<HTMLButtonElement>("button")!.click());
  expect(mocks.readData).toHaveBeenCalledTimes(2);
  expect(frame()!.querySelector('[role="alert"]')).toBeNull();
  expect(container.querySelector("li")?.textContent).toBe("Orbit Salvage");
});

it.each(["NOT_FOUND", "PERMISSION"] as const)(
  "keeps a complete page heading and recovery link for %s",
  async code => {
    mocks.readData.mockRejectedValueOnce(new ServiceError(code, "This item is unavailable."));
    await mount("/workspace/projects");
    const headings = container.querySelectorAll("main h1");
    expect(headings).toHaveLength(1);
    expect(headings[0]?.textContent).toBe(code === "NOT_FOUND" ? "Unavailable" : "Access Required");
    expect(
      Array.from(container.querySelectorAll('main a[href="/workspace"]')).some(
        a => a.textContent === "Return to Workspace"
      )
    ).toBe(true);
    expect(header()).not.toBeNull();
  }
);

it("keeps primary Workspace tabs mounted across Workspace routes and hides them on Settings", async () => {
  mocks.readData.mockResolvedValue({ projects: [project("Orbit Salvage")], pages: {} });
  const router = await mount("/workspace");
  const subnav = () => container.querySelector("nav.ws-subnav");
  expect(subnav()).not.toBeNull();
  const tabHrefs = Array.from(subnav()!.querySelectorAll("a")).map(a => a.getAttribute("href"));
  expect(tabHrefs).toEqual([
    "/workspace",
    "/workspace/projects",
    "/workspace/store",
    "/workspace/channel",
    "/workspace/testing",
    "/workspace/files",
    "/workspace/analytics"
  ]);
  expect(subnav()!.querySelector('a[href="/workspace"]')?.getAttribute("aria-current")).toBe("page");

  await act(async () => {
    await router.navigate("/workspace/projects");
  });
  expect(subnav()).not.toBeNull();
  expect(subnav()!.querySelector('a[href="/workspace/projects"]')?.getAttribute("aria-current")).toBe(
    "page"
  );

  await act(async () => {
    await router.navigate("/workspace/channel");
  });
  expect(subnav()).not.toBeNull();
  expect(subnav()!.querySelector('a[href="/workspace/channel"]')?.getAttribute("aria-current")).toBe(
    "page"
  );

  await act(async () => {
    await router.navigate("/workspace/settings");
  });
  expect(subnav()).toBeNull();
});

it("keeps the reader's position for preventScrollReset tab changes and restores for ordinary navigation", async () => {
  const router = await mount("/workspace/notifications");
  const scrollTo = vi.mocked(window.scrollTo);
  scrollTo.mockClear();
  await act(async () => {
    await router.navigate("/workspace/notifications?filter=unread", { preventScrollReset: true });
  });
  expect(scrollTo).not.toHaveBeenCalled();
  await act(async () => {
    await router.navigate("/pricing");
  });
  expect(scrollTo).toHaveBeenCalledWith({ left: 0, top: 0, behavior: "instant" });
});

it("keeps the current page visible while a lazily loaded tool downloads, then shows it", async () => {
  let finish!: () => void;
  const Editor = lazy(
    () =>
      new Promise<{ default: ComponentType }>(resolve => {
        finish = () => resolve({ default: () => <h1>Project Editor</h1> });
      })
  );
  const router = await mount("/pricing", Editor);
  await act(async () => {
    void router.navigate("/projects/new");
  });
  expect(container.textContent).toContain("Membership pricing");
  expect(container.querySelector('main [aria-busy="true"]')).toBeNull();
  await act(async () => finish());
  expect(container.textContent).not.toContain("Membership pricing");
  expect(container.querySelector("main h1")?.textContent).toBe("Project Editor");
});

it("shows a page-sized placeholder inside the content area when a lazy tool is entered directly", async () => {
  let finish!: () => void;
  const Editor = lazy(
    () =>
      new Promise<{ default: ComponentType }>(resolve => {
        finish = () => resolve({ default: () => <h1>Project Editor</h1> });
      })
  );
  await mount("/projects/new", Editor);
  expect(header()).not.toBeNull();
  expect(container.querySelector('main .foundry-loader-page[aria-busy="true"]')).not.toBeNull();
  await act(async () => finish());
  expect(container.querySelector('main [aria-busy="true"]')).toBeNull();
  expect(container.querySelector("main h1")?.textContent).toBe("Project Editor");
});

it("keeps the guarded shell visible through bootstrap failure and retry without mounting private content", async () => {
  app.appLoading = true;
  app.resources.clear();
  const retry = vi.fn(async () => {});
  app.refresh = retry;
  const router = await mount("/workspace/projects");
  const shell = header();
  expect(shell).not.toBeNull();
  expect(workspaceNavigation()).not.toBeNull();
  expect(container.querySelector("ul")).toBeNull();
  expect(mocks.readData).not.toHaveBeenCalled();
  app = { ...app, loadError: "Connection interrupted" };
  const repaint = () =>
    root.render(
      <RouterProvider
        router={createMemoryRouter(routes(), { initialEntries: ["/workspace/projects"] })}
      />
    );
  await act(async () => repaint());
  expect(container.querySelector("main [role='alert']")?.textContent).toContain(
    "Connection interrupted"
  );
  expect(container.querySelector("main [aria-busy='true']")).toBeNull();
  const button = [...container.querySelectorAll<HTMLButtonElement>("main button")].find(
    item => item.textContent === "Retry"
  );
  retry.mockClear();
  await act(async () => button?.click());
  expect(retry).toHaveBeenCalledOnce();
  expect(mocks.readData).not.toHaveBeenCalled();
  expect(router.state.location.pathname).toBe("/workspace/projects");
});

it("does not mount protected workspace content after bootstrap resolves to an MFA challenge", async () => {
  app.mfaChallenge = {
    expiresAt: new Date(Date.now() + 300000).toISOString(),
    next: "/workspace/projects"
  };
  mocks.readData.mockResolvedValue({ projects: [project("Private project")], pages: {} });
  await mount("/workspace/projects");
  expect(container.textContent).not.toContain("Private project");
  expect(container.querySelector("ul")).toBeNull();
});
