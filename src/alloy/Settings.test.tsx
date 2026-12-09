// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  settings: {} as any,
  app: {} as any,
  person: {} as any,
  profileUpdate: vi.fn(),
  block: vi.fn(),
  logout: vi.fn(),
  shared: vi.fn()
}));
vi.mock("../app/state", async importOriginal => ({
  ...(await importOriginal<typeof import("../app/state")>()),
  useApp: () => mocks.app,
  usePerson: () => mocks.person
}));
vi.mock("../services/api", async importOriginal => ({
  ...(await importOriginal<typeof import("../services/api")>()),


  authClient: {
    logout: mocks.logout,
    reauthenticationURL: vi.fn(
      (provider: string, next = "/workspace/security") =>
        `/api/auth/${provider}?app=alloy&reauth=true&next=${encodeURIComponent(next)}`
    ),
    mfa: { status: vi.fn(async () => ({ enabled: false, recentPrimaryAuthentication: false })) },
    passkeys: { status: vi.fn(async () => ({ passkeys: [], limit: 10 })) }
  },
  request: vi.fn((path: string, _method?: string, body?: unknown) =>
    path === "/alloy/profile"
      ? mocks.profileUpdate(body)
      : path.startsWith("/data/profile-edit")
        ? Promise.resolve({
            profiles: [mocks.person],
            blockedPeople: mocks.app.data.blockedPeople,
            pages: {
              blockedPeople: { page: 1, pageSize: 20, total: mocks.app.data.blockedPeople.length }
            }
          })
        : /\/alloy\/people\/[^/]+\/block$/.test(path)
          ? mocks.block(path.split("/").at(-2), (body as { blocked: boolean }).blocked)
          : Promise.resolve({ pending: null })
  )
}));
vi.mock("../services/workspace", () => ({
  workspaceServices: { preferences: mocks.shared, savePreferences: vi.fn() }
}));
vi.mock("./preferences", () => ({ useAlloyPreferences: () => mocks.settings }));
vi.mock("./state", async importOriginal => ({
  ...(await importOriginal<object>()),
  useAlloy: () => ({
    refresh: vi.fn(async () => {}),
    loadPage: vi.fn(async () => {}),
    messaging: { onEvent: vi.fn(() => () => {}) },
    home: {
      communities: [{ id: "room-community", name: "Builders", joined: true }]
    }
  })
}));
import { CommunitySettings } from "./CommunityManagement";
import { alloyApi } from "./api";
import { AlloySettings, type SettingsSection } from "./Settings";
import { PageResourceCache } from "../app/resources";
let root: Root, container: HTMLDivElement;
const button = (name: string) =>
  [...container.querySelectorAll("button")].find(node => node.textContent === name)!;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  Element.prototype.scrollIntoView = vi.fn();
  mocks.profileUpdate.mockReset().mockResolvedValue({ visibility: "private" });
  mocks.block.mockReset().mockResolvedValue({});
  mocks.logout.mockReset().mockResolvedValue(undefined);
  mocks.person = {
    id: "me",
    name: "Test Person",
    handle: "tester",
    visibility: "members",
    blockedIds: ["blocked"]
  };
  mocks.app = {
    resources: new PageResourceCache(),
    application: "alloy",
    appLoading: false,
    data: {
      session: { profileId: "me" },
      blockedPeople: [{ id: "blocked", name: "Blocked Person" }]
    },
    account: {
      id: "account-me",
      profileId: "me",
      email: "test@example.test",
      emailVerified: true
    },
    services: { profiles: { update: mocks.profileUpdate, block: mocks.block } },
    act: vi.fn(async (task: () => Promise<unknown>) => task()),
    refresh: vi.fn(async () => {})
  };
  mocks.settings = {
    preferences: {
      revision: 0,
      appearance: {
        textSize: "standard",
        density: "comfortable"
      },
      notifications: { messages: true, mentions: true, communities: {} }
    },
    device: { browserNotifications: false, sounds: false },
    update: vi.fn(async () => {}),
    updateAppearance: vi.fn(),
    updateDevice: vi.fn(),
    refresh: vi.fn(async () => {}),
    loading: false,
    ready: true,
    saving: false,
    error: ""
  };
  mocks.shared.mockReset().mockResolvedValue({ messages: true });
  container = document.createElement("div");
  container.className = "alloy-app";
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});
const render = (section: SettingsSection = "appearance") =>
  act(async () =>
    root.render(createElement(MemoryRouter, null, createElement(AlloySettings, { section })))
  );
