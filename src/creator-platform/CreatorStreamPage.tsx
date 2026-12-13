import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { CreatorShell, formatMoneyCents, useClockTick } from "./CreatorShell";
import {
  CreatorSupportActions,
  useConfirmSupportCheckout,
} from "../video/CreatorSupportControls";
import { FoundryVideoPlayer } from "../video/FoundryVideoPlayer";
import {
  AI_STACK_OPTIONS,
  ART_TOOL_OPTIONS,
  ENGINE_OPTIONS,
  resolveSelectWithOther,
  SelectWithOtherField,
} from "./CreatorToolSelect";
import {
  backCreatorSprint,
  createCreatorStream,
  getCreatorSprint,
  getCreatorStream,
  listCreatorSprints,
  listCreatorStreams,
  postStreamMessage,
  setStreamActivePitch,
  shipStreamFeature,
  submitStreamPitch,
  subscribeCreatorEvents,
  toggleStreamPitchVote,
  updateCreatorStream,
  type CreatorSprintDetail,
  type CreatorStreamDetail,
  type CreatorStreamSummary,
} from "./api";

function formatElapsed(startedAt: string | null, nowMs: number): string {
  if (!startedAt) return "0:00:00";
  const sec = Math.max(0, Math.floor((nowMs - Date.parse(startedAt)) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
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

export function CreatorStreamDirectoryPage() {
  const { data } = useApp();
  const navigate = useNavigate();
  const [streams, setStreams] = useState<CreatorStreamSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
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
        aiTool: resolvedAiTool,
        artTool: resolvedArtTool,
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
    <CreatorShell
      surface="live"
      register="theater"
      rightSlot={
        data.session.profileId ? (
          <button type="button" className="cp-btn cp-btn-primary cp-btn-sm" onClick={() => setShowCreate((v) => !v)}>
            {showCreate ? "Close form" : "Go live"}
          </button>
        ) : null
      }
    >
      <div className="cp-container">
        <div className="cp-header-row">
          <div>
            <h1 className="cp-display cp-display-xl">Code with Me</h1>
          </div>
          {data.session.profileId && (
            <button type="button" className="cp-btn cp-btn-primary cp-btn-sm" onClick={() => setShowCreate((v) => !v)}>
              {showCreate ? "Cancel" : "Start a stream"}
            </button>
          )}
        </div>

        {error && <div className="cp-error">{error}</div>}

        {showCreate && (
          <form className="cp-card cp-card-accent" style={{ marginBottom: 20 }} onSubmit={handleCreate}>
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
                placeholder="Select AI stack"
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
            {data.session.profileId ? (
              <button type="button" className="cp-btn cp-btn-primary cp-btn-sm" onClick={() => setShowCreate(true)}>
                Start a stream
              </button>
            ) : (
              <Link to="/sign-in" className="cp-btn cp-btn-sm">
                Sign in to stream
              </Link>
            )}
          </div>
        ) : (
          <div className="cp-grid-cards">
            {streams.map((s) => (
              <Link key={s.id} to={`/live/${encodeURIComponent(s.slug)}`} className="cp-card cp-pillar-card">
                <div className="cp-stack-sm">
                  <div className="cp-row-between">
                    <span className={`cp-pill ${s.status === "live" ? "cp-pill-live" : ""}`}>
                      {s.status === "live" && <span className="cp-live-dot" aria-hidden="true" />}
                      {s.status}
                    </span>
                    <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                      {s.shippedCount} shipped · {s.queuedPitchCount} pitches
                    </span>
                  </div>
                  <h2 className="cp-display cp-display-md">{s.projectTitle}</h2>
                  <p className="cp-muted" style={{ margin: 0, fontSize: 13 }}>
                    {s.description}
                  </p>
                  <div className="cp-row">
                    <span className="cp-tag">ENGINE {s.engine}</span>
                    {s.aiTool && <span className="cp-tag">AI {s.aiTool}</span>}
                    {s.artTool && <span className="cp-tag">ART {s.artTool}</span>}
                  </div>
                </div>
                <div className="cp-row-between" style={{ paddingTop: 10, borderTop: "1px solid var(--cp-border)" }}>
                  <span className="cp-mono" style={{ fontSize: 12.5, fontWeight: 600 }}>
                    @{s.host.handle}
                  </span>
                  <span className="cp-link-accent">Watch &amp; pitch &rarr;</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </CreatorShell>
  );
}

export function CreatorStreamDetailPage() {
  const { slug = "" } = useParams();
  const { data } = useApp();
  const nowMs = useClockTick(1000);
  const [detail, setDetail] = useState<CreatorStreamDetail | null>(null);
  const [linkedSprint, setLinkedSprint] = useState<CreatorSprintDetail | null>(null);
  const [sprintTier, setSprintTier] = useState<number>(0);
  const [sprintNotice, setSprintNotice] = useState<string | null>(null);
  const [railTab, setRailTab] = useState<"pitches" | "chat">("pitches");
  const [sort, setSort] = useState<"top" | "new">("top");
  const [pitchesOnlyChat, setPitchesOnlyChat] = useState(false);
  const [pitchInput, setPitchInput] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [shipSummary, setShipSummary] = useState("");
  const [showHostControls, setShowHostControls] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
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
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load stream."));
  }, [slug, sort]);

  const loadLinkedSprint = useCallback(() => {
    if (!slug || typeof listCreatorSprints !== "function" || typeof getCreatorSprint !== "function") return;
    listCreatorSprints()
      .then((res) => {
        const match = res.items.find((sp) => sp.streamSlug === slug);
        if (!match) {
          setLinkedSprint(null);
          return null;
        }
        return getCreatorSprint(match.slug);
      })
      .then((sprintDetail) => {
        if (!sprintDetail) return;
        setLinkedSprint(sprintDetail);
        setSprintTier((prev) =>
          sprintDetail.sprint.pledgeTiersCents.includes(prev) ? prev : (sprintDetail.sprint.pledgeTiersCents[0] ?? 0),
        );
      })
      .catch(() => {
        // Linked sprint lookup is optional; ignore if unavailable.
      });
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    loadLinkedSprint();
  }, [loadLinkedSprint]);

  useEffect(() => {
    if (!slug) return;
    return subscribeCreatorEvents(`/creator-platform/streams/${encodeURIComponent(slug)}/events`, load);
  }, [slug, load]);

  const handleSupportConfirmed = useCallback(
    (msg: string) => {
      setNotice(msg);
      load();
      loadLinkedSprint();
    },
    [load, loadLinkedSprint],
  );
  const handleSupportError = useCallback((msg: string) => setError(msg), []);
  useConfirmSupportCheckout(handleSupportConfirmed, handleSupportError);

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

  async function handleBackLinkedSprint() {
    if (!linkedSprint) return;
    setError(null);
    setSprintNotice(null);
    try {
      const res = await backCreatorSprint(linkedSprint.sprint.slug, sprintTier);
      if (res.checkoutUrl) {
        window.location.assign(res.checkoutUrl);
        return;
      }
      setSprintNotice("Backed. Daily backer votes are now open.");
      loadLinkedSprint();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not back linked sprint.");
    }
  }

  const stream = detail?.stream;
  const visibleMessages = (detail?.messages ?? []).filter((m) => (!pitchesOnlyChat ? true : m.kind === "pitch"));
  const pitchVoteMap = new Map((detail?.pitches ?? []).map((p) => [p.id, p]));
  const totalBuildMinutes = (detail?.shipped ?? []).reduce((sum, item) => sum + item.buildMinutes, 0);

  return (
    <CreatorShell
      surface="live"
      register="theater"
      rightSlot={
        detail?.isHost ? (
          <button
            type="button"
            className="cp-btn cp-btn-primary cp-btn-sm"
            onClick={() => setShowHostControls((v) => !v)}
          >
            Host controls
          </button>
        ) : null
      }
    >
      <div className="cp-container">
        {error && <div className="cp-error">{error}</div>}
        {notice && <div className="cp-notice">{notice}</div>}
        {!detail || !stream ? (
          <p className="cp-muted">Loading stream…</p>
        ) : (
          <>
            <div className="cp-header-row">
              <div>
                <div className="cp-row" style={{ marginBottom: 6 }}>
                  <Link to="/live" className="cp-back-link">
                    &larr; Code with Me
                  </Link>
                  <span className={`cp-pill ${stream.status === "live" ? "cp-pill-live" : ""}`}>
                    {stream.status === "live" && <span className="cp-live-dot" aria-hidden="true" />}
                    {stream.status}
                  </span>
                  {typeof detail.viewerCount === "number" && detail.viewerCount > 0 && (
                    <span className="cp-pill">{detail.viewerCount} watching</span>
                  )}
                  <span className="cp-mono cp-muted" style={{ fontSize: 12 }}>
                    {formatElapsed(detail.channel?.liveStartedAt || stream.startedAt, nowMs)} / {stream.dayDurationHours}h session
                  </span>
                </div>
                <h1 className="cp-display cp-display-xl">{stream.title}</h1>
                <p className="cp-muted" style={{ margin: "4px 0 0", fontSize: 13.5 }}>
                  Building <strong>{stream.projectTitle}</strong>: {stream.description}
                </p>
              </div>
              <div className="cp-stack-sm" style={{ alignItems: "flex-end" }}>
                <div className="cp-row">
                  <Link
                    to={`/channel/${encodeURIComponent(detail.host.handle)}`}
                    style={{ fontWeight: 700, color: "var(--cp-ink)", textDecoration: "none" }}
                  >
                    {detail.host.name}
                  </Link>
                  <span className="cp-mono cp-muted" style={{ fontSize: 12 }}>
                    @{detail.host.handle}
                  </span>
                </div>
                <div className="cp-row">
                  <span className="cp-tag">ENGINE {stream.engine}</span>
                  {stream.aiTool && <span className="cp-tag">AI {stream.aiTool}</span>}
                  {stream.artTool && <span className="cp-tag">ART {stream.artTool}</span>}
                </div>
                <CreatorSupportActions
                  creatorHandle={detail.host.handle}
                  creatorName={detail.host.name}
                  targetKind="stream"
                  targetId={stream.slug}
                  isOwner={detail.isHost}
                  signedIn={Boolean(data.session.profileId)}
                  support={detail.support}
                  onUpdated={load}
                  onNotice={setNotice}
                  onError={setError}
                />
              </div>
            </div>

            {detail.isHost && showHostControls && (
              <div className="cp-card cp-card-accent" style={{ marginBottom: 16 }}>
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
                <form className="cp-form-grid" style={{ marginTop: 8 }} onSubmit={handleShip}>
                  <div className="cp-field">
                    <label className="cp-label">Log shipped checkpoint into changelog</label>
                    <input
                      className="cp-input"
                      value={shipSummary}
                      onChange={(e) => setShipSummary(e.target.value)}
                      placeholder={
                        detail.activePitch ? `Default: ${detail.activePitch.body}` : "Describe what you just shipped"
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
              </div>
            )}

            <div className="cp-grid-2">
              {/* Left Stage: Video + NOW BUILDING + Session Checkpoints & Changelog */}
              <div className="cp-stack" ref={playerSectionRef}>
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
                  emptyTitle={
                    stream.status === "ended"
                      ? "Stream ended"
                      : "Waiting for broadcast signal"
                  }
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
                {stream.status === "ended" && stream.replayVideoId && (
                  <div className="cp-row-between">
                    <span className="cp-mono cp-muted" style={{ fontSize: 12 }}>
                      Saved VOD replay available
                    </span>
                    <Link to={`/watch/${encodeURIComponent(stream.replayVideoId)}`} className="cp-btn cp-btn-sm">
                      Open replay watch page
                    </Link>
                  </div>
                )}

                {/* Signal Yellow NOW BUILDING Banner */}
                <section className="cp-now-building" aria-live="polite">
                  <div>
                    <div className="cp-now-building-kicker">
                      ● NOW BUILDING · CHECKPOINT {detail.shipped.length + 1}
                    </div>
                    <h2 className="cp-now-building-title">
                      {detail.activePitch
                        ? detail.activePitch.body
                        : "Waiting for the host to pick the next chat pitch"}
                    </h2>
                  </div>
                  {detail.activePitch && (
                    <div style={{ textAlign: "right" }}>
                      <div className="cp-now-building-kicker">PITCHED BY</div>
                      <div style={{ fontWeight: 800, fontSize: 14 }}>@{detail.activePitch.authorHandle}</div>
                      <div className="cp-mono" style={{ fontSize: 12, opacity: 0.85 }}>
                        {detail.activePitch.voteCount} votes
                      </div>
                    </div>
                  )}
                </section>

                {/* Structured Session Checkpoints & Build Changelog Panel */}
                <section className="cp-card">
                  <div className="cp-card-head">
                    <div>
                      <div className="cp-kicker">SESSION CHECKPOINTS &amp; CHANGELOG</div>
                      <h2 className="cp-display cp-display-md">Built Today</h2>
                    </div>
                    <div className="cp-row">
                      <span className="cp-tag">{detail.shipped.length} checkpoints</span>
                      <span className="cp-tag">{totalBuildMinutes} min logged</span>
                    </div>
                  </div>

                  {(detail.shipped.length > 0 || detail.activePitch) && (
                    <div className="cp-timeline-bar" aria-label="Build checkpoint blocks">
                      {[...detail.shipped].reverse().map((item) => {
                        const offsetLabel = formatVideoOffset(item.videoOffsetSeconds);
                        const canSeek =
                          stream.status === "ended" &&
                          Boolean(stream.replayPlaybackUrl) &&
                          typeof item.videoOffsetSeconds === "number";
                        return canSeek ? (
                          <button
                            key={item.id}
                            type="button"
                            className="cp-timeline-seg"
                            style={{ border: 0, cursor: "pointer" }}
                            title={`Jump replay to ${offsetLabel}: ${item.summary}`}
                            onClick={() => handleJumpToChapter(item.videoOffsetSeconds!)}
                          >
                            #{item.sequence} {offsetLabel}
                          </button>
                        ) : (
                          <div key={item.id} className="cp-timeline-seg" title={item.summary}>
                            #{item.sequence}
                            {offsetLabel ? ` · ${offsetLabel}` : ""}
                          </div>
                        );
                      })}
                      {detail.activePitch && (
                        <div className="cp-timeline-seg is-active" title={detail.activePitch.body}>
                          NOW
                        </div>
                      )}
                    </div>
                  )}

                  {detail.shipped.length === 0 ? (
                    <p className="cp-muted" style={{ margin: "6px 0 0", fontSize: 13 }}>
                      No checkpoints logged yet. Shipped pitches appear here with votes and build time.
                    </p>
                  ) : (
                    <div className="cp-table-wrap">
                      <table className="cp-table">
                        <thead>
                          <tr>
                            <th>Checkpoint</th>
                            <th>Change / Shipped Feature</th>
                            <th>Pitched By</th>
                            <th>Votes</th>
                            <th>Duration</th>
                            <th>{stream.status === "ended" && stream.replayPlaybackUrl ? "Replay" : "Time"}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.shipped.map((item) => {
                            const offsetLabel = formatVideoOffset(item.videoOffsetSeconds);
                            const canSeek =
                              stream.status === "ended" &&
                              Boolean(stream.replayPlaybackUrl) &&
                              typeof item.videoOffsetSeconds === "number";
                            return (
                              <tr key={item.id}>
                                <td className="cp-mono">
                                  <span className="cp-diff-badge">+CP-{String(item.sequence).padStart(2, "0")}</span>
                                </td>
                                <td>
                                  <strong>{item.summary}</strong>
                                </td>
                                <td className="cp-mono cp-muted">@{item.pitchedByHandle}</td>
                                <td className="cp-mono">{item.votes ?? "n/a"}</td>
                                <td className="cp-mono">{item.buildMinutes} min</td>
                                <td className="cp-mono cp-subtle">
                                  {canSeek && offsetLabel ? (
                                    <button
                                      type="button"
                                      className="cp-btn cp-btn-sm cp-btn-ghost"
                                      onClick={() => handleJumpToChapter(item.videoOffsetSeconds!)}
                                    >
                                      ▶ {offsetLabel}
                                    </button>
                                  ) : offsetLabel ? (
                                    offsetLabel
                                  ) : (
                                    new Date(item.shippedAt).toLocaleTimeString("en-US", {
                                      hour: "numeric",
                                      minute: "2-digit",
                                    })
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>

              {/* Right Rail: Tabbed Pitch Board / Live Chat + Inline Linked Micro-Sprint Pledge Card */}
              <div className="cp-stack">
                <section className="cp-card">
                  <div className="cp-tabs" role="tablist" aria-label="Stream interaction panel">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={railTab === "pitches"}
                      className={`cp-tab ${railTab === "pitches" ? "is-active" : ""}`}
                      onClick={() => setRailTab("pitches")}
                    >
                      <span>Pitch Board</span>
                      <span className="cp-mono cp-subtle">({detail.pitches.length})</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={railTab === "chat"}
                      className={`cp-tab ${railTab === "chat" ? "is-active" : ""}`}
                      onClick={() => setRailTab("chat")}
                    >
                      <span>Live Chat</span>
                      <span className="cp-mono cp-subtle">({detail.messages.length})</span>
                    </button>
                  </div>

                  {railTab === "pitches" ? (
                    <div>
                      <div className="cp-row-between" style={{ marginBottom: 10 }}>
                        <span className="cp-kicker">UPVOTE QUEUE</span>
                        <div className="cp-row" style={{ gap: 4 }}>
                          <button
                            type="button"
                            className={`cp-btn cp-btn-sm ${sort === "top" ? "cp-btn-primary" : "cp-btn-ghost"}`}
                            onClick={() => setSort("top")}
                          >
                            Top
                          </button>
                          <button
                            type="button"
                            className={`cp-btn cp-btn-sm ${sort === "new" ? "cp-btn-primary" : "cp-btn-ghost"}`}
                            onClick={() => setSort("new")}
                          >
                            New
                          </button>
                        </div>
                      </div>

                      {data.session.profileId ? (
                        <form onSubmit={handleSubmitPitch} style={{ marginBottom: 14 }}>
                          <label className="cp-label">Pitch a prompt for {detail.host.name} to build</label>
                          <textarea
                            className="cp-textarea"
                            style={{ minHeight: 58 }}
                            maxLength={200}
                            placeholder="A ghost ship that only appears while the beam is on it"
                            value={pitchInput}
                            onChange={(e) => setPitchInput(e.target.value)}
                          />
                          <div className="cp-row-between" style={{ marginTop: 8 }}>
                            <span className="cp-subtle" style={{ fontSize: 11.5 }}>
                              Top vote gets built next
                            </span>
                            <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
                              Pitch it
                            </button>
                          </div>
                        </form>
                      ) : (
                        <p className="cp-muted" style={{ fontSize: 13 }}>
                          Sign in to pitch ideas and upvote the queue.
                        </p>
                      )}

                      <div className="cp-stack-sm">
                        {detail.pitches.length === 0 ? (
                          <p className="cp-subtle" style={{ fontSize: 13, margin: 0 }}>
                            No pitches queued yet. Submit one above or post <code>/pitch</code> in chat.
                          </p>
                        ) : (
                          detail.pitches.map((pitch, idx) => (
                            <div key={pitch.id} className="cp-pitch-row">
                              <button
                                type="button"
                                className={`cp-vote-btn ${pitch.viewerVoted ? "is-voted" : ""}`}
                                onClick={() => handleVote(pitch.id)}
                                disabled={!data.session.profileId}
                                aria-label={`Upvote pitch (${pitch.voteCount} votes)`}
                              >
                                <span>&uarr;</span>
                                <span>{pitch.voteCount}</span>
                              </button>
                              <div className="cp-stack-sm" style={{ gap: 4 }}>
                                <div style={{ fontSize: 13, fontWeight: 600 }}>{pitch.body}</div>
                                <div className="cp-row-between">
                                  <div className="cp-row" style={{ gap: 6 }}>
                                    {idx === 0 && <span className="cp-pill cp-pill-accent">NEXT UP</span>}
                                    <span className="cp-mono cp-subtle" style={{ fontSize: 11.5 }}>
                                      @{pitch.authorHandle}
                                    </span>
                                  </div>
                                  {detail.isHost && (
                                    <button
                                      type="button"
                                      className="cp-btn cp-btn-sm cp-btn-ghost"
                                      onClick={() => handleActivatePitch(pitch.id)}
                                    >
                                      Build now
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="cp-row-between" style={{ marginBottom: 10 }}>
                        <span className="cp-kicker">STREAM FEED</span>
                        <button
                          type="button"
                          className={`cp-btn cp-btn-sm ${pitchesOnlyChat ? "cp-btn-primary" : "cp-btn-ghost"}`}
                          onClick={() => setPitchesOnlyChat((v) => !v)}
                        >
                          Pitches only
                        </button>
                      </div>

                      {stream.pinnedNotice && (
                        <div className="cp-notice" style={{ fontSize: 12.5 }}>
                          <div className="cp-kicker" style={{ marginBottom: 3 }}>
                            PINNED BY HOST
                          </div>
                          {stream.pinnedNotice}
                        </div>
                      )}

                      <div className="cp-chat-feed">
                        {visibleMessages.length === 0 ? (
                          <p className="cp-subtle" style={{ fontSize: 12.5, margin: 0 }}>
                            No chat messages yet.
                          </p>
                        ) : (
                          visibleMessages.map((msg) =>
                            msg.kind === "tip" ? (
                              <div key={msg.id} className="cp-chat-tip-card">
                                <div className="cp-row-between">
                                  <div className="cp-row" style={{ gap: 6 }}>
                                    <span className="cp-pill cp-pill-accent">
                                      TIP {msg.tipAmountCents ? formatMoneyCents(msg.tipAmountCents) : ""}
                                    </span>
                                    <strong>@{msg.authorHandle}</strong>
                                    {msg.authorIsMember && <span className="cp-pill">MEMBER</span>}
                                  </div>
                                </div>
                                <div style={{ marginTop: 5, fontSize: 13 }}>{msg.body}</div>
                              </div>
                            ) : msg.kind === "pitch" ? (
                              <div key={msg.id} className="cp-chat-pitch-card">
                                <div className="cp-row-between">
                                  <span className="cp-pill cp-pill-accent">PITCH</span>
                                  <span className="cp-mono cp-subtle" style={{ fontSize: 11.5 }}>
                                    @{msg.authorHandle}
                                  </span>
                                </div>
                                <div style={{ marginTop: 6, fontSize: 13, fontWeight: 600 }}>{msg.body}</div>
                                {msg.pitchId && pitchVoteMap.has(msg.pitchId) && (
                                  <div style={{ marginTop: 6 }}>
                                    <button
                                      type="button"
                                      className="cp-btn cp-btn-sm cp-btn-ghost"
                                      onClick={() => handleVote(msg.pitchId!)}
                                      disabled={!data.session.profileId}
                                    >
                                      &uarr; {pitchVoteMap.get(msg.pitchId)!.voteCount} votes
                                    </button>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div key={msg.id} className="cp-chat-line">
                                {msg.role === "system" ? (
                                  <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                                    {msg.body}
                                  </span>
                                ) : (
                                  <>
                                    <strong
                                      style={{
                                        color: msg.role === "host" ? "var(--cp-accent-text)" : "var(--cp-ink)",
                                      }}
                                    >
                                      @{msg.authorHandle}
                                    </strong>{" "}
                                    {msg.role === "host" && <span className="cp-pill cp-pill-accent">HOST</span>}{" "}
                                    {msg.authorIsMember && <span className="cp-pill">MEMBER</span>}{" "}
                                    <span className="cp-muted">{msg.body}</span>
                                  </>
                                )}
                              </div>
                            ),
                          )
                        )}
                      </div>

                      {data.session.profileId && (
                        <form onSubmit={handleSendChat} className="cp-row" style={{ marginTop: 12 }}>
                          <input
                            className="cp-input"
                            style={{ flex: 1 }}
                            maxLength={400}
                            placeholder="Say something, or /pitch an idea"
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                          />
                          <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
                            Send
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </section>

                {/* Inline Micro-Sprint Pledge Card (rendered strictly when a real Micro-Sprint links this stream) */}
                {linkedSprint && (
                  <aside className="cp-inline-sprint" aria-label="Linked Micro-Sprint pledge card">
                    <div className="cp-row-between" style={{ marginBottom: 6 }}>
                      <span className="cp-kicker">LINKED MICRO-SPRINT</span>
                      <span className="cp-mono cp-subtle" style={{ fontSize: 11.5 }}>
                        Day {linkedSprint.currentDay} of {linkedSprint.sprint.durationDays}
                      </span>
                    </div>
                    <h3 className="cp-display cp-display-md">{linkedSprint.sprint.title}</h3>
                    <p className="cp-muted" style={{ fontSize: 12.5, margin: "4px 0 10px" }}>
                      {linkedSprint.sprint.tagline}
                    </p>

                    {linkedSprint.sprint.goalCents > 0 && (
                      <>
                        <div className="cp-row-between" style={{ fontSize: 12.5 }}>
                          <strong>{formatMoneyCents(linkedSprint.sprint.raisedCents)}</strong>
                          <span className="cp-mono" style={{ color: "var(--cp-accent-text)", fontWeight: 700 }}>
                            {Math.min(
                              100,
                              Math.round((linkedSprint.sprint.raisedCents / linkedSprint.sprint.goalCents) * 100),
                            )}
                            % of {formatMoneyCents(linkedSprint.sprint.goalCents)}
                          </span>
                        </div>
                        <div className="cp-progress-track">
                          <div
                            className="cp-progress-fill"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.round((linkedSprint.sprint.raisedCents / linkedSprint.sprint.goalCents) * 100),
                              )}%`,
                            }}
                          />
                        </div>
                      </>
                    )}

                    <div className="cp-mono cp-subtle" style={{ fontSize: 11.5, marginBottom: 10 }}>
                      {linkedSprint.sprint.backerCount.toLocaleString("en-US")} backers
                    </div>

                    {sprintNotice && (
                      <div className="cp-notice" style={{ fontSize: 12, padding: "7px 10px" }}>
                        {sprintNotice}
                      </div>
                    )}

                    {linkedSprint.isBacker ? (
                      <div className="cp-pill cp-pill-success" style={{ width: "100%", justifyContent: "center", padding: "7px 10px" }}>
                        ✓ Backed · Daily votes open
                      </div>
                    ) : (
                      <div className="cp-stack-sm">
                        <div className="cp-row" style={{ gap: 6 }}>
                          {linkedSprint.sprint.pledgeTiersCents.map((tier) => (
                            <button
                              key={tier}
                              type="button"
                              className={`cp-btn cp-btn-sm ${sprintTier === tier ? "cp-btn-primary" : ""}`}
                              onClick={() => setSprintTier(tier)}
                            >
                              {tier === 0 ? "$0 RSVP" : formatMoneyCents(tier)}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          className="cp-btn cp-btn-primary cp-btn-sm"
                          style={{ width: "100%" }}
                          disabled={!data.session.profileId}
                          onClick={handleBackLinkedSprint}
                        >
                          {sprintTier === 0
                            ? "Join sprint RSVP"
                            : `Back sprint for ${formatMoneyCents(sprintTier)}`}
                        </button>
                      </div>
                    )}

                    <div style={{ marginTop: 10, paddingTop: 8, borderTop: "1px solid var(--cp-border)" }}>
                      <Link to={`/sprints/${encodeURIComponent(linkedSprint.sprint.slug)}`} className="cp-link-accent">
                        Open full sprint page &rarr;
                      </Link>
                    </div>
                  </aside>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </CreatorShell>
  );
}
