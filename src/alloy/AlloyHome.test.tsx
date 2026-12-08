// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FoundryEmbed, HomePost } from "./homeApi";

const mocks = vi.hoisted(() => ({
  like: vi.fn(),
  repost: vi.fn(),
  bookmark: vi.fn(),
  feed: vi.fn(),
  rail: vi.fn(),
  unread: vi.fn(),
  follow: vi.fn(),
  person: vi.fn(),
  alloyHome: null as Record<string, unknown> | null,
  alloyActivity: null as Record<string, unknown> | null,
  alloyDirectory: null as Record<string, unknown> | null,
  app: { data: { session: { profileId: "me" as string | null } } }
}));
vi.mock("./homeApi", async importOriginal => {
  const module = await importOriginal<typeof import("./homeApi")>();
  return {
    ...module,
    homeApi: {
      ...module.homeApi,
      like: mocks.like,
      repost: mocks.repost,
      bookmark: mocks.bookmark,
      feed: mocks.feed,
      rail: mocks.rail,
      unread: mocks.unread,
      follow: mocks.follow,
      person: mocks.person
    }
  };
});
vi.mock("./state", async importOriginal => {
  const actual = await importOriginal<typeof import("./state")>();
  return {
    ...actual,
    useAlloy: () => ({
      home: mocks.alloyHome,
      loading: false,
      error: "",
      refresh: vi.fn(async () => {}),
      loadPage: vi.fn(async () => {})
    }),
    useResource: (_load: unknown, key: string) => ({
      data: key.startsWith("alloy-directory:") ? mocks.alloyDirectory : mocks.alloyActivity,
      loading: false,
      loaded: true,
      error: "",
      refresh: vi.fn(async () => {}),
      loadMore: vi.fn(async () => {})
    }),
    useAction: () => ({
      run: async (fn: () => Promise<unknown>) => fn(),
      pending: false,
      error: "",
      clearError: () => {}
    })
  };
});
vi.mock("../onboarding/NextSteps", () => ({
  NextSteps: () => <section data-testid="next-steps">Next Steps</section>
}));
vi.mock("../app/state", async importOriginal => ({
  ...(await importOriginal<typeof import("../app/state")>()),
  useApp: () => mocks.app,
  usePerson: () =>
    mocks.app.data.session.profileId ? { id: "me", name: "Member", handle: "member" } : null
}));
vi.mock("../app/impressions", () => ({
  usePostImpression: () => undefined,
  useProductImpression: () => undefined,
  countPostSeen: vi.fn()
}));
vi.mock("./HomeRightRail", () => ({
  HomeRightRail: () => null,
  HomeSearch: () => null,
  FollowButton: () => null
}));
vi.mock("./HomePosts", async importOriginal => ({
  ...(await importOriginal<typeof import("./HomePosts")>()),
  Composer: () => null
}));
import { PostCard } from "./HomePosts";
import { HomeFeedPage } from "./AlloyHomeFeed";
import { FoundryEmbedCard } from "./HomeEmbedCard";
import { HomeScreen } from "./AlloyHome";
import { Conversations } from "./ConversationDirectory";
import { PeopleDirectory } from "./People";

const post = (change: Partial<HomePost> = {}): HomePost => ({
  id: "post-1",
  author: { id: "author", name: "Ada Builder", handle: "ada" },
  blocks: [{ kind: "text", text: "Shipped the level editor." }],
  createdAt: new Date().toISOString(),
  replyCount: 0,
  repostCount: 2,
  likeCount: 4,
  impressionCount: 10,
  liked: false,
  reposted: false,
  bookmarked: false,
  mine: false,
  ...change
});
/** A save the test settles when it chooses. */
function deferred() {
  let resolve!: () => void, reject!: (error: Error) => void;
  const promise = new Promise<{ on: boolean }>((done, fail) => {
    resolve = () => done({ on: true });
    reject = fail;
  });
  return { promise, resolve, reject };
}
/** A post kept by its page, as the feed keeps it. */
function Card({ initial }: { initial: HomePost }) {
  const [value, setValue] = useState(initial);
  return <PostCard post={value} onChange={setValue} openOnClick={false} />;
}
function Location() {
  const location = useLocation();
  return <output data-testid="location">{location.search}</output>;
}

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.app.data.session.profileId = "me";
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
const render = (node: React.ReactNode, path = "/alloy") =>
  act(async () =>
    root.render(
      <MemoryRouter initialEntries={[path]}>
        {node}
        <Location />
      </MemoryRouter>
    )
  );
