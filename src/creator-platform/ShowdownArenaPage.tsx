import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { CreatorShell, formatCountdownParts } from "./CreatorShell";
import { useConfirmSupportCheckout } from "../video/CreatorSupportControls";
import {
  createShowdownInteractionCheckout,
  formatSupportDollars,
} from "../video/monetizationApi";
import { FoundryVideoPlayer } from "../video/FoundryVideoPlayer";
import {
  AI_STACK_OPTIONS,
  ENGINE_OPTIONS,
  resolveSelectWithOther,
  SelectWithOtherField,
} from "./CreatorToolSelect";
import {
  applyToShowdown,
  controlShowdown,
  createShowdown,
  getShowdown,
  inviteShowdownBuilder,
  listShowdowns,
  postShowdownMessage,
  respondShowdownInvite,
  subscribeCreatorEvents,
  updateShowdownStation,
  voteShowdownFinal,
  voteShowdownTwist,
  type CreatorShowdown,
  type ShowdownBuilder,
  type ShowdownDetail,
} from "./api";

const ALL_STATION_SLOTS: readonly (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];
const STATION_ACCENTS = ["#fcc800", "#fc5810", "#22c55e", "#38bdf8"] as const;
const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"] as const;

type DirectoryFilter = "all" | "live" | "voting" | "scheduled" | "completed";
type ArenaRailTab = "chat" | "vote" | "lineup";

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

function handleFromName(name: string, fallback: string): string {
  const clean = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return clean.length >= 2 ? clean : fallback;
}

function builderInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

function formatHmsClock(targetIso: string | null, nowMs: number) {
  if (!targetIso) {
    return { expired: true, hms: "00:00:00", compact: "00:00", mmss: "00:00" };
  }
  const diff = Math.max(0, Date.parse(targetIso) - nowMs);
  const totalSec = Math.floor(diff / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const totalMinutes = Math.floor(totalSec / 60);
  const hh = String(hours).padStart(2, "0");
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return {
    expired: diff <= 0,
    hms: `${hh}:${mm}:${ss}`,
    compact: hours > 0 ? `${hh}:${mm}:${ss}` : `${mm}:${ss}`,
    mmss: `${String(totalMinutes).padStart(2, "0")}:${ss}`,
  };
}

function formatElapsedMatch(
  startedAt: string | null,
  endsAt: string | null,
  durationMinutes: number,
  nowMs: number,
) {
  const totalSec = Math.max(60, durationMinutes * 60);
  const totalLabel = `${String(durationMinutes).padStart(2, "0")}:00`;
  let elapsedSec = 0;
  let remainingSec = totalSec;

  if (endsAt && Number.isFinite(Date.parse(endsAt))) {
    remainingSec = Math.max(0, Math.floor((Date.parse(endsAt) - nowMs) / 1000));
    elapsedSec = Math.max(0, Math.min(totalSec, totalSec - remainingSec));
  } else if (startedAt && Number.isFinite(Date.parse(startedAt))) {
    const rawElapsed = Math.floor((nowMs - Date.parse(startedAt)) / 1000);
    elapsedSec = Math.max(0, Math.min(totalSec, rawElapsed));
    remainingSec = Math.max(0, totalSec - elapsedSec);
  }

  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;
  const remMins = Math.floor(remainingSec / 60);
  const remSecs = remainingSec % 60;
  const progressPct = Math.min(100, Math.max(0, (elapsedSec / totalSec) * 100));
  return {
    elapsedLabel: `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`,
    remainingLabel: `${String(remMins).padStart(2, "0")}:${String(remSecs).padStart(2, "0")}`,
    totalLabel,
    progressPct,
    overtime: Boolean(endsAt) && remainingSec === 0,
  };
}

function formatShortDate(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase();
}

function formatScheduledBadge(iso: string | null) {
  if (!iso) {
    return { weekday: "SOON", day: "TBD", month: "", timeUtc: "TIME TBD" };
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return { weekday: "SOON", day: "TBD", month: "", timeUtc: "TIME TBD" };
  }
  const weekday = date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }).toUpperCase();
  const day = String(date.getUTCDate());
  const month = date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase();
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  return { weekday, day, month, timeUtc: `${hh}:${mm} UTC` };
}

function activeBuildersFor(sd: CreatorShowdown): ShowdownBuilder[] {
  return sd.builders.filter((b) => b.inviteStatus !== "declined").sort((a, b) => a.slot - b.slot);
}

function openSlotsFor(sd: CreatorShowdown): (1 | 2 | 3 | 4)[] {
  if (sd.status !== "scheduled") return [];
  if (Array.isArray(sd.openSlots)) return sd.openSlots;
  const occupied = new Set(activeBuildersFor(sd).map((b) => b.slot));
  return ALL_STATION_SLOTS.filter((slot) => !occupied.has(slot));
}

function stationSlotsFor(sd: CreatorShowdown): { slot: 1 | 2 | 3 | 4; builder: ShowdownBuilder | null }[] {
  const active = activeBuildersFor(sd);
  if (sd.status !== "scheduled") {
    return active.map((builder) => ({ slot: builder.slot, builder }));
  }
  const bySlot = new Map(active.map((b) => [b.slot, b]));
  return ALL_STATION_SLOTS.map((slot) => ({ slot, builder: bySlot.get(slot) ?? null }));
}

function playheadAlignClass(progressPct: number): string {
  if (progressPct <= 10) return "is-align-left";
  if (progressPct >= 90) return "is-align-right";
  return "";
}

function beatPositionPct(minuteMark: number, durationMinutes: number): number {
  if (durationMinutes <= 0) return 50;
  const elapsedAtMark = Math.max(0, Math.min(durationMinutes, durationMinutes - minuteMark));
  return Math.round((elapsedAtMark / durationMinutes) * 100);
}

interface BuilderDraft {
  name: string;
  handle: string;
  engine: string;
  engineOther: string;
  ai: string;
  aiOther: string;
}

const emptyBuilderDraft = (): BuilderDraft => ({
  name: "",
  handle: "",
  engine: "",
  engineOther: "",
  ai: "",
  aiOther: "",
});

