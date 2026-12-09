// @vitest-environment jsdom
import { act, createElement, lazy, Suspense } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PageResourceCache } from "../../src/app/resources";
let resources: PageResourceCache;

const mocked = vi.hoisted(() => ({
  person: { id: "person", name: "Owner" },
  refresh: vi.fn(),
  upload: vi.fn(),
  mediaUrl: vi.fn(),
  community: vi.fn(),
  navigation: vi.fn(),
  saveCommunity: vi.fn(),
  createRoom: vi.fn(),
  invite: vi.fn(),
  saveRole: vi.fn(),
  communityAction: vi.fn(),
  revokeInvite: vi.fn(),
}));
vi.mock("../../src/app/state", () => {
  const services = { media: { upload: mocked.upload, url: mocked.mediaUrl } };
  return { usePerson: () => mocked.person, useApp: () => ({ services, resources, application: "alloy", appLoading: false, data: { session: { profileId: mocked.person.id } } }) };
});
vi.mock("../../src/alloy/api", async (original) => ({ ...(await original<object>()), alloyApi: mocked }));
vi.mock("../../src/alloy/preferences", async (original) => ({
  ...(await original<typeof import("../../src/alloy/preferences")>()),
  useAlloyPreferences: () => ({ preferences: { hubsEntryCompleted: true } }),
}));
vi.mock("../../src/alloy/state", async (load) => ({
  ...(await load<typeof import("../../src/alloy/state")>()),
  useAlloy: () => ({
    loading: false,
    refresh: mocked.refresh,
    messaging: { onEvent: () => () => undefined },
    home: {
      templates: [
        {
          id: "project",
          name: "Team",
          description:
            "A group coordinating work together across projects and disciplines.",
          rooms: ["open-floor", "worktable", "review-room", "decisions-and-direction"],
          joiningPolicies: ["invite-only", "request"],
          purposes: [
            {
              id: "ongoing-work",
              label: "Ongoing work across multiple projects",
            },
            {
              id: "single-initiative",
              label: "Collaboration on one initiative",
            },
            {
              id: "event-team",
              label: "Temporary team for an event or challenge",
            },
          ],
        },
        {
          id: "community",
          name: "Community",
          description:
            "A group organized around participation, discussion, sharing, and collaboration.",
          rooms: ["welcome-mat", "open-floor", "show-and-tell", "help"],
          joiningPolicies: ["invite-only", "request", "open"],
          purposes: [
            { id: "discussion", label: "Discussion and knowledge sharing" },
            {
              id: "showcase-feedback",
              label: "Showcasing work and exchanging feedback",
            },
            { id: "product-support", label: "Product support" },
            {
              id: "events-collaboration",
              label: "Organized events and collaboration",
            },
          ],
        },
        {
          id: "study-group",
          name: "Study group",
          description: "A group working toward a defined learning goal.",
          rooms: ["general", "study-room", "resources", "questions"],
          joiningPolicies: ["invite-only", "request", "open"],
          purposes: [
            { id: "subject", label: "Learning a subject" },
            { id: "course", label: "Following a course" },
            { id: "shared-practice", label: "Practicing a skill together" },
          ],
        },
      ],
      communities: [],
      profiles: [],
    },
  }),
}));
import { Communities } from "../../src/alloy/Communities";
import { CommunitySetup } from "../../src/alloy/CommunitySetup";
import { CommunityScreen, CommunitySettings } from "../../src/alloy/CommunityManagement";

let root: Root,
  container: HTMLDivElement,
  router: ReturnType<typeof createMemoryRouter>;
const scrollIntoViewDescriptor = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  "scrollIntoView",
);
const draftKey = (route = "new", person = "person") =>
  `foundry:alloy:community-draft:${person}:${route}`;
