// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PageResourceCache } from "../app/resources";
import type { NotificationSettings } from "../services/workspace";
const mock = vi.hoisted(() => ({
  get: vi.fn(),
  save: vi.fn(),
  profile: "first",
  cache: undefined as unknown as PageResourceCache,
}));
vi.mock("../app/state", () => ({
  usePerson: () => ({ id: mock.profile }),
  useApp: () => ({
    application: "foundry",
    data: { session: { profileId: mock.profile } },
    appLoading: false,
    resources: mock.cache,
  }),
}));
vi.mock("../services/workspace", () => ({
  workspaceServices: { preferences: mock.get, savePreferences: mock.save },
}));
import { NotificationPreferences } from "./NotificationPreferences";
import { resourceAffected } from "../services/data";
let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
const initial: NotificationSettings = {
  emailEnabled: true,
  recruitment: true,
  messages: true,
  updates: true,
  recruitmentEmail: true,
  messagesEmail: true,
  updatesEmail: true,
  creatorInApp: true,
  creatorEmail: false,
};
let stored: NotificationSettings;
const toggle = (label: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('[role="switch"]')].find(
    (b) => b.getAttribute("aria-label") === label,
  )!;
const button = (text: string) =>
  [...host.querySelectorAll<HTMLButtonElement>("button")].find(
    (b) => b.textContent === text,
  )!;
async function render() {
  await act(async () =>
    root.render(
      createElement(MemoryRouter, {}, createElement(NotificationPreferences)),
    ),
  );
}
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  stored = { ...initial };
  mock.profile = "first";
  mock.cache = new PageResourceCache();
  mock.get.mockReset().mockImplementation(async () => ({ ...stored }));
  mock.save.mockReset().mockImplementation(async (value) => {
    stored = { ...value };
    return { ...stored };
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  mock.cache.clear();
  host.remove();
});

