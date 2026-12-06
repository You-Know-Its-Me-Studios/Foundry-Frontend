// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { FoundryHeader } from "./FoundryHeader";

vi.mock("./expansion", () => ({
  useExpansion: () => ({ data: undefined, loading: false, refresh: async () => {} })
}));

const alloyApp = "https://alloy.joinfoundry.xyz";
// Where Foundry's own address for Alloy and Glint lead on this (local) host.
const localAlloy = "/alloy";
const glintApp = "/glint/";
const discover = ["/", "/projects", "/people", "/marketplace", "/learning"];
const more = ["/help/foundry/how-it-works", "/pricing", "/help", "/blog", "/news", "/roadmap"];

function render(pathname: string, props: Partial<Parameters<typeof FoundryHeader>[0]> = {}) {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(
    <MemoryRouter initialEntries={[pathname]}>
      <FoundryHeader pathname={pathname} {...props} />
    </MemoryRouter>
  );
  return host;
}
const hrefs = (nodes: Iterable<Element>) => Array.from(nodes, node => node.getAttribute("href"));

it("offers all three apps in the bar, in this tab, before Alloy's address is resolved", () => {
  const host = render("/", { unread: 4 });
  expect(
    Array.from(host.querySelectorAll(".family-apps .family-app"), link => [
      link.getAttribute("aria-label"),
      link.getAttribute("href"),
      link.getAttribute("target")
    ])
  ).toEqual([
    ["Foundry Home", "/", null],
    ["Alloy, 4 unread messages", localAlloy, null],
    ["Glint", glintApp, null]
  ]);
  expect(host.querySelector(".family-app-unread")?.textContent).toBe("4");
  expect(host.querySelector(".family-bar .family-app-is-foundry svg.family-app-foundry-wordmark")).not.toBeNull();
});

it("gives a visitor Discover and More on the rail, Sign In and Sign Up in the bar", () => {
  for (const pathname of [...discover, ...more]) {
    const host = render(pathname, { alloy: alloyApp });
    expect(hrefs(host.querySelectorAll(".app-rail .app-rail-scroll a"))).toEqual([...discover, ...more]);
    expect(host.querySelector(`.app-rail a[href="${pathname}"]`)?.getAttribute("aria-current")).toBe("page");
    expect(host.querySelector('[role="group"][aria-label="Workspace"]')).toBeNull();
    expect(host.querySelector('.family-bar-actions a[href="/sign-in?app=foundry"]')?.textContent).toBe("Sign In");
    expect(host.querySelector('.family-bar-actions a[href="/register?app=foundry"]')?.textContent).toBe("Sign Up");
    // The theme control leads the bar's controls in every app.
    expect(host.querySelector(".family-bar-actions .appearance-menu button")?.getAttribute("aria-label")).toBe(
      "Appearance"
    );
  }
});

it("adds a member's Workspace, Creator Studio and Library groups and Settings at the rail's foot", () => {
  const host = render("/workspace/projects", { signedIn: true, notificationCount: 3 });
  for (const group of ["Discover", "Workspace", "Creator Studio", "Library & Saved", "More"])
    expect(host.querySelector(`.app-rail [role="group"][aria-label="${group}"]`)).not.toBeNull();
  expect(host.querySelector('.app-rail a[href="/workspace/projects"]')?.getAttribute("aria-current")).toBe("page");
  expect(host.querySelector('.app-rail a[href="/projects"]')?.getAttribute("aria-current")).toBeNull();
  expect(host.querySelector('.app-rail a[href="/workspace/notifications"] .app-rail-count')?.textContent).toBe("3");
  // Glint Studio is another app: an ordinary link in this tab.
  const studio = host.querySelector('.app-rail a[href="/glint/studio"]');
  expect(studio?.textContent).toContain("Glint Studio");
  expect(studio?.getAttribute("target")).toBeNull();
  expect(hrefs(host.querySelectorAll(".app-rail-foot a"))).toEqual(["/workspace/settings"]);
  expect(host.querySelector(".app-rail-foot .app-rail-collapse")?.getAttribute("aria-expanded")).toBe("true");
});

it("puts Home, Projects, Marketplace, Learning and More on the phone tab bar, and every rail page in the drawer", () => {
  const host = render("/marketplace", { signedIn: true });
  expect(hrefs(host.querySelectorAll(".phone-tabs a"))).toEqual(["/", "/projects", "/marketplace", "/learning"]);
  expect(host.querySelector(".phone-tabs button")?.textContent).toBe("More");
  const drawer = host.querySelector("dialog.phone-drawer")!;
  for (const href of [...hrefs(host.querySelectorAll(".app-rail a")), "/glint/"])
    expect(drawer.querySelector(`a[href="${href}"]`)).not.toBeNull();
});

it("leaves the rail and tabs out of sign-in pages", () => {
  const host = render("/sign-in", { rail: false });
  expect(host.querySelector(".family-bar")).not.toBeNull();
  expect(host.querySelector(".app-rail, .phone-tabs")).toBeNull();
});
