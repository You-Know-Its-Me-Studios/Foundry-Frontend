import { request } from "./api";
import { readBlogAuthor, readBlogIndex, readBlogPost } from "../domain/blog";

/** A file the blog build wrote to public/blog, from this site. */
async function blogFile(path: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(path, { headers: { Accept: "application/json" }, signal });
  // A missing file is answered with the application page, so anything but JSON is missing.
  if (!response.ok || !response.headers.get("content-type")?.includes("json")) throw new Error("This post is unavailable.");
  return response.json();
}

export interface BlogCommentAuthor {
  id: string;
  name: string;
  handle?: string;
  path: string;
  avatar?: string;
  avatarMediaId?: string;
}
export interface BlogComment {
  id: string;
  parentId?: string;
  /** Null once the comment was deleted or removed. */
  author: BlogCommentAuthor | null;
  text: string;
  state: "published" | "deleted" | "removed" | "unavailable";
  createdAt: string;
  editedAt?: string;
  mine: boolean;
  /** Replies to a top-level comment, oldest first. Replies have none. */
  replies: BlogComment[];
}
export interface BlogCommentsView {
  slug: string;
  count: number;
  comments: BlogComment[];
  viewer: { signedIn: boolean; canModerate: boolean };
}

const comments = (slug: string) => `/blog/posts/${encodeURIComponent(slug)}/comments`;
const comment = (id: string) => `/blog/comments/${encodeURIComponent(id)}`;

export const blogService = {
  index: () => blogFile("/blog/posts.json").then(readBlogIndex),
  post: (slug: string) => blogFile(`/blog/data/${encodeURIComponent(slug)}.json`).then(value => readBlogPost(value, slug)),
  author: (profileId: string) => request<unknown>(`/blog/authors/${encodeURIComponent(profileId)}`).then(readBlogAuthor),
  comments: (slug: string) => request<BlogCommentsView>(comments(slug)),
  counts: (slugs: string[]) =>
    request<{ counts: Record<string, number> }>(`/blog/comment-counts?${new URLSearchParams({ slugs: slugs.join(",") })}`),
  create: (slug: string, text: string, parentId?: string) =>
    request<{ comment: BlogComment }>(comments(slug), "POST", { text, ...(parentId ? { parentId } : {}) }),
  edit: (id: string, text: string) => request<{ comment: BlogComment }>(comment(id), "PATCH", { text }),
  delete: (id: string) => request<void>(comment(id), "DELETE"),
  /** The post's author or an administrator. */
  remove: (id: string, reason: string) => request<void>(`${comment(id)}/remove`, "POST", { reason }),
  report: (id: string, reason: string) => request<void>(`${comment(id)}/report`, "POST", { reason })
};
