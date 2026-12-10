// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FoundryEmbed, HomePost, HomeProfile, HomeRail, ScheduledPulsePost } from "./homeApi";
import { AlloyPageContextSetter, type AlloyPageContext } from "./PageContext";

const mocks = vi.hoisted(() => ({
  feed: vi.fn(),
  rail: vi.fn(),
  thread: vi.fn(),
  person: vi.fn(),
  personPosts: vi.fn(),
  unread: vi.fn(),
  create: vi.fn(),
  attachables: vi.fn(),
  scheduled: vi.fn(),
  schedule: vi.fn(),
  cancelScheduled: vi.fn(),
  devlogSubscribe: vi.fn(),
  follow: vi.fn(),
  app: {
    application: "alloy",
    data: { session: { profileId: "me" as string | null }, media: [] },
    account: { emailVerified: true }
  },
  me: { id: "me", name: "Alice Rivera", handle: "alice" } as { id: string; name: string; handle: string; moderationHidden?: boolean } | null
}));

vi.mock("./homeApi", async importOriginal => {
  const module = await importOriginal<typeof import("./homeApi")>();
  return {
    ...module,
    homeApi: {
      ...module.homeApi,
      feed: mocks.feed,
      rail: mocks.rail,
      thread: mocks.thread,
      person: mocks.person,
      personPosts: mocks.personPosts,
      unread: mocks.unread,
      create: mocks.create,
      attachables: mocks.attachables,
      scheduled: mocks.scheduled,
      schedule: mocks.schedule,
      cancelScheduled: mocks.cancelScheduled,
      devlogSubscribe: mocks.devlogSubscribe,
      follow: mocks.follow
    }
  };
});

vi.mock("../app/state", async importOriginal => ({
  ...(await importOriginal<typeof import("../app/state")>()),
  useApp: () => mocks.app,
  usePerson: () => (mocks.app.data.session.profileId ? mocks.me : null)
}));

vi.mock("../app/impressions", () => ({
  useProductImpression: () => undefined
}));

vi.mock("../uploads/hooks", () => ({
  useUploads: () => undefined,
  useUploadDestination: () => () => undefined
}));

vi.mock("../uploads/manager", () => ({
  uploadManager: { forDestination: () => [] }
}));

import { FoundryEmbedCard } from "./HomeEmbedCard";
import { HomeRightRail } from "./HomeRightRail";
import { Composer } from "./HomePosts";
import { HomeFeedPage, HomeProfilePage, HomeThreadPage } from "./AlloyHomeFeed";

const samplePost = (patch: Partial<HomePost> = {}): HomePost => ({
  id: "post-1",
  author: { id: "alice", name: "Alice Rivera", handle: "alice" },
  blocks: [{ kind: "text", text: "Shipped playable build." }],
  createdAt: new Date().toISOString(),
  replyCount: 1,
  bookmarked: false,
  mine: false,
  ...patch
});

const glintEmbed: Extract<FoundryEmbed, { kind: "glint" }> = {
  kind: "glint",
  id: "game-1",
  slug: "lanternfall-coop",
  title: "Lanternfall Co-op Test",
  href: "/glint/games/lanternfall-coop",
  summary: "4-player rollback combat prototype.",
  mediaId: "media-cover-1",
  thumbnailMediaId: "media-cover-1",
  authorName: "Tomas Vega",
  priceLabel: "Free",
  genreLabel: "Action"
};

let root: Root, host: HTMLDivElement;

function stubPhone(isPhone: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width: 767px") ? isPhone : false,
    media: query,
    addEventListener() {},
    removeEventListener() {}
  }));
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.app.data.session.profileId = "me";
  mocks.app.account = { emailVerified: true };
  mocks.me = { id: "me", name: "Alice Rivera", handle: "alice" };
  mocks.unread.mockResolvedValue({ unread: 0 });
  mocks.feed.mockResolvedValue({ items: [samplePost()] });
  mocks.rail.mockResolvedValue({ marketplace: [], projects: [], builders: [], glint: [] });
  mocks.scheduled.mockResolvedValue({ entitled: false, items: [] });
  mocks.attachables.mockResolvedValue({ items: [] });
  stubPhone(false);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

const render = (
  node: React.ReactNode,
  entry = "/alloy/pulse",
  setContext?: React.Dispatch<React.SetStateAction<AlloyPageContext | undefined>>
) =>
  act(async () => {
    root.render(
      <AlloyPageContextSetter.Provider value={setContext ?? null}>
        <MemoryRouter initialEntries={[entry]}>{node}</MemoryRouter>
      </AlloyPageContextSetter.Provider>
    );
    await new Promise(resolve => setTimeout(resolve, 0));
  });

const click = (el: HTMLElement) =>
  act(async () => {
    el.click();
    await new Promise(resolve => setTimeout(resolve, 0));
  });

