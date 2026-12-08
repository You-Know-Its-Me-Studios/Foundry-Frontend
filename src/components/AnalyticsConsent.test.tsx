// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it } from "vitest";
import { AnalyticsConsent, openAnalyticsSettings } from "./AnalyticsConsent";

type Choice = "granted" | "denied";
let root: Root, host: HTMLDivElement;
const analytics = (choice: Choice | null, available = true) => {
  const stored = { choice };
  window.foundryAnalytics = { available, choice: () => stored.choice, setChoice: value => { stored.choice = value; }, route: () => undefined };
  return stored;
};
// A new key per path remounts the router, so every path is a fresh first visit.
const show = (path: string) => act(async () => root.render(createElement(MemoryRouter, { key: path, initialEntries: [path] }, createElement(AnalyticsConsent))));
const banner = () => host.querySelector(".analytics-consent");
const button = (name: string) => [...host.querySelectorAll("button")].find(item => item.textContent === name)!;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  window.sessionStorage.clear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  delete window.foundryAnalytics;
});

it("suppresses the intrusive banner on cold first paint and shows it on a secondary visit", async () => {
  analytics(null);
  await show("/projects");
  expect(banner()).toBeNull();
  // A subsequent public visit in the session shows the prompt.
  await show("/marketplace");
  expect(banner()).not.toBeNull();
});

it("does not ask on sign-in, registration or member pages, where Clarity never runs", async () => {
  analytics(null);
  window.sessionStorage.setItem("foundry:analytics-consent:seen-landing", "1");
  for (const path of ["/sign-in", "/register", "/workspace", "/community/engagements/abc", "/marketplace/sell", "/learning/courses/c1/tests/t1"]) {
    await show(path);
    expect(banner(), path).toBeNull();
  }
});

it("does not ask once a choice is stored or on a host where Clarity cannot run", async () => {
  window.sessionStorage.setItem("foundry:analytics-consent:seen-landing", "1");
  analytics("denied");
  await show("/projects");
  expect(banner()).toBeNull();
  analytics(null, false);
  await show("/people");
  expect(banner()).toBeNull();
});

it("opens from the footer settings link on any page (including cold first paint) and closes once answered", async () => {
  const stored = analytics("denied");
  await show("/sign-in");
  expect(banner()).toBeNull();
  await act(async () => openAnalyticsSettings());
  expect(banner()).not.toBeNull();
  await act(async () => button("Accept analytics").click());
  expect(stored.choice).toBe("granted");
  expect(banner()).toBeNull();
});
