import { request } from "../services/api";
import type { PostBlock } from "./homeText";

export type HomePerson = { id: string; name: string; handle: string; avatarMediaId?: string };
export type LinkPreview = {
  url: string;
  host: string;
  title: string;
  description?: string;
  siteName?: string;
};
export type HomePost = {
  id: string;
  /** Profile timelines key each entry, since a post and its repost can both appear. */
  entryId?: string;
  author: HomePerson;
  blocks: PostBlock[];
  /** An uploaded image, or a bundled one on sample posts. */
  image?: { mediaId?: string; src?: string; alt: string };
  link?: LinkPreview;
  replyToId?: string;
  rootId?: string;
  replyingTo?: HomePerson;
  repostedBy?: HomePerson;
  createdAt: string;
  replyCount: number;
  repostCount: number;
  likeCount: number;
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
  self: boolean;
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
  imageAlt?: string;
  replyToId?: string;
};

const base = "/alloy/home";
const page = (after?: string) => (after ? `?${new URLSearchParams({ after })}` : "");
const at = (id: string) => encodeURIComponent(id);

export const homeApi = {
  feed: (after?: string, signal?: AbortSignal) =>
    request<HomePage<HomePost>>(`${base}/feed${page(after)}`, "GET", undefined, { signal }),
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
  reportReasons: (signal?: AbortSignal) =>
    request<{ reasons: { code: string; label: string }[] }>(
      `${base}/report-reasons`,
      "GET",
      undefined,
      { signal }
    ),
  report: (id: string, reasonCode: string, details: string) =>
    request(`${base}/posts/${at(id)}/report`, "POST", { reasonCode, details }),
  preview: (url: string, signal?: AbortSignal) =>
    request<{ preview: LinkPreview | null }>(
      `${base}/link-preview?${new URLSearchParams({ url })}`,
      "GET",
      undefined,
      { signal }
    )
};
