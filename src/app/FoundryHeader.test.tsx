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
const explore = ["/projects", "/testing", "/marketplace", "/learning/courses", "/people"];
const visitorMore = ["/pricing", "/help/foundry/how-it-works", "/help"];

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

it("gives a visitor Explore and compact More on the rail, Sign In and Sign Up in the bar", () => {
  for (const pathname of [...explore, ...visitorMore]) {
    const host = render(pathname, { alloy: alloyApp });
    expect(hrefs(host.querySelectorAll(".app-rail .app-rail-scroll a"))).toEqual([...explore, ...visitorMore]);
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

it("renders the lean 2-group member rail with Pricing and Settings pinned at the rail's foot", () => {
  const host = render("/workspace/projects", { signedIn: true, notificationCount: 3 });
  for (const group of ["Explore", "Workspace"])
    expect(host.querySelector(`.app-rail [role="group"][aria-label="${group}"]`)).not.toBeNull();
  expect(host.querySelector('.app-rail [role="group"][aria-label="Presence"]')).toBeNull();
  expect(host.querySelector('.app-rail [role="group"][aria-label="Creator Studio"]')).toBeNull();
  expect(host.querySelector('.app-rail [role="group"][aria-label="Presence & Studio"]')).toBeNull();
  expect(host.querySelector('.app-rail [role="group"][aria-label="Library & Saved"]')).toBeNull();
  expect(host.querySelector('.app-rail a[href="/workspace/projects"]')?.getAttribute("aria-current")).toBe("page");
  expect(host.querySelector('.app-rail a[href="/projects"]')?.getAttribute("aria-current")).toBeNull();
  expect(host.querySelector('.app-rail a[href="/workspace/toolkit"]')).toBeNull();
  expect(host.querySelector('.app-rail a[href="/business-card"]')).toBeNull();
  expect(host.querySelector('.app-rail a[href="/workspace/analytics"]')).toBeNull();
  expect(host.querySelector('.app-rail a[href="/workspace/testing"]')?.textContent).toContain("My Tests");
  expect(host.querySelector('.app-rail a[href="/workspace/publishing"]')?.textContent).toContain("Presence");
  for (const subPath of ["/business-card", "/workspace/link-hub"]) {
    const subHost = render(subPath, { signedIn: true });
    expect(subHost.querySelector('.app-rail a[href="/workspace/publishing"]')?.getAttribute("aria-current")).toBe("true");
  }
  expect(render("/workspace/testing", { signedIn: true }).querySelector('.app-rail a[href="/workspace/testing"]')?.getAttribute("aria-current")).toBe("page");
  expect(hrefs(host.querySelectorAll(".app-rail-foot a"))).toEqual(["/pricing", "/workspace/settings"]);
  expect(host.querySelector(".app-rail-foot .app-rail-collapse")?.getAttribute("aria-expanded")).toBe("true");
});

it("gives signed-in phones Workspace in the bottom bar and a lean zero-duplicate More drawer", () => {
  const host = render("/marketplace", { signedIn: true });
  expect(hrefs(host.querySelectorAll(".phone-tabs a"))).toEqual(["/projects", "/testing", "/marketplace", "/workspace"]);
  expect(host.querySelector(".phone-tabs button")?.textContent).toBe("More");
  const drawer = host.querySelector("dialog.phone-drawer")!;
  // Compact 3-app switcher pills (Foundry, Alloy, Glint; no Glint Studio on phone).
  expect(drawer.querySelector('.family-switch-pills a[href="/glint/"]')).not.toBeNull();
  expect(drawer.querySelector('a[href="/glint/studio"]')).toBeNull();
  // Essential mobile companion items are present without duplicating bottom tabs or heavy desktop tools.
  for (const href of ["/people", "/learning/courses", "/workspace/testing", "/workspace/projects", "/workspace/publishing", "/workspace/library", "/workspace/billing", "/workspace/settings"])
    expect(drawer.querySelector(`a[href="${href}"]`)).not.toBeNull();
  for (const heavyOrDuplicate of ["/workspace/store", "/workspace/analytics", "/workspace/files", "/jams"])
    expect(drawer.querySelector(`a[href="${heavyOrDuplicate}"]`)).toBeNull();
  // Signed-out visitors get Courses in the 4th phone tab slot and How It Works in the More drawer.
  const signedOut = render("/marketplace", { signedIn: false });
  expect(hrefs(signedOut.querySelectorAll(".phone-tabs a"))).toEqual(["/projects", "/testing", "/marketplace", "/learning/courses"]);
  expect(signedOut.querySelector('dialog.phone-drawer a[href="/help/foundry/how-it-works"]')).not.toBeNull();
});

it("leaves the rail and tabs out of sign-in pages", () => {
  const host = render("/sign-in", { rail: false });
  expect(host.querySelector(".family-bar")).not.toBeNull();
  expect(host.querySelector(".app-rail, .phone-tabs")).toBeNull();
});