function detail(owner = true) {
  return {
    community: {
      id: "community-one",
      name: "Cooperative",
      description: "A place to work together",
      ownerId: owner ? "person" : "other",
      visibility: "private",
      accent: "#f4d66c",
      roles: [
        { id: "member", name: "Member", permissions: ["read", "send"] },
        {
          id: "moderator",
          name: "Moderator",
          permissions: ["read", "manageMembers", "manageInvites"],
        },
      ],
    },
    members: [
      {
        profileId: "person",
        state: "active",
        roleIds: ["member"],
        joinedAt: "2026-10-28",
      },
      {
        profileId: "other",
        state: "active",
        roleIds: ["member"],
        joinedAt: "2026-10-28",
      },
    ],
    profiles: [
      { id: "person", name: "Owner" },
      { id: "other", name: "Colleague" },
    ],
    rooms: ["welcome-mat", "open-floor", "show-and-tell", "help"].map((subject) => ({
      id: `room-${subject}`,
      kind: "room",
      communityId: "community-one",
      subject,
      participantIds: [],
      readAt: {},
      unread: 0,
      permissions: { read: true, send: true },
    })),
    artifacts: [],
    invites: [],
    joined: true,
    permissions: {
      owner,
      manageMembers: owner,
      manageRooms: owner,
      manageInvites: owner,
    },
  };
}
async function mount(route: string) {
  router = createMemoryRouter(
    [
      { path: "/alloy/communities", element: createElement(Communities) },
      {
        path: "/alloy/communities/new",
        element: createElement(CommunitySetup),
      },
      {
        path: "/alloy/communities/:communityId",
        element: createElement(CommunityScreen),
      },
      {
        path: "/alloy/communities/:communityId/settings",
        element: createElement(CommunitySettings),
      },
      {
        path: "/alloy/communities/:communityId/settings/:section",
        element: createElement(CommunitySettings),
      },
      {
        path: "/alloy/messages/:conversationId",
        element: createElement("p", null, "Room opened"),
      },
    ],
    { initialEntries: [route] },
  );
  await act(async () =>
    root.render(createElement(RouterProvider, { router, key: Math.random() })),
  );
}
function input(label: string) {
  const field = [...container.querySelectorAll("label")].find(
    (item) => item.querySelector("span")?.textContent === label,
  );
  const result = field?.querySelector("input,textarea") as
    HTMLInputElement | HTMLTextAreaElement;
  expect(result, `input ${label}`).toBeTruthy();
  return result;
}
async function fill(label: string, value: string) {
  const field = input(label);
  const proto =
    field instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
async function submit(name: string) {
  const form = container.querySelector(`form[aria-label="${name}"]`)!;
  expect(form).toBeTruthy();
  await act(async () =>
    form.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    ),
  );
}
async function chooseCommunity() {
  const button = [
    ...container.querySelectorAll<HTMLButtonElement>(
      '[aria-label="Choose a Hub"] button',
    ),
  ].find((item) => item.querySelector("strong")?.textContent === "Community");
  expect(button).toBeTruthy();
  await act(async () => button!.click());
  expect(router.state.location.search).toBe("?step=details");
}
function purposeSelect() {
  const select = container.querySelector<HTMLButtonElement>(
    'button[role="combobox"][aria-label="Purpose"]',
  );
  expect(select, "Purpose select").toBeTruthy();
  return select!;
}
async function choosePurpose(label = "Discussion and knowledge sharing") {
  await act(async () => purposeSelect().click());
  const option = [
    ...container.querySelectorAll<HTMLElement>('[role="option"]'),
  ].find((item) => item.textContent === label);
  expect(option, `Purpose option ${label}`).toBeTruthy();
  await act(async () => option!.click());
}
beforeEach(() => {
  resources = new PageResourceCache();
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  });
  localStorage.clear();
  mocked.person = { id: "person", name: "Owner" };
  for (const value of Object.values(mocked))
    if (typeof value === "function") value.mockReset();
  mocked.refresh.mockResolvedValue(undefined);
  mocked.community.mockImplementation(async () => detail());
  mocked.navigation.mockResolvedValue({ communities: [], next: null });
  mocked.saveCommunity.mockResolvedValue({ id: "community-one" });
  mocked.createRoom.mockResolvedValue({ id: "room-one" });
  mocked.invite.mockResolvedValue({ token: "invite-token" });
  mocked.saveRole.mockResolvedValue({ id: "role" });
  mocked.mediaUrl.mockResolvedValue("https://example.test/community-art.png");
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  router?.dispose();
  container.remove();
  if (scrollIntoViewDescriptor)
    Object.defineProperty(
      HTMLElement.prototype,
      "scrollIntoView",
      scrollIntoViewDescriptor,
    );
  else Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
  vi.restoreAllMocks();
});

