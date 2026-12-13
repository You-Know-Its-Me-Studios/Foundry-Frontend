import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { CreatorShell, formatCountdownParts, formatMoneyCents, useClockTick } from "./CreatorShell";
import { useConfirmSupportCheckout } from "../video/CreatorSupportControls";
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
    title: "",
    tagline: "",
    category: "",
    studioName: "",
    durationDays: "",
    goalDollars: "",
    deliverableSummary: "",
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
          <button type="button" className="cp-btn cp-btn-primary cp-btn-sm" onClick={() => setShowCreate((v) => !v)}>
            {showCreate ? "Close" : "Start a sprint"}
          </button>
        ) : null
      }
    >
      <div className="cp-container">
        <div className="cp-header-row">
          <div>
            <h1 className="cp-display cp-display-xl">Micro-Sprints</h1>
          </div>
          {data.session.profileId && (
            <button type="button" className="cp-btn cp-btn-primary cp-btn-sm" onClick={() => setShowCreate((v) => !v)}>
              {showCreate ? "Cancel" : "Start a sprint"}
            </button>
          )}
        </div>

        {error && <div className="cp-error">{error}</div>}

        {showCreate && (
          <form className="cp-card cp-card-accent" style={{ marginBottom: 20 }} onSubmit={handleCreate}>
            <h2 className="cp-display cp-display-md" style={{ marginBottom: 12 }}>
              Start a Micro-Sprint
            </h2>
            <div className="cp-form-grid">
              <div className="cp-field">
                <label className="cp-label">Title</label>
                <input
                  className="cp-input"
                  required
                  placeholder="Enter sprint title"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Category</label>
                <input
                  className="cp-input"
                  required
                  placeholder="e.g. Game prototype, Tool, Asset pack"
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
                  placeholder="3 to 30"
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
                  placeholder="0 for free sprint"
                  value={form.goalDollars}
                  onChange={(e) => setForm({ ...form, goalDollars: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Studio label (optional)</label>
                <input
                  className="cp-input"
                  placeholder="Optional studio or team name"
                  value={form.studioName}
                  onChange={(e) => setForm({ ...form, studioName: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Deliverable</label>
                <input
                  className="cp-input"
                  required
                  placeholder="What backers receive when the sprint finishes"
                  value={form.deliverableSummary}
                  onChange={(e) => setForm({ ...form, deliverableSummary: e.target.value })}
                />
              </div>
            </div>
            <div className="cp-field">
              <label className="cp-label">Pitch</label>
              <textarea
                className="cp-textarea"
                required
                placeholder="Describe what you plan to build during this sprint."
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
          <div className="cp-empty-row">
            <span className="cp-muted" style={{ fontSize: 13 }}>
              No micro-sprints running right now.
            </span>
            {data.session.profileId ? (
              <button type="button" className="cp-btn cp-btn-primary cp-btn-sm" onClick={() => setShowCreate(true)}>
                Start a sprint
              </button>
            ) : (
              <Link to="/sign-in" className="cp-btn cp-btn-sm">
                Sign in to start a sprint
              </Link>
            )}
          </div>
        ) : (
          <div className="cp-grid-cards">
            {items.map((s) => {
              const pct = s.goalCents > 0 ? Math.min(100, Math.round((s.raisedCents / s.goalCents) * 100)) : 100;
              return (
                <Link key={s.id} to={`/sprints/${encodeURIComponent(s.slug)}`} className="cp-card cp-pillar-card">
                  <div className="cp-stack-sm">
                    <div className="cp-row-between">
                      <span className="cp-pill">{s.category}</span>
                      <span className="cp-mono cp-muted" style={{ fontSize: 12 }}>
                        {s.durationDays}d · {s.backerCount} backers
                      </span>
                    </div>
                    <h2 className="cp-display cp-display-md">{s.title}</h2>
                    <p className="cp-muted" style={{ margin: 0, fontSize: 13 }}>
                      {s.tagline}
                    </p>
                    {s.goalCents > 0 && (
                      <div>
                        <div className="cp-row-between cp-mono" style={{ fontSize: 11.5 }}>
                          <span>
                            {formatMoneyCents(s.raisedCents)} / {formatMoneyCents(s.goalCents)}
                          </span>
                          <span style={{ color: "var(--cp-accent-text)", fontWeight: 700 }}>{pct}%</span>
                        </div>
                        <div className="cp-progress-track" style={{ margin: "5px 0 0" }}>
                          <div className="cp-progress-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="cp-row-between" style={{ paddingTop: 10, borderTop: "1px solid var(--cp-border)" }}>
                    <span style={{ fontSize: 12.5, fontWeight: 600 }}>{s.creator.name}</span>
                    <span className="cp-link-accent">View sprint &rarr;</span>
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

  const handleBackingConfirmed = useCallback(
    (msg: string) => {
      setNotice(msg);
      load();
    },
    [load],
  );
  const handleBackingError = useCallback((msg: string) => setError(msg), []);
  useConfirmSupportCheckout(handleBackingConfirmed, handleBackingError);

  async function handleBack() {
    setError(null);
    setNotice(null);
    try {
      const res = await backCreatorSprint(slug, selectedTier);
      if (res.checkoutUrl) {
        window.location.assign(res.checkoutUrl);
        return;
      }
      setNotice("Backed. Daily backer votes are now open for this sprint.");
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
        completedDay: nextStatus === "done" ? (detail?.currentDay ?? 1) : null,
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
      setError(err instanceof Error ? err.message : "Could not release sprint build.");
    }
  }

  const sprint = detail?.sprint;
  const countdown = formatCountdownParts(sprint?.unlocksAt ?? null, nowMs);
  const fundedPct =
    sprint && sprint.goalCents > 0 ? Math.min(100, Math.round((sprint.raisedCents / sprint.goalCents) * 100)) : 100;
  const milestonesDone = sprint ? sprint.milestones.filter((m) => m.status === "done").length : 0;

  return (
    <CreatorShell
      surface="sprints"
      register="editorial"
      rightSlot={
        detail?.isCreator ? (
          <button type="button" className="cp-btn cp-btn-primary cp-btn-sm" onClick={() => setShowStudio((v) => !v)}>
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
            <div className="cp-grid-2" style={{ marginBottom: 20 }}>
              <div className="cp-stack">
                <div className="cp-row">
                  <Link to="/sprints" className="cp-back-link">
                    &larr; All Sprints
                  </Link>
                  <span className="cp-pill">{sprint.category}</span>
                  <span className="cp-pill cp-pill-accent">{sprint.durationDays}-day sprint</span>
                </div>
                <h1 className="cp-display cp-display-xl">{sprint.title}</h1>
                <p className="cp-muted" style={{ fontSize: 15, margin: 0, maxWidth: 640, lineHeight: 1.55 }}>
                  {sprint.tagline}
                </p>
                <div className="cp-row">
                  <strong>{detail.creator.name}</strong>
                  {sprint.studioName && <span className="cp-muted">· {sprint.studioName}</span>}
                  {sprint.streamSlug && (
                    <Link to={`/live/${encodeURIComponent(sprint.streamSlug)}`} className="cp-btn cp-btn-sm">
                      Open build stream
                    </Link>
                  )}
                </div>

                {/* Package X-Ray Summary Strip */}
                <div className="cp-stat-strip" style={{ marginBottom: 0 }}>
                  <div className="cp-stat-cell">
                    <span className="cp-stat-label">Day</span>
                    <span className="cp-stat-value">
                      {detail.currentDay}/{sprint.durationDays}
                    </span>
                  </div>
                  <div className="cp-stat-cell">
                    <span className="cp-stat-label">Backers</span>
                    <span className="cp-stat-value">{sprint.backerCount.toLocaleString("en-US")}</span>
                  </div>
                  <div className="cp-stat-cell">
                    <span className="cp-stat-label">Milestones</span>
                    <span className="cp-stat-value">
                      {milestonesDone}/{sprint.milestones.length}
                    </span>
                  </div>
                  <div className="cp-stat-cell">
                    <span className="cp-stat-label">Deliverable</span>
                    <strong className="cp-mono" style={{ fontSize: 13 }}>
                      {detail.deliverableUnlocked ? "Released" : "Ships at end"}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Light/Dark Compliant Pledge, Countdown & Transparent Funding Breakdown Card */}
              <aside className="cp-card cp-card-accent">
                <div className="cp-kicker">
                  {sprint.status === "unlocked" ? "BUILD RELEASED" : "SHIPS IN"}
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
                        <strong className="cp-mono" style={{ fontSize: 19 }}>
                          {formatMoneyCents(sprint.raisedCents)}
                        </strong>{" "}
                        <span className="cp-muted" style={{ fontSize: 12.5 }}>
                          of {formatMoneyCents(sprint.goalCents)}
                        </span>
                      </div>
                      <span className="cp-mono" style={{ color: "var(--cp-accent-text)", fontWeight: 700, fontSize: 13 }}>
                        {fundedPct}% funded
                      </span>
                    </div>
                    <div className="cp-progress-track">
                      <div className="cp-progress-fill" style={{ width: `${fundedPct}%` }} />
                    </div>
                  </>
                )}

                <div className="cp-fee-rows" style={{ marginBottom: 12 }}>
                  <div className="cp-fee-row">
                    <span className="cp-muted">Backers</span>
                    <strong className="cp-mono">{sprint.backerCount.toLocaleString("en-US")}</strong>
                  </div>
                  <div className="cp-fee-row">
                    <span className="cp-muted">Release date</span>
                    <span className="cp-mono">
                      {new Date(sprint.unlocksAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                  <div className="cp-fee-row">
                    <span className="cp-muted">Selected tier</span>
                    <strong className="cp-mono">
                      {selectedTier === 0 ? "Free RSVP" : formatMoneyCents(selectedTier)}
                    </strong>
                  </div>
                </div>

                {detail.isBacker ? (
                  <div className="cp-pill cp-pill-success" style={{ width: "100%", justifyContent: "center", padding: "9px 12px" }}>
                    {detail.viewerPledgeCents && detail.viewerPledgeCents > 0
                      ? `✓ Backed (${formatMoneyCents(detail.viewerPledgeCents)}) · Daily voting open`
                      : "✓ Backed · Daily voting open"}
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
                          className={`cp-btn cp-btn-sm ${selectedTier === tier ? "cp-btn-primary" : ""}`}
                          onClick={() => setSelectedTier(tier)}
                        >
                          {tier === 0 ? "$0 RSVP" : formatMoneyCents(tier)}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="cp-btn cp-btn-primary"
                      style={{ width: "100%" }}
                      disabled={!data.session.profileId || (selectedTier > 0 && !detail.paidCheckoutAvailable)}
                      onClick={handleBack}
                    >
                      {selectedTier === 0
                        ? "Join free preview sprint"
                        : `Back this sprint for ${formatMoneyCents(selectedTier)}`}
                    </button>
                    {selectedTier > 0 && !detail.paidCheckoutAvailable && (
                      <p className="cp-muted" style={{ fontSize: 11.5, margin: "8px 0 0" }}>
                        {detail.paidCheckoutReason ||
                          "Paid Stripe checkout is unavailable for this sprint right now. Choose $0 RSVP if available."}
                      </p>
                    )}
                    {selectedTier > 0 && detail.paidCheckoutAvailable && (
                      <p className="cp-muted" style={{ fontSize: 11.5, margin: "8px 0 0" }}>
                        Paid directly to {detail.creator.name}&apos;s connected Stripe account.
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
                <span className="cp-muted cp-mono" style={{ fontSize: 12 }}>
                  Ships{" "}
                  {new Date(sprint.unlocksAt).toLocaleString("en-US", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <div className="cp-day-strip">
                {Array.from({ length: sprint.durationDays }, (_, idx) => {
                  const day = idx + 1;
                  const state = day < detail.currentDay ? "is-done" : day === detail.currentDay ? "is-today" : "";
                  return (
                    <div key={day} className={`cp-day-tile ${state}`}>
                      <strong className="cp-mono" style={{ fontSize: 17 }}>
                        {day}
                      </strong>
                      <div style={{ fontSize: 11.5, opacity: 0.85 }}>
                        {day === detail.currentDay ? "Today" : day === sprint.durationDays ? "Ship" : `Day ${day}`}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {detail.isCreator && showStudio && (
              <div className="cp-grid-2" style={{ marginBottom: 20 }}>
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
                      Release finished build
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
                  <button type="submit" className="cp-btn cp-btn-primary">
                    Open backer vote
                  </button>
                </form>
              </div>
            )}

            <div className="cp-grid-2">
              {/* Daily Logs */}
              <div className="cp-stack">
                <h2 className="cp-display cp-display-md">Daily build logs</h2>
                {detail.logs.length === 0 ? (
                  <div className="cp-card">
                    <p className="cp-muted" style={{ margin: 0, fontSize: 13.5 }}>
                      No daily logs published yet. Check back as the creator builds in the open.
                    </p>
                  </div>
                ) : (
                  detail.logs.map((log) => (
                    <article key={log.id} className="cp-card">
                      <div className="cp-row" style={{ marginBottom: 6 }}>
                        <span className="cp-pill">Day {log.dayNumber}</span>
                        <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                          {new Date(log.createdAt).toLocaleString("en-US", {
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <h3 style={{ margin: "0 0 6px", fontSize: 17 }}>{log.title}</h3>
                      <p className="cp-muted" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55 }}>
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

              {/* Right Rail: Today's Vote + Package X-Ray Milestones + Finished Build */}
              <div className="cp-stack">
                {detail.activeVote && (
                  <section className="cp-card cp-card-accent">
                    <div className="cp-row-between" style={{ marginBottom: 6 }}>
                      <h3 className="cp-display cp-display-md">Today&apos;s backer vote</h3>
                      <span className="cp-mono cp-subtle" style={{ fontSize: 11.5 }}>
                        Day {detail.activeVote.dayNumber}
                      </span>
                    </div>
                    <strong style={{ fontSize: 14.5 }}>{detail.activeVote.question}</strong>
                    <p className="cp-muted" style={{ fontSize: 12.5, margin: "4px 0 12px" }}>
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
                                <div style={{ fontWeight: 700, fontSize: 13 }}>{opt.title}</div>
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

                {/* Package X-Ray: Sprint Milestones & Deliverable Spec */}
                <section className="cp-card cp-card-flush">
                  <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--cp-border)", background: "var(--cp-surface-2)" }}>
                    <div className="cp-kicker">PACKAGE X-RAY · DELIVERABLE CHECKLIST</div>
                    <h3 className="cp-display cp-display-md" style={{ marginTop: 2 }}>
                      Milestones ({milestonesDone}/{sprint.milestones.length})
                    </h3>
                  </div>
                  <div className="cp-table-wrap">
                    <table className="cp-table">
                      <thead>
                        <tr>
                          <th>Milestone</th>
                          <th>Day</th>
                          <th>Status</th>
                          {detail.isCreator && <th></th>}
                        </tr>
                      </thead>
                      <tbody>
                        {sprint.milestones.map((m) => (
                          <tr key={m.id}>
                            <td style={{ fontWeight: m.status === "done" ? 600 : 400 }}>{m.title}</td>
                            <td className="cp-mono">
                              {m.status === "done" ? `D${m.completedDay ?? m.targetDay}` : `D${m.targetDay}`}
                            </td>
                            <td>
                              <span
                                className={`cp-pill ${
                                  m.status === "done"
                                    ? "cp-pill-success"
                                    : m.status === "in_progress"
                                      ? "cp-pill-accent"
                                      : ""
                                }`}
                              >
                                {m.status === "done" ? "Done" : m.status === "in_progress" ? "Active" : "Planned"}
                              </span>
                            </td>
                            {detail.isCreator && (
                              <td style={{ textAlign: "right" }}>
                                <button
                                  type="button"
                                  className="cp-btn cp-btn-sm cp-btn-ghost"
                                  onClick={() => handleToggleMilestone(m.id, m.status)}
                                >
                                  Toggle
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="cp-card">
                  <div className="cp-kicker">DELIVERABLE</div>
                  <h3 className="cp-display cp-display-md" style={{ margin: "4px 0 6px" }}>
                    {detail.deliverableUnlocked ? "Finished build (available)" : "Finished build (in progress)"}
                  </h3>
                  <p className="cp-muted" style={{ fontSize: 13, margin: "0 0 12px" }}>
                    {sprint.deliverableSummary}
                  </p>
                  {detail.deliverableUnlocked && sprint.deliverableUrl ? (
                    <a
                      href={sprint.deliverableUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="cp-btn cp-btn-primary"
                    >
                      Open finished build &rarr;
                    </a>
                  ) : (
                    <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                      Released to backers when the creator publishes the sprint build.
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
