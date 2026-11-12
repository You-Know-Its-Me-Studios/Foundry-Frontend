import { useSearchParams } from "react-router-dom";
import { useNews } from "../app/useNews";
import { newsService } from "../services/news";
import { NEWS_TOPICS, newsQuery, type NewsTopic } from "../domain/news";
import { NewsStory } from "../components/News";
import { ErrorBox } from "../components/ui";
import { PageFrame } from "../components/PageFrame";
import { BrowseHeader } from "../components/browse/BrowseLayout";
import { SectionLoader } from "../components/loading/Loaders";
import "../news.css";
export function News() {
  const [params, setParams] = useSearchParams(),
    { topics, page, invalidTopic } = newsQuery(params);
  const state = useNews(`news:${topics.join(",")}:${page}:${invalidTopic}`, () =>
    invalidTopic
      ? Promise.reject(new Error("Choose a supported news category."))
      : newsService.list(topics, page)
  );
  const select = (topic?: NewsTopic) => {
    const next = new URLSearchParams(params);
    const selected = invalidTopic ? [] : topics;
    next.delete("topic");
    next.delete("page");
    if (topic)
      (selected.includes(topic) ? selected.filter(t => t !== topic) : [...selected, topic]).forEach(
        t => next.append("topic", t)
      );
    setParams(next, { preventScrollReset: true });
  };
  const go = (value: number) => {
    const next = new URLSearchParams(params);
    next.set("page", String(value));
    setParams(next);
  };
  const result = state.data;
  return (
    <PageFrame className="news-directory">
      <BrowseHeader title="Latest News" body="Latest news from around the web." />
      <div className="news-topics" role="group" aria-label="News Topics">
        <button
          className="chip"
          aria-pressed={!invalidTopic && !topics.length}
          onClick={() => select()}
        >
          All
        </button>
        {NEWS_TOPICS.map(([value, label]) => (
          <button
            className="chip"
            aria-pressed={!invalidTopic && topics.includes(value)}
            key={value}
            onClick={() => select(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {state.loading && !result && <SectionLoader label="Loading News…" />}
      <ErrorBox error={state.error} />
      {state.error && (
        <button
          className="button subtle"
          onClick={() => (invalidTopic ? select() : void state.refresh())}
        >
          {invalidTopic ? "View All News" : "Retry"}
        </button>
      )}
      {!invalidTopic && result && (
        <>
          {!result.items.length ? (
            <div className="news-empty">
              <h2>
                {page > 1
                  ? "No Stories on This Page"
                  : topics.length
                    ? "No Stories for These Topics"
                    : "No News Yet"}
              </h2>
              {(topics.length > 0 || page > 1) && (
                <button
                  className="text-link"
                  onClick={() => {
                    const next = new URLSearchParams();
                    setParams(next);
                  }}
                >
                  View All News
                </button>
              )}
            </div>
          ) : (
            <>
              <p className="news-count">
                {result.total} {result.total === 1 ? "Story" : "Stories"}
              </p>
              <div className="news-top-stories">
                <NewsStory article={result.items[0]} directory variant="lead" />
                {result.items.length > 1 && (
                  <aside className="news-headlines" aria-label="More Headlines">
                    {result.items.slice(1, 4).map(article => (
                      <NewsStory key={article.id} article={article} directory variant="compact" />
                    ))}
                  </aside>
                )}
              </div>
              {result.items.length > 4 && (
                <div className="news-list">
                  {result.items.slice(4).map(article => (
                    <NewsStory key={article.id} article={article} directory variant="card" />
                  ))}
                </div>
              )}
            </>
          )}
          {result.total > result.pageSize && (
            <nav className="pagination" aria-label="News Pages">
              <button className="button subtle" disabled={page === 1} onClick={() => go(page - 1)}>
                Previous
              </button>
              <span>
                Page {page} of {Math.ceil(result.total / result.pageSize)}
              </span>
              <button
                className="button subtle"
                disabled={page * result.pageSize >= result.total}
                onClick={() => go(page + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </PageFrame>
  );
}