it("opens creation as a page, restores navigation drafts and isolates different accounts", async () => {
  await mount("/alloy/communities");
  expect(
    container.querySelector('a[href="/alloy/communities/new"]'),
  ).toBeTruthy();
  await act(async () => router.navigate("/alloy/communities/new"));
  expect(container.querySelector("dialog")).toBeNull();
  expect(
    [...container.querySelectorAll('[aria-label="Choose a Hub"] strong')].map(
      (item) => item.textContent,
    ),
  ).toEqual(["Team Hub", "Community", "Study group"]);
  await chooseCommunity();
  await fill("Name", "Animation collective");
  await choosePurpose("Showcasing work and exchanging feedback");
  const stored = JSON.parse(localStorage.getItem(draftKey())!);
  expect(stored.clientId).toBeTruthy();
  expect(stored.purpose).toBe("showcase-feedback");
  expect(
    container.querySelector('form[aria-label="Hub Details"]')?.textContent,
  ).toContain("Starting Rooms");
  expect(mocked.saveCommunity).not.toHaveBeenCalled();
  await act(async () => router.navigate("/alloy/communities"));
  await act(async () => router.navigate("/alloy/communities/new?step=details"));
  expect(input("Name").value).toBe("Animation collective");
  expect(purposeSelect().textContent).toBe(
    "Showcasing work and exchanging feedback",
  );
  mocked.person = { id: "second-person", name: "Second" };
  await mount("/alloy/communities/new");
  await chooseCommunity();
  expect(input("Name").value).toBe("");
  expect(purposeSelect().textContent).toBe("Select a Purpose");
  await fill("Name", "Other account draft");
  expect(JSON.parse(localStorage.getItem(draftKey())!).name).toBe(
    "Animation collective",
  );
});

it("keeps a stable creation request after failure and remount, locks double submits and clears only on success", async () => {
  await mount("/alloy/communities/new");
  await chooseCommunity();
  await fill("Name", "Retry community");
  await choosePurpose();
  let reject!: (error: Error) => void;
  mocked.saveCommunity.mockImplementationOnce(
    () =>
      new Promise((_, fail) => {
        reject = fail;
      }),
  );
  await submit("Hub Details");
  await submit("Hub Details");
  expect(mocked.saveCommunity).toHaveBeenCalledTimes(1);
  const payload = mocked.saveCommunity.mock.calls[0][0];
  expect(payload.purpose).toBe("discussion");
  expect(payload.joiningPolicy).toBe("invite-only");
  expect(payload.listingVisibility).toBe("unlisted");
  expect(payload).not.toHaveProperty("visibility");
  expect(payload).not.toHaveProperty("description");
  expect(payload.clientId).toBe(
    JSON.parse(localStorage.getItem(draftKey())!).clientId,
  );
  await act(async () => reject(new Error("Connection interrupted")));
  expect(container.textContent).toContain("Connection interrupted");
  expect(localStorage.getItem(draftKey())).not.toBeNull();
  await mount("/alloy/communities/new?step=review");
  await submit("Create a Hub");
  expect(mocked.saveCommunity.mock.calls[1][0]).toEqual(payload);
  expect(router.state.location.pathname).toBe("/alloy/messages/room-welcome-mat");
  expect(localStorage.getItem(draftKey())).toBeNull();
});

it("does not strand on ?step=review when entering the new Hub suspends in a lazy route transition", async () => {
  let releaseRoom!: () => void;
  const LazyRoom = lazy(
    () =>
      new Promise<{ default: () => ReturnType<typeof createElement> }>((resolve) => {
        releaseRoom = () =>
          resolve({
            default: () => createElement("main", null, "Initial room ready"),
          });
      }),
  );
  router = createMemoryRouter(
    [
      { path: "/alloy/communities/new", element: createElement(CommunitySetup) },
      {
        path: "/alloy/messages/:conversationId",
        element: createElement(
          Suspense,
          { fallback: createElement("div", null, "Loading room...") },
          createElement(LazyRoom),
        ),
      },
    ],
    { initialEntries: ["/alloy/communities/new"] },
  );
  await act(async () => root.render(createElement(RouterProvider, { router })));
  await chooseCommunity();
  await fill("Name", "Direct Landing Check");
  await choosePurpose();
  await submit("Hub Details");
  // Even while the lazy destination room is still loading after action.pending clears,
  // CommunitySetup must NOT rewrite the URL to ?step=review or strand the owner.
  expect(router.state.location.pathname).toBe("/alloy/messages/room-welcome-mat");
  expect(router.state.location.search).toBe("");
  expect(localStorage.getItem(draftKey())).toBeNull();
  await act(async () => {
    releaseRoom();
    await Promise.resolve();
  });
  expect(router.state.location.pathname).toBe("/alloy/messages/room-welcome-mat");
  expect(container.textContent).toContain("Initial room ready");
});

