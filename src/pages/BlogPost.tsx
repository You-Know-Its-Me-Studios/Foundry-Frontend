import { useEffect, useMemo } from "react";
import { useParams } from "react-router-dom";
import { ArrowLeft } from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { Unavailable } from "../components/ui";
import { Avatar } from "../components/ui/cards";
import { PageLoader } from "../components/loading/Loaders";
import { BlogComments } from "../components/BlogComments";
import { MarkdownBody } from "../components/MarkdownBody";
import { useExpansion } from "../app/expansion";
import { useBlogFeedLink } from "../app/blogFeed";
import { brandedTitle } from "../domain/page-title";
import { blogDate, blogPostPath, blogTagLabel, type BlogPostSummary } from "../domain/blog";
import { blogService } from "../services/blog";
import "../blog.css";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

function selectRelatedPosts(all: BlogPostSummary[], current: BlogPostSummary): BlogPostSummary[] {
  const currentTags = new Set(current.tags);
  return all
    .filter(item => item.slug !== current.slug)
    .map(item => ({
      item,
      overlap: item.tags.reduce((score, tag) => score + (currentTags.has(tag) ? 1 : 0), 0)
    }))
    .sort((a, b) => b.overlap - a.overlap || b.item.publishedAt.localeCompare(a.item.publishedAt))
    .slice(0, 3)
    .map(entry => entry.item);
}

/** /blog/<slug>. The post's HTML was rendered, highlighted and sanitized when the site was built;
 * the edge serves it in the page's first HTML. */
export function BlogPost() {
  const { slug = "" } = useParams();
  const post = useExpansion(`blog-post:${slug}`, () => blogService.post(slug));
  const index = useExpansion("blog-index", () => blogService.index());
  const authorId = post.data?.authorId;
  const author = useExpansion(`blog-author:${authorId || ""}`, () => blogService.author(authorId!), { enabled: !!authorId });
  // The same read as the comments below, for the count beside the date.
  const comments = useExpansion(`blog-comments:${slug}`, () => blogService.comments(slug), { enabled: !!post.data });
  useBlogFeedLink();
  useEffect(() => {
    if (post.data) document.title = brandedTitle(post.data.title);
  }, [post.data]);
  useEffect(() => {
    if (post.error && !post.data) document.title = brandedTitle("Post Unavailable");
  }, [post.error, post.data]);
  const related = useMemo(
    () => (post.data && index.data?.posts.length ? selectRelatedPosts(index.data.posts, post.data) : []),
    [post.data, index.data]
  );
  if (!post.data) return post.error ? <Unavailable label="Post" /> : <PageLoader label="Loading the post" />;
  const value = post.data;
  return (
    <PageFrame className="blog-post-page">
      <article className="blog-post">
        <Link className="back-link" to="/blog">
          <ArrowLeft size={16} aria-hidden="true" />
          Blog
        </Link>
        <h1>{value.title}</h1>
        <p className="blog-post-description">{value.description}</p>
        <div className="blog-byline">
          {author.data ? (
            <Link className="blog-author" to={author.data.path}>
              <Avatar person={author.data} size="small" />
              <span>{author.data.name}</span>
            </Link>
          ) : (
            <span className="blog-author">@{value.author}</span>
          )}
          <p className="blog-meta">
            <time dateTime={value.updatedAt || value.publishedAt}>
              {value.updatedAt ? `Updated ${blogDate(value.updatedAt)}` : blogDate(value.publishedAt)}
            </time>
            <span>{value.readingMinutes} min read</span>
            {comments.data && <a href="#comments">{plural(comments.data.count, "comment")}</a>}
          </p>
        </div>
        {value.tags.length > 0 && (
          <ul className="blog-item-tags blog-post-tags" aria-label="Tags">
            {value.tags.map(tag => (
              <li key={tag}>
                <Link className="blog-tag" to={`/blog?tag=${encodeURIComponent(tag)}`}>
                  {blogTagLabel(tag)}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <hr className="blog-post-rule" />
        {value.cover && <img className="blog-cover" src={value.cover} alt="" decoding="async" />}
        <MarkdownBody html={value.html} />
        <aside
          aria-label="Try Foundry Free"
          style={{
            marginTop: "28px",
            padding: "20px 22px",
            borderRadius: "var(--radius-control, 12px)",
            border: "1px solid var(--line)",
            background: "var(--panel)",
            display: "flex",
            flexDirection: "column",
            gap: "12px"
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <strong style={{ fontSize: "18px", lineHeight: 1.3, color: "var(--text)" }}>
              Try Foundry Free
            </strong>
            <p style={{ margin: 0, fontSize: "15px", lineHeight: 1.5, color: "var(--muted)" }}>
              Build a free 3D digital business card, scan any ZIP package with Package X-Ray, connect your coding agent to Foundry MCP, or launch your studio workspace with one free account.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
            <Link className="button" to="/register">
              Create Free Account
            </Link>
            <Link className="button subtle" to="/try/business-card">
              3D Business Card
            </Link>
            <Link className="button subtle" to="/try/package-xray">
              Package X-Ray
            </Link>
            <Link className="button subtle" to="/mcp">
              Foundry MCP
            </Link>
          </div>
        </aside>
        {related.length > 0 && (
          <section
            aria-label="Related Posts"
            style={{
              marginTop: "24px",
              paddingTop: "24px",
              borderTop: "1px solid var(--line)",
              display: "flex",
              flexDirection: "column",
              gap: "14px"
            }}
          >
            <h2 style={{ margin: 0, fontSize: "20px", fontWeight: 600, lineHeight: 1.2 }}>
              Related Posts
            </h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                gap: "14px"
              }}
            >
              {related.map(item => (
                <Link
                  key={item.slug}
                  to={blogPostPath(item.slug)}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                    padding: "16px",
                    borderRadius: "var(--radius-control, 12px)",
                    border: "1px solid var(--line)",
                    background: "var(--panel)",
                    textDecoration: "none",
                    color: "var(--text)"
                  }}
                >
                  <strong style={{ fontSize: "15px", lineHeight: 1.35 }}>{item.title}</strong>
                  <span style={{ fontSize: "13px", lineHeight: 1.45, color: "var(--muted)" }}>
                    {item.description}
                  </span>
                  <span style={{ fontSize: "12px", color: "var(--muted)", marginTop: "auto" }}>
                    {blogDate(item.updatedAt || item.publishedAt)} · {item.readingMinutes} min read
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
        <BlogComments slug={slug} />
      </article>
    </PageFrame>
  );
}
