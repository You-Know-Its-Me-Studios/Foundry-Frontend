import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({
  person: undefined as any,
  account: null as any,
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
    account: state.account,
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
  state.account = null;
  state.workspace = { areas: [], stores: [] };
  state.appLoading = false;
  state.loadError = undefined;
  state.mfaChallenge = undefined;
});
const current = (href: string) =>
  new RegExp(`<a(?=[^>]*class="app-rail-item")(?=[^>]*href="${href.replace(/\//g, "\\/")}")(?=[^>]*aria-current="(?:page|true)")[^>]*>`);
it("renders the minimal cold marketing bar without rail, search, or bottom tabs on signed-out /", () => {
  state.appLoading = true;
  const html = render("/", "Welcome to Foundry");
  expect(html).toContain('class="family-bar family-bar-marketing"');
  expect(html).not.toContain('<nav class="app-rail foundry-rail" aria-label="Foundry">');
  expect(html).not.toContain('<nav class="phone-tabs" aria-label="Foundry tabs">');
  expect(html).not.toContain('class="family-bar-search"');
  expect(html).not.toContain('class="connection-status"');
  expect(html).toContain('href="/sign-in?app=foundry"');
  expect(html).toContain('href="/register?app=foundry"');
  expect(html).toContain("Start Free");
  expect(html).toContain('class="family-marketing-menu-toggle"');
  expect(html).toContain('class="family-marketing-sheet family-popover"');
  expect(html).not.toContain('class="family-bar-account"');
  expect(html).toContain('aria-busy="true"');
  expect(html).toContain("Welcome to Foundry");

  // Signed-in members keep app shell chrome and route the Foundry logo to /workspace.
  state.appLoading = false;
  state.person = { id: "member", name: "Member", avatar: "" };
  state.account = { id: "acct-1", email: "member@example.com" };
  const signedInHome = render("/", "Welcome to Foundry");
  expect(signedInHome).toContain('<nav class="app-rail foundry-rail" aria-label="Foundry">');
  expect(signedInHome).toMatch(
    /<a(?=[^>]*class="family-app family-app-is-foundry")(?=[^>]*href="\/workspace")[^>]*>/
  );

  // Signed-in ?preview=landing shows the calm marketing bar without rail or bottom tabs.
  const previewHome = render("/?preview=landing", "Welcome to Foundry");
  expect(previewHome).toContain('class="family-bar family-bar-marketing"');
  expect(previewHome).not.toContain('<nav class="app-rail foundry-rail" aria-label="Foundry">');
  expect(previewHome).not.toContain('<nav class="phone-tabs" aria-label="Foundry tabs">');
  expect(previewHome).toContain('class="family-bar-account"');
});
it("renders /links/, /portfolio/, and /card/ as standalone pages without Foundry chrome", () => {
  for (const path of ["/links/ada", "/portfolio/ada", "/card/sample-token"]) {
    const html = render(path, "Standalone Hub");
    expect(html).toContain("Standalone Hub");
    expect(html).not.toContain('class="family-bar"');
    expect(html).not.toContain("app-rail");
    expect(html).not.toContain('class="foundry-footer"');
  }
});
it("keeps unresolved direct routes gated instead of rendering false missing-record or sign-in states", () => {
  state.appLoading = true;
  const html = render("/projects/not-loaded", "This Project Is Unavailable");
  expect(html).toContain('aria-label="Foundry"');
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
  expect(html).toContain('class="family-bar"');
  // Sign-in pages keep the bar and leave the rail out.
  expect(html).not.toContain("app-rail");
  expect(html).not.toContain('class="account-menu-panel');
  expect(html).not.toContain('class="family-bar-account"');
  expect(html).not.toContain('aria-label="Your Studio"');
});
it("provides one rail and one phone tab bar for public destinations", () => {
  const html = render("/pricing");
  expect(html.match(/<nav class="app-rail foundry-rail" aria-label="Foundry">/g)).toHaveLength(1);
  expect(html.match(/<nav class="phone-tabs" aria-label="Foundry tabs">/g)).toHaveLength(1);
  expect(html).toContain('aria-haspopup="dialog"');
  expect(html).toMatch(current("/pricing"));
  expect(html).not.toContain('aria-label="Your Studio"');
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
it("lists Foundry, Alloy, Glint, and compact More on the rail without retired section strips or signed-in studio rail", () => {
  const html = render("/projects");
  expect(html).toContain('class="family-bar"');
  for (const retired of ["site-header", "site-navigation", "site-section", "workspace-sidebar", "workspace-shell"])
    expect(html).not.toContain(retired);
  for (const path of ["/", "/projects", "/testing", "/marketplace", "/live", "/learning/courses", "/people", "/help/foundry/how-it-works", "/pricing", "/help"])
    expect(html).toContain(`href="${path}"`);
  expect(html).toMatch(current("/projects"));
});
it("uses trimmed 3-column footer on public pages, compact utility footer on /workspace/*, and leaves / footer to homepage", () => {
  expect(render("/")).not.toContain('class="foundry-footer"');
  const publicHtml = render("/pricing");
  expect(publicHtml).toContain('class="foundry-footer"');
  expect(publicHtml).toContain('aria-label="Platform"');
  expect(publicHtml).toContain('aria-label="Free Tools"');
  expect(publicHtml).toContain('aria-label="Company and Legal"');
  expect(publicHtml).toContain('href="/commercial-access-agreement"');
  expect(publicHtml).toContain('href="/biometric-data-policy"');
  expect(publicHtml).toContain('href="/marketplace/seller-agreement"');
  expect(publicHtml).toContain('href="/privacy"');
  expect(publicHtml).toContain('href="/terms"');
  expect(publicHtml).toContain('href="/about"');
  expect(publicHtml).toContain('href="/help"');
  expect(publicHtml).toContain("Cookie Settings");
  const footerStart = publicHtml.indexOf('<footer');
  const footerHtml = publicHtml.slice(footerStart);
  const footerHrefs = [...footerHtml.matchAll(/href="([^"]+)"/g)].map(match => match[1]);
  expect(new Set(footerHrefs).size).toBe(footerHrefs.length);

  state.person = { id: "member", name: "Member", avatar: "" };
  const workspaceHtml = render("/workspace");
  expect(workspaceHtml).toContain('class="foundry-footer foundry-footer-compact"');
  expect(workspaceHtml).toContain('href="/privacy"');
  expect(workspaceHtml).not.toContain('href="/feeds/marketplace.rss"');
});
it("does not expose a loaded account's tools while MFA is pending", () => {
  state.person = { id: "member", name: "Member", avatar: "" };
  state.mfaChallenge = {
    expiresAt: "2030-01-01T00:00:00Z",
    next: "/workspace"
  };
  const html = render("/workspace/settings");
  expect(html).toContain("Complete Sign-In");
  expect(html).not.toContain('class="family-bar-account"');
  expect(html).not.toContain('aria-label="Your Studio"');
  expect(html).not.toContain('aria-label="Notifications');
});
it("keeps first-time editors correctly located without granting unrelated management areas", () => {
  state.person = { id: "member", name: "Member", avatar: "", moderator: false };
  const html = render("/workspace/editor/sessions/new");
  expect(html).toContain('aria-label="Your Studio"');
  expect(html).toMatch(current("/workspace/library"));
  expect(html).toContain('aria-label="Start Creating"');
  expect(html).not.toContain('href="/workspace/storefront"');
  expect(html).not.toContain('href="/moderation"');
  expect(html.match(/aria-label="Notifications(?:, [^"]*)?"/g)).toHaveLength(1);
});
it("keeps workspace subsections and account pages accurately highlighted in an adaptive rail", () => {
  state.person = { id: "member", name: "Member", avatar: "" };
  state.workspace = {
    areas: ["storefront"],
    stores: [{ owner: false, invitation: false }]
  };
  const html = render("/workspace/account");
  expect(html).toMatch(current("/workspace/settings"));
  // Settings pages keep the left rail stable without injecting extra groups.
  expect(html).not.toContain('role="group" aria-label="Account"');
  expect(html).not.toContain('href="/workspace/storefront"');
  for (const path of ["/workspace/courses", "/workspace/storefront", "/workspace/marketplace/products/new"]) {
    const page = render(path);
    expect(page).toMatch(current("/workspace/store"));
  }
  for (const path of ["/workspace/recruitment", "/workspace/offers/offer-one"])
    expect(render(path)).toMatch(current("/workspace/projects"));
  expect(render("/workspace/testing")).toMatch(current("/workspace/testing"));
  for (const profilePath of ["/workspace/profile", "/business-card", "/workspace/publishing", "/workspace/link-hub"])
    expect(render(profilePath)).toMatch(current("/workspace/profile"));
  expect(render("/workspace/files")).toMatch(current("/workspace/library"));
});
it("renders the adaptive desktop rail with pinned Pricing/Settings and a zero-duplicate mobile drawer", () => {
  state.person = { id: "member", name: "Member", avatar: "" };
  state.workspace = {
    areas: ["projects", "testing", "learning", "storefront", "library", "content"],
    stores: []
  };
  const html = render("/workspace/projects");
  for (const group of ["Foundry", "Alloy", "Glint", "Your Studio"])
    expect(html).toContain(`role="group" aria-label="${group}"`);
  expect(html).not.toContain('role="group" aria-label="Presence"');
  expect(html).not.toContain('role="group" aria-label="Start Creating"');
  expect(html).not.toContain('href="/workspace/toolkit"');
  for (const path of [
    "/workspace",
    "/workspace/projects",
    "/workspace/testing",
    "/workspace/store",
    "/workspace/profile",
    "/workspace/library",
    "/pricing",
    "/workspace/settings"
  ]) {
    expect(html).toContain(`href="${path}"`);
  }
  expect(html).not.toContain('href="/workspace/analytics"');
  // Pinned footer holds Pricing and Settings cleanly.
  expect(html).toMatch(/<div class="app-rail-foot">[\s\S]*href="\/pricing"[\s\S]*href="\/workspace\/settings"/);
  // Mobile drawer uses compact 3-app pill switcher, includes My Store & Pricing, and removes AccountMenu duplicates.
  expect(html).toContain('class="family-switch-pills"');
  const drawerHtml = html.slice(html.indexOf('<dialog'));
  expect(drawerHtml).toContain('href="/workspace/testing"');
  expect(drawerHtml).toContain('href="/workspace/store"');
  expect(drawerHtml).toContain('href="/pricing"');
  expect(drawerHtml).not.toContain('href="/workspace/billing"');
  expect(drawerHtml).not.toContain('href="/workspace/settings"');
  expect(drawerHtml).not.toContain('href="/workspace/analytics"');
  expect(drawerHtml).not.toContain('href="/workspace/files"');
});
