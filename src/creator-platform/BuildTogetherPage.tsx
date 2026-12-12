import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { CreatorShell, formatCountdownParts, formatMoneyCents, useClockTick } from "./CreatorShell";
import {
  claimBuildTogetherTurn,
  createBuildTogetherRoom,
  getBuildTogetherRoom,
  getBuildTogetherSnapshot,
  listBuildTogetherRooms,
  publishBuildTogetherRevision,
  submitBuildTogetherPrompt,
  subscribeCreatorEvents,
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
    slug: "",
    title: "Build Together",
    description: "One crowd-built game, no streamer. Claim a turn, Amity AI rebuilds it live, and everyone plays what is there.",
    turnDurationSeconds: "30",
    promptCostCredits: "1",
    controlsHint: "Use arrow keys or click inside the game to play.",
    starterIdeas: "robot gets a jetpack, make it snow sparks, make the floor bounce",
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
        slug: form.slug,
        title: form.title,
        description: form.description,
        turnDurationSeconds: Number(form.turnDurationSeconds) || 30,
        promptCostCredits: Number(form.promptCostCredits) || 1,
        controlsHint: form.controlsHint,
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
            <div className="cp-kicker">GLINT SDK · FUTURE AMITY MODEL</div>
            <h1 className="cp-display cp-display-xl">Build Together</h1>
            <p className="cp-muted" style={{ margin: "8px 0 0", maxWidth: 660 }}>
              No streamer. Players take turns prompting changes to a shared live game inside Foundry using Amity credit
              packs, then play the updated build immediately until the next prompt mutates it.
            </p>
          </div>
          {modelMeta && (
            <span className={`cp-pill ${modelMeta.ready ? "cp-pill-success" : "cp-pill-amber"}`}>
              {modelMeta.ready ? `Model live: ${modelMeta.name}` : `Model slot: ${modelMeta.name}`}
            </span>
          )}
        </div>

        {error && <div className="cp-error">{error}</div>}

        {showCreate && (
          <form className="cp-card cp-card-accent" style={{ marginBottom: 24 }} onSubmit={handleCreate}>
            <h2 className="cp-display cp-display-md" style={{ marginBottom: 14 }}>
              Create a Build Together Room
            </h2>
            <div className="cp-form-grid">
              <div className="cp-field">
                <label className="cp-label">Room slug</label>
                <input
                  className="cp-input"
                  required
                  placeholder="nightly-canvas-1"
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Title</label>
                <input
                  className="cp-input"
                  required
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
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="cp-field">
              <label className="cp-label">Starter prompt ideas (comma separated)</label>
              <input
                className="cp-input"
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
          <div className="cp-card">
            <h2 className="cp-display cp-display-md">No Build Together rooms yet</h2>
            <p className="cp-muted" style={{ marginTop: 6 }}>
              Create a room to test the live Glint SDK sandbox stage, timed turn queue, and immutable build history.
            </p>
          </div>
        ) : (
          <div className="cp-grid-cards">
            {rooms.map((room) => (
              <Link key={room.id} to={`/build-together/${encodeURIComponent(room.slug)}`} className="cp-card cp-pillar-card">
                <div className="cp-stack-sm">
                  <div className="cp-row-between">
                    <span className="cp-pill cp-pill-live">
                      <span className="cp-live-dot" aria-hidden="true" />
                      BUILD {String(room.currentBuildNumber).padStart(4, "0")}
                    </span>
                    <span className="cp-mono cp-muted" style={{ fontSize: 12 }}>
                      {room.promptCostCredits} credit / prompt
                    </span>
                  </div>
                  <h2 className="cp-display cp-display-md">{room.title}</h2>
                  <p className="cp-muted" style={{ margin: 0, fontSize: 13.5 }}>
                    {room.description}
                  </p>
                </div>
                <div className="cp-row-between" style={{ paddingTop: 10, borderTop: "1px solid var(--cp-border)" }}>
                  <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                    {room.activeTurn ? `Turn: @${room.activeTurn.handle}` : "Turn open"}
                  </span>
                  <span style={{ color: "var(--cp-accent)", fontWeight: 700, fontSize: 13 }}>Play & prompt &rarr;</span>
                </div>
              </Link>
            ))}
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

  const load = useCallback(() => {
    if (!slug) return;
    getBuildTogetherRoom(slug)
      .then((res) => {
        setDetail(res);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load Build Together room."));
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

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
  const activeTurn =
    room?.activeTurn && Date.parse(room.activeTurn.expiresAt) > nowMs ? room.activeTurn : null;
  const isViewerTurn = Boolean(activeTurn && activeTurn.profileId === data.session.profileId);
  const turnCountdown = formatCountdownParts(activeTurn?.expiresAt ?? null, nowMs);
  const shownBuild = selectedSnapshot ?? detail?.liveBuild ?? null;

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
                <Link to="/build-together" className="cp-kicker" style={{ textDecoration: "none" }}>
                  &larr; All Build Together Rooms
                </Link>
                <h1 className="cp-display cp-display-xl" style={{ marginTop: 4 }}>
                  {room.title}
                </h1>
                <p className="cp-muted" style={{ margin: "6px 0 0" }}>
                  {room.description}
                </p>
              </div>
              <div className="cp-row">
                <span className={`cp-pill ${detail.modelReady ? "cp-pill-success" : "cp-pill-amber"}`}>
                  {detail.modelReady ? detail.modelName : `${detail.modelName}`}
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

            {detail.isOwner && showPublishDrawer && (
              <form className="cp-card cp-card-accent" style={{ marginBottom: 18 }} onSubmit={handlePublishRevision}>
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
            )}

            <div className="cp-grid-2">
              {/* Left Stage: Sandboxed Live Game Viewport */}
              <div className="cp-stack">
                <section className="cp-game-stage">
                  <div className="cp-game-stage-bar">
                    <div className="cp-row" style={{ gap: 16 }}>
                      <div>
                        <div className="cp-row" style={{ gap: 6 }}>
                          <span className="cp-pill cp-pill-live">
                            <span className="cp-live-dot" aria-hidden="true" />
                            {selectedSnapshot ? "SNAPSHOT" : "LIVE"}
                          </span>
                          <span className="cp-kicker">BUILD</span>
                        </div>
                        <div className="cp-build-num">
                          {String(shownBuild?.buildNumber ?? room.currentBuildNumber).padStart(4, "0")}
                        </div>
                      </div>
                      <div>
                        <div className="cp-muted" style={{ fontSize: 12 }}>
                          {shownBuild
                            ? `Prompt by @${shownBuild.authorHandle}`
                            : "No playable snapshot published yet"}
                        </div>
                        <div style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>
                          {shownBuild ? `“${shownBuild.prompt}”` : "Waiting for Build 0001"}
                        </div>
                      </div>
                    </div>
                    <div className="cp-row">
                      {selectedSnapshot && (
                        <button
                          type="button"
                          className="cp-btn cp-btn-sm cp-btn-amber"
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
                      <span className="cp-pill cp-pill-amber">GLINT SDK SANDBOX READY</span>
                      <h2 className="cp-display cp-display-md">Waiting for the first playable build</h2>
                      <p className="cp-muted" style={{ maxWidth: 460, margin: 0, fontSize: 13.5 }}>
                        {detail.modelReady
                          ? "Claim the active turn on the right and submit a prompt to forge Build 0001."
                          : "The future Amity game-builder model will generate playable Glint SDK builds directly into this sandbox. Room owners can also publish a test snapshot above."}
                      </p>
                    </div>
                  )}

                  <div className="cp-row-between" style={{ padding: "11px 16px", background: "var(--cp-surface)", borderTop: "1px solid var(--cp-border)" }}>
                    <span className="cp-muted" style={{ fontSize: 12.5 }}>
                      {room.controlsHint}
                    </span>
                    <span className="cp-mono cp-subtle" style={{ fontSize: 11.5 }}>
                      sandbox=&quot;allow-scripts&quot; · isolated origin
                    </span>
                  </div>
                </section>
              </div>

              {/* Right Rail: YOUR TURN + Credit Packs */}
              <div className="cp-stack">
                <section className={`cp-card ${isViewerTurn ? "cp-card-accent" : ""}`}>
                  <div className="cp-row-between" style={{ marginBottom: 10 }}>
                    <span className={`cp-pill ${isViewerTurn ? "cp-pill-live" : ""}`}>
                      {isViewerTurn ? "YOUR TURN" : activeTurn ? `TURN: @${activeTurn.handle}` : "TURN OPEN"}
                    </span>
                    {activeTurn && (
                      <div style={{ textAlign: "right" }}>
                        <div className="cp-mono" style={{ fontSize: 20, fontWeight: 800 }}>
                          {turnCountdown.mmss}
                        </div>
                        <div className="cp-subtle" style={{ fontSize: 11 }}>
                          left to submit
                        </div>
                      </div>
                    )}
                  </div>

                  <h2 className="cp-display cp-display-md" style={{ marginBottom: 10 }}>
                    {isViewerTurn ? "You were picked. Change the game." : "Step up for the next prompt."}
                  </h2>

                  {!data.session.profileId ? (
                    <p className="cp-muted" style={{ fontSize: 13 }}>
                      Sign in with a Foundry account to claim a turn and spend Amity credits.
                    </p>
                  ) : !isViewerTurn ? (
                    <div className="cp-stack-sm">
                      <p className="cp-muted" style={{ margin: 0, fontSize: 13 }}>
                        {activeTurn
                          ? `@${activeTurn.handle} is writing the next prompt. Once their clock runs out or submits, the turn opens.`
                          : "Nobody holds the prompt clock right now. Claim the turn to change the game."}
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
                          Your prompt: one change, in plain words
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
                            Or start from an idea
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

                      <button type="submit" className="cp-btn cp-btn-primary" style={{ width: "100%", justifyContent: "space-between" }}>
                        <span>Submit prompt</span>
                        <span className="cp-mono">
                          {detail.modelReady ? `${room.promptCostCredits} credit` : "0 credits (model pending)"}
                        </span>
                      </button>
                    </form>
                  )}
                </section>

                <section className="cp-card">
                  <div className="cp-row-between" style={{ marginBottom: 10 }}>
                    <strong style={{ fontSize: 14 }}>Need more prompts?</strong>
                    <span className="cp-mono" style={{ fontSize: 12, color: "var(--cp-accent)" }}>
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
                        <strong style={{ color: "var(--cp-accent)", fontSize: 15 }}>+{pack.credits}</strong>
                        <span style={{ fontSize: 12 }}>{formatMoneyCents(pack.amountCents)}</span>
                      </Link>
                    ))}
                  </div>
                  <p className="cp-subtle" style={{ fontSize: 12, margin: "10px 0 0" }}>
                    Credits draw from your Amity wallet. Small one-time packs, no subscription required.
                  </p>
                </section>
              </div>
            </div>

            {/* Bottom Build History */}
            <section className="cp-card" style={{ marginTop: 20 }}>
              <div className="cp-row-between" style={{ marginBottom: 12 }}>
                <div>
                  <h2 className="cp-display cp-display-md">How this game got here</h2>
                  <p className="cp-muted" style={{ margin: "3px 0 0", fontSize: 13 }}>
                    Newest prompts first. Click any playable snapshot to inspect how the game looked at that build.
                  </p>
                </div>
              </div>

              {detail.builds.length === 0 ? (
                <p className="cp-subtle" style={{ fontSize: 13 }}>
                  No prompts recorded yet.
                </p>
              ) : (
                <table className="cp-table">
                  <thead>
                    <tr>
                      <th>Build</th>
                      <th>Prompted by</th>
                      <th>Prompt</th>
                      <th>Result</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.builds.map((b) => (
                      <tr key={b.id}>
                        <td className="cp-mono">
                          BUILD {String(b.buildNumber).padStart(4, "0")}{" "}
                          {b.state === "live" && <span className="cp-pill cp-pill-live">LIVE</span>}
                          {b.state === "queued_awaiting_model" && <span className="cp-pill cp-pill-amber">QUEUED</span>}
                        </td>
                        <td className="cp-mono cp-muted">@{b.authorHandle}</td>
                        <td>
                          <strong>{b.prompt}</strong>
                        </td>
                        <td className="cp-muted">{b.summary}</td>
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
              )}
            </section>
          </>
        )}
      </div>
    </CreatorShell>
  );
}
