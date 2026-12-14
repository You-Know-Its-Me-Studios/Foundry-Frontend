import { useEffect, useRef, useState } from "react";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { SponsoredSlot } from "../components/SponsoredSlot";
import { CreatorShell, formatCountdownParts } from "./CreatorShell";
import { BUILD_TOGETHER_ENABLED } from "./featureFlags";
import { formatSupportDollars } from "../video/monetizationApi";
import {
  VIDEO_CATEGORY_OPTIONS,
  formatDuration,
  getWatchFeed,
  type WatchFeedResponse,
  type WatchLiveItem,
  type WatchShowdownItem,
  type WatchSort,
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

const CATEGORY_LABEL_MAP: Record<string, string> = Object.fromEntries(
  VIDEO_CATEGORY_OPTIONS.map((opt) => [opt.value, opt.label]),
);

const MOBILE_INITIAL_VIDEO_COUNT = 4;

function initialsFor(label: string): string {
  const parts = (label || "F").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  return (parts[0] ?? "F").slice(0, 2).toUpperCase();
}

function compactCount(value: number): string {
  if (!Number.isFinite(value) || value < 0) return "0";
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${m >= 10 ? Math.round(m) : Number(m.toFixed(1))}M`;
  }
  if (value >= 1_000) {
    const k = value / 1_000;
    return `${k >= 10 ? Math.round(k) : Number(k.toFixed(1))}K`;
  }
  return value.toLocaleString("en-US");
}

function formatRelativeAge(iso: string | null | undefined, nowMs: number): string {
  if (!iso) return "";
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "";
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return "just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

function formatElapsedClock(startedAt: string | null | undefined, nowMs: number): string {
  if (!startedAt) return "";
  const ts = Date.parse(startedAt);
  if (!Number.isFinite(ts)) return "";
  const sec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function sprintDaysLeft(unlocksAt: string, nowMs: number): number {
  const ts = Date.parse(unlocksAt);
  if (!Number.isFinite(ts)) return 0;
  return Math.max(0, Math.ceil((ts - nowMs) / 86_400_000));
}

function liveStreamHref(item: WatchLiveItem): string {
  if (item.routeKind === "showdown" && item.showdownSlug) {
    return `/showdowns/${encodeURIComponent(item.showdownSlug)}`;
  }
  if (item.streamSlug) {
    return `/live/${encodeURIComponent(item.streamSlug)}`;
  }
  return `/channel/${encodeURIComponent(item.handle)}`;
}

function resolveBuilderThumb(
  sd: WatchShowdownItem,
  slot: 1 | 2 | 3 | 4,
  liveChannels: WatchLiveItem[],
): { handle: string | null; thumbnailUrl: string | null; isLive: boolean } {
  const builder = sd.builders.find((b) => b.slot === slot && b.inviteStatus !== "declined");
  if (!builder) return { handle: null, thumbnailUrl: null, isLive: false };
  const matchingChannel = liveChannels.find(
    (ch) =>
      ch.routeKind === "showdown" &&
      ch.showdownSlug === sd.slug &&
      ch.handle.toLowerCase() === builder.handle.toLowerCase(),
  );
  const thumbnailUrl = builder.liveThumbnailUrl ?? matchingChannel?.thumbnailUrl ?? null;
  const isLive = builder.liveStatus === "live" || Boolean(matchingChannel);
  return { handle: builder.handle, thumbnailUrl, isLive };
}

export function CreatorHubPage() {
  const { data } = useApp();
  const [feed, setFeed] = useState<WatchFeedResponse>(EMPTY_WATCH);
  const [category, setCategory] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<WatchSort>("newest");
  const [showAllMobileVideos, setShowAllMobileVideos] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const liveRailRef = useRef<HTMLDivElement | null>(null);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const hasTickingLive =
    feed.liveNow.length > 0 ||
    feed.showdowns.some((sd) => sd.status === "live" || sd.status === "voting");

  useEffect(() => {
    if (!hasTickingLive) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasTickingLive]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      getWatchFeed({ category, q: query, sort })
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
  }, [category, query, sort]);

  useEffect(() => {
    setShowAllMobileVideos(false);
  }, [category, query, sort]);

  // Separate standalone Code with Me live streams from builders already grouped inside a Showdown card.
  const showdownSlugsInFeed = new Set(feed.showdowns.map((sd) => sd.slug));
  const standaloneStreams = feed.liveNow.filter(
    (item) => !(item.routeKind === "showdown" && item.showdownSlug && showdownSlugsInFeed.has(item.showdownSlug)),
  );
  const liveShowdowns = feed.showdowns.filter((sd) => sd.status === "live");
  const votingShowdowns = feed.showdowns.filter((sd) => sd.status === "voting");

  const totalOnAir = standaloneStreams.length + liveShowdowns.length + votingShowdowns.length;
  const hasLiveNow = totalOnAir > 0;
  const visibleBuildTogether = BUILD_TOGETHER_ENABLED ? feed.buildTogether : [];
  const hasActiveSection =
    visibleBuildTogether.length > 0 || feed.series.length > 0 || feed.sprints.length > 0;
  const isCompletelyEmpty = !loading && !hasLiveNow && feed.videos.length === 0 && !hasActiveSection;

  // Mobile Live Now hero grouping: 1st Code with Me hero, 1st live Showdown hero, rest in "Also live" strip
  const mobileHeroStream = standaloneStreams[0] ?? null;
  const mobileHeroShowdown = liveShowdowns[0] ?? null;
  const mobileAlsoStreams = mobileHeroStream ? standaloneStreams.slice(1) : [];
  const mobileAlsoShowdowns = [
    ...(mobileHeroShowdown ? liveShowdowns.slice(1) : liveShowdowns),
    ...votingShowdowns,
  ];
  const hasMobileAlsoLive = mobileAlsoStreams.length > 0 || mobileAlsoShowdowns.length > 0;

  function scrollLiveRail(direction: -1 | 1) {
    const rail = liveRailRef.current;
    if (!rail) return;
    rail.scrollBy({ left: direction * 460, behavior: "smooth" });
  }

  function renderDesktopShowdownCard(sd: WatchShowdownItem) {
    const isVoting = sd.status === "voting";
    const countdown = formatCountdownParts(isVoting ? sd.votingEndsAt : sd.endsAt, nowMs);
    const activeBuilders = sd.builders.filter((b) => b.inviteStatus !== "declined");
    const slots: (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];

    if (isVoting) {
      const voteCount = sd.finalVoteCount ?? 0;
      return (
        <Link
          key={sd.id}
          to={`/showdowns/${encodeURIComponent(sd.slug)}`}
          className="fw-live-card fw-live-card-voting"
        >
          <div className="fw-live-voting-stage">
            <div className="fw-live-voting-top">
              <span className="fw-badge-voting">VOTING</span>
              {!countdown.expired && (
                <span className="fw-mono fw-voting-clock-mini">{countdown.mmss} TO CLOSE</span>
              )}
            </div>
            <div className="fw-voting-slots" aria-hidden="true">
              {activeBuilders.slice(0, 4).map((b) => (
                <div key={b.slot} className="fw-voting-slot-box">
                  <span className="fw-mono">ST{b.slot}</span>
                  <span className="fw-voting-slot-title">{b.gameTitle}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="fw-live-body">
            <h3 className="fw-live-title">
              Showdown #{sd.number} · {sd.theme}
            </h3>
            <div className="fw-live-sub">
              {activeBuilders.length} builds · {voteCount.toLocaleString("en-US")} vote
              {voteCount === 1 ? "" : "s"}
            </div>
            <div className="fw-live-foot">
              <span className="fw-mono fw-voting-closing">
                {countdown.expired ? "VOTING CLOSING" : `CLOSES IN ${countdown.mmss}`}
              </span>
            </div>
          </div>
        </Link>
      );
    }

    return (
      <Link
        key={sd.id}
        to={`/showdowns/${encodeURIComponent(sd.slug)}`}
        className="fw-live-card fw-live-card-showdown"
      >
        <div className="fw-sd-split-stage">
          <div className="fw-sd-split-info">
            <div className="fw-sd-split-badges">
              <span className="fw-badge-live">LIVE</span>
              <span className="fw-mono fw-sd-num">SHOWDOWN #{sd.number}</span>
            </div>
            <div className="fw-sd-split-theme">{sd.theme}</div>
            <div className="fw-sd-split-timer">
              <span className="fw-mono fw-sd-clock">{countdown.mmss}</span>
              <span className="fw-mono fw-sd-clock-label">LEFT</span>
            </div>
          </div>
          <div className="fw-sd-quad">
            {slots.map((slot) => {
              const st = resolveBuilderThumb(sd, slot, feed.liveNow);
              return (
                <div key={slot} className={`fw-sd-quad-cell ${st.isLive ? "is-live" : ""}`}>
                  {st.thumbnailUrl ? (
                    <img
                      src={st.thumbnailUrl}
                      alt={st.handle ? `Station ${slot} @${st.handle}` : `Station ${slot}`}
                      className="fw-sd-quad-img"
                      loading="lazy"
                    />
                  ) : (
                    <span className="fw-mono fw-sd-quad-empty">{st.handle ? "STANDBY" : "OPEN"}</span>
                  )}
                  <span className="fw-mono fw-sd-quad-tag">ST{slot}</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="fw-live-body">
          <h3 className="fw-live-title">
            Live Build Showdown #{sd.number} · {sd.theme}
          </h3>
          <div className="fw-live-sub">
            {activeBuilders.length} builder{activeBuilders.length === 1 ? "" : "s"} on the clock
            {(sd.viewerCount ?? 0) > 0 ? ` · ${(sd.viewerCount ?? 0).toLocaleString("en-US")} watching` : ""}
          </div>
          <div className="fw-live-handles fw-mono">
            {activeBuilders.map((b) => `@${b.handle}`).join(" · ")}
          </div>
        </div>
      </Link>
    );
  }

  function renderCompactStreamCard(item: WatchLiveItem) {
    const elapsed = formatElapsedClock(item.startedAt, nowMs);
    return (
      <Link key={item.channelId} to={liveStreamHref(item)} className="fw-live-card">
        <div className="fw-live-thumb">
          {item.thumbnailUrl ? (
            <img src={item.thumbnailUrl} alt={item.title} className="fv-thumb-img" loading="lazy" />
          ) : (
            <span className="fv-thumb-empty">LIVE</span>
          )}
          <div className="fw-live-thumb-badges">
            <span className="fw-badge-live">LIVE</span>
            {(item.viewerCount ?? 0) > 0 && (
              <span className="fw-badge-viewers fw-mono">
                {compactCount(item.viewerCount ?? 0)}
              </span>
            )}
          </div>
        </div>
        <div className="fw-live-body">
          <h3 className="fw-live-title">{item.title || item.projectTitle || item.channelTitle}</h3>
          <div className="fw-live-sub">
            <span>{item.name}</span>{" "}
            <span className="fw-mono fw-subtle">@{item.handle}</span>
          </div>
          <div className="fw-live-foot">
            {item.engine && <span className="fw-engine-tag fw-mono">{item.engine}</span>}
            {elapsed && <span className="fw-mono fw-subtle">{elapsed}</span>}
          </div>
        </div>
      </Link>
    );
  }

  return (
    <CreatorShell surface="hub" register="theater">
      <div className="cp-container fw-page">
        <div className="fw-header-row">
          <h1 className="cp-display cp-display-xl fw-page-title">Watch</h1>
          {data.session.profileId && (
            <div className="cp-row">
              <Link to="/workspace/channel" className="cp-btn cp-btn-primary cp-btn-sm">
                Upload / Go Live
              </Link>
            </div>
          )}
        </div>

        <div className="fw-filter-bar">
          <div className="fw-filter-chips" role="group" aria-label="Filter videos by category">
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

          <div className="fw-search-wrap">
            <svg
              className="fw-search-icon"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
            <input
              type="search"
              className="fw-search-input"
              aria-label="Search videos"
              placeholder="Search videos..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {error && <div className="cp-error">{error}</div>}
        <SponsoredSlot placement="watch" />

        {hasLiveNow && (
          <section className="fw-section" aria-label="Live now">
            <div className="fw-section-head">
              <div className="fw-section-title-group">
                <span className="fw-live-dot" aria-hidden="true" />
                <h2 className="fw-section-title">Live now</h2>
                <span className="fw-on-air-pill fw-mono">
                  {totalOnAir} ON AIR
                </span>
              </div>
              <div className="fw-section-actions">
                <Link to="/live" className="fw-text-link">
                  View all live
                </Link>
                <div className="fw-rail-arrows">
                  <button
                    type="button"
                    className="fw-rail-arrow-btn"
                    aria-label="Scroll live streams left"
                    onClick={() => scrollLiveRail(-1)}
                  >
                    &lsaquo;
                  </button>
                  <button
                    type="button"
                    className="fw-rail-arrow-btn"
                    aria-label="Scroll live streams right"
                    onClick={() => scrollLiveRail(1)}
                  >
                    &rsaquo;
                  </button>
                </div>
              </div>
            </div>

            {/* Desktop horizontal live rail */}
            <div className="fw-live-desktop">
              <div className="fw-live-rail" ref={liveRailRef}>
                {liveShowdowns.map((sd) => renderDesktopShowdownCard(sd))}
                {standaloneStreams.map((item) => renderCompactStreamCard(item))}
                {votingShowdowns.map((sd) => renderDesktopShowdownCard(sd))}
              </div>
            </div>

            {/* Mobile stacked hero + Also Live swipe strip */}
            <div className="fw-live-mobile">
              {mobileHeroStream && (
                <Link to={liveStreamHref(mobileHeroStream)} className="fw-mobile-hero-card">
                  <div className="fw-live-thumb">
                    {mobileHeroStream.thumbnailUrl ? (
                      <img
                        src={mobileHeroStream.thumbnailUrl}
                        alt={mobileHeroStream.title}
                        className="fv-thumb-img"
                        loading="lazy"
                      />
                    ) : (
                      <span className="fv-thumb-empty">LIVE</span>
                    )}
                    <div className="fw-live-thumb-badges">
                      <span className="fw-badge-live">LIVE</span>
                      {(mobileHeroStream.viewerCount ?? 0) > 0 && (
                        <span className="fw-badge-viewers fw-mono">
                          {compactCount(mobileHeroStream.viewerCount ?? 0)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="fw-mobile-hero-body">
                    <div className="fw-creator-badge" aria-hidden="true">
                      {mobileHeroStream.avatar ? (
                        <img
                          src={mobileHeroStream.avatar}
                          alt=""
                          className="fw-creator-badge-img"
                        />
                      ) : (
                        initialsFor(mobileHeroStream.name || mobileHeroStream.channelTitle)
                      )}
                    </div>
                    <div className="fw-mobile-hero-meta">
                      <h3 className="fw-live-title">
                        {mobileHeroStream.title || mobileHeroStream.projectTitle || mobileHeroStream.channelTitle}
                      </h3>
                      <div className="fw-live-sub">
                        <strong>{mobileHeroStream.name}</strong>{" "}
                        <span className="fw-mono fw-subtle">@{mobileHeroStream.handle}</span>
                      </div>
                      <div className="fw-live-foot">
                        {mobileHeroStream.engine && (
                          <span className="fw-engine-tag fw-mono">{mobileHeroStream.engine}</span>
                        )}
                        <span className="fw-mono fw-subtle">
                          Code with Me
                          {mobileHeroStream.startedAt
                            ? ` · ${formatElapsedClock(mobileHeroStream.startedAt, nowMs)}`
                            : ""}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              )}

              {mobileHeroShowdown && (() => {
                const sd = mobileHeroShowdown;
                const countdown = formatCountdownParts(sd.endsAt, nowMs);
                const activeBuilders = sd.builders.filter((b) => b.inviteStatus !== "declined");
                const slots: (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];
                return (
                  <Link
                    to={`/showdowns/${encodeURIComponent(sd.slug)}`}
                    className="fw-mobile-sd-card"
                  >
                    <div className="fw-mobile-sd-top">
                      <div className="fw-sd-split-badges">
                        <span className="fw-badge-live">LIVE</span>
                        <span className="fw-mono fw-sd-num">SHOWDOWN #{sd.number}</span>
                      </div>
                      {(sd.viewerCount ?? 0) > 0 && (
                        <span className="fw-mono fw-subtle">
                          {compactCount(sd.viewerCount ?? 0)} watching
                        </span>
                      )}
                    </div>
                    <div className="fw-mobile-sd-head">
                      <div className="fw-mobile-sd-title-col">
                        <h3 className="fw-mobile-sd-theme">{sd.theme}</h3>
                        <span className="fw-live-sub">
                          {activeBuilders.length} builder{activeBuilders.length === 1 ? "" : "s"} on the clock
                        </span>
                      </div>
                      <div className="fw-mobile-sd-timer">
                        <span className="fw-mono fw-sd-clock">{countdown.mmss}</span>
                        <span className="fw-mono fw-sd-clock-label">REMAINING</span>
                      </div>
                    </div>
                    <div className="fw-mobile-sd-stations">
                      {slots.map((slot) => {
                        const st = resolveBuilderThumb(sd, slot, feed.liveNow);
                        return (
                          <div key={slot} className="fw-mobile-sd-station">
                            <div className={`fw-mobile-sd-thumb ${st.isLive ? "is-live" : ""}`}>
                              {st.thumbnailUrl ? (
                                <img
                                  src={st.thumbnailUrl}
                                  alt={st.handle ? `Station ${slot} @${st.handle}` : `Station ${slot}`}
                                  className="fw-sd-quad-img"
                                  loading="lazy"
                                />
                              ) : (
                                <span className="fw-mono fw-sd-quad-empty">
                                  {st.handle ? "WAIT" : "OPEN"}
                                </span>
                              )}
                              <span className="fw-mono fw-sd-quad-tag">ST{slot}</span>
                            </div>
                            <span className="fw-mono fw-mobile-sd-handle">
                              {st.handle ? `@${st.handle}` : "Open slot"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </Link>
                );
              })()}

              {hasMobileAlsoLive && (
                <div className="fw-mobile-also">
                  <span className="fw-kicker fw-mono">ALSO LIVE</span>
                  <div className="fw-mobile-also-rail">
                    {mobileAlsoStreams.map((item) => renderCompactStreamCard(item))}
                    {mobileAlsoShowdowns.map((sd) => renderDesktopShowdownCard(sd))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {feed.videos.length > 0 && (
          <section className="fw-section" aria-label="Latest videos and replays">
            <div className="fw-section-head">
              <h2 className="fw-section-title">Latest videos &amp; replays</h2>
              <div className="fw-sort-wrap">
                <label htmlFor="fw-watch-sort" className="sr-only">
                  Sort videos
                </label>
                <select
                  id="fw-watch-sort"
                  className="fw-sort-select"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as WatchSort)}
                >
                  <option value="newest">Newest</option>
                  <option value="views">Most viewed</option>
                  <option value="oldest">Oldest</option>
                </select>
              </div>
            </div>

            <div className="fw-video-grid">
              {feed.videos.map((v, idx) => {
                const age = formatRelativeAge(v.publishedAt || v.createdAt, nowMs);
                const categoryLabel = CATEGORY_LABEL_MAP[v.category] ?? v.category;
                const channelLabel = v.creator.channelTitle || v.creator.name;
                const hideOnCollapsedMobile = !showAllMobileVideos && idx >= MOBILE_INITIAL_VIDEO_COUNT;
                return (
                  <article
                    key={v.id}
                    className={`fw-video-card ${hideOnCollapsedMobile ? "fw-mobile-collapsed-item" : ""}`}
                  >
                    <Link
                      to={`/watch/${encodeURIComponent(v.id)}`}
                      className="fw-video-thumb-link"
                    >
                      <div className="fw-video-thumb">
                        {v.thumbnailUrl ? (
                          <img src={v.thumbnailUrl} alt={v.title} className="fv-thumb-img" loading="lazy" />
                        ) : (
                          <span className="fv-thumb-empty">VIDEO</span>
                        )}
                        {v.source === "stream_replay" && (
                          <span className="fw-badge-replay fw-mono">REPLAY</span>
                        )}
                        {v.accessMode === "ticket" && v.ticketPriceCents ? (
                          <span className="fw-badge-ticket fw-mono">
                            {formatSupportDollars(v.ticketPriceCents)} TICKET
                          </span>
                        ) : v.accessMode === "members" ? (
                          <span className="fw-badge-ticket fw-mono">MEMBERS</span>
                        ) : null}
                        {v.durationSeconds ? (
                          <span className="fv-thumb-duration">{formatDuration(v.durationSeconds)}</span>
                        ) : null}
                      </div>
                    </Link>

                    <div className="fw-video-meta-row">
                      <Link
                        to={`/channel/${encodeURIComponent(v.creator.handle)}`}
                        className="fw-creator-badge"
                        aria-label={`${channelLabel} channel`}
                      >
                        {v.creator.avatar ? (
                          <img src={v.creator.avatar} alt="" className="fw-creator-badge-img" />
                        ) : (
                          initialsFor(channelLabel)
                        )}
                      </Link>
                      <div className="fw-video-meta-col">
                        <Link
                          to={`/watch/${encodeURIComponent(v.id)}`}
                          className="fw-video-title-link"
                        >
                          <h3 className="fw-video-title">{v.title}</h3>
                        </Link>
                        <Link
                          to={`/channel/${encodeURIComponent(v.creator.handle)}`}
                          className="fw-video-creator"
                        >
                          {channelLabel}
                        </Link>
                        <div className="fw-video-stats fw-mono">
                          <span>{compactCount(v.viewCount)} views</span>
                          <span>·</span>
                          <span>{categoryLabel}</span>
                          {age && (
                            <>
                              <span>·</span>
                              <span>{age}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {!showAllMobileVideos && feed.videos.length > MOBILE_INITIAL_VIDEO_COUNT && (
              <div className="fw-mobile-show-more-wrap">
                <button
                  type="button"
                  className="fw-mobile-show-more-btn"
                  onClick={() => setShowAllMobileVideos(true)}
                >
                  Show more videos ({feed.videos.length - MOBILE_INITIAL_VIDEO_COUNT} more)
                </button>
              </div>
            )}
          </section>
        )}

        {hasActiveSection && (
          <section className="fw-section fw-active-section" aria-label="Active across Live & Play">
            <div className="fw-section-head">
              <h2 className="fw-section-title">Active across Live &amp; Play</h2>
            </div>

            {/* Desktop two-column split: Weekly Episodes (left) | Micro-Sprints (right) */}
            <div
              className={`fw-active-desktop ${
                feed.series.length > 0 && feed.sprints.length > 0 ? "is-two-col" : "is-single-col"
              }`}
            >
              {feed.series.length > 0 && (
                <div className="fw-active-panel">
                  <div className="fw-active-panel-head">
                    <span className="fw-kicker fw-mono">WEEKLY EPISODES</span>
                    <Link to="/series" className="fw-text-link">
                      All series
                    </Link>
                  </div>
                  <div className="fw-active-table" role="table" aria-label="Active weekly episodes">
                    <div className="fw-active-row fw-active-row-head fw-active-series-cols" role="row">
                      <span role="columnheader">SERIES</span>
                      <span role="columnheader">GENRE</span>
                      <span role="columnheader" className="fw-col-right">
                        LATEST
                      </span>
                      <span role="columnheader" className="fw-col-right">
                        CADENCE
                      </span>
                    </div>
                    {feed.series.map((sr) => (
                      <Link
                        key={sr.id}
                        to={`/series/${encodeURIComponent(sr.slug)}`}
                        className="fw-active-row fw-active-series-cols"
                        role="row"
                      >
                        <span className="fw-active-name" role="cell">
                          {sr.title}
                        </span>
                        <span className="fw-active-muted" role="cell">
                          {sr.genre}
                        </span>
                        <span className="fw-mono fw-active-metric fw-col-right" role="cell">
                          EP {sr.airedEpisodeCount ?? 0}
                        </span>
                        <span className="fw-mono fw-active-muted fw-col-right" role="cell">
                          {sr.releaseSchedule}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {feed.sprints.length > 0 && (
                <div className="fw-active-panel">
                  <div className="fw-active-panel-head">
                    <span className="fw-kicker fw-mono">MICRO-SPRINTS</span>
                    <Link to="/sprints" className="fw-text-link">
                      All sprints
                    </Link>
                  </div>
                  <div className="fw-active-table" role="table" aria-label="Active micro-sprints">
                    <div className="fw-active-row fw-active-row-head fw-active-sprints-cols" role="row">
                      <span role="columnheader">SPRINT</span>
                      <span role="columnheader">CREATOR</span>
                      <span role="columnheader">PROGRESS</span>
                      <span role="columnheader" className="fw-col-right">
                        LEFT
                      </span>
                    </div>
                    {feed.sprints.map((sp) => {
                      const pct =
                        sp.goalCents > 0 ? Math.round((sp.raisedCents / sp.goalCents) * 100) : null;
                      const daysLeft = sprintDaysLeft(sp.unlocksAt, nowMs);
                      return (
                        <Link
                          key={sp.id}
                          to={`/sprints/${encodeURIComponent(sp.slug)}`}
                          className="fw-active-row fw-active-sprints-cols"
                          role="row"
                        >
                          <span className="fw-active-name" role="cell">
                            {sp.title}
                          </span>
                          <span className="fw-active-muted" role="cell">
                            {sp.creator.name}
                          </span>
                          <span className="fw-active-progress-cell" role="cell">
                            {pct !== null ? (
                              <>
                                <span className="fw-mini-bar" aria-hidden="true">
                                  <span
                                    className="fw-mini-bar-fill"
                                    style={{ width: `${Math.min(100, pct)}%` }}
                                  />
                                </span>
                                <span className="fw-mono fw-active-metric">{pct}%</span>
                              </>
                            ) : (
                              <span className="fw-mono fw-active-metric">
                                {sp.backerCount.toLocaleString("en-US")} backers
                              </span>
                            )}
                          </span>
                          <span className="fw-mono fw-active-metric fw-col-right" role="cell">
                            {daysLeft}d
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Mobile horizontal swipe cards for Active across Live & Play */}
            <div className="fw-active-mobile">
              <div className="fw-active-mobile-rail">
                {feed.series.map((sr) => (
                  <Link
                    key={sr.id}
                    to={`/series/${encodeURIComponent(sr.slug)}`}
                    className="fw-active-card"
                  >
                    <span className="fw-kicker fw-mono">WEEKLY EPISODES</span>
                    <strong className="fw-active-card-title">{sr.title}</strong>
                    <span className="fw-active-muted">{sr.genre}</span>
                    <span className="fw-mono fw-active-card-foot">
                      Ep {sr.airedEpisodeCount ?? 0} · {sr.releaseSchedule}
                    </span>
                  </Link>
                ))}
                {feed.sprints.map((sp) => {
                  const pct =
                    sp.goalCents > 0 ? Math.round((sp.raisedCents / sp.goalCents) * 100) : null;
                  const daysLeft = sprintDaysLeft(sp.unlocksAt, nowMs);
                  return (
                    <Link
                      key={sp.id}
                      to={`/sprints/${encodeURIComponent(sp.slug)}`}
                      className="fw-active-card"
                    >
                      <span className="fw-kicker fw-mono">MICRO-SPRINT · {daysLeft}D LEFT</span>
                      <strong className="fw-active-card-title">{sp.title}</strong>
                      <span className="fw-active-muted">{sp.creator.name}</span>
                      {pct !== null && (
                        <span className="fw-mini-bar fw-mini-bar-wide" aria-hidden="true">
                          <span
                            className="fw-mini-bar-fill"
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </span>
                      )}
                      <span className="fw-mono fw-active-card-foot">
                        {pct !== null ? `${pct}% · ` : ""}
                        {sp.backerCount.toLocaleString("en-US")} backers
                      </span>
                    </Link>
                  );
                })}
                {visibleBuildTogether.map((room) => (
                  <Link
                    key={room.id}
                    to={`/build-together/${encodeURIComponent(room.slug)}`}
                    className="fw-active-card"
                  >
                    <span className="fw-kicker fw-mono">BUILD TOGETHER</span>
                    <strong className="fw-active-card-title">{room.title}</strong>
                    <span className="fw-active-muted">{room.description}</span>
                    <span className="fw-mono fw-active-card-foot">
                      Build #{room.currentBuildNumber}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {isCompletelyEmpty && (
          <div className="fv-empty-box">
            {query.trim() || category !== "all" ? (
              <>
                <h2 className="fv-h2">No matching videos</h2>
                <p className="fv-muted" style={{ margin: 0, fontSize: 13.5 }}>
                  Try clearing your search or switching category.
                </p>
              </>
            ) : (
              <span className="fv-muted" style={{ fontSize: 13.5 }}>
                Nothing live or uploaded yet.
              </span>
            )}
          </div>
        )}
      </div>
    </CreatorShell>
  );
}