const control = (className: string) => host.querySelector<HTMLButtonElement>(`.${className}`)!;
const tap = (button: HTMLButtonElement) => act(async () => button.click());
const settle = (save: () => void) =>
  act(async () => {
    save();
    await new Promise(resolve => setTimeout(resolve, 0));
  });

describe("Alloy Home post actions", () => {
  it("sparks a post at once and keeps it when the save succeeds", async () => {
    const save = deferred();
    mocks.like.mockReturnValueOnce(save.promise);
    await render(<Card initial={post()} />);
    await tap(control("alloy-home-like"));
    expect(control("alloy-home-like").getAttribute("aria-pressed")).toBe("true");
    expect(control("alloy-home-like").getAttribute("aria-label")).toBe("Undo Spark, 5 sparks");
    expect(mocks.like).toHaveBeenCalledWith("post-1", true);
    await settle(save.resolve);
    expect(control("alloy-home-like").getAttribute("aria-pressed")).toBe("true");
  });

  it("puts a failed Spark back and says why", async () => {
    const save = deferred();
    mocks.like.mockReturnValueOnce(save.promise);
    await render(<Card initial={post()} />);
    await tap(control("alloy-home-like"));
    await settle(() => save.reject(new Error("Sparks are unavailable right now.")));
    expect(control("alloy-home-like").getAttribute("aria-pressed")).toBe("false");
    expect(control("alloy-home-like").getAttribute("aria-label")).toBe("Spark, 4 sparks");
    expect(host.textContent).toContain("Sparks are unavailable right now.");
  });

  it("saves only the final state after a quick double tap", async () => {
    const first = deferred();
    mocks.like.mockReturnValueOnce(first.promise).mockResolvedValueOnce({ on: false });
    await render(<Card initial={post()} />);
    await tap(control("alloy-home-like"));
    await tap(control("alloy-home-like"));
    expect(control("alloy-home-like").getAttribute("aria-label")).toBe("Spark, 4 sparks");
    await settle(first.resolve);
    expect(mocks.like.mock.calls).toEqual([
      ["post-1", true],
      ["post-1", false]
    ]);
    expect(control("alloy-home-like").getAttribute("aria-pressed")).toBe("false");
  });

  it("reposts with its turn on the member's own tap, and undoes without one", async () => {
    mocks.repost.mockResolvedValue({ on: true });
    await render(<Card initial={post()} />);
    await tap(control("alloy-home-repost"));
    expect(control("alloy-home-repost").getAttribute("aria-pressed")).toBe("true");
    expect(control("alloy-home-repost").getAttribute("aria-label")).toBe("Undo Repost, 3 reposts");
    expect(control("alloy-home-repost").hasAttribute("data-turning")).toBe(true);
    expect(mocks.repost).toHaveBeenCalledWith("post-1", true);
    await tap(control("alloy-home-repost"));
    expect(control("alloy-home-repost").getAttribute("aria-label")).toBe("Repost, 2 reposts");
    expect(control("alloy-home-repost").hasAttribute("data-turning")).toBe(false);
    expect(mocks.repost).toHaveBeenLastCalledWith("post-1", false);
  });

  it("ends the turn when a repost is rolled back, and has none with reduced motion", async () => {
    const save = deferred();
    mocks.repost.mockReturnValueOnce(save.promise);
    await render(<Card initial={post()} />);
    await tap(control("alloy-home-repost"));
    await settle(() => save.reject(new Error("Reposting failed.")));
    expect(control("alloy-home-repost").getAttribute("aria-pressed")).toBe("false");
    expect(control("alloy-home-repost").hasAttribute("data-turning")).toBe(false);
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("reduce"),
      media: query,
      addEventListener() {},
      removeEventListener() {}
    }));
    mocks.repost.mockResolvedValueOnce({ on: true });
    await tap(control("alloy-home-repost"));
    expect(control("alloy-home-repost").getAttribute("aria-pressed")).toBe("true");
    expect(control("alloy-home-repost").hasAttribute("data-turning")).toBe(false);
  });

  it("bookmarks at once and returns the bookmark when saving fails", async () => {
    const save = deferred();
    mocks.bookmark.mockReturnValueOnce(save.promise);
    await render(<Card initial={post()} />);
    await tap(control("alloy-home-bookmark"));
    expect(control("alloy-home-bookmark").getAttribute("aria-pressed")).toBe("true");
    expect(control("alloy-home-bookmark").getAttribute("aria-label")).toBe("Remove Bookmark");
    expect(mocks.bookmark).toHaveBeenCalledWith("post-1", true);
    await settle(() => save.reject(new Error("Bookmarks are unavailable.")));
    expect(control("alloy-home-bookmark").getAttribute("aria-label")).toBe("Bookmark");
  });

  it("shows read-only counts to visitors", async () => {
    mocks.app.data.session.profileId = null;
    await render(<Card initial={post({ repostCount: 1 })} />);
    expect(host.querySelector(".alloy-home-like, .alloy-home-repost, .alloy-home-bookmark")).toBeNull();
    expect(host.querySelector('[aria-label="4 sparks"]')).not.toBeNull();
    expect(host.querySelector('[aria-label="1 reposts"]')).not.toBeNull();
  });

  it("renders a compact Proofline icon beside approved authors without a text pill", async () => {
    await render(
      <Card initial={post({ author: { id: "author", name: "Ada Builder", handle: "ada", prooflineEarned: true } })} />
    );
    const byline = host.querySelector(".alloy-home-name");
    expect(byline?.textContent).toBe("Ada Builder");
    const mark = byline?.querySelector(".proofline-mark");
    expect(mark?.getAttribute("role")).toBe("img");
    expect(mark?.getAttribute("aria-label")).toContain("Proofline Approved");
    expect(mark?.querySelector(".proofline-icon")).not.toBeNull();
    expect(host.querySelector(".proofline-badge, .proofline-small")).toBeNull();
  });
});