const setInput = (el: HTMLInputElement | HTMLTextAreaElement, value: string) =>
  act(async () => {
    const proto =
      el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });

describe("Glint game embeds on Pulse", () => {
  it("renders a playable Glint embed card with Play on Glint CTA and genre eyebrow", async () => {
    await render(<FoundryEmbedCard embed={glintEmbed} />);
    const card = host.querySelector<HTMLAnchorElement>('a.alloy-home-embed[data-kind="glint"]');
    expect(card).not.toBeNull();
    expect(card?.getAttribute("href")).toBe("/glint/games/lanternfall-coop");
    expect(card?.querySelector("small")?.textContent).toBe("Glint · Action");
    expect(card?.querySelector(".alloy-home-embed-title")?.textContent).toBe("Lanternfall Co-op Test");
    expect(card?.textContent).toContain("Play on Glint");
    expect(card?.textContent).toContain("Free · Tomas Vega");
    expect(card?.textContent).toContain("4-player rollback combat prototype.");
  });

  it("lets creators attach a published Glint game in the Pulse composer", async () => {
    mocks.attachables.mockResolvedValue({ items: [glintEmbed] });
    mocks.create.mockResolvedValue(samplePost({ resolvedEmbed: glintEmbed }));
    const onPosted = vi.fn();

    await render(<Composer onPosted={onPosted} />);
    await click(host.querySelector<HTMLButtonElement>('[aria-label="Attach from Foundry or Glint"]')!);
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
    });
    const option = [...host.querySelectorAll<HTMLButtonElement>(".alloy-home-attachable")].find(btn =>
      btn.textContent?.includes("Lanternfall Co-op Test")
    );
    expect(option).toBeDefined();
    expect(option?.textContent).toContain("Glint Game");
    await click(option!);

    expect(host.querySelector('.alloy-home-embed[data-kind="glint"]')).not.toBeNull();
    await act(async () => {
      host
        .querySelector("form.alloy-home-composer")!
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        embed: { kind: "glint", id: "game-1" }
      })
    );
    expect(onPosted).toHaveBeenCalledOnce();
  });
});

describe("Pulse clean social right rail", () => {
  it("hides empty sections completely and omits desktop Search Pulse and Hubs", async () => {
    mocks.app.data.session.profileId = "viewer-empty-rail";
    mocks.rail.mockResolvedValue({
      marketplace: [],
      projects: [],
      builders: [],
      glint: []
    } satisfies HomeRail);

    await render(<HomeRightRail />);
    expect(host.querySelector('input[type="search"]')).toBeNull();
    expect(host.querySelectorAll(".alloy-home-rail-section").length).toBe(0);
    expect(host.textContent).not.toContain("No active projects yet");
    expect(host.textContent).not.toContain("Hubs");
  });

  it("renders non-empty social, Foundry, and Glint sections only", async () => {
    mocks.app.data.session.profileId = "viewer-full-rail";
    mocks.rail.mockResolvedValue({
      builders: [
        { id: "b1", name: "Nadia Cho", handle: "ncho", prooflineEarned: true, shippedCount: 2, following: false }
      ],
      projects: [
        { id: "p1", name: "Kestrel Engine", href: "/projects/p1", openRoles: 2, pulse: null }
      ],
      marketplace: [
        {
          id: "m1",
          title: "Dialogue Kit",
          href: "/marketplace/products/m1",
          ownerName: "Maya",
          priceLabel: "$12.00",
          hasXRay: true
        }
      ],
      glint: [
        {
          id: "g1",
          slug: "lanternfall",
          title: "Lanternfall",
          href: "/glint/games/lanternfall",
          authorName: "Tomas Vega",
          priceLabel: "Free",
          genreLabel: "Action"
        }
      ]
    } satisfies HomeRail);

    await render(<HomeRightRail />);
    const headings = [...host.querySelectorAll(".alloy-home-rail-section h2")].map(h => h.textContent);
    expect(headings).toEqual([
      "Builders to Follow",
      "Active Foundry Projects",
      "Fresh on Marketplace",
      "Playable on Glint"
    ]);
    expect(host.textContent).toContain("Nadia Cho");
    expect(host.textContent).toContain("Kestrel Engine");
    expect(host.textContent).toContain("Lanternfall");
  });
});