it("ignores retired creation artwork drafts and validates required details inline", async () => {
  localStorage.setItem(
    draftKey(),
    JSON.stringify({
      name: "   ",
      template: "community",
      artworkMediaId: "media-one",
      artworkName: "cover.png",
      clientId: "durable-id",
    }),
  );
  await mount("/alloy/communities/new?step=details");
  expect(mocked.mediaUrl).not.toHaveBeenCalled();
  expect(mocked.upload).not.toHaveBeenCalled();
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector('input[type="file"]')).toBeNull();
  expect(container.textContent).not.toContain("cover.png");
  await submit("Hub Details");
  expect(mocked.saveCommunity).not.toHaveBeenCalled();
  expect(input("Name").getAttribute("aria-invalid")).toBe("true");
  expect(container.textContent).toContain("Enter a name.");
  expect(purposeSelect().getAttribute("aria-invalid")).toBe("true");
  expect(container.textContent).toContain("Select a purpose.");
  expect(router.state.location.search).toBe("?step=details");
  await fill("Name", "Restored community");
  await choosePurpose();
  await submit("Hub Details");
  expect(mocked.saveCommunity).toHaveBeenCalledTimes(1);
  expect(mocked.saveCommunity.mock.calls[0][0]).not.toHaveProperty(
    "artworkMediaId",
  );
  expect(mocked.saveCommunity.mock.calls[0][0]).not.toHaveProperty(
    "artworkName",
  );
});

it("navigates straight to the new Hub when post-create refresh resolves asynchronously", async () => {
  await mount("/alloy/communities/new");
  await chooseCommunity();
  await fill("Name", "Async created hub");
  await choosePurpose();
  let finishRefresh!: () => void;
  mocked.refresh.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finishRefresh = resolve;
      }),
  );
  await submit("Hub Details");
  // Wait for saveCommunity to commit createdId while refresh is still in flight.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  expect(mocked.saveCommunity).toHaveBeenCalledTimes(1);
  // Must stay on details (not hijack URL to ?step=review and invalidate task scope).
  expect(router.state.location.search).toBe("?step=details");
  expect(container.textContent).not.toContain("Continue to Hub");
  await act(async () => {
    finishRefresh();
  });
  expect(router.state.location.pathname).toBe("/alloy/messages/room-welcome-mat");
  expect(localStorage.getItem(draftKey())).toBeNull();
});

it("does not strand on ?step=review when entering the new Hub suspends in a lazy route transition", async () => {
  let releaseRoom!: () => void;
  const LazyRoom = lazy(
    () =>
      new Promise<{ default: () => ReturnType<typeof createElement> }>((resolve) => {
        releaseRoom = () =>
          resolve({
            default: () => createElement("main", null, "Initial room ready"),
          });
      }),
  );
  router = createMemoryRouter(
    [
      { path: "/alloy/communities/new", element: createElement(CommunitySetup) },
      {
        path: "/alloy/messages/:conversationId",
        element: createElement(
          Suspense,
          { fallback: createElement("div", null, "Loading room...") },
          createElement(LazyRoom),
        ),
      },
    ],
    { initialEntries: ["/alloy/communities/new"] },
  );
  await act(async () => root.render(createElement(RouterProvider, { router })));
  await chooseCommunity();
  await fill("Name", "Direct Landing Check");
  await choosePurpose();
  await submit("Hub Details");
  // Even while the lazy destination room is still loading after action.pending clears,
  // CommunitySetup must NOT rewrite the URL to ?step=review or strand the owner.
  expect(router.state.location.pathname).toBe("/alloy/messages/room-welcome-mat");
  expect(router.state.location.search).toBe("");
  expect(localStorage.getItem(draftKey())).toBeNull();
  await act(async () => {
    releaseRoom();
    await Promise.resolve();
  });
  expect(router.state.location.pathname).toBe("/alloy/messages/room-welcome-mat");
  expect(container.textContent).toContain("Initial room ready");
});