describe("Alloy Home tag filters", () => {
  const pills = () =>
    Array.from(host.querySelectorAll('[aria-label="Filter by tag"] button'), item => [
      item.textContent,
      item.getAttribute("aria-pressed")
    ]);
  const pill = (label: string) =>
    [...host.querySelectorAll<HTMLButtonElement>('[aria-label="Filter by tag"] button')].find(
      item => item.textContent === label
    )!;
  const lastFilter = () => mocks.feed.mock.calls.at(-1)![0];

  beforeEach(() => {
    mocks.app.data.session.profileId = null;
    mocks.feed.mockImplementation(async (filter: { tag?: string }) => ({
      items: filter.tag === "code" ? [] : [post({ tag: "shipped" })]
    }));
  });

  it("reads the tag from the address and shows it as the selected filter", async () => {
    await render(<HomeFeedPage />, "/alloy?tag=shipped");
    expect(lastFilter()).toEqual({ tab: "for-you", tag: "shipped" });
    expect(pills()).toEqual([
      ["All", "false"],
      ["Shipped", "true"],
      ["Build Log", "false"],
      ["Feedback", "false"],
      ["Code", "false"],
      ["Recruiting", "false"]
    ]);
    // A tagged post opens its tag's filter from its header strip.
    expect(host.querySelector(".alloy-home-post-strip")?.getAttribute("href")).toContain("tag=shipped");
  });

  it("switches tags from the pills, clears one tapped again, and ignores an unknown tag", async () => {
    await render(<HomeFeedPage />, "/alloy?tag=nonsense");
    expect(lastFilter()).toEqual({ tab: "for-you" });
    expect(pill("All").getAttribute("aria-pressed")).toBe("true");
    await tap(pill("Code"));
    expect(host.querySelector('[data-testid="location"]')?.textContent).toBe("?tag=code");
    expect(lastFilter()).toEqual({ tab: "for-you", tag: "code" });
    expect(host.textContent).toContain("No Code posts yet.");
    await tap(pill("Code"));
    expect(host.querySelector('[data-testid="location"]')?.textContent).toBe("");
    expect(lastFilter()).toEqual({ tab: "for-you" });
  });
});

