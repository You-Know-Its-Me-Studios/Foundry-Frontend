import { Link } from "react-router-dom";
import { useState } from "react";
import { ArrowRight, ArrowUpRight } from "@phosphor-icons/react";
import { useNews } from "../app/useNews";
import { newsService } from "../services/news";
import type { NewsArticle } from "../domain/news";
import { ErrorBox, Pending } from "./ui";
export function NewsAttribution({
  article,
  showAuthor = true,
}: {
  article: NewsArticle;
  showAuthor?: boolean;
}) {
  const date = new Date(article.publishedAt);
  return (
    <div className="news-attribution">
      <span>{article.publisher}</span>
      {showAuthor && article.author && (
        <span className="news-author">{article.author}</span>
      )}
      {Number.isFinite(date.getTime()) && (
        <time dateTime={article.publishedAt}>
          {date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            timeZone: "UTC",
          })}
        </time>
      )}
    </div>
  );
}
export function NewsStory({
  article,
  featured = false,
  homepage = false,
}: {
  article: NewsArticle;
  featured?: boolean;
  homepage?: boolean;
}) {
  const [failedImage, setFailedImage] = useState<string>();
  const image = article.sourceId !== "techrepublic" && article.image;
  const showImage = featured && image && failedImage !== image.url;
  const excerpt = article.excerpt?.trim();
  return (
    <article
      className={`news-story${featured ? " news-story-featured" : ""}${showImage ? " news-story-with-image" : " news-story-text-only"}`}
    >
      {showImage && (
        <figure className="news-image">
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={-1}
            aria-hidden="true"
          >
            <img
              src={image.url}
              alt={image.alt}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setFailedImage(image.url)}
            />
          </a>
          <figcaption>
            {image.credit} ·{" "}
            <a
              href={image.licenseUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Image License
            </a>
          </figcaption>
        </figure>
      )}
      <div className="news-story-copy">
        <NewsAttribution article={article} showAuthor={!homepage} />
        <h3>
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${article.title} (Opens in New Tab)`}
          >
            {article.title}
            <ArrowUpRight size={18} aria-hidden="true" />
          </a>
        </h3>
        {featured && (excerpt || homepage) && (
          <p className="news-excerpt" aria-hidden={!excerpt || undefined}>
            {excerpt}
          </p>
        )}
        {article.license && (
          <small className="news-license">
            <a
              href={article.license.attributionUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {article.license.attribution}
            </a>
            {" · "}
            <a
              href={article.license.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {article.license.label}
            </a>
            {featured &&
              excerpt &&
              article.license.modified &&
              " · Excerpt Adapted"}
            {article.license.notice && <span>{article.license.notice}</span>}
          </small>
        )}
      </div>
    </article>
  );
}
export function HomeNews() {
  const state = useNews("home-news", newsService.home);
  const [featured, ...headlines] = state.data?.items || [];
  return (
    <section className="home-news" aria-labelledby="home-news-heading">
      <div className="section-heading">
        <h2 id="home-news-heading">In the Loop</h2>
        <Link className="text-link" to="/news">
          View all news <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
      {state.loading && (
        <p role="status">
          <Pending label="Loading News…" />
        </p>
      )}
      <ErrorBox error={state.error} />
      {state.error && (
        <button className="text-link" onClick={() => void state.refresh()}>
          Retry
        </button>
      )}
      {!state.loading && !state.error && !featured && (
        <p className="muted">No recent stories to show.</p>
      )}
      {featured && <NewsStory article={featured} featured homepage />}
      {!!headlines.length && (
        <div className="news-headlines">
          {headlines.slice(0, 2).map((article) => (
            <NewsStory article={article} key={article.id} homepage />
          ))}
        </div>
      )}
    </section>
  );
}
