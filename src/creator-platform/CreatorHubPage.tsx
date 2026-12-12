import { useEffect, useState } from "react";
import { Link } from "../components/ApplicationNavigation";
import { CreatorShell, formatMoneyCents } from "./CreatorShell";
import {
  getCreatorPlatformOverview,
  listBuildTogetherRooms,
  listCreatorKits,
  listCreatorSprints,
  listCreatorStreams,
  listEpisodicSeries,
  listShowdowns,
  type BuildTogetherRoom,
  type CreatorKitSummary,
  type CreatorPlatformOverview,
  type CreatorShowdown,
  type CreatorSprintSummary,
  type CreatorStreamSummary,
  type EpisodicSeriesSummary,
} from "./api";

type PillarKey = keyof CreatorPlatformOverview["counts"];

const PILLARS: {
  key: PillarKey;
  code: string;
  label: string;
  title: string;
  description: string;
  to: string;
  action: string;
  unit: string;
  isLiveFormat?: boolean;
}[] = [
  {
    key: "streams",
    code: "01",
    label: "Live streams",
    title: "Creator Live Streams",
    description:
      "Live build sessions on any engine. Viewers upvote feature pitches and follow shipped checkpoints.",
    to: "/live",
    action: "Open streams",
    unit: "streams",
    isLiveFormat: true,
  },
  {
    key: "showdowns",
    code: "02",
    label: "Showdowns",
    title: "Live Build Showdowns",
    description:
      "Timed multi-view build races on one theme. Switch camera feeds, vote on twists, and cast sealed final votes.",
    to: "/showdowns",
    action: "Open showdowns",
    unit: "showdowns",
    isLiveFormat: true,
  },
  {
    key: "buildTogether",
    code: "03",
    label: "Build Together",
    title: "Build Together",
    description:
      "Shared browser game built one prompt at a time. Claim a turn, play the new revision, and inspect past builds.",
    to: "/build-together",
    action: "Open Build Together",
    unit: "rooms",
    isLiveFormat: true,
  },
  {
    key: "series",
    code: "04",
    label: "Weekly episodes",
    title: "Episodic Games",
    description:
      "Weekly playable episodes with carried saves, drop countdowns, cliffhanger polls, and progress-gated Spoiler Shield.",
    to: "/series",
    action: "Open series",
    unit: "series",
  },
  {
    key: "sprints",
    code: "05",
    label: "Micro-Sprints",
    title: "Micro-Sprints",
    description:
      "7 to 14 day sprints with daily build logs, backer votes, milestone tracking, and finished builds delivered on ship day.",
    to: "/sprints",
    action: "Open sprints",
    unit: "sprints",
  },
  {
    key: "kits",
    code: "06",
    label: "Style Kits",
    title: "Style Kits & Pipelines",
    description:
      "Creator-owned shaders, rigs, and art pipelines with Package X-Ray inspection, plain licensing, and listed payout splits.",
    to: "/kits",
    action: "Open style kits",
    unit: "kits",
  },
];

interface HubFeed {
  streams: CreatorStreamSummary[];
  showdowns: CreatorShowdown[];
  buildTogether: BuildTogetherRoom[];
  series: EpisodicSeriesSummary[];
  sprints: CreatorSprintSummary[];
  kits: CreatorKitSummary[];
}

const EMPTY_FEED: HubFeed = {
  streams: [],
  showdowns: [],
  buildTogether: [],
  series: [],
  sprints: [],
  kits: [],
};

function safeFetch<T>(fn: (() => Promise<T>) | undefined): Promise<T | null> {
  if (typeof fn !== "function") return Promise.resolve(null);
  return fn().catch(() => null);
}