describe("Foundry work in a post", () => {
  const embeds: FoundryEmbed[] = [
    {
      kind: "product",
      id: "kit",
      title: "Dialogue Kit",
      href: "/marketplace/products/kit",
      priceLabel: "$12.00",
      categoryLabel: "Tools & Utilities",
      hasXRay: true
    },
    {
      kind: "course",
      id: "course",
      title: "Shader Basics",
      href: "/learning/courses/course",
      difficulty: "beginner",
      lessonCount: 1,
      priceLabel: "Free"
    },
    {
      kind: "project",
      id: "project",
      title: "Night Signal",
      href: "/projects/project",
      tagline: "A radio mystery.",
      stageLabel: "Prototype",
      openRoles: 2,
      pulse: {
        lastActiveAt: new Date().toISOString(),
        tasksClosedLast7d: 3,
        latestBuildAt: null,
        activityTier: "active_today"
      }
    }
  ];

  it("shows a product's price and inspection, a course's level and lessons, and a project's activity and roles", async () => {
    await render(
      <>
        {embeds.map(embed => (
          <FoundryEmbedCard key={embed.kind} embed={embed} />
        ))}
      </>
    );
    const cards = Array.from(host.querySelectorAll<HTMLAnchorElement>("a.alloy-home-embed"), card => [
      card.getAttribute("data-kind"),
      card.getAttribute("href"),
      card.querySelector("small")?.textContent,
      card.querySelector(".alloy-home-embed-meta")?.textContent
    ]);
    expect(cards).toEqual([
      ["product", "/marketplace/products/kit", "Marketplace · Tools & Utilities", "$12.00"],
      ["course", "/learning/courses/course", "Course", "FreeBeginner · 1 Lesson"],
      ["project", "/projects/project", "Project", "Active today · 3 tasks closed this week2 Open Roles · Prototype"]
    ]);
    expect(host.querySelector('[aria-label="Package X-Ray inspected"]')).not.toBeNull();
    expect(host.querySelector('[aria-label="Automated file inspection"]')).toBeNull();
    expect(host.textContent).toContain("A radio mystery.");
  });

  it("shows what will be posted in the composer, with a way to take it off", async () => {
    const remove = vi.fn();
    const product = embeds[0] as Extract<FoundryEmbed, { kind: "product" }>;
    await render(<FoundryEmbedCard embed={{ ...product, hasXRay: false }} onRemove={remove} />);
    expect(host.querySelector("a")).toBeNull();
    expect(host.querySelector('[aria-label="Package X-Ray inspected"]')).toBeNull();
    await tap(host.querySelector<HTMLButtonElement>('[aria-label="Remove Dialogue Kit"]')!);
    expect(remove).toHaveBeenCalledOnce();
  });
});

