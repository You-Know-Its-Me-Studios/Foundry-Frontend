import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { AccountLayout, isSettingsDestination, settingsDestinations } from "./AccountLayout";
import { useUnifiedShellContext } from "../components/shell/shellContext";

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
  new RegExp(
    `<a(?=[^>]*class="app-rail-item")(?=[^>]*href="${href.replace(/\//g, "\\/")}")(?=[^>]*aria-current="(?:page|true)")[^>]*>`
  );

it("renders the calm cold marketing bar without a left rail on signed-out /, and keeps the unified collapsible siderail on signed-in / and /discover", () => {
  const signedOutHome = render("/", "Cold Homepage");
  expect(signedOutHome).toContain("family-bar-marketing");
  expect(signedOutHome).not.toContain('<nav class="app-rail foundry-rail"');
  expect(signedOutHome).not.toContain('<nav class="phone-tabs"');
  expect(signedOutHome).toContain('href="/sign-in?app=foundry"');
  expect(signedOutHome).toContain('href="/register?app=foundry"');
  expect(signedOutHome).toContain("Start free");
  expect(signedOutHome).toContain("Cold Homepage");

  // Signed-out visitors visiting /discover still get the unified collapsible siderail.
  const signedOutDiscover = render("/discover", "Discover Foundry");
  expect(signedOutDiscover).not.toContain("family-bar-marketing");
  expect(signedOutDiscover).toContain('<nav class="app-rail foundry-rail" aria-label="Foundry">');
  expect(signedOutDiscover).toContain('<nav class="phone-tabs" aria-label="Foundry tabs">');
  expect(signedOutDiscover).toMatch(current("/discover"));

  // Signed-in members keep the unified siderail on / with their studio name and Workspace/Settings.
  state.person = { id: "member", name: "Member Studio", avatar: "" };
  state.account = { id: "acct-1", email: "member@example.com" };
  const signedInHome = render("/", "Discover Foundry");
  expect(signedInHome).not.toContain("family-bar-marketing");
  expect(signedInHome).toContain('<nav class="app-rail foundry-rail" aria-label="Foundry">');
  expect(signedInHome).toContain("Member Studio");
  expect(signedInHome).toContain('href="/workspace"');
  expect(signedInHome).toContain('href="/workspace/settings"');
  expect(signedInHome).toContain('class="family-bar-account"');
  expect(signedInHome).toMatch(current("/"));

  // Signed-in members previewing /?preview=landing see the cold marketing bar without the rail.
  const previewLanding = render("/?preview=landing", "Cold Homepage");
  expect(previewLanding).toContain("family-bar-marketing");
  expect(previewLanding).not.toContain('<nav class="app-rail foundry-rail"');
});

it("renders /links/, /portfolio/, /card/, /glint/games/*/play, and /glint/kids as standalone pages without Foundry chrome", () => {
  for (const path of [
    "/links/ada",
    "/portfolio/ada",
    "/card/sample-token",
    "/glint/games/orbit/play",
    "/glint/kids"
  ]) {
    const html = render(path, "Standalone Hub");
    expect(html).toContain("Standalone Hub");
    expect(html).not.toContain('class="family-bar"');
    expect(html).not.toContain("app-rail");
    expect(html).not.toContain('class="foundry-footer"');
  }
});

it("mounts Alloy and Glint inside Layout full-bleed with unified context and zero FoundryFooter", () => {
  function ContextProbe() {
    const ctx = useUnifiedShellContext();
    return createElement("output", {}, `unified:${String(ctx.isInsideUnifiedLayout)}`);
  }

  for (const route of ["/alloy", "/alloy/pulse", "/glint", "/glint/jams", "/glint/studio"]) {
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: [route] },
        createElement(
          Routes,
          {},
          createElement(
            Route,
            { element: createElement(Layout) },
            createElement(Route, { path: "*", element: createElement(ContextProbe) })
          )
        )
      )
    );
    expect(html).toContain("unified:true");
    expect(html).toContain('data-full-bleed="true"');
    expect(html).toContain('<nav class="app-rail foundry-rail" aria-label="Foundry">');
    expect(html).not.toContain('class="foundry-footer"');
    expect(html).not.toContain('class="family-apps"');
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
  expect(html).not.toContain("app-rail");
  expect(html).not.toContain('class="account-menu-panel');
  expect(html).not.toContain('class="family-bar-account"');
  expect(html).not.toContain('aria-label="Your Studio"');
});

