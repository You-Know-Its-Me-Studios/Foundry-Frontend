import { Link } from "react-router-dom";
import { useState } from "react";
import { ArrowRight, ArrowUpRight } from "@phosphor-icons/react";
import { useExpansion } from "../app/expansion";
import { newsService } from "../services/news";
import type { NewsArticle } from "../domain/news";
import { ErrorBox, Pending } from "./ui";
export function NewsAttribution({ article }: { article: NewsArticle }) {
  return (
    <div className="news-attribution">
      <span>{article.publisher}</span>
      {article.author && <span className="news-author">{article.author}</span>}
      <time dateTime={article.publishedAt}>
        {new Date(article.publishedAt).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
          timeZone: "UTC",
        })}
      </time>
    </div>
  );
}
export function NewsStory({
  article,
  featured = false,
}: {
  article: NewsArticle;
  featured?: boolean;
}) {
  const [failedImage, setFailedImage] = useState<string>();
  const image = article.sourceId !== "techrepublic" && article.image;
  return (
    <article className={`news-story${featured ? " news-story-featured" : ""}`}>
      {featured && image && failedImage !== image.url && (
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
      <NewsAttribution article={article} />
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
      {featured && article.excerpt && <p>{article.excerpt}</p>}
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
            article.excerpt &&
            article.license.modified &&
            " · Excerpt Adapted"}
          {article.license.notice && <span>{article.license.notice}</span>}
        </small>
      )}
    </article>
  );
}
export function HomeNews() {
  const state = useExpansion("home-news", newsService.home);
  const [featured, ...headlines] = state.data?.items || [];
  return (
    <section className="home-news" aria-labelledby="home-news-heading">
      <div className="section-heading">
        <h2 id="home-news-heading">In the Loop</h2>
        <Link className="text-link" to="/news">
          View All News <ArrowRight size={17} />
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
      {featured && <NewsStory article={featured} featured />}
      {!!headlines.length && (
        <div className="news-headlines">
          {headlines.slice(0, 2).map((article) => (
            <NewsStory article={article} key={article.id} />
          ))}
        </div>
      )}
    </section>
  );
}
