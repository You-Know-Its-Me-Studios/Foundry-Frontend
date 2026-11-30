import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({
  person: undefined as any,
  workspace: { areas: [] as string[], stores: [] as any[] },
  appLoading: false,
  loadError: undefined as string | undefined,
  mfaChallenge: undefined as { expiresAt: string; next: string } | undefined,
  alloyAccess: undefined as
    { full: boolean; active: boolean; amityConversationId?: string } | undefined
}));
vi.mock("./state", async () => ({
  AppContext: (await import("react")).createContext(null),
  usePerson: () => state.person,
  useApp: () => ({
    data: {
      projects: [],
      profiles: [],
      notifications: [],
      session: { profileId: state.person?.id || null }
    },
    appLoading: state.appLoading,
    loadError: state.loadError,
    mfaChallenge: state.mfaChallenge,
    services: {},
    resources: { epoch: 0 },
    account: null,
    application: "foundry"
  }),
  useWorkspaceSummary: () => ({ workspace: state.workspace, workspaceLoading: false }),
  useNotificationSummary: () => ({ refreshNotificationSummary: async () => {} }),
  useTask: () => ({
    pending: false,
    error: undefined,
    run: async (task: () => Promise<unknown>) => task()
  })
}));
// These are layout presentation tests. Resource/provider lifecycle and header
// persistence are exercised with the real RouteDataProvider in FoundryHeader.test.
vi.mock("./data", () => ({
  RouteDataProvider: ({ children }: { children: unknown }) => children,
  RoutePages: () => null,
  useRouteData: () => ({
    loading: state.appLoading,
    hasData: !state.appLoading,
    refresh: async () => {}
  })
}));
vi.mock("./expansion", () => ({
  useExpansion: () => ({ data: undefined, loading: false, refresh: async () => {} })
}));
vi.mock("../components/PolicyNotices", () => ({ PolicyNotices: () => null }));
vi.mock("../alloy/access", async importOriginal => ({
  ...(await importOriginal<typeof import("../alloy/access")>()),
  useAlloyAccess: () => ({
    data: state.alloyAccess,
    enabled: !!state.person,
    refresh: async () => {}
  })
}));
import { Layout } from "./Layout";
const render = (route: string, content = "Route Content") =>
  renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [route] },
      createElement(
        Routes,
        {},
        createElement(
          Route,
          { element: createElement(Layout) },
          createElement(Route, {
            path: "*",
            element: createElement("p", {}, content)
          })
        )
      )
    )
  );
beforeEach(() => {
  state.person = undefined;
  state.workspace = { areas: [], stores: [] };
  state.appLoading = false;
  state.loadError = undefined;
  state.mfaChallenge = undefined;
  state.alloyAccess = undefined;
});
it("keeps public navigation and anonymous account links available while the session resolves", () => {
  state.appLoading = true;
  const html = render("/", "Welcome to Foundry");
  expect(html).toContain('aria-label="Main Navigation"');
  expect(html).not.toContain('class="connection-status"');
  expect(html).toContain('href="/sign-in?app=foundry"');
  expect(html).toContain('href="/register?app=foundry"');
  expect(html).not.toContain('class="icon-button account-avatar-button"');
  expect(html).toContain('aria-busy="true"');
  expect(html).toContain("Welcome to Foundry");
});
it("keeps unresolved direct routes gated instead of rendering false missing-record or sign-in states", () => {
  state.appLoading = true;
  const html = render("/projects/not-loaded", "This Project Is Unavailable");
  expect(html).toContain('aria-label="Main Navigation"');
  expect(html).not.toContain('class="connection-status"');
  expect(html).not.toContain("This Project Is Unavailable");
});
it("keeps already loaded page content mounted without a global connection banner", () => {
  state.loadError = "Connection interrupted";
  const html = render("/workspace/settings", "Your Unfinished Profile");
  expect(html).toContain("Your Unfinished Profile");
  expect(html).not.toContain('class="connection-status"');
  expect(html).not.toContain("Connection interrupted");
});
it("leaves the MFA route to its authentication view without exposing normal account access", () => {
  state.mfaChallenge = {
    expiresAt: "2030-01-01T00:00:00Z",
    next: "/workspace"
  };
  const html = render("/sign-in/mfa");
  expect(html).toContain("Route Content");
  expect(html).toContain('class="site-header"');
  expect(html).not.toContain('class="header-account-menu"');
  expect(html).not.toContain('class="icon-button account-avatar-button"');
  expect(html).not.toContain('aria-label="Workspace"');
});
it("provides one primary navigation and one responsive control for public destinations", () => {
  const html = render("/news");
  expect(html.match(/aria-label="Main Navigation"/g)).toHaveLength(1);
  expect(html).toContain('aria-controls="app-navigation"');
  expect(html).toContain('aria-expanded="false"');
  expect(html).toMatch(/aria-current="page"[^>]*href="\/news"/);
  expect(html).not.toContain('aria-label="Workspace"');
  expect(html).not.toContain('workspace-nav"');
});
const alloyLink =
  /<a(?=[^>]*href="https:\/\/alloy\.joinfoundry\.xyz")(?=[^>]*target="_blank")(?=[^>]*rel="noopener noreferrer")(?=[^>]*aria-label="Alloy, opens in a new tab")[^>]*>/;