it("does not repeat a successful creation when the following refresh fails", async () => {
  await mount("/alloy/communities/new");
  await chooseCommunity();
  await fill("Name", "Created before refresh");
  await choosePurpose();
  mocked.refresh.mockRejectedValueOnce(
    new Error("Refresh temporarily unavailable"),
  );
  await submit("Hub Details");
  expect(mocked.saveCommunity).toHaveBeenCalledTimes(1);
  expect(router.state.location.pathname).toBe("/alloy/communities/new");
  expect(container.textContent).toContain("Refresh temporarily unavailable");
  expect(router.state.location.search).toBe("?step=review");
  expect(container.textContent).toContain("Continue to Hub");
  expect(localStorage.getItem(draftKey())).not.toBeNull();
  expect(JSON.parse(localStorage.getItem(draftKey())!).createdId).toBe(
    "community-one",
  );
  await mount("/alloy/communities/new?step=review");
  expect(container.textContent).toContain("Continue to Hub");
  await submit("Create a Hub");
  expect(mocked.saveCommunity).toHaveBeenCalledTimes(1);
  expect(mocked.refresh).toHaveBeenCalledTimes(2);
  expect(router.state.location.pathname).toBe("/alloy/messages/room-welcome-mat");
  expect(localStorage.getItem(draftKey())).toBeNull();
  expect(container.querySelector('form[aria-label="Create a Hub"]')).toBeNull();
});

it("keeps a newer setup draft and its route when an earlier page's request finishes", async () => {
  await mount("/alloy/communities/new");
  await chooseCommunity();
  await fill("Name", "Submitted community");
  await choosePurpose();
  let finish!: (community: { id: string }) => void;
  mocked.saveCommunity.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await submit("Hub Details");
  await act(async () => router.navigate("/alloy/communities"));
  const newClientId = crypto.randomUUID();
  expect(newClientId).not.toBe(mocked.saveCommunity.mock.calls[0][0].clientId);
  // A separate draft from another tab has its own creation request key.
  localStorage.setItem(
    draftKey(),
    JSON.stringify({
      name: "",
      purpose: "",
      joiningPolicy: "invite-only",
      listingVisibility: "",
      template: "",
      clientId: newClientId,
      createdId: "",
      submissionStarted: 0,
    }),
  );
  await act(async () => router.navigate("/alloy/communities/new"));
  await chooseCommunity();
  await fill("Name", "Newer unsent work");
  await act(async () => finish({ id: "community-one" }));
  expect(router.state.location.pathname).toBe("/alloy/communities/new");
  expect(router.state.location.search).toBe("?step=details");
  expect(input("Name").value).toBe("Newer unsent work");
  expect(JSON.parse(localStorage.getItem(draftKey())!).name).toBe(
    "Newer unsent work",
  );
  expect(JSON.parse(localStorage.getItem(draftKey())!).clientId).toBe(
    newClientId,
  );
  expect(JSON.parse(localStorage.getItem(draftKey())!).createdId).toBe("");
  expect(mocked.saveCommunity).toHaveBeenCalledTimes(1);
});

it("preserves settings drafts across sections and uses the existing update endpoint", async () => {
  await mount("/alloy/communities/community-one/settings");
  await fill("Hub Name", "Updated community");
  await act(async () =>
    router.navigate("/alloy/communities/community-one/settings/roles"),
  );
  expect(container.querySelector("dialog")).toBeNull();
  await act(async () => [...container.querySelectorAll("button")].find(button => button.textContent?.includes("New Role"))!.click());
  await fill("Role Name", "Reviewers");
  await act(async () =>
    router.navigate("/alloy/communities/community-one/settings"),
  );
  expect(input("Hub Name").value).toBe("Updated community");
  await submit("General Hub Settings");
  expect(mocked.saveCommunity).toHaveBeenCalledWith(
    expect.objectContaining({ name: "Updated community" }),
    "community-one",
  );
  expect(mocked.saveCommunity.mock.calls[0][0]).not.toHaveProperty("clientId");
  expect(
    localStorage.getItem(draftKey("community-one/settings/appearance")),
  ).toBeNull();
  await act(async () =>
    router.navigate("/alloy/communities/community-one/settings/roles"),
  );
  await act(async () => [...container.querySelectorAll("button")].find(button => button.textContent?.includes("New Role"))!.click());
  expect(input("Role Name").value).toBe("Reviewers");
});

