import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { PageFrame } from "../components/PageFrame";
import { BrowseHeader } from "../components/browse/BrowseLayout";
import { Link } from "../components/ApplicationNavigation";
import { Badge, DateLabel, ErrorBox, Field } from "../components/ui";
import { usePerson, useTask } from "../app/state";
import { request } from "../services/api";
import { authenticationPath } from "../domain/application";
import { foundryUrl, glintPath, glintUrl, isGlintPage } from "../domain/origins";
import "../styles/toolkit-primitives.css";

type JamCriteria = {
  fun?: number;
  theme?: number;
  innovation?: number;
  presentation?: number;
};

type JamSummary = {
  id: string;
  slug: string;
  title: string;
  theme: string;
  themeHidden?: boolean;
  format?: "open" | "solo" | "team";
  description: string;
  rules?: string;
  accentColor: string;
  startsAt: string;
  submissionsCloseAt: string;
  votingClosesAt: string;
  badgeTitle: string;
  submissionCount?: number;
};

type JamSubmission = {
  id: string;
  gameId: string;
  gameTitle: string;
  gameSlug: string;
  authorId?: string;
  authorName: string;
  pitch: string;
  voteCount: number;
  averageScore: number;
  criteriaAverages?: JamCriteria;
};

type JamDetail = {
  jam: JamSummary;
  host: { id: string; name: string; handle: string } | null;
  submissions: JamSubmission[];
  viewerVotes?: Record<string, { score: number; criteria?: JamCriteria }>;
  viewerKarma?: number;
};

type OwnedGlintGame = {
  id: string;
  title: string;
  slug: string;
  state: string;
};

type JamFilter = "all" | "submitting" | "upcoming" | "voting" | "ended";

const CRITERIA_KEYS: Array<{ key: keyof JamCriteria; label: string }> = [
  { key: "fun", label: "Fun" },
  { key: "theme", label: "Theme" },
  { key: "innovation", label: "Innovation" },
  { key: "presentation", label: "Visuals & Audio" },
];

function formatCountdown(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  return `${minutes}m ${seconds}s`;
}

function formatLabel(format?: JamSummary["format"]) {
  if (format === "solo") return "Solo Compo";
  if (format === "team") return "Teams";
  return "Solo or Teams";
}

function jamPhase(jam: Pick<JamSummary, "startsAt" | "submissionsCloseAt" | "votingClosesAt">, nowMs: number) {
  const startMs = Date.parse(jam.startsAt);
  const closeMs = Date.parse(jam.submissionsCloseAt);
  const voteCloseMs = Date.parse(jam.votingClosesAt);
  if (Number.isFinite(startMs) && nowMs < startMs) {
    return {
      phase: "upcoming" as const,
      step: 0,
      tone: "neutral" as const,
      label: `Starts in ${formatCountdown(startMs - nowMs)}`
    };
  }
  if (Number.isFinite(closeMs) && nowMs < closeMs) {
    return {
      phase: "submitting" as const,
      step: 1,
      tone: "active" as const,
      label: `Submissions open · ${formatCountdown(closeMs - nowMs)} left`
    };
  }
  if (Number.isFinite(voteCloseMs) && nowMs < voteCloseMs) {
    return {
      phase: "voting" as const,
      step: 2,
      tone: "active" as const,
      label: `Voting open · ${formatCountdown(voteCloseMs - nowMs)} left`
    };
  }
  return {
    phase: "ended" as const,
    step: 3,
    tone: "neutral" as const,
    label: "Jam ended"
  };
}

function useLiveNowMs() {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return nowMs;
}

