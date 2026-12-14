import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { useConfirmSupportCheckout } from "../video/CreatorSupportControls";
import { CreatorShell, formatCountdownParts, formatMoneyCents } from "./CreatorShell";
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
  type SprintMilestone,
} from "./api";

type SprintStatusFilter = "all" | "active" | "shipped";
type VoteRailTab = "today" | "past";
type MobileSprintTab = "logs" | "vote" | "milestones";

function useConditionalClockTick(active: boolean, intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [active, intervalMs]);
  return now;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CR";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

function computeCurrentDay(startsAt: string, durationDays: number, fallbackDay?: number): number {
  if (typeof fallbackDay === "number" && Number.isFinite(fallbackDay)) {
    return Math.max(1, Math.min(durationDays, fallbackDay));
  }
  const elapsed = Math.floor((Date.now() - Date.parse(startsAt)) / 86_400_000) + 1;
  return Math.max(1, Math.min(durationDays, Number.isFinite(elapsed) ? elapsed : 1));
}

function formatShortShipDelta(targetIso: string | null | undefined, nowMs: number): {
  text: string;
  urgent: boolean;
} {
  if (!targetIso) return { text: "", urgent: false };
  const diff = Date.parse(targetIso) - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return { text: "TODAY", urgent: true };
  const totalMin = Math.floor(diff / 60_000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days >= 1) return { text: `${days}D ${hours}H`, urgent: false };
  return { text: `${hours}H ${String(mins).padStart(2, "0")}M`, urgent: true };
}

function formatShortMonthDay(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt
    .toLocaleDateString("en-US", { month: "short", day: "numeric" })
    .toUpperCase();
}

function formatWeekdayMonthDay(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt
    .toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
    .toUpperCase();
}