export function CreatorHubPage() {
  const [overview, setOverview] = useState<CreatorPlatformOverview | null>(null);
  const [feed, setFeed] = useState<HubFeed>(EMPTY_FEED);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getCreatorPlatformOverview()
      .then((res) => {
        if (active) setOverview(res);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load overview.");
      });

    Promise.all([
      safeFetch(listCreatorStreams),
      safeFetch(listShowdowns),
      safeFetch(listBuildTogetherRooms),
      safeFetch(listEpisodicSeries),
      safeFetch(listCreatorSprints),
      safeFetch(listCreatorKits),
    ]).then(([streamsRes, showdownsRes, btRes, seriesRes, sprintsRes, kitsRes]) => {
      if (!active) return;
      setFeed({
        streams: streamsRes?.items ?? [],
        showdowns: showdownsRes?.items ?? [],
        buildTogether: btRes?.items ?? [],
        series: seriesRes?.items ?? [],
        sprints: sprintsRes?.items ?? [],
        kits: kitsRes?.items ?? [],
      });
    });

    return () => {
      active = false;
    };
  }, []);

  const liveStreams = feed.streams.filter((s) => s.status === "live");
  const activeShowdowns = feed.showdowns.filter((sd) => sd.status === "live" || sd.status === "voting");
  const openRooms = feed.buildTogether.filter((r) => r.status === "open" || r.status === "building");
  const liveCountByPillar: Partial<Record<PillarKey, number>> = {
    streams: liveStreams.length,
    showdowns: activeShowdowns.length,
    buildTogether: openRooms.length,
  };

  const activeNowItems: { key: string; format: string; title: string; meta: string; to: string; live: boolean }[] = [
    ...activeShowdowns.slice(0, 2).map((sd) => ({
      key: `sd-${sd.id}`,
      format: "Showdown",
      title: `No. ${sd.number} · ${sd.theme}`,
      meta: `${sd.builders.length} builders · ${sd.status === "voting" ? "Final vote open" : `${sd.durationMinutes}m`}`,
      to: `/showdowns/${encodeURIComponent(sd.slug)}`,
      live: sd.status === "live",
    })),
    ...liveStreams.slice(0, 2).map((s) => ({
      key: `st-${s.id}`,
      format: "Stream",
      title: s.projectTitle || s.title,
      meta: `@${s.host.handle} · ${s.engine} · ${s.queuedPitchCount} pitches`,
      to: `/live/${encodeURIComponent(s.slug)}`,
      live: true,
    })),
    ...openRooms.slice(0, 2).map((r) => ({
      key: `bt-${r.id}`,
      format: "Build Together",
      title: r.title,
      meta: `Build ${String(r.currentBuildNumber).padStart(4, "0")} · ${r.activeTurn ? `Turn @${r.activeTurn.handle}` : "Turn open"}`,
      to: `/build-together/${encodeURIComponent(r.slug)}`,
      live: true,
    })),
  ];

  function renderPreviews(key: PillarKey) {
    if (key === "streams" && feed.streams.length > 0) {
      return feed.streams.slice(0, 2).map((s) => (
        <Link key={s.id} to={`/live/${encodeURIComponent(s.slug)}`} className="cp-hub-preview-row" style={{ textDecoration: "none" }}>
          <span className="cp-hub-preview-title">
            {s.status === "live" && <span className="cp-live-dot" style={{ marginRight: 6 }} aria-hidden="true" />}
            {s.projectTitle}
          </span>
          <span className="cp-mono cp-subtle">{s.engine}</span>
        </Link>
      ));
    }
    if (key === "showdowns" && feed.showdowns.length > 0) {
      return feed.showdowns.slice(0, 2).map((sd) => (
        <Link key={sd.id} to={`/showdowns/${encodeURIComponent(sd.slug)}`} className="cp-hub-preview-row" style={{ textDecoration: "none" }}>
          <span className="cp-hub-preview-title">
            {sd.status === "live" && <span className="cp-live-dot" style={{ marginRight: 6 }} aria-hidden="true" />}
            #{sd.number} {sd.theme}
          </span>
          <span className="cp-mono cp-subtle">{sd.builders.length} builders</span>
        </Link>
      ));
    }
    if (key === "buildTogether" && feed.buildTogether.length > 0) {
      return feed.buildTogether.slice(0, 2).map((room) => (
        <Link key={room.id} to={`/build-together/${encodeURIComponent(room.slug)}`} className="cp-hub-preview-row" style={{ textDecoration: "none" }}>
          <span className="cp-hub-preview-title">{room.title}</span>
          <span className="cp-mono cp-subtle">B{String(room.currentBuildNumber).padStart(4, "0")}</span>
        </Link>
      ));
    }
    if (key === "series" && feed.series.length > 0) {
      return feed.series.slice(0, 2).map((s) => (
        <Link key={s.id} to={`/series/${encodeURIComponent(s.slug)}`} className="cp-hub-preview-row" style={{ textDecoration: "none" }}>
          <span className="cp-hub-preview-title">{s.title}</span>
          <span className="cp-mono cp-subtle">
            {s.airedEpisodeCount}/{s.totalEpisodeCount} ep
          </span>
        </Link>
      ));
    }
    if (key === "sprints" && feed.sprints.length > 0) {
      return feed.sprints.slice(0, 2).map((s) => (
        <Link key={s.id} to={`/sprints/${encodeURIComponent(s.slug)}`} className="cp-hub-preview-row" style={{ textDecoration: "none" }}>
          <span className="cp-hub-preview-title">{s.title}</span>
          <span className="cp-mono cp-subtle">{s.backerCount} backers</span>
        </Link>
      ));
    }
    if (key === "kits" && feed.kits.length > 0) {
      return feed.kits.slice(0, 2).map((k) => (
        <Link key={k.id} to={`/kits/${encodeURIComponent(k.slug)}`} className="cp-hub-preview-row" style={{ textDecoration: "none" }}>
          <span className="cp-hub-preview-title">{k.title}</span>
          <span className="cp-mono cp-subtle">{formatMoneyCents(k.startingPriceCents)}</span>
        </Link>
      ));
    }
    return null;
  }

  return (
    <CreatorShell surface="hub" register="theater">
      <div className="cp-container">
        <div className="cp-header-row">
          <div>
            <div className="cp-row" style={{ marginBottom: 4 }}>
              <span className="cp-kicker">LIVE &amp; PLAY</span>
              {activeNowItems.length > 0 && (
                <span className="cp-pill cp-pill-live">
                  <span className="cp-live-dot" aria-hidden="true" />
                  {activeNowItems.length} LIVE
                </span>
              )}
            </div>
            <h1 className="cp-display cp-display-xl">Live &amp; Play</h1>
            <p className="cp-muted" style={{ maxWidth: 680, margin: "4px 0 0", fontSize: 13.5 }}>
              Showdowns, build streams, crowd-built browser games, weekly episodes, and sprints backed by players.
            </p>
          </div>
          <div className="cp-row">
            <Link to="/live" className="cp-btn cp-btn-primary cp-btn-sm">
              Start a stream
            </Link>
            <Link to="/showdowns" className="cp-btn cp-btn-sm">
              Host a showdown
            </Link>
          </div>
        </div>

        {error && <div className="cp-error">{error}</div>}

        {/* KPI Strip */}
        <div className="cp-stat-strip" role="region" aria-label="Live & Play format counts">
          {PILLARS.map((pillar) => {
            const count = overview?.counts[pillar.key] ?? 0;
            const liveForPillar = liveCountByPillar[pillar.key] ?? 0;
            return (
              <Link key={pillar.key} to={pillar.to} className="cp-stat-cell">
                <span className="cp-stat-label">
                  {liveForPillar > 0 && <span className="cp-live-dot" aria-hidden="true" />}
                  {pillar.label}
                </span>
                <span className="cp-stat-value">{count}</span>
              </Link>
            );
          })}
        </div>

        {/* Active Live Sessions Strip (strictly when real live items exist; honest 1-line empty bar otherwise) */}
        {activeNowItems.length > 0 ? (
          <section className="cp-card" style={{ marginBottom: 14 }}>
            <div className="cp-card-head">
              <div className="cp-row">
                <span className="cp-pill cp-pill-live">
                  <span className="cp-live-dot" aria-hidden="true" />
                  LIVE NOW
                </span>
                <h2 className="cp-display cp-display-md">On Air</h2>
              </div>
              <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                {activeNowItems.length} active
              </span>
            </div>
            <div className="cp-grid-compact">
              {activeNowItems.map((item) => (
                <Link key={item.key} to={item.to} className="cp-hub-live-item">
                  <div style={{ minWidth: 0 }}>
                    <div className="cp-row" style={{ gap: 6, marginBottom: 2 }}>
                      {item.live && <span className="cp-live-dot" aria-hidden="true" />}
                      <span className="cp-kicker">{item.format}</span>
                    </div>
                    <div className="cp-hub-preview-title">{item.title}</div>
                    <div className="cp-mono cp-subtle" style={{ fontSize: 11.5 }}>
                      {item.meta}
                    </div>
                  </div>
                  <span className="cp-link-accent" style={{ flexShrink: 0 }}>
                    Open &rarr;
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ) : (
          <div className="cp-empty-row" style={{ marginBottom: 14 }}>
            <span className="cp-muted" style={{ fontSize: 13 }}>
              No live streams or showdowns on air right now.
            </span>
            <Link to="/live" className="cp-btn cp-btn-sm">
              Start a build stream
            </Link>
          </div>
        )}

        {/* 6-Format Directory Grid */}
        <div className="cp-grid-cards">
          {PILLARS.map((pillar) => {
            const count = overview?.counts[pillar.key] ?? 0;
            const liveForPillar = liveCountByPillar[pillar.key] ?? 0;
            const previews = renderPreviews(pillar.key);
            return (
              <section key={pillar.key} className="cp-card cp-pillar-card">
                <div className="cp-stack-sm">
                  <div className="cp-row-between">
                    <span className="cp-kicker">{pillar.code} · {pillar.label}</span>
                    {liveForPillar > 0 ? (
                      <span className="cp-pill cp-pill-live">
                        <span className="cp-live-dot" aria-hidden="true" />
                        {liveForPillar} live
                      </span>
                    ) : (
                      <span className="cp-pill">
                        {count} {pillar.unit}
                      </span>
                    )}
                  </div>
                  <Link to={pillar.to} style={{ textDecoration: "none", color: "inherit" }}>
                    <h2 className="cp-display cp-display-md">{pillar.title}</h2>
                  </Link>
                  <p className="cp-muted" style={{ margin: 0, fontSize: 13, lineHeight: 1.45 }}>
                    {pillar.description}
                  </p>
                  {previews && <div className="cp-hub-preview-list">{previews}</div>}
                </div>
                <div className="cp-row-between" style={{ paddingTop: 10, borderTop: "1px solid var(--cp-border)" }}>
                  <Link to={pillar.to} className="cp-link-accent">
                    {pillar.action} &rarr;
                  </Link>
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </CreatorShell>
  );
}
