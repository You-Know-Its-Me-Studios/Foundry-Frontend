import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { CreatorShell, formatCountdownParts, useClockTick } from "./CreatorShell";
import { FoundryVideoPlayer } from "../video/FoundryVideoPlayer";
import {
  AI_STACK_OPTIONS,
  ENGINE_OPTIONS,
  resolveSelectWithOther,
  SelectWithOtherField,
} from "./CreatorToolSelect";
import {
  controlShowdown,
  createShowdown,
  getShowdown,
  listShowdowns,
  postShowdownMessage,
  subscribeCreatorEvents,
  voteShowdownFinal,
  voteShowdownTwist,
  type CreatorShowdown,
  type ShowdownDetail,
} from "./api";

function handleFromName(name: string, fallback: string): string {
  const clean = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return clean.length >= 2 ? clean : fallback;
}

export function ShowdownDirectoryPage() {
  const { data } = useApp();
  const navigate = useNavigate();
  const [items, setItems] = useState<CreatorShowdown[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    number: "",
    theme: "",
    subtitle: "",
    durationMinutes: "",
    b1Name: "",
    b1Engine: "",
    b1EngineOther: "",
    b1Ai: "",
    b1AiOther: "",
    b2Name: "",
    b2Engine: "",
    b2EngineOther: "",
    b2Ai: "",
    b2AiOther: "",
  });

  useEffect(() => {
    listShowdowns()
      .then((res) => setItems(res.items))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load showdowns."))
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const b1Engine = resolveSelectWithOther(form.b1Engine, form.b1EngineOther);
    const b2Engine = resolveSelectWithOther(form.b2Engine, form.b2EngineOther);
    const b1Ai = resolveSelectWithOther(form.b1Ai, form.b1AiOther);
    const b2Ai = resolveSelectWithOther(form.b2Ai, form.b2AiOther);
    if (!b1Engine || !b2Engine) {
      setError("Select or enter an engine for each station.");
      return;
    }
    try {
      const res = await createShowdown({
        number: Number(form.number) || 1,
        theme: form.theme,
        subtitle: form.subtitle,
        durationMinutes: Number(form.durationMinutes) || 90,
        builders: [
          {
            slot: 1,
            name: form.b1Name,
            handle: handleFromName(form.b1Name, "station-1"),
            gameTitle: "TBD",
            gamePitch: form.subtitle.trim() || form.theme.trim(),
            engine: b1Engine,
            aiStack: b1Ai && b1Ai !== "None" ? [b1Ai] : [],
            accentColor: "#fcc800",
          },
          {
            slot: 2,
            name: form.b2Name,
            handle: handleFromName(form.b2Name, "station-2"),
            gameTitle: "TBD",
            gamePitch: form.subtitle.trim() || form.theme.trim(),
            engine: b2Engine,
            aiStack: b2Ai && b2Ai !== "None" ? [b2Ai] : [],
            accentColor: "#fc5810",
          },
        ],
        twists: [
          {
            minuteMark: 60,
            title: "Curveball 1",
            options: [
              { title: "Reverse it", description: "Flip the core mechanic backwards." },
              { title: "One button", description: "Playable with a single key." },
              { title: "AI blackout", description: "Five minutes, AI tools off." },
            ],
          },
          {
            minuteMark: 30,
            title: "Curveball 2",
            options: [
              { title: "Add a boss", description: "Ship a surprise boss encounter." },
              { title: "Flash freeze", description: "Add a time-stop mechanic." },
            ],
          },
        ],
      });
      navigate(`/showdowns/${encodeURIComponent(res.showdown.slug)}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create showdown.");
    }
  }

  return (
    <CreatorShell
      surface="showdowns"
      register="theater"
      rightSlot={
        data.session.profileId ? (
          <button type="button" className="cp-btn cp-btn-primary cp-btn-sm" onClick={() => setShowCreate((v) => !v)}>
            {showCreate ? "Close" : "Host showdown"}
          </button>
        ) : null
      }
    >
      <div className="cp-container">
        <div className="cp-header-row">
          <div>
            <h1 className="cp-display cp-display-xl">Showdowns</h1>
          </div>
          {data.session.profileId && (
            <button type="button" className="cp-btn cp-btn-primary cp-btn-sm" onClick={() => setShowCreate((v) => !v)}>
              {showCreate ? "Cancel" : "Host a showdown"}
            </button>
          )}
        </div>

        {error && <div className="cp-error">{error}</div>}

        {showCreate && (
          <form className="cp-card cp-card-accent" style={{ marginBottom: 20 }} onSubmit={handleCreate}>
            <h2 className="cp-display cp-display-md" style={{ marginBottom: 12 }}>
              Start a Live Build Showdown
            </h2>
            <div className="cp-form-grid">
              <div className="cp-field">
                <label className="cp-label">Theme headline</label>
                <input
                  className="cp-input"
                  required
                  placeholder="Enter the match theme"
                  value={form.theme}
                  onChange={(e) => setForm({ ...form, theme: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Match duration (minutes)</label>
                <input
                  className="cp-input"
                  type="number"
                  min={15}
                  max={360}
                  placeholder="e.g. 90"
                  value={form.durationMinutes}
                  onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Showdown #</label>
                <input
                  className="cp-input"
                  type="number"
                  min={1}
                  placeholder="e.g. 1"
                  value={form.number}
                  onChange={(e) => setForm({ ...form, number: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Match summary</label>
                <input
                  className="cp-input"
                  required
                  placeholder="Short description of the rules or format"
                  value={form.subtitle}
                  onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Station 01 Creator</label>
                <input
                  className="cp-input"
                  required
                  placeholder="Enter creator name"
                  value={form.b1Name}
                  onChange={(e) => setForm({ ...form, b1Name: e.target.value })}
                />
              </div>
              <SelectWithOtherField
                label="Station 01 Engine"
                required
                value={form.b1Engine}
                otherValue={form.b1EngineOther}
                options={ENGINE_OPTIONS}
                placeholder="Select an engine"
                otherPlaceholder="Enter engine name"
                onChange={(value) => setForm({ ...form, b1Engine: value })}
                onOtherChange={(value) => setForm({ ...form, b1EngineOther: value })}
              />
              <SelectWithOtherField
                label="Station 01 AI stack (optional)"
                value={form.b1Ai}
                otherValue={form.b1AiOther}
                options={AI_STACK_OPTIONS}
                placeholder="Select AI stack"
                otherPlaceholder="Enter AI tool or stack"
                onChange={(value) => setForm({ ...form, b1Ai: value })}
                onOtherChange={(value) => setForm({ ...form, b1AiOther: value })}
              />
              <div className="cp-field">
                <label className="cp-label">Station 02 Creator</label>
                <input
                  className="cp-input"
                  required
                  placeholder="Enter creator name"
                  value={form.b2Name}
                  onChange={(e) => setForm({ ...form, b2Name: e.target.value })}
                />
              </div>
              <SelectWithOtherField
                label="Station 02 Engine"
                required
                value={form.b2Engine}
                otherValue={form.b2EngineOther}
                options={ENGINE_OPTIONS}
                placeholder="Select an engine"
                otherPlaceholder="Enter engine name"
                onChange={(value) => setForm({ ...form, b2Engine: value })}
                onOtherChange={(value) => setForm({ ...form, b2EngineOther: value })}
              />
              <SelectWithOtherField
                label="Station 02 AI stack (optional)"
                value={form.b2Ai}
                otherValue={form.b2AiOther}
                options={AI_STACK_OPTIONS}
                placeholder="Select AI stack"
                otherPlaceholder="Enter AI tool or stack"
                onChange={(value) => setForm({ ...form, b2Ai: value })}
                onOtherChange={(value) => setForm({ ...form, b2AiOther: value })}
              />
            </div>
            <button type="submit" className="cp-btn cp-btn-primary">
              Open Showdown Arena
            </button>
          </form>
        )}

        {loading ? (
          <p className="cp-muted">Loading showdowns…</p>
        ) : items.length === 0 ? (
          <div className="cp-empty-row">
            <span className="cp-muted" style={{ fontSize: 13 }}>
              No showdowns scheduled or live right now.
            </span>
            {data.session.profileId ? (
              <button type="button" className="cp-btn cp-btn-primary cp-btn-sm" onClick={() => setShowCreate(true)}>
                Host a showdown
              </button>
            ) : (
              <Link to="/sign-in" className="cp-btn cp-btn-sm">
                Sign in to host
              </Link>
            )}
          </div>
        ) : (
          <div className="cp-grid-cards">
            {items.map((sd) => (
              <Link key={sd.id} to={`/showdowns/${encodeURIComponent(sd.slug)}`} className="cp-card cp-pillar-card">
                <div className="cp-stack-sm">
                  <div className="cp-row-between">
                    <span className={`cp-pill ${sd.status === "live" ? "cp-pill-live" : "cp-pill-accent"}`}>
                      {sd.status === "live" && <span className="cp-live-dot" aria-hidden="true" />}
                      {sd.status === "voting" ? "BUILDS LOCKED · VOTING" : sd.status}
                    </span>
                    <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                      NO. {sd.number} · {sd.builders.length} creators
                    </span>
                  </div>
                  <h2 className="cp-display cp-display-md" style={{ textTransform: "uppercase" }}>
                    {sd.theme}
                  </h2>
                  <p className="cp-muted" style={{ margin: 0, fontSize: 13 }}>
                    {sd.subtitle}
                  </p>
                </div>
                <div className="cp-row-between" style={{ paddingTop: 10, borderTop: "1px solid var(--cp-border)" }}>
                  <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                    {sd.durationMinutes} min · {sd.twists.length} twists
                  </span>
                  <span className="cp-link-accent">Enter arena &rarr;</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </CreatorShell>
  );
}

export function ShowdownArenaDetailPage() {
  const { slug = "" } = useParams();
  const { data } = useApp();
  const nowMs = useClockTick(1000);
  const [detail, setDetail] = useState<ShowdownDetail | null>(null);
  const [layout, setLayout] = useState<"focus" | "all">("focus");
  const [audioSlot, setAudioSlot] = useState<number | "commentary">(1);
  const [chatBody, setChatBody] = useState("");
  const [twistPitch, setTwistPitch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!slug) return;
    getShowdown(slug)
      .then((res) => {
        setDetail(res);
        setAudioSlot((prev) => {
          if (prev === "commentary") return prev;
          return res.showdown.builders.some((b) => b.slot === prev) ? prev : (res.showdown.builders[0]?.slot ?? 1);
        });
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load showdown."));
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!slug) return;
    return subscribeCreatorEvents(`/creator-platform/showdowns/${encodeURIComponent(slug)}/events`, load);
  }, [slug, load]);

  async function handleVoteTwist(twistId: string, optionId: string) {
    setError(null);
    try {
      await voteShowdownTwist(slug, twistId, optionId);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not submit twist vote.");
    }
  }

  async function handleFinalVote(slot: 1 | 2 | 3 | 4) {
    setError(null);
    try {
      await voteShowdownFinal(slug, slot);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not submit final vote.");
    }
  }

  async function handleControl(
    action: "open-twist" | "lock-twist" | "tools-down" | "reveal-winner" | "reopen-live",
    twistId?: string,
  ) {
    setError(null);
    try {
      await controlShowdown(slug, action, twistId);
      if (action === "tools-down") {
        setLayout("all");
        setAudioSlot("commentary");
      }
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not run host action.");
    }
  }

  async function handleChat(e: React.FormEvent) {
    e.preventDefault();
    if (!chatBody.trim()) return;
    setError(null);
    try {
      await postShowdownMessage(slug, chatBody.trim());
      setChatBody("");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not send arena message.");
    }
  }

  async function handlePitchTwist(e: React.FormEvent) {
    e.preventDefault();
    if (!twistPitch.trim()) return;
    setError(null);
    try {
      await postShowdownMessage(slug, `[Twist pitch] ${twistPitch.trim()}`);
      setTwistPitch("");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not submit twist pitch.");
    }
  }

  const sd = detail?.showdown;
  const focusedBuilder = sd?.builders.find((b) => b.slot === audioSlot) ?? sd?.builders[0] ?? null;
  const sideBuilders = sd?.builders.filter((b) => b.slot !== focusedBuilder?.slot) ?? [];
  const activeTwist = sd?.twists.find((t) => t.status === "voting") ?? null;
  const lockedTwists = sd?.twists.filter((t) => t.status === "locked") ?? [];
  const clockTarget = sd?.status === "live" ? sd.endsAt : sd?.status === "voting" ? sd.votingEndsAt : null;
  const clock = formatCountdownParts(clockTarget, nowMs);

  return (
    <CreatorShell surface="showdowns" register="theater">
      <div className="cp-container">
        {error && <div className="cp-error">{error}</div>}
        {!detail || !sd ? (
          <p className="cp-muted">Loading arena…</p>
        ) : (
          <>
            {/* Top Showdown Header + Clock */}
            <div className="cp-header-row">
              <div>
                <div className="cp-row" style={{ marginBottom: 6 }}>
                  <Link to="/showdowns" className="cp-back-link">
                    &larr; Showdowns / No. {sd.number}
                  </Link>
                  <span
                    className={`cp-pill ${
                      sd.status === "live" ? "cp-pill-live" : sd.status === "scheduled" ? "" : "cp-pill-accent"
                    }`}
                  >
                    {sd.status === "live" && <span className="cp-live-dot" aria-hidden="true" />}
                    {sd.status === "live"
                      ? `LIVE · ${sd.builders.length} CREATORS, ${sd.durationMinutes} MIN`
                      : sd.status === "voting"
                        ? "BUILDS LOCKED"
                        : sd.status === "completed"
                          ? "FINAL TALLY UNSEALED"
                          : `SCHEDULED · ${sd.builders.length} CREATORS, ${sd.durationMinutes} MIN`}
                  </span>
                </div>
                <div className="cp-kicker">MATCH THEME</div>
                <h1 className="cp-display cp-display-xl" style={{ textTransform: "uppercase" }}>
                  {sd.theme}
                </h1>
                <p className="cp-muted" style={{ margin: "4px 0 0", fontSize: 13.5 }}>
                  {sd.subtitle}
                </p>
              </div>
              <div className="cp-card" style={{ padding: "12px 16px", minWidth: 200, textAlign: "right" }}>
                <div className="cp-kicker">
                  {sd.status === "live"
                    ? "ON THE CLOCK"
                    : sd.status === "voting"
                      ? "TOOLS DOWN · FINAL VOTE"
                      : sd.status === "scheduled"
                        ? "SCHEDULED"
                        : "MATCH COMPLETE"}
                </div>
                <div className="cp-mega-clock">
                  {sd.status === "completed"
                    ? "00:00"
                    : sd.status === "scheduled"
                      ? `${String(sd.durationMinutes).padStart(2, "0")}:00`
                      : clock.mmss}
                </div>
                <div className="cp-muted" style={{ fontSize: 12 }}>
                  {sd.status === "live"
                    ? "Tools down at 00:00. Voting opens after."
                    : sd.status === "voting"
                      ? "Builds locked. Cast your sealed vote."
                      : sd.status === "scheduled"
                        ? "Waiting for match start."
                        : sd.winnerSlot
                          ? `Winner: Station 0${sd.winnerSlot}`
                          : "Final results posted."}
                </div>
              </div>
            </div>

            {detail.isHost && (
              <div className="cp-card cp-card-accent" style={{ marginBottom: 16 }}>
                <div className="cp-row-between">
                  <span className="cp-kicker">HOST ARENA CONTROLS</span>
                  <div className="cp-row">
                    {sd.status === "live" && activeTwist && (
                      <button
                        type="button"
                        className="cp-btn cp-btn-sm cp-btn-primary"
                        onClick={() => handleControl("lock-twist", activeTwist.id)}
                      >
                        Lock Twist {activeTwist.order}
                      </button>
                    )}
                    {sd.status === "live" &&
                      sd.twists
                        .filter((t) => t.status === "upcoming")
                        .slice(0, 1)
                        .map((nextT) => (
                          <button
                            key={nextT.id}
                            type="button"
                            className="cp-btn cp-btn-sm"
                            onClick={() => handleControl("open-twist", nextT.id)}
                          >
                            Open Twist {nextT.order}
                          </button>
                        ))}
                    {sd.status === "live" && (
                      <button
                        type="button"
                        className="cp-btn cp-btn-sm cp-btn-primary"
                        onClick={() => handleControl("tools-down")}
                      >
                        Tools down (start final vote)
                      </button>
                    )}
                    {sd.status === "voting" && (
                      <button
                        type="button"
                        className="cp-btn cp-btn-sm cp-btn-primary"
                        onClick={() => handleControl("reveal-winner")}
                      >
                        Unseal tally &amp; announce winner
                      </button>
                    )}
                    {sd.status !== "live" && (
                      <button
                        type="button"
                        className="cp-btn cp-btn-sm cp-btn-ghost"
                        onClick={() => handleControl("reopen-live")}
                      >
                        Reset to live
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="cp-grid-2">
              {/* Left Arena: Multi-View Switcher + Streams + Twist Strip + The Brief */}
              <div className="cp-stack">
                <div className="cp-row-between">
                  <div className="cp-row">
                    <button
                      type="button"
                      className={`cp-btn cp-btn-sm ${layout === "focus" ? "cp-btn-primary" : ""}`}
                      onClick={() => setLayout("focus")}
                    >
                      Focus
                    </button>
                    <button
                      type="button"
                      className={`cp-btn cp-btn-sm ${layout === "all" ? "cp-btn-primary" : ""}`}
                      onClick={() => setLayout("all")}
                    >
                      All {sd.builders.length}
                    </button>
                  </div>
                  <div className="cp-row">
                    <button
                      type="button"
                      className={`cp-btn cp-btn-sm ${audioSlot === "commentary" ? "cp-btn-primary" : "cp-btn-ghost"}`}
                      onClick={() => setAudioSlot("commentary")}
                    >
                      {audioSlot === "commentary"
                        ? "Hearing arena commentary"
                        : focusedBuilder
                          ? `Hearing 0${focusedBuilder.slot} · ${focusedBuilder.name}`
                          : "Arena commentary"}
                    </button>
                  </div>
                </div>

                {layout === "focus" && focusedBuilder ? (
                  <div className="cp-arena-focus">
                    <div
                      className={`cp-station ${audioSlot === focusedBuilder.slot ? "is-active" : ""}`}
                      onClick={() => setAudioSlot(focusedBuilder.slot)}
                    >
                      <span className="cp-station-accent-bar" aria-hidden="true" />
                      <div className="cp-station-video">
                        {focusedBuilder.livePlaybackUrl ? (
                          <FoundryVideoPlayer
                            src={focusedBuilder.livePlaybackUrl}
                            title={`Station 0${focusedBuilder.slot} ${focusedBuilder.name}`}
                            isLive={focusedBuilder.liveStatus === "live"}
                            muted={audioSlot !== focusedBuilder.slot}
                            autoPlay
                          />
                        ) : (
                          <>
                            <div className="cp-row-between">
                              <span className="cp-station-label">
                                <span className="cp-station-slot">0{focusedBuilder.slot}</span>
                                <span>{focusedBuilder.name}</span>
                                <span className="cp-muted">@{focusedBuilder.handle}</span>
                              </span>
                              {sd.status === "live" ? (
                                <span className="cp-pill cp-pill-live">
                                  <span className="cp-live-dot" aria-hidden="true" />
                                  LIVE
                                </span>
                              ) : (
                                <span className="cp-pill">
                                  {sd.status === "voting"
                                    ? "LOCKED"
                                    : sd.status === "scheduled"
                                      ? "SCHEDULED"
                                      : "ENDED"}
                                </span>
                              )}
                            </div>
                            <div style={{ textAlign: "center", padding: "24px 16px" }}>
                              <div className="cp-display cp-display-lg">{focusedBuilder.gameTitle}</div>
                              <p className="cp-muted" style={{ margin: "6px 0 0", fontSize: 13 }}>
                                {focusedBuilder.gamePitch}
                              </p>
                            </div>
                            <div className="cp-row">
                              <span className="cp-tag">{focusedBuilder.engine}</span>
                              {focusedBuilder.aiStack.map((tool) => (
                                <span key={tool} className="cp-tag">
                                  {tool}
                                </span>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="cp-stack-sm">
                      {sideBuilders.map((b) => (
                        <button
                          key={b.slot}
                          type="button"
                          className={`cp-station ${audioSlot === b.slot ? "is-active" : ""}`}
                          style={{ padding: 0, textAlign: "left" }}
                          onClick={() => setAudioSlot(b.slot)}
                        >
                          <span className="cp-station-accent-bar" aria-hidden="true" />
                          <div className="cp-station-video" style={{ aspectRatio: "16 / 10" }}>
                            <span className="cp-station-label">
                              <span className="cp-station-slot">0{b.slot}</span>
                              <span>{b.name}</span>
                            </span>
                            <div>
                              <div style={{ fontSize: 13, fontWeight: 700, color: "var(--cp-ink)" }}>{b.gameTitle}</div>
                              <div className="cp-mono cp-muted" style={{ fontSize: 11 }}>
                                {b.engine} · Click for audio
                              </div>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="cp-arena-allfour">
                    {sd.builders.map((b) => (
                      <button
                        key={b.slot}
                        type="button"
                        className={`cp-station ${audioSlot === b.slot ? "is-active" : ""}`}
                        style={{ padding: 0, textAlign: "left" }}
                        onClick={() => {
                          setAudioSlot(b.slot);
                          setLayout("focus");
                        }}
                      >
                        <span className="cp-station-accent-bar" aria-hidden="true" />
                        <div className="cp-station-video">
                          {b.livePlaybackUrl ? (
                            <FoundryVideoPlayer
                              src={b.livePlaybackUrl}
                              title={`Station 0${b.slot} ${b.name}`}
                              isLive={b.liveStatus === "live"}
                              muted={audioSlot !== b.slot}
                              autoPlay
                              controls={false}
                            />
                          ) : (
                            <>
                              <div className="cp-row-between">
                                <span className="cp-station-label">
                                  <span className="cp-station-slot">0{b.slot}</span>
                                  <span>{b.name}</span>
                                </span>
                                {sd.winnerSlot === b.slot && <span className="cp-pill cp-pill-accent">WINNER</span>}
                              </div>
                              <div>
                                <div className="cp-display cp-display-md">{b.gameTitle}</div>
                                <div className="cp-mono cp-muted" style={{ fontSize: 11.5, marginTop: 4 }}>
                                  {b.engine} · Click to focus &amp; hear audio
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {/* Twist Timeline Strip */}
                <div className="cp-twist-strip">
                  {sd.twists.map((t) => {
                    const winnerOpt = t.options.find((o) => o.id === t.winningOptionId);
                    return (
                      <div
                        key={t.id}
                        className={`cp-twist-step ${
                          t.status === "locked" ? "is-done" : t.status === "voting" ? "is-voting" : ""
                        }`}
                      >
                        <div className="cp-kicker">
                          {t.minuteMark}:00 · {t.status === "locked" ? "LOCKED" : t.status === "voting" ? "VOTING" : "SCHEDULED"}
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>
                          Twist {t.order}: {winnerOpt ? winnerOpt.title : t.status === "voting" ? "Crowd voting" : "Sealed"}
                        </div>
                      </div>
                    );
                  })}
                  <div
                    className={`cp-twist-step ${sd.status === "voting" ? "is-voting" : sd.status === "completed" ? "is-done" : ""}`}
                  >
                    <div className="cp-kicker">
                      00:00 · {sd.status === "voting" ? "OPEN" : sd.status === "completed" ? "DONE" : "FINAL"}
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>Tools down · Final vote</div>
                  </div>
                </div>

                {/* Live Audience Standings / Vote Bars Card */}
                {(sd.status === "voting" || sd.status === "completed") && (
                  <section className="cp-card">
                    <div className="cp-card-head">
                      <div>
                        <div className="cp-kicker">AUDIENCE TALLY</div>
                        <h2 className="cp-display cp-display-md">Live Audience Vote Bars</h2>
                      </div>
                      <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                        {detail.finalVote.total.toLocaleString("en-US")} ballots ·{" "}
                        {detail.finalVote.sealed ? "Sealed until reveal" : "Unsealed"}
                      </span>
                    </div>
                    <div className="cp-stack-sm">
                      {sd.builders.map((b) => {
                        const count = detail.finalVote.counts?.[b.slot] ?? 0;
                        const pct =
                          !detail.finalVote.sealed && detail.finalVote.total > 0
                            ? Math.round((count / detail.finalVote.total) * 100)
                            : 0;
                        return (
                          <div key={b.slot} className="cp-vote-bar">
                            <div className="cp-row-between" style={{ fontSize: 12.5 }}>
                              <span>
                                <strong className="cp-mono" style={{ color: "var(--cp-accent-text)", marginRight: 6 }}>
                                  0{b.slot}
                                </strong>
                                <strong>{b.name}</strong> <span className="cp-muted">· {b.gameTitle}</span>
                              </span>
                              <span className="cp-mono" style={{ fontWeight: 700 }}>
                                {!detail.finalVote.sealed ? `${pct}% (${count})` : detail.finalVote.viewerChoice === b.slot ? "Your vote" : "Sealed"}
                              </span>
                            </div>
                            <div className="cp-vote-bar-track">
                              <div
                                className={`cp-vote-bar-fill ${sd.winnerSlot === b.slot ? "is-live" : ""}`}
                                style={{ width: `${!detail.finalVote.sealed ? pct : 0}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Concept 6 Structured "The Brief" Key/Value Spec Table */}
                <section className="cp-card cp-card-flush">
                  <div className="cp-row-between" style={{ padding: "12px 16px", borderBottom: "1px solid var(--cp-border)" }}>
                    <div>
                      <div className="cp-kicker">MATCH SPECIFICATION</div>
                      <h2 className="cp-display cp-display-md">The Brief</h2>
                    </div>
                    {focusedBuilder && (
                      <span className="cp-tag">
                        Focus: 0{focusedBuilder.slot} · {focusedBuilder.name}
                      </span>
                    )}
                  </div>
                  <table className="cp-spec-table">
                    <tbody>
                      <tr>
                        <th>Theme</th>
                        <td>
                          <strong>{sd.theme}</strong> · {sd.subtitle}
                        </td>
                      </tr>
                      <tr>
                        <th>Match Clock</th>
                        <td className="cp-mono">
                          {sd.durationMinutes} min build · {sd.votingDurationSeconds}s sealed final vote
                        </td>
                      </tr>
                      <tr>
                        <th>Active Twists</th>
                        <td>
                          {lockedTwists.length > 0
                            ? lockedTwists
                                .map((t) => {
                                  const w = t.options.find((o) => o.id === t.winningOptionId);
                                  return `T${t.order} (${t.minuteMark}m): ${w ? w.title : t.title}`;
                                })
                                .join(" · ")
                            : sd.twists.length > 0
                              ? `${sd.twists.length} scheduled curveballs`
                              : "Standard match (no twists)"}
                        </td>
                      </tr>
                      {focusedBuilder && (
                        <tr>
                          <th>Focused Station</th>
                          <td>
                            <strong>
                              0{focusedBuilder.slot} {focusedBuilder.name}
                            </strong>{" "}
                            (@{focusedBuilder.handle}) · {focusedBuilder.gameTitle}: {focusedBuilder.gamePitch}
                          </td>
                        </tr>
                      )}
                      {focusedBuilder && (
                        <tr>
                          <th>Focused Stack</th>
                          <td>
                            <div className="cp-row" style={{ gap: 6 }}>
                              <span className="cp-tag">{focusedBuilder.engine}</span>
                              {focusedBuilder.aiStack.map((tool) => (
                                <span key={tool} className="cp-tag">
                                  {tool}
                                </span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                      <tr>
                        <th>All Stations</th>
                        <td>
                          <div className="cp-stack-sm" style={{ gap: 4 }}>
                            {sd.builders.map((b) => (
                              <div key={b.slot} style={{ fontSize: 12.5 }}>
                                <span className="cp-mono" style={{ fontWeight: 700, marginRight: 6 }}>
                                  0{b.slot}
                                </span>
                                <strong>{b.name}</strong> ({b.engine}) · <span className="cp-muted">{b.gameTitle}</span>
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </section>
              </div>

              {/* Right Rail: Pitch a Twist / Curveball Vote / Sealed Final Vote + Arena Chat */}
              <div className="cp-stack">
                {sd.status === "live" && activeTwist ? (
                  <section className="cp-card cp-card-accent">
                    <div className="cp-row-between" style={{ marginBottom: 8 }}>
                      <div>
                        <div className="cp-kicker">
                          TWIST {activeTwist.order} OF {sd.twists.length}
                        </div>
                        <h2 className="cp-display cp-display-md">Pitch a Twist · Vote Live</h2>
                      </div>
                      <span className="cp-pill cp-pill-live">
                        <span className="cp-live-dot" aria-hidden="true" />
                        OPEN
                      </span>
                    </div>
                    <p className="cp-muted" style={{ fontSize: 12.5, margin: "0 0 12px" }}>
                      Winner hits all {sd.builders.length} creators when the host locks this round.
                    </p>
                    <div className="cp-stack-sm">
                      {activeTwist.options.map((opt) => {
                        const tally = detail.twistTallies[activeTwist.id];
                        const count = tally?.counts[opt.id] ?? 0;
                        const pct = tally?.total ? Math.round((count / tally.total) * 100) : 0;
                        const selected = tally?.viewerChoice === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            className={`cp-poll-option ${selected ? "is-selected" : ""}`}
                            onClick={() => handleVoteTwist(activeTwist.id, opt.id)}
                            disabled={!data.session.profileId}
                          >
                            <span className="cp-poll-fill" style={{ width: `${pct}%` }} />
                            <div className="cp-poll-option-body">
                              <div>
                                <div style={{ fontWeight: 700, fontSize: 13 }}>{opt.title}</div>
                                <div className="cp-muted" style={{ fontSize: 12 }}>
                                  {opt.description}
                                </div>
                              </div>
                              <div style={{ textAlign: "right" }}>
                                <strong className="cp-mono">{pct}%</strong>
                                <div className="cp-mono cp-subtle" style={{ fontSize: 11 }}>
                                  {count}
                                </div>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <div className="cp-subtle cp-mono" style={{ fontSize: 11.5, marginTop: 10 }}>
                      {(detail.twistTallies[activeTwist.id]?.total ?? 0).toLocaleString("en-US")} votes · one per viewer
                    </div>
                  </section>
                ) : sd.status === "voting" || sd.status === "completed" ? (
                  <section className="cp-card cp-card-accent">
                    <div className="cp-kicker">FINAL VOTE</div>
                    <h2 className="cp-display cp-display-md" style={{ marginTop: 3 }}>
                      Who shipped the best game?
                    </h2>
                    <p className="cp-muted" style={{ fontSize: 12.5, margin: "6px 0 12px" }}>
                      {detail.finalVote.sealed
                        ? "One vote each. Change it until the window closes. The tally stays sealed."
                        : `Final tally unsealed (${detail.finalVote.total} total votes).`}
                    </p>
                    <div className="cp-stack-sm">
                      {sd.builders.map((b) => {
                        const count = detail.finalVote.counts?.[b.slot] ?? 0;
                        const pct =
                          !detail.finalVote.sealed && detail.finalVote.total > 0
                            ? Math.round((count / detail.finalVote.total) * 100)
                            : 0;
                        const selected = detail.finalVote.viewerChoice === b.slot;
                        return (
                          <button
                            key={b.slot}
                            type="button"
                            className={`cp-poll-option ${selected ? "is-selected" : ""}`}
                            onClick={() => handleFinalVote(b.slot)}
                            disabled={sd.status !== "voting" || !data.session.profileId}
                          >
                            {!detail.finalVote.sealed && <span className="cp-poll-fill" style={{ width: `${pct}%` }} />}
                            <div className="cp-poll-option-body">
                              <div className="cp-row">
                                <span className="cp-mono" style={{ color: "var(--cp-accent-text)", fontWeight: 800 }}>
                                  0{b.slot}
                                </span>
                                <div>
                                  <div style={{ fontWeight: 700 }}>{b.name}</div>
                                  <div className="cp-muted" style={{ fontSize: 12 }}>
                                    {b.gameTitle}
                                  </div>
                                </div>
                              </div>
                              <span className="cp-mono" style={{ fontWeight: 700 }}>
                                {!detail.finalVote.sealed ? `${pct}%` : selected ? "● Voted" : "○"}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ) : (
                  <section className="cp-card">
                    <div className="cp-kicker">CURVEBALL RAIL</div>
                    <h2 className="cp-display cp-display-md" style={{ marginTop: 3 }}>
                      Pitch a Twist
                    </h2>
                    <p className="cp-muted" style={{ fontSize: 12.5, margin: "6px 0 10px" }}>
                      No twist vote is open. Suggest a curveball for the next mark.
                    </p>
                    {data.session.profileId ? (
                      <form onSubmit={handlePitchTwist} className="cp-row">
                        <input
                          className="cp-input"
                          style={{ flex: 1 }}
                          maxLength={180}
                          placeholder="e.g. Reverse gravity for 10 minutes"
                          value={twistPitch}
                          onChange={(e) => setTwistPitch(e.target.value)}
                        />
                        <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
                          Pitch
                        </button>
                      </form>
                    ) : (
                      <div className="cp-subtle" style={{ fontSize: 12 }}>
                        Sign in to pitch a twist or vote when a ballot opens.
                      </div>
                    )}
                  </section>
                )}

                <section className="cp-card">
                  <div className="cp-row-between" style={{ marginBottom: 10 }}>
                    <h2 className="cp-display cp-display-md">Arena Chat</h2>
                    <span className="cp-mono cp-subtle" style={{ fontSize: 11.5 }}>
                      {detail.messages.length} msgs
                    </span>
                  </div>
                  <div className="cp-chat-feed">
                    {detail.messages.length === 0 ? (
                      <p className="cp-subtle" style={{ fontSize: 12.5, margin: 0 }}>
                        No arena messages yet.
                      </p>
                    ) : (
                      detail.messages.map((m) => (
                        <div key={m.id} className="cp-chat-line">
                          {m.role === "system" ? (
                            <div className="cp-notice" style={{ margin: "4px 0", padding: "7px 10px", fontSize: 12 }}>
                              {m.body}
                            </div>
                          ) : (
                            <>
                              <strong style={{ color: m.role === "host" ? "var(--cp-accent-text)" : "var(--cp-ink)" }}>
                                @{m.authorHandle}
                              </strong>{" "}
                              {m.role === "host" && <span className="cp-pill cp-pill-accent">HOST</span>}{" "}
                              <span className="cp-muted">{m.body}</span>
                            </>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                  {data.session.profileId && (
                    <form onSubmit={handleChat} className="cp-row" style={{ marginTop: 12 }}>
                      <input
                        className="cp-input"
                        style={{ flex: 1 }}
                        maxLength={400}
                        placeholder="Say something to the arena"
                        value={chatBody}
                        onChange={(e) => setChatBody(e.target.value)}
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
