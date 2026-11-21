// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  person: null as { id: string } | null,
  workspace: { ownedStoreCount: 0, managedStoreCount: 0 }
}));
const request = vi.hoisted(() => vi.fn());
vi.mock("../services/api", async importOriginal => ({
  ...(await importOriginal<typeof import("../services/api")>()),
  request
}));
vi.mock("../app/state", () => ({
  useApp: () => ({ workspace: state.workspace }),
  usePerson: () => state.person
}));

import { StartSelling } from "./StartSelling";

let host: HTMLDivElement, root: Root;
const text = () => host.textContent || "";
const link = (label: string) =>
  [...host.querySelectorAll("a")].find(anchor => anchor.textContent?.trim() === label);
async function show() {
  await act(async () => {
    root.render(createElement(MemoryRouter, null, createElement(StartSelling)));
  });
  await act(async () => {});
}

beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  state.person = null;
  state.workspace = { ownedStoreCount: 0, managedStoreCount: 0 };
  request.mockReset();
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

it("gives a visitor the selling steps and a way to begin, without the Founding Creators program", async () => {
  await show();
  expect(text()).toContain("Sell Paid Products");
  expect(text()).not.toMatch(/Founding Creator/i);
  expect(link("Create Your Storefront")?.getAttribute("href")).toBe(
    "/sign-in?next=%2Fworkspace%2Fstorefront%3Fcreate%3Dtrue"
  );
  expect(host.querySelector('a[href="/founding-creators"]')).toBeNull();
  expect(request).not.toHaveBeenCalled();
});

it("lets a signed-in member create a storefront without mentioning the program", async () => {
  state.person = { id: "member" };
  request.mockResolvedValue({
    rolloutControlled: false,
    canPublish: true,
    application: null,
    creator: null
  });
  await show();
  expect(request).toHaveBeenCalledWith("/creator-program/me");
  expect(text()).not.toMatch(/Founding Creator/i);
  expect(link("Create Your Storefront")?.getAttribute("href")).toBe(
    "/workspace/storefront?create=true"
  );
});

it("shows a Founding Creator their own status and still no application link", async () => {
  state.person = { id: "creator" };
  request.mockResolvedValue({
    rolloutControlled: false,
    canPublish: true,
    application: null,
    creator: {
      status: "active",
      promotion: { startsAt: "2026-11-21T12:00:00.000Z", endsAt: "2027-02-19T12:00:00.000Z" }
    }
  });
  await show();
  expect(text()).toContain("Your creator status is active");
  expect(text()).toContain("your Pro membership runs through");
  expect(host.querySelector('a[href="/founding-creators"]')).toBeNull();
});

it("says so when publishing is limited to invited creators", async () => {
  state.person = { id: "member" };
  request.mockResolvedValue({
    rolloutControlled: true,
    canPublish: false,
    application: null,
    creator: null
  });
  await show();
  expect(text()).toContain(
    "Publishing Marketplace products is limited to invited creators for now."
  );
  expect(link("Create Your Storefront")).toBeUndefined();
});
