import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { CreatorShell, formatCountdownParts, useClockTick } from "./CreatorShell";
import { FoundryVideoPlayer } from "../video/FoundryVideoPlayer";
import { getVideoStudioState, type CreatorVideoItem } from "../video/api";
import {
  addSeriesEpisode,
  createEpisodicSeries,
  createSeriesPoll,
  getEpisodicSeries,
  listEpisodicSeries,
  postSeriesTheory,
  setEpisodeProgress,
  setTheoryVerdict,
  toggleSeriesFollow,
  toggleTheoryVote,
  updateSeriesEpisode,
  voteSeriesPoll,
  type EpisodicSeriesDetail,
  type EpisodicSeriesSummary,
} from "./api";

export function EpisodicSeriesDirectoryPage() {
  const { data } = useApp();
  const navigate = useNavigate();
  const [items, setItems] = useState<EpisodicSeriesSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    tagline: "",
    description: "",
    genre: "",
    releaseSchedule: "",
    typicalLengthMinutes: "",
    accentColor: "#fcc800",
  });

  useEffect(() => {
    listEpisodicSeries()
      .then((res) => setItems(res.items))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load series."))
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await createEpisodicSeries({
        title: form.title,
        tagline: form.tagline,
        description: form.description,
        genre: form.genre,
        releaseSchedule: form.releaseSchedule,
        typicalLengthMinutes: Number(form.typicalLengthMinutes) || 30,
        accentColor: form.accentColor,
      });
      navigate(`/series/${encodeURIComponent(res.series.slug)}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create series.");
    }
  }

  return (
    <CreatorShell
      surface="series"
      register="series"
      rightSlot={
        data.session.profileId ? (
          <button type="button" className="cp-btn cp-btn-primary cp-btn-sm" onClick={() => setShowCreate((v) => !v)}>
            {showCreate ? "Close" : "Start a series"}
          </button>
        ) : null
      }
    >
      <div className="cp-container">
        <div className="cp-header-row">
          <div>
            <h1 className="cp-display cp-display-xl">Weekly Episodes</h1>
          </div>
          {data.session.profileId && (
            <button type="button" className="cp-btn cp-btn-primary cp-btn-sm" onClick={() => setShowCreate((v) => !v)}>
              {showCreate ? "Cancel" : "Start a series"}
            </button>
          )}
        </div>

        {error && <div className="cp-error">{error}</div>}

        {showCreate && (
          <form className="cp-card cp-card-accent" style={{ marginBottom: 20 }} onSubmit={handleCreate}>
            <h2 className="cp-display cp-display-md" style={{ marginBottom: 12 }}>
              Create an Episodic Game Series
            </h2>
            <div className="cp-form-grid">
              <div className="cp-field">
                <label className="cp-label">Series title</label>
                <input
                  className="cp-input"
                  required
                  placeholder="Enter series title"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Genre</label>
                <input
                  className="cp-input"
                  required
                  placeholder="e.g. Mystery, RPG, Sci-Fi"
                  value={form.genre}
                  onChange={(e) => setForm({ ...form, genre: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Weekly drop schedule</label>
                <input
                  className="cp-input"
                  required
                  placeholder="e.g. Fridays, 6:00 PM"
                  value={form.releaseSchedule}
                  onChange={(e) => setForm({ ...form, releaseSchedule: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Typical episode length (min)</label>
                <input
                  className="cp-input"
                  type="number"
                  min={5}
                  max={180}
                  placeholder="5 to 180"
                  value={form.typicalLengthMinutes}
                  onChange={(e) => setForm({ ...form, typicalLengthMinutes: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Show accent color</label>
                <input
                  className="cp-input"
                  type="color"
                  value={form.accentColor}
                  onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
                />
              </div>
            </div>
            <div className="cp-field">
              <label className="cp-label">Tagline</label>
              <input
                className="cp-input"
                required
                placeholder="Enter a short one-line hook"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              />
            </div>
            <div className="cp-field">
              <label className="cp-label">Premise</label>
              <textarea
                className="cp-textarea"
                required
                placeholder="Describe the ongoing story and what players come back for every week."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <button type="submit" className="cp-btn cp-btn-primary">
              Create series
            </button>
          </form>
        )}

        {loading ? (
          <p className="cp-muted">Loading episodic series…</p>
        ) : items.length === 0 ? (
          <div className="cp-empty-row">
            <span className="cp-muted" style={{ fontSize: 13 }}>
              No weekly series published yet.
            </span>
            {data.session.profileId ? (
              <button type="button" className="cp-btn cp-btn-primary cp-btn-sm" onClick={() => setShowCreate(true)}>
                Start a series
              </button>
            ) : (
              <Link to="/sign-in" className="cp-btn cp-btn-sm">
                Sign in to start a series
              </Link>
            )}
          </div>
        ) : (
          <div className="cp-grid-cards">
            {items.map((s) => (
              <Link key={s.id} to={`/series/${encodeURIComponent(s.slug)}`} className="cp-card cp-pillar-card">
                <div className="cp-stack-sm">
                  <div className="cp-row-between">
                    <span className="cp-pill cp-pill-accent">{s.genre}</span>
                    <span className="cp-mono cp-muted" style={{ fontSize: 12 }}>
                      {s.airedEpisodeCount} of {s.totalEpisodeCount} aired
                    </span>
                  </div>
                  <h2 className="cp-display cp-display-md" style={{ textTransform: "uppercase" }}>
                    {s.title}
                  </h2>
                  <p style={{ margin: 0, fontWeight: 600, fontSize: 13.5 }}>{s.tagline}</p>
                  <p className="cp-muted" style={{ margin: 0, fontSize: 12.5 }}>
                    Drops {s.releaseSchedule} · ~{s.typicalLengthMinutes} min
                  </p>
                </div>
                <div className="cp-row-between" style={{ paddingTop: 10, borderTop: "1px solid var(--cp-border)" }}>
                  <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                    {s.followerCount.toLocaleString("en-US")} followers
                  </span>
                  <span className="cp-link-accent">Open series &rarr;</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </CreatorShell>
  );
}

export function EpisodicSeriesDetailPage() {
  const { slug = "" } = useParams();
  const { data } = useApp();
  const nowMs = useClockTick(1000);
  const [detail, setDetail] = useState<EpisodicSeriesDetail | null>(null);
  const [revealSpoilers, setRevealSpoilers] = useState(false);
  const [verdictFilter, setVerdictFilter] = useState<"all" | "holding" | "confirmed" | "sunk">("all");
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [showRecap, setShowRecap] = useState(false);
  const [showCreatorDrawer, setShowCreatorDrawer] = useState(false);
  const [studioVideos, setStudioVideos] = useState<CreatorVideoItem[]>([]);
  const [openVideoEpId, setOpenVideoEpId] = useState<string | null>(null);
  const [theoryForm, setTheoryForm] = useState({ title: "", body: "", spoilerThroughEpisode: "1" });
  const [epForm, setEpForm] = useState({
    seasonNumber: "1",
    episodeNumber: "1",
    title: "",
    synopsis: "",
    durationMinutes: "30",
    airsAt: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 16),
    status: "aired" as "aired" | "scheduled",
    cliffhangerTeaser: "",
    recapSummary: "",
    videoId: "",
    withholdTitleUntilPreviousAirs: false,
  });
  const [pollForm, setPollForm] = useState({
    episodeNumber: "1",
    prompt: "",
    question: "",
    options: "",
  });
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!slug) return;
    getEpisodicSeries(slug, { revealSpoilers, verdict: verdictFilter })
      .then((res) => {
        setDetail(res);
        setTheoryForm((prev) => ({
          ...prev,
          spoilerThroughEpisode: String(Math.max(1, res.viewerProgress.highestCompletedEpisodeNumber || 1)),
        }));
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load series."));
  }, [slug, revealSpoilers, verdictFilter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!detail?.isCreator || !showCreatorDrawer || typeof getVideoStudioState !== "function") return;
    getVideoStudioState()
      .then((res) =>
        setStudioVideos(
          (res.videos || []).filter((v) => v.status !== "removed" && v.visibility !== "private"),
        ),
      )
      .catch(() => undefined);
  }, [detail?.isCreator, showCreatorDrawer]);

  async function handleFollow() {
    setError(null);
    try {
      await toggleSeriesFollow(slug);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update follow.");
    }
  }

  async function handleToggleEpisodePlayed(episodeId: string, currentlyCompleted: boolean) {
    setError(null);
    try {
      await setEpisodeProgress(slug, episodeId, !currentlyCompleted);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not save episode progress.");
    }
  }

  async function handleAirEpisode(episodeId: string) {
    setError(null);
    try {
      await updateSeriesEpisode(slug, episodeId, { status: "aired" });
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not publish episode.");
    }
  }

  async function handleAddEpisode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await addSeriesEpisode(slug, {
        seasonNumber: Number(epForm.seasonNumber) || 1,
        episodeNumber: Number(epForm.episodeNumber) || 1,
        title: epForm.title,
        synopsis: epForm.synopsis,
        durationMinutes: Number(epForm.durationMinutes) || 30,
        airsAt: new Date(epForm.airsAt).toISOString(),
        status: epForm.status,
        cliffhangerTeaser: epForm.cliffhangerTeaser,
        recapSummary: epForm.recapSummary,
        videoId: epForm.videoId || null,
        withholdTitleUntilPreviousAirs: epForm.withholdTitleUntilPreviousAirs,
      });
      setEpForm((prev) => ({
        ...prev,
        episodeNumber: String((Number(prev.episodeNumber) || 1) + 1),
        title: "",
        synopsis: "",
        cliffhangerTeaser: "",
        recapSummary: "",
        videoId: "",
      }));
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not add episode.");
    }
  }

  async function handleCreatePoll(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const options = pollForm.options
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      await createSeriesPoll(slug, {
        episodeNumber: Number(pollForm.episodeNumber) || 1,
        prompt: pollForm.prompt,
        question: pollForm.question,
        options,
      });
      setPollForm({ episodeNumber: "1", prompt: "", question: "", options: "" });
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create cliffhanger poll.");
    }
  }

  async function handlePostTheory(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await postSeriesTheory(slug, {
        title: theoryForm.title,
        body: theoryForm.body,
        spoilerThroughEpisode: Number(theoryForm.spoilerThroughEpisode) || 1,
        evidenceEpisodes: [Number(theoryForm.spoilerThroughEpisode) || 1],
      });
      setTheoryForm((prev) => ({ ...prev, title: "", body: "" }));
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not post theory.");
    }
  }

  async function handleTheoryVote(theoryId: string) {
    setError(null);
    try {
      await toggleTheoryVote(slug, theoryId);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not upvote theory.");
    }
  }

  async function handleSetVerdict(theoryId: string, verdict: "holding" | "confirmed" | "sunk") {
    setError(null);
    try {
      const reply = window.prompt("Optional creator reply (leave blank to skip):") || undefined;
      await setTheoryVerdict(slug, theoryId, {
        verdict,
        verdictEpisode: detail?.episodes.filter((e) => e.status === "aired").length || 1,
        ...(reply ? { creatorReply: reply } : {}),
      });
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update verdict.");
    }
  }

  async function handlePollVote(pollId: string, optionId: string) {
    setError(null);
    try {
      await voteSeriesPoll(slug, pollId, optionId);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not cast poll vote.");
    }
  }

  const series = detail?.series;
  const seasonEpisodes = (detail?.episodes ?? []).filter((e) => e.seasonNumber === selectedSeason);
  const airedCount = (detail?.episodes ?? []).filter((e) => e.status === "aired").length;
  const completedCount = detail?.viewerProgress.completedEpisodeIds.length ?? 0;
  const completionPct = airedCount > 0 ? Math.min(100, Math.round((completedCount / airedCount) * 100)) : 0;
  const nextCountdown = formatCountdownParts(detail?.nextEpisode?.airsAt ?? null, nowMs);
  const shieldEnabled = Boolean(detail?.spoilerShield.active);

  return (
    <CreatorShell
      surface="series"
      register="series"
      accentColor={series?.accentColor}
      rightSlot={
        detail?.isCreator ? (
          <button
            type="button"
            className="cp-btn cp-btn-primary cp-btn-sm"
            onClick={() => setShowCreatorDrawer((v) => !v)}
          >
            Creator studio
          </button>
        ) : null
      }
    >
      <div className="cp-container">
        {error && <div className="cp-error">{error}</div>}
        {!detail || !series ? (
          <p className="cp-muted">Loading series…</p>
        ) : (
          <>
            {/* Series Header Panel (strict light/dark parity) */}
            <section className="cp-series-hero">
              <div className="cp-grid-2">
                <div className="cp-stack">
                  <div className="cp-row">
                    <Link to="/series" className="cp-back-link">
                      &larr; All Series
                    </Link>
                    <span className="cp-pill cp-pill-accent">{series.genre}</span>
                    <span className="cp-kicker">WEEKLY EPISODIC</span>
                  </div>
                  <h1 className="cp-display cp-display-xl" style={{ textTransform: "uppercase" }}>
                    {series.title}
                  </h1>
                  <p style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{series.tagline}</p>
                  <p className="cp-muted" style={{ margin: 0, maxWidth: 640, lineHeight: 1.55, fontSize: 13.5 }}>
                    {series.description}
                  </p>

                  <div className="cp-stat-strip" style={{ marginBottom: 0 }}>
                    <div className="cp-stat-cell">
                      <span className="cp-stat-label">Drops</span>
                      <strong style={{ fontSize: 13 }}>{series.releaseSchedule}</strong>
                    </div>
                    <div className="cp-stat-cell">
                      <span className="cp-stat-label">Length</span>
                      <strong className="cp-mono" style={{ fontSize: 13 }}>
                        ~{series.typicalLengthMinutes} min
                      </strong>
                    </div>
                    <div className="cp-stat-cell">
                      <span className="cp-stat-label">Aired</span>
                      <strong className="cp-mono" style={{ fontSize: 13 }}>
                        {airedCount} / {detail.episodes.length}
                      </strong>
                    </div>
                    <div className="cp-stat-cell">
                      <span className="cp-stat-label">Saves</span>
                      <strong style={{ fontSize: 13 }}>
                        {series.savesCarryOver ? "Carry over" : "Standalone"}
                      </strong>
                    </div>
                  </div>

                  <div className="cp-row">
                    <button
                      type="button"
                      className={`cp-btn ${detail.viewerFollowing ? "" : "cp-btn-primary"}`}
                      onClick={handleFollow}
                      disabled={!data.session.profileId}
                    >
                      {detail.viewerFollowing ? "Following series" : "Follow series"}
                    </button>
                    {detail.recapItems.length > 0 && (
                      <button type="button" className="cp-btn" onClick={() => setShowRecap((v) => !v)}>
                        {showRecap ? "Hide recap" : "Your recap"}
                      </button>
                    )}
                    <span className="cp-muted" style={{ fontSize: 12.5 }}>
                      <strong>{detail.creator.name}</strong> · {series.creatorStudioLabel} ·{" "}
                      <span className="cp-mono">{series.followerCount.toLocaleString("en-US")}</span> followers
                    </span>
                  </div>
                </div>

                {/* Next Episode Countdown Card */}
                <aside className="cp-card-recessed">
                  <div className="cp-kicker">NEXT EPISODE DROP</div>
                  {detail.nextEpisode ? (
                    <>
                      <h3 className="cp-display cp-display-md" style={{ marginTop: 6 }}>
                        Ep {detail.nextEpisode.episodeNumber}: {detail.nextEpisode.title}
                      </h3>
                      <div className="cp-countdown-boxes" aria-label="Countdown to next episode">
                        <div className="cp-countdown-cell">
                          <div className="cp-countdown-val">{nextCountdown.days}</div>
                          <div className="cp-kicker">DAYS</div>
                        </div>
                        <div className="cp-countdown-cell">
                          <div className="cp-countdown-val">{nextCountdown.hours}</div>
                          <div className="cp-kicker">HRS</div>
                        </div>
                        <div className="cp-countdown-cell">
                          <div className="cp-countdown-val">{nextCountdown.minutes}</div>
                          <div className="cp-kicker">MIN</div>
                        </div>
                        <div className="cp-countdown-cell">
                          <div className="cp-countdown-val">{nextCountdown.seconds}</div>
                          <div className="cp-kicker">SEC</div>
                        </div>
                      </div>
                      {detail.nextEpisode.cliffhangerTeaser && (
                        <p className="cp-muted" style={{ fontSize: 12.5, margin: "8px 0 0" }}>
                          {detail.nextEpisode.cliffhangerTeaser}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="cp-muted" style={{ fontSize: 13, marginTop: 8, marginBottom: 0 }}>
                      All announced episodes have aired. Follow to get notified when the next episode is scheduled.
                    </p>
                  )}
                </aside>
              </div>
            </section>

            {showRecap && detail.recapItems.length > 0 && (
              <section className="cp-card cp-card-accent" style={{ marginBottom: 18 }}>
                <h2 className="cp-display cp-display-md" style={{ marginBottom: 10 }}>
                  Previously on {series.title}
                </h2>
                <div className="cp-stack-sm">
                  {detail.recapItems.map((item) => (
                    <div key={item.episodeNumber} style={{ fontSize: 13 }}>
                      <strong>
                        Episode {item.episodeNumber} ({item.title}):
                      </strong>{" "}
                      <span className="cp-muted">{item.summary}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {detail.isCreator && showCreatorDrawer && (
              <div className="cp-grid-2" style={{ marginBottom: 20 }}>
                <form className="cp-card cp-card-accent" onSubmit={handleAddEpisode}>
                  <h2 className="cp-display cp-display-md" style={{ marginBottom: 10 }}>
                    Add Episode
                  </h2>
                  <div className="cp-form-grid">
                    <div className="cp-field">
                      <label className="cp-label">Season</label>
                      <input
                        className="cp-input"
                        type="number"
                        min={1}
                        value={epForm.seasonNumber}
                        onChange={(e) => setEpForm({ ...epForm, seasonNumber: e.target.value })}
                      />
                    </div>
                    <div className="cp-field">
                      <label className="cp-label">Episode #</label>
                      <input
                        className="cp-input"
                        type="number"
                        min={1}
                        value={epForm.episodeNumber}
                        onChange={(e) => setEpForm({ ...epForm, episodeNumber: e.target.value })}
                      />
                    </div>
                    <div className="cp-field">
                      <label className="cp-label">Status</label>
                      <select
                        className="cp-select"
                        value={epForm.status}
                        onChange={(e) => setEpForm({ ...epForm, status: e.target.value as "aired" | "scheduled" })}
                      >
                        <option value="aired">Aired (playable now)</option>
                        <option value="scheduled">Scheduled (upcoming)</option>
                      </select>
                    </div>
                    <div className="cp-field">
                      <label className="cp-label">Air date/time</label>
                      <input
                        className="cp-input"
                        type="datetime-local"
                        value={epForm.airsAt}
                        onChange={(e) => setEpForm({ ...epForm, airsAt: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Episode title</label>
                    <input
                      className="cp-input"
                      required
                      value={epForm.title}
                      onChange={(e) => setEpForm({ ...epForm, title: e.target.value })}
                    />
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Synopsis</label>
                    <textarea
                      className="cp-textarea"
                      required
                      value={epForm.synopsis}
                      onChange={(e) => setEpForm({ ...epForm, synopsis: e.target.value })}
                    />
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Recap line (optional)</label>
                    <input
                      className="cp-input"
                      value={epForm.recapSummary}
                      onChange={(e) => setEpForm({ ...epForm, recapSummary: e.target.value })}
                    />
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Attach Foundry video / devlog (optional)</label>
                    <select
                      className="cp-select"
                      value={epForm.videoId}
                      onChange={(e) => setEpForm({ ...epForm, videoId: e.target.value })}
                    >
                      <option value="">No attached video</option>
                      {studioVideos.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.title} ({v.status})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="cp-field">
                    <label className="cp-row" style={{ cursor: "pointer", fontSize: 13 }}>
                      <input
                        type="checkbox"
                        checked={epForm.withholdTitleUntilPreviousAirs}
                        onChange={(e) => setEpForm({ ...epForm, withholdTitleUntilPreviousAirs: e.target.checked })}
                      />
                      Withhold episode title until the previous episode airs
                    </label>
                  </div>
                  <button type="submit" className="cp-btn cp-btn-primary">
                    Save episode
                  </button>
                </form>

                <form className="cp-card" onSubmit={handleCreatePoll}>
                  <h2 className="cp-display cp-display-md" style={{ marginBottom: 10 }}>
                    Open Cliffhanger Poll
                  </h2>
                  <div className="cp-field">
                    <label className="cp-label">After Episode #</label>
                    <input
                      className="cp-input"
                      type="number"
                      min={1}
                      value={pollForm.episodeNumber}
                      onChange={(e) => setPollForm({ ...pollForm, episodeNumber: e.target.value })}
                    />
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Cliffhanger beat</label>
                    <input
                      className="cp-input"
                      required
                      placeholder="A light comes on in the lighthouse."
                      value={pollForm.prompt}
                      onChange={(e) => setPollForm({ ...pollForm, prompt: e.target.value })}
                    />
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Question</label>
                    <input
                      className="cp-input"
                      required
                      placeholder="Who lit it? Vote before Friday."
                      value={pollForm.question}
                      onChange={(e) => setPollForm({ ...pollForm, question: e.target.value })}
                    />
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Choices (comma separated)</label>
                    <input
                      className="cp-input"
                      required
                      placeholder="Ada's mother, The harbormaster, Nobody"
                      value={pollForm.options}
                      onChange={(e) => setPollForm({ ...pollForm, options: e.target.value })}
                    />
                  </div>
                  <button type="submit" className="cp-btn cp-btn-primary">
                    Publish poll
                  </button>
                </form>
              </div>
            )}

            {/* Structured Episode Tracker */}
            <section className="cp-card cp-card-flush" style={{ marginBottom: 24 }}>
              <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--cp-border)", background: "var(--cp-surface-2)" }}>
                <div className="cp-row-between">
                  <div className="cp-row" style={{ gap: 8 }}>
                    <span className="cp-kicker">EPISODE TRACKER</span>
                    {series.seasons.map((season) => (
                      <button
                        key={season.number}
                        type="button"
                        className={`cp-btn cp-btn-sm ${selectedSeason === season.number ? "cp-btn-primary" : "cp-btn-ghost"}`}
                        onClick={() => setSelectedSeason(season.number)}
                      >
                        Season {season.number} · {season.status}
                      </button>
                    ))}
                  </div>
                  <span className="cp-mono cp-muted" style={{ fontSize: 12 }}>
                    Progress: {completedCount}/{airedCount} aired ({completionPct}%) · Through Ep{" "}
                    {detail.viewerProgress.highestCompletedEpisodeNumber}
                  </span>
                </div>
                <div className="cp-progress-track" style={{ margin: "10px 0 0" }}>
                  <div className="cp-progress-fill" style={{ width: `${completionPct}%` }} />
                </div>
              </div>

              {seasonEpisodes.length === 0 ? (
                <div style={{ padding: 18 }} className="cp-muted">
                  No episodes added to this season yet.
                </div>
              ) : (
                seasonEpisodes.map((ep) => (
                  <React.Fragment key={ep.id}>
                    <div className="cp-episode-row">
                      <div className="cp-episode-num">E{String(ep.episodeNumber).padStart(2, "0")}</div>
                      <div>
                        <div className="cp-row" style={{ gap: 8 }}>
                          <strong style={{ fontSize: 15 }}>{ep.title}</strong>
                          {ep.status === "scheduled" && <span className="cp-pill">UPCOMING</span>}
                          {ep.completed && <span className="cp-pill cp-pill-success">Completed</span>}
                          {ep.attachedVideo && <span className="cp-pill cp-pill-accent">DEVLOG VIDEO</span>}
                        </div>
                        <p className="cp-muted" style={{ margin: "4px 0 5px", fontSize: 13 }}>
                          {ep.synopsis}
                        </p>
                        <div className="cp-kicker">
                          EPISODE {ep.episodeNumber} ·{" "}
                          {new Date(ep.airsAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })} ·{" "}
                          {ep.durationMinutes} MIN
                        </div>
                      </div>
                      <div className="cp-row">
                        {ep.attachedVideo?.playbackUrl && (
                          <button
                            type="button"
                            className={`cp-btn cp-btn-sm ${openVideoEpId === ep.id ? "cp-btn-primary" : ""}`}
                            onClick={() => setOpenVideoEpId((prev) => (prev === ep.id ? null : ep.id))}
                          >
                            {openVideoEpId === ep.id ? "Hide video" : "Watch video"}
                          </button>
                        )}
                        {ep.status === "aired" && ep.playUrl && (
                          <a
                            href={ep.playUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="cp-btn cp-btn-primary cp-btn-sm"
                          >
                            ▶ Play
                          </a>
                        )}
                        {ep.status === "aired" && data.session.profileId && (
                          <button
                            type="button"
                            className="cp-btn cp-btn-sm"
                            onClick={() => handleToggleEpisodePlayed(ep.id, Boolean(ep.completed))}
                          >
                            {ep.completed ? "Completed ✓" : "Mark played"}
                          </button>
                        )}
                        {ep.status === "scheduled" && detail.isCreator && (
                          <button
                            type="button"
                            className="cp-btn cp-btn-primary cp-btn-sm"
                            onClick={() => handleAirEpisode(ep.id)}
                          >
                            Air episode now
                          </button>
                        )}
                      </div>
                    </div>
                    {openVideoEpId === ep.id && ep.attachedVideo?.playbackUrl && (
                      <div style={{ padding: "12px 16px 16px", borderTop: "1px solid var(--cp-border)", background: "var(--cp-surface-2)" }}>
                        <FoundryVideoPlayer
                          src={ep.attachedVideo.playbackUrl}
                          poster={ep.attachedVideo.thumbnailUrl}
                          title={ep.attachedVideo.title}
                        />
                        <div className="cp-row-between" style={{ marginTop: 8 }}>
                          <span className="cp-muted" style={{ fontSize: 12.5 }}>
                            {ep.attachedVideo.title}
                          </span>
                          <Link to={`/watch/${encodeURIComponent(ep.attachedVideo.id)}`} className="cp-btn cp-btn-sm">
                            Open watch page
                          </Link>
                        </div>
                      </div>
                    )}
                  </React.Fragment>
                ))
              )}
            </section>

            {/* Community: Spoiler Shield Switch + Cliffhanger Poll + Theory Board */}
            <section>
              <div className="cp-header-row">
                <div>
                  <div className="cp-kicker">COMMUNITY · BETWEEN EPISODES</div>
                  <h2 className="cp-display cp-display-lg">Theory Board</h2>
                  <p className="cp-muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
                    Discuss clues tagged by episode. Creator verdicts update as new episodes air.
                  </p>
                </div>

                {/* Accessible Spoiler Shield Switch */}
                <div className="cp-spoiler-banner">
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>Spoiler Shield</div>
                    <div className="cp-muted cp-mono" style={{ fontSize: 11.5 }}>
                      {shieldEnabled
                        ? `Shielding past Ep ${detail.spoilerShield.throughEpisode} (${detail.spoilerShield.hiddenCount} hidden)`
                        : "Showing all episodes"}
                    </div>
                  </div>
                  {!detail.isCreator && (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={shieldEnabled}
                      aria-label="Toggle Spoiler Shield"
                      className="cp-switch"
                      onClick={() => setRevealSpoilers((v) => !v)}
                    >
                      <span className="cp-switch-track">
                        <span className="cp-switch-thumb" />
                      </span>
                      <span>{shieldEnabled ? "On" : "Off"}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="cp-grid-2">
                {/* Theory Board */}
                <div className="cp-stack">
                  <div className="cp-row">
                    {(["all", "holding", "confirmed", "sunk"] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        className={`cp-btn cp-btn-sm ${verdictFilter === tab ? "cp-btn-primary" : "cp-btn-ghost"}`}
                        onClick={() => setVerdictFilter(tab)}
                      >
                        {tab === "all"
                          ? "All"
                          : tab === "holding"
                            ? "Holding water"
                            : tab === "confirmed"
                              ? "Confirmed"
                              : "Sunk"}
                      </button>
                    ))}
                  </div>

                  {detail.theories.length === 0 ? (
                    <div className="cp-card">
                      <p className="cp-muted" style={{ margin: 0, fontSize: 13.5 }}>
                        {detail.spoilerShield.hiddenCount > 0
                          ? `Mark episodes as played above or toggle Spoiler Shield to view ${detail.spoilerShield.hiddenCount} hidden theories.`
                          : "No theories submitted yet. Post the first one on the right."}
                      </p>
                    </div>
                  ) : (
                    detail.theories.map((t) => (
                      <article key={t.id} className="cp-card">
                        <div className="cp-pitch-row" style={{ background: "transparent", border: 0, padding: 0 }}>
                          <button
                            type="button"
                            className={`cp-vote-btn ${t.viewerVoted ? "is-voted" : ""}`}
                            onClick={() => handleTheoryVote(t.id)}
                            disabled={!data.session.profileId}
                          >
                            <span>&uarr;</span>
                            <span>{t.voteCount}</span>
                          </button>
                          <div className="cp-stack-sm" style={{ gap: 6 }}>
                            <div className="cp-row-between">
                              <div className="cp-row">
                                <span
                                  className={`cp-pill ${
                                    t.verdict === "confirmed"
                                      ? "cp-pill-success"
                                      : t.verdict === "sunk"
                                        ? "cp-pill-danger"
                                        : "cp-pill-accent"
                                  }`}
                                >
                                  {t.verdict === "confirmed"
                                    ? `Confirmed${t.verdictEpisode ? ` in Ep ${t.verdictEpisode}` : ""}`
                                    : t.verdict === "sunk"
                                      ? `Sunk${t.verdictEpisode ? ` in Ep ${t.verdictEpisode}` : ""}`
                                      : "Holding water"}
                                </span>
                                <span className="cp-mono cp-subtle" style={{ fontSize: 11.5 }}>
                                  Spoilers through Ep {t.spoilerThroughEpisode}
                                </span>
                              </div>
                              {detail.isCreator && (
                                <div className="cp-row" style={{ gap: 4 }}>
                                  <button
                                    type="button"
                                    className="cp-btn cp-btn-sm cp-btn-ghost"
                                    onClick={() => handleSetVerdict(t.id, "confirmed")}
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    className="cp-btn cp-btn-sm cp-btn-ghost"
                                    onClick={() => handleSetVerdict(t.id, "sunk")}
                                  >
                                    Sink
                                  </button>
                                </div>
                              )}
                            </div>
                            <h3 style={{ margin: 0, fontSize: 16 }}>{t.title}</h3>
                            <p className="cp-muted" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55 }}>
                              {t.body}
                            </p>
                            {t.creatorReply && (
                              <div className="cp-creator-reply">
                                <span className="cp-pill cp-pill-accent" style={{ marginRight: 8 }}>
                                  {detail.creator.name} · CREATOR
                                </span>
                                {t.creatorReply}
                              </div>
                            )}
                            <div className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                              @{t.authorHandle}
                            </div>
                          </div>
                        </div>
                      </article>
                    ))
                  )}
                </div>

                {/* Right Rail: Cliffhanger Poll + Float a Theory */}
                <div className="cp-stack">
                  {detail.activePoll && (
                    <section className="cp-card cp-card-accent">
                      <div className="cp-kicker">EPISODE {detail.activePoll.episodeNumber} CLIFFHANGER</div>
                      <h3 className="cp-display cp-display-md" style={{ marginTop: 4 }}>
                        {detail.activePoll.prompt}
                      </h3>
                      <p className="cp-muted" style={{ fontSize: 13, margin: "6px 0 12px" }}>
                        {detail.activePoll.question}
                      </p>
                      <div className="cp-stack-sm">
                        {detail.activePoll.options.map((opt) => {
                          const count = detail.activePoll!.counts[opt.id] ?? 0;
                          const pct = detail.activePoll!.totalVotes
                            ? Math.round((count / detail.activePoll!.totalVotes) * 100)
                            : 0;
                          const selected = detail.activePoll!.viewerOptionId === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              className={`cp-poll-option ${selected ? "is-selected" : ""}`}
                              onClick={() => handlePollVote(detail.activePoll!.id, opt.id)}
                              disabled={!data.session.profileId}
                            >
                              <span className="cp-poll-fill" style={{ width: `${pct}%` }} />
                              <div className="cp-poll-option-body">
                                <span>{opt.label}</span>
                                <strong className="cp-mono">{pct}%</strong>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      <div className="cp-subtle cp-mono" style={{ fontSize: 11.5, marginTop: 10 }}>
                        {detail.activePoll.totalVotes.toLocaleString("en-US")} votes
                      </div>
                    </section>
                  )}

                  {data.session.profileId && (
                    <form className="cp-card" onSubmit={handlePostTheory}>
                      <h3 className="cp-display cp-display-md" style={{ marginBottom: 10 }}>
                        Submit a theory
                      </h3>
                      <div className="cp-field">
                        <label className="cp-label">Headline</label>
                        <input
                          className="cp-input"
                          required
                          placeholder="What do you think happened?"
                          value={theoryForm.title}
                          onChange={(e) => setTheoryForm({ ...theoryForm, title: e.target.value })}
                        />
                      </div>
                      <div className="cp-field">
                        <label className="cp-label">Evidence &amp; theory</label>
                        <textarea
                          className="cp-textarea"
                          required
                          placeholder="Cite clues from the episodes you played…"
                          value={theoryForm.body}
                          onChange={(e) => setTheoryForm({ ...theoryForm, body: e.target.value })}
                        />
                      </div>
                      <div className="cp-row-between">
                        <label className="cp-row" style={{ fontSize: 12.5 }}>
                          <span className="cp-muted">Spoilers through Ep</span>
                          <input
                            className="cp-input"
                            style={{ width: 64, padding: "5px 8px" }}
                            type="number"
                            min={1}
                            max={100}
                            value={theoryForm.spoilerThroughEpisode}
                            onChange={(e) => setTheoryForm({ ...theoryForm, spoilerThroughEpisode: e.target.value })}
                          />
                        </label>
                        <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
                          Post theory
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </CreatorShell>
  );
}
