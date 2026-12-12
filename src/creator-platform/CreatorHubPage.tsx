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
  isLiveFormat?: boolean;
}[] = [
  {
    key: "streams",
    code: "01 · LIVE",
    label: "Creator Streams",
    title: "Creator Live Streams",
    description:
      "Live build sessions on any engine and AI stack. Viewers pitch ideas into an upvoted prompt queue and track shipped checkpoints.",
    to: "/live",
    action: "Open Live Streams",
    isLiveFormat: true,
  },
  {
    key: "showdowns",
    code: "02 · ARENA",
    label: "Showdowns",
    title: "Iron Chef Build Showdowns",
    description:
      "Multi-view timed build races on one theme. Switch camera focus and station audio, vote on curveball twists, and cast sealed final votes.",
    to: "/showdowns",
    action: "Open Showdowns",
    isLiveFormat: true,
  },
  {
    key: "buildTogether",
    code: "03 · GLINT + AMITY",
    label: "Build Together",
    title: "Build Together",
    description:
      "Shared playable Glint build inside Foundry. Claim timed turns to prompt the next revision, play the live build, and inspect past snapshots.",
    to: "/build-together",
    action: "Open Build Together",
    isLiveFormat: true,
  },
  {
    key: "series",
    code: "04 · WEEKLY",
    label: "Weekly Episodes",
    title: "Episodic Games",
    description:
      "Weekly playable episodes with carried saves, drop countdowns, cliffhanger polls, progress-gated Spoiler Shield, and Theory Boards.",
    to: "/series",
    action: "Open Episodic Series",
  },
  {
    key: "sprints",
    code: "05 · SPRINTS",
    label: "Micro-Sprints",
    title: "Audience-Backed Micro-Sprints",
    description:
      "7 to 14 day open sprints with daily build logs, backer feature votes, milestone tracking, and automatic build unlocks.",
    to: "/sprints",
    action: "Open Micro-Sprints",
  },
  {
    key: "kits",
    code: "06 · PIPELINES",
    label: "Style Kits",
    title: "Creator Pipelines & Style Kits",
    description:
      "Verified creator-owned art pipelines, shader rigs, and workflow kits with Package X-Ray inspection, plain licensing, and transparent payout splits.",
    to: "/kits",
    action: "Open Style Kits",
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
            <div className="cp-row" style={{ marginBottom: 6 }}>
              <span className="cp-pill cp-pill-live">
                <span className="cp-live-dot" aria-hidden="true" />
                Live &amp; Play
              </span>
              <span className="cp-kicker">6 STUDIO FORMATS</span>
            </div>
            <h1 className="cp-display cp-display-xl">Foundry Creator Platform</h1>
            <p className="cp-muted" style={{ maxWidth: 720, margin: "6px 0 0", fontSize: 14 }}>
              Live build streams, head-to-head showdowns, shared Glint sandboxes, weekly episodic games, short
              audience-backed sprints, and creator-owned style kits.
            </p>
          </div>
          <div className="cp-row">
            <Link to="/live" className="cp-btn cp-btn-primary cp-btn-sm">
              Watch Streams
            </Link>
            <Link to="/showdowns" className="cp-btn cp-btn-sm">
              Enter Showdowns
            </Link>
          </div>
        </div>

        {error && <div className="cp-error">{error}</div>}

        {/* Concept 6 KPI Strip */}
        <div className="cp-stat-strip" role="region" aria-label="Live & Play format counts">
          {PILLARS.map((pillar) => {
            const count = overview?.counts[pillar.key] ?? 0;
            return (
              <Link key={pillar.key} to={pillar.to} className="cp-stat-cell">
                <span className="cp-stat-label">
                  {pillar.isLiveFormat && count > 0 && <span className="cp-live-dot" aria-hidden="true" />}
                  {pillar.label}
                </span>
                <span className="cp-stat-value">{count}</span>
              </Link>
            );
          })}
        </div>

        {/* Active Live Right Now Strip (shown strictly when real live items exist) */}
        {activeNowItems.length > 0 && (
          <section className="cp-card" style={{ marginBottom: 18 }}>
            <div className="cp-card-head">
              <div className="cp-row">
                <span className="cp-pill cp-pill-live">
                  <span className="cp-live-dot" aria-hidden="true" />
                  LIVE NOW
                </span>
                <h2 className="cp-display cp-display-md">Active Sessions</h2>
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
        )}

        {/* Dense 6-Format Overview Grid */}
        <div className="cp-grid-cards">
          {PILLARS.map((pillar) => {
            const count = overview?.counts[pillar.key] ?? 0;
            const previews = renderPreviews(pillar.key);
            return (
              <section key={pillar.key} className="cp-card cp-pillar-card">
                <div className="cp-stack-sm">
                  <div className="cp-row-between">
                    <span className="cp-kicker">{pillar.code}</span>
                    <span className={`cp-pill ${pillar.isLiveFormat && count > 0 ? "cp-pill-live" : ""}`}>
                      {pillar.isLiveFormat && count > 0 && <span className="cp-live-dot" aria-hidden="true" />}
                      {count} {pillar.isLiveFormat ? "live" : "active"}
                    </span>
                  </div>
                  <Link to={pillar.to} style={{ textDecoration: "none", color: "inherit" }}>
                    <h2 className="cp-display cp-display-md">{pillar.title}</h2>
                  </Link>
                  <p className="cp-muted" style={{ margin: 0, fontSize: 13, lineHeight: 1.5 }}>
                    {pillar.description}
                  </p>
                  {previews && <div className="cp-hub-preview-list">{previews}</div>}
                </div>
                <div className="cp-row-between" style={{ paddingTop: 10, borderTop: "1px solid var(--cp-border)" }}>
                  <Link to={pillar.to} className="cp-link-accent">
                    {pillar.action} &rarr;
                  </Link>
                  <span className="cp-mono cp-subtle" style={{ fontSize: 11.5 }}>
                    {pillar.to}
                  </span>
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </CreatorShell>
  );
}