it("loads actual preferences, calculates the summary, edits and resets to the saved baseline", async () => {
  await render();
  expect(mock.get).toHaveBeenCalledOnce();
  expect(host.textContent).toContain("7 of 8 optional deliveries enabled");
  await act(async () => toggle("Messages: in-app").click());
  expect(host.textContent).toContain("Unsaved changes");
  expect(host.textContent).toContain("6 of 8");
  await act(async () => button("Reset").click());
  expect(toggle("Messages: in-app").getAttribute("aria-checked")).toBe("true");
  expect(button("Save preferences").disabled).toBe(true);
  expect(mock.save).not.toHaveBeenCalled();
});
it("groups the supported channels and uses All/None actions without exposing unsupported delivery switches", async () => {
  await render();
  expect(
    host.querySelector(
      ".notification-preferences h1",
    )?.textContent,
  ).toBe("Notification Preferences");
  expect(
    host.querySelectorAll(".notification-preference-groups table"),
  ).toHaveLength(2);
  expect(host.querySelectorAll(".notification-group-action")).toHaveLength(12);
  expect(
    [...host.querySelectorAll('[role="switch"]')].some((node) =>
      /push|sms/i.test(node.getAttribute("aria-label") || ""),
    ),
  ).toBe(false);
  const actions = [
    ...host.querySelectorAll<HTMLButtonElement>(".notification-group-actions .notification-group-action"),
  ];
  expect(actions.map(action => action.textContent)).toEqual(["All", "None", "All", "None", "All", "None", "All", "None"]);
  await act(async () => actions[1].click());
  expect(toggle("Messages: in-app").getAttribute("aria-checked")).toBe("false");
  expect(toggle("Messages: email").getAttribute("aria-checked")).toBe("true");
  await act(async () => actions[0].click());
  expect(toggle("Messages: in-app").getAttribute("aria-checked")).toBe("true");
});
it("mobile group actions update both event channels without enabling the email master", async () => {
  await render();
  await act(async () => toggle("Enable optional email notifications").click());
  const actions = [...host.querySelectorAll<HTMLButtonElement>(".notification-mobile-group-actions .notification-group-action")];
  await act(async () => actions[1].click());
  expect(toggle("Messages: in-app").getAttribute("aria-checked")).toBe("false");
  expect(toggle("Messages: email").getAttribute("aria-checked")).toBe("false");
  await act(async () => actions[0].click());
  expect(toggle("Messages: in-app").getAttribute("aria-checked")).toBe("true");
  expect(toggle("Messages: email").getAttribute("aria-checked")).toBe("true");
  expect(toggle("Enable optional email notifications").getAttribute("aria-checked")).toBe("false");
  expect(toggle("Messages: email").disabled).toBe(true);
});
it("shows pending until confirmation, applies authoritative saved settings and persists after reopening", async () => {
  let finish!: (value: NotificationSettings) => void;
  mock.save.mockImplementationOnce(
    () =>
      new Promise<NotificationSettings>((resolve) => {
        finish = resolve;
      }),
  );
  await render();
  await act(async () => toggle("Messages: in-app").click());
  await act(async () => button("Save preferences").click());
  expect(host.textContent).toContain("Saving preferences…");
  expect(host.textContent).not.toContain("Preferences saved");
  expect(toggle("Messages: in-app").disabled).toBe(true);
  stored = { ...initial, messages: false };
  await act(async () => finish(stored));
  expect(host.textContent).toContain("Preferences saved");
  expect(
    mock.cache.get("notification-preferences:first").snapshot().data,
  ).toEqual(stored);
  await act(async () => root.render(null));
  await render();
  expect(toggle("Messages: in-app").getAttribute("aria-checked")).toBe("false");
  expect(host.textContent).toContain("No unsaved changes");
  // Reopening with a new retained-resource session still uses the saved server response.
  await act(async () => root.render(null));
  mock.cache.clear();
  await render();
  expect(mock.get).toHaveBeenCalledTimes(2);
  expect(toggle("Messages: in-app").getAttribute("aria-checked")).toBe("false");
});
it("keeps edits after failed saving, offers reset, and never reports success", async () => {
  mock.save.mockRejectedValueOnce(new Error("Save unavailable"));
  await render();
  await act(async () => toggle("Messages: in-app").click());
  await act(async () => button("Save preferences").click());
  expect(host.textContent).toContain("Save unavailable");
  expect(host.textContent).not.toContain("Preferences saved");
  expect(toggle("Messages: in-app").getAttribute("aria-checked")).toBe("false");
  expect(button("Save preferences").disabled).toBe(false);
  await act(async () => button("Reset").click());
  expect(toggle("Messages: in-app").getAttribute("aria-checked")).toBe("true");
});
it("preserves dirty edits during revalidation, initializes pristine forms, and resets to the latest saved data", async () => {
  await render();
  await act(async () =>
    mock.cache
      .get("notification-preferences:first")
      .set(() => ({ ...initial, updates: false })),
  );
  expect(
    toggle("Followed project updates: in-app").getAttribute("aria-checked"),
  ).toBe("false");
  await act(async () => toggle("Messages: in-app").click());
  await act(async () =>
    mock.cache
      .get("notification-preferences:first")
      .set(() => ({ ...initial, recruitment: false })),
  );
  expect(toggle("Messages: in-app").getAttribute("aria-checked")).toBe("false");
  await act(async () => button("Reset").click());
  expect(
    toggle("Applications, invitations & offers: in-app").getAttribute(
      "aria-checked",
    ),
  ).toBe("false");
  expect(toggle("Messages: in-app").getAttribute("aria-checked")).toBe("true");
});
it("keeps creator email opt-in and event choices when optional email is paused; group controls touch only their channel", async () => {
  await render();
  expect(toggle("Creator releases: email").getAttribute("aria-checked")).toBe(
    "false",
  );
  await act(async () => toggle("Enable optional email notifications").click());
  expect(toggle("Messages: email").disabled).toBe(true);
  expect(toggle("Messages: email").getAttribute("aria-checked")).toBe("true");
  expect(host.textContent).toContain("4 of 8");
  const group = [
    ...host.querySelectorAll<HTMLButtonElement>(".notification-group-actions .notification-group-action"),
  ].find((b) =>
    b
      .getAttribute("aria-label")
      ?.startsWith("Disable all projects & communication in-app"),
  )!;
  await act(async () => group.click());
  expect(toggle("Messages: in-app").getAttribute("aria-checked")).toBe("false");
  expect(toggle("Creator releases: in-app").getAttribute("aria-checked")).toBe(
    "true",
  );
  expect(host.textContent).toContain(
    "Account security, orders and required service notices are sent separately.",
  );
});
it("distinguishes loading and failed reads and retries without exposing a form for a failed initial read", async () => {
  let fail!: (error: Error) => void;
  mock.get.mockImplementationOnce(
    () =>
      new Promise((_, reject) => {
        fail = reject;
      }),
  );
  await render();
  expect(host.textContent).toContain("Loading");
  expect(host.querySelector("form")).toBeNull();
  await act(async () => fail(new Error("Read unavailable")));
  expect(host.textContent).toContain("Read unavailable");
  expect(host.querySelector("form")).toBeNull();
  await act(async () => button("Retry").click());
  expect(host.querySelector("form")).not.toBeNull();
});
it("does not apply an old account's late save to a newly mounted account form", async () => {
  let finish!: (value: NotificationSettings) => void;
  mock.save.mockImplementationOnce(
    () =>
      new Promise<NotificationSettings>((resolve) => {
        finish = resolve;
      }),
  );
  await render();
  await act(async () => toggle("Messages: in-app").click());
  await act(async () => button("Save preferences").click());
  mock.profile = "second";
  mock.cache.clear();
  await render();
  await act(async () => finish({ ...initial, messages: false }));
  expect(toggle("Messages: in-app").getAttribute("aria-checked")).toBe("true");
  expect(host.textContent).not.toContain("Preferences saved");
});
it("invalidates the preference resource for its actual mutation path without treating inbox read markers as preference changes", () => {
  expect(
    resourceAffected(
      "notification-preferences:first",
      "/workspace/preferences",
    ),
  ).toBe(true);
  expect(
    resourceAffected("notification-preferences:first", "/auth/settings"),
  ).toBe(true);
  expect(
    resourceAffected("notification-preferences:first", "/notifications/read"),
  ).toBe(false);
  expect(
    resourceAffected("notifications:recent", "/workspace/preferences"),
  ).toBe(false);
});