describe("Scheduled Pulse posts and Devlog Digest wiring", () => {
  it("hides schedule controls when scheduled posts are not entitled on the current plan", async () => {
    mocks.scheduled.mockResolvedValue({ entitled: false, items: [] });

    await render(<Composer onPosted={vi.fn()} />);
    expect(mocks.scheduled).toHaveBeenCalledOnce();
    expect(host.querySelector('[aria-label="Schedule Post"]')).toBeNull();
    expect(host.querySelector(".alloy-home-schedule-pill")).toBeNull();
  });

  it("shows Schedule popover and queue pill when entitled, and schedules & cancels posts", async () => {
    const existing: ScheduledPulsePost = {
      id: "spost-1",
      authorId: "me",
      text: "Existing queued update",
      tag: "build-log",
      sendDevlogDigest: true,
      publishAt: new Date(Date.now() + 3 * 3600_000).toISOString(),
      status: "scheduled",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const created: ScheduledPulsePost = {
      ...existing,
      id: "spost-2",
      text: "Next devlog milestone"
    };
    mocks.scheduled.mockResolvedValue({ entitled: true, items: [existing] });
    mocks.schedule.mockResolvedValue(created);
    mocks.cancelScheduled.mockResolvedValue({ ...existing, status: "cancelled" });

    await render(<Composer onPosted={vi.fn()} />);
    const queuePill = host.querySelector<HTMLButtonElement>(".alloy-home-schedule-pill")!;
    expect(queuePill).not.toBeNull();
    expect(queuePill.textContent).toContain("Scheduled · 1");

    await setInput(host.querySelector<HTMLTextAreaElement>("textarea.alloy-home-input")!, "Next devlog milestone");
    await click(queuePill);

    const scheduleButton = [...host.querySelectorAll<HTMLButtonElement>(".alloy-home-schedule-actions button")].find(
      b => b.textContent === "Schedule Post"
    )!;
    expect(scheduleButton.disabled).toBe(false);
    await click(scheduleButton);

    expect(mocks.schedule).toHaveBeenCalledWith(
      expect.objectContaining({
        text: "Next devlog milestone",
        sendDevlogDigest: false
      })
    );
    expect(host.querySelector(".alloy-home-schedule-pill")?.textContent).toContain("Scheduled · 2");

    await click(host.querySelector<HTMLButtonElement>(".alloy-home-schedule-pill")!);
    const cancelBtn = host.querySelector<HTMLButtonElement>('[aria-label="Cancel scheduled post"]')!;
    await click(cancelBtn);
    expect(mocks.cancelScheduled).toHaveBeenCalledWith("spost-1");
    expect(host.querySelector(".alloy-home-schedule-pill")?.textContent).toContain("Scheduled · 1");
  });

  it("wires Devlog Digest subscribe/unsubscribe toggle on other creators' Pulse profiles", async () => {
    const creatorProfile: HomeProfile = {
      person: { id: "tomas", name: "Tomas Vega", handle: "tvega", headline: "Netcode builder" },
      viewerFollows: false,
      viewerDevlogSubscribed: false,
      self: false
    };
    mocks.person.mockResolvedValue(creatorProfile);
    mocks.personPosts.mockResolvedValue({ items: [] });
    mocks.devlogSubscribe.mockResolvedValue({ subscribed: true });

    await render(
      <Routes>
        <Route path="/alloy/people/:personId" element={<HomeProfilePage />} />
      </Routes>,
      "/alloy/people/tomas"
    );

    const digestBtn = host.querySelector<HTMLButtonElement>(".alloy-home-digest")!;
    expect(digestBtn).not.toBeNull();
    expect(digestBtn.getAttribute("aria-pressed")).toBe("false");
    expect(digestBtn.textContent).toContain("Devlog Digest");

    await click(digestBtn);
    expect(mocks.devlogSubscribe).toHaveBeenCalledWith("tomas", true);
    expect(digestBtn.getAttribute("aria-pressed")).toBe("true");
    expect(digestBtn.textContent).toContain("Digest Subscribed");

    mocks.devlogSubscribe.mockResolvedValueOnce({ subscribed: false });
    await click(digestBtn);
    expect(mocks.devlogSubscribe).toHaveBeenCalledWith("tomas", false);
    expect(digestBtn.getAttribute("aria-pressed")).toBe("false");
  });
});

describe("Pulse feed framing, thread toolbar removal, and mobile composer collapse", () => {
  it("renders Stream tab (chronological) and consolidates tags + No AI Drops into one filter bar row with zero clout counters", async () => {
    await render(<HomeFeedPage />);
    const tabs = [...host.querySelectorAll('[role="tablist"] [role="tab"]')].map(t => t.textContent);
    expect(tabs).toEqual(["Stream", "Following", "Activity", "Bookmarks"]);
    const bar = host.querySelector(".alloy-home-filterbar");
    expect(bar).not.toBeNull();
    const tags = [...bar!.querySelectorAll('[aria-label="Filter by tag"] button')].map(b => b.textContent);
    const options = [...bar!.querySelectorAll('[aria-label="Feed view options"] button')].map(b => b.textContent);
    expect(tags).toEqual(["All", "Shipped", "Build Log", "Feedback", "Code", "Recruiting"]);
    expect(options).toEqual(["No AI Drops"]);
    expect(host.querySelector(".alloy-home-like, .alloy-home-repost, .alloy-home-impressions")).toBeNull();
  });

  it("opens the Fork modal from a post, blocks empty forks, and publishes a Fork with original commentary", async () => {
    mocks.app.data.session.profileId = "viewer-fork-modal";
    const original = samplePost({ id: "orig-42", blocks: [{ kind: "text", text: "Flat chunk buffers cut frame time in half." }] });
    const createdFork = samplePost({
      id: "fork-99",
      blocks: [{ kind: "text", text: "Packing normals into 10-10-10-2 saved another 35%." }],
      forkOf: {
        id: original.id,
        author: original.author,
        blocks: original.blocks,
        createdAt: original.createdAt
      }
    });
    mocks.feed.mockResolvedValue({ items: [original] });
    mocks.create.mockResolvedValue(createdFork);

    await render(<HomeFeedPage />);
    const forkBtn = host.querySelector<HTMLButtonElement>(".alloy-home-fork")!;
    expect(forkBtn).not.toBeNull();
    await click(forkBtn);

    const dialog = host.querySelector(".alloy-home-fork-modal")!;
    expect(dialog).not.toBeNull();
    expect(dialog.querySelector(".alloy-home-fork-card")?.textContent).toContain("Flat chunk buffers");

    const submitBtn = dialog.querySelector<HTMLButtonElement>(".alloy-home-post-button")!;
    expect(submitBtn.disabled).toBe(true);

    const input = dialog.querySelector<HTMLTextAreaElement>("textarea.alloy-home-input")!;
    await setInput(input, "Packing normals into 10-10-10-2 saved another 35%.");
    expect(submitBtn.disabled).toBe(false);

    await act(async () => {
      dialog
        .querySelector("form.alloy-home-composer")!
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        forkOfId: "orig-42",
        blocks: [{ kind: "text", text: "Packing normals into 10-10-10-2 saved another 35%." }]
      })
    );
    expect(host.querySelector(".alloy-home-fork-modal")).toBeNull();
    expect(host.textContent).toContain("Packing normals into 10-10-10-2 saved another 35%.");
  });

  it("hides public follower and following counts on Pulse profile pages", async () => {
    mocks.person.mockResolvedValue({
      person: { id: "tomas", name: "Tomas Vega", handle: "tvega", headline: "Netcode builder" },
      viewerFollows: false,
      viewerDevlogSubscribed: false,
      self: false
    });
    mocks.personPosts.mockResolvedValue({ items: [] });

    await render(
      <Routes>
        <Route path="/alloy/people/:personId" element={<HomeProfilePage />} />
      </Routes>,
      "/alloy/people/tomas"
    );

    expect(host.querySelector(".alloy-home-counts")).toBeNull();
    expect(host.textContent).not.toMatch(/\bFollowers\b/);
  });

  it("clears the redundant Pulse breadcrumb toolbar on Thread view", async () => {
    let context: AlloyPageContext | undefined;
    const setContext: React.Dispatch<React.SetStateAction<AlloyPageContext | undefined>> = value => {
      context = typeof value === "function" ? value(context) : value;
    };
    mocks.thread.mockResolvedValue({
      post: samplePost({ id: "post-42" }),
      focusId: "post-42",
      replies: [samplePost({ id: "reply-1", replyToId: "post-42", rootId: "post-42" })]
    });

    await render(
      <Routes>
        <Route path="/alloy/posts/:postId" element={<HomeThreadPage />} />
      </Routes>,
      "/alloy/posts/post-42",
      setContext
    );

    expect(context?.crumbs).toEqual([]);
    expect(host.querySelector(".alloy-home-thread-root")).not.toBeNull();
  });

  it("collapses the Pulse composer into a 1-line trigger pill on mobile (<768px) and expands on tap", async () => {
    stubPhone(true);
    await render(<Composer collapsibleOnPhone onPosted={vi.fn()} />);

    const trigger = host.querySelector<HTMLButtonElement>(".alloy-home-composer-trigger");
    expect(trigger).not.toBeNull();
    expect(trigger?.textContent).toContain("Share a build update, diff, screenshot, or shipped link.");
    expect(host.querySelector("form.alloy-home-composer")).toBeNull();

    await click(trigger!);
    expect(host.querySelector("form.alloy-home-composer")).not.toBeNull();

    const cancel = [...host.querySelectorAll<HTMLButtonElement>("button.alloy-secondary")].find(
      b => b.textContent === "Cancel"
    )!;
    await click(cancel);
    expect(host.querySelector(".alloy-home-composer-trigger")).not.toBeNull();
    expect(host.querySelector("form.alloy-home-composer")).toBeNull();
  });
});