it("applies only the selected appearance field without blocking the settings screen", async () => {
  await render();
  const group = container.querySelector('[role="group"][aria-label="Text Size"]')!;
  expect(group.querySelector('[aria-pressed="true"]')?.textContent).toBe("Standard");
  await act(async () => button("Large").click());
  expect(mocks.settings.updateAppearance).toHaveBeenCalledWith({ textSize: "large" });
  expect(container.querySelector('[aria-label="Settings Sections"]')).not.toBeNull();
  expect(container.querySelector('[aria-label="Camera"]')).toBeNull();
});
it("keeps message requests and blocking in Communication and sends profile visibility to Foundry", async () => {
  await render("communication");
  expect(container.querySelector('[aria-label="Profile Visibility"]')).toBeNull();
  expect(container.querySelector('a[href="/workspace/settings"]')).toBeNull();
  await act(async () => button("Unblock").click());
  expect(mocks.block).toHaveBeenCalledWith("blocked", false);
  expect(mocks.profileUpdate).not.toHaveBeenCalled();
});
it("lists only Alloy's own settings sections", async () => {
  await render();
  const links = [...container.querySelectorAll('[aria-label="Settings Sections"] a')].map(
    link => link.textContent
  );
  expect(links).toEqual(["Appearance", "Notifications", "Communication", "Profile", "AI Agents"]);
  expect(container.textContent).not.toMatch(/Account & Sign-In|Security|Agreements/);
});
it("edits only the shared display name and photo inline, through the shared profile endpoint", async () => {
  mocks.profileUpdate.mockResolvedValue({ ...mocks.person, name: "Renamed Person" });
  await render("profile");
  const field = container.querySelector<HTMLInputElement>("#alloy-profile-name")!;
  expect(field.value).toBe("Test Person");
  expect(
    container.querySelector(
      'input[autocomplete="username"], input[type="email"], input[type="password"]'
    )
  ).toBeNull();
  expect(button("Save Display Name").disabled).toBe(true);
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    setter.call(field, "  Renamed Person ");
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => button("Save Display Name").click());
  expect(mocks.profileUpdate).toHaveBeenCalledWith({ name: "Renamed Person" });
  expect(mocks.app.refresh).toHaveBeenCalled();
  expect(container.textContent).toContain("Display name saved.");
  expect(container.querySelector('a[href="/workspace/account"]')).not.toBeNull();
});
it("shows the server's field error and keeps the typed name when saving fails", async () => {
  const { ServiceError } = await import("../domain/models");
  mocks.profileUpdate.mockRejectedValue(
    new ServiceError("VALIDATION", "Check the highlighted fields.", {
      name: "Use at least 2 characters."
    })
  );
  await render("profile");
  const field = container.querySelector<HTMLInputElement>("#alloy-profile-name")!;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    setter.call(field, "New Name");
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => button("Save Display Name").click());
  expect(container.querySelector("#alloy-profile-name-error")?.textContent).toBe(
    "Use at least 2 characters."
  );
  expect(field.getAttribute("aria-invalid")).toBe("true");
  expect(field.value).toBe("New Name");
  expect(container.textContent).not.toContain("Display name saved.");
});
it("exposes mutation failures without a saved message", async () => {
  mocks.settings.update.mockRejectedValue(new Error("Settings could not be saved"));
  await render("notifications");
  const checkbox = [...container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].find(
    input => input.closest("label")?.textContent === "Mentions"
  )!;
  await act(async () => checkbox.click());
  expect(container.querySelector('[role="alert"]')?.textContent).toContain(
    "Settings could not be saved"
  );
  expect(container.querySelector('[role="status"]')?.textContent).not.toContain("saved");
});

it("separates protected Owner viewing, fresh role creation and selected-role updates", async () => {
  localStorage.clear();
  localStorage.setItem(
    "foundry:alloy:community-draft:me:hub/settings/roles",
    JSON.stringify({ id: "member", name: "Stale member draft", permissions: [] })
  );
  const roles = [
    {
      id: "owner",
      name: "Owner",
      builtin: "owner",
      permissions: [
        "read",
        "send",
        "manageRooms",
        "manageMembers",
        "manageInvites",
        "manageMessages"
      ]
    },
    { id: "member", name: "Member", permissions: ["read", "send"] }
  ];
  vi.spyOn(alloyApi, "community").mockImplementation(
    async () =>
      ({
        community: { id: "hub", name: "Real hub", ownerId: "me", roles },
        permissions: { owner: true },
        joined: true,
        members: [],
        profiles: [],
        invites: [],
        rooms: []
      }) as any
  );
  const save = vi.spyOn(alloyApi, "saveRole");
  save.mockRejectedValueOnce(new Error("Role save interrupted"));
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/alloy/communities/hub/settings/roles"]}>
        <Routes>
          <Route
            path="/alloy/communities/:communityId/settings/:section"
            element={<CommunitySettings />}
          />
        </Routes>
      </MemoryRouter>
    )
  );
  expect(container.querySelector("fieldset[disabled]")).not.toBeNull();
  expect(container.querySelector('input:not([type="checkbox"])')).toBeNull();
  await act(async () => button(" New Role").click());
  const name = container.querySelector<HTMLInputElement>('input:not([type="checkbox"])')!;
  expect(document.activeElement).toBe(name);
  expect(name.value).toBe("");
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
      name,
      "Designers"
    );
    name.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => button(" New Role").click());
  expect(name.value).toBe("Designers");
  await act(async () =>
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
  );
  expect(save).toHaveBeenLastCalledWith("hub", {
    name: "Designers",
    permissions: ["read", "send"]
  });
  expect(container.textContent).toContain("Role save interrupted");
  expect(name.value).toBe("Designers");
  let finish!: (value: any) => void;
  save.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      })
  );
  await act(async () => {
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  expect(save).toHaveBeenCalledTimes(2);
  const created = { id: "custom", name: "Designers", permissions: ["read", "send"] };
  roles.push(created);
  await act(async () => finish(created));
  expect(container.querySelector('button[aria-pressed="true"]')?.textContent).toBe("Designers");
  expect(button("Save Role")).toBeTruthy();
  save.mockResolvedValueOnce(created);
  await act(async () =>
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
  );
  expect(save).toHaveBeenLastCalledWith("hub", {
    id: "custom",
    name: "Designers",
    permissions: ["read", "send"]
  });
  await act(async () => button(" New Role").click());
  expect(container.querySelector<HTMLInputElement>('input:not([type="checkbox"])')!.value).toBe("");
  await act(async () => button("Cancel").click());
  expect(button("Save Role")).toBeTruthy();
});

