import { useEffect, useState } from "react";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { CreatorShell } from "./CreatorShell";
import { BUILD_TOGETHER_ENABLED } from "./featureFlags";
import {
  VIDEO_CATEGORY_OPTIONS,
  formatDuration,
  getWatchFeed,
  type WatchFeedResponse,
} from "../video/api";
import "../video/video.css";

const EMPTY_WATCH: WatchFeedResponse = {
  liveNow: [],
  videos: [],
  showdowns: [],
  buildTogether: [],
  sprints: [],
  series: [],
  counts: {
    liveNow: 0,
    videos: 0,
    showdowns: 0,
    buildTogether: 0,
    sprints: 0,
    series: 0,
  },
};

export function CreatorHubPage() {
  const { data } = useApp();
  const [feed, setFeed] = useState<WatchFeedResponse>(EMPTY_WATCH);
  const [category, setCategory] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      getWatchFeed({ category, q: query })
        .then((res) => {
          if (!active) return;
          setFeed(res);
          setError(null);
        })
        .catch((err: unknown) => {
          if (!active) return;
          setError(err instanceof Error ? err.message : "Could not load Watch feed.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, query ? 220 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [category, query]);

  const hasLiveNow = feed.liveNow.length > 0 || feed.showdowns.length > 0;
  const visibleBuildTogether = BUILD_TOGETHER_ENABLED ? feed.buildTogether : [];
  const hasActivity =
    visibleBuildTogether.length > 0 || feed.sprints.length > 0 || feed.series.length > 0;
  const isCompletelyEmpty = !loading && !hasLiveNow && feed.videos.length === 0 && !hasActivity;

  return (
    <CreatorShell surface="hub" register="theater">
      <div className="cp-container">
        <div className="cp-header-row">
          <div>
            <h1 className="cp-display cp-display-xl">Watch</h1>
          </div>
          <div className="cp-row">
            {data.session.profileId ? (
              <>
                <Link to="/workspace/channel" className="cp-btn cp-btn-primary cp-btn-sm">
                  Upload / Go Live
                </Link>
              </>
            ) : (
              <Link to="/sign-in" className="cp-btn cp-btn-primary cp-btn-sm">
                Sign in to stream or upload
              </Link>
            )}
          </div>
        </div>

        <div className="fv-filter-row">
          <div className="fv-filter-chips" role="group" aria-label="Filter videos by category">
            <button
              type="button"
              className={`fv-chip ${category === "all" ? "is-active" : ""}`}
              onClick={() => setCategory("all")}
            >
              All
            </button>
            {VIDEO_CATEGORY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`fv-chip ${category === opt.value ? "is-active" : ""}`}
                onClick={() => setCategory(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <input
            type="search"
            className="fv-search-input"
            aria-label="Search videos"
            placeholder="Search videos..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {error && <div className="cp-error">{error}</div>}

        {hasLiveNow && (
          <section className="fv-stack" style={{ marginBottom: 24 }}>
            <div className="fv-row-between">
              <div className="fv-row">
                <span className="fv-pill fv-pill-live">LIVE NOW</span>
                <h2 className="fv-h2">Broadcasting Right Now</h2>
              </div>
              <Link to="/live" className="fv-back-link">
                All Code with Me &rarr;
              </Link>
            </div>

            <div className="fv-grid">
              {feed.liveNow.map((item) => (
                <Link
                  key={item.channelId}
                  to={
                    item.routeKind === "showdown" && item.showdownSlug
                      ? `/showdowns/${encodeURIComponent(item.showdownSlug)}`
                      : item.streamSlug
                        ? `/live/${encodeURIComponent(item.streamSlug)}`
                        : `/channel/${encodeURIComponent(item.handle)}`
                  }
                  className="fv-card"
                >
                  <div className="fv-thumb">
                    {item.thumbnailUrl ? (
                      <img src={item.thumbnailUrl} alt={item.title} className="fv-thumb-img" loading="lazy" />
                    ) : (
                      <span className="fv-thumb-empty">LIVE</span>
                    )}
                    <span className="fv-thumb-live">
                      {item.routeKind === "showdown" ? "SHOWDOWN LIVE" : "LIVE"}
                    </span>
                  </div>
                  <div className="fv-card-body">
                    <h3 className="fv-card-title">{item.projectTitle || item.title}</h3>
                    <div className="fv-card-meta">
                      <span>{item.channelTitle}</span>
                      <span>·</span>
                      <span className="fv-mono">@{item.handle}</span>
                      {item.routeKind === "showdown" ? (
                        <>
                          <span>·</span>
                          <span>Showdown</span>
                        </>
                      ) : item.engine ? (
                        <>
                          <span>·</span>
                          <span>{item.engine}</span>
                        </>
                      ) : null}
                    </div>
                  </div>
                </Link>
              ))}

              {feed.showdowns.map((sd) => (
                <Link
                  key={sd.id}
                  to={`/showdowns/${encodeURIComponent(sd.slug)}`}
                  className="fv-card"
                >
                  <div className="fv-thumb">
                    <span className="fv-thumb-empty">SHOWDOWN #{sd.number}</span>
                    {sd.status === "live" && <span className="fv-thumb-live">LIVE</span>}
                  </div>
                  <div className="fv-card-body">
                    <h3 className="fv-card-title">{sd.theme}</h3>
                    <div className="fv-card-meta">
                      <span>{sd.builders.length} builders</span>
                      <span>·</span>
                      <span>{sd.status === "voting" ? "Final vote open" : `${sd.durationMinutes}m`}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {feed.videos.length > 0 && (
          <section className="fv-stack" style={{ marginBottom: 24 }}>
            <div className="fv-row-between">
              <h2 className="fv-h2">Latest Videos &amp; Replays</h2>
              <span className="fv-mono fv-muted" style={{ fontSize: 12 }}>
                {feed.videos.length} video{feed.videos.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="fv-grid">
              {feed.videos.map((v) => (
                <div key={v.id} className="fv-card">
                  <Link to={`/watch/${encodeURIComponent(v.id)}`} style={{ textDecoration: "none", color: "inherit" }}>
                    <div className="fv-thumb">
                      {v.thumbnailUrl ? (
                        <img src={v.thumbnailUrl} alt={v.title} className="fv-thumb-img" loading="lazy" />
                      ) : (
                        <span className="fv-thumb-empty">VIDEO</span>
                      )}
                      {v.durationSeconds ? (
                        <span className="fv-thumb-duration">{formatDuration(v.durationSeconds)}</span>
                      ) : null}
                    </div>
                  </Link>
                  <div className="fv-card-body">
                    <Link to={`/watch/${encodeURIComponent(v.id)}`} style={{ textDecoration: "none", color: "inherit" }}>
                      <h3 className="fv-card-title">{v.title}</h3>
                    </Link>
                    <div className="fv-card-meta">
                      <Link
                        to={`/channel/${encodeURIComponent(v.creator.handle)}`}
                        className="fv-card-channel"
                      >
                        {v.creator.channelTitle || v.creator.name}
                      </Link>
                      <span>·</span>
                      <span className="fv-mono">{v.viewCount.toLocaleString("en-US")} views</span>
                      <span>·</span>
                      <span>{v.category}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {hasActivity && (
          <section className="fv-stack" style={{ marginBottom: 24 }}>
            <h2 className="fv-h2">Happening Across Live &amp; Play</h2>
            <div className="fv-grid">
              {visibleBuildTogether.map((room) => (
                <Link
                  key={room.id}
                  to={`/build-together/${encodeURIComponent(room.slug)}`}
                  className="fv-link-card"
                >
                  <div className="fv-row-between">
                    <span className="fv-kicker">Build Together</span>
                    <span className="fv-mono fv-muted" style={{ fontSize: 11.5 }}>
                      Build #{room.currentBuildNumber}
                    </span>
                  </div>
                  <strong>{room.title}</strong>
                  <span className="fv-muted" style={{ fontSize: 12.5 }}>{room.description}</span>
                </Link>
              ))}

              {feed.sprints.map((sp) => (
                <Link
                  key={sp.id}
                  to={`/sprints/${encodeURIComponent(sp.slug)}`}
                  className="fv-link-card"
                >
                  <div className="fv-row-between">
                    <span className="fv-kicker">Micro-Sprint</span>
                    <span className="fv-mono fv-muted" style={{ fontSize: 11.5 }}>
                      {sp.durationDays}d · {sp.backerCount} backers
                    </span>
                  </div>
                  <strong>{sp.title}</strong>
                  <span className="fv-muted" style={{ fontSize: 12.5 }}>{sp.tagline}</span>
                </Link>
              ))}

              {feed.series.map((sr) => (
                <Link
                  key={sr.id}
                  to={`/series/${encodeURIComponent(sr.slug)}`}
                  className="fv-link-card"
                >
                  <div className="fv-row-between">
                    <span className="fv-kicker">Weekly Episodes</span>
                    <span className="fv-mono fv-muted" style={{ fontSize: 11.5 }}>
                      {sr.genre}
                    </span>
                  </div>
                  <strong>{sr.title}</strong>
                  <span className="fv-muted" style={{ fontSize: 12.5 }}>{sr.tagline}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {isCompletelyEmpty && (
          <div className="fv-empty-box">
            <h2 className="fv-h2">
              {query.trim() || category !== "all" ? "No matching videos" : "Nothing live or uploaded yet"}
            </h2>
            <p className="fv-muted" style={{ margin: 0, fontSize: 13.5 }}>
              {query.trim() || category !== "all"
                ? "Try clearing your search or switching category."
                : "Upload a devlog or connect OBS from your Workspace Channel to start the feed."}
            </p>
            <div className="fv-row">
              {data.session.profileId ? (
                <Link to="/workspace/channel" className="fv-btn fv-btn-primary fv-btn-sm">
                  Open Your Channel
                </Link>
              ) : (
                <Link to="/sign-in" className="fv-btn fv-btn-primary fv-btn-sm">
                  Sign in
                </Link>
              )}
              <Link to="/live" className="fv-btn fv-btn-sm">
                Code with Me
              </Link>
            </div>
          </div>
        )}
      </div>
    </CreatorShell>
  );
}