function formatLogStamp(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const datePart = dt
    .toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
    .toUpperCase();
  const timePart = dt.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${datePart} · ${timePart}`;
}

function formatDayDateShort(startsAt: string, dayNumber: number): string {
  const base = Date.parse(startsAt);
  if (!Number.isFinite(base)) return "";
  const dt = new Date(base + (dayNumber - 1) * 86_400_000);
  return dt
    .toLocaleDateString("en-US", { weekday: "short", day: "numeric" })
    .toUpperCase();
}

function formatTwoDigit(n: number): string {
  return String(Math.max(0, n)).padStart(2, "0");
}

function DayProgressSegments({
  durationDays,
  currentDay,
  shipped,
  showLabels = false,
}: {
  durationDays: number;
  currentDay: number;
  shipped: boolean;
  showLabels?: boolean;
}) {
  const count = Math.max(1, Math.min(30, durationDays));
  const renderLabels = showLabels && count <= 10;
  return (
    <div className="ms-seg-wrap">
      <div className="ms-seg-bar" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
        {Array.from({ length: count }, (_, idx) => {
          const day = idx + 1;
          const state = shipped
            ? "is-done"
            : day < currentDay
              ? "is-done"
              : day === currentDay
                ? "is-today"
                : "is-upcoming";
          return <span key={day} className={`ms-seg-unit ${state}`} title={`Day ${day}`} />;
        })}
      </div>
      {renderLabels && (
        <div className="ms-seg-labels" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
          {Array.from({ length: count }, (_, idx) => {
            const day = idx + 1;
            const isToday = !shipped && day === currentDay;
            const isShip = day === count;
            const label = isToday ? `D${day} TODAY` : isShip ? `D${day} SHIP` : `D${day}`;
            return (
              <span key={day} className={`ms-seg-label ${isToday ? "is-today" : ""}`}>
                {label}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function MicroSprintDirectoryPage() {
  const { data } = useApp();
  const navigate = useNavigate();
  const [items, setItems] = useState<CreatorSprintSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [statusFilter, setStatusFilter] = useState<SprintStatusFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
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

  const hasLiveTimers = useMemo(() => {
    const now = Date.now();
    return items.some(
      (s) =>
        s.status === "active" &&
        (Date.parse(s.unlocksAt) > now || (s.activeVote?.closesAt ? Date.parse(s.activeVote.closesAt) > now : false)),
    );
  }, [items]);
  const nowMs = useConditionalClockTick(hasLiveTimers, 60_000);

  const visibleItems = useMemo(() => items.filter((s) => s.status !== "cancelled"), [items]);
  const activeCount = useMemo(() => visibleItems.filter((s) => s.status === "active").length, [visibleItems]);
  const shippedCount = useMemo(() => visibleItems.filter((s) => s.status === "unlocked").length, [visibleItems]);
  const hasFreeCommunity = useMemo(() => visibleItems.some((s) => s.goalCents === 0), [visibleItems]);

  const distinctCategories = useMemo(() => {
    const seen = new Map<string, string>();
    for (const s of visibleItems) {
      const clean = s.category.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) seen.set(key, clean);
    }
    return Array.from(seen.values());
  }, [visibleItems]);

  const isFiltered = statusFilter !== "all" || categoryFilter !== "all";

  const featured = useMemo(() => {
    if (isFiltered) return null;
    return visibleItems.find((s) => s.status === "active") ?? null;
  }, [isFiltered, visibleItems]);

  const filtered = useMemo(() => {
    return visibleItems.filter((s) => {
      if (statusFilter === "active" && s.status !== "active") return false;
      if (statusFilter === "shipped" && s.status !== "unlocked") return false;
      if (categoryFilter === "__free__") {
        if (s.goalCents !== 0) return false;
      } else if (categoryFilter !== "all") {
        if (s.category.trim().toLowerCase() !== categoryFilter.toLowerCase()) return false;
      }
      return true;
    });
  }, [visibleItems, statusFilter, categoryFilter]);

  const activeGridItems = useMemo(() => {
    const actives = filtered.filter((s) => s.status === "active");
    if (!isFiltered && featured) {
      return actives.filter((s) => s.id !== featured.id);
    }
    return actives;
  }, [filtered, isFiltered, featured]);

  const shippedGridItems = useMemo(() => filtered.filter((s) => s.status === "unlocked"), [filtered]);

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

  function toggleCategoryFilter(next: string) {
    setCategoryFilter((prev) => (prev.toLowerCase() === next.toLowerCase() ? "all" : next));
  }

  const featuredDay = featured ? computeCurrentDay(featured.startsAt, featured.durationDays, featured.currentDay) : 1;
  const featuredMilestonesDone = featured
    ? featured.milestones.filter((m) => m.status === "done").length
    : 0;
  const featuredFundedPct =
    featured && featured.goalCents > 0 ? Math.round((featured.raisedCents / featured.goalCents) * 100) : 0;
  const featuredShipDelta = featured ? formatShortShipDelta(featured.unlocksAt, nowMs) : { text: "", urgent: false };
  const featuredVoteDelta = featured?.activeVote
    ? formatShortShipDelta(featured.activeVote.closesAt, nowMs)
    : { text: "", urgent: false };

  return (
    <CreatorShell surface="sprints" register="editorial">
      <div className="cp-container ms-page">
        <header className="ms-dir-header">
          <div className="ms-dir-header-copy">
            <h1 className="ms-page-title">MICRO-SPRINTS</h1>
            <p className="ms-page-sub">
              Short 5 to 14 day build commitments with daily logs, backer votes, and one concrete deliverable on ship
              day.
            </p>
          </div>
          {data.session.profileId && (
            <button
              type="button"
              className="cp-btn cp-btn-primary ms-start-btn"
              onClick={() => setShowCreate((v) => !v)}
            >
              {showCreate ? "Cancel" : "+ Start a sprint"}
            </button>
          )}
        </header>

        {error && <div className="cp-error">{error}</div>}

        {showCreate && (
          <form className="cp-card cp-card-accent ms-create-form" onSubmit={handleCreate}>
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
        ) : visibleItems.length === 0 ? (
          <div className="cp-empty-row">
            <span className="cp-muted" style={{ fontSize: 13 }}>
              No micro-sprints running right now.
            </span>
          </div>
        ) : (
          <>
            {/* Filter Bar */}
            <div className="ms-filter-bar">
              <div className="ms-status-tabs" role="tablist" aria-label="Filter sprints by status">
                {(
                  [
                    ["all", "All", visibleItems.length],
                    ["active", "Active", activeCount],
                    ["shipped", "Shipped", shippedCount],
                  ] as const
                ).map(([key, label, count]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={statusFilter === key}
                    className={`ms-status-tab ${statusFilter === key ? "is-active" : ""}`}
                    onClick={() => setStatusFilter(key)}
                  >
                    <span>{label}</span>
                    <span className="ms-tab-count">{formatTwoDigit(count)}</span>
                  </button>
                ))}
              </div>

              {(distinctCategories.length > 0 || hasFreeCommunity) && (
                <div className="ms-cat-filters" aria-label="Filter sprints by category">
                  <span className="ms-cat-kicker">CATEGORY</span>
                  <div className="ms-cat-chips">
                    {distinctCategories.map((cat) => {
                      const active = categoryFilter.toLowerCase() === cat.toLowerCase();
                      return (
                        <button
                          key={cat}
                          type="button"
                          aria-pressed={active}
                          className={`ms-cat-chip ${active ? "is-active" : ""}`}
                          onClick={() => toggleCategoryFilter(cat)}
                        >
                          {cat}
                        </button>
                      );
                    })}
                    {hasFreeCommunity && (
                      <button
                        type="button"
                        aria-pressed={categoryFilter === "__free__"}
                        className={`ms-cat-chip ${categoryFilter === "__free__" ? "is-active" : ""}`}
                        onClick={() => toggleCategoryFilter("__free__")}
                      >
                        Free community
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Featured Sprint Hero */}
            {featured && (
              <section className="ms-featured" aria-label={`Featured sprint: ${featured.title}`}>
                <div className="ms-featured-left">
                  <div className="ms-featured-tags">
                    <span className="ms-featured-kicker">FEATURED SPRINT</span>
                    <span className="ms-tag-box">{featured.category}</span>
                    <span className="ms-day-badge">
                      DAY {featuredDay} / {featured.durationDays}
                    </span>
                  </div>

                  <h2 className="ms-featured-title">
                    <Link to={`/sprints/${encodeURIComponent(featured.slug)}`}>{featured.title}</Link>
                  </h2>
                  <p className="ms-featured-tagline">{featured.tagline}</p>

                  <div className="ms-creator-row">
                    <span className="ms-monogram" aria-hidden="true">
                      {getInitials(featured.creator.name)}
                    </span>
                    <span className="ms-creator-name">
                      <strong>{featured.creator.name}</strong>
                      {featured.studioName ? ` · ${featured.studioName}` : ""}
                    </span>
                  </div>

                  <div className="ms-progress-block">
                    <div className="ms-progress-head">
                      <span>SPRINT PROGRESS</span>
                      <span>
                        SHIPS {formatShortMonthDay(featured.unlocksAt)}
                        {featuredShipDelta.text ? ` · IN ${featuredShipDelta.text}` : ""}
                      </span>
                    </div>
                    <DayProgressSegments
                      durationDays={featured.durationDays}
                      currentDay={featuredDay}
                      shipped={featured.status === "unlocked"}
                      showLabels
                    />
                  </div>

                  <div className="ms-featured-split">
                    {/* Milestones Mini-Checklist */}
                    <div className="ms-featured-milestones">
                      <div className="ms-subhead">
                        <span>MILESTONES</span>
                        <strong>
                          {featuredMilestonesDone}/{featured.milestones.length} DONE
                        </strong>
                      </div>
                      <ul className="ms-mini-ms-list">
                        {featured.milestones.slice(0, 5).map((m) => (
                          <li key={m.id} className={`ms-mini-ms-item is-${m.status}`}>
                            <span className={`ms-ms-box is-${m.status}`} aria-hidden="true">
                              {m.status === "done" ? "✓" : m.status === "in_progress" ? "▪" : ""}
                            </span>
                            <span className="ms-mini-ms-title">{m.title}</span>
                            {m.status === "in_progress" && <span className="ms-ms-active-tag">ACTIVE</span>}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Funding / Backing + CTA */}
                    <div className="ms-featured-funding">
                      {featured.goalCents > 0 ? (
                        <>
                          <div className="ms-fund-row">
                            <div className="ms-fund-nums">
                              <strong>{formatMoneyCents(featured.raisedCents)}</strong>
                              <span>/ {formatMoneyCents(featured.goalCents)}</span>
                            </div>
                            <span className="ms-fund-pct">{featuredFundedPct}% FUNDED</span>
                          </div>
                          <div className="ms-fund-bar">
                            <span style={{ width: `${Math.min(100, featuredFundedPct)}%` }} />
                          </div>
                          <div className="ms-fund-sub">
                            {featured.backerCount.toLocaleString("en-US")} backers
                            {featured.pledgeTiersCents.includes(0) ? " · tiers from $0 RSVP" : ""}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="ms-fund-row">
                            <div className="ms-fund-nums">
                              <strong>{featured.backerCount.toLocaleString("en-US")}</strong>
                              <span>backers</span>
                            </div>
                            <span className="ms-rsvp-tag">RSVP FREE</span>
                          </div>
                          <div className="ms-free-banner">FREE COMMUNITY SPRINT</div>
                        </>
                      )}

                      <Link
                        to={`/sprints/${encodeURIComponent(featured.slug)}`}
                        className="cp-btn cp-btn-primary ms-featured-cta"
                      >
                        <span>VIEW SPRINT</span>
                        <span aria-hidden="true">&rarr;</span>
                      </Link>
                    </div>
                  </div>
                </div>

                {/* Right: Real Latest Build Log + Today's Vote Preview */}
                <div className="ms-featured-right">
                  <div className="ms-featured-log">
                    <div className="ms-subhead">
                      <span>LATEST BUILD LOG</span>
                      {featured.latestLog && (
                        <span>
                          DAY {featured.latestLog.dayNumber} · {formatShortMonthDay(featured.latestLog.createdAt)}
                        </span>
                      )}
                    </div>

                    {featured.latestLog ? (
                      <>
                        {featured.latestLog.captureImageUrl && (
                          <div className="ms-log-capture-frame">
                            <img
                              src={featured.latestLog.captureImageUrl}
                              alt={featured.latestLog.captureCaption || featured.latestLog.title}
                              className="ms-capture-img"
                            />
                          </div>
                        )}
                        <h3 className="ms-featured-log-title">{featured.latestLog.title}</h3>
                        <p className="ms-featured-log-body">{featured.latestLog.body}</p>
                        {featured.latestLog.milestoneLabel && (
                          <div className="ms-log-ms-pill">✓ {featured.latestLog.milestoneLabel}</div>
                        )}
                      </>
                    ) : (
                      <p className="ms-featured-log-empty">
                        No daily build log posted yet. Open the sprint to follow along as updates drop.
                      </p>
                    )}
                  </div>

                  {featured.activeVote && (
                    <div className="ms-featured-vote">
                      <div className="ms-subhead">
                        <span className="ms-accent-kicker">TODAY&apos;S VOTE</span>
                        <span>
                          {featuredVoteDelta.text ? `${featuredVoteDelta.text} LEFT TO VOTE` : `DAY ${featured.activeVote.dayNumber}`}
                        </span>
                      </div>
                      <strong className="ms-featured-vote-q">{featured.activeVote.question}</strong>
                      {featured.activeVote.leadingOption && (
                        <div className="ms-vote-preview-lead">
                          <div className="ms-vote-preview-row">
                            <span>{featured.activeVote.leadingOption.title}</span>
                            <strong>{featured.activeVote.leadingOption.percent}%</strong>
                          </div>
                          <div className="ms-vote-preview-bar">
                            <span style={{ width: `${featured.activeVote.leadingOption.percent}%` }} />
                          </div>
                        </div>
                      )}
                      <div className="ms-vote-preview-foot">
                        {featured.activeVote.optionCount} options · {featured.activeVote.totalVotes} of{" "}
                        {featured.backerCount} backers voted
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Active Sprints Grid */}
            {(activeGridItems.length > 0 || statusFilter === "active") && (
              <section className="ms-dir-section" aria-label="Active sprints">
                <div className="ms-section-bar">
                  <h2>ACTIVE SPRINTS</h2>
                  <div className="ms-legend" aria-hidden="true">
                    <span>
                      <i className="ms-legend-swatch is-done" /> DONE
                    </span>
                    <span>
                      <i className="ms-legend-swatch is-today" /> TODAY
                    </span>
                    <span>
                      <i className="ms-legend-swatch is-upcoming" /> UPCOMING
                    </span>
                  </div>
                </div>

                {activeGridItems.length === 0 ? (
                  <div className="cp-empty-row">
                    <span className="cp-muted" style={{ fontSize: 13 }}>
                      No active sprints match this filter.
                    </span>
                    <button
                      type="button"
                      className="cp-btn cp-btn-sm"
                      onClick={() => {
                        setStatusFilter("all");
                        setCategoryFilter("all");
                      }}
                    >
                      Reset filters
                    </button>
                  </div>
                ) : (
                  <div className="ms-active-grid">
                    {activeGridItems.map((s) => {
                      const day = computeCurrentDay(s.startsAt, s.durationDays, s.currentDay);
                      const msDone = s.milestones.filter((m) => m.status === "done").length;
                      const ship = formatShortShipDelta(s.unlocksAt, nowMs);
                      const pct = s.goalCents > 0 ? Math.round((s.raisedCents / s.goalCents) * 100) : 0;

                      return (
                        <Link key={s.id} to={`/sprints/${encodeURIComponent(s.slug)}`} className="ms-sprint-card">
                          <div className="ms-card-top-row">
                            <div className="ms-card-tags">
                              <span className="ms-tag-box">{s.category}</span>
                              <span className="ms-dur-tag">{s.durationDays}-DAY</span>
                            </div>
                            <span className={`ms-ship-tag ${ship.urgent ? "is-urgent" : ""}`}>
                              {ship.urgent ? "■ " : ""}SHIPS IN {ship.text}
                            </span>
                          </div>

                          <div className="ms-card-main-grid">
                            <div className="ms-card-identity">
                              <h3 className="ms-card-title">{s.title}</h3>
                              <p className="ms-card-tagline">{s.tagline}</p>
                              <div className="ms-creator-row">
                                <span className="ms-monogram" aria-hidden="true">
                                  {getInitials(s.creator.name)}
                                </span>
                                <span className="ms-creator-name">
                                  <strong>{s.creator.name}</strong>
                                  {s.studioName ? ` · ${s.studioName}` : ""}
                                </span>
                              </div>
                            </div>

                            <div className="ms-card-metrics">
                              <div className="ms-card-day-row">
                                <span>
                                  DAY <strong>{day}</strong>/{s.durationDays}
                                </span>
                                <span>
                                  MILESTONES{" "}
                                  <strong>
                                    {msDone}/{s.milestones.length}
                                  </strong>
                                </span>
                              </div>
                              <DayProgressSegments
                                durationDays={s.durationDays}
                                currentDay={day}
                                shipped={false}
                              />

                              <div className="ms-card-fund-block">
                                {s.goalCents > 0 ? (
                                  <>
                                    <div className="ms-fund-row">
                                      <div className="ms-fund-nums is-sm">
                                        <strong>{formatMoneyCents(s.raisedCents)}</strong>
                                        <span>/ {formatMoneyCents(s.goalCents)}</span>
                                      </div>
                                      <span className="ms-fund-pct">{pct}% FUNDED</span>
                                    </div>
                                    <div className="ms-fund-bar">
                                      <span style={{ width: `${Math.min(100, pct)}%` }} />
                                    </div>
                                    <div className="ms-fund-sub">
                                      {s.backerCount.toLocaleString("en-US")} backers
                                    </div>
                                  </>
                                ) : (
                                  <>
                                    <div className="ms-fund-row">
                                      <div className="ms-fund-nums is-sm">
                                        <strong>{s.backerCount.toLocaleString("en-US")}</strong>
                                        <span>backers</span>
                                      </div>
                                      <span className="ms-rsvp-tag">RSVP FREE</span>
                                    </div>
                                    <div className="ms-free-banner">FREE COMMUNITY SPRINT</div>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Shipped Sprints Section */}
            {(shippedGridItems.length > 0 || statusFilter === "shipped") && (
              <section className="ms-dir-section" aria-label="Shipped sprints">
                <div className="ms-section-bar">
                  <h2>SHIPPED</h2>
                </div>

                {shippedGridItems.length === 0 ? (
                  <div className="cp-empty-row">
                    <span className="cp-muted" style={{ fontSize: 13 }}>
                      No shipped sprints yet.
                    </span>
                  </div>
                ) : (
                  <div className="ms-shipped-grid">
                    {shippedGridItems.map((s) => (
                      <Link key={s.id} to={`/sprints/${encodeURIComponent(s.slug)}`} className="ms-shipped-card">
                        <div className="ms-card-top-row">
                          <span className="ms-shipped-badge">✓ SHIPPED</span>
                          <span className="ms-dur-tag">
                            {formatShortMonthDay(s.unlocksAt)} · {s.durationDays}-DAY
                          </span>
                        </div>
                        <span className="ms-shipped-cat">{s.category}</span>
                        <h3 className="ms-card-title">{s.title}</h3>
                        <p className="ms-shipped-creator">
                          {s.creator.name}
                          {s.studioName ? ` · ${s.studioName}` : ""}
                        </p>
                        <p className="ms-shipped-summary">{s.deliverableSummary}</p>

                        <div className="ms-shipped-stats">
                          <span>
                            <strong>{s.backerCount.toLocaleString("en-US")}</strong> BACKERS
                          </span>
                          <span>
                            {s.goalCents > 0 ? (
                              <>
                                <strong>{formatMoneyCents(s.raisedCents)}</strong> RAISED
                              </>
                            ) : (
                              <strong>FREE COMMUNITY</strong>
                            )}
                          </span>
                        </div>

                        <div className="ms-shipped-cta">
                          <span>OPEN DELIVERABLE</span>
                          <span aria-hidden="true">&rarr;</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </CreatorShell>
  );
}

export function MicroSprintDetailPage() {
  const { slug = "" } = useParams();
  const { data } = useApp();
  const [detail, setDetail] = useState<CreatorSprintDetail | null>(null);
  const [selectedTier, setSelectedTier] = useState<number>(0);
  const [voteTab, setVoteTab] = useState<VoteRailTab>("today");
  const [mobileTab, setMobileTab] = useState<MobileSprintTab>("logs");
  const [showStudio, setShowStudio] = useState(false);
  const [deliverableUrlInput, setDeliverableUrlInput] = useState("");
  const [logForm, setLogForm] = useState({
    dayNumber: "1",
    title: "",
    body: "",
    milestoneLabel: "",
    captureImageUrl: "",
    captureCaption: "",
  });
  const [voteForm, setVoteForm] = useState({
    dayNumber: "1",
    question: "",
    subtitle: "The winner gets built next.",
    optionsText: "Option A | Short description\nOption B | Short description",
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
        if (!res.activeVote && res.earlierVotes.length > 0) {
          setVoteTab("past");
        }
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load sprint."));
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  const shouldTickClock = useMemo(() => {
    if (!detail || detail.sprint.status !== "active") return false;
    const now = Date.now();
    const unlocksMs = Date.parse(detail.sprint.unlocksAt);
    const voteClosesMs = detail.activeVote?.closesAt ? Date.parse(detail.activeVote.closesAt) : 0;
    return unlocksMs > now || voteClosesMs > now;
  }, [detail]);

  const nowMs = useConditionalClockTick(shouldTickClock, 1000);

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
        captureImageUrl: logForm.captureImageUrl.trim() || null,
        captureCaption: logForm.captureCaption.trim() || null,
      });
      setLogForm((prev) => ({
        ...prev,
        title: "",
        body: "",
        milestoneLabel: "",
        captureImageUrl: "",
        captureCaption: "",
      }));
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
      setVoteTab("today");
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

  async function handleUnlockBuild(e: React.FormEvent) {
    e.preventDefault();
    if (!deliverableUrlInput.trim()) return;
    setError(null);
    try {
      await updateSprintState(slug, { status: "unlocked", deliverableUrl: deliverableUrlInput.trim() });
      setDeliverableUrlInput("");
      setNotice("Finished build released to backers.");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not release sprint build.");
    }
  }

  function jumpToDayLog(day: number) {
    setMobileTab("logs");
    window.requestAnimationFrame(() => {
      document.getElementById(`sprint-log-day-${day}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  const sprint = detail?.sprint;
  const countdown = formatCountdownParts(sprint?.unlocksAt ?? null, nowMs);
  const fundedPct =
    sprint && sprint.goalCents > 0 ? Math.round((sprint.raisedCents / sprint.goalCents) * 100) : 0;
  const milestonesDone = sprint ? sprint.milestones.filter((m) => m.status === "done").length : 0;
  const voteCloseDelta = detail?.activeVote ? formatShortShipDelta(detail.activeVote.closesAt, nowMs) : null;
  const isShipped = sprint?.status === "unlocked";

  const logsByDay = useMemo(() => {
    const map = new Map<number, string>();
    for (const log of detail?.logs ?? []) {
      if (!map.has(log.dayNumber)) map.set(log.dayNumber, log.id);
    }
    return map;
  }, [detail?.logs]);

  const milestonesByDay = useMemo(() => {
    const map = new Map<number, { index: number; milestone: SprintMilestone }[]>();
    (sprint?.milestones ?? []).forEach((m, idx) => {
      const target = m.status === "done" && m.completedDay ? m.completedDay : m.targetDay;
      const list = map.get(target) ?? [];
      list.push({ index: idx + 1, milestone: m });
      map.set(target, list);
    });
    return map;
  }, [sprint?.milestones]);

  const milestoneIndexByTitle = useMemo(() => {
    const map = new Map<string, { index: number; targetDay: number }>();
    (sprint?.milestones ?? []).forEach((m, idx) => {
      map.set(m.title.trim().toLowerCase(), { index: idx + 1, targetDay: m.targetDay });
    });
    return map;
  }, [sprint?.milestones]);

  const hasFreeRsvpTier = Boolean(sprint?.pledgeTiersCents.includes(0));

  return (
    <CreatorShell surface="sprints" register="editorial">
      <div className="cp-container ms-page">
        {error && <div className="cp-error">{error}</div>}
        {notice && <div className="cp-notice">{notice}</div>}
        {!detail || !sprint ? (
          <p className="cp-muted">Loading micro-sprint…</p>
        ) : (
          <div className="ms-detail-shell" data-mobile-tab={mobileTab}>
            {/* Left Desktop Column (uses display: contents on mobile for exact ordering) */}
            <div className="ms-detail-left">
              <section className="ms-detail-hero">
                <div className="ms-back-bar">
                  <Link to="/sprints" className="cp-back-link">
                    &larr; Micro-Sprints
                  </Link>
                </div>

                <div className="ms-detail-badges">
                  <span className="ms-tag-box">{sprint.category}</span>
                  <span className="ms-tag-box">{sprint.durationDays}-DAY SPRINT</span>
                  <span className={`ms-state-pill is-${sprint.status}`}>
                    {sprint.status === "unlocked"
                      ? "✓ SHIPPED"
                      : sprint.status === "cancelled"
                        ? "CANCELLED"
                        : "■ ACTIVE"}
                  </span>
                </div>

                <h1 className="ms-detail-title">{sprint.title}</h1>
                <p className="ms-detail-tagline">{sprint.tagline}</p>

                <div className="ms-detail-creator-row">
                  <div className="ms-creator-row">
                    <span className="ms-monogram" aria-hidden="true">
                      {getInitials(detail.creator.name)}
                    </span>
                    <span className="ms-creator-name">
                      <strong>{detail.creator.name}</strong>
                      {sprint.studioName ? ` · ${sprint.studioName}` : ""}
                    </span>
                  </div>

                  <div className="ms-detail-creator-actions">
                    {sprint.streamSlug && (
                      <Link
                        to={`/live/${encodeURIComponent(sprint.streamSlug)}`}
                        className="cp-btn cp-btn-sm"
                      >
                        ▶ Watch build stream
                      </Link>
                    )}
                    {detail.isCreator && (
                      <button
                        type="button"
                        className={`cp-btn cp-btn-sm ${showStudio ? "cp-btn-primary" : ""}`}
                        onClick={() => setShowStudio((v) => !v)}
                      >
                        {showStudio ? "Close controls" : "Creator controls"}
                      </button>
                    )}
                  </div>
                </div>

                {/* Desktop Interactive Sprint Arc */}
                <div className="ms-arc-wrap">
                  <div className="ms-subhead">
                    <span>SPRINT ARC</span>
                    <span className="ms-arc-hint">Select a day to jump to its log</span>
                  </div>
                  <div
                    className="ms-arc-grid"
                    style={{ gridTemplateColumns: `repeat(${Math.min(sprint.durationDays, 14)}, minmax(96px, 1fr))` }}
                  >
                    {Array.from({ length: sprint.durationDays }, (_, idx) => {
                      const day = idx + 1;
                      const isDone = isShipped || day < detail.currentDay;
                      const isToday = !isShipped && day === detail.currentDay;
                      const isShipDay = day === sprint.durationDays;
                      const dayMilestones = milestonesByDay.get(day) ?? [];
                      const hasLog = logsByDay.has(day);

                      return (
                        <div
                          key={day}
                          className={`ms-arc-cell ${isDone ? "is-done" : isToday ? "is-today" : "is-future"}`}
                        >
                          <div className="ms-arc-cell-top">
                            <span className="ms-arc-day-label">
                              DAY {day}
                              {isToday ? " · TODAY" : isShipDay ? " · SHIP" : ""}
                            </span>
                            <span className="ms-arc-date">{formatDayDateShort(sprint.startsAt, day)}</span>
                          </div>

                          <div className="ms-arc-cell-body">
                            {dayMilestones.map(({ index, milestone }) => (
                              <div key={milestone.id} className={`ms-arc-ms is-${milestone.status}`}>
                                <span className="ms-arc-ms-kicker">
                                  {milestone.status === "done"
                                    ? `◆ M${index} DONE`
                                    : milestone.status === "in_progress"
                                      ? `◆ M${index} ACTIVE`
                                      : `◇ M${index} PLANNED`}
                                </span>
                                <span className="ms-arc-ms-title">{milestone.title}</span>
                              </div>
                            ))}
                            {isToday && dayMilestones.length === 0 && detail.activeVote && (
                              <span className="ms-arc-note">Day {day} vote open.</span>
                            )}
                          </div>

                          {hasLog && (
                            <button
                              type="button"
                              className="ms-arc-log-btn"
                              onClick={() => jumpToDayLog(day)}
                            >
                              LOG &darr;
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Mobile Compact Countdown & Day Bar */}
                <div className="ms-mob-progress-card">
                  <div className="ms-mob-progress-head">
                    <div className="ms-mob-ship-clock">
                      <span className="ms-mob-ship-kicker">{isShipped ? "SHIPPED" : "SHIPS IN"}</span>
                      {!isShipped && (
                        <strong>
                          {Number(countdown.days)}<em>D</em> {countdown.hours}<em>H</em> {countdown.minutes}<em>M</em>
                        </strong>
                      )}
                    </div>
                    <span className="ms-mob-day-count">
                      DAY {detail.currentDay}/{sprint.durationDays}
                    </span>
                  </div>
                  <DayProgressSegments
                    durationDays={sprint.durationDays}
                    currentDay={detail.currentDay}
                    shipped={Boolean(isShipped)}
                    showLabels
                  />
                </div>

                {/* Creator Controls Drawer */}
                {detail.isCreator && showStudio && (
                  <div className="ms-studio-grid">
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
                            placeholder="What changed today?"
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
                      <div className="cp-form-grid">
                        <div className="cp-field">
                          <label className="cp-label">Milestone reached (optional)</label>
                          <input
                            className="cp-input"
                            placeholder="Matches a milestone title"
                            value={logForm.milestoneLabel}
                            onChange={(e) => setLogForm({ ...logForm, milestoneLabel: e.target.value })}
                          />
                        </div>
                        <div className="cp-field">
                          <label className="cp-label">Capture image URL (optional)</label>
                          <input
                            className="cp-input"
                            type="url"
                            placeholder="https://..."
                            value={logForm.captureImageUrl}
                            onChange={(e) => setLogForm({ ...logForm, captureImageUrl: e.target.value })}
                          />
                        </div>
                      </div>
                      <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
                        Publish daily log
                      </button>
                    </form>

                    <div className="cp-stack">
                      <form className="cp-card" onSubmit={handleCreateVote}>
                        <h3 className="cp-display cp-display-md" style={{ marginBottom: 10 }}>
                          Open Today&apos;s Backer Vote
                        </h3>
                        <div className="cp-field">
                          <label className="cp-label">Question</label>
                          <input
                            className="cp-input"
                            required
                            placeholder="What should get built tomorrow?"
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
                        <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
                          Open backer vote
                        </button>
                      </form>

                      <form className="cp-card" onSubmit={handleUnlockBuild}>
                        <h3 className="cp-display cp-display-md" style={{ marginBottom: 8 }}>
                          Release Finished Build
                        </h3>
                        <div className="cp-field">
                          <label className="cp-label">Deliverable HTTPS URL</label>
                          <input
                            className="cp-input"
                            type="url"
                            required
                            placeholder="https://..."
                            value={deliverableUrlInput}
                            onChange={(e) => setDeliverableUrlInput(e.target.value)}
                          />
                        </div>
                        <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
                          Release build to backers
                        </button>
                      </form>
                    </div>
                  </div>
                )}
              </section>

              {/* Mobile 3-Tab Switcher (hidden on desktop) */}
              <nav className="ms-mobile-tabs" role="tablist" aria-label="Sprint sections">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileTab === "logs"}
                  className={`ms-mobile-tab ${mobileTab === "logs" ? "is-active" : ""}`}
                  onClick={() => setMobileTab("logs")}
                >
                  Build Logs ({detail.logs.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileTab === "vote"}
                  className={`ms-mobile-tab ${mobileTab === "vote" ? "is-active" : ""}`}
                  onClick={() => setMobileTab("vote")}
                >
                  Today&apos;s Vote
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileTab === "milestones"}
                  className={`ms-mobile-tab ${mobileTab === "milestones" ? "is-active" : ""}`}
                  onClick={() => setMobileTab("milestones")}
                >
                  Milestones ({milestonesDone}/{sprint.milestones.length})
                </button>
              </nav>

              {/* Build Log Timeline */}
              <section className="ms-logs-section" aria-label="Build log">
                <div className="ms-section-bar">
                  <h2>BUILD LOG</h2>
                  <span className="ms-section-meta">
                    {detail.logs.length} {detail.logs.length === 1 ? "ENTRY" : "ENTRIES"} · NEWEST FIRST
                  </span>
                </div>

                {detail.logs.length === 0 ? (
                  <div className="ms-empty-box">
                    No daily logs published yet. Check back as the creator builds in the open.
                  </div>
                ) : (
                  <div className="ms-log-timeline">
                    {detail.logs.map((log, idx) => {
                      const isTodayLog = !isShipped && log.dayNumber === detail.currentDay && idx === 0;
                      const matchedMs = log.milestoneLabel
                        ? milestoneIndexByTitle.get(log.milestoneLabel.trim().toLowerCase())
                        : undefined;
                      const anchorId =
                        logsByDay.get(log.dayNumber) === log.id ? `sprint-log-day-${log.dayNumber}` : undefined;

                      return (
                        <article key={log.id} id={anchorId} className="ms-log-entry">
                          <div className="ms-log-rail">
                            <span className={`ms-log-day-pill ${isTodayLog ? "is-today" : ""}`}>
                              DAY {log.dayNumber}
                            </span>
                          </div>
                          <div className="ms-log-content">
                            <div className="ms-log-meta">{formatLogStamp(log.createdAt)}</div>
                            <h3 className="ms-log-title">{log.title}</h3>
                            <p className="ms-log-body">{log.body}</p>

                            {log.captureImageUrl && (
                              <figure className="ms-log-figure">
                                <img
                                  src={log.captureImageUrl}
                                  alt={log.captureCaption || log.title}
                                  className="ms-capture-img"
                                />
                                {log.captureCaption && <figcaption>{log.captureCaption}</figcaption>}
                              </figure>
                            )}

                            {log.milestoneLabel && (
                              <div className="ms-log-milestone-banner">
                                <span className="ms-log-ms-check" aria-hidden="true">
                                  ✓
                                </span>
                                <span className="ms-log-ms-label">MILESTONE REACHED</span>
                                <strong>
                                  {matchedMs ? `M${matchedMs.index} · ` : ""}
                                  {log.milestoneLabel}
                                </strong>
                                {matchedMs && (
                                  <span className="ms-log-ms-target">TARGET DAY {matchedMs.targetDay}</span>
                                )}
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Deliverable & Milestone Checklist */}
              <section className="ms-deliverable-section" aria-label="Deliverable and milestones">
                <div className="ms-section-bar">
                  <h2>DELIVERABLE</h2>
                  <span className="ms-section-meta">
                    {isShipped
                      ? `SHIPPED ${formatShortMonthDay(sprint.unlocksAt)}`
                      : `UNLOCKS ${formatWeekdayMonthDay(sprint.unlocksAt)} · SHIP DAY`}
                  </span>
                </div>

                <div className="ms-deliverable-card">
                  <div className="ms-deliverable-summary-col">
                    <span className={`ms-lock-badge ${detail.deliverableUnlocked ? "is-open" : ""}`}>
                      {detail.deliverableUnlocked ? "✓ DELIVERABLE AVAILABLE" : "🔒 LOCKED UNTIL SHIP DAY"}
                    </span>
                    <p className="ms-deliverable-copy">{sprint.deliverableSummary}</p>

                    <div className="ms-deliverable-meta">
                      <div>
                        <span>ACCESS</span>
                        <strong>
                          {hasFreeRsvpTier
                            ? "Included for every backer ($0 RSVP included)."
                            : "Included for every backer of this sprint."}
                        </strong>
                      </div>
                      <div>
                        <span>SHIP DATE</span>
                        <strong>{formatWeekdayMonthDay(sprint.unlocksAt)}</strong>
                      </div>
                    </div>

                    {detail.deliverableUnlocked && sprint.deliverableUrl ? (
                      <a
                        href={sprint.deliverableUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="cp-btn cp-btn-primary ms-deliverable-btn"
                      >
                        Open finished build &rarr;
                      </a>
                    ) : (
                      <span className="ms-deliverable-note">
                        Released to backers when the creator publishes the sprint build.
                      </span>
                    )}
                  </div>

                  <div className="ms-deliverable-ms-col">
                    <div className="ms-subhead">
                      <span>MILESTONE CHECKLIST</span>
                      <strong>
                        {milestonesDone}/{sprint.milestones.length}
                      </strong>
                    </div>

                    {sprint.milestones.length > 0 && (
                      <div
                        className="ms-ms-bar"
                        style={{ gridTemplateColumns: `repeat(${sprint.milestones.length}, minmax(0, 1fr))` }}
                      >
                        {sprint.milestones.map((m) => (
                          <span key={m.id} className={`ms-ms-bar-seg is-${m.status}`} />
                        ))}
                      </div>
                    )}

                    <div className="cp-table-wrap">
                      <table className="cp-table ms-ms-table">
                        <thead>
                          <tr>
                            <th>Milestone</th>
                            <th>Target</th>
                            <th>Status</th>
                            {detail.isCreator && <th />}
                          </tr>
                        </thead>
                        <tbody>
                          {sprint.milestones.map((m, idx) => (
                            <tr key={m.id}>
                              <td>
                                <span className="ms-ms-idx">M{idx + 1}</span>
                                <span className={m.status === "done" ? "ms-ms-name-done" : ""}>{m.title}</span>
                              </td>
                              <td className="cp-mono">
                                Day {m.status === "done" ? (m.completedDay ?? m.targetDay) : m.targetDay}
                              </td>
                              <td>
                                <span className={`ms-ms-status-pill is-${m.status}`}>
                                  {m.status === "done"
                                    ? "✓ DONE"
                                    : m.status === "in_progress"
                                      ? "■ ACTIVE"
                                      : "PLANNED"}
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
                  </div>
                </div>
              </section>
            </div>

            {/* Right Desktop Rail (displays as contents on mobile for exact ordering) */}
            <aside className="ms-detail-right" aria-label="Backing and daily votes">
              {/* Countdown & Pledge Card */}
              <section className="ms-pledge-card">
                <div className="ms-pledge-clock-block">
                  <span className="ms-pledge-kicker">
                    {isShipped ? "BUILD RELEASED" : "SHIPS IN"}
                  </span>
                  {isShipped ? (
                    <div className="ms-shipped-headline">✓ Shipped {formatShortMonthDay(sprint.unlocksAt)}</div>
                  ) : (
                    <div className="ms-inline-clock" aria-label="Countdown to ship day">
                      <span>
                        <strong>{Number(countdown.days)}</strong>
                        <em>D</em>
                      </span>
                      <span>
                        <strong>{countdown.hours}</strong>
                        <em>H</em>
                      </span>
                      <span>
                        <strong>{countdown.minutes}</strong>
                        <em>M</em>
                      </span>
                    </div>
                  )}
                </div>

                {sprint.goalCents > 0 ? (
                  <div className="ms-pledge-funding">
                    <div className="ms-fund-row">
                      <div className="ms-fund-nums">
                        <strong>{formatMoneyCents(sprint.raisedCents)}</strong>
                        <span>of {formatMoneyCents(sprint.goalCents)}</span>
                      </div>
                      <span className="ms-fund-pct">{fundedPct}% FUNDED</span>
                    </div>
                    <div className="ms-fund-bar">
                      <span style={{ width: `${Math.min(100, fundedPct)}%` }} />
                    </div>
                    <div className="ms-fund-sub">
                      {sprint.backerCount.toLocaleString("en-US")} backers · Ships{" "}
                      {formatShortMonthDay(sprint.unlocksAt)}
                    </div>
                  </div>
                ) : (
                  <div className="ms-pledge-funding">
                    <div className="ms-fund-row">
                      <div className="ms-fund-nums">
                        <strong>{sprint.backerCount.toLocaleString("en-US")}</strong>
                        <span>backers</span>
                      </div>
                      <span className="ms-rsvp-tag">FREE COMMUNITY</span>
                    </div>
                    <div className="ms-fund-sub">
                      Ships {formatShortMonthDay(sprint.unlocksAt)} · $0 RSVP unlocks voting &amp; deliverable
                    </div>
                  </div>
                )}

                {detail.isBacker ? (
                  <div className="ms-backed-banner">
                    {detail.viewerPledgeCents && detail.viewerPledgeCents > 0
                      ? `✓ Backed (${formatMoneyCents(detail.viewerPledgeCents)}) · Daily voting open`
                      : "✓ Backed · Daily voting open"}
                  </div>
                ) : (
                  <div className="ms-tier-block">
                    <span className="ms-pledge-kicker">CHOOSE A TIER</span>
                    <div
                      className="ms-tier-grid"
                      style={{
                        gridTemplateColumns: `repeat(${Math.min(4, Math.max(1, sprint.pledgeTiersCents.length))}, minmax(0, 1fr))`,
                      }}
                    >
                      {sprint.pledgeTiersCents.map((tier) => {
                        const active = selectedTier === tier;
                        return (
                          <button
                            key={tier}
                            type="button"
                            aria-pressed={active}
                            className={`ms-tier-btn ${active ? "is-selected" : ""}`}
                            onClick={() => setSelectedTier(tier)}
                          >
                            <strong>{tier === 0 ? "$0" : formatMoneyCents(tier)}</strong>
                            <span>{tier === 0 ? "RSVP" : "BACKER"}</span>
                          </button>
                        );
                      })}
                    </div>

                    <p className="ms-tier-caption">
                      {selectedTier === 0
                        ? "Free RSVP unlocks daily backer votes and the finished deliverable on ship day."
                        : detail.paidCheckoutAvailable
                          ? `Paid directly to ${detail.creator.name}'s connected Stripe account. Unlocks daily votes and the ship-day deliverable.`
                          : detail.paidCheckoutReason ||
                            "Paid Stripe checkout is unavailable for this sprint right now. Choose $0 RSVP if available."}
                    </p>

                    <button
                      type="button"
                      className="cp-btn cp-btn-primary ms-back-cta"
                      disabled={!data.session.profileId || (selectedTier > 0 && !detail.paidCheckoutAvailable)}
                      onClick={handleBack}
                    >
                      <span>{selectedTier === 0 ? "JOIN FREE SPRINT" : "BACK THIS SPRINT"}</span>
                      <strong>{selectedTier === 0 ? "$0 RSVP" : formatMoneyCents(selectedTier)}</strong>
                    </button>
                  </div>
                )}
              </section>

              {/* Tabbed Today's Vote / Past Votes Card */}
              <section className="ms-votes-card" aria-label="Backer votes">
                <div className="ms-vote-tabs" role="tablist" aria-label="Sprint vote history">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={voteTab === "today"}
                    className={`ms-vote-tab ${voteTab === "today" ? "is-active" : ""}`}
                    onClick={() => setVoteTab("today")}
                  >
                    Today&apos;s Vote
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={voteTab === "past"}
                    className={`ms-vote-tab ${voteTab === "past" ? "is-active" : ""}`}
                    onClick={() => setVoteTab("past")}
                  >
                    Past Votes ({detail.earlierVotes.length})
                  </button>
                </div>

                {voteTab === "today" ? (
                  detail.activeVote ? (
                    <div className="ms-vote-body">
                      <div className="ms-subhead">
                        <span>DAY {detail.activeVote.dayNumber} VOTE</span>
                        {voteCloseDelta?.text && <span>CLOSES IN {voteCloseDelta.text}</span>}
                      </div>
                      <h3 className="ms-vote-question">{detail.activeVote.question}</h3>
                      <p className="ms-vote-sub">
                        {detail.activeVote.subtitle} · {detail.activeVote.totalVotes} of{" "}
                        {sprint.backerCount.toLocaleString("en-US")} backers voted
                      </p>

                      <div className="ms-vote-options">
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
                              className={`cp-poll-option ms-vote-opt ${selected ? "is-selected" : ""}`}
                              onClick={() => handleBallot(detail.activeVote!.id, opt.id)}
                              disabled={!detail.isBacker && !detail.isCreator}
                            >
                              <span className="cp-poll-fill" style={{ width: `${pct}%` }} />
                              <div className="cp-poll-option-body">
                                <div className="ms-vote-opt-copy">
                                  <strong>{opt.title}</strong>
                                  {opt.description && <span>{opt.description}</span>}
                                  <em className="ms-vote-opt-count">
                                    {count} {count === 1 ? "vote" : "votes"}
                                  </em>
                                </div>
                                <strong className="cp-mono">{pct}%</strong>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {!detail.isBacker && !detail.isCreator && (
                        <div className="ms-vote-lock-note">
                          <span aria-hidden="true">🔒</span>
                          <span>
                            {hasFreeRsvpTier
                              ? "Back to unlock voting. $0 RSVP counts."
                              : "Voting is reserved for backers of this sprint."}
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="ms-vote-empty">
                      No open vote right now.
                      {detail.earlierVotes.length > 0 && (
                        <button
                          type="button"
                          className="cp-btn cp-btn-sm"
                          onClick={() => setVoteTab("past")}
                        >
                          View {detail.earlierVotes.length} past{" "}
                          {detail.earlierVotes.length === 1 ? "vote" : "votes"}
                        </button>
                      )}
                    </div>
                  )
                ) : detail.earlierVotes.length === 0 ? (
                  <div className="ms-vote-empty">No past votes recorded yet.</div>
                ) : (
                  <div className="ms-past-votes-list">
                    {detail.earlierVotes.map((v) => {
                      let winnerId: string | null = null;
                      let maxCount = -1;
                      for (const opt of v.options) {
                        const c = v.counts[opt.id] ?? 0;
                        if (c > maxCount) {
                          maxCount = c;
                          winnerId = opt.id;
                        }
                      }
                      return (
                        <div key={v.id} className="ms-past-vote-item">
                          <div className="ms-subhead">
                            <span>DAY {v.dayNumber} · CLOSED</span>
                            <span>
                              {v.totalVotes} {v.totalVotes === 1 ? "VOTE" : "VOTES"}
                            </span>
                          </div>
                          <strong className="ms-past-vote-q">{v.question}</strong>
                          <div className="ms-past-vote-opts">
                            {v.options.map((opt) => {
                              const count = v.counts[opt.id] ?? 0;
                              const pct = v.totalVotes ? Math.round((count / v.totalVotes) * 100) : 0;
                              const isWinner = v.totalVotes > 0 && opt.id === winnerId;
                              return (
                                <div key={opt.id} className={`ms-past-opt ${isWinner ? "is-winner" : ""}`}>
                                  <span className="ms-past-opt-fill" style={{ width: `${pct}%` }} />
                                  <div className="ms-past-opt-row">
                                    <span>
                                      {isWinner ? "✓ " : ""}
                                      {opt.title}
                                    </span>
                                    <strong>{pct}%</strong>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </aside>
          </div>
        )}
      </div>
    </CreatorShell>
  );
}
