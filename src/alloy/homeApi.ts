import { request } from "../services/api";
import type { ProjectPulse } from "../domain/models";
import type { PostBlock } from "./homeText";

export type HomePerson = {
  id: string;
  name: string;
  handle: string;
  avatarMediaId?: string;
  /** Up to two, from a post author's public profile. */
  disciplines?: string[];
  prooflineEarned?: boolean;
};
export type LinkPreview = {
  url: string;
  host: string;
  title: string;
  description?: string;
  siteName?: string;
};
/** What a post is about. The server keeps the same list (HOME_TAGS). */
export const HOME_TAGS = [
  { id: "shipped", label: "Shipped" },
  { id: "build-log", label: "Build Log" },
  { id: "feedback", label: "Feedback" },
  { id: "code", label: "Code" },
  { id: "recruiting", label: "Recruiting" }
] as const;
export type HomeTag = (typeof HOME_TAGS)[number]["id"];
export const isHomeTag = (value: string | null | undefined): value is HomeTag =>
  HOME_TAGS.some(item => item.id === value);
export const tagLabel = (tag: HomeTag) => HOME_TAGS.find(item => item.id === tag)?.label || tag;

/** An uploaded image (`mediaId`) or a listing's image address (`src`). */
type Thumbnail = { mediaId?: string; src?: string };
/** A Foundry product, course, project, blog post or Glint game shown natively in a post, read live. */
export type FoundryEmbed =
  | (Thumbnail & {
      kind: "product";
      id: string;
      title: string;
      href: string;
      priceLabel: string;
      categoryLabel?: string;
      storeName?: string;
      /** Files went through inspection and Package X-Ray; a preorder has none yet. */
      hasXRay: boolean;
    })
  | {
      kind: "course";
      id: string;
      title: string;
      href: string;
      thumbnailId?: string;
      difficulty?: "beginner" | "intermediate" | "advanced";
      lessonCount: number;
      priceLabel: string;
    }
  | (Thumbnail & {
      kind: "project";
      id: string;
      title: string;
      href: string;
      tagline?: string;
      stageLabel?: string;
      openRoles: number;
      pulse: ProjectPulse | null;
    })
  | {
      /** A Foundry blog post; `src` is its cover. */
      kind: "blog";
      id: string;
      title: string;
      href: string;
      description: string;
      src?: string;
    }
  | (Thumbnail & {
      /** A published Glint browser game. */
      kind: "glint";
      id: string;
      slug: string;
      title: string;
      href: string;
      summary?: string;
      thumbnailMediaId?: string;
      authorName?: string;
      priceLabel: string;
      genreLabel?: string;
    });
export type EmbedRef = { kind: FoundryEmbed["kind"]; id: string };

export type HomePost = {
  id: string;
  /** Profile timelines key each entry, since a post and its repost can both appear. */
  entryId?: string;
  author: HomePerson;
  blocks: PostBlock[];
  tag?: HomeTag;
  /** An uploaded image, or a bundled one on sample posts. */
  image?: { mediaId?: string; src?: string; alt: string };
  link?: LinkPreview;
  resolvedEmbed?: FoundryEmbed;
  /** The card shown is the post's first link's card, so a first link that ends the post gives way
   * to it. */
  cardFromLink?: boolean;
  replyToId?: string;
  rootId?: string;
  replyingTo?: HomePerson;
  repostedBy?: HomePerson;
  createdAt: string;
  replyCount: number;
  repostCount: number;
  likeCount: number;
  /** Unique people who have seen the post. */
  impressionCount: number;
  liked: boolean;
  reposted: boolean;
  bookmarked: boolean;
  mine: boolean;
};
export type HomePage<T> = { items: T[]; next?: string };
export type HomeThread = {
  post: HomePost | { id: string; deleted: true };
  focusId: string;
  replies: HomePost[];
  next?: string;
};
export type HomeProfile = {
  person: HomePerson & { headline: string };
  followers: number;
  following: number;
  viewerFollows: boolean;
  viewerDevlogSubscribed?: boolean;
  self: boolean;
};
export type HomeExpressLimits = {
  alloyExpress: boolean;
  maxSingleUploadBytes: number;
  scheduledPosts: boolean;
};
export type ScheduledPulsePost = {
  id: string;
  authorId: string;
  text: string;
  tag?: HomeTag;
  sendDevlogDigest: boolean;
  publishAt: string;
  status: "scheduled" | "published" | "cancelled";
  publishedPostId?: string;
  createdAt: string;
  updatedAt: string;
};
export type ScheduledPostsResponse = {
  entitled: boolean;
  items: ScheduledPulsePost[];
};
export type SchedulePostInput = {
  text: string;
  tag?: HomeTag;
  publishAt: string;
  sendDevlogDigest?: boolean;
};
export type HomeActivity = {
  id: string;
  kind: "follow" | "reply" | "repost" | "like";
  actor: HomePerson;
  createdAt: string;
  unread: boolean;
  post?: { id: string; rootId: string; text: string };
};
export type NewPost = {
  clientId: string;
  blocks: PostBlock[];
  imageMediaId?: string;
  replyToId?: string;
  tag?: HomeTag;
  embed?: EmbedRef;
};
/** For You is ranked; Following is newest first. A tag or search narrows either. */
export type FeedFilter = {
  tab: "for-you" | "following";
  sort?: "ranked" | "recent";
  noSlop?: boolean;
  tag?: HomeTag;
  q?: string;
};
export type RailBuilder = HomePerson & {
  prooflineEarned: boolean;
  shippedCount: number;
  following: boolean;
};
export type HomeRail = {
  marketplace: {
    id: string;
    title: string;
    href: string;
    ownerName: string;
    priceLabel: string;
    thumbnailMediaId?: string;
    hasXRay: boolean;
  }[];
  projects: {
    id: string;
    name: string;
    href: string;
    openRoles: number;
    pulse: ProjectPulse | null;
  }[];
  glint?: {
    id: string;
    slug: string;
    title: string;
    href: string;
    authorName: string;
    priceLabel: string;
    thumbnailMediaId?: string;
    genreLabel?: string;
  }[];
  builders: RailBuilder[];
};