export function ShowdownDirectoryPage() {
  const { data } = useApp();
  const navigate = useNavigate();
  const [items, setItems] = useState<CreatorShowdown[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<DirectoryFilter>("all");
  const [showAllCompleted, setShowAllCompleted] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    number: "",
    theme: "",
    subtitle: "",
    durationMinutes: "",
    launchMode: "scheduled" as "scheduled" | "live",
  });
  const [stations, setStations] = useState<BuilderDraft[]>([emptyBuilderDraft(), emptyBuilderDraft()]);

  useEffect(() => {
    listShowdowns()
      .then((res) => setItems(res.items))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load showdowns."))
      .finally(() => setLoading(false));
  }, []);

  const liveItems = useMemo(() => items.filter((sd) => sd.status === "live"), [items]);
  const votingItems = useMemo(() => items.filter((sd) => sd.status === "voting"), [items]);
  const scheduledItems = useMemo(() => items.filter((sd) => sd.status === "scheduled"), [items]);
  const completedItems = useMemo(() => items.filter((sd) => sd.status === "completed"), [items]);

  const hasTicking = liveItems.length > 0 || votingItems.length > 0;
  const nowMs = useConditionalClockTick(hasTicking, 1000);

  function updateStation(index: number, patch: Partial<BuilderDraft>) {
    setStations((prev) => prev.map((st, idx) => (idx === index ? { ...st, ...patch } : st)));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const builders = [];
    for (let i = 0; i < stations.length; i += 1) {
      const st = stations[i];
      const engine = resolveSelectWithOther(st.engine, st.engineOther);
      const ai = resolveSelectWithOther(st.ai, st.aiOther);
      if (!engine) {
        setError(`Select or enter an engine for Station 0${i + 1}.`);
        return;
      }
      const cleanHandle = st.handle.replace(/^@/, "").trim();
      builders.push({
        slot: (i + 1) as 1 | 2 | 3 | 4,
        name: st.name,
        handle: cleanHandle || handleFromName(st.name, `station-${i + 1}`),
        gameTitle: "TBD",
        gamePitch: form.subtitle.trim() || form.theme.trim(),
        engine,
        aiStack: ai && ai !== "None" ? [ai] : [],
        accentColor: STATION_ACCENTS[i] ?? "#fcc800",
      });
    }
    try {
      const res = await createShowdown({
        number: Number(form.number) || 1,
        theme: form.theme,
        subtitle: form.subtitle,
        durationMinutes: Number(form.durationMinutes) || 90,
        status: form.launchMode,
        builders,
        twists: [
          {
            minuteMark: 60,
            title: "Curveball 1",
            options: [
              { title: "Reverse it", description: "Flip the core mechanic backwards." },
              { title: "One button", description: "Playable with a single key." },
              { title: "Two-color palette", description: "Restrict the entire game to two colors." },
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

  const featuredLive = liveItems[0] ?? null;
  const secondaryLive = liveItems.slice(1);
  const visibleCompleted =
    filter === "completed" || showAllCompleted ? completedItems : completedItems.slice(0, 6);

  const showLiveSection = (filter === "all" || filter === "live") && liveItems.length > 0;
  const showVotingSection = (filter === "all" || filter === "voting") && votingItems.length > 0;
  const showScheduledSection = (filter === "all" || filter === "scheduled") && scheduledItems.length > 0;
  const showCompletedSection = (filter === "all" || filter === "completed") && completedItems.length > 0;
  const filterHasResults =
    showLiveSection || showVotingSection || showScheduledSection || showCompletedSection;

  return (
    <CreatorShell surface="showdowns" register="theater">
      <div className="cp-container sd-page">
        <header className="sd-dir-header">
          <div className="sd-dir-header-copy">
            <h1 className="cp-display cp-display-xl sd-dir-title">Showdowns</h1>
            <p className="sd-dir-subtitle">
              Up to four indie devs, one theme, one shared clock. Watch playable games get built from scratch, vote the mid-match curveballs, then seal the winner.
            </p>
          </div>
          {data.session.profileId && (
            <button
              type="button"
              className="cp-btn cp-btn-primary cp-btn-sm sd-host-cta"
              onClick={() => setShowCreate((v) => !v)}
            >
              {showCreate ? "Cancel" : "+ Host a showdown"}
            </button>
          )}
        </header>

        {error && <div className="cp-error">{error}</div>}

        {showCreate && (
          <form className="cp-card cp-card-accent" onSubmit={handleCreate}>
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
                  placeholder="Short description of the theme or constraint"
                  value={form.subtitle}
                  onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Start mode</label>
                <select
                  className="cp-select"
                  value={form.launchMode}
                  onChange={(e) =>
                    setForm({ ...form, launchMode: e.target.value === "live" ? "live" : "scheduled" })
                  }
                >
                  <option value="scheduled">Pre-match lobby (allow invites &amp; open-slot applications)</option>
                  <option value="live">Start live immediately (locks roster right away)</option>
                </select>
              </div>
            </div>

            <div className="cp-stack-sm" style={{ marginTop: 12, marginBottom: 14 }}>
              <div className="cp-row-between">
                <span className="cp-kicker">CREATOR STATIONS ({stations.length} OF 4)</span>
                {stations.length < 4 && (
                  <button
                    type="button"
                    className="cp-btn cp-btn-sm"
                    onClick={() => setStations((prev) => [...prev, emptyBuilderDraft()])}
                  >
                    + Add station
                  </button>
                )}
              </div>
              {stations.map((st, idx) => (
                <div key={idx} className="cp-card-recessed" style={{ padding: 12 }}>
                  <div className="cp-row-between" style={{ marginBottom: 8 }}>
                    <span className="cp-mono" style={{ fontSize: 12, fontWeight: 700 }}>
                      STATION 0{idx + 1}
                    </span>
                    {stations.length > 1 && (
                      <button
                        type="button"
                        className="cp-btn cp-btn-sm cp-btn-ghost"
                        onClick={() => setStations((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="cp-form-grid">
                    <div className="cp-field">
                      <label className="cp-label">Creator name</label>
                      <input
                        className="cp-input"
                        required
                        placeholder="Enter creator name"
                        value={st.name}
                        onChange={(e) => updateStation(idx, { name: e.target.value })}
                      />
                    </div>
                    <div className="cp-field">
                      <label className="cp-label">Foundry handle (sends Showdown invite)</label>
                      <input
                        className="cp-input"
                        placeholder="@handle (optional)"
                        value={st.handle}
                        onChange={(e) => updateStation(idx, { handle: e.target.value })}
                      />
                    </div>
                    <SelectWithOtherField
                      label="Engine"
                      required
                      value={st.engine}
                      otherValue={st.engineOther}
                      options={ENGINE_OPTIONS}
                      placeholder="Select an engine"
                      otherPlaceholder="Enter engine name"
                      onChange={(value) => updateStation(idx, { engine: value })}
                      onOtherChange={(value) => updateStation(idx, { engineOther: value })}
                    />
                    <SelectWithOtherField
                      label="AI stack (optional)"
                      value={st.ai}
                      otherValue={st.aiOther}
                      options={AI_STACK_OPTIONS}
                      placeholder="No AI (optional, change anytime)"
                      otherPlaceholder="Enter AI tool or stack"
                      onChange={(value) => updateStation(idx, { ai: value })}
                      onOtherChange={(value) => updateStation(idx, { aiOther: value })}
                    />
                  </div>
                </div>
              ))}
            </div>
            <button type="submit" className="cp-btn cp-btn-primary">
              Open Showdown Arena
            </button>
          </form>
        )}

        {!loading && items.length > 0 && (
          <div className="sd-filter-row" role="tablist" aria-label="Filter showdowns by status">
            <button
              type="button"
              role="tab"
              aria-selected={filter === "all"}
              className={`sd-filter-tab ${filter === "all" ? "is-active" : ""}`}
              onClick={() => setFilter("all")}
            >
              <span>All</span>
              <span className="sd-filter-count cp-mono">{items.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === "live"}
              className={`sd-filter-tab ${filter === "live" ? "is-active" : ""}`}
              onClick={() => setFilter("live")}
            >
              {liveItems.length > 0 && <span className="sd-live-sq" aria-hidden="true" />}
              <span>Live</span>
              <span className="sd-filter-count cp-mono">{liveItems.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === "voting"}
              className={`sd-filter-tab ${filter === "voting" ? "is-active" : ""}`}
              onClick={() => setFilter("voting")}
            >
              <span>Voting</span>
              <span className="sd-filter-count cp-mono">{votingItems.length}</span>
            </button>
            {scheduledItems.length > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={filter === "scheduled"}
                className={`sd-filter-tab ${filter === "scheduled" ? "is-active" : ""}`}
                onClick={() => setFilter("scheduled")}
              >
                <span>Up next</span>
                <span className="sd-filter-count cp-mono">{scheduledItems.length}</span>
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={filter === "completed"}
              className={`sd-filter-tab ${filter === "completed" ? "is-active" : ""}`}
              onClick={() => setFilter("completed")}
            >
              <span>Completed</span>
              <span className="sd-filter-count cp-mono">{completedItems.length}</span>
            </button>
          </div>
        )}

        {loading ? (
          <p className="cp-muted">Loading showdowns…</p>
        ) : items.length === 0 ? (
          <div className="cp-empty-row">
            <span className="cp-muted" style={{ fontSize: 13 }}>
              No showdowns scheduled or live right now.
            </span>
          </div>
        ) : !filterHasResults ? (
          <div className="cp-empty-row">
            <span className="cp-muted" style={{ fontSize: 13 }}>
              No showdowns in this status right now.
            </span>
            <button type="button" className="cp-btn cp-btn-sm" onClick={() => setFilter("all")}>
              Show all showdowns
            </button>
          </div>
        ) : (
          <div className="sd-sections">
            {/* Featured Live Showdown Hero */}
            {showLiveSection && featuredLive && (() => {
              const sd = featuredLive;
              const arenaHref = `/showdowns/${encodeURIComponent(sd.slug)}`;
              const activeBuilders = activeBuildersFor(sd);
              const slots = stationSlotsFor(sd);
              const clock = formatHmsClock(sd.endsAt, nowMs);
              const elapsed = formatElapsedMatch(sd.startedAt, sd.endsAt, sd.durationMinutes, nowMs);
              const activeTwist = sd.twists.find((t) => t.status === "voting") ?? null;
              const twistClock = formatHmsClock(activeTwist?.votingClosesAt ?? null, nowMs);

              return (
                <section className="sd-section" aria-label="Featured live showdown">
                  <div className="sd-live-hero">
                    <div className="sd-hero-info">
                      <div className="sd-hero-info-top">
                        <div className="sd-hero-meta-row">
                          <span className="sd-badge-live">
                            <span className="sd-badge-sq" aria-hidden="true" />
                            LIVE
                          </span>
                          <span className="cp-mono sd-meta-muted">
                            SHOWDOWN #{sd.number} · {sd.durationMinutes} MIN
                          </span>
                        </div>
                        <h2 className="cp-display sd-hero-theme">{sd.theme}</h2>
                        <p className="sd-hero-subtitle">{sd.subtitle}</p>
                      </div>

                      <div className="sd-hero-clock-block">
                        <div className="cp-kicker">TIME LEFT</div>
                        <div className="sd-hero-clock cp-mono">{clock.hms}</div>
                        {activeTwist && (
                          <div className="sd-hero-twist-line cp-mono">
                            <span className="sd-live-sq" aria-hidden="true" />
                            <span>
                              TWIST {activeTwist.order} VOTE{" "}
                              {!twistClock.expired ? `CLOSES IN ${twistClock.compact}` : "LIVE NOW"}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="sd-mini-beats">
                        <div className="sd-mini-beats-labels cp-mono">
                          <span>{sd.durationMinutes}:00</span>
                          <span className={elapsed.overtime ? "sd-accent-text" : "sd-live-text"}>
                            {elapsed.overtime ? "WAITING FOR TOOLS DOWN" : `NOW · ${elapsed.remainingLabel} LEFT`}
                          </span>
                          <span>00:00</span>
                        </div>
                        <div className="sd-mini-beats-track">
                          <span className="sd-mini-beats-fill" style={{ width: `${elapsed.progressPct}%` }} />
                          <span className="sd-beat-dot is-start" style={{ left: "0%" }} aria-hidden="true" />
                          {sd.twists.map((t) => {
                            const pct = beatPositionPct(t.minuteMark, sd.durationMinutes);
                            return (
                              <span
                                key={t.id}
                                className={`sd-beat-dot ${
                                  t.status === "voting"
                                    ? "is-voting"
                                    : t.status === "locked" || elapsed.progressPct >= pct
                                      ? "is-done"
                                      : ""
                                }`}
                                style={{ left: `${pct}%` }}
                                title={`Twist ${t.order} (${t.minuteMark}:00)`}
                                aria-hidden="true"
                              />
                            );
                          })}
                          <span className="sd-beat-dot is-final" style={{ left: "100%" }} aria-hidden="true" />
                          <span
                            className={`sd-now-pin ${elapsed.overtime ? "is-overtime" : ""}`}
                            style={{ left: `${elapsed.progressPct}%` }}
                            aria-hidden="true"
                          />
                        </div>
                        {sd.twists.length > 0 && (
                          <div className="sd-mini-beats-twists cp-mono">
                            {sd.twists.map((t) => (
                              <span
                                key={t.id}
                                className={t.status === "voting" ? "sd-live-text" : "sd-subtle-text"}
                              >
                                TWIST {t.order}
                                {t.status === "voting" ? " · VOTING" : t.status === "locked" ? " · LOCKED" : ""}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="sd-hero-footer">
                        <div className="sd-hero-stats cp-mono">
                          {typeof sd.viewerCount === "number" && sd.viewerCount > 0 && (
                            <span>{sd.viewerCount.toLocaleString("en-US")} watching</span>
                          )}
                          <span>
                            {activeBuilders.length} {activeBuilders.length === 1 ? "creator" : "creators"} locked
                          </span>
                          <span>
                            {sd.twists.length} {sd.twists.length === 1 ? "twist" : "twists"}
                          </span>
                        </div>
                        <Link to={arenaHref} className="cp-btn cp-btn-primary sd-hero-cta">
                          Enter arena &rarr;
                        </Link>
                      </div>
                    </div>

                    <div className="sd-hero-quad" data-count={slots.length}>
                      {slots.map(({ slot, builder }) => {
                        if (!builder) {
                          return (
                            <Link key={slot} to={arenaHref} className="sd-quad-tile is-open">
                              <div className="sd-quad-open-body">
                                <span className="sd-open-plus" aria-hidden="true">+</span>
                                <div className="cp-mono sd-open-title">STATION 0{slot} · OPEN</div>
                                <div className="sd-open-copy">
                                  A creator can still claim this station. Apply from the arena.
                                </div>
                              </div>
                              <div className="sd-quad-foot">
                                <div>
                                  <div className="cp-mono sd-subtle-text">0{slot} standby</div>
                                  <div className="cp-mono sd-accent-text" style={{ fontWeight: 700 }}>
                                    OPEN SLOT
                                  </div>
                                </div>
                              </div>
                            </Link>
                          );
                        }
                        const thumb = builder.liveThumbnailUrl || builder.replayThumbnailUrl || null;
                        const isLive = builder.liveStatus === "live";
                        return (
                          <Link key={slot} to={arenaHref} className="sd-quad-tile">
                            <div className="sd-quad-media">
                              {thumb ? (
                                <img
                                  src={thumb}
                                  alt={`Station 0${slot} ${builder.gameTitle} by ${builder.name}`}
                                  className="sd-thumb-img"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="sd-quad-standby">
                                  <span className="cp-mono sd-standby-code">STN 0{slot}</span>
                                  <span className="sd-standby-label">
                                    {builder.inviteStatus === "invited"
                                      ? "INVITED"
                                      : isLive
                                        ? "LIVE FEED"
                                        : "OFFLINE"}
                                  </span>
                                </div>
                              )}
                              <div className="sd-quad-badges">
                                <span className="sd-stn-chip cp-mono">0{slot}</span>
                                {isLive ? (
                                  <span className="sd-badge-live">
                                    <span className="sd-badge-sq" aria-hidden="true" />
                                    LIVE
                                  </span>
                                ) : (
                                  <span className="sd-badge-dark cp-mono">
                                    {builder.inviteStatus === "invited" ? "INVITED" : "STANDBY"}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="sd-quad-foot">
                              <div className="sd-quad-foot-main">
                                <div className="cp-mono sd-quad-handle">
                                  <span className="sd-accent-text">0{slot}</span> @{builder.handle}
                                </div>
                                <div className="sd-quad-game">{builder.gameTitle}</div>
                              </div>
                              <div className="sd-quad-foot-right">
                                <span className="cp-mono sd-subtle-text">{builder.engine}</span>
                                {isLive && <span className="sd-live-sq" aria-hidden="true" />}
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>

                  {secondaryLive.length > 0 && (
                    <div className="sd-secondary-grid">
                      {secondaryLive.map((extra) => (
                        <Link
                          key={extra.id}
                          to={`/showdowns/${encodeURIComponent(extra.slug)}`}
                          className="cp-card cp-pillar-card"
                        >
                          <div className="cp-stack-sm">
                            <div className="cp-row-between">
                              <span className="sd-badge-live">
                                <span className="sd-badge-sq" aria-hidden="true" />
                                LIVE
                              </span>
                              <span className="cp-mono sd-subtle-text">
                                #{extra.number} · {activeBuildersFor(extra).length}/4 builders
                              </span>
                            </div>
                            <h3 className="cp-display cp-display-md" style={{ textTransform: "uppercase" }}>
                              {extra.theme}
                            </h3>
                            <p className="cp-muted" style={{ margin: 0, fontSize: 13 }}>
                              {extra.subtitle}
                            </p>
                          </div>
                          <div className="cp-row-between" style={{ paddingTop: 10, borderTop: "1px solid var(--cp-border)" }}>
                            <span className="cp-mono sd-subtle-text">
                              {extra.durationMinutes} min · {extra.twists.length} twists
                            </span>
                            <span className="cp-link-accent">Enter arena &rarr;</span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </section>
              );
            })()}

            {/* Voting · Builds Locked Section */}
            {showVotingSection && (
              <section className="sd-section" aria-label="Voting showdowns">
                <div className="sd-section-head">
                  <h2 className="sd-section-title cp-mono">VOTING · BUILDS LOCKED</h2>
                  <span className="sd-section-rule" aria-hidden="true" />
                  <span className="sd-section-count cp-mono">
                    {votingItems.length} {votingItems.length === 1 ? "MATCH" : "MATCHES"}
                  </span>
                </div>
                <div className="sd-vote-grid">
                  {votingItems.map((sd) => {
                    const arenaHref = `/showdowns/${encodeURIComponent(sd.slug)}`;
                    const slots = stationSlotsFor(sd);
                    const activeCount = activeBuildersFor(sd).length;
                    const voteClock = formatHmsClock(sd.votingEndsAt, nowMs);
                    const ballotCount = sd.finalVoteCount ?? 0;

                    return (
                      <article key={sd.id} className="sd-vote-card">
                        <div className="sd-vote-card-head">
                          <span className="sd-badge-gold-outline cp-mono">VOTING · BUILDS LOCKED</span>
                          <span className="cp-mono sd-subtle-text">
                            #{sd.number} · {sd.durationMinutes} MIN
                          </span>
                        </div>
                        <div className="sd-vote-card-copy">
                          <h3 className="cp-display sd-card-theme">{sd.theme}</h3>
                          <p className="sd-card-subtitle">{sd.subtitle}</p>
                          <div className="cp-mono sd-card-meta">
                            {activeCount} {activeCount === 1 ? "builder" : "builders"} · {sd.twists.length}{" "}
                            {sd.twists.length === 1 ? "twist" : "twists"}
                            {ballotCount > 0
                              ? ` · ${ballotCount.toLocaleString("en-US")} sealed ${ballotCount === 1 ? "vote" : "votes"}`
                              : ""}
                          </div>
                        </div>

                        <div className="sd-vote-stations">
                          {slots.map(({ slot, builder }) =>
                            builder ? (
                              <div key={slot} className="sd-vote-stn">
                                <div className="sd-vote-stn-thumb">
                                  {builder.replayThumbnailUrl ? (
                                    <img
                                      src={builder.replayThumbnailUrl}
                                      alt={`${builder.gameTitle} replay`}
                                      className="sd-thumb-img"
                                      loading="lazy"
                                    />
                                  ) : (
                                    <div className="sd-vote-stn-placeholder cp-mono">0{slot}</div>
                                  )}
                                  <span className="sd-lock-pip" title="Build locked" aria-hidden="true" />
                                </div>
                                <div className="sd-vote-stn-info">
                                  <div className="cp-mono sd-vote-stn-handle">
                                    <span className="sd-accent-text">0{slot}</span> @{builder.handle}
                                  </div>
                                  <div className="sd-vote-stn-game">{builder.gameTitle}</div>
                                  <div className="cp-mono sd-vote-stn-engine">{builder.engine}</div>
                                </div>
                              </div>
                            ) : (
                              <div key={slot} className="sd-vote-stn is-empty">
                                <div className="sd-vote-stn-thumb sd-vote-stn-empty-box cp-mono">
                                  NO BUILD
                                </div>
                                <div className="sd-vote-stn-info">
                                  <div className="cp-mono sd-subtle-text">0{slot} empty</div>
                                  <div className="sd-subtle-text" style={{ fontSize: 11.5 }}>
                                    Station unused
                                  </div>
                                </div>
                              </div>
                            ),
                          )}
                        </div>

                        <div className="sd-vote-card-foot">
                          <div className="sd-vote-clock-block">
                            <span className="cp-kicker">
                              {!voteClock.expired ? "VOTING CLOSES IN" : "SEALED BALLOT"}
                            </span>
                            <span className="sd-vote-clock cp-mono">
                              {!voteClock.expired ? voteClock.compact : "OPEN"}
                            </span>
                          </div>
                          <Link to={arenaHref} className="cp-btn cp-btn-primary cp-btn-sm sd-vote-cta">
                            Cast your sealed vote &rarr;
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Up Next (Scheduled) Section */}
            {showScheduledSection && (
              <section className="sd-section" aria-label="Upcoming scheduled showdowns">
                <div className="sd-section-head">
                  <h2 className="sd-section-title cp-mono">UP NEXT</h2>
                  <span className="sd-section-rule" aria-hidden="true" />
                  <span className="sd-section-count cp-mono">{scheduledItems.length} SCHEDULED</span>
                </div>
                <div className="sd-upcoming-grid">
                  {scheduledItems.map((sd) => {
                    const arenaHref = `/showdowns/${encodeURIComponent(sd.slug)}`;
                    const dateBadge = formatScheduledBadge(sd.startedAt);
                    const activeCount = activeBuildersFor(sd).length;
                    const openSlots = openSlotsFor(sd);
                    return (
                      <Link key={sd.id} to={arenaHref} className="sd-upcoming-card">
                        <div className="sd-upcoming-date cp-mono">
                          <span className="sd-subtle-text">{dateBadge.weekday}</span>
                          <span className="sd-upcoming-day">{dateBadge.day}</span>
                          {dateBadge.month && <span className="sd-subtle-text">{dateBadge.month}</span>}
                          <span className="sd-upcoming-time">{dateBadge.timeUtc}</span>
                        </div>
                        <div className="sd-upcoming-body">
                          <div className="sd-upcoming-meta cp-mono">
                            <span className="sd-badge-neutral">SCHEDULED</span>
                            <span className="sd-subtle-text">
                              #{sd.number} · {sd.durationMinutes} MIN
                            </span>
                          </div>
                          <h3 className="cp-display sd-upcoming-theme">{sd.theme}</h3>
                          <p className="sd-card-subtitle">{sd.subtitle}</p>
                        </div>
                        <div className="sd-upcoming-slots cp-mono">
                          <div className="sd-slot-pips" aria-hidden="true">
                            {ALL_STATION_SLOTS.map((slot) => (
                              <span
                                key={slot}
                                className={`sd-slot-pip ${openSlots.includes(slot) ? "is-open" : "is-filled"}`}
                              />
                            ))}
                          </div>
                          {openSlots.length > 0 ? (
                            <span className="sd-accent-text">
                              {openSlots.length} OPEN {openSlots.length === 1 ? "SLOT" : "SLOTS"}
                            </span>
                          ) : (
                            <span className="sd-subtle-text">ROSTER FULL</span>
                          )}
                          <span className="sd-subtle-text">{activeCount}/4 builders</span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Completed Section */}
            {showCompletedSection && (
              <section className="sd-section" aria-label="Completed showdowns">
                <div className="sd-section-head">
                  <h2 className="sd-section-title cp-mono">COMPLETED</h2>
                  <span className="sd-section-rule" aria-hidden="true" />
                  {filter === "all" && completedItems.length > 6 ? (
                    <button
                      type="button"
                      className="sd-section-action cp-mono"
                      onClick={() => setShowAllCompleted((v) => !v)}
                    >
                      {showAllCompleted ? "SHOW FEWER" : `VIEW ALL ${completedItems.length}`}
                    </button>
                  ) : (
                    <span className="sd-section-count cp-mono">{completedItems.length}</span>
                  )}
                </div>
                <div className="sd-done-grid">
                  {visibleCompleted.map((sd) => {
                    const arenaHref = `/showdowns/${encodeURIComponent(sd.slug)}`;
                    const builders = activeBuildersFor(sd);
                    const winner =
                      (sd.winnerSlot != null ? builders.find((b) => b.slot === sd.winnerSlot) : null) ??
                      builders[0] ??
                      null;
                    const others = winner ? builders.filter((b) => b.slot !== winner.slot) : [];
                    const completedDate = formatShortDate(sd.votingEndsAt || sd.endsAt || sd.updatedAt);
                    const totalVotes = sd.finalVoteCount ?? 0;

                    return (
                      <Link key={sd.id} to={arenaHref} className="sd-done-card">
                        <div className="sd-done-head">
                          <span className="sd-badge-neutral cp-mono">COMPLETED</span>
                          <span className="cp-mono sd-subtle-text">
                            #{sd.number}
                            {completedDate ? ` · ${completedDate}` : ""}
                          </span>
                        </div>
                        <h3 className="cp-display sd-done-theme">{sd.theme}</h3>

                        {winner && (
                          <div className="sd-done-winner">
                            <div className="sd-done-thumb">
                              {winner.replayThumbnailUrl ? (
                                <img
                                  src={winner.replayThumbnailUrl}
                                  alt={`${winner.gameTitle} replay`}
                                  className="sd-thumb-img"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="sd-vote-stn-placeholder cp-mono">0{winner.slot}</div>
                              )}
                            </div>
                            <div className="sd-done-winner-meta">
                              <span className="sd-badge-winner cp-mono">
                                {sd.winnerSlot != null ? `WINNER · 0${winner.slot}` : `STATION 0${winner.slot}`}
                              </span>
                              <div className="sd-done-game">{winner.gameTitle}</div>
                              <div className="cp-mono sd-subtle-text">
                                @{winner.handle} · {winner.engine}
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="sd-done-stats">
                          <div className="sd-done-tally">
                            {sd.winnerVotePercent != null && totalVotes > 0
                              ? `${sd.winnerVotePercent}% of ${totalVotes.toLocaleString("en-US")} sealed ${
                                  totalVotes === 1 ? "vote" : "votes"
                                }`
                              : totalVotes > 0
                                ? `${totalVotes.toLocaleString("en-US")} sealed ${
                                    totalVotes === 1 ? "vote" : "votes"
                                  } tallied`
                                : "Final results posted"}
                          </div>
                          {others.length > 0 && (
                            <div className="cp-mono sd-done-others">
                              {others.map((b) => `0${b.slot} @${b.handle}`).join(" · ")}
                            </div>
                          )}
                        </div>

                        <div className="sd-done-foot">
                          <span>Watch replay</span>
                          <span aria-hidden="true">&#9654;</span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </CreatorShell>
  );
}

export function ShowdownArenaDetailPage() {
  const { slug = "" } = useParams();
  const { data } = useApp();
  const [detail, setDetail] = useState<ShowdownDetail | null>(null);
  const [layout, setLayout] = useState<"focus" | "all">("focus");
  const [focusedSlot, setFocusedSlot] = useState<number>(1);
  const [audioSlot, setAudioSlot] = useState<number | "muted">(1);
  const [railTab, setRailTab] = useState<ArenaRailTab>("chat");
  const [hostControlsOpen, setHostControlsOpen] = useState(true);
  const [chatBody, setChatBody] = useState("");
  const [twistPitch, setTwistPitch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [backingSlot, setBackingSlot] = useState<1 | 2 | 3 | 4 | null>(null);
  const [interactionBusy, setInteractionBusy] = useState(false);
  const [showApplyForm, setShowApplyForm] = useState(false);
  const [applyForm, setApplyForm] = useState({
    gameTitle: "",
    gamePitch: "",
    engine: "",
    engineOther: "",
    note: "",
  });
  const [inviteForm, setInviteForm] = useState({
    handle: "",
    gameTitle: "",
    engine: "",
    engineOther: "",
  });
  const [stationAiChoice, setStationAiChoice] = useState("None");
  const [stationAiOther, setStationAiOther] = useState("");
  const [stationAiBusy, setStationAiBusy] = useState(false);

  const load = useCallback(() => {
    if (!slug) return;
    getShowdown(slug)
      .then((res) => {
        setDetail(res);
        const firstSlot = res.showdown.builders[0]?.slot ?? 1;
        setFocusedSlot((prev) =>
          res.showdown.builders.some((b) => b.slot === prev) ? prev : firstSlot,
        );
        setAudioSlot((prev) => {
          if (prev === "muted") return prev;
          return res.showdown.builders.some((b) => b.slot === prev) ? prev : firstSlot;
        });
        const currentTool = res.viewerBuilder?.aiStack?.[0]?.trim() ?? "";
        if (!currentTool) {
          setStationAiChoice("None");
          setStationAiOther("");
        } else if ((AI_STACK_OPTIONS as readonly string[]).includes(currentTool)) {
          setStationAiChoice(currentTool);
          setStationAiOther("");
        } else {
          setStationAiChoice("__other__");
          setStationAiOther(currentTool);
        }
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

  const handleCheckoutConfirmed = useCallback(
    (msg: string) => {
      setNotice(msg);
      load();
    },
    [load],
  );
  const handleCheckoutError = useCallback((msg: string) => setError(msg), []);
  useConfirmSupportCheckout(handleCheckoutConfirmed, handleCheckoutError);

  const sd = detail?.showdown ?? null;
  const shouldTick = sd?.status === "live" || sd?.status === "voting";
  const nowMs = useConditionalClockTick(shouldTick, 1000);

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
    action: "start-live" | "open-twist" | "lock-twist" | "tools-down" | "reveal-winner" | "reopen-live",
    twistId?: string,
  ) {
    setError(null);
    try {
      await controlShowdown(slug, action, twistId);
      if (action === "tools-down") {
        setLayout("all");
        setAudioSlot("muted");
        setRailTab("vote");
      }
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not run host action.");
    }
  }

  async function handleUpdateStationAi(nextStack: string[]) {
    if (!viewerBuilder) return;
    setStationAiBusy(true);
    setError(null);
    setNotice(null);
    try {
      await updateShowdownStation(slug, { slot: viewerBuilder.slot, aiStack: nextStack });
      setNotice(
        nextStack.length > 0
          ? `Station 0${viewerBuilder.slot} AI tools updated to ${nextStack.join(", ")}.`
          : `Station 0${viewerBuilder.slot} switched to No AI.`,
      );
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update station AI tools.");
    } finally {
      setStationAiBusy(false);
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

  async function handleSuperPitchTwist(amountCents: number) {
    if (!slug) return;
    if (twistPitch.trim().length < 4) {
      setError("Enter a curveball pitch (at least 4 characters) first.");
      return;
    }
    setInteractionBusy(true);
    setError(null);
    try {
      const res = await createShowdownInteractionCheckout(slug, {
        mode: "twist_pitch",
        body: twistPitch.trim(),
        amountCents,
      });
      window.location.assign(res.checkoutUrl);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not start Super-Pitch checkout.");
      setInteractionBusy(false);
    }
  }

  async function handleBackStation(slot: 1 | 2 | 3 | 4, amountCents: number) {
    if (!slug) return;
    setInteractionBusy(true);
    setError(null);
    try {
      const res = await createShowdownInteractionCheckout(slug, {
        mode: "station_back",
        slot,
        amountCents,
      });
      window.location.assign(res.checkoutUrl);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not start Station Backing checkout.");
      setInteractionBusy(false);
    }
  }

  async function handlePitchTwist(e: React.FormEvent) {
    e.preventDefault();
    if (!twistPitch.trim()) return;
    setError(null);
    try {
      await postShowdownMessage(slug, `[Twist pitch] ${twistPitch.trim()}`);
      setTwistPitch("");
      setNotice("Twist pitch posted to the arena feed.");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not submit twist pitch.");
    }
  }

  async function handleRespondInvite(decision: "accept" | "decline") {
    setInviteBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await respondShowdownInvite(slug, decision);
      setNotice(
        decision === "accept"
          ? `Invite accepted for Station 0${res.slot}. Open Channel Studio to route your OBS stream here.`
          : `You declined Station 0${res.slot}.`,
      );
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not respond to Showdown invite.");
    } finally {
      setInviteBusy(false);
    }
  }

  async function handleApplySlot(e: React.FormEvent) {
    e.preventDefault();
    const engine = resolveSelectWithOther(applyForm.engine, applyForm.engineOther);
    if (!applyForm.gameTitle.trim() || !applyForm.gamePitch.trim() || !engine) {
      setError("Enter your game title, pitch, and engine to apply.");
      return;
    }
    setInviteBusy(true);
    setError(null);
    setNotice(null);
    try {
      await applyToShowdown(slug, {
        gameTitle: applyForm.gameTitle.trim(),
        gamePitch: applyForm.gamePitch.trim(),
        engine,
        note: applyForm.note.trim(),
      });
      setShowApplyForm(false);
      setApplyForm({ gameTitle: "", gamePitch: "", engine: "", engineOther: "", note: "" });
      setNotice("Application sent. Waiting for the Showdown host to approve your station.");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not submit Showdown application.");
    } finally {
      setInviteBusy(false);
    }
  }

  async function handleHostInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteForm.handle.trim()) {
      setError("Enter a Foundry @handle to invite.");
      return;
    }
    const engine = resolveSelectWithOther(inviteForm.engine, inviteForm.engineOther);
    setInviteBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await inviteShowdownBuilder(slug, {
        handle: inviteForm.handle.trim(),
        ...(inviteForm.gameTitle.trim() ? { gameTitle: inviteForm.gameTitle.trim() } : {}),
        ...(engine ? { engine } : {}),
      });
      setInviteForm({ handle: "", gameTitle: "", engine: "", engineOther: "" });
      setNotice(
        res.builder
          ? `Invited @${res.builder.handle} to Station 0${res.builder.slot}.`
          : "Showdown invite sent.",
      );
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not invite creator.");
    } finally {
      setInviteBusy(false);
    }
  }

  async function handleReviewApplicant(applicantId: string, decision: "approve" | "decline") {
    setInviteBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await inviteShowdownBuilder(slug, { applicantId, decision });
      setNotice(
        decision === "approve" && res.builder
          ? `Approved @${res.builder.handle} for Station 0${res.builder.slot}.`
          : "Application declined.",
      );
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not review application.");
    } finally {
      setInviteBusy(false);
    }
  }

  const openSlots = sd?.status === "scheduled" ? (detail?.openSlots ?? openSlotsFor(sd)) : [];
  const pendingApplicants = (detail?.applicants ?? []).filter((a) => a.status === "pending");
  const viewerBuilder = detail?.viewerBuilder ?? null;
  const viewerApplicant = detail?.viewerApplicant ?? null;
  const allSlots = sd ? stationSlotsFor(sd) : [];
  const activeBuilders = sd ? activeBuildersFor(sd) : [];
  const focusedBuilder =
    activeBuilders.find((b) => b.slot === focusedSlot) ?? activeBuilders[0] ?? sd?.builders[0] ?? null;
  const sideSlots = allSlots.filter((entry) => entry.slot !== focusedBuilder?.slot);
  const activeTwist = sd?.twists.find((t) => t.status === "voting") ?? null;
  const lockedTwists = sd?.twists.filter((t) => t.status === "locked") ?? [];
  const clockTarget = sd?.status === "live" ? sd.endsAt : sd?.status === "voting" ? sd.votingEndsAt : null;
  const clock = formatCountdownParts(clockTarget, nowMs);
  const twistClock = formatHmsClock(activeTwist?.votingClosesAt ?? null, nowMs);
  const elapsed = sd ? formatElapsedMatch(sd.startedAt, sd.endsAt, sd.durationMinutes, nowMs) : null;

  const canApplyForOpenSlot =
    Boolean(sd) &&
    sd!.status === "scheduled" &&
    openSlots.length > 0 &&
    !detail?.isHost &&
    (!viewerBuilder || viewerBuilder.inviteStatus === "declined") &&
    viewerApplicant?.status !== "pending" &&
    viewerApplicant?.status !== "declined";

  const liveStationCount = activeBuilders.filter((b) => b.liveStatus === "live").length;
  const replayStationCount = activeBuilders.filter((b) => Boolean(b.replayPlaybackUrl)).length;

  function stationPlaybackSrc(b: ShowdownBuilder) {
    if (b.liveStatus === "live" && b.livePlaybackUrl) return b.livePlaybackUrl;
    if (b.replayPlaybackUrl) return b.replayPlaybackUrl;
    return null;
  }

  function stationStatusLabel(b: ShowdownBuilder) {
    if (sd?.winnerSlot === b.slot && sd.status === "completed") return "WINNER";
    if (b.inviteStatus === "invited") return "INVITED";
    if (b.inviteStatus === "declined") return "DECLINED";
    if (b.liveStatus === "live") return "LIVE";
    if (b.liveStatus === "reconnecting") return "RECONNECTING";
    if (b.replayPlaybackUrl) return "REPLAY";
    return "OFFLINE";
  }

  const voteTabLabel =
    sd?.status === "live" && activeTwist
      ? "Twist Vote"
      : sd?.status === "voting"
        ? "Final Vote"
        : sd?.status === "completed"
          ? "Final Results"
          : "Pitch a Twist";

  const hasPinnedBallot =
    (sd?.status === "live" && Boolean(activeTwist)) || sd?.status === "voting";

  function renderMatchBeats(compact = false) {
    if (!sd || !elapsed) return null;
    const progressPct =
      sd.status === "voting" || sd.status === "completed"
        ? 100
        : sd.status === "scheduled"
          ? 0
          : elapsed.progressPct;
    const isLiveOvertime = sd.status === "live" && elapsed.overtime;
    const orderedTwists = [...sd.twists].sort((a, b) => b.minuteMark - a.minuteMark);
    const nextUpcomingTwist =
      sd.status === "live" && !isLiveOvertime
        ? orderedTwists.find((t) => beatPositionPct(t.minuteMark, sd.durationMinutes) > progressPct) ?? null
        : null;

    return (
      <section className={`sd-beats-card ${compact ? "is-compact" : ""}`} aria-label="Match beats timeline">
        <div className="sd-beats-head cp-mono">
          <span>MATCH BEATS</span>
          <span className={isLiveOvertime ? "sd-accent-text" : "sd-subtle-text"}>
            {sd.status === "live"
              ? isLiveOvertime
                ? "00:00 LEFT · WAITING FOR TOOLS DOWN"
                : `ELAPSED ${elapsed.elapsedLabel} / ${elapsed.totalLabel} · ${elapsed.remainingLabel} LEFT`
              : sd.status === "scheduled"
                ? `00:00 / ${elapsed.totalLabel} · NOT STARTED`
                : `${elapsed.totalLabel} BUILD COMPLETE`}
          </span>
        </div>
        <div className={`sd-beats-track-wrap ${sd.status === "live" ? "has-playhead" : ""}`}>
          <div className="sd-beats-track">
            <span className="sd-beats-fill" style={{ width: `${progressPct}%` }} />
            <span className="sd-beat-dot is-start" style={{ left: "0%" }} aria-hidden="true" />
            {sd.twists.map((t) => {
              const pct = beatPositionPct(t.minuteMark, sd.durationMinutes);
              const passed = progressPct >= pct;
              return (
                <span
                  key={t.id}
                  className={`sd-beat-dot ${
                    t.status === "voting" ? "is-voting" : t.status === "locked" || passed ? "is-done" : ""
                  }`}
                  style={{ left: `${pct}%` }}
                  aria-hidden="true"
                />
              );
            })}
            <span
              className={`sd-beat-dot is-final ${
                sd.status === "voting" || sd.status === "completed" || isLiveOvertime ? "is-active" : ""
              }`}
              style={{ left: "100%" }}
              aria-hidden="true"
            />
            {sd.status === "live" && (
              <div
                className={`sd-now-playhead ${playheadAlignClass(progressPct)} ${isLiveOvertime ? "is-overtime" : ""}`}
                style={{ left: `${progressPct}%` }}
                aria-label={`Current match position: ${elapsed.elapsedLabel} elapsed`}
              >
                <span className="sd-now-badge cp-mono">
                  {isLiveOvertime ? "00:00 · TOOLS DOWN" : `NOW · ${elapsed.elapsedLabel}`}
                </span>
                <span className="sd-now-needle" aria-hidden="true" />
              </div>
            )}
          </div>
        </div>
        <div className="sd-beats-cols">
          <div className={`sd-beat-col ${sd.status === "scheduled" ? "is-current-phase" : ""}`}>
            <div className="cp-mono sd-beat-mark is-start">{sd.durationMinutes}:00 · GO</div>
            <div className="sd-beat-detail">
              {sd.status === "scheduled" ? "Pre-match lobby" : "Theme revealed"}
            </div>
          </div>
          {sd.twists.map((t) => {
            const winnerOpt = t.options.find((o) => o.id === t.winningOptionId);
            const tClock = formatHmsClock(t.votingClosesAt, nowMs);
            const isCurrent =
              sd.status === "live" && (t.status === "voting" || nextUpcomingTwist?.id === t.id);
            return (
              <div key={t.id} className={`sd-beat-col ${isCurrent ? "is-current-phase" : ""}`}>
                <div
                  className={`cp-mono sd-beat-mark ${
                    t.status === "voting" ? "is-voting" : t.status === "locked" ? "is-done" : ""
                  }`}
                >
                  {t.minuteMark}:00 · TWIST {t.order}
                  {isCurrent && <span className="sd-phase-tag">NEXT</span>}
                </div>
                <div className="sd-beat-detail">
                  {winnerOpt
                    ? winnerOpt.title
                    : t.status === "voting"
                      ? !tClock.expired
                        ? `Voting now · closes in ${tClock.compact}`
                        : "Voting now"
                      : "Upcoming"}
                </div>
              </div>
            );
          })}
          <div
            className={`sd-beat-col is-end ${
              sd.status === "voting" || isLiveOvertime || (sd.status === "live" && !nextUpcomingTwist)
                ? "is-current-phase"
                : ""
            }`}
          >
            <div
              className={`cp-mono sd-beat-mark is-final ${
                sd.status === "voting" || sd.status === "completed" || isLiveOvertime ? "is-active" : ""
              }`}
            >
              00:00 · TOOLS DOWN
            </div>
            <div className="sd-beat-detail">
              {isLiveOvertime
                ? "Time up · waiting for host lock"
                : sd.status === "voting"
                  ? "Sealed final vote open"
                  : sd.status === "completed"
                    ? "Final tally unsealed"
                    : "Sealed final vote opens"}
            </div>
          </div>
        </div>
      </section>
    );
  }

  function renderLineupTable() {
    if (!sd) return null;
    return (
      <section className="sd-lineup-card" aria-label="Showdown lineup">
        <div className="sd-lineup-head">
          <div>
            <div className="cp-kicker">LINEUP</div>
            <p className="sd-lineup-subtitle">{sd.subtitle}</p>
          </div>
          <span className="cp-mono sd-subtle-text sd-lineup-clock-meta">
            {sd.durationMinutes} min build · {sd.votingDurationSeconds}s sealed final vote
          </span>
        </div>
        <div className="sd-lineup-table-wrap">
          <table className="sd-lineup-table">
            <thead>
              <tr>
                <th>STN</th>
                <th>CREATOR</th>
                <th>GAME</th>
                <th>STACK</th>
                <th>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {allSlots.map(({ slot, builder }) => {
                if (!builder) {
                  return (
                    <tr key={slot} className="is-open-row">
                      <td className="cp-mono sd-subtle-text">0{slot}</td>
                      <td>
                        <span className="sd-accent-text" style={{ fontWeight: 600 }}>
                          Open station
                        </span>
                        <div className="cp-mono sd-subtle-text">standby</div>
                      </td>
                      <td className="sd-subtle-text">-</td>
                      <td className="sd-subtle-text">-</td>
                      <td>
                        {canApplyForOpenSlot && data.session.profileId ? (
                          <button
                            type="button"
                            className="cp-btn cp-btn-sm cp-btn-primary"
                            onClick={() => setShowApplyForm(true)}
                          >
                            Apply
                          </button>
                        ) : (
                          <span className="cp-mono sd-subtle-text">OPEN</span>
                        )}
                      </td>
                    </tr>
                  );
                }
                const isWinner = sd.status === "completed" && sd.winnerSlot === builder.slot;
                const isFocused = focusedBuilder?.slot === builder.slot;
                const status = stationStatusLabel(builder);
                return (
                  <tr
                    key={slot}
                    className={`${isFocused ? "is-focused-row" : ""} ${isWinner ? "is-winner-row" : ""}`}
                    onClick={() => {
                      setFocusedSlot(builder.slot);
                      setAudioSlot(builder.slot);
                    }}
                  >
                    <td className="cp-mono sd-lineup-slot">0{slot}</td>
                    <td>
                      <div className="sd-lineup-builder-name">{builder.name}</div>
                      <Link
                        to={`/channel/${encodeURIComponent(builder.handle)}`}
                        className="cp-mono sd-subtle-text sd-handle-link"
                        onClick={(e) => e.stopPropagation()}
                      >
                        @{builder.handle}
                      </Link>
                    </td>
                    <td>
                      <div className="sd-lineup-game">{builder.gameTitle}</div>
                      <div className="sd-lineup-pitch">{builder.gamePitch}</div>
                    </td>
                    <td>
                      <div className="sd-lineup-stack cp-mono">
                        <span>{builder.engine}</span>
                        <span className="sd-subtle-text">
                          {builder.aiStack.length > 0 ? builder.aiStack.join(", ") : "No AI"}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="cp-row" style={{ gap: 6, flexWrap: "wrap" }}>
                        <span
                          className={`cp-mono sd-status-tag ${
                            isWinner
                              ? "is-winner"
                              : builder.liveStatus === "live"
                                ? "is-live"
                                : ""
                          }`}
                        >
                          {status}
                        </span>
                        {(detail?.backing?.stationBackingCents?.[String(builder.slot)] ?? 0) > 0 && (
                          <span className="sd-backed-pill cp-mono">
                            {formatSupportDollars(detail!.backing!.stationBackingCents[String(builder.slot)]!)} backed
                          </span>
                        )}
                        {data.session.profileId &&
                          sd.status !== "completed" &&
                          builder.profileId !== data.session.profileId &&
                          detail?.backing?.stationPayoutReady?.[String(builder.slot)] && (
                            <button
                              type="button"
                              className="cp-btn cp-btn-sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setBackingSlot((prev) => (prev === builder.slot ? null : builder.slot));
                              }}
                            >
                              {backingSlot === builder.slot ? "Close" : "Back"}
                            </button>
                          )}
                      </div>
                      {backingSlot === builder.slot && (
                        <div
                          className="sd-back-popover"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="cp-mono sd-subtle-text">Back @{builder.handle} directly:</span>
                          {[200, 500, 1000].map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              className="cp-btn cp-btn-sm cp-btn-primary"
                              disabled={interactionBusy}
                              onClick={() => handleBackStation(builder.slot, amt)}
                            >
                              {formatSupportDollars(amt)}
                            </button>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  return (
    <CreatorShell surface="showdowns" register="theater">
      <div className="cp-container sd-arena-page">
        {error && <div className="cp-error">{error}</div>}
        {notice && (
          <div className="cp-notice" role="status">
            {notice}
          </div>
        )}

        {!detail || !sd ? (
          <p className="cp-muted">Loading arena…</p>
        ) : (
          <>
            {/* Compact Top Match HUD */}
            <header className="sd-arena-hud">
              <div className="sd-hud-left">
                <Link to="/showdowns" className="sd-hud-back" aria-label="Back to Showdowns">
                  <span aria-hidden="true">&larr;</span>
                  <span className="sd-hud-back-text">Showdowns</span>
                </Link>
                <div className="sd-hud-identity">
                  <div className="sd-hud-title-row">
                    <span className="cp-mono sd-hud-num">#{sd.number}</span>
                    <h1 className="cp-display sd-hud-theme">{sd.theme}</h1>
                    {sd.status === "live" ? (
                      <span className="cp-pill cp-pill-live">
                        <span className="cp-live-dot" aria-hidden="true" />
                        LIVE
                      </span>
                    ) : sd.status === "voting" ? (
                      <span className="cp-pill cp-pill-accent">BUILDS LOCKED</span>
                    ) : sd.status === "completed" ? (
                      <span className="cp-pill sd-pill-winner">FINAL TALLY UNSEALED</span>
                    ) : (
                      <span className="cp-pill">
                        SCHEDULED · {sd.builders.length} CREATORS, {sd.durationMinutes} MIN
                      </span>
                    )}
                  </div>
                  {sd.status === "scheduled" && (
                    <div className="sd-hud-subnote">Waiting for match start.</div>
                  )}
                </div>
              </div>

              <div className="sd-hud-right">
                <div className="sd-hud-clock-group">
                  <span className="sd-hud-clock cp-mono">
                    {sd.status === "completed"
                      ? "00:00"
                      : sd.status === "scheduled"
                        ? `${String(sd.durationMinutes).padStart(2, "0")}:00`
                        : clock.mmss}
                  </span>
                  <span className="sd-hud-clock-label cp-mono">
                    {sd.status === "live"
                      ? "TIME LEFT"
                      : sd.status === "voting"
                        ? "VOTING LEFT"
                        : sd.status === "scheduled"
                          ? "SCHEDULED"
                          : sd.winnerSlot
                            ? `WINNER 0${sd.winnerSlot}`
                            : "COMPLETE"}
                  </span>
                </div>

                {typeof detail.viewerCount === "number" && detail.viewerCount > 0 && (
                  <span className="sd-hud-viewers cp-mono">
                    {detail.viewerCount.toLocaleString("en-US")} watching
                  </span>
                )}

                {canApplyForOpenSlot &&
                  (data.session.profileId ? (
                    <button
                      type="button"
                      className="cp-btn cp-btn-sm sd-hud-apply-btn"
                      onClick={() => setShowApplyForm((v) => !v)}
                    >
                      <span>{showApplyForm ? "Close apply form" : "Apply for open slot"}</span>
                      {!showApplyForm && (
                        <span className="sd-hud-slot-chip cp-mono">STN 0{openSlots[0]}</span>
                      )}
                    </button>
                  ) : (
                    <Link to="/sign-in" className="cp-btn cp-btn-sm">
                      Sign in to apply
                    </Link>
                  ))}

                {viewerApplicant?.status === "pending" && (
                  <span className="cp-pill cp-pill-accent">Application pending</span>
                )}

                {detail.isHost && (
                  <button
                    type="button"
                    className={`cp-btn cp-btn-sm ${hostControlsOpen ? "cp-btn-primary" : ""}`}
                    onClick={() => setHostControlsOpen((v) => !v)}
                  >
                    Host controls
                    {pendingApplicants.length > 0 ? ` (${pendingApplicants.length})` : ""}
                  </button>
                )}
              </div>
            </header>

            {/* Invited Builder Accept / Decline Banner (scheduled pre-match lobby only) */}
            {viewerBuilder?.inviteStatus === "invited" && sd.status === "scheduled" && (
              <div className="cp-card cp-card-accent sd-context-bar">
                <div className="cp-row-between" style={{ flexWrap: "wrap", gap: 10 }}>
                  <div>
                    <span className="cp-kicker">SHOWDOWN INVITE</span>
                    <div style={{ fontWeight: 700, marginTop: 2 }}>
                      You are invited to Station 0{viewerBuilder.slot} ({viewerBuilder.gameTitle})
                    </div>
                    <p className="cp-muted" style={{ margin: "2px 0 0", fontSize: 12.5 }}>
                      Accept to unlock live OBS routing into this Showdown arena.
                    </p>
                  </div>
                  <div className="cp-row">
                    <button
                      type="button"
                      className="cp-btn cp-btn-sm cp-btn-primary"
                      disabled={inviteBusy}
                      onClick={() => handleRespondInvite("accept")}
                    >
                      Accept Invite
                    </button>
                    <button
                      type="button"
                      className="cp-btn cp-btn-sm"
                      disabled={inviteBusy}
                      onClick={() => handleRespondInvite("decline")}
                    >
                      Decline
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Confirmed Builder OBS Routing Hint & Optional AI Tools Toggle */}
            {viewerBuilder?.inviteStatus === "accepted" &&
              (sd.status === "scheduled" || sd.status === "live") && (
                <div className="cp-card sd-context-bar sd-builder-tools-bar">
                  {viewerBuilder.liveStatus !== "live" && (
                    <div className="cp-row-between" style={{ flexWrap: "wrap", gap: 10 }}>
                      <div>
                        <span className="cp-kicker">STATION 0{viewerBuilder.slot} CONFIRMED</span>
                        <div className="cp-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
                          Start streaming in OBS, then route your broadcast to Station 0{viewerBuilder.slot} from Channel Studio.
                        </div>
                      </div>
                      <Link to="/workspace/channel?tab=live" className="cp-btn cp-btn-primary cp-btn-sm">
                        Go to Channel Studio
                      </Link>
                    </div>
                  )}
                  <form
                    className="sd-station-ai-row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const resolved = resolveSelectWithOther(stationAiChoice, stationAiOther);
                      void handleUpdateStationAi(!resolved || resolved === "None" ? [] : [resolved]);
                    }}
                  >
                    <SelectWithOtherField
                      label={`Station 0${viewerBuilder.slot} AI tools (optional, turn on or off anytime)`}
                      value={stationAiChoice}
                      otherValue={stationAiOther}
                      options={AI_STACK_OPTIONS}
                      placeholder="No AI"
                      otherPlaceholder="Enter AI tool"
                      onChange={(value) => setStationAiChoice(value)}
                      onOtherChange={(value) => setStationAiOther(value)}
                    />
                    <div className="sd-station-ai-actions">
                      <button type="submit" className="cp-btn cp-btn-sm cp-btn-primary" disabled={stationAiBusy}>
                        {stationAiBusy ? "Saving..." : "Update AI status"}
                      </button>
                      {viewerBuilder.aiStack.length > 0 && (
                        <button
                          type="button"
                          className="cp-btn cp-btn-sm cp-btn-ghost"
                          disabled={stationAiBusy}
                          onClick={() => void handleUpdateStationAi([])}
                        >
                          Turn off AI
                        </button>
                      )}
                    </div>
                  </form>
                </div>
              )}

            {/* Applicant Pending / Declined Status (pre-match lobby only) */}
            {sd.status === "scheduled" &&
              !detail.isHost &&
              (!viewerBuilder || viewerBuilder.inviteStatus === "declined") &&
              (viewerApplicant?.status === "pending" || viewerApplicant?.status === "declined") && (
                <div className="cp-card sd-context-bar">
                  {viewerApplicant.status === "pending" ? (
                    <div className="cp-row-between" style={{ flexWrap: "wrap", gap: 8 }}>
                      <div>
                        <span className="cp-kicker">OPEN STATION APPLICATION PENDING</span>
                        <div className="cp-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
                          Waiting for the Showdown host to approve your entry ({viewerApplicant.gameTitle}).
                        </div>
                      </div>
                      <span className="cp-pill cp-pill-accent">Pending Approval</span>
                    </div>
                  ) : (
                    <div className="cp-muted" style={{ fontSize: 12.5 }}>
                      Your request for an open station in this Showdown was declined by the host.
                    </div>
                  )}
                </div>
              )}

            {/* Collapsible Open-Slot Application Form */}
            {showApplyForm && canApplyForOpenSlot && data.session.profileId && (
              <form className="cp-card cp-card-accent sd-context-bar" onSubmit={handleApplySlot}>
                <div className="cp-row-between" style={{ marginBottom: 10 }}>
                  <div>
                    <span className="cp-kicker">APPLY FOR STATION 0{openSlots[0]}</span>
                    <div className="cp-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
                      Once approved by the host, route your OBS feed live from Channel Studio.
                    </div>
                  </div>
                  <button
                    type="button"
                    className="cp-btn cp-btn-sm cp-btn-ghost"
                    onClick={() => setShowApplyForm(false)}
                  >
                    Close
                  </button>
                </div>
                <div className="cp-form-grid">
                  <div className="cp-field">
                    <label className="cp-label">Game title</label>
                    <input
                      className="cp-input"
                      required
                      maxLength={80}
                      placeholder="What are you building?"
                      value={applyForm.gameTitle}
                      onChange={(e) => setApplyForm({ ...applyForm, gameTitle: e.target.value })}
                    />
                  </div>
                  <SelectWithOtherField
                    label="Engine"
                    required
                    value={applyForm.engine}
                    otherValue={applyForm.engineOther}
                    options={ENGINE_OPTIONS}
                    placeholder="Select an engine"
                    otherPlaceholder="Enter engine name"
                    onChange={(value) => setApplyForm((prev) => ({ ...prev, engine: value }))}
                    onOtherChange={(value) => setApplyForm((prev) => ({ ...prev, engineOther: value }))}
                  />
                  <div className="cp-field">
                    <label className="cp-label">Short pitch</label>
                    <input
                      className="cp-input"
                      required
                      maxLength={200}
                      placeholder="One-sentence concept"
                      value={applyForm.gamePitch}
                      onChange={(e) => setApplyForm({ ...applyForm, gamePitch: e.target.value })}
                    />
                  </div>
                  <div className="cp-field">
                    <label className="cp-label">Note to host (optional)</label>
                    <input
                      className="cp-input"
                      maxLength={240}
                      placeholder="OBS ready, experience, etc."
                      value={applyForm.note}
                      onChange={(e) => setApplyForm({ ...applyForm, note: e.target.value })}
                    />
                  </div>
                </div>
                <div style={{ marginTop: 10 }}>
                  <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm" disabled={inviteBusy}>
                    {inviteBusy ? "Submitting..." : "Submit Application"}
                  </button>
                </div>
              </form>
            )}

            {/* Host Arena Controls Drawer */}
            {detail.isHost && hostControlsOpen && (
              <div className="cp-card cp-card-accent sd-context-bar">
                <div className="cp-row-between" style={{ flexWrap: "wrap", gap: 8 }}>
                  <span className="cp-kicker">HOST ARENA CONTROLS</span>
                  <div className="cp-row" style={{ flexWrap: "wrap", gap: 6 }}>
                    {sd.status === "scheduled" && (
                      <button
                        type="button"
                        className="cp-btn cp-btn-sm cp-btn-primary"
                        onClick={() => handleControl("start-live")}
                      >
                        Lock roster &amp; start live
                      </button>
                    )}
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
                    {(sd.status === "voting" || sd.status === "completed") && (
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

                {sd.status === "scheduled" && (pendingApplicants.length > 0 || openSlots.length > 0) && (
                  <div
                    className="cp-stack-sm"
                    style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--cp-border)" }}
                  >
                    {pendingApplicants.length > 0 && (
                      <div className="cp-stack-sm">
                        <span className="cp-kicker">
                          PENDING STATION APPLICATIONS ({pendingApplicants.length})
                        </span>
                        {pendingApplicants.map((app) => (
                          <div
                            key={app.id}
                            className="cp-card-recessed cp-row-between"
                            style={{ padding: 10, flexWrap: "wrap", gap: 8 }}
                          >
                            <div>
                              <div className="cp-row">
                                <strong>{app.name}</strong>
                                <span className="cp-mono cp-muted" style={{ fontSize: 12 }}>
                                  @{app.handle}
                                </span>
                                <span className="cp-tag">{app.engine}</span>
                              </div>
                              <div style={{ fontSize: 12.5, marginTop: 2 }}>
                                <strong>{app.gameTitle}</strong> ·{" "}
                                <span className="cp-muted">{app.gamePitch}</span>
                              </div>
                              {app.note && (
                                <div className="cp-muted" style={{ fontSize: 12, marginTop: 2 }}>
                                  {app.note}
                                </div>
                              )}
                            </div>
                            <div className="cp-row">
                              {openSlots.length > 0 && (
                                <button
                                  type="button"
                                  className="cp-btn cp-btn-primary cp-btn-sm"
                                  disabled={inviteBusy}
                                  onClick={() => handleReviewApplicant(app.id, "approve")}
                                >
                                  Approve (Station 0{openSlots[0]})
                                </button>
                              )}
                              <button
                                type="button"
                                className="cp-btn cp-btn-sm"
                                disabled={inviteBusy}
                                onClick={() => handleReviewApplicant(app.id, "decline")}
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {openSlots.length > 0 && (
                      <form className="cp-stack-sm" onSubmit={handleHostInvite}>
                        <span className="cp-kicker">
                          INVITE BUILDER BY @HANDLE ({openSlots.length} OPEN SLOT{openSlots.length === 1 ? "" : "S"})
                        </span>
                        <div className="cp-form-grid">
                          <div className="cp-field">
                            <label className="cp-label">Foundry @handle</label>
                            <input
                              className="cp-input"
                              required
                              placeholder="@creatorhandle"
                              value={inviteForm.handle}
                              onChange={(e) => setInviteForm({ ...inviteForm, handle: e.target.value })}
                            />
                          </div>
                          <div className="cp-field">
                            <label className="cp-label">Game title (optional)</label>
                            <input
                              className="cp-input"
                              maxLength={80}
                              placeholder="Entry title"
                              value={inviteForm.gameTitle}
                              onChange={(e) => setInviteForm({ ...inviteForm, gameTitle: e.target.value })}
                            />
                          </div>
                          <SelectWithOtherField
                            label="Engine (optional)"
                            value={inviteForm.engine}
                            otherValue={inviteForm.engineOther}
                            options={ENGINE_OPTIONS}
                            placeholder="Select an engine"
                            otherPlaceholder="Enter engine name"
                            onChange={(value) => setInviteForm((prev) => ({ ...prev, engine: value }))}
                            onOtherChange={(value) => setInviteForm((prev) => ({ ...prev, engineOther: value }))}
                          />
                        </div>
                        <div>
                          <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm" disabled={inviteBusy}>
                            {inviteBusy ? "Sending..." : `Send Invite (Station 0${openSlots[0]})`}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Main 2-Column Broadcast Arena + Sticky Tabbed Rail */}
            <div className="sd-arena-layout">
              <div className="sd-stage-col">
                {/* Stage Controls Bar */}
                <div className="sd-stage-controls">
                  <div className="sd-stage-controls-left">
                    <div className="sd-seg-group" role="group" aria-label="Stage layout">
                      <button
                        type="button"
                        className={`sd-seg-btn ${layout === "focus" ? "is-active" : ""}`}
                        onClick={() => setLayout("focus")}
                      >
                        Focus
                      </button>
                      <button
                        type="button"
                        className={`sd-seg-btn ${layout === "all" ? "is-active" : ""}`}
                        onClick={() => setLayout("all")}
                      >
                        Quad
                      </button>
                    </div>

                    <div className="sd-audio-group" role="group" aria-label="Audio station">
                      <span className="cp-mono sd-subtle-text sd-audio-label">AUDIO</span>
                      {allSlots.map(({ slot, builder }) => {
                        if (!builder) {
                          return (
                            <span
                              key={slot}
                              className="sd-audio-btn is-empty cp-mono"
                              title={`Station 0${slot} open`}
                            >
                              0{slot}
                            </span>
                          );
                        }
                        const isActiveAudio = audioSlot === slot;
                        return (
                          <button
                            key={slot}
                            type="button"
                            className={`sd-audio-btn cp-mono ${isActiveAudio ? "is-active" : ""}`}
                            aria-pressed={isActiveAudio}
                            aria-label={`Audio Station 0${slot} ${builder.name}`}
                            title={`Station 0${slot} ${builder.name} (${builder.gameTitle})`}
                            onClick={() => {
                              setAudioSlot(slot);
                              setFocusedSlot(slot);
                            }}
                          >
                            0{slot}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        className={`sd-audio-mute-btn ${audioSlot === "muted" ? "is-active" : ""}`}
                        aria-pressed={audioSlot === "muted"}
                        onClick={() => setAudioSlot("muted")}
                      >
                        Mute all
                      </button>
                    </div>
                  </div>

                  <span className="cp-mono sd-subtle-text sd-stage-live-count">
                    {sd.status === "live"
                      ? `${liveStationCount} OF ${activeBuilders.length} STATIONS LIVE`
                      : sd.status === "voting" || sd.status === "completed"
                        ? `${replayStationCount} OF ${activeBuilders.length} REPLAYS READY`
                        : `${activeBuilders.length} OF 4 STATIONS`}
                  </span>
                </div>

                {/* Broadcast Stage (Focus or Quad) */}
                {layout === "focus" && focusedBuilder ? (
                  <div className="sd-focus-stage">
                    <div className="sd-primary-station">
                      <div className="sd-primary-video">
                        {stationPlaybackSrc(focusedBuilder) ? (
                          <FoundryVideoPlayer
                            src={stationPlaybackSrc(focusedBuilder)}
                            poster={
                              focusedBuilder.liveStatus === "live"
                                ? null
                                : focusedBuilder.replayThumbnailUrl
                            }
                            title={`Station 0${focusedBuilder.slot} ${focusedBuilder.name}`}
                            isLive={focusedBuilder.liveStatus === "live"}
                            muted={audioSlot !== focusedBuilder.slot}
                            autoPlay={focusedBuilder.liveStatus === "live"}
                          />
                        ) : (
                          <div className="sd-standby-stage">
                            <div className="sd-standby-head">
                              <span className="sd-stn-chip cp-mono">0{focusedBuilder.slot}</span>
                              <span className="sd-badge-dark cp-mono">
                                {stationStatusLabel(focusedBuilder)}
                              </span>
                            </div>
                            <div className="sd-standby-center">
                              <div className="cp-display cp-display-lg">{focusedBuilder.gameTitle}</div>
                              <p className="cp-muted" style={{ margin: "6px 0 0", fontSize: 13 }}>
                                {focusedBuilder.gamePitch}
                              </p>
                              <p className="cp-mono sd-subtle-text" style={{ margin: "10px 0 0", fontSize: 11.5 }}>
                                {focusedBuilder.inviteStatus === "invited"
                                  ? `Waiting for @${focusedBuilder.handle} to accept their Showdown invite`
                                  : sd.status === "scheduled"
                                    ? `Scheduled station for @${focusedBuilder.handle}`
                                    : `Waiting for @${focusedBuilder.handle} to route OBS to this Showdown via Channel Studio`}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="sd-focused-bar">
                        <div className="sd-focused-bar-left">
                          <span className="sd-initials cp-mono">{builderInitials(focusedBuilder.name)}</span>
                          <div className="sd-focused-meta">
                            <div className="sd-focused-title-row">
                              <span className="cp-mono sd-accent-text">0{focusedBuilder.slot}</span>
                              <strong className="sd-focused-game">{focusedBuilder.gameTitle}</strong>
                              {sd.status === "completed" && sd.winnerSlot === focusedBuilder.slot && (
                                <span className="sd-badge-winner cp-mono">WINNER</span>
                              )}
                            </div>
                            <div className="sd-focused-desc">
                              <span>{focusedBuilder.name}</span>{" "}
                              <Link
                                to={`/channel/${encodeURIComponent(focusedBuilder.handle)}`}
                                className="cp-mono sd-handle-link"
                              >
                                @{focusedBuilder.handle}
                              </Link>
                              {focusedBuilder.gamePitch ? ` · ${focusedBuilder.gamePitch}` : ""}
                            </div>
                          </div>
                        </div>

                        <div className="sd-focused-bar-right">
                          <div className="sd-focused-tags">
                            <span className="cp-tag">{focusedBuilder.engine}</span>
                            {focusedBuilder.aiStack.map((tool) => (
                              <span key={tool} className="cp-tag">
                                {tool}
                              </span>
                            ))}
                          </div>
                          <div className="sd-focused-actions">
                            <button
                              type="button"
                              className={`sd-audio-pill cp-mono ${
                                audioSlot === focusedBuilder.slot ? "is-on" : ""
                              }`}
                              onClick={() =>
                                setAudioSlot(audioSlot === focusedBuilder.slot ? "muted" : focusedBuilder.slot)
                              }
                            >
                              {audioSlot === focusedBuilder.slot ? "AUDIO ON" : "MUTED"}
                            </button>
                            <button
                              type="button"
                              className="cp-btn cp-btn-sm sd-mobile-quad-btn"
                              onClick={() => setLayout("all")}
                            >
                              Quad
                            </button>
                            {focusedBuilder.replayVideoId && focusedBuilder.liveStatus !== "live" && (
                              <Link
                                to={`/watch/${encodeURIComponent(focusedBuilder.replayVideoId)}`}
                                className="cp-btn cp-btn-sm"
                              >
                                Open replay
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Desktop Side Station Stack */}
                    <div className="sd-side-stations">
                      {sideSlots.map(({ slot, builder }) => {
                        if (!builder) {
                          return (
                            <button
                              key={slot}
                              type="button"
                              className="sd-side-tile is-open"
                              disabled={!canApplyForOpenSlot || !data.session.profileId}
                              onClick={() => setShowApplyForm(true)}
                            >
                              <div className="sd-side-open-box">
                                <span className="sd-stn-chip cp-mono">0{slot}</span>
                                <div className="cp-mono sd-side-open-label">STANDBY</div>
                                <div className="sd-subtle-text" style={{ fontSize: 11.5 }}>
                                  No feed yet
                                </div>
                              </div>
                              <div className="sd-side-foot">
                                <div className="cp-mono sd-subtle-text">open station</div>
                                <div className="cp-mono sd-accent-text" style={{ fontWeight: 700 }}>
                                  {canApplyForOpenSlot ? "APPLY FOR SLOT" : "AWAITING A BUILDER"}
                                </div>
                              </div>
                            </button>
                          );
                        }
                        const src = stationPlaybackSrc(builder);
                        const isLive = builder.liveStatus === "live";
                        return (
                          <button
                            key={slot}
                            type="button"
                            className={`sd-side-tile ${audioSlot === slot ? "is-active" : ""}`}
                            onClick={() => {
                              setFocusedSlot(slot);
                              setAudioSlot(slot);
                            }}
                          >
                            <div className="sd-side-media">
                              {src && isLive ? (
                                <FoundryVideoPlayer
                                  src={src}
                                  title={`Station 0${slot} ${builder.name} preview`}
                                  isLive
                                  muted
                                  autoPlay
                                  controls={false}
                                />
                              ) : builder.replayThumbnailUrl ? (
                                <img
                                  src={builder.replayThumbnailUrl}
                                  alt={`Station 0${slot} ${builder.gameTitle}`}
                                  className="sd-thumb-img"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="sd-side-placeholder">
                                  <span className="cp-mono sd-subtle-text">{stationStatusLabel(builder)}</span>
                                </div>
                              )}
                              <span className="sd-side-slot-overlay cp-mono">0{slot}</span>
                            </div>
                            <div className="sd-side-foot">
                              <div className="sd-side-foot-row">
                                <span className="cp-mono sd-subtle-text">@{builder.handle}</span>
                                {isLive && <span className="sd-live-sq" aria-hidden="true" />}
                              </div>
                              <div className="sd-side-game">{builder.gameTitle}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="cp-arena-allfour sd-quad-stage">
                    {allSlots.map(({ slot, builder }) => {
                      if (!builder) {
                        return (
                          <div key={slot} className="sd-quad-cell is-open">
                            <div className="sd-quad-open-body">
                              <span className="sd-open-plus" aria-hidden="true">+</span>
                              <div className="cp-mono sd-open-title">STATION 0{slot} · OPEN</div>
                              <div className="sd-open-copy">Open station awaiting a builder.</div>
                              {canApplyForOpenSlot && data.session.profileId && (
                                <button
                                  type="button"
                                  className="cp-btn cp-btn-primary cp-btn-sm"
                                  onClick={() => setShowApplyForm(true)}
                                >
                                  Apply for Station 0{slot}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      }
                      const src = stationPlaybackSrc(builder);
                      return (
                        <div
                          key={slot}
                          className={`cp-station sd-quad-cell ${audioSlot === slot ? "is-active" : ""}`}
                        >
                          <div className="sd-quad-cell-video">
                            {src ? (
                              <FoundryVideoPlayer
                                src={src}
                                poster={builder.liveStatus === "live" ? null : builder.replayThumbnailUrl}
                                title={`Station 0${slot} ${builder.name}`}
                                isLive={builder.liveStatus === "live"}
                                muted={audioSlot !== slot}
                                autoPlay={builder.liveStatus === "live"}
                                controls={builder.liveStatus !== "live"}
                              />
                            ) : (
                              <div className="sd-standby-stage is-compact">
                                <div className="sd-standby-head">
                                  <span className="sd-stn-chip cp-mono">0{slot}</span>
                                  <span className="sd-badge-dark cp-mono">
                                    {stationStatusLabel(builder)}
                                  </span>
                                </div>
                                <div className="sd-standby-center">
                                  <div className="cp-display cp-display-md">{builder.gameTitle}</div>
                                  <div className="cp-mono sd-subtle-text" style={{ fontSize: 11.5, marginTop: 4 }}>
                                    {builder.engine} · @{builder.handle}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                          <div className="sd-quad-cell-foot">
                            <div className="sd-quad-cell-meta">
                              <span className="cp-mono">
                                <span className="sd-accent-text">0{slot}</span> {builder.name}
                                {sd.winnerSlot === slot && sd.status === "completed" ? " · WINNER" : ""}
                              </span>
                              <span className="sd-subtle-text" style={{ fontSize: 11.5 }}>
                                {builder.gameTitle}
                              </span>
                            </div>
                            <div className="cp-row" style={{ gap: 4 }}>
                              <button
                                type="button"
                                className={`cp-btn cp-btn-sm ${audioSlot === slot ? "cp-btn-primary" : "cp-btn-ghost"}`}
                                onClick={() => setAudioSlot(audioSlot === slot ? "muted" : slot)}
                              >
                                {audioSlot === slot ? "Mute" : "Audio"}
                              </button>
                              <button
                                type="button"
                                className="cp-btn cp-btn-sm"
                                onClick={() => {
                                  setFocusedSlot(slot);
                                  setAudioSlot(slot);
                                  setLayout("focus");
                                }}
                              >
                                Focus
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Mobile 4-Station Switcher Strip */}
                <div
                  className="sd-mobile-stations"
                  style={{ "--sd-slot-count": Math.max(1, allSlots.length) } as React.CSSProperties}
                  aria-label="Switch active station"
                >
                  {allSlots.map(({ slot, builder }) => {
                    if (!builder) {
                      return (
                        <button
                          key={slot}
                          type="button"
                          className="sd-mob-stn is-open"
                          disabled={!canApplyForOpenSlot || !data.session.profileId}
                          onClick={() => setShowApplyForm(true)}
                        >
                          <span className="cp-mono sd-subtle-text">0{slot} · OPEN</span>
                          <span className="cp-mono sd-accent-text" style={{ fontWeight: 700 }}>
                            {canApplyForOpenSlot ? "APPLY" : "STANDBY"}
                          </span>
                        </button>
                      );
                    }
                    const thumb = builder.liveThumbnailUrl || builder.replayThumbnailUrl || null;
                    const isSelected = focusedBuilder?.slot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        className={`sd-mob-stn ${isSelected ? "is-selected" : ""}`}
                        onClick={() => {
                          setFocusedSlot(slot);
                          setAudioSlot(slot);
                          setLayout("focus");
                        }}
                      >
                        <div className="sd-mob-stn-thumb">
                          {thumb ? (
                            <img src={thumb} alt="" className="sd-thumb-img" loading="lazy" />
                          ) : (
                            <span className="cp-mono sd-subtle-text">0{slot}</span>
                          )}
                          <span className="sd-mob-stn-num cp-mono">0{slot}</span>
                          {builder.liveStatus === "live" && (
                            <span className="sd-mob-stn-live" aria-hidden="true" />
                          )}
                        </div>
                        <span className="cp-mono sd-mob-stn-handle">@{builder.handle}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Desktop Match Beats + Lineup (Mobile moves these to the Lineup tab) */}
                <div className="sd-desktop-below-stage">
                  {renderMatchBeats(false)}
                  {renderLineupTable()}
                </div>
              </div>

              {/* Sticky Full-Height Right Rail: Non-Competing Twist/Final Vote + Arena Chat */}
              <aside className="sd-right-rail" aria-label="Arena chat and showdown voting">
                <div className="sd-rail-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={railTab === "chat"}
                    className={`sd-rail-tab ${railTab === "chat" ? "is-active" : ""}`}
                    onClick={() => setRailTab("chat")}
                  >
                    <span>Arena Chat</span>
                    <span className="sd-rail-tab-count cp-mono">{detail.messages.length}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={railTab === "vote"}
                    className={`sd-rail-tab ${railTab === "vote" ? "is-active" : ""}`}
                    onClick={() => setRailTab("vote")}
                  >
                    {sd.status === "live" && activeTwist && (
                      <span className="sd-live-sq" aria-hidden="true" />
                    )}
                    <span>{voteTabLabel}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={railTab === "lineup"}
                    className={`sd-rail-tab sd-mobile-only-tab ${railTab === "lineup" ? "is-active" : ""}`}
                    onClick={() => setRailTab("lineup")}
                  >
                    <span>Lineup</span>
                  </button>
                </div>

                {/* Tab 1: Curveball Vote / Sealed Final Ballot / Pitch a Twist */}
                {railTab === "vote" && (
                  <div className="sd-rail-panel sd-vote-panel">
                    {sd.status === "live" && activeTwist ? (
                      <>
                        <div className="sd-ballot-head cp-mono">
                          <span className="sd-accent-text">
                            CURVEBALL · TWIST {activeTwist.order} OF {sd.twists.length}
                          </span>
                          <span className="sd-live-text">
                            {!twistClock.expired ? `CLOSES ${twistClock.compact}` : "OPEN"}
                          </span>
                        </div>
                        <h2 className="cp-display sd-ballot-title">
                          {activeTwist.title || `Which curveball hits at ${activeTwist.minuteMark}:00?`}
                        </h2>
                        <div className="sd-ballot-options">
                          {activeTwist.options.map((opt, idx) => {
                            const tally = detail.twistTallies[activeTwist.id];
                            const count = tally?.counts[opt.id] ?? 0;
                            const pct = tally?.total ? Math.round((count / tally.total) * 100) : 0;
                            const selected = tally?.viewerChoice === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                className={`sd-ballot-option ${selected ? "is-selected" : ""}`}
                                onClick={() => handleVoteTwist(activeTwist.id, opt.id)}
                                disabled={!data.session.profileId}
                              >
                                <div className="sd-ballot-option-top">
                                  <span className="sd-opt-letter cp-mono">
                                    {OPTION_LETTERS[idx] ?? String(idx + 1)}
                                  </span>
                                  <div className="sd-opt-copy">
                                    <div className="sd-opt-title">{opt.title}</div>
                                    <div className="sd-opt-desc">{opt.description}</div>
                                  </div>
                                  <div className="sd-opt-stats cp-mono">
                                    <strong>{pct}%</strong>
                                    <span className="sd-subtle-text">{count}</span>
                                  </div>
                                </div>
                                <div className="sd-opt-bar-track">
                                  <span className="sd-opt-bar-fill" style={{ width: `${pct}%` }} />
                                </div>
                              </button>
                            );
                          })}
                        </div>
                        <div className="sd-ballot-foot cp-mono">
                          <span>
                            {(detail.twistTallies[activeTwist.id]?.total ?? 0).toLocaleString("en-US")} VOTES
                          </span>
                          <span className="sd-subtle-text">
                            {data.session.profileId ? "SELECT AN OPTION TO VOTE" : "SIGN IN TO VOTE"}
                          </span>
                        </div>
                      </>
                    ) : sd.status === "voting" || sd.status === "completed" ? (
                      <>
                        <div className="sd-ballot-head cp-mono">
                          <span className="sd-accent-text">FINAL BALLOT</span>
                          <span className={detail.finalVote.sealed ? "sd-subtle-text" : "sd-winner-text"}>
                            {detail.finalVote.sealed ? "SEALED UNTIL REVEAL" : "UNSEALED"}
                          </span>
                        </div>
                        <h2 className="cp-display sd-ballot-title">Who shipped the best game?</h2>
                        <p className="sd-ballot-sub">
                          {detail.finalVote.sealed
                            ? "One vote per viewer. Change your pick until the window closes."
                            : `Final tally unsealed across ${detail.finalVote.total.toLocaleString("en-US")} sealed ballots.`}
                        </p>
                        <div className="sd-ballot-options">
                          {activeBuilders.map((b) => {
                            const count = detail.finalVote.counts?.[b.slot] ?? 0;
                            const pct =
                              !detail.finalVote.sealed && detail.finalVote.total > 0
                                ? Math.round((count / detail.finalVote.total) * 100)
                                : 0;
                            const selected = detail.finalVote.viewerChoice === b.slot;
                            const isWinner = sd.status === "completed" && sd.winnerSlot === b.slot;
                            return (
                              <button
                                key={b.slot}
                                type="button"
                                className={`sd-ballot-option ${selected ? "is-selected" : ""} ${
                                  isWinner ? "is-winner" : ""
                                }`}
                                onClick={() => handleFinalVote(b.slot)}
                                disabled={sd.status !== "voting" || !data.session.profileId}
                              >
                                <div className="sd-ballot-option-top">
                                  <span className="sd-opt-letter cp-mono">0{b.slot}</span>
                                  <div className="sd-opt-copy">
                                    <div className="sd-opt-title">{b.gameTitle}</div>
                                    <div className="sd-opt-desc">
                                      {b.name} · @{b.handle} · {b.engine}
                                    </div>
                                  </div>
                                  <div className="sd-opt-stats cp-mono">
                                    <strong>
                                      {!detail.finalVote.sealed
                                        ? `${pct}%`
                                        : selected
                                          ? "VOTED"
                                          : "PICK"}
                                    </strong>
                                    {!detail.finalVote.sealed && (
                                      <span className="sd-subtle-text">{count}</span>
                                    )}
                                  </div>
                                </div>
                                {!detail.finalVote.sealed && (
                                  <div className="sd-opt-bar-track">
                                    <span
                                      className={`sd-opt-bar-fill ${isWinner ? "is-winner" : ""}`}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                        <div className="sd-ballot-foot cp-mono">
                          <span>{detail.finalVote.total.toLocaleString("en-US")} BALLOTS</span>
                          <span className="sd-subtle-text">
                            {sd.status === "voting"
                              ? data.session.profileId
                                ? "SEALED UNTIL REVEAL"
                                : "SIGN IN TO VOTE"
                              : sd.winnerSlot
                                ? `WINNER · STATION 0${sd.winnerSlot}`
                                : "COMPLETE"}
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="sd-ballot-head cp-mono">
                          <span className="sd-accent-text">CURVEBALL RAIL</span>
                          <span className="sd-subtle-text">STANDBY</span>
                        </div>
                        <h2 className="cp-display sd-ballot-title">Pitch a Twist</h2>
                        <p className="sd-ballot-sub">
                          No twist vote is open right now. Suggest a curveball for the next mark.
                        </p>
                        {data.session.profileId ? (
                          <div className="cp-stack-sm" style={{ gap: 8 }}>
                            <form onSubmit={handlePitchTwist} className="sd-pitch-twist-form">
                              <input
                                className="cp-input"
                                maxLength={180}
                                placeholder="e.g. Reverse gravity for 10 minutes"
                                value={twistPitch}
                                onChange={(e) => setTwistPitch(e.target.value)}
                              />
                              <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
                                Pitch
                              </button>
                            </form>
                            {!detail.isHost && detail.backing?.hostPayoutReady && (
                              <div className="cwm-boost-picker">
                                <span className="cp-mono sd-subtle-text">Super-Pitch to Arena Chat:</span>
                                {[200, 500].map((amt) => (
                                  <button
                                    key={amt}
                                    type="button"
                                    className="cp-btn cp-btn-sm"
                                    disabled={interactionBusy || twistPitch.trim().length < 4}
                                    onClick={() => handleSuperPitchTwist(amt)}
                                  >
                                    {formatSupportDollars(amt)}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="sd-subtle-text" style={{ fontSize: 12.5 }}>
                            <Link to="/sign-in" className="cp-link-accent">
                              Sign in
                            </Link>{" "}
                            to pitch a twist or vote when a ballot opens.
                          </div>
                        )}
                      </>
                    )}

                    {lockedTwists.length > 0 && (
                      <div className="sd-locked-twists">
                        <div className="cp-kicker">ACTIVE CONSTRAINTS</div>
                        {lockedTwists.map((t) => {
                          const win = t.options.find((o) => o.id === t.winningOptionId);
                          return (
                            <div key={t.id} className="sd-locked-twist-row">
                              <span className="cp-mono sd-subtle-text">T{t.order}</span>
                              <div>
                                <div style={{ fontWeight: 700, fontSize: 12.5 }}>
                                  {win ? win.title : t.title}
                                </div>
                                {win?.description && (
                                  <div className="sd-subtle-text" style={{ fontSize: 11.5 }}>
                                    {win.description}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Tab 2: Full-Height Arena Chat with Pinned 1-Line Ballot Strip */}
                {railTab === "chat" && (
                  <div className="sd-rail-panel sd-chat-panel">
                    {hasPinnedBallot && (
                      <button
                        type="button"
                        className="sd-pinned-ballot-bar"
                        onClick={() => setRailTab("vote")}
                      >
                        <span className="sd-pinned-ballot-copy cp-mono">
                          {sd.status === "live" && activeTwist ? (
                            <>
                              <span className="sd-live-sq" aria-hidden="true" />
                              <span>
                                TWIST {activeTwist.order} VOTE{" "}
                                {!twistClock.expired ? `· ${twistClock.compact}` : "OPEN"}
                              </span>
                            </>
                          ) : (
                            <span>FINAL VOTE OPEN · {clock.mmss}</span>
                          )}
                        </span>
                        <span className="cp-mono sd-accent-text" style={{ fontWeight: 700 }}>
                          Vote &rarr;
                        </span>
                      </button>
                    )}

                    <div className="sd-chat-feed">
                      {detail.messages.length === 0 ? (
                        <p className="sd-subtle-text" style={{ fontSize: 12.5, margin: 0 }}>
                          No arena messages yet.
                        </p>
                      ) : (
                        detail.messages.map((m) =>
                          m.kind === "twist_pitch" || m.kind === "station_back" || m.kind === "gift" ? (
                            <div key={m.id} className={`sd-chat-highlight is-${m.kind}`}>
                              <div className="cp-row-between">
                                <span className="sd-badge-highlight cp-mono">
                                  {m.kind === "twist_pitch"
                                    ? `SUPER-PITCH${m.amountCents ? ` · ${formatSupportDollars(m.amountCents)}` : ""}`
                                    : m.kind === "station_back"
                                      ? `STATION 0${m.stationSlot ?? ""} BACKED${m.amountCents ? ` · ${formatSupportDollars(m.amountCents)}` : ""}`
                                      : "GIFTED SUBS"}
                                </span>
                                <span className="cp-mono sd-subtle-text">@{m.authorHandle}</span>
                              </div>
                              <div className="sd-chat-body">{m.body}</div>
                            </div>
                          ) : (
                            <div key={m.id} className="sd-chat-line">
                              {m.role === "system" ? (
                                <div className="sd-chat-system cp-mono">{m.body}</div>
                              ) : (
                                <>
                                  <div className="sd-chat-author-row">
                                    <strong
                                      className="cp-mono"
                                      style={{
                                        color: m.role === "host" ? "var(--cp-accent-text)" : "var(--cp-ink)",
                                      }}
                                    >
                                      @{m.authorHandle}
                                    </strong>
                                    {m.role === "host" && <span className="sd-badge-host cp-mono">HOST</span>}
                                    {m.authorHasPass && <span className="sd-badge-pass cp-mono">PASS</span>}
                                  </div>
                                  <div className="sd-chat-body">{m.body}</div>
                                </>
                              )}
                            </div>
                          ),
                        )
                      )}
                    </div>

                    <div className="sd-chat-composer-wrap">
                      {data.session.profileId ? (
                        <form onSubmit={handleChat} className="sd-chat-composer">
                          <input
                            className="cp-input"
                            maxLength={400}
                            placeholder="Say something to the arena"
                            value={chatBody}
                            onChange={(e) => setChatBody(e.target.value)}
                          />
                          <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
                            Send
                          </button>
                        </form>
                      ) : (
                        <div className="sd-subtle-text" style={{ fontSize: 12 }}>
                          <Link to="/sign-in" className="cp-link-accent">
                            Sign in
                          </Link>{" "}
                          to chat in the arena.
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Tab 3 (Mobile Only): Match Beats + Lineup */}
                {railTab === "lineup" && (
                  <div className="sd-rail-panel sd-mobile-lineup-panel">
                    {renderMatchBeats(true)}
                    {renderLineupTable()}
                  </div>
                )}
              </aside>
            </div>
          </>
        )}
      </div>
    </CreatorShell>
  );
}