it("gates direct management routes and keeps member viewing available without moderation controls", async () => {
  mocked.community.mockImplementation(async () => detail(false));
  await mount("/alloy/communities/community-one/settings/invitations");
  expect(container.textContent).toContain("You Don’t Have Permission");
  expect(container.querySelector("form")).toBeNull();
  await act(async () =>
    router.navigate("/alloy/communities/community-one/settings/members"),
  );
  expect(container.textContent).toContain("Colleague");
  expect(container.querySelector('button[aria-label^="Remove"]')).toBeNull();
  expect(container.textContent).not.toContain("Transfer Ownership");
  await act(async () =>
    router.navigate("/alloy/communities/community-one/settings/roles"),
  );
  expect(container.querySelector("form")).toBeNull();
  expect(mocked.saveRole).not.toHaveBeenCalled();
});

it("keeps invitation expiry and explicit role permissions and creates real rooms", async () => {
  await mount("/alloy/communities/community-one/settings/invitations");
  expect(container.textContent).toContain("Invitations");
  expect(container.querySelector("dialog")).toBeNull();
  await act(async () => [...container.querySelectorAll("button")].find(button => button.textContent?.includes("Create Invitation"))!.click());
  await submit("Create Invitation");
  expect(mocked.invite).toHaveBeenCalledWith("community-one", {
    expiresInHours: 24,
    maxUses: 1,
    roleIds: ["member"],
  });
  expect(input("Invitation Link").value).toContain(
    "/alloy/invites/invite-token",
  );
  await act(async () =>
    router.navigate("/alloy/communities/community-one/settings/rooms"),
  );
  await act(async () => [...container.querySelectorAll("button")].find(button => button.textContent?.includes("Create a Room"))!.click());
  await fill("Room Name", "Feedback");
  await submit("Create a Room");
  expect(mocked.createRoom).toHaveBeenCalledWith("community-one", {
    subject: "Feedback",
    permissions: {},
    amityEnabled: false,
  });
  expect(router.state.location.pathname).toBe("/alloy/messages/room-one");
  expect(
    localStorage.getItem(draftKey("community-one/settings/rooms")),
  ).toBeNull();
});

it("uses the authorized community work result without fetching each room", async () => {
  mocked.community.mockResolvedValue({
    ...detail(),
    artifacts: [
      {
        id: "artifact-one",
        conversationId: "room-one",
        title: "Storyboard",
        kind: "image",
        latestVersion: 2,
      },
    ],
  });
  await mount("/alloy/communities/community-one?view=work");
  const contribution = container.querySelector<HTMLAnchorElement>('a[href^="/alloy/messages/room-one?artifact=artifact-one"]');
  expect(contribution?.textContent).toContain("Storyboard");
  expect(new URL(contribution!.href).searchParams.get("returnTo")).toBe("/alloy/communities/community-one?view=work");
  expect(mocked.community).toHaveBeenCalledTimes(1);
  expect(container.querySelector("#hub-workbench-title")).not.toBeNull();
  expect(container.querySelector("dialog")).toBeNull();
});

it("does not silently broaden room access by dropping a draft's unavailable role", async () => {
  localStorage.setItem(
    draftKey("community-one/settings/rooms"),
    JSON.stringify({
      subject: "Restricted review",
      read: ["unavailable-role"],
      send: [],
    }),
  );
  mocked.createRoom.mockRejectedValue(
    new Error("Choose existing hub roles."),
  );
  await mount("/alloy/communities/community-one/settings/rooms");
  await act(async () => [...container.querySelectorAll("button")].find(button => button.textContent?.includes("Create a Room"))!.click());
  await submit("Create a Room");
  expect(mocked.createRoom).toHaveBeenCalledWith("community-one", {
    subject: "Restricted review",
    permissions: { read: ["unavailable-role"] },
    amityEnabled: false,
  });
  expect(container.textContent).toContain("Choose existing hub roles.");
  expect(
    localStorage.getItem(draftKey("community-one/settings/rooms")),
  ).not.toBeNull();
  expect(router.state.location.pathname).toContain("/settings/rooms");
});
