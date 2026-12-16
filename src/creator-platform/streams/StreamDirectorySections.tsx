import { useRef } from "react";
import { Link } from "../../components/ApplicationNavigation";
import { formatDuration } from "../../video/api";
import type { CreatorStreamSummary } from "../api";
import { formatElapsed, formatStackLine, initialsFor, ShippedPips } from "./helpers";

export interface StreamDirectorySectionsProps {
  featuredLive: CreatorStreamSummary | null;
  secondaryLive: CreatorStreamSummary[];
  scheduledStreams: CreatorStreamSummary[];
  endedStreams: CreatorStreamSummary[];
  nowMs: number;
}

export function StreamDirectorySections({
  featuredLive,
  secondaryLive,
  scheduledStreams,
  endedStreams,
  nowMs,
}: StreamDirectorySectionsProps) {
  const replaysRailRef = useRef<HTMLDivElement | null>(null);

  function scrollReplays(direction: -1 | 1) {
    replaysRailRef.current?.scrollBy({ left: direction * 460, behavior: "smooth" });
  }

  return (
    <>
      {/* Featured Live Broadcast Hero */}
      {featuredLive && (
        <section className="cwm-hero-card" aria-label="Featured live session">
          <Link
            to={`/live/${encodeURIComponent(featuredLive.slug)}`}
            className="cwm-hero-media"
          >
            {featuredLive.liveThumbnailUrl ? (
              <img
                src={featuredLive.liveThumbnailUrl}
                alt={featuredLive.title}
                className="cwm-thumb-img"
              />
            ) : (
              <span className="cwm-thumb-empty cp-mono">LIVE STREAM</span>
            )}
            <div className="cwm-media-top-left">
              <span className="cwm-badge-live">LIVE</span>
              {(featuredLive.viewerCount ?? 0) > 0 && (
                <span className="cwm-badge-dark cp-mono">
                  {(featuredLive.viewerCount ?? 0).toLocaleString("en-US")} watching
                </span>
              )}
            </div>
            <span className="cwm-media-top-right cwm-badge-dark cp-mono">
              {formatElapsed(featuredLive.startedAt, nowMs)}
            </span>
            {featuredLive.activePitchBody && (
              <div className="cwm-hero-now-overlay">
                <span className="cwm-badge-gold">NOW BUILDING</span>
                <div className="cwm-hero-now-text">{featuredLive.activePitchBody}</div>
              </div>
            )}
          </Link>

          {featuredLive.activePitchBody && (
            <div className="cwm-mobile-building-bar">
              <span className="cwm-badge-gold">BUILDING</span>
              <span className="cwm-mobile-building-text">{featuredLive.activePitchBody}</span>
            </div>
          )}

          <div className="cwm-hero-panel">
            <div className="cwm-hero-panel-top">
              <span className="cp-mono cwm-hero-project">{featuredLive.projectTitle}</span>
              <h2 className="cp-display cwm-hero-title">{featuredLive.title}</h2>
              <div className="cwm-creator-row">
                <span className="cwm-avatar" aria-hidden="true">
                  {featuredLive.host.avatar ? (
                    <img src={featuredLive.host.avatar} alt="" className="cwm-avatar-img" />
                  ) : (
                    initialsFor(featuredLive.host.name)
                  )}
                </span>
                <div className="cwm-creator-meta">
                  <strong className="cwm-creator-name">{featuredLive.host.name}</strong>
                  <span className="cp-mono cwm-subtle">@{featuredLive.host.handle}</span>
                </div>
              </div>
              <p className="cwm-hero-desc">{featuredLive.description}</p>
              <div className="cp-mono cwm-stack-line">
                {formatStackLine(featuredLive.engine, featuredLive.aiTool, featuredLive.artTool)}
              </div>
            </div>

            <div className="cwm-hero-panel-bottom">
              <div className="cwm-hero-stats">
                <div className="cwm-hero-stat">
                  <span className="cp-mono cwm-hero-stat-num">{featuredLive.queuedPitchCount}</span>
                  <span className="cwm-subtle">pitches in the queue</span>
                </div>
                <div className="cwm-hero-stat">
                  <div className="cwm-hero-stat-row">
                    <span className="cp-mono cwm-hero-stat-num">{featuredLive.shippedCount}</span>
                    <ShippedPips shippedCount={featuredLive.shippedCount} isLive />
                  </div>
                  <span className="cwm-subtle">shipped this session</span>
                </div>
              </div>
              <Link
                to={`/live/${encodeURIComponent(featuredLive.slug)}`}
                className="cp-btn cp-btn-primary cwm-hero-cta"
              >
                <span>Join the room</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Additional Live Sessions (Desktop Grid + Mobile "Also live" compact rows) */}
      {secondaryLive.length > 0 && (
        <section className="cwm-section" aria-label="Also live">
          <div className="cwm-section-head cwm-mobile-only-head">
            <h2 className="cwm-section-title">Also live</h2>
            <span className="cp-mono cwm-subtle">
              {secondaryLive.length} session{secondaryLive.length === 1 ? "" : "s"}
            </span>
          </div>

          {/* Desktop 4-col live grid */}
          <div className="cwm-live-grid">
            {secondaryLive.map((s) => (
              <Link
                key={s.id}
                to={`/live/${encodeURIComponent(s.slug)}`}
                className="cwm-stream-card"
              >
                <div className="cwm-stream-thumb">
                  {s.liveThumbnailUrl ? (
                    <img src={s.liveThumbnailUrl} alt={s.title} className="cwm-thumb-img" loading="lazy" />
                  ) : (
                    <span className="cwm-thumb-empty cp-mono">LIVE</span>
                  )}
                  <div className="cwm-media-top-left">
                    <span className="cwm-badge-live">LIVE</span>
                    {(s.viewerCount ?? 0) > 0 && (
                      <span className="cwm-badge-dark cp-mono">
                        {(s.viewerCount ?? 0).toLocaleString("en-US")}
                      </span>
                    )}
                  </div>
                  <span className="cwm-media-top-right cwm-badge-dark cp-mono">
                    {formatElapsed(s.startedAt, nowMs)}
                  </span>
                  {s.activePitchBody && (
                    <div className="cwm-card-building-overlay">
                      <span className="cwm-badge-gold">BUILDING</span>
                      <span className="cwm-card-building-text">{s.activePitchBody}</span>
                    </div>
                  )}
                </div>
                <div className="cwm-stream-body">
                  <h3 className="cwm-stream-title">{s.title}</h3>
                  <div className="cwm-stream-sub">
                    <span>{s.projectTitle}</span>{" "}
                    <span className="cp-mono cwm-subtle">@{s.host.handle}</span>
                  </div>
                  <div className="cwm-stream-counts cp-mono">
                    <span>{s.queuedPitchCount} queued</span>
                    <span className="cwm-stream-shipped">
                      <ShippedPips shippedCount={s.shippedCount} isLive />
                      <span>{s.shippedCount} shipped</span>
                    </span>
                  </div>
                  <div className="cp-mono cwm-stack-line">
                    {formatStackLine(s.engine, s.aiTool, s.artTool)}
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {/* Mobile compact "Also live" list */}
          <div className="cwm-also-mobile-list">
            {secondaryLive.map((s) => (
              <Link
                key={s.id}
                to={`/live/${encodeURIComponent(s.slug)}`}
                className="cwm-also-row"
              >
                <div className="cwm-also-thumb">
                  {s.liveThumbnailUrl ? (
                    <img src={s.liveThumbnailUrl} alt={s.title} className="cwm-thumb-img" loading="lazy" />
                  ) : (
                    <span className="cwm-thumb-empty cp-mono">LIVE</span>
                  )}
                  <span className="cwm-also-clock cwm-badge-dark cp-mono">
                    {formatElapsed(s.startedAt, nowMs)}
                  </span>
                  <span className="cwm-also-live cwm-badge-live">
                    {(s.viewerCount ?? 0) > 0 ? s.viewerCount : "LIVE"}
                  </span>
                </div>
                <div className="cwm-also-meta">
                  <strong className="cwm-stream-title">{s.title}</strong>
                  <div className="cwm-stream-sub">
                    <span>{s.projectTitle}</span>{" "}
                    <span className="cp-mono cwm-subtle">@{s.host.handle}</span>
                  </div>
                  {s.activePitchBody && (
                    <div className="cwm-also-building">
                      <span className="cwm-badge-gold">BUILDING</span>
                      <span>{s.activePitchBody}</span>
                    </div>
                  )}
                  <div className="cwm-also-counts cp-mono">
                    <span>{s.queuedPitchCount} queued</span>
                    <ShippedPips shippedCount={s.shippedCount} isLive />
                    <span>{s.shippedCount} shipped</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Scheduled Streams (if any) */}
      {scheduledStreams.length > 0 && (
        <section className="cwm-section" aria-label="Upcoming scheduled sessions">
          <div className="cwm-section-head">
            <div className="cwm-section-title-group">
              <h2 className="cwm-section-title">Scheduled</h2>
              <span className="cp-mono cwm-subtle">
                {scheduledStreams.length} session{scheduledStreams.length === 1 ? "" : "s"}
              </span>
            </div>
          </div>
          <div className="cwm-live-grid">
            {scheduledStreams.map((s) => (
              <Link
                key={s.id}
                to={`/live/${encodeURIComponent(s.slug)}`}
                className="cwm-stream-card"
              >
                <div className="cwm-stream-body">
                  <div className="cp-row-between">
                    <span className="cp-pill">SCHEDULED</span>
                    <span className="cp-mono cwm-subtle">{s.queuedPitchCount} pitches</span>
                  </div>
                  <h3 className="cwm-stream-title">{s.title}</h3>
                  <div className="cwm-stream-sub">
                    <span>{s.projectTitle}</span>{" "}
                    <span className="cp-mono cwm-subtle">@{s.host.handle}</span>
                  </div>
                  <div className="cp-mono cwm-stack-line">
                    {formatStackLine(s.engine, s.aiTool, s.artTool)}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Replays Shelf */}
      {endedStreams.length > 0 && (
        <section className="cwm-section cwm-replays-section" aria-label="Session replays">
          <div className="cwm-section-head">
            <div className="cwm-section-title-group">
              <h2 className="cwm-section-title">Replays</h2>
              <span className="cp-mono cwm-subtle">
                {endedStreams.length} session{endedStreams.length === 1 ? "" : "s"}
              </span>
            </div>
            <div className="cwm-rail-arrows">
              <button
                type="button"
                className="cwm-rail-arrow-btn"
                aria-label="Scroll replays left"
                onClick={() => scrollReplays(-1)}
              >
                &lsaquo;
              </button>
              <button
                type="button"
                className="cwm-rail-arrow-btn"
                aria-label="Scroll replays right"
                onClick={() => scrollReplays(1)}
              >
                &rsaquo;
              </button>
            </div>
          </div>

          <div className="cwm-replays-rail" ref={replaysRailRef}>
            {endedStreams.map((s) => {
              const dur = formatDuration(s.replayDurationSeconds);
              return (
                <Link
                  key={s.id}
                  to={`/live/${encodeURIComponent(s.slug)}`}
                  className="cwm-replay-card"
                >
                  <div className="cwm-replay-thumb">
                    {s.replayThumbnailUrl ? (
                      <img
                        src={s.replayThumbnailUrl}
                        alt={s.title}
                        className="cwm-thumb-img"
                        loading="lazy"
                      />
                    ) : (
                      <span className="cwm-thumb-empty cp-mono">REPLAY</span>
                    )}
                    <span className="cwm-replay-badge cwm-badge-dark cp-mono">
                      ▶ REPLAY
                    </span>
                    {dur && (
                      <span className="cwm-replay-dur cwm-badge-dark cp-mono">{dur}</span>
                    )}
                  </div>
                  <div className="cwm-replay-body">
                    <h3 className="cwm-stream-title">{s.title}</h3>
                    <div className="cwm-stream-sub">
                      <span>{s.projectTitle}</span>{" "}
                      <span className="cp-mono cwm-subtle">@{s.host.handle}</span>
                    </div>
                    <div className="cwm-replay-shipped cp-mono">
                      <ShippedPips shippedCount={s.shippedCount} />
                      <span>
                        {s.shippedCount} checkpoint{s.shippedCount === 1 ? "" : "s"} shipped
                      </span>
                    </div>
                    <div className="cp-mono cwm-stack-line">
                      {formatStackLine(s.engine, s.aiTool, s.artTool)}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