describe("Adaptive Studio Home", () => {
  beforeEach(() => {
    mocks.app.data.session.profileId = "me";
    mocks.alloyHome = null;
    mocks.alloyActivity = null;
    mocks.feed.mockResolvedValue({ items: [post()] });
    mocks.rail.mockResolvedValue({
      marketplace: [],
      projects: [],
      builders: [
        {
          id: "ada",
          name: "Ada Builder",
          handle: "ada",
          prooflineEarned: true,
          shippedCount: 3,
          following: false
        }
      ]
    });
  });

  it("lands cold-start newcomers into live Pulse with Next Steps, builders to follow, and no empty Hub boxes or Explore Public Hubs pitch", async () => {
    mocks.alloyHome = {
      profileId: "me",
      communities: [],
      conversations: [],
      requests: [],
      invites: [],
      conversationRequests: []
    };
    await render(<HomeScreen />);
    await act(async () => new Promise(resolve => setTimeout(resolve, 0)));

    expect(host.textContent).toContain("Live on Pulse");
    expect(host.textContent).toContain("Shipped the level editor.");
    expect(host.textContent).toContain("People to Follow");
    expect(host.textContent).toContain("Ada Builder");
    expect(host.textContent).toContain("Working on an active project?");
    expect(host.textContent).toContain("Create a Hub");
    expect(host.querySelector('[data-testid="next-steps"]')).not.toBeNull();
    expect(host.textContent).not.toContain("Explore Hubs");
    expect(host.textContent).not.toContain("Explore Public Hubs");
    expect(host.textContent).not.toContain("No direct messages yet.");
    expect(host.textContent).not.toContain("Contributions shared with you will appear here.");
  });

  it("renders active Studio Home without [Open] Open duplication or ordinary unread DM duplication in Needs Attention", async () => {
    mocks.alloyHome = {
      profileId: "me",
      communities: [
        {
          id: "hub-1",
          name: "Orbit Studio",
          joined: true,
          memberCount: 5,
          unread: 2,
          ownerId: "me",
          visibility: "private",
          roles: [],
          description: ""
        }
      ],
      conversations: [
        {
          id: "room-1",
          kind: "room",
          subject: "art-review",
          communityId: "hub-1",
          participantIds: ["me"],
          readAt: {},
          unread: 2,
          lastMessage: "Uploaded lighting pass v3",
          updatedAt: new Date().toISOString(),
          permissions: {}
        },
        {
          id: "dm-1",
          kind: "dm",
          subject: "Sam Rivera",
          peer: { id: "sam", name: "Sam Rivera", handle: "sam" },
          participantIds: ["me", "sam"],
          readAt: {},
          unread: 1,
          lastMessage: "Ping when ready to playtest",
          updatedAt: new Date().toISOString(),
          // Ordinary unread DM alert should stay in Recent Messages, not duplicate into Needs Attention.
          alert: { id: "msg-1", body: "Ping when ready to playtest", createdAt: new Date().toISOString() },
          permissions: {}
        },
        {
          id: "dm-pending",
          kind: "dm",
          subject: "Kai Chen",
          peer: { id: "kai", name: "Kai Chen", handle: "kai" },
          participantIds: ["me", "kai"],
          readAt: {},
          unread: 1,
          requestState: "pending",
          requestBy: "kai",
          lastMessage: "Can we collaborate on audio?",
          updatedAt: new Date().toISOString(),
          permissions: {}
        }
      ],
      requests: [
        {
          id: "req-1",
          conversationId: "room-1",
          title: "Lighting pass review",
          body: "Check shadow contrast in room 4",
          kind: "review",
          state: "open",
          authorId: "sam",
          volunteerIds: []
        }
      ],
      artifacts: [
        {
          id: "art-1",
          conversationId: "room-1",
          title: "Boss Arena Lighting",
          kind: "image",
          ownerId: "sam",
          latestVersion: 3,
          createdAt: new Date().toISOString(),
          roomName: "art-review",
          observationCount: 4,
          accepted: true
        }
      ],
      invites: [],
      conversationRequests: []
    };

    await render(<HomeScreen />);

    const radar = host.querySelector("#alloy-home-radar")!;
    expect(radar.textContent).toContain("Lighting pass review");
    expect(radar.textContent).toContain("Review Request");
    expect(radar.textContent).not.toMatch(/Open\s*Open/);
    expect(radar.textContent).toContain("DM Request");
    expect(radar.textContent).toContain("Kai Chen");
    // Ordinary unread DM must not be duplicated into Needs Attention.
    expect(radar.textContent).not.toContain("Sam Rivera");

    // Recent Messages has the active DM.
    const recent = host.querySelector(".alloy-home-recent")!;
    expect(recent.textContent).toContain("Sam Rivera");
    expect(recent.textContent).toContain("Open Inbox");

    // Workbench Reviews shows enriched card metadata.
    const work = host.querySelector(".alloy-home-work")!;
    expect(work.textContent).toContain("Boss Arena Lighting");
    expect(work.textContent).toContain("Accepted");
    expect(work.textContent).toContain("4 notes");

    // Your Project Hubs shows memberCount and Briefing/Board/Work micro-links.
    const hubs = host.querySelector(".alloy-home-hubs")!;
    expect(hubs.textContent).toContain("Orbit Studio");
    expect(hubs.textContent).toContain("5 members");
    expect(hubs.querySelector('a[href="/alloy/communities/hub-1?view=board"]')).not.toBeNull();
    expect(hubs.querySelector('a[href="/alloy/communities/hub-1?view=work"]')).not.toBeNull();
  });

  it("collapses Needs Attention to a slim caught-up bar when an active member has 0 attention items", async () => {
    mocks.alloyHome = {
      profileId: "me",
      communities: [
        {
          id: "hub-1",
          name: "Orbit Studio",
          joined: true,
          memberCount: 2,
          unread: 0,
          ownerId: "me",
          visibility: "private",
          roles: [],
          description: ""
        }
      ],
      conversations: [],
      requests: [],
      artifacts: [],
      invites: [],
      conversationRequests: []
    };

    await render(<HomeScreen />);
    const attention = host.querySelector(".alloy-home-attention")!;
    expect(attention.classList.contains("is-caught-up")).toBe(true);
    expect(attention.textContent).toContain("All caught up");
    expect(host.querySelector("#alloy-home-radar")).toBeNull();
  });
});

