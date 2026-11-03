import { useState } from "react";
import { ArrowUpRight } from "@phosphor-icons/react";
import type { NewsArticle } from "../domain/news";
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
  directory = false,
}: {
  article: NewsArticle;
  featured?: boolean;
  directory?: boolean;
}) {
  const [failedImage, setFailedImage] = useState<string>();
  const image = article.sourceId !== "techrepublic" && article.image;
  const expanded = featured || directory;
  const showImage = expanded && image && failedImage !== image.url;
  const knownDimensions = image && Number.isSafeInteger(image.width) && Number(image.width) > 0 &&
    Number.isSafeInteger(image.height) && Number(image.height) > 0;
  const excerpt = article.excerpt?.trim();
  return (
    <article
      className={`news-story${directory ? " news-story-directory" : ""}${featured ? " news-story-featured" : ""}${showImage ? " news-story-with-image" : " news-story-text-only"}`}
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
              width={knownDimensions ? image.width : undefined}
              height={knownDimensions ? image.height : undefined}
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
        {expanded && excerpt && <p className="news-excerpt">{excerpt}</p>}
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
            {expanded &&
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
