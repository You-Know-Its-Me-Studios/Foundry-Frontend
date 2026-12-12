import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { CreatorShell, useClockTick } from "./CreatorShell";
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

function formatElapsed(startedAt: string | null, nowMs: number): string {
  if (!startedAt) return "0:00:00";
  const sec = Math.max(0, Math.floor((nowMs - Date.parse(startedAt)) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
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
    slug: "",
    title: "Vicariously Code With Me",
    projectTitle: "",
    description: "",
    engine: "Godot 4",
    aiTool: "Claude Code",
    artTool: "Aseprite",
    streamEmbedUrl: "",
    dayDurationHours: "12",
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
    setSubmitting(true);
    try {
      const res = await createCreatorStream({
        slug: form.slug,
        title: form.title,
        projectTitle: form.projectTitle,
        description: form.description,
        engine: form.engine,
        aiTool: form.aiTool,
        artTool: form.artTool,
        streamEmbedUrl: form.streamEmbedUrl.trim() || null,
        dayDurationHours: Number(form.dayDurationHours) || 12,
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
          <button type="button" className="cp-btn cp-btn-amber cp-btn-sm" onClick={() => setShowCreate((v) => !v)}>
            {showCreate ? "Close form" : "Go live"}
          </button>
        ) : null
      }
    >
      <div className="cp-container">
        <div className="cp-header-row">
          <div>
            <div className="cp-kicker">CREATOR LIVE STREAMS</div>
            <h1 className="cp-display cp-display-xl">Vicariously Code With Me</h1>
            <p className="cp-muted" style={{ margin: "8px 0 0", maxWidth: 640 }}>
              Creators build whatever they want on whatever engine and AI tools they choose while viewers pitch ideas
              into a live upvote queue.
            </p>
          </div>
          {data.session.profileId && (
            <button type="button" className="cp-btn cp-btn-amber" onClick={() => setShowCreate((v) => !v)}>
              {showCreate ? "Cancel" : "Start a build stream"}
            </button>
          )}
        </div>

        {error && <div className="cp-error">{error}</div>}

        {showCreate && (
          <form className="cp-card cp-card-accent" style={{ marginBottom: 24 }} onSubmit={handleCreate}>
            <h2 className="cp-display cp-display-md" style={{ marginBottom: 14 }}>
              Launch a Creator Stream
            </h2>
            <div className="cp-form-grid">
              <div className="cp-field">
                <label className="cp-label">URL slug</label>
                <input
                  className="cp-input"
                  required
                  placeholder="lantern-rock-day1"
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Stream headline</label>
                <input
                  className="cp-input"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Game / project being built</label>
                <input
                  className="cp-input"
                  required
                  placeholder="Lantern Rock"
                  value={form.projectTitle}
                  onChange={(e) => setForm({ ...form, projectTitle: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Engine</label>
                <input
                  className="cp-input"
                  required
                  placeholder="Godot 4, Unreal 5, Unity, Custom C++"
                  value={form.engine}
                  onChange={(e) => setForm({ ...form, engine: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">AI stack (BYO)</label>
                <input
                  className="cp-input"
                  placeholder="Claude Code, Cursor, None"
                  value={form.aiTool}
                  onChange={(e) => setForm({ ...form, aiTool: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Art / audio tool (optional)</label>
                <input
                  className="cp-input"
                  placeholder="Aseprite, Blender, FMOD"
                  value={form.artTool}
                  onChange={(e) => setForm({ ...form, artTool: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Stream embed URL (optional Twitch/YouTube/Cloudflare Stream HTTPS)</label>
                <input
                  className="cp-input"
                  placeholder="https://player.twitch.tv/?channel=...&parent=joinfoundry.xyz"
                  value={form.streamEmbedUrl}
                  onChange={(e) => setForm({ ...form, streamEmbedUrl: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Build-day length (hours)</label>
                <input
                  className="cp-input"
                  type="number"
                  min={1}
                  max={24}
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
                placeholder="Building a lighthouse-keeper game in one day from chat prompts."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="cp-row">
              <button type="submit" className="cp-btn cp-btn-amber" disabled={submitting}>
                {submitting ? "Launching…" : "Go live now"}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <p className="cp-muted">Loading creator streams…</p>
        ) : streams.length === 0 ? (
          <div className="cp-card">
            <h2 className="cp-display cp-display-md">No creator streams yet</h2>
            <p className="cp-muted" style={{ marginTop: 6 }}>
              Start the first live build-day session to open the prompt suggestion queue and built-today timeline.
            </p>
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
                  <p className="cp-muted" style={{ margin: 0, fontSize: 13.5 }}>
                    {s.description}
                  </p>
                  <div className="cp-row">
                    <span className="cp-tag">ENGINE {s.engine}</span>
                    {s.aiTool && <span className="cp-tag">AI {s.aiTool}</span>}
                    {s.artTool && <span className="cp-tag">ART {s.artTool}</span>}
                  </div>
                </div>
                <div className="cp-row-between" style={{ paddingTop: 10, borderTop: "1px solid var(--cp-border)" }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>@{s.host.handle}</span>
                  <span style={{ color: "var(--cp-amber)", fontWeight: 700, fontSize: 13 }}>Watch & pitch &rarr;</span>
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
  const [sort, setSort] = useState<"top" | "new">("top");
  const [pitchesOnlyChat, setPitchesOnlyChat] = useState(false);
  const [pitchInput, setPitchInput] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [shipSummary, setShipSummary] = useState("");
  const [embedDraft, setEmbedDraft] = useState("");
  const [showHostControls, setShowHostControls] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!slug) return;
    getCreatorStream(slug, sort)
      .then((res) => {
        setDetail(res);
        setEmbedDraft(res.stream.streamEmbedUrl ?? "");
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load stream."));
  }, [slug, sort]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!slug) return;
    return subscribeCreatorEvents(`/creator-platform/streams/${encodeURIComponent(slug)}/events`, load);
  }, [slug, load]);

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

  async function handleUpdateHostSettings(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await updateCreatorStream(slug, { streamEmbedUrl: embedDraft.trim() || null });
      setShowHostControls(false);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update stream settings.");
    }
  }

  async function handleToggleStatus() {
    if (!detail) return;
    const nextStatus = detail.stream.status === "live" ? "ended" : "live";
    setError(null);
    try {
      await updateCreatorStream(slug, { status: nextStatus });
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not change stream status.");
    }
  }

  const stream = detail?.stream;
  const visibleMessages = (detail?.messages ?? []).filter((m) => (!pitchesOnlyChat ? true : m.kind === "pitch"));
  const pitchVoteMap = new Map((detail?.pitches ?? []).map((p) => [p.id, p]));

  return (
    <CreatorShell
      surface="live"
      register="theater"
      rightSlot={
        detail?.isHost ? (
          <button
            type="button"
            className="cp-btn cp-btn-amber cp-btn-sm"
            onClick={() => setShowHostControls((v) => !v)}
          >
            Host controls
          </button>
        ) : null
      }
    >
      <div className="cp-container">
        {error && <div className="cp-error">{error}</div>}
        {!detail || !stream ? (
          <p className="cp-muted">Loading stream…</p>
        ) : (
          <>
            <div className="cp-header-row">
              <div>
                <div className="cp-row" style={{ marginBottom: 6 }}>
                  <Link to="/live" className="cp-kicker" style={{ textDecoration: "none" }}>
                    &larr; All Streams
                  </Link>
                  <span className={`cp-pill ${stream.status === "live" ? "cp-pill-live" : ""}`}>
                    {stream.status === "live" && <span className="cp-live-dot" aria-hidden="true" />}
                    {stream.status}
                  </span>
                  <span className="cp-mono cp-muted" style={{ fontSize: 12 }}>
                    {formatElapsed(stream.startedAt, nowMs)} of a {stream.dayDurationHours}-hour day
                  </span>
                </div>
                <h1 className="cp-display cp-display-xl">{stream.title}</h1>
                <p className="cp-muted" style={{ margin: "6px 0 0" }}>
                  Building <strong>{stream.projectTitle}</strong>: {stream.description}
                </p>
              </div>
              <div className="cp-stack-sm" style={{ alignItems: "flex-end" }}>
                <div className="cp-row">
                  <strong>{detail.host.name}</strong>
                  <span className="cp-mono cp-muted" style={{ fontSize: 12 }}>
                    @{detail.host.handle}
                  </span>
                </div>
                <div className="cp-row">
                  <span className="cp-tag">ENGINE {stream.engine}</span>
                  {stream.aiTool && <span className="cp-tag">AI {stream.aiTool}</span>}
                  {stream.artTool && <span className="cp-tag">ART {stream.artTool}</span>}
                </div>
              </div>
            </div>

            {detail.isHost && showHostControls && (
              <div className="cp-card cp-card-accent" style={{ marginBottom: 18 }}>
                <div className="cp-row-between" style={{ marginBottom: 12 }}>
                  <h2 className="cp-display cp-display-md">Host Controls</h2>
                  <button type="button" className="cp-btn cp-btn-sm" onClick={handleToggleStatus}>
                    {stream.status === "live" ? "End stream" : "Reopen live"}
                  </button>
                </div>
                <form className="cp-form-grid" onSubmit={handleUpdateHostSettings}>
                  <div className="cp-field">
                    <label className="cp-label">Video embed URL (Twitch, YouTube, Kick, Cloudflare Stream)</label>
                    <input
                      className="cp-input"
                      value={embedDraft}
                      onChange={(e) => setEmbedDraft(e.target.value)}
                      placeholder="https://player.twitch.tv/?channel=..."
                    />
                  </div>
                  <div className="cp-field" style={{ display: "flex", alignItems: "flex-end" }}>
                    <button type="submit" className="cp-btn cp-btn-amber">
                      Save embed URL
                    </button>
                  </div>
                </form>
                <form className="cp-form-grid" style={{ marginTop: 8 }} onSubmit={handleShip}>
                  <div className="cp-field">
                    <label className="cp-label">Log shipped feature into Built Today</label>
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
              </div>
            )}

            <div className="cp-grid-2">
              {/* Left Stage: Video + NOW BUILDING + BUILT TODAY */}
              <div className="cp-stack">
                <div className="cp-video-frame">
                  {stream.streamEmbedUrl ? (
                    <iframe
                      src={stream.streamEmbedUrl}
                      title={`${stream.projectTitle} live stream`}
                      allow="autoplay; fullscreen; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <div className="cp-video-placeholder">
                      <span className="cp-pill cp-pill-live">
                        <span className="cp-live-dot" aria-hidden="true" />
                        BYO Video Feed Slot
                      </span>
                      <h2 className="cp-display cp-display-md">{stream.projectTitle}</h2>
                      <p className="cp-muted" style={{ maxWidth: 460, margin: 0, fontSize: 13.5 }}>
                        No external stream embed URL is attached yet. The host can connect a Twitch, YouTube, Kick, or
                        Cloudflare Stream embed from Host Controls while running the live prompt queue and chat right here.
                      </p>
                    </div>
                  )}
                </div>

                {/* Bold Amber NOW BUILDING Banner */}
                <section className="cp-now-building" aria-live="polite">
                  <div>
                    <div className="cp-kicker" style={{ color: "#3d300c" }}>
                      ● NOW BUILDING · BUILD {detail.shipped.length + 1}
                    </div>
                    <h2 className="cp-now-building-title">
                      {detail.activePitch
                        ? detail.activePitch.body
                        : "Waiting for the host to pick the next chat pitch"}
                    </h2>
                  </div>
                  {detail.activePitch && (
                    <div style={{ textAlign: "right" }}>
                      <div className="cp-kicker" style={{ color: "#3d300c" }}>
                        PITCHED BY
                      </div>
                      <div style={{ fontWeight: 800, fontSize: 15 }}>@{detail.activePitch.authorHandle}</div>
                      <div className="cp-mono" style={{ fontSize: 12, opacity: 0.8 }}>
                        {detail.activePitch.voteCount} votes
                      </div>
                    </div>
                  )}
                </section>

                {/* BUILT TODAY Timeline + Table */}
                <section className="cp-card">
                  <div className="cp-row-between">
                    <h2 className="cp-display cp-display-md">BUILT TODAY</h2>
                    <span className="cp-mono cp-muted" style={{ fontSize: 12 }}>
                      {detail.shipped.length} shipped · {formatElapsed(stream.startedAt, nowMs)} into a{" "}
                      {stream.dayDurationHours}-hour day
                    </span>
                  </div>

                  {(detail.shipped.length > 0 || detail.activePitch) && (
                    <div className="cp-timeline-bar" aria-label="Build timeline blocks">
                      {[...detail.shipped].reverse().map((item) => (
                        <div key={item.id} className="cp-timeline-seg" title={item.summary}>
                          {item.sequence}
                        </div>
                      ))}
                      {detail.activePitch && (
                        <div className="cp-timeline-seg is-active" title={detail.activePitch.body}>
                          NOW
                        </div>
                      )}
                    </div>
                  )}

                  {detail.shipped.length === 0 ? (
                    <p className="cp-muted" style={{ margin: "12px 0 0", fontSize: 13.5 }}>
                      Nothing shipped yet today. Once the host marks a feature built, it logs here with credit to who
                      pitched it and how long it took.
                    </p>
                  ) : (
                    <table className="cp-table">
                      <thead>
                        <tr>
                          <th>No.</th>
                          <th>What got built</th>
                          <th>Pitched by</th>
                          <th>Votes</th>
                          <th>Build time</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.shipped.map((item) => (
                          <tr key={item.id}>
                            <td className="cp-mono">{item.sequence}</td>
                            <td>
                              <strong>{item.summary}</strong>
                            </td>
                            <td className="cp-mono cp-muted">@{item.pitchedByHandle}</td>
                            <td className="cp-mono">{item.votes ?? "n/a"}</td>
                            <td className="cp-mono">{item.buildMinutes} min</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </section>
              </div>

              {/* Right Rail: Prompt Queue + Live Chat */}
              <div className="cp-stack">
                <section className="cp-card">
                  <div className="cp-row-between" style={{ marginBottom: 12 }}>
                    <div>
                      <h2 className="cp-display cp-display-md">PROMPT QUEUE</h2>
                      <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                        {detail.pitches.length} pitches
                      </span>
                    </div>
                    <div className="cp-row">
                      <button
                        type="button"
                        className={`cp-btn cp-btn-sm ${sort === "top" ? "cp-btn-amber" : "cp-btn-ghost"}`}
                        onClick={() => setSort("top")}
                      >
                        Top
                      </button>
                      <button
                        type="button"
                        className={`cp-btn cp-btn-sm ${sort === "new" ? "cp-btn-amber" : "cp-btn-ghost"}`}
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
                        style={{ minHeight: 62 }}
                        maxLength={200}
                        placeholder="A ghost ship that only appears while the beam is on it"
                        value={pitchInput}
                        onChange={(e) => setPitchInput(e.target.value)}
                      />
                      <div className="cp-row-between" style={{ marginTop: 8 }}>
                        <span className="cp-subtle" style={{ fontSize: 12 }}>
                          Top vote gets built next
                        </span>
                        <button type="submit" className="cp-btn cp-btn-amber cp-btn-sm">
                          PITCH IT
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
                      <p className="cp-subtle" style={{ fontSize: 13 }}>
                        No queued pitches yet. Drop the first idea above or use <code>/pitch</code> in chat.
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
                            <div style={{ fontSize: 13.5, fontWeight: 600 }}>{pitch.body}</div>
                            <div className="cp-row-between">
                              <div className="cp-row" style={{ gap: 6 }}>
                                {idx === 0 && <span className="cp-pill cp-pill-amber">NEXT UP</span>}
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
                </section>

                <section className="cp-card">
                  <div className="cp-row-between" style={{ marginBottom: 10 }}>
                    <h2 className="cp-display cp-display-md">CHAT</h2>
                    <button
                      type="button"
                      className={`cp-btn cp-btn-sm ${pitchesOnlyChat ? "cp-btn-amber" : "cp-btn-ghost"}`}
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
                    {visibleMessages.map((msg) =>
                      msg.kind === "pitch" ? (
                        <div key={msg.id} className="cp-chat-pitch-card">
                          <div className="cp-row-between">
                            <span className="cp-pill cp-pill-amber">PITCH</span>
                            <span className="cp-mono cp-subtle" style={{ fontSize: 11.5 }}>
                              @{msg.authorHandle}
                            </span>
                          </div>
                          <div style={{ marginTop: 6, fontSize: 13.5, fontWeight: 600 }}>{msg.body}</div>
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
                              <strong style={{ color: msg.role === "host" ? "var(--cp-amber)" : "var(--cp-ink)" }}>
                                @{msg.authorHandle}
                              </strong>{" "}
                              {msg.role === "host" && <span className="cp-pill cp-pill-amber">HOST</span>}{" "}
                              <span className="cp-muted">{msg.body}</span>
                            </>
                          )}
                        </div>
                      ),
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
                </section>
              </div>
            </div>
          </>
        )}
      </div>
    </CreatorShell>
  );
}
