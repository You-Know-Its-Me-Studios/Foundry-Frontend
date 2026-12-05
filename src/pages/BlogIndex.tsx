import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { Empty, PageHead } from "../components/ui";
import { ErrorBox } from "../components/ui/errors";
import { PageLoader } from "../components/loading/Loaders";
import { useExpansion } from "../app/expansion";
import { BLOG_FEED_PATH, BLOG_TITLE, blogDate, blogPostPath, blogTagLabel } from "../domain/blog";
import { blogService } from "../services/blog";
import { useBlogFeedLink } from "../app/blogFeed";
import "../blog.css";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** /blog: every published post, newest first, with a tag filter. */
export function BlogIndex() {
  const [params] = useSearchParams();
  const tag = params.get("tag") || "";
  const index = useExpansion("blog-index", () => blogService.index());
  const posts = index.data?.posts || [];
  const slugs = posts.map(post => post.slug);
  // Comment counts come from Foundry after the page loads; the list renders without them first.
  const counts = useExpansion(`blog-counts:${slugs.join(",")}`, () => blogService.counts(slugs), { enabled: slugs.length > 0 });
  useBlogFeedLink();
  useEffect(() => {
    document.title = tag ? `${BLOG_TITLE}: ${blogTagLabel(tag)} | Foundry` : `${BLOG_TITLE} | Foundry`;
  }, [tag]);
  const tags = [...new Set(posts.flatMap(post => post.tags))].sort();
  const shown = tag ? posts.filter(post => post.tags.includes(tag)) : posts;
  return (
    <PageFrame className="blog-page">
      <PageHead eyebrow="Foundry" title={BLOG_TITLE} actions={<a className="text-link" href={BLOG_FEED_PATH}>RSS Feed</a>} />
      {index.loading && !index.data ? (
        <PageLoader label="Loading the blog" />
      ) : index.error && !index.data ? (
        <ErrorBox error={index.error} />
      ) : (
        <>
          {tags.length > 0 && (
            <nav className="blog-tags" aria-label="Filter by tag">
              <Link className="blog-tag" to="/blog" aria-current={!tag ? "page" : undefined}>
                All
              </Link>
              {tags.map(value => (
                <Link key={value} className="blog-tag" to={`/blog?tag=${encodeURIComponent(value)}`} aria-current={tag === value ? "page" : undefined}>
                  {blogTagLabel(value)}
                </Link>
              ))}
            </nav>
          )}
          {!shown.length ? (
            <Empty title={tag ? "No Posts With This Tag" : "No Posts Yet"} body={tag ? "Choose another tag, or see every post." : "The first posts are on their way."} action={tag ? <Link className="button subtle" to="/blog">All Posts</Link> : undefined} />
          ) : (
            <ol className="blog-list">
              {shown.map(post => {
                const count = counts.data?.counts[post.slug];
                return (
                  <li key={post.slug} className="blog-item">
                    <h2>
                      <Link to={blogPostPath(post.slug)}>{post.title}</Link>
                    </h2>
                    <p className="blog-item-description">{post.description}</p>
                    <p className="blog-meta">
                      <time dateTime={post.updatedAt || post.publishedAt}>{post.updatedAt ? `Updated ${blogDate(post.updatedAt)}` : blogDate(post.publishedAt)}</time>
                      <span>{post.readingMinutes} min read</span>
                      {count !== undefined && <span>{plural(count, "comment")}</span>}
                    </p>
                    {post.tags.length > 0 && (
                      <ul className="blog-item-tags" aria-label="Tags">
                        {post.tags.map(value => (
                          <li key={value}>
                            <Link className="blog-tag" to={`/blog?tag=${encodeURIComponent(value)}`}>
                              {blogTagLabel(value)}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}
    </PageFrame>
  );
}
