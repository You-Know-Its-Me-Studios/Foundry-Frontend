import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({
  person: undefined as any,
  workspace: { areas: [] as string[], stores: [] as any[] },
  appLoading: false,
  loadError: undefined as string | undefined,
  mfaChallenge: undefined as { expiresAt: string; next: string } | undefined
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
});
it("keeps public navigation and anonymous account links available while the session resolves", () => {
  state.appLoading = true;
  const html = render("/", "Welcome to Foundry");
  expect(html).toContain('aria-label="Foundry sections"');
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
  expect(html).toContain('aria-label="Foundry sections"');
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
  expect(html.match(/aria-label="Foundry sections"/g)).toHaveLength(1);
  expect(html).toContain('aria-controls="app-navigation"');
  expect(html).toContain('aria-expanded="false"');
  expect(html).toMatch(/aria-current="page"[^>]*href="\/news"/);
  expect(html).not.toContain('aria-label="Workspace"');
  expect(html).not.toContain('workspace-nav"');
});
const alloyLink =
  /<a(?=[^>]*class="family-app family-app-is-alloy")(?=[^>]*href="https:\/\/alloy\.joinfoundry\.xyz")(?=[^>]*aria-label="Alloy")(?![^>]*target=)[^>]*>/;
it("shows the Alloy link in the family bar for all accounts and visitors, and removes the retired workspace inbox", () => {
  expect(render("/projects")).toMatch(alloyLink);
  expect(render("/projects")).toContain('<nav class="family-apps" aria-label="Apps">');
  state.person = { id: "member", name: "Member", avatar: "", moderator: false };
  const html = render("/workspace/notifications");
  expect(html).toMatch(alloyLink);
  expect(html).toContain('<nav class="family-apps" aria-label="Apps">');
  expect(html).not.toContain('href="/workspace/messages"');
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
it("keeps workspace subsections and account pages accurately highlighted in the left sidebar", () => {
  state.person = { id: "member", name: "Member", avatar: "" };
  state.workspace = {
    areas: ["storefront"],
    stores: [{ owner: false, invitation: false }]
  };
  const html = render("/workspace/account");
  expect(html).toMatch(/<a(?=[^>]*href="\/workspace\/account")(?=[^>]*aria-current="page")[^>]*>/);
  // A settings page lists the settings, with a way back to the Workspace in place of its areas.
  expect(html).toContain('<nav id="workspace-navigation-links" class="workspace-sidebar-nav" aria-label="Settings">');
  expect(html).toMatch(/<a(?=[^>]*href="\/workspace")(?=[^>]*class="workspace-sidebar-back")(?=[^>]*aria-label="Back to Workspace")[^>]*>/);
  expect(html).toContain('<p class="workspace-sidebar-heading">Settings</p>');
  expect(html).not.toContain("My Store");
  expect(html).not.toContain("Glint Studio");
  expect(html).not.toContain('href="/workspace/storefront"');
  for (const path of ["/workspace/courses", "/workspace/storefront", "/workspace/marketplace/products/new"]) {
    const page = render(path);
    expect(page).toMatch(/<a(?=[^>]*href="\/workspace\/store")(?=[^>]*aria-current="page")[^>]*>/);
    expect(page).toContain("Glint Studio");
  }
  for (const path of ["/workspace/recruitment", "/workspace/offers/offer-one"])
    expect(render(path)).toMatch(/<a(?=[^>]*href="\/workspace\/recruitment")(?=[^>]*aria-current="page")[^>]*>/);
});
it("renders the three workspace groups with Settings at the rail's foot, and the settings groups on settings pages", () => {
  state.person = { id: "member", name: "Member", avatar: "" };
  state.workspace = {
    areas: ["projects", "learning", "storefront", "library", "content"],
    stores: []
  };
  const html = render("/workspace/notifications");
  expect(html).toContain('class="workspace-shell"');
  expect(html).toContain('class="workspace-mobile-toggle"');
  for (const group of ["work", "studio", "library"]) {
    expect(html).toContain(`data-group="${group}"`);
  }
  for (const group of ["presence", "account"]) {
    expect(html).not.toContain(`data-group="${group}"`);
  }
  expect(html).toMatch(/<a(?=[^>]*class="workspace-sidebar-link")(?=[^>]*href="\/workspace")[^>]*>/);
  for (const path of [
    "/workspace/notifications",
    "/workspace/projects",
    "/workspace/recruitment",
    "/workspace/learning",
    "/workspace/files",
    "/workspace/store",
    "/workspace/creator",
    "/workspace/analytics",
    "/workspace/library",
    "/workspace/saved"
  ]) {
    expect(html).toContain(`href="${path}"`);
  }
  expect(html).toMatch(
    /<div class="workspace-sidebar-foot"><a(?=[^>]*href="\/workspace\/settings")[^>]*>(?:(?!<\/a>)[\s\S])*<span class="workspace-sidebar-link-label">Settings<\/span><\/a>/
  );
  const settings = render("/workspace/settings");
  expect(settings).toMatch(
    /class="workspace-mobile-toggle"[^>]*>(?:(?!<\/button>)[\s\S])*<span>Settings<\/span><\/button>/
  );
  for (const group of ["presence", "account"]) {
    expect(settings).toContain(`data-group="${group}"`);
  }
  for (const group of ["work", "studio", "library"]) {
    expect(settings).not.toContain(`data-group="${group}"`);
  }
  for (const path of [
    "/workspace/settings",
    "/workspace/publishing",
    "/workspace/business-card",
    "/workspace/account",
    "/workspace/security",
    "/workspace/billing",
    "/workspace/notifications/preferences",
    "/workspace/agents",
    "/workspace/agreements"
  ]) {
    expect(settings).toContain(`href="${path}"`);
  }
  expect(settings).toMatch(/<a(?=[^>]*href="\/workspace")(?=[^>]*aria-label="Back to Workspace")[^>]*>/);
});
