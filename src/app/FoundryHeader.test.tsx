// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { FoundryHeader } from "./FoundryHeader";
import { AppContext, useApp } from "./state";
import { RouteDataProvider, useRouteData } from "./data";

const expansion = vi.hoisted(() => vi.fn());
vi.mock("./expansion", () => ({
  useExpansion: (...args: unknown[]) => {
    return expansion(...args) || { data: undefined, loading: false, refresh: async () => {} };
  }
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
afterEach(() => {
  document.body.replaceChildren();
  expansion.mockClear();
});

const alloyApp = "https://alloy.joinfoundry.xyz";
const playApp = "/play/";
// The nameplate product links, the section line navigation, then the drawer product links.
const sectionDestinations = [
  "/projects",
  "/people",
  "/marketplace",
  "/learning",
  "/help/foundry/how-it-works",
  "/pricing",
  "/blog",
  "/news",
  "/roadmap"
];
const destinations = [playApp, alloyApp, ...sectionDestinations, playApp, alloyApp];

it("keeps Alloy navigation gated on initial delivery", () => {
  for (const collapsed of [false, true]) {
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(
      <MemoryRouter>
        <FoundryHeader pathname="/" collapsed={collapsed} open={collapsed} unread={4} />
      </MemoryRouter>
    );
    expect(host.querySelector(".alloy-entry")).toBeNull();
    expect(host.querySelector('a[href="/alloy"]')).toBeNull();
    expect(host.querySelector(`a[href="${alloyApp}"]`)).toBeNull();
    expect(Array.from(host.querySelectorAll("nav a"), link => link.getAttribute("href"))).toEqual(
      destinations.filter(path => path !== alloyApp)
    );
  }
});

it("delivers the same complete navigation inventory on Home and ordinary pages", () => {
  for (const pathname of sectionDestinations) {
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(
      <MemoryRouter initialEntries={[pathname]}>
        <FoundryHeader pathname={pathname} alloy={alloyApp} unread={4} />
      </MemoryRouter>
    );
    expect(Array.from(host.querySelectorAll("nav a"), link => link.getAttribute("href"))).toEqual(
      destinations
    );
    expect(host.querySelector(".brand")?.getAttribute("href")).toBe("/");
    expect(host.querySelector(`nav a[href="${pathname}"]`)?.getAttribute("aria-current")).toBe(
      "page"
    );
    expect(host.querySelector(".alloy-entry")?.getAttribute("target")).toBe("_blank");
    expect(host.querySelector(".alloy-entry")?.getAttribute("rel")).toBe("noopener noreferrer");
    expect(host.querySelector(".alloy-entry-unread")?.textContent).toBe("4");
    expect(host.querySelector('.header-account-slot a[href="/sign-in?app=foundry"]')?.textContent).toBe("Sign In");
    expect(host.querySelector('.header-account-slot a[href="/register?app=foundry"]')?.textContent).toBe("Sign Up");
    expect(host.querySelector(".header-account-slot .account-avatar-button,.header-account-slot .notification-link")).toBeNull();
    expect(host.querySelector("header")?.className).toBe("site-header");
  }
});

it("preserves the actual header node across scoped, unscoped and query route changes", async () => {
  let navigate!: ReturnType<typeof useNavigate>;
  const view = Object.fromEntries(
    [
      "profiles",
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
  const app = { data: { ...view, session: { profileId: null } }, appLoading: false, account: null };
  function Shell() {
    const { pathname } = useLocation();
    const resource = useRouteData();
    const { data } = useApp();
    navigate = useNavigate();
    return (
      <>
        <FoundryHeader pathname={pathname} alloy={alloyApp} onToggle={() => {}} />
        <main data-loading={resource.loading}>{pathname}</main>
        <output>{data.profiles.map(person => person.id).join(",")}</output>
      </>
    );
  }
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  // A disabled scoped resource must not merge a retained prior entity into the
  // new route, even if the lower resource layer supplies a stale snapshot.
  expansion.mockImplementation((key: string) => ({
    data: key.startsWith("data:") ? { profiles: [{ id: "scoped-only" }] } : undefined,
    loading: false,
    refresh: async () => {}
  }));
  await act(async () =>
    root.render(
      <MemoryRouter>
        <AppContext.Provider value={app as never}>
          <RouteDataProvider>
            <Shell />
          </RouteDataProvider>
        </AppContext.Provider>
      </MemoryRouter>
    )
  );
  const header = host.querySelector("header");
  for (const path of [
    "/projects",
    "/projects/one",
    "/people",
    "/people/one",
    "/pricing",
    "/help/foundry/how-it-works",
    "/news",
    "/projects?q=audio&page=2",
    "/"
  ]) {
    await act(async () => navigate(path));
    expect(host.querySelector("header")).toBe(header);
    expect(host.querySelector("main")?.textContent).toBe(path.split("?")[0]);
    expect(host.querySelector("main")?.getAttribute("data-loading")).toBe("false");
    expect(Array.from(host.querySelectorAll("nav a"), link => link.getAttribute("href"))).toEqual(
      destinations
    );
    if (
      [
        "/projects",
        "/people",
        "/pricing",
        "/help/foundry/how-it-works",
        "/news",
        "/projects?q=audio&page=2"
      ].includes(path)
    )
      expect(host.querySelector("output")?.textContent).toBe("");
  }
  expect(
    expansion.mock.calls.some(
      ([key, , options]) => key === "data:unused-route" && options.enabled === false
    )
  ).toBe(true);
  await act(async () => root.unmount());
});

it("refreshes bootstrap on an unscoped route without invoking its disabled scoped loader", async () => {
  const refreshBootstrap = vi.fn(async () => {}),
    refreshScoped = vi.fn(async () => {});
  const app = {
    data: { profiles: [], session: { profileId: null } },
    appLoading: false,
    account: null,
    refresh: refreshBootstrap
  };
  expansion.mockImplementation(() => ({ data: undefined, loading: false, refresh: refreshScoped }));
  function VerifyEmail() {
    const { refresh } = useApp();
    return <button onClick={() => void refresh()}>Refresh account after verification</button>;
  }
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/verify-email"]}>
        <AppContext.Provider value={app as never}>
          <RouteDataProvider>
            <VerifyEmail />
          </RouteDataProvider>
        </AppContext.Provider>
      </MemoryRouter>
    )
  );
  await act(async () => host.querySelector("button")!.click());
  expect(refreshBootstrap).toHaveBeenCalledTimes(1);
  expect(refreshScoped).not.toHaveBeenCalled();
  expect(
    expansion.mock.calls.some(
      ([key, , options]) => key === "data:unused-route" && options.enabled === false
    )
  ).toBe(true);
  await act(async () => root.unmount());
});

it("includes the compact F logo home link inside the section bar for the single-line mobile header", () => {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(
    <MemoryRouter initialEntries={["/projects"]}>
      <FoundryHeader pathname="/projects" collapsed open={false} />
    </MemoryRouter>
  );
  const mobileMark = host.querySelector(".site-header-inner > .site-mobile-mark");
  expect(mobileMark?.getAttribute("href")).toBe("/");
  expect(mobileMark?.getAttribute("aria-label")).toBe("Foundry Home");
  expect(mobileMark?.querySelector("img")?.getAttribute("src")).toBe("/media/foundry-f.png");
  const toggle = host.querySelector(".site-header-inner > .site-navigation-toggle");
  expect(mobileMark?.nextElementSibling).toBe(toggle);
});