describe("Unified Master-Detail Inbox", () => {
  beforeEach(() => {
    mocks.app.data.session.profileId = "me";
    mocks.alloyActivity = null;
    mocks.alloyDirectory = null;
    mocks.person.mockResolvedValue({
      person: { id: "ada", name: "Ada Builder", handle: "ada", headline: "Graphics programmer" },
      followers: 12,
      following: 5,
      viewerFollows: false,
      self: false
    });
    mocks.follow.mockResolvedValue({ on: true });
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("min-width: 768px"),
      media: query,
      addEventListener() {},
      removeEventListener() {}
    }));
  });

  it("renders segmented Messages, Attention, People tabs with ONE New button and Attention inline detail", async () => {
    mocks.alloyHome = {
      profileId: "me",
      communities: [],
      conversations: [
        {
          id: "dm-1",
          kind: "dm",
          subject: "Sam Rivera",
          peer: { id: "sam", name: "Sam Rivera", handle: "sam" },
          participantIds: ["me", "sam"],
          readAt: {},
          unread: 2,
          lastMessage: "See you in review",
          updatedAt: new Date().toISOString(),
          permissions: {}
        }
      ],
      requests: [
        {
          id: "req-42",
          conversationId: "room-1",
          title: "Shader review",
          body: "Check PBR specular falloff",
          kind: "review",
          state: "open",
          authorId: "sam",
          volunteerIds: []
        }
      ],
      invites: [],
      conversationRequests: []
    };

    await render(<Conversations />, "/alloy/messages?tab=attention");
    const segments = [...host.querySelectorAll(".alloy-inbox-segment")].map(el => el.textContent);
    expect(segments).toEqual(["Messages2", "Attention1", "People"]);
    expect(host.querySelectorAll('a[href="/alloy/messages/new"]').length).toBe(1);
    expect(host.querySelector(".alloy-inbox-detail")?.textContent).toContain("Shader review");
    expect(host.querySelector(".alloy-inbox-detail")?.textContent).toContain("Open Request");
  });

  it("renders People inside the same Master-Detail Inbox with Collaborator Quick-Card actions", async () => {
    mocks.alloyHome = {
      profileId: "me",
      communities: [],
      conversations: [],
      requests: [],
      invites: [],
      conversationRequests: []
    };
    mocks.alloyDirectory = {
      people: [
        { id: "ada", name: "Ada Builder", handle: "ada", role: "Technical Artist" }
      ],
      bots: []
    };

    await render(<PeopleDirectory />, "/alloy/people");
    await act(async () => new Promise(resolve => setTimeout(resolve, 0)));

    expect(host.querySelector('.alloy-inbox-segment[aria-current="page"]')?.textContent).toBe("People");
    const detail = host.querySelector(".alloy-inbox-detail")!;
    expect(detail.textContent).toContain("Ada Builder");
    expect(detail.textContent).toContain("Graphics programmer");
    expect(detail.textContent).toContain("Start Message");
    expect(detail.textContent).toContain("Follow on Pulse");
    expect(detail.textContent).toContain("View Foundry Profile");
  });
});
