import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { CreatorShell, formatCountdownParts, formatMoneyCents, useClockTick } from "./CreatorShell";
import {
  backCreatorSprint,
  castSprintBallot,
  createCreatorSprint,
  createSprintVote,
  getCreatorSprint,
  listCreatorSprints,
  postSprintLog,
  updateSprintState,
  type CreatorSprintDetail,
  type CreatorSprintSummary,
} from "./api";

export function MicroSprintDirectoryPage() {
  const { data } = useApp();
  const navigate = useNavigate();
  const [items, setItems] = useState<CreatorSprintSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    slug: "",
    title: "",
    tagline: "",
    category: "Game prototype",
    studioName: "",
    durationDays: "7",
    goalDollars: "4000",
    deliverableSummary: "Playable prototype unlocked for every backer when the countdown hits zero.",
  });

  useEffect(() => {
    listCreatorSprints()
      .then((res) => setItems(res.items))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load sprints."))
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const days = Number(form.durationDays) || 7;
    const now = new Date();
    const unlocksAt = new Date(now.getTime() + days * 86_400_000);
    try {
      const res = await createCreatorSprint({
        slug: form.slug,
        title: form.title,
        tagline: form.tagline,
        category: form.category,
        studioName: form.studioName,
        durationDays: days,
        goalCents: Math.max(0, Math.round((Number(form.goalDollars) || 0) * 100)),
        pledgeTiersCents: [0, 500, 1000, 2500],
        startsAt: now.toISOString(),
        unlocksAt: unlocksAt.toISOString(),
        deliverableSummary: form.deliverableSummary,
        milestones: [
          { title: "Core loop playable", targetDay: 2 },
          { title: "Backer-voted mechanic", targetDay: Math.max(3, Math.floor(days / 2) + 1) },
          { title: "Sound and polish pass", targetDay: Math.max(4, days - 1) },
          { title: "Finished build ships to backers", targetDay: days },
        ],
      });
      navigate(`/sprints/${encodeURIComponent(res.sprint.slug)}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create sprint.");
    }
  }

  return (
    <CreatorShell
      surface="sprints"
      register="editorial"
      rightSlot={
        data.session.profileId ? (
          <button type="button" className="cp-btn cp-btn-sm" onClick={() => setShowCreate((v) => !v)}>
            {showCreate ? "Close" : "Start a sprint"}
          </button>
        ) : null
      }
    >
      <div className="cp-container">
        <div className="cp-header-row">
          <div>
            <div className="cp-kicker">AUDIENCE-BACKED MICRO-SPRINTS</div>
            <h1 className="cp-display cp-display-xl">Short Sprints, Fast Drops</h1>
            <p className="cp-muted" style={{ margin: "8px 0 0", maxWidth: 660 }}>
              7 to 14 day sprints built in the open. Back a creator, vote on direction each day, and unlock the finished
              build when the countdown ends.
            </p>
          </div>
          {data.session.profileId && (
            <button type="button" className="cp-btn cp-btn-primary" onClick={() => setShowCreate((v) => !v)}>
              {showCreate ? "Cancel" : "Pitch a micro-sprint"}
            </button>
          )}
        </div>

        {error && <div className="cp-error">{error}</div>}

        {showCreate && (
          <form className="cp-card cp-card-accent" style={{ marginBottom: 24 }} onSubmit={handleCreate}>
            <h2 className="cp-display cp-display-md" style={{ marginBottom: 12 }}>
              Start a Micro-Sprint
            </h2>
            <div className="cp-form-grid">
              <div className="cp-field">
                <label className="cp-label">Sprint slug</label>
                <input
                  className="cp-input"
                  required
                  placeholder="lantern-deep"
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Title</label>
                <input
                  className="cp-input"
                  required
                  placeholder="Lantern Deep"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Category</label>
                <input
                  className="cp-input"
                  required
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Sprint length (days)</label>
                <input
                  className="cp-input"
                  type="number"
                  min={3}
                  max={30}
                  value={form.durationDays}
                  onChange={(e) => setForm({ ...form, durationDays: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Funding goal (USD)</label>
                <input
                  className="cp-input"
                  type="number"
                  min={0}
                  value={form.goalDollars}
                  onChange={(e) => setForm({ ...form, goalDollars: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Studio label (optional)</label>
                <input
                  className="cp-input"
                  placeholder="Small Hours Games"
                  value={form.studioName}
                  onChange={(e) => setForm({ ...form, studioName: e.target.value })}
                />
              </div>
            </div>
            <div className="cp-field">
              <label className="cp-label">Pitch</label>
              <textarea
                className="cp-textarea"
                required
                placeholder="A one-button diving roguelike built in the open in 7 days."
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              />
            </div>
            <button type="submit" className="cp-btn cp-btn-primary">
              Launch micro-sprint
            </button>
          </form>
        )}

        {loading ? (
          <p className="cp-muted">Loading sprints…</p>
        ) : items.length === 0 ? (
          <div className="cp-card">
            <h2 className="cp-display cp-display-md">No micro-sprints running yet</h2>
            <p className="cp-muted" style={{ marginTop: 6 }}>
              Start a 7 or 14 day sprint to test daily logs, backer polls, milestones, and timed unlocks.
            </p>
          </div>
        ) : (
          <div className="cp-grid-cards">
            {items.map((s) => (
              <Link key={s.id} to={`/sprints/${encodeURIComponent(s.slug)}`} className="cp-card cp-pillar-card">
                <div className="cp-stack-sm">
                  <div className="cp-row-between">
                    <span className="cp-pill">{s.category}</span>
                    <span className="cp-mono cp-muted" style={{ fontSize: 12 }}>
                      {s.durationDays}-day sprint · {s.backerCount} backers
                    </span>
                  </div>
                  <h2 className="cp-display cp-display-md">{s.title}</h2>
                  <p className="cp-muted" style={{ margin: 0, fontSize: 13.5 }}>
                    {s.tagline}
                  </p>
                </div>
                <div className="cp-row-between" style={{ paddingTop: 10, borderTop: "1px solid var(--cp-border)" }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{s.creator.name}</span>
                  <span style={{ color: "var(--cp-accent)", fontWeight: 700, fontSize: 13 }}>View sprint &rarr;</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </CreatorShell>
  );
}

export function MicroSprintDetailPage() {
  const { slug = "" } = useParams();
  const { data } = useApp();
  const nowMs = useClockTick(1000);
  const [detail, setDetail] = useState<CreatorSprintDetail | null>(null);
  const [selectedTier, setSelectedTier] = useState<number>(0);
  const [showStudio, setShowStudio] = useState(false);
  const [logForm, setLogForm] = useState({ dayNumber: "1", title: "", body: "", milestoneLabel: "" });
  const [voteForm, setVoteForm] = useState({
    dayNumber: "1",
    question: "",
    subtitle: "The winner gets built next.",
    optionsText: "The Angler | Hunts whatever carries a light\nThe Wreck | A sunken ship that wakes up",
  });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!slug) return;
    getCreatorSprint(slug)
      .then((res) => {
        setDetail(res);
        setSelectedTier((prev) =>
          res.sprint.pledgeTiersCents.includes(prev) ? prev : (res.sprint.pledgeTiersCents[0] ?? 0),
        );
        setLogForm((prev) => ({ ...prev, dayNumber: String(res.currentDay) }));
        setVoteForm((prev) => ({ ...prev, dayNumber: String(res.currentDay) }));
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load sprint."));
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleBack() {
    setError(null);
    setNotice(null);
    try {
      await backCreatorSprint(slug, selectedTier);
      setNotice("You are backed in. Daily backer votes are now unlocked for this sprint.");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not back sprint.");
    }
  }

  async function handlePostLog(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await postSprintLog(slug, {
        dayNumber: Number(logForm.dayNumber) || 1,
        title: logForm.title,
        body: logForm.body,
        milestoneLabel: logForm.milestoneLabel.trim() || null,
      });
      setLogForm((prev) => ({ ...prev, title: "", body: "", milestoneLabel: "" }));
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not publish daily log.");
    }
  }

  async function handleCreateVote(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const options = voteForm.optionsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [title, description] = line.split("|").map((p) => p.trim());
        return { title: title || line, description: description || "Option for the next day's build." };
      });
    try {
      await createSprintVote(slug, {
        dayNumber: Number(voteForm.dayNumber) || 1,
        question: voteForm.question,
        subtitle: voteForm.subtitle,
        closesAt: new Date(Date.now() + 12 * 3600_000).toISOString(),
        options,
      });
      setVoteForm((prev) => ({ ...prev, question: "" }));
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not publish daily vote.");
    }
  }

  async function handleBallot(voteId: string, optionId: string) {
    setError(null);
    try {
      await castSprintBallot(slug, voteId, optionId);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not cast vote.");
    }
  }

  async function handleToggleMilestone(milestoneId: string, currentStatus: string) {
    setError(null);
    const nextStatus = currentStatus === "done" ? "in_progress" : "done";
    try {
      await updateSprintState(slug, {
        milestoneId,
        milestoneStatus: nextStatus,
        completedDay: nextStatus === "done" ? detail?.currentDay ?? 1 : null,
      });
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update milestone.");
    }
  }

  async function handleUnlockBuild() {
    const url = window.prompt("Enter HTTPS download or playable build URL for backers:");
    if (!url) return;
    setError(null);
    try {
      await updateSprintState(slug, { status: "unlocked", deliverableUrl: url.trim() });
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not unlock sprint build.");
    }
  }

  const sprint = detail?.sprint;
  const countdown = formatCountdownParts(sprint?.unlocksAt ?? null, nowMs);
  const fundedPct =
    sprint && sprint.goalCents > 0 ? Math.min(100, Math.round((sprint.raisedCents / sprint.goalCents) * 100)) : 100;

  return (
    <CreatorShell
      surface="sprints"
      register="editorial"
      rightSlot={
        detail?.isCreator ? (
          <button type="button" className="cp-btn cp-btn-sm" onClick={() => setShowStudio((v) => !v)}>
            Creator controls
          </button>
        ) : null
      }
    >
      <div className="cp-container">
        {error && <div className="cp-error">{error}</div>}
        {notice && <div className="cp-notice">{notice}</div>}
        {!detail || !sprint ? (
          <p className="cp-muted">Loading micro-sprint…</p>
        ) : (
          <>
            <div className="cp-grid-2" style={{ marginBottom: 24 }}>
              <div className="cp-stack">
                <div className="cp-row">
                  <Link to="/sprints" className="cp-kicker" style={{ textDecoration: "none" }}>
                    &larr; All Sprints
                  </Link>
                  <span className="cp-pill">{sprint.category}</span>
                  <span className="cp-pill">{sprint.durationDays}-day micro-sprint</span>
                </div>
                <h1 className="cp-display cp-display-xl" style={{ textTransform: "none", fontSize: "clamp(42px, 5.8vw, 66px)" }}>
                  {sprint.title}
                </h1>
                <p className="cp-muted" style={{ fontSize: 16, margin: 0, maxWidth: 620, lineHeight: 1.55 }}>
                  {sprint.tagline}
                </p>
                <div className="cp-row">
                  <strong>{detail.creator.name}</strong>
                  {sprint.studioName && <span className="cp-muted">· {sprint.studioName}</span>}
                  {sprint.streamSlug && (
                    <Link to={`/live/${encodeURIComponent(sprint.streamSlug)}`} className="cp-btn cp-btn-sm">
                      ▶ Watch the build stream
                    </Link>
                  )}
                </div>
              </div>

              {/* High-Contrast Pledge & Countdown Card */}
              <aside className="cp-card cp-card-dark-ink">
                <div className="cp-kicker">
                  {sprint.status === "unlocked" ? "BUILD UNLOCKED" : "BUILD UNLOCKS IN"}
                </div>
                <div className="cp-countdown-boxes">
                  <div className="cp-countdown-cell">
                    <div className="cp-countdown-val">{countdown.days}</div>
                    <div className="cp-kicker">DAYS</div>
                  </div>
                  <div className="cp-countdown-cell">
                    <div className="cp-countdown-val">{countdown.hours}</div>
                    <div className="cp-kicker">HRS</div>
                  </div>
                  <div className="cp-countdown-cell">
                    <div className="cp-countdown-val">{countdown.minutes}</div>
                    <div className="cp-kicker">MIN</div>
                  </div>
                  <div className="cp-countdown-cell">
                    <div className="cp-countdown-val">{countdown.seconds}</div>
                    <div className="cp-kicker">SEC</div>
                  </div>
                </div>

                {sprint.goalCents > 0 && (
                  <>
                    <div className="cp-row-between">
                      <div>
                        <strong style={{ fontSize: 20 }}>{formatMoneyCents(sprint.raisedCents)}</strong>{" "}
                        <span className="cp-muted" style={{ fontSize: 13 }}>
                          of {formatMoneyCents(sprint.goalCents)}
                        </span>
                      </div>
                      <span style={{ color: "#f5c542", fontWeight: 700, fontSize: 13 }}>{fundedPct}% funded</span>
                    </div>
                    <div className="cp-progress-track">
                      <div className="cp-progress-fill" style={{ width: `${fundedPct}%` }} />
                    </div>
                  </>
                )}

                <div className="cp-muted" style={{ fontSize: 12.5, marginBottom: 12 }}>
                  {sprint.backerCount.toLocaleString("en-US")} backers so far
                </div>

                {detail.isBacker ? (
                  <div className="cp-pill cp-pill-success" style={{ width: "100%", justifyContent: "center", padding: "10px 12px" }}>
                    ✓ Backed · Daily voting unlocked
                  </div>
                ) : (
                  <>
                    <div className="cp-kicker" style={{ marginBottom: 6 }}>
                      CHOOSE YOUR PLEDGE
                    </div>
                    <div className="cp-row" style={{ marginBottom: 10 }}>
                      {sprint.pledgeTiersCents.map((tier) => (
                        <button
                          key={tier}
                          type="button"
                          className={`cp-btn cp-btn-sm ${selectedTier === tier ? "cp-btn-amber" : ""}`}
                          onClick={() => setSelectedTier(tier)}
                        >
                          {tier === 0 ? "$0 RSVP" : formatMoneyCents(tier)}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="cp-btn cp-btn-amber"
                      style={{ width: "100%" }}
                      disabled={!data.session.profileId}
                      onClick={handleBack}
                    >
                      {selectedTier === 0
                        ? "Join free preview sprint"
                        : `Back this sprint for ${formatMoneyCents(selectedTier)}`}
                    </button>
                    {selectedTier > 0 && !detail.paidCheckoutAvailable && (
                      <p className="cp-muted" style={{ fontSize: 11.5, margin: "8px 0 0" }}>
                        Paid Stripe Connect checkout is not enabled for Sprints yet; select $0 RSVP to test backer
                        voting now.
                      </p>
                    )}
                  </>
                )}
              </aside>
            </div>

            {/* Day 1..N Timeline Ribbon */}
            <section>
              <div className="cp-row-between">
                <h2 className="cp-display cp-display-md">
                  Day {detail.currentDay} of {sprint.durationDays}
                </h2>
                <span className="cp-muted" style={{ fontSize: 13 }}>
                  Unlocks {new Date(sprint.unlocksAt).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                </span>
              </div>
              <div className="cp-day-strip">
                {Array.from({ length: sprint.durationDays }, (_, idx) => {
                  const day = idx + 1;
                  const state =
                    day < detail.currentDay ? "is-done" : day === detail.currentDay ? "is-today" : "";
                  return (
                    <div key={day} className={`cp-day-tile ${state}`}>
                      <strong className="cp-mono" style={{ fontSize: 18 }}>
                        {day}
                      </strong>
                      <div style={{ fontSize: 11.5, opacity: 0.85 }}>
                        {day === detail.currentDay ? "Today" : day === sprint.durationDays ? "Unlock" : `Day ${day}`}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {detail.isCreator && showStudio && (
              <div className="cp-grid-2" style={{ marginBottom: 24 }}>
                <form className="cp-card cp-card-accent" onSubmit={handlePostLog}>
                  <h3 className="cp-display cp-display-md" style={{ marginBottom: 10 }}>
                    Post Daily Build Log
                  </h3>
                  <div className="cp-form-grid">
                    <div className="cp-field">
                      <label className="cp-label">Day #</label>
                      <input
                        className="cp-input"
                        type="number"
                        min={1}
                        max={sprint.durationDays}
                        value={logForm.dayNumber}
                        onChange={(e) => setLogForm({ ...logForm, dayNumber: e.target.value })}
                      />
                    </div>
                    <div className="cp-field">
                      <label className="cp-label">Headline</label>
                      <input
                        className="cp-input"
                        required
                        placeholder="Air is now a currency"
                        value={logForm.title}
                        onChange={(e) => setLogForm({ ...logForm, title: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Progress note</label>
                    <textarea
                      className="cp-textarea"
                      required
                      value={logForm.body}
                      onChange={(e) => setLogForm({ ...logForm, body: e.target.value })}
                    />
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Milestone reached badge (optional)</label>
                    <input
                      className="cp-input"
                      placeholder="Dive loop playable"
                      value={logForm.milestoneLabel}
                      onChange={(e) => setLogForm({ ...logForm, milestoneLabel: e.target.value })}
                    />
                  </div>
                  <div className="cp-row">
                    <button type="submit" className="cp-btn cp-btn-primary">
                      Publish daily log
                    </button>
                    <button type="button" className="cp-btn" onClick={handleUnlockBuild}>
                      Unlock finished build
                    </button>
                  </div>
                </form>

                <form className="cp-card" onSubmit={handleCreateVote}>
                  <h3 className="cp-display cp-display-md" style={{ marginBottom: 10 }}>
                    Open Today&apos;s Backer Vote
                  </h3>
                  <div className="cp-field">
                    <label className="cp-label">Question</label>
                    <input
                      className="cp-input"
                      required
                      placeholder="What guards the bottom of the trench?"
                      value={voteForm.question}
                      onChange={(e) => setVoteForm({ ...voteForm, question: e.target.value })}
                    />
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Options (one per line as Title | Description)</label>
                    <textarea
                      className="cp-textarea"
                      required
                      value={voteForm.optionsText}
                      onChange={(e) => setVoteForm({ ...voteForm, optionsText: e.target.value })}
                    />
                  </div>
                  <button type="submit" className="cp-btn cp-btn-amber">
                    Open backer vote
                  </button>
                </form>
              </div>
            )}

            <div className="cp-grid-2">
              {/* Daily Logs */}
              <div className="cp-stack">
                <h2 className="cp-display cp-display-md">Daily log</h2>
                {detail.logs.length === 0 ? (
                  <div className="cp-card">
                    <p className="cp-muted" style={{ margin: 0 }}>
                      No daily logs published yet. Check back as the creator builds in the open.
                    </p>
                  </div>
                ) : (
                  detail.logs.map((log) => (
                    <article key={log.id} className="cp-card">
                      <div className="cp-row" style={{ marginBottom: 6 }}>
                        <span className="cp-pill">Day {log.dayNumber}</span>
                        <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                          {new Date(log.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                        </span>
                      </div>
                      <h3 style={{ margin: "0 0 6px", fontSize: 19 }}>{log.title}</h3>
                      <p className="cp-muted" style={{ margin: 0, lineHeight: 1.55 }}>
                        {log.body}
                      </p>
                      {log.milestoneLabel && (
                        <div style={{ marginTop: 10 }}>
                          <span className="cp-pill cp-pill-success">✓ Milestone reached: {log.milestoneLabel}</span>
                        </div>
                      )}
                    </article>
                  ))
                )}
              </div>

              {/* Right Rail: Today's Vote + Milestones + Finished Build */}
              <div className="cp-stack">
                {detail.activeVote && (
                  <section className="cp-card">
                    <div className="cp-row-between" style={{ marginBottom: 6 }}>
                      <h3 className="cp-display cp-display-md">Today&apos;s vote</h3>
                      <span className="cp-mono cp-subtle" style={{ fontSize: 11.5 }}>
                        Day {detail.activeVote.dayNumber}
                      </span>
                    </div>
                    <strong style={{ fontSize: 15 }}>{detail.activeVote.question}</strong>
                    <p className="cp-muted" style={{ fontSize: 13, margin: "4px 0 12px" }}>
                      {detail.activeVote.subtitle}
                    </p>
                    <div className="cp-stack-sm">
                      {detail.activeVote.options.map((opt) => {
                        const count = detail.activeVote!.counts[opt.id] ?? 0;
                        const pct = detail.activeVote!.totalVotes
                          ? Math.round((count / detail.activeVote!.totalVotes) * 100)
                          : 0;
                        const selected = detail.activeVote!.viewerOptionId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            className={`cp-poll-option ${selected ? "is-selected" : ""}`}
                            onClick={() => handleBallot(detail.activeVote!.id, opt.id)}
                            disabled={!detail.isBacker && !detail.isCreator}
                          >
                            <span className="cp-poll-fill" style={{ width: `${pct}%` }} />
                            <div className="cp-poll-option-body">
                              <div>
                                <div style={{ fontWeight: 700 }}>{opt.title}</div>
                                <div className="cp-muted" style={{ fontSize: 12 }}>
                                  {opt.description}
                                </div>
                              </div>
                              <strong className="cp-mono">{pct}%</strong>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {!detail.isBacker && !detail.isCreator && (
                      <p className="cp-subtle" style={{ fontSize: 12, margin: "10px 0 0" }}>
                        Voting is reserved for backers of this sprint.
                      </p>
                    )}
                  </section>
                )}

                <section className="cp-card">
                  <h3 className="cp-display cp-display-md" style={{ marginBottom: 10 }}>
                    Milestones
                  </h3>
                  <div className="cp-stack-sm">
                    {sprint.milestones.map((m) => (
                      <div key={m.id} className="cp-row-between" style={{ padding: "6px 0", borderBottom: "1px solid var(--cp-border)" }}>
                        <span style={{ fontSize: 13.5, fontWeight: m.status === "done" ? 600 : 400 }}>
                          {m.status === "done" ? "✓ " : m.status === "in_progress" ? "● " : "○ "}
                          {m.title}
                        </span>
                        <div className="cp-row">
                          <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                            {m.status === "done"
                              ? `Done day ${m.completedDay ?? m.targetDay}`
                              : `Day ${m.targetDay}`}
                          </span>
                          {detail.isCreator && (
                            <button
                              type="button"
                              className="cp-btn cp-btn-sm cp-btn-ghost"
                              onClick={() => handleToggleMilestone(m.id, m.status)}
                            >
                              Toggle
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="cp-card" style={{ borderStyle: "dashed" }}>
                  <h3 className="cp-display cp-display-md" style={{ marginBottom: 6 }}>
                    {detail.deliverableUnlocked ? "The finished build (unlocked)" : "The finished build (locked)"}
                  </h3>
                  <p className="cp-muted" style={{ fontSize: 13.5, margin: "0 0 12px" }}>
                    {sprint.deliverableSummary}
                  </p>
                  {detail.deliverableUnlocked && sprint.deliverableUrl ? (
                    <a
                      href={sprint.deliverableUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="cp-btn cp-btn-primary"
                    >
                      Open unlocked build &rarr;
                    </a>
                  ) : (
                    <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                      Unlocks automatically for backers when the creator releases the sprint build.
                    </span>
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
