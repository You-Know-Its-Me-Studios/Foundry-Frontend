import { useEffect } from "react";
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
import { blogDate, blogTagLabel } from "../domain/blog";
import { blogService } from "../services/blog";
import "../blog.css";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** /blog/<slug>. The post's HTML was rendered, highlighted and sanitized when the site was built;
 * the edge serves it in the page's first HTML. */
export function BlogPost() {
  const { slug = "" } = useParams();
  const post = useExpansion(`blog-post:${slug}`, () => blogService.post(slug));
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
        <BlogComments slug={slug} />
      </article>
    </PageFrame>
  );
}
