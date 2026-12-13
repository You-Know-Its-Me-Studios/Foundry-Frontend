import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { CreatorShell, formatCountdownParts, formatMoneyCents, useClockTick } from "./CreatorShell";
import { FoundryVideoPlayer } from "../video/FoundryVideoPlayer";
import { getVideoStudioState, type CreatorVideoItem } from "../video/api";
import {
  claimBuildTogetherTurn,
  createBuildTogetherRoom,
  getBuildTogetherRoom,
  getBuildTogetherSnapshot,
  listBuildTogetherRooms,
  publishBuildTogetherRevision,
  submitBuildTogetherPrompt,
  subscribeCreatorEvents,
  updateBuildTogetherRoom,
  type BuildTogetherBuildSummary,
  type BuildTogetherRoom,
  type BuildTogetherRoomDetail,
} from "./api";

export function BuildTogetherDirectoryPage() {
  const { data } = useApp();
  const navigate = useNavigate();
  const [rooms, setRooms] = useState<BuildTogetherRoom[]>([]);
  const [modelMeta, setModelMeta] = useState<{ ready: boolean; name: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    description: "",
    turnDurationSeconds: "",
    promptCostCredits: "",
    starterIdeas: "",
  });

  useEffect(() => {
    listBuildTogetherRooms()
      .then((res) => {
        setRooms(res.items);
        setModelMeta({ ready: res.modelReady, name: res.modelName });
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load rooms."))
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await createBuildTogetherRoom({
        title: form.title,
        description: form.description,
        turnDurationSeconds: Number(form.turnDurationSeconds) || 30,
        promptCostCredits: Number(form.promptCostCredits) || 1,
        starterIdeas: form.starterIdeas
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 6),
      });
      navigate(`/build-together/${encodeURIComponent(res.room.slug)}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create room.");
    }
  }

  return (
    <CreatorShell
      surface="build-together"
      register="theater"
      rightSlot={
        data.session.profileId ? (
          <button type="button" className="cp-btn cp-btn-primary cp-btn-sm" onClick={() => setShowCreate((v) => !v)}>
            {showCreate ? "Close" : "New room"}
          </button>
        ) : null
      }
    >
      <div className="cp-container">
        <div className="cp-header-row">
          <div>
            <h1 className="cp-display cp-display-xl">Build Together</h1>
          </div>
          {modelMeta && (
            <span className={`cp-pill ${modelMeta.ready ? "cp-pill-success" : "cp-pill-accent"}`}>
              {modelMeta.ready ? `Model live: ${modelMeta.name}` : `Model slot: ${modelMeta.name}`}
            </span>
          )}
        </div>

        {error && <div className="cp-error">{error}</div>}

        {showCreate && (
          <form className="cp-card cp-card-accent" style={{ marginBottom: 20 }} onSubmit={handleCreate}>
            <h2 className="cp-display cp-display-md" style={{ marginBottom: 12 }}>
              Create a Build Together Room
            </h2>
            <div className="cp-form-grid">
              <div className="cp-field">
                <label className="cp-label">Title</label>
                <input
                  className="cp-input"
                  required
                  placeholder="Enter a room name"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Turn timer (seconds)</label>
                <input
                  className="cp-input"
                  type="number"
                  min={15}
                  max={120}
                  placeholder="15 to 120"
                  value={form.turnDurationSeconds}
                  onChange={(e) => setForm({ ...form, turnDurationSeconds: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Credits per prompt</label>
                <input
                  className="cp-input"
                  type="number"
                  min={1}
                  max={20}
                  placeholder="1 to 20"
                  value={form.promptCostCredits}
                  onChange={(e) => setForm({ ...form, promptCostCredits: e.target.value })}
                />
              </div>
            </div>
            <div className="cp-field">
              <label className="cp-label">Description</label>
              <input
                className="cp-input"
                required
                placeholder="Briefly describe the game premise or rules"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="cp-field">
              <label className="cp-label">Starter prompt ideas (optional, comma separated)</label>
              <input
                className="cp-input"
                placeholder="Optional prompt suggestions separated by commas"
                value={form.starterIdeas}
                onChange={(e) => setForm({ ...form, starterIdeas: e.target.value })}
              />
            </div>
            <button type="submit" className="cp-btn cp-btn-primary">
              Open Build Together room
            </button>
          </form>
        )}

        {loading ? (
          <p className="cp-muted">Loading rooms…</p>
        ) : rooms.length === 0 ? (
          <div className="cp-empty-row">
            <span className="cp-muted" style={{ fontSize: 13 }}>
              No Build Together rooms are open right now.
            </span>
            {data.session.profileId ? (
              <button type="button" className="cp-btn cp-btn-primary cp-btn-sm" onClick={() => setShowCreate(true)}>
                New room
              </button>
            ) : (
              <Link to="/sign-in" className="cp-btn cp-btn-sm">
                Sign in to create a room
              </Link>
            )}
          </div>
        ) : (
          <div className="cp-grid-cards">
            {rooms.map((room) => {
              const roomLive = (room.status === "open" || room.status === "building") && room.currentBuildNumber > 0;
              return (
              <Link
                key={room.id}
                to={`/build-together/${encodeURIComponent(room.slug)}`}
                className="cp-card cp-pillar-card"
              >
                <div className="cp-stack-sm">
                  <div className="cp-row-between">
                    <span className={`cp-pill ${roomLive ? "cp-pill-live" : ""}`}>
                      {roomLive && <span className="cp-live-dot" aria-hidden="true" />}
                      BUILD {String(room.currentBuildNumber).padStart(4, "0")}
                    </span>
                    <span className="cp-mono cp-muted" style={{ fontSize: 12 }}>
                      {room.promptCostCredits} credit / prompt
                    </span>
                  </div>
                  <h2 className="cp-display cp-display-md">{room.title}</h2>
                  <p className="cp-muted" style={{ margin: 0, fontSize: 13 }}>
                    {room.description}
                  </p>
                </div>
                <div className="cp-row-between" style={{ paddingTop: 10, borderTop: "1px solid var(--cp-border)" }}>
                  <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                    {room.activeTurn ? `Turn: @${room.activeTurn.handle}` : "Turn open"}
                  </span>
                  <span className="cp-link-accent">Play &amp; prompt &rarr;</span>
                </div>
              </Link>
              );
            })}
          </div>
        )}
      </div>
    </CreatorShell>
  );
}

export function BuildTogetherDetailPage() {
  const { slug = "" } = useParams();
  const { data } = useApp();
  const nowMs = useClockTick(500);
  const [detail, setDetail] = useState<BuildTogetherRoomDetail | null>(null);
  const [selectedSnapshot, setSelectedSnapshot] = useState<BuildTogetherBuildSummary | null>(null);
  const [frameKey, setFrameKey] = useState(0);
  const [promptText, setPromptText] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showPublishDrawer, setShowPublishDrawer] = useState(false);
  const [publishForm, setPublishForm] = useState({ prompt: "", summary: "", htmlDocument: "" });
  const [studioVideos, setStudioVideos] = useState<CreatorVideoItem[]>([]);
  const [selectedVideoId, setSelectedVideoId] = useState("");
  const [savingVideo, setSavingVideo] = useState(false);

  const load = useCallback(() => {
    if (!slug) return;
    getBuildTogetherRoom(slug)
      .then((res) => {
        setDetail(res);
        setSelectedVideoId(res.room.videoId ?? "");
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load Build Together room."));
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!detail?.isOwner || !showPublishDrawer || typeof getVideoStudioState !== "function") return;
    getVideoStudioState()
      .then((res) =>
        setStudioVideos(
          (res.videos || []).filter((v) => v.status !== "removed" && v.visibility !== "private"),
        ),
      )
      .catch(() => undefined);
  }, [detail?.isOwner, showPublishDrawer]);

  async function handleSaveRoomVideo(e: React.FormEvent) {
    e.preventDefault();
    setSavingVideo(true);
    setError(null);
    setNotice(null);
    try {
      await updateBuildTogetherRoom(slug, { videoId: selectedVideoId || null });
      setNotice(selectedVideoId ? "Video attached to room." : "Detached room video.");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update room video.");
    } finally {
      setSavingVideo(false);
    }
  }

  useEffect(() => {
    if (!slug) return;
    return subscribeCreatorEvents(`/creator-platform/build-together/${encodeURIComponent(slug)}/events`, load);
  }, [slug, load]);

  async function handleClaimTurn() {
    setError(null);
    setNotice(null);
    try {
      await claimBuildTogetherTurn(slug);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not claim turn.");
    }
  }

  async function handleSubmitPrompt(e: React.FormEvent) {
    e.preventDefault();
    if (!promptText.trim()) return;
    setError(null);
    setNotice(null);
    try {
      const res = await submitBuildTogetherPrompt(slug, promptText.trim());
      setPromptText("");
      if (res.message) setNotice(res.message);
      setSelectedSnapshot(null);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not submit prompt.");
    }
  }

  async function handleInspectBuild(buildNumber: number) {
    setError(null);
    try {
      const res = await getBuildTogetherSnapshot(slug, buildNumber);
      setSelectedSnapshot(res.build);
      setFrameKey((k) => k + 1);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load build snapshot.");
    }
  }

  async function handlePublishRevision(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await publishBuildTogetherRevision(slug, {
        prompt: publishForm.prompt,
        summary: publishForm.summary,
        htmlDocument: publishForm.htmlDocument,
      });
      setPublishForm({ prompt: "", summary: "", htmlDocument: "" });
      setShowPublishDrawer(false);
      setSelectedSnapshot(null);
      setFrameKey((k) => k + 1);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not publish build revision.");
    }
  }

  const room = detail?.room;
  const activeTurn = room?.activeTurn && Date.parse(room.activeTurn.expiresAt) > nowMs ? room.activeTurn : null;
  const isViewerTurn = Boolean(activeTurn && activeTurn.profileId === data.session.profileId);
  const turnCountdown = formatCountdownParts(activeTurn?.expiresAt ?? null, nowMs);
  const shownBuild = selectedSnapshot ?? detail?.liveBuild ?? null;
  const hasPlayableFrame = Boolean(shownBuild?.htmlDocument || shownBuild?.glintBuildUrl);

  return (
    <CreatorShell
      surface="build-together"
      register="theater"
      rightSlot={
        detail?.viewerCredits ? (
          <span className="cp-tag">
            ◆ {detail.viewerCredits.complimentary ? "Complimentary" : `${detail.viewerCredits.balanceCredits} credits`}
          </span>
        ) : null
      }
    >
      <div className="cp-container">
        {error && <div className="cp-error">{error}</div>}
        {notice && <div className="cp-notice">{notice}</div>}

        {!detail || !room ? (
          <p className="cp-muted">Loading Build Together…</p>
        ) : (
          <>
            <div className="cp-header-row">
              <div>
                <Link to="/build-together" className="cp-back-link">
                  &larr; All Build Together Rooms
                </Link>
                <h1 className="cp-display cp-display-xl" style={{ marginTop: 4 }}>
                  {room.title}
                </h1>
                <p className="cp-muted" style={{ margin: "4px 0 0", fontSize: 13.5 }}>
                  {room.description}
                </p>
              </div>
              <div className="cp-row">
                <span className={`cp-pill ${detail.modelReady ? "cp-pill-success" : "cp-pill-accent"}`}>
                  {detail.modelName}
                </span>
                {detail.isOwner && (
                  <button
                    type="button"
                    className="cp-btn cp-btn-sm"
                    onClick={() => setShowPublishDrawer((v) => !v)}
                  >
                    {showPublishDrawer ? "Close publisher" : "Publish Glint build snapshot"}
                  </button>
                )}
              </div>
            </div>

            {/* Build Progress Pipeline Strip */}
            <div className="cp-pipeline-strip" role="region" aria-label="Build progress pipeline">
              <div className={`cp-pipeline-step ${activeTurn ? "is-done" : "is-active"}`}>
                <span className="cp-kicker">01 · TURN QUEUE</span>
                <strong style={{ fontSize: 13 }}>
                  {activeTurn ? `@${activeTurn.handle} (${turnCountdown.mmss})` : "Turn open"}
                </strong>
                <span className="cp-subtle cp-mono" style={{ fontSize: 11 }}>
                  {room.turnDurationSeconds}s timer
                </span>
              </div>
              <div className={`cp-pipeline-step ${isViewerTurn ? "is-active" : activeTurn ? "is-active" : ""}`}>
                <span className="cp-kicker">02 · PROMPT INPUT</span>
                <strong style={{ fontSize: 13 }}>
                  {isViewerTurn ? "Your turn active" : activeTurn ? "Authoring prompt" : "Awaiting prompt"}
                </strong>
                <span className="cp-subtle cp-mono" style={{ fontSize: 11 }}>
                  {room.promptCostCredits} credit · max 140 chars
                </span>
              </div>
              <div className={`cp-pipeline-step ${room.status === "building" ? "is-active" : detail.modelReady ? "is-done" : ""}`}>
                <span className="cp-kicker">03 · GLINT BUILD</span>
                <strong style={{ fontSize: 13 }}>
                  {room.status === "building"
                    ? "Compiling revision"
                    : detail.modelReady
                      ? "Pipeline ready"
                      : "Model slot pending"}
                </strong>
                <span className="cp-subtle cp-mono" style={{ fontSize: 11 }}>
                  {detail.modelName}
                </span>
              </div>
              <div className={`cp-pipeline-step ${hasPlayableFrame ? "is-done" : ""}`}>
                <span className="cp-kicker">04 · LIVE PLAYABLE</span>
                <strong className="cp-mono" style={{ fontSize: 13 }}>
                  BUILD {String(shownBuild?.buildNumber ?? room.currentBuildNumber).padStart(4, "0")}
                </strong>
                <span className="cp-subtle cp-mono" style={{ fontSize: 11 }}>
                  {selectedSnapshot ? "Viewing snapshot" : hasPlayableFrame ? "Sandboxed iframe live" : "Awaiting B0001"}
                </span>
              </div>
            </div>

            {detail.isOwner && showPublishDrawer && (
              <div className="cp-stack" style={{ marginBottom: 16 }}>
                <form className="cp-card" onSubmit={handleSaveRoomVideo}>
                  <h2 className="cp-display cp-display-md" style={{ marginBottom: 8 }}>
                    Attach Room Devlog / Replay Video
                  </h2>
                  <div className="cp-row" style={{ alignItems: "flex-end", gap: 10, flexWrap: "wrap" }}>
                    <div className="cp-field" style={{ flex: "1 1 260px", margin: 0 }}>
                      <label className="cp-label">Foundry channel video (optional)</label>
                      <select
                        className="cp-select"
                        value={selectedVideoId}
                        onChange={(e) => setSelectedVideoId(e.target.value)}
                      >
                        <option value="">No attached video</option>
                        {studioVideos.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.title} ({v.status})
                          </option>
                        ))}
                      </select>
                    </div>
                    <button type="submit" className="cp-btn cp-btn-primary" disabled={savingVideo}>
                      {savingVideo ? "Saving..." : "Save room video"}
                    </button>
                  </div>
                </form>

                <form className="cp-card cp-card-accent" onSubmit={handlePublishRevision}>
                <h2 className="cp-display cp-display-md" style={{ marginBottom: 10 }}>
                  Publish Sandboxed Glint SDK Build Snapshot
                </h2>
                <p className="cp-muted" style={{ fontSize: 13, marginTop: 0 }}>
                  Runs inside a strictly sandboxed iframe (<code>sandbox=&quot;allow-scripts&quot;</code>, strict CSP, no
                  origin cookies or external network access).
                </p>
                <div className="cp-form-grid">
                  <div className="cp-field">
                    <label className="cp-label">Prompt label</label>
                    <input
                      className="cp-input"
                      required
                      placeholder="low gravity. everything floats a little"
                      value={publishForm.prompt}
                      onChange={(e) => setPublishForm({ ...publishForm, prompt: e.target.value })}
                    />
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Change summary</label>
                    <input
                      className="cp-input"
                      required
                      placeholder="Cut gravity to 0.4x and gave the world slow drift."
                      value={publishForm.summary}
                      onChange={(e) => setPublishForm({ ...publishForm, summary: e.target.value })}
                    />
                  </div>
                </div>
                <div className="cp-field">
                  <label className="cp-label">Self-contained HTML5 / Glint SDK document</label>
                  <textarea
                    className="cp-textarea cp-mono"
                    style={{ minHeight: 130, fontSize: 12 }}
                    required
                    placeholder="<!doctype html><html><body><canvas id='c'></canvas><script>...</script></body></html>"
                    value={publishForm.htmlDocument}
                    onChange={(e) => setPublishForm({ ...publishForm, htmlDocument: e.target.value })}
                  />
                </div>
                <button type="submit" className="cp-btn cp-btn-primary">
                  Make build live
                </button>
              </form>
              </div>
            )}

            <div className="cp-grid-2">
              {/* Left Stage: Sandboxed Live Game Viewport */}
              <div className="cp-stack">
                <section className="cp-game-stage">
                  <div className="cp-game-stage-bar">
                    <div className="cp-row" style={{ gap: 14 }}>
                      <div>
                        <div className="cp-row" style={{ gap: 6 }}>
                          <span
                            className={`cp-pill ${
                              selectedSnapshot ? "cp-pill-accent" : hasPlayableFrame ? "cp-pill-live" : ""
                            }`}
                          >
                            {!selectedSnapshot && hasPlayableFrame && <span className="cp-live-dot" aria-hidden="true" />}
                            {selectedSnapshot ? "SNAPSHOT" : hasPlayableFrame ? "LIVE" : "PENDING"}
                          </span>
                          <span className="cp-kicker">BUILD</span>
                        </div>
                        <div className="cp-build-num">
                          {String(shownBuild?.buildNumber ?? room.currentBuildNumber).padStart(4, "0")}
                        </div>
                      </div>
                      <div>
                        <div className="cp-muted cp-mono" style={{ fontSize: 11.5 }}>
                          {shownBuild ? `Prompt by @${shownBuild.authorHandle}` : "No playable snapshot published yet"}
                        </div>
                        <div style={{ fontSize: 15, fontWeight: 700, marginTop: 2 }}>
                          {shownBuild ? `“${shownBuild.prompt}”` : "Waiting for Build 0001"}
                        </div>
                      </div>
                    </div>
                    <div className="cp-row">
                      {selectedSnapshot && (
                        <button
                          type="button"
                          className="cp-btn cp-btn-sm cp-btn-primary"
                          onClick={() => {
                            setSelectedSnapshot(null);
                            setFrameKey((k) => k + 1);
                          }}
                        >
                          Return to live build
                        </button>
                      )}
                      <button
                        type="button"
                        className="cp-btn cp-btn-sm"
                        onClick={() => setFrameKey((k) => k + 1)}
                        disabled={!shownBuild?.htmlDocument && !shownBuild?.glintBuildUrl}
                      >
                        Restart run
                      </button>
                    </div>
                  </div>

                  {shownBuild?.htmlDocument ? (
                    <iframe
                      key={`${shownBuild.id}:${frameKey}`}
                      className="cp-game-iframe"
                      sandbox="allow-scripts"
                      srcDoc={shownBuild.htmlDocument}
                      title={`Build Together build ${shownBuild.buildNumber}`}
                    />
                  ) : shownBuild?.glintBuildUrl ? (
                    <iframe
                      key={`${shownBuild.id}:${frameKey}`}
                      className="cp-game-iframe"
                      sandbox="allow-scripts"
                      src={shownBuild.glintBuildUrl}
                      title={`Build Together build ${shownBuild.buildNumber}`}
                    />
                  ) : (
                    <div className="cp-video-placeholder" style={{ height: 420 }}>
                      <span className="cp-pill cp-pill-accent">GLINT SDK SANDBOX READY</span>
                      <h2 className="cp-display cp-display-md">Waiting for the first playable build</h2>
                      <p className="cp-muted" style={{ maxWidth: 460, margin: 0, fontSize: 13 }}>
                        {detail.modelReady
                          ? "Claim the open turn on the right and submit a prompt to generate Build 0001."
                          : "Amity generates playable Glint SDK builds into this sandbox. Room owners can publish a test snapshot above."}
                      </p>
                    </div>
                  )}

                  <div
                    className="cp-row-between"
                    style={{
                      padding: "10px 14px",
                      background: "var(--cp-surface)",
                      borderTop: "1px solid var(--cp-border)",
                    }}
                  >
                    <span className="cp-muted" style={{ fontSize: 12.5 }}>
                      {room.controlsHint}
                    </span>
                    <span className="cp-mono cp-subtle" style={{ fontSize: 11.5 }}>
                      sandbox=&quot;allow-scripts&quot; · isolated origin
                    </span>
                  </div>
                </section>

                {room.attachedVideo?.playbackUrl && (
                  <section className="cp-card">
                    <div className="cp-row-between" style={{ marginBottom: 10 }}>
                      <div>
                        <div className="cp-kicker">ROOM DEVLOG / REPLAY</div>
                        <h2 className="cp-display cp-display-md">{room.attachedVideo.title}</h2>
                      </div>
                      <Link
                        to={`/watch/${encodeURIComponent(room.attachedVideo.id)}`}
                        className="cp-btn cp-btn-sm"
                      >
                        Open watch page
                      </Link>
                    </div>
                    <FoundryVideoPlayer
                      src={room.attachedVideo.playbackUrl}
                      poster={room.attachedVideo.thumbnailUrl}
                      title={room.attachedVideo.title}
                    />
                  </section>
                )}
              </div>

              {/* Right Rail: Live Prompt Turn Rail + Credit Packs */}
              <div className="cp-stack">
                <section className={`cp-card ${isViewerTurn ? "cp-card-accent" : ""}`}>
                  <div className="cp-row-between" style={{ marginBottom: 10 }}>
                    <span className={`cp-pill ${isViewerTurn ? "cp-pill-live" : ""}`}>
                      {isViewerTurn && <span className="cp-live-dot" aria-hidden="true" />}
                      {isViewerTurn ? "YOUR TURN" : activeTurn ? `TURN: @${activeTurn.handle}` : "TURN OPEN"}
                    </span>
                    {activeTurn && (
                      <div style={{ textAlign: "right" }}>
                        <div className="cp-mono" style={{ fontSize: 19, fontWeight: 800 }}>
                          {turnCountdown.mmss}
                        </div>
                        <div className="cp-subtle" style={{ fontSize: 11 }}>
                          left to submit
                        </div>
                      </div>
                    )}
                  </div>

                  <h2 className="cp-display cp-display-md" style={{ marginBottom: 10 }}>
                    {isViewerTurn ? "You hold the turn. Change the build." : "Claim the next prompt turn."}
                  </h2>

                  {!data.session.profileId ? (
                    <p className="cp-muted" style={{ fontSize: 13 }}>
                      Sign in with a Foundry account to claim a turn and spend Amity credits.
                    </p>
                  ) : !isViewerTurn ? (
                    <div className="cp-stack-sm">
                      <p className="cp-muted" style={{ margin: 0, fontSize: 13 }}>
                        {activeTurn
                          ? `@${activeTurn.handle} is writing a prompt. The next turn opens when they submit or the timer ends.`
                          : "Turn is open. Claim it to submit the next change."}
                      </p>
                      <button
                        type="button"
                        className="cp-btn cp-btn-primary"
                        disabled={Boolean(activeTurn)}
                        onClick={handleClaimTurn}
                      >
                        {activeTurn ? `Waiting (${turnCountdown.mmss})` : "Claim next turn"}
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitPrompt}>
                      <div className="cp-row-between" style={{ marginBottom: 5 }}>
                        <label className="cp-label" style={{ margin: 0 }}>
                          Your prompt: one concrete change
                        </label>
                        <span className="cp-mono cp-subtle" style={{ fontSize: 11 }}>
                          {promptText.length}/140
                        </span>
                      </div>
                      <textarea
                        className="cp-textarea"
                        maxLength={140}
                        placeholder="e.g. the islands slowly drift apart"
                        value={promptText}
                        onChange={(e) => setPromptText(e.target.value)}
                      />

                      {room.starterIdeas.length > 0 && (
                        <div style={{ margin: "10px 0 12px" }}>
                          <div className="cp-subtle" style={{ fontSize: 11.5, marginBottom: 6 }}>
                            Starter prompts
                          </div>
                          <div className="cp-chip-row">
                            {room.starterIdeas.map((idea) => (
                              <button
                                key={idea}
                                type="button"
                                className="cp-chip"
                                onClick={() => setPromptText(idea)}
                              >
                                {idea}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <button
                        type="submit"
                        className="cp-btn cp-btn-primary"
                        style={{ width: "100%", justifyContent: "space-between" }}
                      >
                        <span>Submit prompt</span>
                        <span className="cp-mono">
                          {detail.modelReady ? `${room.promptCostCredits} credit` : "0 credits (model pending)"}
                        </span>
                      </button>
                    </form>
                  )}

                  {!isViewerTurn && room.starterIdeas.length > 0 && (
                    <div style={{ marginTop: 12, paddingTop: 10, borderTop: "1px solid var(--cp-border)" }}>
                      <div className="cp-kicker" style={{ marginBottom: 6 }}>
                        STARTER PROMPTS
                      </div>
                      <div className="cp-chip-row">
                        {room.starterIdeas.map((idea) => (
                          <span key={idea} className="cp-tag">
                            {idea}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </section>

                <section className="cp-card">
                  <div className="cp-row-between" style={{ marginBottom: 10 }}>
                    <strong style={{ fontSize: 13.5 }}>Amity Credit Packs</strong>
                    <span className="cp-mono" style={{ fontSize: 12, color: "var(--cp-accent-text)", fontWeight: 700 }}>
                      {detail.viewerCredits
                        ? detail.viewerCredits.complimentary
                          ? "Complimentary"
                          : `◆ ${detail.viewerCredits.balanceCredits} left`
                        : "Sign in"}
                    </span>
                  </div>
                  <div className="cp-pack-grid">
                    {detail.creditPacks.map((pack) => (
                      <Link key={pack.id} to={pack.checkoutHref} className="cp-pack-card">
                        <strong style={{ color: "var(--cp-accent-text)", fontSize: 15 }}>+{pack.credits}</strong>
                        <span style={{ fontSize: 12 }}>{formatMoneyCents(pack.amountCents)}</span>
                      </Link>
                    ))}
                  </div>
                  <p className="cp-subtle" style={{ fontSize: 12, margin: "10px 0 0" }}>
                    One-time credit packs draw from your Amity wallet. No subscription required.
                  </p>
                </section>
              </div>
            </div>

            {/* Structured Round-by-Round Build Log Table */}
            <section className="cp-card" style={{ marginTop: 18 }}>
              <div className="cp-card-head">
                <div>
                  <div className="cp-kicker">ROUND-BY-ROUND HISTORY</div>
                  <h2 className="cp-display cp-display-md">Build Log</h2>
                </div>
                <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                  {detail.builds.length} revisions · newest first
                </span>
              </div>

              {detail.builds.length === 0 ? (
                <p className="cp-subtle" style={{ fontSize: 13, margin: 0 }}>
                  No build rounds recorded yet.
                </p>
              ) : (
                <div className="cp-table-wrap">
                  <table className="cp-table">
                    <thead>
                      <tr>
                        <th>Round</th>
                        <th>State</th>
                        <th>Prompted By</th>
                        <th>Prompt</th>
                        <th>Result Summary</th>
                        <th>Credits</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.builds.map((b) => (
                        <tr key={b.id}>
                          <td className="cp-mono" style={{ fontWeight: 700 }}>
                            B{String(b.buildNumber).padStart(4, "0")}
                          </td>
                          <td>
                            {b.state === "live" ? (
                              <span className="cp-pill cp-pill-live">
                                <span className="cp-live-dot" aria-hidden="true" />
                                LIVE
                              </span>
                            ) : b.state === "queued_awaiting_model" ? (
                              <span className="cp-pill cp-pill-accent">QUEUED</span>
                            ) : b.state === "failed" ? (
                              <span className="cp-pill cp-pill-danger">FAILED</span>
                            ) : (
                              <span className="cp-pill">ARCHIVED</span>
                            )}
                          </td>
                          <td className="cp-mono cp-muted">@{b.authorHandle}</td>
                          <td>
                            <strong>{b.prompt}</strong>
                          </td>
                          <td className="cp-muted">{b.summary}</td>
                          <td className="cp-mono">{b.creditsCharged}</td>
                          <td style={{ textAlign: "right" }}>
                            {b.hasPlayableSnapshot && (
                              <button
                                type="button"
                                className="cp-btn cp-btn-sm cp-btn-ghost"
                                onClick={() => handleInspectBuild(b.buildNumber)}
                              >
                                Play snapshot
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </CreatorShell>
  );
}
