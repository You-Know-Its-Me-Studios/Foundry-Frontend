import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { CreatorShell, formatMoneyCents } from "./CreatorShell";
import {
  CreatorSupportActions,
  useConfirmSupportCheckout,
} from "../video/CreatorSupportControls";
import { createPitchBoostCheckout, formatSupportDollars } from "../video/monetizationApi";
import { FoundryVideoPlayer } from "../video/FoundryVideoPlayer";
import { formatDuration } from "../video/api";
import {
  AI_STACK_OPTIONS,
  ART_TOOL_OPTIONS,
  ENGINE_OPTIONS,
  resolveSelectWithOther,
  SelectWithOtherField,
} from "./CreatorToolSelect";
import {
  createCreatorStream,
  getCreatorStream,
  listCreatorStreams,
  postStreamMessage,
  setStreamActivePitch,
  shipStreamFeature,
  submitStreamPitch,
  subscribeCreatorEvents,
  toggleStreamPitchVote,
  updateCreatorStream,
  type CreatorStreamDetail,
  type CreatorStreamSummary,
} from "./api";

function initialsFor(label: string): string {
  const parts = (label || "F").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  return (parts[0] ?? "F").slice(0, 2).toUpperCase();
}

function formatElapsed(startedAt: string | null, nowMs: number): string {
  if (!startedAt) return "00:00:00";
  const sec = Math.max(0, Math.floor((nowMs - Date.parse(startedAt)) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatVideoOffset(seconds: number | null | undefined): string | null {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) return null;
  const whole = Math.floor(seconds);
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = whole % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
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
  return `${days}d ago`;
}

function formatStackLine(engine: string, aiTool: string, artTool: string): string {
  return [engine, aiTool, artTool].map((v) => v.trim()).filter(Boolean).join(" / ");
}

function ShippedPips({ shippedCount, isLive }: { shippedCount: number; isLive?: boolean }) {
  const filled = Math.min(8, Math.max(0, shippedCount));
  if (filled === 0 && !isLive) return null;
  return (
    <span className="cwm-pips" aria-hidden="true">
      {Array.from({ length: filled }).map((_, i) => (
        <span key={i} className="cwm-pip is-done" />
      ))}
      {isLive && <span className="cwm-pip is-building" />}
    </span>
  );
}

export function CreatorStreamDirectoryPage() {
  const { data } = useApp();
  const navigate = useNavigate();
  const [streams, setStreams] = useState<CreatorStreamSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const replaysRailRef = useRef<HTMLDivElement | null>(null);
  const [form, setForm] = useState({
    title: "",
    projectTitle: "",
    description: "",
    engine: "",
    engineOther: "",
    aiTool: "",
    aiToolOther: "",
    artTool: "",
    artToolOther: "",
    dayDurationHours: "",
  });

  const refresh = useCallback(() => {
    setLoading(true);
    listCreatorStreams()
      .then((res) => setStreams(res.items))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load streams."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const liveStreams = streams.filter((s) => s.status === "live");
  const scheduledStreams = streams.filter((s) => s.status === "scheduled");
  const endedStreams = streams.filter((s) => s.status === "ended");
  const hasLive = liveStreams.length > 0;

  useEffect(() => {
    if (!hasLive) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasLive]);

  const totalWatching = liveStreams.reduce((sum, s) => sum + (s.viewerCount ?? 0), 0);
  const featuredLive = liveStreams[0] ?? null;
  const secondaryLive = liveStreams.slice(1);

  function scrollReplays(direction: -1 | 1) {
    replaysRailRef.current?.scrollBy({ left: direction * 460, behavior: "smooth" });
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const resolvedEngine = resolveSelectWithOther(form.engine, form.engineOther);
    const resolvedAiTool = resolveSelectWithOther(form.aiTool, form.aiToolOther);
    const resolvedArtTool = resolveSelectWithOther(form.artTool, form.artToolOther);
    if (!resolvedEngine) {
      setError("Select or enter an engine.");
      return;
    }
    setSubmitting(true);
    try {
      const hours = form.dayDurationHours.trim() ? Number(form.dayDurationHours) : undefined;
      const res = await createCreatorStream({
        title: form.title,
        projectTitle: form.projectTitle,
        description: form.description,
        engine: resolvedEngine,
        aiTool: resolvedAiTool === "None" ? "" : resolvedAiTool,
        artTool: resolvedArtTool === "None" ? "" : resolvedArtTool,
        ...(hours ? { dayDurationHours: hours } : {}),
      });
      navigate(`/live/${encodeURIComponent(res.stream.slug)}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not start stream.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <CreatorShell surface="live" register="theater">
      <div className="cp-container cwm-page">
        <div className="cwm-dir-header">
          <div className="cwm-dir-title-group">
            <div className="cwm-dir-heading-row">
              {hasLive && <span className="cwm-live-sq" aria-hidden="true" />}
              <h1 className="cp-display cp-display-xl cwm-dir-title">
                {hasLive ? "Live now" : "Code with Me"}
              </h1>
              {hasLive && (
                <span className="cp-mono cwm-dir-summary">
                  {liveStreams.length} session{liveStreams.length === 1 ? "" : "s"}
                  {totalWatching > 0 ? ` · ${totalWatching.toLocaleString("en-US")} watching` : ""}
                </span>
              )}
            </div>
          </div>
          {data.session.profileId && (
            <button
              type="button"
              className="cp-btn cp-btn-primary cp-btn-sm"
              onClick={() => setShowCreate((v) => !v)}
            >
              {showCreate ? "Cancel" : "Start a stream"}
            </button>
          )}
        </div>

        {error && <div className="cp-error">{error}</div>}

        {showCreate && (
          <form className="cp-card cp-card-accent" onSubmit={handleCreate}>
            <h2 className="cp-display cp-display-md" style={{ marginBottom: 12 }}>
              Launch a Code with Me Stream
            </h2>
            <div className="cp-form-grid">
              <div className="cp-field">
                <label className="cp-label">Stream headline</label>
                <input
                  className="cp-input"
                  required
                  placeholder="Enter a stream title"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Game / project being built</label>
                <input
                  className="cp-input"
                  required
                  placeholder="Enter your game or project name"
                  value={form.projectTitle}
                  onChange={(e) => setForm({ ...form, projectTitle: e.target.value })}
                />
              </div>
              <SelectWithOtherField
                label="Engine"
                required
                value={form.engine}
                otherValue={form.engineOther}
                options={ENGINE_OPTIONS}
                placeholder="Select an engine"
                otherPlaceholder="Enter engine name"
                onChange={(value) => setForm({ ...form, engine: value })}
                onOtherChange={(value) => setForm({ ...form, engineOther: value })}
              />
              <SelectWithOtherField
                label="AI stack (optional)"
                value={form.aiTool}
                otherValue={form.aiToolOther}
                options={AI_STACK_OPTIONS}
                placeholder="No AI (optional, change anytime)"
                otherPlaceholder="Enter AI tool or stack"
                onChange={(value) => setForm({ ...form, aiTool: value })}
                onOtherChange={(value) => setForm({ ...form, aiToolOther: value })}
              />
              <SelectWithOtherField
                label="Art / audio tool (optional)"
                value={form.artTool}
                otherValue={form.artToolOther}
                options={ART_TOOL_OPTIONS}
                placeholder="Select art or audio tool"
                otherPlaceholder="Enter art or audio tool"
                onChange={(value) => setForm({ ...form, artTool: value })}
                onOtherChange={(value) => setForm({ ...form, artToolOther: value })}
              />
              <div className="cp-field">
                <label className="cp-label">Build-day length (hours)</label>
                <input
                  className="cp-input"
                  type="number"
                  min={1}
                  max={24}
                  placeholder="1 to 24"
                  value={form.dayDurationHours}
                  onChange={(e) => setForm({ ...form, dayDurationHours: e.target.value })}
                />
              </div>
            </div>
            <div className="cp-field">
              <label className="cp-label">What are you building today?</label>
              <textarea
                className="cp-textarea"
                required
                placeholder="Briefly describe what you are building during this stream."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="cp-row">
              <button type="submit" className="cp-btn cp-btn-primary" disabled={submitting}>
                {submitting ? "Opening room…" : "Open stream room"}
              </button>
              <Link to="/workspace/channel" className="cp-btn">
                OBS Stream Key Setup
              </Link>
            </div>
          </form>
        )}

        {loading ? (
          <p className="cp-muted">Loading creator streams…</p>
        ) : streams.length === 0 ? (
          <div className="cp-empty-row">
            <span className="cp-muted" style={{ fontSize: 13 }}>
              No build streams are running right now.
            </span>
          </div>
        ) : (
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
        )}
      </div>
    </CreatorShell>
  );
}

export function CreatorStreamDetailPage() {
  const { slug = "" } = useParams();
  const { data } = useApp();
  const [detail, setDetail] = useState<CreatorStreamDetail | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [railTab, setRailTab] = useState<"chat" | "pitches">("chat");
  const [mobileTab, setMobileTab] = useState<"chat" | "pitches" | "checkpoints">("chat");
  const [sort, setSort] = useState<"top" | "new">("top");
  const [pitchesOnlyChat, setPitchesOnlyChat] = useState(false);
  const [pitchInput, setPitchInput] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [shipSummary, setShipSummary] = useState("");
  const [hostAiTool, setHostAiTool] = useState("");
  const [hostAiOther, setHostAiOther] = useState("");
  const [aiSaving, setAiSaving] = useState(false);
  const [showHostControls, setShowHostControls] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [boostingPitchId, setBoostingPitchId] = useState<string | null>(null);
  const [boostBusy, setBoostBusy] = useState(false);
  const [seekTarget, setSeekTarget] = useState<{ seconds: number; reqId: number } | null>(null);
  const playerSectionRef = useRef<HTMLDivElement | null>(null);

  function handleJumpToChapter(seconds: number) {
    setSeekTarget((prev) => ({ seconds, reqId: (prev?.reqId ?? 0) + 1 }));
    playerSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  const load = useCallback(() => {
    if (!slug) return;
    getCreatorStream(slug, sort)
      .then((res) => {
        setDetail(res);
        const currentAi = res.stream.aiTool.trim();
        if (!currentAi) {
          setHostAiTool("None");
          setHostAiOther("");
        } else if ((AI_STACK_OPTIONS as readonly string[]).includes(currentAi)) {
          setHostAiTool(currentAi);
          setHostAiOther("");
        } else {
          setHostAiTool("__other__");
          setHostAiOther(currentAi);
        }
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load stream."));
  }, [slug, sort]);

  useEffect(() => {
    load();
  }, [load]);

  const isLiveStream = detail?.stream.status === "live";
  useEffect(() => {
    if (!isLiveStream) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isLiveStream]);

  useEffect(() => {
    if (!slug) return;
    return subscribeCreatorEvents(`/creator-platform/streams/${encodeURIComponent(slug)}/events`, load);
  }, [slug, load]);

  const handleSupportConfirmed = useCallback(
    (msg: string) => {
      setNotice(msg);
      load();
    },
    [load],
  );
  const handleSupportError = useCallback((msg: string) => setError(msg), []);
  useConfirmSupportCheckout(handleSupportConfirmed, handleSupportError);

  async function handleBoostPitch(amountCents: number, pitchId?: string) {
    if (!slug) return;
    if (!pitchId && pitchInput.trim().length < 4) {
      setError("Enter a pitch idea (at least 4 characters) to boost.");
      return;
    }
    setBoostBusy(true);
    setError(null);
    try {
      const res = await createPitchBoostCheckout(slug, {
        ...(pitchId ? { pitchId } : { body: pitchInput.trim() }),
        amountCents,
      });
      window.location.assign(res.checkoutUrl);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not start Pitch Boost checkout.");
      setBoostBusy(false);
    }
  }

  async function handleSubmitPitch(e: React.FormEvent) {
    e.preventDefault();
    if (!pitchInput.trim()) return;
    setError(null);
    try {
      await submitStreamPitch(slug, pitchInput.trim());
      setPitchInput("");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not submit pitch.");
    }
  }

  async function handleSendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!chatInput.trim()) return;
    setError(null);
    try {
      await postStreamMessage(slug, chatInput.trim());
      setChatInput("");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not send chat message.");
    }
  }

  async function handleVote(pitchId: string) {
    setError(null);
    try {
      await toggleStreamPitchVote(slug, pitchId);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update vote.");
    }
  }

  async function handleActivatePitch(pitchId: string | null) {
    setError(null);
    try {
      await setStreamActivePitch(slug, pitchId);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update active build.");
    }
  }

  async function handleShip(e: React.FormEvent) {
    e.preventDefault();
    const summary = shipSummary.trim() || detail?.activePitch?.body || "";
    if (!summary) return;
    setError(null);
    try {
      await shipStreamFeature(slug, { summary, pitchId: detail?.activePitch?.id ?? null });
      setShipSummary("");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not log shipped item.");
    }
  }

  async function handleEndStream() {
    if (!detail) return;
    setError(null);
    try {
      await updateCreatorStream(slug, { status: "ended" });
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not end stream.");
    }
  }

  async function handleUpdateAiTool(e: React.FormEvent) {
    e.preventDefault();
    if (!detail) return;
    const resolved = resolveSelectWithOther(hostAiTool, hostAiOther);
    const nextAiTool = !resolved || resolved === "None" ? "" : resolved;
    setAiSaving(true);
    setError(null);
    try {
      await updateCreatorStream(slug, { aiTool: nextAiTool });
      setNotice(nextAiTool ? `Live AI stack updated to ${nextAiTool}.` : "AI tools cleared (streaming without AI).");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update AI tool.");
    } finally {
      setAiSaving(false);
    }
  }

  const stream = detail?.stream;
  const visibleMessages = (detail?.messages ?? []).filter((m) =>
    !pitchesOnlyChat ? true : m.kind === "pitch" || m.kind === "boost",
  );
  const canBoostPitches = Boolean(
    detail &&
      !detail.isHost &&
      data.session.profileId &&
      detail.support?.tippingEnabled &&
      stream?.status !== "ended",
  );
  const pitchVoteMap = new Map((detail?.pitches ?? []).map((p) => [p.id, p]));
  const topPitch = detail?.pitches[0] ?? null;
  const shippedChrono = detail ? [...detail.shipped].reverse() : [];
  const nextCheckpointNum = (detail?.shipped.length ?? 0) + 1;

  function renderPitchQueueBody() {
    if (!detail) return null;
    return (
      <div className="cwm-rail-panel">
        <div className="cwm-rail-toolbar">
          <span className="cp-mono cwm-rail-toolbar-label">
            PITCH QUEUE <strong className="cwm-rail-count">{detail.pitches.length}</strong>
          </span>
          <div className="cwm-sort-pills">
            <button
              type="button"
              className={`cwm-sort-btn ${sort === "top" ? "is-active" : ""}`}
              onClick={() => setSort("top")}
            >
              Top
            </button>
            <button
              type="button"
              className={`cwm-sort-btn ${sort === "new" ? "is-active" : ""}`}
              onClick={() => setSort("new")}
            >
              New
            </button>
          </div>
        </div>

        <div className="cwm-rail-scroll">
          {detail.pitches.length === 0 ? (
            <div className="cwm-rail-empty">
              No pitches queued yet. Submit an idea below or post <span className="cp-mono">/pitch</span> in chat.
            </div>
          ) : (
            <div className="cwm-pitch-list">
              {detail.pitches.map((p, index) => {
                const isNextUp = index === 0 && sort === "top";
                const rank = String(index + 1).padStart(2, "0");
                const age = formatRelativeAge(p.createdAt, nowMs);
                return (
                  <div key={p.id} className={`cwm-pitch-row ${isNextUp ? "is-next-up" : ""}`}>
                    <span className="cp-mono cwm-pitch-rank">{rank}</span>
                    <button
                      type="button"
                      className={`cwm-vote-box ${p.viewerVoted ? "is-voted" : ""}`}
                      onClick={() => handleVote(p.id)}
                      disabled={!data.session.profileId}
                      aria-pressed={p.viewerVoted}
                      title={data.session.profileId ? "Toggle upvote" : "Sign in to vote"}
                    >
                      <span className="cwm-vote-caret" aria-hidden="true">^</span>
                      <span className="cp-mono cwm-vote-num">{p.voteCount}</span>
                    </button>
                    <div className="cwm-pitch-content">
                      <div className="cp-row" style={{ gap: 6, flexWrap: "wrap" }}>
                        {isNextUp && <span className="cwm-badge-gold">NEXT UP</span>}
                        {(p.boostCents ?? 0) > 0 && (
                          <span className="cwm-badge-boost cp-mono">
                            {formatSupportDollars(p.boostCents!)} BOOSTED
                          </span>
                        )}
                      </div>
                      <div className="cwm-pitch-body">{p.body}</div>
                      <div className="cwm-pitch-meta cp-mono">
                        <span>@{p.authorHandle}</span>
                        {age && <span>· {age}</span>}
                        {canBoostPitches && (
                          <button
                            type="button"
                            className="cwm-inline-action"
                            onClick={() =>
                              setBoostingPitchId((prev) => (prev === p.id ? null : p.id))
                            }
                          >
                            {boostingPitchId === p.id ? "Cancel" : "Boost"}
                          </button>
                        )}
                        {detail.isHost && (
                          <button
                            type="button"
                            className="cwm-inline-action"
                            onClick={() => handleActivatePitch(p.id)}
                          >
                            Build now
                          </button>
                        )}
                      </div>
                      {boostingPitchId === p.id && canBoostPitches && (
                        <div className="cwm-boost-picker">
                          <span className="cp-mono cwm-subtle">Boost pitch:</span>
                          {[100, 300, 500].map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              className="cp-btn cp-btn-sm cp-btn-primary"
                              disabled={boostBusy}
                              onClick={() => handleBoostPitch(amt, p.id)}
                            >
                              {formatSupportDollars(amt)}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="cwm-rail-composer">
          {data.session.profileId ? (
            <div className="cp-stack-sm" style={{ gap: 6 }}>
              <form onSubmit={handleSubmitPitch} className="cwm-composer-form">
                <input
                  className="cwm-composer-input"
                  maxLength={200}
                  aria-label={`Pitch a feature for ${detail.host.name}`}
                  placeholder={`Pitch a small feature for ${detail.host.name}`}
                  value={pitchInput}
                  onChange={(e) => setPitchInput(e.target.value)}
                />
                <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
                  Pitch
                </button>
              </form>
              {canBoostPitches && (
                <div className="cwm-boost-picker">
                  <span className="cp-mono cwm-subtle">Or highlight at top:</span>
                  {[100, 300, 500].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      className="cp-btn cp-btn-sm"
                      disabled={boostBusy || pitchInput.trim().length < 4}
                      onClick={() => handleBoostPitch(amt)}
                    >
                      Boost {formatSupportDollars(amt)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <Link to="/sign-in" className="cp-btn cp-btn-sm" style={{ width: "100%" }}>
              Sign in to pitch or upvote
            </Link>
          )}
        </div>
      </div>
    );
  }

  function renderChatBody() {
    if (!detail) return null;
    return (
      <div className="cwm-rail-panel">
        <div className="cwm-rail-toolbar">
          <span className="cp-mono cwm-rail-toolbar-label">LIVE CHAT</span>
          <label className="cwm-filter-toggle">
            <input
              type="checkbox"
              checked={pitchesOnlyChat}
              onChange={(e) => setPitchesOnlyChat(e.target.checked)}
            />
            <span>Pitches only</span>
          </label>
        </div>

        {/* Pinned 1-line Next Up bar so viewers chatting never lose track of the leading pitch */}
        {topPitch && (
          <div className="cwm-chat-nextup">
            <div className="cwm-chat-nextup-copy">
              <span className="cwm-badge-gold">NEXT UP</span>
              <span className="cwm-chat-nextup-text">{topPitch.body}</span>
            </div>
            <div className="cwm-chat-nextup-actions">
              <button
                type="button"
                className={`cwm-mini-vote ${topPitch.viewerVoted ? "is-voted" : ""}`}
                onClick={() => handleVote(topPitch.id)}
                disabled={!data.session.profileId}
                title="Upvote top pitch"
              >
                ^ {topPitch.voteCount}
              </button>
              <button
                type="button"
                className="cwm-inline-action cp-mono"
                onClick={() => {
                  setRailTab("pitches");
                  setMobileTab("pitches");
                }}
              >
                Queue ({detail.pitches.length})
              </button>
            </div>
          </div>
        )}

        <div className="cwm-rail-scroll cwm-chat-feed" aria-live="polite">
          {visibleMessages.length === 0 ? (
            <div className="cwm-rail-empty">
              No messages yet. Say hello or type <span className="cp-mono">/pitch your idea</span>.
            </div>
          ) : (
            visibleMessages.map((msg) =>
              msg.kind === "tip" ? (
                <div key={msg.id} className="cwm-chat-tip">
                  <div className="cp-row-between">
                    <span className="cwm-badge-gold">
                      TIP {msg.tipAmountCents ? formatMoneyCents(msg.tipAmountCents) : ""}
                    </span>
                    <span className="cp-mono cwm-subtle">@{msg.authorHandle}</span>
                  </div>
                  <div className="cwm-chat-card-text">{msg.body}</div>
                </div>
              ) : msg.kind === "boost" ? (
                <div key={msg.id} className="cwm-chat-boost">
                  <div className="cp-row-between">
                    <span className="cwm-badge-boost cp-mono">
                      BOOSTED PITCH {msg.tipAmountCents ? formatMoneyCents(msg.tipAmountCents) : ""}
                    </span>
                    <span className="cp-mono cwm-subtle">@{msg.authorHandle}</span>
                  </div>
                  <div className="cwm-chat-card-text">{msg.body}</div>
                </div>
              ) : msg.kind === "gift" ? (
                <div key={msg.id} className="cwm-chat-gift">
                  <div className="cp-row-between">
                    <span className="cwm-badge-gift cp-mono">GIFTED SUBS</span>
                    <span className="cp-mono cwm-subtle">@{msg.authorHandle}</span>
                  </div>
                  <div className="cwm-chat-card-text">{msg.body}</div>
                </div>
              ) : msg.kind === "pitch" ? (
                <div key={msg.id} className="cwm-chat-pitch">
                  <div className="cwm-chat-pitch-main">
                    <div className="cp-mono cwm-chat-pitch-head">
                      <span className="cwm-accent-text">/pitch</span>{" "}
                      <span className="cwm-subtle">@{msg.authorHandle}</span>
                    </div>
                    <div className="cwm-chat-card-text">{msg.body.replace(/^\/pitch\s*/i, "")}</div>
                  </div>
                  {msg.pitchId && pitchVoteMap.has(msg.pitchId) && (
                    <button
                      type="button"
                      className={`cwm-vote-box cwm-vote-box-sm ${
                        pitchVoteMap.get(msg.pitchId)!.viewerVoted ? "is-voted" : ""
                      }`}
                      onClick={() => handleVote(msg.pitchId!)}
                      disabled={!data.session.profileId}
                    >
                      <span aria-hidden="true">^</span>
                      <span className="cp-mono">{pitchVoteMap.get(msg.pitchId)!.voteCount}</span>
                    </button>
                  )}
                </div>
              ) : (
                <div key={msg.id} className="cwm-chat-line">
                  {msg.role === "system" ? (
                    <span className="cp-mono cwm-chat-system">{msg.body}</span>
                  ) : (
                    <>
                      <strong className={msg.role === "host" ? "cwm-accent-text" : "cwm-chat-user"}>
                        @{msg.authorHandle}
                      </strong>{" "}
                      {msg.role === "host" && <span className="cwm-badge-host">HOST</span>}{" "}
                      {msg.authorIsMember && <span className="cwm-badge-member">MEMBER</span>}{" "}
                      {msg.authorHasPass && <span className="cwm-badge-pass">PASS</span>}{" "}
                      <span className="cwm-chat-text">{msg.body}</span>
                    </>
                  )}
                </div>
              ),
            )
          )}
        </div>

        <div className="cwm-rail-composer">
          {data.session.profileId ? (
            <form onSubmit={handleSendChat} className="cwm-composer-form">
              <input
                className="cwm-composer-input"
                maxLength={400}
                aria-label="Message the room"
                placeholder="Message the room, or /pitch an idea"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
              />
              <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
                Send
              </button>
            </form>
          ) : (
            <Link to="/sign-in" className="cp-btn cp-btn-sm" style={{ width: "100%" }}>
              Sign in to chat
            </Link>
          )}
        </div>
      </div>
    );
  }

  function renderBuiltTodayStrip() {
    if (!detail || !stream) return null;
    const isEndedReplay = stream.status === "ended" && Boolean(stream.replayPlaybackUrl);
    return (
      <section className="cwm-checkpoints-block" aria-label="Built today checkpoints">
        {(shippedChrono.length > 0 || detail.activePitch) && (
          <div className="cwm-timeline-track" aria-label="Build checkpoint timeline">
            {shippedChrono.map((item) => {
              const offsetLabel = formatVideoOffset(item.videoOffsetSeconds);
              const canSeek = isEndedReplay && typeof item.videoOffsetSeconds === "number";
              const numLabel = `#${String(item.sequence).padStart(2, "0")}`;
              return canSeek ? (
                <button
                  key={item.id}
                  type="button"
                  className="cwm-timeline-seg is-clickable"
                  title={`Jump replay to ${offsetLabel}: ${item.summary}`}
                  onClick={() => handleJumpToChapter(item.videoOffsetSeconds!)}
                >
                  <span className="cp-mono">{numLabel}</span>
                  <span className="cwm-timeline-seg-title">{item.summary}</span>
                </button>
              ) : (
                <div key={item.id} className="cwm-timeline-seg" title={item.summary}>
                  <span className="cp-mono">{numLabel}</span>
                  <span className="cwm-timeline-seg-title">{item.summary}</span>
                </div>
              );
            })}
            {detail.activePitch && (
              <div className="cwm-timeline-seg is-active" title={detail.activePitch.body}>
                <span className="cp-mono">#{String(nextCheckpointNum).padStart(2, "0")} building now</span>
              </div>
            )}
          </div>
        )}

        <div className="cwm-built-grid">
          <div className="cwm-built-summary">
            <h2 className="cwm-built-heading">Built today</h2>
            <span className="cp-mono cwm-subtle">
              {detail.shipped.length} shipped
            </span>
            {detail.activePitch && (
              <span className="cp-mono cwm-accent-text">
                #{String(nextCheckpointNum).padStart(2, "0")} in progress
              </span>
            )}
          </div>

          {shippedChrono.length === 0 ? (
            <div className="cwm-built-empty">
              No checkpoints shipped yet. Completed pitches appear here with votes and timestamps.
            </div>
          ) : (
            <div className="cwm-built-cards">
              {shippedChrono.map((item) => {
                const offsetLabel = formatVideoOffset(item.videoOffsetSeconds);
                const canSeek = isEndedReplay && typeof item.videoOffsetSeconds === "number";
                const numLabel = `#${String(item.sequence).padStart(2, "0")}`;
                return (
                  <div key={item.id} className="cwm-checkpoint-card">
                    <div className="cwm-checkpoint-head cp-mono">
                      <span className="cwm-checkpoint-num">
                        <span className="cwm-pip is-done" aria-hidden="true" />
                        {numLabel}
                      </span>
                      {canSeek && offsetLabel ? (
                        <button
                          type="button"
                          className="cwm-seek-btn cp-mono"
                          onClick={() => handleJumpToChapter(item.videoOffsetSeconds!)}
                        >
                          ▶ {offsetLabel}
                        </button>
                      ) : offsetLabel ? (
                        <span className="cwm-subtle">{offsetLabel}</span>
                      ) : null}
                    </div>
                    <div className="cwm-checkpoint-title">{item.summary}</div>
                    <div className="cwm-checkpoint-meta cp-mono">
                      <span>@{item.pitchedByHandle}</span>
                      {item.votes !== null && <span>^ {item.votes}</span>}
                      <span>{item.buildMinutes}m</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <CreatorShell
      surface="live"
      register="theater"
      rightSlot={
        detail?.isHost ? (
          <button
            type="button"
            className="cp-btn cp-btn-sm"
            onClick={() => setShowHostControls((v) => !v)}
          >
            {showHostControls ? "Hide host controls" : "Host controls"}
          </button>
        ) : null
      }
    >
      <div className="cp-container cwm-room-page">
        {error && <div className="cp-error">{error}</div>}
        {notice && <div className="cp-notice">{notice}</div>}

        {!detail || !stream ? (
          <p className="cp-muted">Loading stream room…</p>
        ) : (
          <>
            {/* Compact Broadcast Top Bar */}
            <div className="cwm-room-topbar">
              <div className="cwm-room-topbar-left">
                <Link to="/live" className="cp-back-link">
                  &larr; Code with Me
                </Link>
                <span className="cwm-topbar-sep">/</span>
                <span className="cwm-topbar-project">{stream.projectTitle}</span>
                {stream.status === "live" ? (
                  <span className="cwm-badge-live">LIVE</span>
                ) : (
                  <span className="cp-pill">{stream.status}</span>
                )}
                {(detail.viewerCount ?? 0) > 0 && (
                  <span className="cp-mono cwm-subtle">
                    {(detail.viewerCount ?? 0).toLocaleString("en-US")} watching
                  </span>
                )}
                {stream.status === "live" && (
                  <span className="cp-mono cwm-subtle">
                    {formatElapsed(stream.startedAt, nowMs)} / {stream.dayDurationHours}h session
                  </span>
                )}
              </div>
              {stream.status === "ended" && stream.replayVideoId && (
                <Link to={`/watch/${encodeURIComponent(stream.replayVideoId)}`} className="cp-btn cp-btn-sm">
                  Open replay watch page
                </Link>
              )}
            </div>

            {/* Host Controls Drawer (host only) */}
            {detail.isHost && showHostControls && (
              <div className="cp-card cp-card-accent">
                <div className="cp-row-between" style={{ marginBottom: 12 }}>
                  <h2 className="cp-display cp-display-md">Host Controls</h2>
                  <div className="cp-row">
                    <Link to="/workspace/channel" className="cp-btn cp-btn-sm">
                      OBS Stream Key
                    </Link>
                    {stream.status !== "ended" && (
                      <button type="button" className="cp-btn cp-btn-sm" onClick={handleEndStream}>
                        End stream
                      </button>
                    )}
                  </div>
                </div>
                <form className="cp-form-grid" onSubmit={handleShip}>
                  <div className="cp-field">
                    <label className="cp-label">Log shipped checkpoint into Built today</label>
                    <input
                      className="cp-input"
                      value={shipSummary}
                      onChange={(e) => setShipSummary(e.target.value)}
                      placeholder={
                        detail.activePitch
                          ? `Default: ${detail.activePitch.body}`
                          : "Describe what you just shipped"
                      }
                    />
                  </div>
                  <div className="cp-field" style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
                    <button type="submit" className="cp-btn cp-btn-primary">
                      Mark shipped
                    </button>
                    {detail.activePitch && (
                      <button
                        type="button"
                        className="cp-btn cp-btn-ghost"
                        onClick={() => handleActivatePitch(null)}
                      >
                        Clear active
                      </button>
                    )}
                  </div>
                </form>
                {stream.status !== "ended" && (
                  <form
                    className="cp-form-grid"
                    style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--cp-border)" }}
                    onSubmit={handleUpdateAiTool}
                  >
                    <SelectWithOtherField
                      label="AI tools (optional, turn on or off anytime)"
                      value={hostAiTool}
                      otherValue={hostAiOther}
                      options={AI_STACK_OPTIONS}
                      placeholder="No AI"
                      otherPlaceholder="Enter AI tool or stack"
                      onChange={(value) => setHostAiTool(value)}
                      onOtherChange={(value) => setHostAiOther(value)}
                    />
                    <div className="cp-field" style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
                      <button type="submit" className="cp-btn cp-btn-sm cp-btn-primary" disabled={aiSaving}>
                        {aiSaving ? "Saving..." : "Update AI status"}
                      </button>
                      {stream.aiTool && (
                        <button
                          type="button"
                          className="cp-btn cp-btn-sm cp-btn-ghost"
                          disabled={aiSaving}
                          onClick={async () => {
                            setAiSaving(true);
                            setError(null);
                            try {
                              await updateCreatorStream(slug, { aiTool: "" });
                              setNotice("AI tools turned off (streaming without AI).");
                              load();
                            } catch (err: unknown) {
                              setError(err instanceof Error ? err.message : "Could not clear AI tool.");
                            } finally {
                              setAiSaving(false);
                            }
                          }}
                        >
                          Turn off AI
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Main Theater Split: Left Broadcast + Checkpoints + Info | Right Full-Height Tabbed Rail */}
            <div className="cwm-room-layout">
              <div className="cwm-room-stage" ref={playerSectionRef}>
                <FoundryVideoPlayer
                  src={
                    stream.status === "live"
                      ? stream.livePlaybackUrl
                      : stream.status === "ended"
                        ? stream.replayPlaybackUrl
                        : null
                  }
                  poster={stream.status === "ended" ? stream.replayThumbnailUrl : null}
                  title={`${stream.projectTitle} stream`}
                  isLive={stream.status === "live"}
                  seekToSeconds={stream.status === "ended" ? seekTarget?.seconds ?? null : null}
                  seekRequestId={seekTarget?.reqId ?? 0}
                  emptyTitle={stream.status === "ended" ? "Stream ended" : "Waiting for broadcast signal"}
                  emptyDescription={
                    stream.status === "ended"
                      ? stream.replayVideoId
                        ? "Replay is processing and will play here once ready."
                        : "This broadcast has ended."
                      : detail.isHost
                        ? "Start streaming in OBS using your stream key in Workspace -> My Channel. This room switches live automatically when your signal connects."
                        : "The host has opened this room and will go live as soon as their broadcast connects."
                  }
                />

                {/* Sleek Dark NOW BUILDING Bar directly beneath player */}
                <section className="cwm-now-bar" aria-live="polite">
                  <div className="cwm-now-bar-left">
                    <div className="cwm-now-bar-badges">
                      <span className="cwm-badge-gold">
                        NOW BUILDING · #{String(nextCheckpointNum).padStart(2, "0")}
                      </span>
                      {detail.activePitch && (
                        <span className="cp-mono cwm-subtle">
                          pitched by @{detail.activePitch.authorHandle} · ^ {detail.activePitch.voteCount} votes
                        </span>
                      )}
                    </div>
                    <h2 className="cwm-now-bar-title">
                      {detail.activePitch
                        ? detail.activePitch.body
                        : "Waiting for the host to pick the next chat pitch"}
                    </h2>
                  </div>
                </section>

                {/* Desktop Checkpoints + Stream Identity Strip */}
                <div className="cwm-room-desktop-below">
                  {renderBuiltTodayStrip()}

                  <section className="cwm-identity-strip" aria-label="Stream details">
                    <div className="cwm-identity-main">
                      <Link
                        to={`/channel/${encodeURIComponent(detail.host.handle)}`}
                        className="cwm-avatar cwm-avatar-lg"
                      >
                        {detail.host.avatar ? (
                          <img src={detail.host.avatar} alt="" className="cwm-avatar-img" />
                        ) : (
                          initialsFor(detail.host.name)
                        )}
                      </Link>
                      <div className="cwm-identity-copy">
                        <h1 className="cp-display cwm-room-title">{stream.title}</h1>
                        <div className="cwm-identity-sub">
                          <Link
                            to={`/channel/${encodeURIComponent(detail.host.handle)}`}
                            className="cwm-creator-link"
                          >
                            {detail.host.name}
                          </Link>{" "}
                          <span className="cp-mono cwm-subtle">
                            @{detail.host.handle} · {stream.projectTitle}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="cwm-identity-right">
                      <div className="cwm-stack-cols">
                        <div className="cwm-stack-col">
                          <span className="cwm-stack-label">Engine</span>
                          <strong className="cp-mono">{stream.engine}</strong>
                        </div>
                        {stream.aiTool && (
                          <div className="cwm-stack-col">
                            <span className="cwm-stack-label">AI</span>
                            <strong className="cp-mono">{stream.aiTool}</strong>
                          </div>
                        )}
                        {stream.artTool && (
                          <div className="cwm-stack-col">
                            <span className="cwm-stack-label">Art</span>
                            <strong className="cp-mono">{stream.artTool}</strong>
                          </div>
                        )}
                      </div>
                      <CreatorSupportActions
                        creatorHandle={detail.host.handle}
                        creatorName={detail.host.name}
                        targetKind="stream"
                        targetId={stream.slug}
                        streamSlug={stream.slug}
                        isOwner={detail.isHost}
                        signedIn={Boolean(data.session.profileId)}
                        support={detail.support}
                        onUpdated={load}
                        onNotice={setNotice}
                        onError={setError}
                      />
                    </div>
                  </section>
                </div>

                {/* Mobile 3-Tab Interaction Drawer (Chat | Queue | Checkpoints) */}
                <div className="cwm-room-mobile-drawer">
                  <div className="cwm-mobile-tabs" role="tablist" aria-label="Stream panels">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mobileTab === "chat"}
                      className={`cwm-mobile-tab ${mobileTab === "chat" ? "is-active" : ""}`}
                      onClick={() => setMobileTab("chat")}
                    >
                      Chat <span className="cp-mono">{detail.messages.length}</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mobileTab === "pitches"}
                      className={`cwm-mobile-tab ${mobileTab === "pitches" ? "is-active" : ""}`}
                      onClick={() => setMobileTab("pitches")}
                    >
                      Queue <span className="cp-mono">{detail.pitches.length}</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mobileTab === "checkpoints"}
                      className={`cwm-mobile-tab ${mobileTab === "checkpoints" ? "is-active" : ""}`}
                      onClick={() => setMobileTab("checkpoints")}
                    >
                      Checkpoints <span className="cp-mono">{detail.shipped.length}</span>
                    </button>
                  </div>

                  {mobileTab === "pitches" && renderPitchQueueBody()}
                  {mobileTab === "chat" && renderChatBody()}
                  {mobileTab === "checkpoints" && (
                    <div className="cwm-mobile-checkpoints-wrap">
                      {renderBuiltTodayStrip()}
                      <div className="cwm-mobile-info-card">
                        <strong className="cwm-stream-title">{stream.title}</strong>
                        <span className="cp-mono cwm-subtle">
                          @{detail.host.handle} · {formatStackLine(stream.engine, stream.aiTool, stream.artTool)}
                        </span>
                        <CreatorSupportActions
                          creatorHandle={detail.host.handle}
                          creatorName={detail.host.name}
                          targetKind="stream"
                          targetId={stream.slug}
                          streamSlug={stream.slug}
                          isOwner={detail.isHost}
                          signedIn={Boolean(data.session.profileId)}
                          support={detail.support}
                          onUpdated={load}
                          onNotice={setNotice}
                          onError={setError}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Desktop Full-Height Right Rail: Non-competing Live Chat | Pitch Board tabs */}
              <aside className="cwm-room-rail" aria-label="Live chat and pitch board">
                <div className="cwm-rail-tabs" role="tablist" aria-label="Stream interaction panel">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={railTab === "chat"}
                    className={`cwm-rail-tab ${railTab === "chat" ? "is-active" : ""}`}
                    onClick={() => setRailTab("chat")}
                  >
                    <span>Live Chat</span>
                    <span className="cp-mono cwm-rail-tab-count">{detail.messages.length}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={railTab === "pitches"}
                    className={`cwm-rail-tab ${railTab === "pitches" ? "is-active" : ""}`}
                    onClick={() => setRailTab("pitches")}
                  >
                    <span>Pitch Board</span>
                    <span className="cp-mono cwm-rail-tab-count">{detail.pitches.length}</span>
                  </button>
                </div>

                {railTab === "chat" ? renderChatBody() : renderPitchQueueBody()}
              </aside>
            </div>
          </>
        )}
      </div>
    </CreatorShell>
  );
}