const base = "/alloy/home";
const page = (after?: string) => (after ? `?${new URLSearchParams({ after })}` : "");
const at = (id: string) => encodeURIComponent(id);
function feedQuery(filter: FeedFilter, after?: string) {
  const params = new URLSearchParams();
  if (filter.tab !== "for-you") params.set("tab", filter.tab);
  if (filter.sort && filter.sort !== "ranked") params.set("sort", filter.sort);
  if (filter.noSlop) params.set("noSlop", "true");
  if (filter.tag) params.set("tag", filter.tag);
  if (filter.q) params.set("q", filter.q);
  if (after) params.set("after", after);
  const query = params.toString();
  return query ? `?${query}` : "";
}

export const homeApi = {
  feed: (filter: FeedFilter, after?: string, signal?: AbortSignal) =>
    request<HomePage<HomePost>>(`${base}/feed${feedQuery(filter, after)}`, "GET", undefined, {
      signal
    }),
  rail: (signal?: AbortSignal) => request<HomeRail>(`${base}/rail`, "GET", undefined, { signal }),
  thread: (id: string, after?: string, signal?: AbortSignal) =>
    request<HomeThread>(`${base}/posts/${at(id)}${page(after)}`, "GET", undefined, { signal }),
  person: (id: string, signal?: AbortSignal) =>
    request<HomeProfile>(`${base}/people/${at(id)}`, "GET", undefined, { signal }),
  personPosts: (id: string, after?: string, signal?: AbortSignal) =>
    request<HomePage<HomePost>>(`${base}/people/${at(id)}/posts${page(after)}`, "GET", undefined, {
      signal
    }),
  bookmarks: (after?: string, signal?: AbortSignal) =>
    request<HomePage<HomePost>>(`${base}/bookmarks${page(after)}`, "GET", undefined, { signal }),
  activity: (after?: string, signal?: AbortSignal) =>
    request<HomePage<HomeActivity>>(`${base}/activity${page(after)}`, "GET", undefined, { signal }),
  unread: (signal?: AbortSignal) =>
    request<{ unread: number }>(`${base}/activity/unread`, "GET", undefined, { signal }),
  seen: () => request(`${base}/activity/seen`, "POST"),
  create: (post: NewPost) => request<HomePost>(`${base}/posts`, "POST", post),
  remove: (id: string) => request(`${base}/posts/${at(id)}`, "DELETE"),
  like: (id: string, on: boolean) =>
    request<{ on: boolean }>(`${base}/posts/${at(id)}/like`, "POST", { on }),
  repost: (id: string, on: boolean) =>
    request<{ on: boolean }>(`${base}/posts/${at(id)}/repost`, "POST", { on }),
  bookmark: (id: string, on: boolean) =>
    request<{ on: boolean }>(`${base}/posts/${at(id)}/bookmark`, "POST", { on }),
  follow: (id: string, on: boolean) =>
    request<{ on: boolean }>(`${base}/people/${at(id)}/follow`, "POST", { on }),
  attachables: (q: string, signal?: AbortSignal) =>
    request<{ items: FoundryEmbed[] }>(
      `${base}/my-attachables${q ? `?${new URLSearchParams({ q })}` : ""}`,
      "GET",
      undefined,
      { signal }
    ),
  reportReasons: (signal?: AbortSignal) =>
    request<{ reasons: { code: string; label: string }[] }>(
      `${base}/report-reasons`,
      "GET",
      undefined,
      { signal }
    ),
  report: (id: string, reasonCode: string, details: string) =>
    request(`${base}/posts/${at(id)}/report`, "POST", { reasonCode, details }),
  /** A Foundry or Glint link comes back as its native card; any other link as a preview. */
  preview: (url: string, signal?: AbortSignal) =>
    request<{ preview: LinkPreview | null; embed: FoundryEmbed | null }>(
      `${base}/link-preview?${new URLSearchParams({ url })}`,
      "GET",
      undefined,
      { signal }
    ),
  expressLimits: (signal?: AbortSignal) =>
    request<HomeExpressLimits>(`${base}/express/limits`, "GET", undefined, { signal }),
  scheduled: (signal?: AbortSignal) =>
    request<ScheduledPostsResponse>(`${base}/scheduled`, "GET", undefined, { signal }),
  schedule: (post: SchedulePostInput) =>
    request<ScheduledPulsePost>(`${base}/scheduled`, "POST", post),
  cancelScheduled: (id: string) =>
    request<ScheduledPulsePost>(`${base}/scheduled/${at(id)}`, "DELETE"),
  devlogSubscribe: (creatorId: string, on: boolean) =>
    request<{ subscribed: boolean }>(
      `${base}/creators/${at(creatorId)}/devlog-subscribe`,
      on ? "POST" : "DELETE"
    )
};
