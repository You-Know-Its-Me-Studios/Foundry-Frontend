import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({
  person: undefined as any,
  workspace: { areas: [] as string[], stores: [] as any[] },
}));
vi.mock("./state", () => ({
  usePerson: () => state.person,
  useApp: () => ({
    data: { projects: [], profiles: [], notifications: [] },
    workspace: state.workspace,
    services: {},
    account: null,
  }),
}));
vi.mock("../components/PolicyNotices", () => ({ PolicyNotices: () => null }));
import { Layout } from "./Layout";
const render = (route: string) =>
  renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [route] },
      createElement(Layout),
    ),
  );
beforeEach(() => {
  state.person = undefined;
  state.workspace = { areas: [], stores: [] };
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
it("keeps first-time editors correctly located without granting unrelated management areas", () => {
  state.person = { id: "member", name: "Member", avatar: "", moderator: false };
  const html = render("/workspace/editor/sessions/new");
  expect(html).toContain('aria-label="Workspace"');
  expect(html).toMatch(
    /<a(?=[^>]*href="\/workspace\/learning")(?=[^>]*aria-current="page")[^>]*>/,
  );
  expect(html).not.toContain('href="/workspace/storefront"');
  expect(html).not.toContain('href="/moderation"');
  expect(html.match(/aria-label="Notifications"/g)).toHaveLength(1);
});
it("retains account location and exposes storefront management only for persisted access", () => {
  state.person = { id: "member", name: "Member", avatar: "" };
  state.workspace = {
    areas: ["storefront"],
    stores: [{ owner: false, invitation: false }],
  };
  const html = render("/workspace/account");
  expect(html).toMatch(
    /<a(?=[^>]*href="\/workspace\/settings")(?=[^>]*aria-current="page")[^>]*>/,
  );
  expect(html).toContain("Managed Storefronts");
  expect(html).toContain('href="/workspace/storefront"');
});
