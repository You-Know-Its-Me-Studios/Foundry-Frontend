import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "@phosphor-icons/react";
import { useExpansion } from "../app/expansion";
import { newsService } from "../services/news";
import type { NewsArticle } from "../domain/news";
import { ErrorBox, Pending } from "./ui";
export function NewsAttribution({ article }: { article: NewsArticle }) {
  return (
    <div className="news-attribution">
      <span>{article.publisher}</span>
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
  return (
    <article className={`news-story${featured ? " news-story-featured" : ""}`}>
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
    </article>
  );
}
export function HomeNews() {
  const state = useExpansion("home-news", newsService.home);
  const [featured, ...headlines] = state.data?.items || [];
  return (
    <aside className="home-news" aria-labelledby="home-news-heading">
      <h2 id="home-news-heading">Latest in AI Development</h2>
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
          {headlines.map((article) => (
            <NewsStory article={article} key={article.id} />
          ))}
        </div>
      )}
      <Link className="text-link news-all" to="/news">
        View All News <ArrowRight size={18} />
      </Link>
    </aside>
  );
}