it("keeps the Hub form and saved feedback mounted while retained data refreshes, then clears denied content", async () => {
  localStorage.clear();
  const data = {
    community: {
      id: "hub",
      name: "Real hub",
      description: "Existing purpose",
      visibility: "private",
      ownerId: "me",
      roles: []
    },
    permissions: { owner: true },
    joined: true,
    members: [],
    profiles: [],
    invites: [],
    rooms: []
  };
  const entry = mocks.app.resources.get("community:hub:settings:appearance");
  entry.set(() => data);
  let finishRead!: (value: any) => void;
  vi.spyOn(alloyApi, "community").mockImplementation(
    () =>
      new Promise(resolve => {
        finishRead = resolve;
      })
  );
  vi.spyOn(alloyApi, "saveCommunity").mockResolvedValue(data.community as any);
  const show = () =>
    root.render(
      <MemoryRouter initialEntries={["/alloy/communities/hub/settings"]}>
        <Routes>
          <Route path="/alloy/communities/:communityId/settings" element={<CommunitySettings />} />
        </Routes>
      </MemoryRouter>
    );
  await act(async () => show());
  const form = container.querySelector<HTMLFormElement>('form[aria-label="General Hub Settings"]')!;
  const input = form.querySelector<HTMLInputElement>("input")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
      input,
      "Retained Hub"
    );
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const retained = { data, loaded: false, fetching: true };
  const snapshot = vi.spyOn(entry, "snapshot").mockReturnValue(retained);
  await act(async () => show());
  expect(container.querySelector('form[aria-label="General Hub Settings"]')).toBe(form);
  expect(input.isConnected).toBe(true);
  expect(input.value).toBe("Retained Hub");
  await act(async () =>
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
  );
  expect(container.querySelector('form[aria-label="General Hub Settings"]')).toBe(form);
  expect(container.textContent).toContain("Hub changes saved.");
  await act(async () => {
    finishRead(data as any);
    await Promise.resolve();
  });
  expect(container.querySelector('form[aria-label="General Hub Settings"]')).toBe(form);
  snapshot.mockReturnValue({
    data: undefined,
    loaded: false,
    fetching: false,
    error: new Error("Access changed")
  } as any);
  await act(async () => show());
  expect(container.querySelector('form[aria-label="General Hub Settings"]')).toBeNull();
  expect(container.textContent).not.toContain("Retained Hub");
});

it("keeps Alloy OAuth re-authentication on /alloy/settings/profile and redirects /alloy/settings?reauth=* to Profile", async () => {
  await import("../pages/Security");
  const { authClient } = await import("../services/api");
  mocks.app.providers = ["google"];
  mocks.app.refreshAccount = vi.fn(async () => {});
  mocks.app.account = {
    ...mocks.app.account,
    hasPassword: false,
    providers: ["google"]
  };
  vi.mocked(authClient.mfa.status).mockResolvedValue({
    enabled: false,
    configured: true,
    recoveryRemaining: 0,
    adminRequired: false,
    recentPrimaryAuthentication: false,
    setupPending: true,
    revision: 1
  });

  await act(async () =>
    root.render(
      createElement(
        MemoryRouter,
        { initialEntries: ["/alloy/settings?reauth=confirmed"] },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: "/alloy/settings",
            element: createElement(AlloySettings)
          }),
          createElement(Route, {
            path: "/alloy/settings/profile",
            element: createElement(AlloySettings, { section: "profile" })
          })
        )
      )
    )
  );
  // Flush lazy SecurityControls resolution + MFA status effect.
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 60));
  });

  const googleReauth = [...container.querySelectorAll<HTMLAnchorElement>("a")].find(link =>
    link.textContent?.includes("Confirm with Google")
  );
  expect(googleReauth).toBeDefined();
  expect(googleReauth!.getAttribute("href")).toContain(
    `next=${encodeURIComponent("/alloy/settings/profile")}`
  );
  expect(googleReauth!.getAttribute("href")).not.toContain("workspace%2Fsecurity");
});