it("opens Alloy in a separate tab for qualifying access and removes the retired workspace inbox", () => {
  state.person = { id: "member", name: "Member", avatar: "", moderator: false };
  for (const access of [
    { full: true, active: false },
    { full: false, active: true }
  ]) {
    state.alloyAccess = access;
    const html = render("/workspace/notifications");
    expect(html).toMatch(alloyLink);
    expect(html.indexOf('href="/learning"')).toBeLessThan(html.indexOf('href="https://alloy.joinfoundry.xyz"'));
    expect(html).not.toContain('href="/workspace/messages"');
  }
});
it("keeps the Alloy application entry gated", () => {
  expect(render("/projects")).not.toContain('href="https://alloy.joinfoundry.xyz"');
  expect(render("/projects")).not.toContain('href="/alloy"');
  state.person = { id: "member", name: "Member", avatar: "", moderator: false };
  for (const access of [
    undefined,
    { full: false, active: false },
    { full: false, active: false, amityConversationId: "retained" }
  ]) {
    state.alloyAccess = access;
    const html = render("/projects");
    expect(html).not.toMatch(alloyLink);
    expect(html).not.toContain("alloy-entry");
  }
});
it("uses a horizontal header without retaining the retired rail containers", () => {
  const html = render("/projects");
  expect(html).toContain('class="site-header"');
  expect(html).toContain('class="site-navigation"');
  for (const retired of [
    "navigation-rail",
    "rail-scroll",
    "rail-account",
    "app-brand",
    "navigation-scrim"
  ])
    expect(html).not.toContain(retired);
  expect(html).toContain('aria-label="About Foundry"');
  expect(html).toContain('href="/pricing"');
  expect(html).toContain('href="/help/foundry/how-it-works"');
});
it("leaves the homepage footer to the homepage and retains the shared footer elsewhere", () => {
  expect(render("/")).not.toContain('class="foundry-footer"');
  const html = render("/pricing");
  expect(html).toContain('class="foundry-footer"');
  expect(html).toContain('href="/commercial-access-agreement"');
  expect(html).toContain('href="/privacy"');
});
it("does not expose a loaded account's tools while MFA is pending", () => {
  state.person = { id: "member", name: "Member", avatar: "" };
  state.mfaChallenge = {
    expiresAt: "2030-01-01T00:00:00Z",
    next: "/workspace"
  };
  const html = render("/workspace/settings");
  expect(html).toContain("Complete Sign-In");
  expect(html).not.toContain('class="icon-button account-avatar-button"');
  expect(html).not.toContain('aria-label="Workspace"');
  expect(html).not.toContain('aria-label="Notifications"');
});
it("keeps first-time editors correctly located without granting unrelated management areas", () => {
  state.person = { id: "member", name: "Member", avatar: "", moderator: false };
  const html = render("/workspace/editor/sessions/new");
  expect(html).toContain('aria-label="Workspace"');
  expect(html).toMatch(/<a(?=[^>]*href="\/workspace\/learning")(?=[^>]*aria-current="page")[^>]*>/);
  expect(html).toContain('href="/workspace/projects"');
  expect(html).toContain('href="/workspace/store"');
  expect(html).not.toContain('href="/workspace/storefront"');
  expect(html).not.toContain('href="/moderation"');
  expect(html.match(/aria-label="Notifications(?:, [^"]*)?"/g)).toHaveLength(1);
});
it("keeps project and store subsections under their workspace parents", () => {
  state.person = { id: "member", name: "Member", avatar: "" };
  state.workspace = {
    areas: ["storefront"],
    stores: [{ owner: false, invitation: false }]
  };
  const html = render("/workspace/account");
  expect(html).toMatch(/<a(?=[^>]*href="\/workspace\/settings")(?=[^>]*aria-current="page")[^>]*>/);
  expect(html).toContain("My Store");
  expect(html).not.toContain('href="/workspace/storefront"');
  for (const path of ["/workspace/courses", "/workspace/storefront", "/workspace/marketplace/products/new"])
    expect(render(path)).toMatch(/<a(?=[^>]*href="\/workspace\/store")(?=[^>]*aria-current="page")[^>]*>/);
  for (const path of ["/workspace/recruitment", "/workspace/offers/offer-one"])
    expect(render(path)).toMatch(/<a(?=[^>]*href="\/workspace\/projects")(?=[^>]*aria-current="page")[^>]*>/);
});
it("marks primary vs desktop-tier workspace tabs without omitting desktop links", () => {
  state.person = { id: "member", name: "Member", avatar: "" };
  state.workspace = {
    areas: ["projects", "learning", "storefront", "library"],
    stores: []
  };
  const html = render("/workspace/notifications");
  for (const path of [
    "/workspace/notifications",
    "/workspace/projects",
    "/workspace/saved",
    "/workspace/learning"
  ]) {
    expect(html).toMatch(
      new RegExp(`<a(?=[^>]*href="${path.replace(/\//g, "\\/")}")(?=[^>]*data-mobile-nav="primary")[^>]*>`)
    );
  }
  for (const path of [
    "/workspace/store",
    "/workspace/library",
    "/workspace/files",
    "/workspace/analytics",
    "/workspace/settings"
  ]) {
    expect(html).toMatch(
      new RegExp(`<a(?=[^>]*href="${path.replace(/\//g, "\\/")}")(?=[^>]*data-mobile-nav="desktop")[^>]*>`)
    );
  }
});