function deterministicShuffle<T extends { id: string }>(items: T[], seed: string): T[] {
  const hash = (value: string) => {
    let h = 2166136261;
    for (let i = 0; i < value.length; i++) {
      h ^= value.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  return items.slice().sort((a, b) => hash(`${seed}:${a.id}`) - hash(`${seed}:${b.id}`));
}

export function GlintJamsPage() {
  const { slug } = useParams();
  const location = useLocation();
  const person = usePerson();
  const task = useTask();
  const registerUrl = authenticationPath(
    isGlintPage(location.pathname) ? glintPath("/register") : "/register",
    "foundry",
    location.pathname + location.search
  );
  const [list, setList] = useState<JamSummary[]>([]);
  const [filter, setFilter] = useState<JamFilter>("all");
  const [detail, setDetail] = useState<JamDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [ownedGames, setOwnedGames] = useState<OwnedGlintGame[]>([]);
  const [gameId, setGameId] = useState("");
  const [pitch, setPitch] = useState("");
  const [notice, setNotice] = useState("");
  const [sortOrder, setSortOrder] = useState<"ranked" | "queue">("ranked");
  const [expandedVoteId, setExpandedVoteId] = useState<string | null>(null);
  const [criteriaDraft, setCriteriaDraft] = useState<Record<string, JamCriteria>>({});
  const nowMs = useLiveNowMs();

  const load = useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    try {
      if (slug) {
        const res = await request<JamDetail>(`/glint/jams/${encodeURIComponent(slug)}`);
        setDetail(res);
      } else {
        const res = await request<{ items: JamSummary[] }>("/glint/jams");
        setList(res.items || []);
      }
    } catch {
      if (slug) setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!person || !slug) return;
    request<{ games: OwnedGlintGame[] }>("/member-tools/toolkit-context")
      .then(ctx => {
        const published = (ctx.games || []).filter(g => g.state === "published");
        const candidates = published.length ? published : ctx.games || [];
        setOwnedGames(candidates);
        if (candidates.length) setGameId(prev => prev || candidates[0].id);
      })
      .catch(() => undefined);
  }, [person, slug]);

  const orderedSubmissions = useMemo(() => {
    if (!detail) return [];
    if (sortOrder === "ranked") return detail.submissions;
    const voted = detail.viewerVotes || {};
    const unrated = detail.submissions.filter(sub => !voted[sub.id] && sub.authorId !== person?.id);
    const rated = detail.submissions.filter(sub => voted[sub.id] || sub.authorId === person?.id);
    return [
      ...deterministicShuffle(unrated, `${detail.jam.id}:${person?.id || "guest"}`),
      ...rated,
    ];
  }, [detail, sortOrder, person?.id]);

  if (slug && notFound) {
    return (
      <PageFrame>
        <section className="toolkit-card" style={{ maxWidth: 560, margin: "40px auto" }}>
          <h1 style={{ margin: 0 }}>Game Jam Not Found</h1>
          <p className="muted" style={{ margin: 0 }}>
            This game jam link may have expired or been mistyped.
          </p>
          <div className="toolkit-actions">
            <Link className="button subtle small" to={glintPath("/jams")}>
              Browse All Game Jams
            </Link>
          </div>
        </section>
      </PageFrame>
    );
  }

  if (slug && detail) {
    const status = jamPhase(detail.jam, nowMs);
    const viewerVotes = detail.viewerVotes || {};
    const viewerKarma = detail.viewerKarma ?? Object.keys(viewerVotes).length;
    const rateableCount = detail.submissions.filter(sub => sub.authorId !== person?.id).length;
    const nextUnrated = orderedSubmissions.find(sub => !viewerVotes[sub.id] && sub.authorId !== person?.id);
    const showPodium = status.phase === "ended" && detail.submissions.some(s => s.voteCount > 0);
    const podium = showPodium ? detail.submissions.slice(0, 3) : [];
    const lifecycleSteps = [
      { label: "Kickoff", date: detail.jam.startsAt },
      { label: "Submissions Close", date: detail.jam.submissionsCloseAt },
      { label: "Voting Closes", date: detail.jam.votingClosesAt },
      { label: "Archive", date: detail.jam.votingClosesAt },
    ];

    return (
      <PageFrame>
        <div className="studio-toolkit-root">
          <BrowseHeader
            title={detail.jam.title}
            body={`Theme: ${detail.jam.theme} · ${formatLabel(detail.jam.format)} · Badge: ${detail.jam.badgeTitle}`}
            actions={
              <div className="toolkit-actions">
                {(status.phase === "upcoming" || status.phase === "submitting") && (
                  <a className="button subtle small" href={foundryUrl("/projects")}>
                    Find Teammates
                  </a>
                )}
                <Link className="button subtle small" to={glintPath("/jams")}>
                  All Game Jams
                </Link>
              </div>
            }
          />

          <ol className="glint-jam-stepper" aria-label="Game jam schedule">
            {lifecycleSteps.map((step, index) => (
              <li
                key={step.label}
                className={
                  index < status.step ? "is-done" : index === status.step ? "is-current" : undefined
                }
              >
                <span className="glint-jam-step-num">{index + 1}</span>
                <div className="glint-jam-step-copy">
                  <strong>{step.label}</strong>
                  <span>
                    <DateLabel value={step.date} />
                  </span>
                </div>
              </li>
            ))}
          </ol>

          <section className="toolkit-card">
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <Badge tone={status.tone}>{status.label}</Badge>
              <Badge>{formatLabel(detail.jam.format)}</Badge>
              <Badge>
                {detail.submissions.length}{" "}
                {detail.submissions.length === 1 ? "entry" : "entries"}
              </Badge>
              {detail.host && <span className="muted" style={{ fontSize: 13 }}>Hosted by {detail.host.name}</span>}
            </div>
            <p style={{ margin: 0, lineHeight: 1.55 }}>{detail.jam.description}</p>
            {detail.jam.rules?.trim() && (
              <div className="toolkit-divider">
                <strong style={{ fontSize: 15 }}>Rules &amp; Guidelines</strong>
                <p style={{ margin: "6px 0 0", lineHeight: 1.55, whiteSpace: "pre-wrap" }}>
                  {detail.jam.rules.trim()}
                </p>
              </div>
            )}

            {status.phase === "upcoming" ? (
              <div className="toolkit-divider">
                <strong style={{ fontSize: 15 }}>Submissions Open Soon</strong>
                <p className="muted" style={{ margin: "4px 0 0", fontSize: 14 }}>
                  Prepare your browser build in{" "}
                  <a href={glintUrl("/studio")}>Glint Studio</a> or recruit collaborators on{" "}
                  <a href={foundryUrl("/projects")}>Projects</a> before kickoff.
                </p>
              </div>
            ) : status.phase === "voting" || status.phase === "ended" ? (
              <div className="toolkit-divider">
                <strong style={{ fontSize: 15 }}>
                  {status.phase === "voting" ? "Submissions Closed · Peer Voting Open" : "Jam Finished · Playable Archive"}
                </strong>
                <p className="muted" style={{ margin: "4px 0 0", fontSize: 14 }}>
                  {status.phase === "voting"
                    ? "Play submitted browser builds below and score Fun, Theme, Innovation, and Visuals & Audio."
                    : "Submissions and voting are closed. All entries remain playable in the browser below."}
                </p>
              </div>
            ) : person ? (
              <div className="toolkit-divider">
                <strong style={{ fontSize: 15 }}>Submit Your Browser Game</strong>
                {ownedGames.length === 0 ? (
                  <div className="toolkit-empty">
                    <p>
                      Publish a browser build in Glint Studio to enter this jam and earn the{" "}
                      <strong>{detail.jam.badgeTitle}</strong> badge.
                    </p>
                    <a className="button subtle small" href={glintUrl("/studio")}>
                      Open Glint Studio
                    </a>
                  </div>
                ) : (
                  <form
                    className="toolkit-stack"
                    style={{ gap: 12 }}
                    onSubmit={e => {
                      e.preventDefault();
                      void task.run(async () => {
                        await request(`/glint/jams/${encodeURIComponent(slug)}/submit`, "POST", {
                          gameId,
                          pitch: pitch.trim()
                        });
                        setPitch("");
                        setNotice("Entry submitted! Your participant badge has been awarded.");
                        await load();
                      });
                    }}
                  >
                    <div className="toolkit-grid-2">
                      <Field label="Select Your Glint Game">
                        <select value={gameId} onChange={e => setGameId(e.target.value)} required>
                          {ownedGames.map(g => (
                            <option key={g.id} value={g.id}>
                              {g.title} {g.state !== "published" ? `(${g.state})` : ""}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Short Pitch">
                        <input
                          value={pitch}
                          onChange={e => setPitch(e.target.value)}
                          placeholder="Built in 48 hours! Press Space to rewind."
                        />
                      </Field>
                    </div>
                    <div className="toolkit-actions">
                      <button className="button small" disabled={task.pending || !gameId}>
                        Submit Game Entry
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              <div
                className="toolkit-divider"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12
                }}
              >
                <div style={{ flex: "1 1 260px", minWidth: 0 }}>
                  <strong style={{ fontSize: 15 }}>Submit a Browser Game or Vote</strong>
                  <p className="muted" style={{ margin: "4px 0 0", fontSize: 14 }}>
                    Create a free account to submit a game, vote on entries, and earn the{" "}
                    <strong>{detail.jam.badgeTitle}</strong> badge.
                  </p>
                </div>
                <Link className="button small" to={registerUrl}>
                  Create a free account to submit or vote
                </Link>
              </div>
            )}
            {notice && <p className="info-box" style={{ margin: 0 }}>{notice}</p>}
            <ErrorBox error={task.error} />
          </section>

          {podium.length > 0 && (
            <section className="glint-jam-podium" aria-label="Top ranked entries">
              {podium.map((entry, idx) => (
                <article key={entry.id} className="glint-jam-podium-cell">
                  <span className="glint-jam-podium-rank">#{idx + 1}</span>
                  <strong>{entry.gameTitle}</strong>
                  <span className="muted">
                    by {entry.authorName} · {entry.averageScore.toFixed(2)} / 5 ({entry.voteCount}{" "}
                    {entry.voteCount === 1 ? "vote" : "votes"})
                  </span>
                  <a
                    className="button subtle small"
                    href={glintUrl(`/games/${encodeURIComponent(entry.gameSlug)}`)}
                  >
                    Play in Browser
                  </a>
                </article>
              ))}
            </section>
          )}

          <section className="toolkit-stack" style={{ gap: 12 }}>
            <div className="glint-jam-entries-head">
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <h2 style={{ margin: 0 }}>Submitted Browser Games ({detail.submissions.length})</h2>
                {person && detail.submissions.length > 0 && (
                  <Badge>
                    Rating karma: {viewerKarma} / {rateableCount} rated
                  </Badge>
                )}
              </div>
              {detail.submissions.length > 1 && (
                <div className="toolkit-actions">
                  <button
                    type="button"
                    className={sortOrder === "queue" ? "button small" : "button subtle small"}
                    onClick={() => setSortOrder("queue")}
                  >
                    Rating Queue
                  </button>
                  <button
                    type="button"
                    className={sortOrder === "ranked" ? "button small" : "button subtle small"}
                    onClick={() => setSortOrder("ranked")}
                  >
                    Top Ranked
                  </button>
                  {nextUnrated && (status.phase === "submitting" || status.phase === "voting") && (
                    <a
                      className="button small"
                      href={glintUrl(`/games/${encodeURIComponent(nextUnrated.gameSlug)}`)}
                    >
                      Play Next Unrated
                    </a>
                  )}
                </div>
              )}
            </div>

            {detail.submissions.length === 0 && (
              <div className="toolkit-empty">
                <p>No games submitted yet.</p>
              </div>
            )}

            {orderedSubmissions.map(sub => {
              const myVote = viewerVotes[sub.id];
              const draft = criteriaDraft[sub.id] || myVote?.criteria || {};
              const isExpanded = expandedVoteId === sub.id;
              const isOwn = sub.authorId === person?.id;
              return (
                <article key={sub.id} className="toolkit-row">
                  <div className="toolkit-row-main">
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <strong>{sub.gameTitle}</strong>{" "}
                      <span className="muted">by {sub.authorName}</span>
                      {myVote && <Badge tone="active">Rated {myVote.score}/5</Badge>}
                    </div>
                    {sub.pitch && <p style={{ margin: "4px 0 0", fontSize: 14 }}>{sub.pitch}</p>}
                    <div className="muted" style={{ fontSize: 13, marginTop: 4, display: "flex", gap: 12, flexWrap: "wrap" }}>
                      <span>
                        Score: {sub.averageScore.toFixed(2)} / 5 ({sub.voteCount}{" "}
                        {sub.voteCount === 1 ? "vote" : "votes"})
                      </span>
                      {sub.criteriaAverages &&
                        CRITERIA_KEYS.map(c =>
                          sub.criteriaAverages?.[c.key] !== undefined ? (
                            <span key={c.key}>
                              {c.label}: {sub.criteriaAverages[c.key]!.toFixed(1)}
                            </span>
                          ) : null,
                        )}
                    </div>
                    {person && !isOwn && isExpanded && status.phase !== "ended" && status.phase !== "upcoming" && (
                      <div className="glint-jam-criteria-box">
                        {CRITERIA_KEYS.map(c => (
                          <div key={c.key} className="glint-jam-criteria-row">
                            <span>{c.label}</span>
                            <div style={{ display: "flex", gap: 4 }}>
                              {[1, 2, 3, 4, 5].map(val => (
                                <button
                                  key={val}
                                  type="button"
                                  className={
                                    draft[c.key] === val ? "button small" : "button subtle small"
                                  }
                                  onClick={() =>
                                    setCriteriaDraft(prev => ({
                                      ...prev,
                                      [sub.id]: { ...draft, [c.key]: val },
                                    }))
                                  }
                                >
                                  {val}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                        <div className="toolkit-actions" style={{ marginTop: 8 }}>
                          <button
                            type="button"
                            className="button small"
                            disabled={task.pending || Object.keys(draft).length === 0}
                            onClick={() =>
                              void task.run(async () => {
                                await request(`/glint/jams/${encodeURIComponent(slug)}/vote`, "POST", {
                                  submissionId: sub.id,
                                  criteria: draft,
                                });
                                setExpandedVoteId(null);
                                setNotice(`Saved detailed rating for ${sub.gameTitle}.`);
                                await load();
                              })
                            }
                          >
                            Save Detailed Rating
                          </button>
                          <button
                            type="button"
                            className="button subtle small"
                            onClick={() => setExpandedVoteId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="toolkit-row-actions">
                    <a
                      className="button subtle small"
                      href={glintUrl(`/games/${encodeURIComponent(sub.gameSlug)}`)}
                    >
                      Play in Browser
                    </a>
                    {person && !isOwn && status.phase !== "ended" && status.phase !== "upcoming" ? (
                      <>
                        <div style={{ display: "flex", gap: 4 }}>
                          {[1, 2, 3, 4, 5].map(score => (
                            <button
                              key={score}
                              type="button"
                              className={myVote?.score === score ? "button small" : "button subtle small"}
                              disabled={task.pending}
                              onClick={() =>
                                void task.run(async () => {
                                  await request(`/glint/jams/${encodeURIComponent(slug)}/vote`, "POST", {
                                    submissionId: sub.id,
                                    score
                                  });
                                  setNotice(`Voted ${score}/5 for ${sub.gameTitle}.`);
                                  await load();
                                })
                              }
                            >
                              {score}★
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          className="button subtle small"
                          onClick={() => setExpandedVoteId(isExpanded ? null : sub.id)}
                        >
                          {isExpanded ? "Hide Criteria" : "Rate Criteria"}
                        </button>
                      </>
                    ) : !person && status.phase !== "ended" ? (
                      <Link className="button subtle small" to={registerUrl}>
                        Create a free account to vote
                      </Link>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      </PageFrame>
    );
  }

  const phaseCounts = list.reduce(
    (acc, jam) => {
      const p = jamPhase(jam, nowMs).phase;
      acc[p] += 1;
      return acc;
    },
    { submitting: 0, upcoming: 0, voting: 0, ended: 0 },
  );

  const visibleJams =
    filter === "all" ? list : list.filter(jam => jamPhase(jam, nowMs).phase === filter);

  return (
    <PageFrame>
      <div className="studio-toolkit-root">
        <BrowseHeader
          title="Glint Game Jams"
          body="Timed browser game sprints with kickoff countdowns, team finding, peer rating queues, and playable archives."
          actions={
            <>
              {!person && (
                <Link className="button small" to={registerUrl}>
                  Create a free account to submit or vote
                </Link>
              )}
              <a className="button subtle small" href={foundryUrl("/projects")}>
                Find Teammates
              </a>
              <a className={person ? "button small" : "button subtle small"} href={glintUrl("/studio/jams")}>
                Host a Game Jam
              </a>
            </>
          }
        />

        {list.length > 0 && (
          <nav className="glint-jam-tabs" aria-label="Filter game jams by phase">
            {(
              [
                ["all", "All Jams", list.length],
                ["submitting", "Live Now", phaseCounts.submitting],
                ["upcoming", "Upcoming", phaseCounts.upcoming],
                ["voting", "Voting", phaseCounts.voting],
                ["ended", "Past Archive", phaseCounts.ended],
              ] as const
            ).map(([key, label, count]) => (
              <button
                key={key}
                type="button"
                className={`glint-jam-tab${filter === key ? " is-active" : ""}`}
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
              >
                {label}
                <span className="glint-jam-tab-count">{count}</span>
              </button>
            ))}
          </nav>
        )}

        <div className="toolkit-stack" style={{ gap: 14 }}>
          {!loading && list.length === 0 && (
            <>
              <section className="toolkit-card">
                <h2 style={{ margin: 0 }}>No Active Game Jams Right Now</h2>
                <p className="muted" style={{ margin: 0 }}>
                  Host a 48-hour weekend compo or 7-day community jam for free in Glint Studio.
                </p>
                <div className="toolkit-actions">
                  <a className="button small" href={glintUrl("/studio/jams")}>
                    Host a Game Jam
                  </a>
                  <a className="button subtle small" href={glintUrl("/")}>
                    Browse Glint Games
                  </a>
                  <a className="button subtle small" href={glintUrl("/studio")}>
                    Publish a Game in Glint Studio
                  </a>
                </div>
              </section>

              <section className="glint-jam-lifecycle" aria-label="How Glint Game Jams run">
                <div className="glint-jam-lifecycle-cell">
                  <span className="glint-jam-lifecycle-num">01</span>
                  <strong>Kickoff &amp; Secret Theme</strong>
                  <p>Schedule a start time with local countdowns and optional theme reveal at kickoff.</p>
                </div>
                <div className="glint-jam-lifecycle-cell">
                  <span className="glint-jam-lifecycle-num">02</span>
                  <strong>Browser Build Sprint</strong>
                  <p>Form teams on Projects and ship one-click playable HTML5/WebGL builds via Glint Studio.</p>
                </div>
                <div className="glint-jam-lifecycle-cell">
                  <span className="glint-jam-lifecycle-num">03</span>
                  <strong>Peer Rating Queue</strong>
                  <p>Score Fun, Theme, Innovation, and Visuals &amp; Audio with randomized unrated queues.</p>
                </div>
                <div className="glint-jam-lifecycle-cell">
                  <span className="glint-jam-lifecycle-num">04</span>
                  <strong>Playable Archive</strong>
                  <p>Finished entries stay permanently playable in-browser and award profile finisher badges.</p>
                </div>
              </section>
            </>
          )}

          {!loading && list.length > 0 && visibleJams.length === 0 && (
            <section className="toolkit-card">
              <p className="muted" style={{ margin: 0 }}>
                No jams in this phase right now.
              </p>
              <div className="toolkit-actions">
                <button type="button" className="button subtle small" onClick={() => setFilter("all")}>
                  Show All Jams
                </button>
              </div>
            </section>
          )}

          {visibleJams.map(jam => {
            const status = jamPhase(jam, nowMs);
            return (
              <article
                key={jam.id}
                className="toolkit-card"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 16
                }}
              >
                <div style={{ flex: "1 1 320px", minWidth: 0 }}>
                  <h2 style={{ margin: "0 0 6px", fontSize: 20 }}>{jam.title}</h2>
                  <p
                    style={{
                      margin: "0 0 6px",
                      fontSize: 14,
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: 8
                    }}
                  >
                    <span>
                      <strong>Theme:</strong> {jam.theme}
                    </span>
                    <Badge tone={status.tone}>{status.label}</Badge>
                    <Badge>{formatLabel(jam.format)}</Badge>
                    <Badge>
                      {jam.submissionCount ?? 0} {(jam.submissionCount ?? 0) === 1 ? "entry" : "entries"}
                    </Badge>
                  </p>
                  <p className="muted" style={{ margin: 0, fontSize: 14 }}>
                    {jam.description}
                  </p>
                </div>
                <div className="toolkit-actions">
                  <Link className="button subtle small" to={glintPath(`/jams/${encodeURIComponent(jam.slug)}`)}>
                    Open Jam
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </PageFrame>
  );
}