it("provides one rail and one phone tab bar with all four studio groups on public destinations", () => {
  const html = render("/pricing");
  expect(html.match(/<nav class="app-rail foundry-rail" aria-label="Foundry">/g)).toHaveLength(1);
  expect(html.match(/<nav class="phone-tabs" aria-label="Foundry tabs">/g)).toHaveLength(1);
  expect(html).toContain('aria-haspopup="dialog"');
  expect(html).toMatch(current("/pricing"));
  for (const group of ["Foundry", "Alloy", "Glint", "Your Studio"]) {
    expect(html).toContain(`role="group" aria-label="${group}"`);
  }
  const shellHtml = html.slice(0, html.indexOf("<footer"));
  expect(shellHtml).not.toMatch(/alloy\.joinfoundry\.xyz|glint\.joinfoundry\.xyz/);
});

it("uses compact 4-column hairline footer on public pages, compact utility footer on /workspace/*, and leaves / footer to Discover", () => {
  expect(render("/")).not.toContain('class="foundry-footer"');
  const publicHtml = render("/pricing");
  expect(publicHtml).not.toContain('data-tone="live"');
  expect(publicHtml).toContain('data-tone="dev"');
  expect(publicHtml).toContain('class="foundry-footer"');
  expect(publicHtml).toContain('aria-label="Foundry"');
  expect(publicHtml).toContain('aria-label="Alloy"');
  expect(publicHtml).toContain('aria-label="Glint"');
  expect(publicHtml).toContain('aria-label="Legal"');
  expect(publicHtml).not.toContain("Build, test, ship");
  expect(publicHtml).toContain('href="/commercial-access-agreement"');
  expect(publicHtml).toContain('href="/biometric-data-policy"');
  expect(publicHtml).toContain('href="/marketplace/seller-agreement"');
  expect(publicHtml).toContain('href="/privacy"');
  expect(publicHtml).toContain('href="/terms"');
  expect(publicHtml).toContain('href="/about"');
  expect(publicHtml).toContain('href="/help"');
  expect(publicHtml).toContain("Cookie Settings");
  const footerStart = publicHtml.indexOf("<footer");
  const footerHtml = publicHtml.slice(footerStart);
  expect(footerHtml).not.toMatch(/alloy\.joinfoundry\.xyz|glint\.joinfoundry\.xyz/);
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
  expect(html).not.toContain('href="/workspace/settings"');
  expect(html).not.toContain('aria-label="Notifications');
});

it("maps workspace and settings routes cleanly onto Your Studio without injecting extra rail groups", () => {
  state.person = { id: "member", name: "Member", avatar: "" };
  const settingsHtml = render("/workspace/account");
  expect(settingsHtml).toMatch(current("/workspace/settings"));
  expect(settingsHtml).not.toContain('role="group" aria-label="Account"');
  for (const path of ["/workspace/security", "/workspace/billing", "/workspace/privacy", "/workspace/agents"]) {
    expect(render(path)).toMatch(current("/workspace/settings"));
  }
  for (const path of ["/workspace/projects", "/workspace/testing", "/workspace/store", "/workspace/library", "/workspace/profile"]) {
    expect(render(path)).toMatch(current("/workspace"));
  }
});

it("removes the legacy 7-tab horizontal subnav from AccountLayout while keeping destination helpers intact", () => {
  expect(isSettingsDestination("/workspace/privacy")).toBe(true);
  expect(settingsDestinations.map(([path]) => path)).toContain("/workspace/privacy");
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/workspace/settings"] },
      createElement(
        Routes,
        {},
        createElement(
          Route,
          { element: createElement(AccountLayout) },
          createElement(Route, {
            path: "*",
            element: createElement("div", { className: "unified-settings-mock" }, "Unified Settings")
          })
        )
      )
    )
  );
  expect(html).toContain("Unified Settings");
  expect(html).not.toContain("account-settings-nav");
  expect(html).not.toContain("account-settings-tab");
});
