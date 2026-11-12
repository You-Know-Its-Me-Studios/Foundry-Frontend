// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const account = vi.hoisted(() => ({ signedIn: false, challenge: false }));
vi.mock("../app/state", () => ({
  usePerson: () => (account.signedIn ? { id: "member" } : undefined),
  useApp: () => ({ mfaChallenge: account.challenge ? { expiresAt: "pending" } : undefined })
}));
vi.mock("../app/expansion", () => ({
  useExpansion: () => ({ data: { items: [], page: 1, pageSize: 2, total: 0 }, loading: false })
}));
import { LiveInformation } from "./LiveInformation";
let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  account.signedIn = false;
  account.challenge = false;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});
async function render(page = "how-it-works") {
  await act(async () =>
    root.render(createElement(MemoryRouter, {}, createElement(LiveInformation, { page })))
  );
}
it.each([
  { signedIn: false, challenge: false, path: "/register" },
  { signedIn: true, challenge: false, path: "/projects/new" },
  { signedIn: false, challenge: true, path: "/sign-in/mfa" }
])(
  "preserves the starting destination for account state $path",
  async ({ signedIn, challenge, path }) => {
    account.signedIn = signedIn;
    account.challenge = challenge;
    await render();
    const link = host.querySelector<HTMLAnchorElement>(".how-it-works-start")!;
    const destination = new URL(link.href);
    expect(destination.pathname).toBe(path);
    if (path !== "/projects/new") {
      expect(destination.searchParams.get("app")).toBe("foundry");
      expect(destination.searchParams.get("next")).toBe("/projects/new");
    }
    expect(link.textContent).toBe(challenge ? "Complete Sign-In" : "Get Started");
  }
);
it("keeps the original section hashes and useful destinations within one ordered sequence", async () => {
  await render();
  expect(host.querySelectorAll("h1")).toHaveLength(1);
  expect(host.querySelector("h1")?.textContent).toBe("How It Works");
  expect(host.querySelectorAll("ol > li")).toHaveLength(4);
  expect(host.querySelectorAll("ol > li h2")).toHaveLength(4);
  for (const id of [
    "choose",
    "prepare",
    "define",
    "find",
    "profile",
    "apply",
    "agreement",
    "progress",
    "creators",
    "contributors",
    "collaboration"
  ]) {
    expect(host.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
  }
  const paths = [...host.querySelectorAll("a")].map(link => new URL(link.href).pathname);
  for (const path of [
    "/learning",
    "/marketplace",
    "/projects/new",
    "/people",
    "/workspace/settings",
    "/projects",
    "/workspace"
  ])
    expect(paths).toContain(path);
  expect(host.textContent).toContain("Applying requires sign-in and verified email.");
  expect(host.textContent).toContain("does not mean Foundry has collected or guaranteed payment");
});
it("leaves the other information page renderer in place", async () => {
  await render("about");
  expect(host.querySelector("h1")?.textContent).toBe("About Foundry");
  expect(host.querySelector(".prose-sections")).not.toBeNull();
  expect(host.querySelector(".information-contents")).not.toBeNull();
  expect(host.querySelector(".how-it-works-layout")).toBeNull();
});
