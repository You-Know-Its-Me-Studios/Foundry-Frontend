import { useSearchParams } from "react-router-dom";
import { useNews } from "../app/useNews";
import { NEWS_TOPICS, newsQuery, type NewsTopic } from "../domain/news";
import { NewsStory } from "../components/News";
import { Empty, ErrorBox } from "../components/ui";
import { PageFrame } from "../components/PageFrame";
import { BrowseHeader } from "../components/browse/BrowseLayout";
import { PageLoader } from "../components/loading/Loaders";
import "../news.css";
import { newsResource } from "../app/pageResources";
export function News() {
  const [params, setParams] = useSearchParams(),
    { topics, page, invalidTopic } = newsQuery(params);
  const resource = newsResource(params);
  const state = useNews(resource.key, resource.load);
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
      <BrowseHeader
        title="Latest News"
        body="Industry news for game and software developers."
      />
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
      {state.loading && !result && <PageLoader label="Loading News…" />}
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
        <div className="news-layout">
          <div className="news-stories">
            {!result.items.length ? (
              <Empty
                title={
                  page > 1
                    ? "No Stories on This Page"
                    : topics.length
                      ? "No Stories for These Topics"
                      : "No News Yet"
                }
                body={
                  page > 1
                    ? "This page is past the last story."
                    : topics.length
                      ? "Try other topics, or view all news."
                      : "New stories appear here as they are published."
                }
                action={
                  (topics.length > 0 || page > 1) && (
                    <button className="button subtle" onClick={() => setParams(new URLSearchParams())}>
                      View All News
                    </button>
                  )
                }
              />
            ) : (
              <>
                <h2 className="news-count">
                  {result.total} {result.total === 1 ? "Story" : "Stories"}
                </h2>
                <div className="news-list">
                  {[result.items[0], ...result.items.slice(4)].map(article => (
                    <NewsStory key={article.id} article={article} directory variant="card" />
                  ))}
                </div>
              </>
            )}
            {result.total > result.pageSize && (
              <nav className="pagination" aria-label="News Pages">
                <button
                  className="button subtle small"
                  disabled={page === 1}
                  onClick={() => go(page - 1)}
                >
                  Previous
                </button>
                <span>
                  Page {page} of {Math.ceil(result.total / result.pageSize)}
                </span>
                <button
                  className="button subtle small"
                  disabled={page * result.pageSize >= result.total}
                  onClick={() => go(page + 1)}
                >
                  Next
                </button>
              </nav>
            )}
          </div>
          {result.items.length > 1 && (
            <aside className="news-headlines" aria-labelledby="news-headlines-title">
              <h2 id="news-headlines-title">More Headlines</h2>
              {result.items.slice(1, 4).map(article => (
                <NewsStory key={article.id} article={article} directory variant="compact" />
              ))}
            </aside>
          )}
        </div>
      )}
    </PageFrame>
  );
}
