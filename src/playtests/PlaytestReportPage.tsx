import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { ErrorBox, PageHead } from "../components/ui";
import "../styles/toolkit-primitives.css";
import "./playtest-report.css";
import {
  claimPlaytestReport,
  getPlaytestReport,
  listMyPlaytests,
  submitPlaytestFeedback,
  type OwnedPlaytestSummary,
  type PlaytestReportView,
} from "./api";

const STAGE_LABELS: Record<string, string> = {
  broken_loop: "Broken Loop",
  functional_not_fun: "Functional, Not Fun Yet",
  promising_rough: "Promising (Rough Edges)",
  genuinely_fun: "Genuinely Fun",
};

const DIMENSION_LABELS: Record<string, string> = {
  first_60s_clarity: "First 60s Clarity",
  core_loop_hook: "Core Loop Hook",
  decision_agency: "Decision Agency",
  pacing_and_tension: "Pacing & Tension",
  intent_alignment: "Intent vs. Reality",
};

function formatRemaining(ms: number | null): string {
  if (ms === null) return "";
  if (ms <= 0) return "Expiring shortly";
  const totalMinutes = Math.floor(ms / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours}h ${minutes}m remaining` : `${minutes}m remaining`;
}

function severityPillClass(severity: string): string {
  if (severity === "blocker" || severity === "high") return "playtest-pill playtest-pill-danger";
  if (severity === "medium") return "playtest-pill playtest-pill-warn";
  if (severity === "positive") return "playtest-pill playtest-pill-positive";
  return "playtest-pill playtest-pill-muted";
}

function ratingPillClass(rating: string): string {
  if (rating === "strong" || rating === "solid") return "playtest-pill playtest-pill-positive";
  if (rating === "mixed") return "playtest-pill playtest-pill-warn";
  return "playtest-pill playtest-pill-danger";
}

function claimStorageKey(id: string) {
  return `foundry:playtest-claim:${id}`;
}

export function PlaytestReportPage() {
  const { id = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const app = useApp();
  const signedIn = !!app.data?.session?.profileId;

  const [view, setView] = useState<PlaytestReportView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [claimToken, setClaimToken] = useState<string>("");
  const [claiming, setClaiming] = useState(false);
  const [claimMessage, setClaimMessage] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [optInTraining, setOptInTraining] = useState(false);
  const [savingFeedbackKey, setSavingFeedbackKey] = useState<string | null>(null);
  const [myRuns, setMyRuns] = useState<OwnedPlaytestSummary[]>([]);
  const [compareTarget, setCompareTarget] = useState("");
  const [nowTick, setNowTick] = useState(() => Date.now());

  // Capture ?claim=... into sessionStorage and strip it from the address bar so sharing never leaks claim ownership
  useEffect(() => {
    if (!id) return;
    const fromUrl = searchParams.get("claim");
    if (fromUrl) {
      setClaimToken(fromUrl);
      try {
        window.sessionStorage.setItem(claimStorageKey(id), fromUrl);
      } catch {
        // ignore storage errors
      }
      const next = new URLSearchParams(searchParams);
      next.delete("claim");
      setSearchParams(next, { replace: true });
      return;
    }
    try {
      const cached = window.sessionStorage.getItem(claimStorageKey(id));
      if (cached) setClaimToken(cached);
    } catch {
      // ignore
    }
  }, [id, searchParams, setSearchParams]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError(null);
    getPlaytestReport(id)
      .then(data => {
        if (!active) return;
        setView(data);
        setOptInTraining(!!data.report.meta.opt_in_training);
      })
      .catch(err => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load playtest report.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!signedIn) return;
    listMyPlaytests()
      .then(res => setMyRuns(res.items.filter(item => item.id !== id)))
      .catch(() => {});
  }, [signedIn, id]);

  useEffect(() => {
    if (!view?.expiresAt) return;
    const timer = window.setInterval(() => setNowTick(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [view?.expiresAt]);

  const remainingMs = useMemo(() => {
    if (!view?.expiresAt) return null;
    return Math.max(0, new Date(view.expiresAt).getTime() - nowTick);
  }, [view?.expiresAt, nowTick]);

  const canRateFindings = !!(view && (view.isOwner || (!view.claimed && claimToken)));

  async function handleClaim() {
    if (!id || !claimToken) return;
    setClaiming(true);
    setError(null);
    setClaimMessage(null);
    try {
      const updated = await claimPlaytestReport(id, claimToken);
      setView(updated);
      setClaimMessage("Saved permanently to your Foundry account. You can now compare future builds against this run.");
      try {
        window.sessionStorage.removeItem(claimStorageKey(id));
      } catch {
        // ignore
      }
      setClaimToken("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this report.");
    } finally {
      setClaiming(false);
    }
  }

  async function handleCopyShareLink() {
    const cleanUrl = `${window.location.origin}/playtest/${encodeURIComponent(id)}`;
    try {
      await navigator.clipboard.writeText(cleanUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleFeedback(issueKey: string, vote: "accurate" | "false_positive" | "fixed") {
    if (!view) return;
    setSavingFeedbackKey(issueKey);
    setError(null);
    try {
      const res = await submitPlaytestFeedback(view.id, {
        issue_key: issueKey,
        vote,
        opt_in_training: optInTraining,
        ...(!view.claimed && claimToken ? { claim_token: claimToken } : {}),
      });
      setView(prev =>
        prev
          ? {
              ...prev,
              feedback: { ...prev.feedback, [issueKey.replace(/\./g, "_")]: res.feedback },
            }
          : prev,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record finding feedback.");
    } finally {
      setSavingFeedbackKey(null);
    }
  }

  const returnToClaim = `/playtest/${encodeURIComponent(id)}${claimToken ? `?claim=${encodeURIComponent(claimToken)}` : ""}`;

  if (loading) {
    return (
      <PageFrame>
        <div className="playtest-shell">
          <PageHead title="Player 0 Playtest Report" body="Loading report..." />
        </div>
      </PageFrame>
    );
  }

  if (!view) {
    return (
      <PageFrame>
        <div className="playtest-shell">
          <PageHead title="Playtest Report Unavailable" body="Unclaimed Player 0 reports automatically expire after 24 hours." />
          <ErrorBox error={error || "This report was not found or has expired."} />
          <div className="toolkit-card">
            <h3>Run a fresh Player 0 pass on your game</h3>
            <p className="toolkit-card-sub">
              Install Foundry's modular CLI in any game project (Unreal, Godot, Unity, or custom engine):
            </p>
            <code>npx @foundry-ykims/foundry playtest</code>
          </div>
        </div>
      </PageFrame>
    );
  }

  const { report } = view;
  const tel = report.telemetry_summary || {};
  const dimEntries = Object.entries(report.dimensions || {});

  return (
    <PageFrame>
      <div className="playtest-shell studio-toolkit-root">
        <PageHead
          title={`${report.meta.game.title} (${report.meta.mode})`}
          body="Automated Player 0 first-pass report. Surfaces crashes, onboarding friction, and early fun signals before human playtesting."
          actions={
            <div className="playtest-ttl-actions">
              <button type="button" className="btn secondary" onClick={handleCopyShareLink}>
                {copiedLink ? "Share link copied" : "Copy unlisted share link"}
              </button>
              {view.parentAvailable && view.parentReportId && (
                <Link className="btn primary" to={`/playtest/compare/${view.parentReportId}/${view.id}`}>
                  Compare with previous run
                </Link>
              )}
            </div>
          }
        />

        <div className="playtest-header-meta">
          <span className="playtest-pill">Player 0 Automated Pass</span>
          <span className="playtest-pill playtest-pill-muted">{report.meta.game.engine || "custom"}</span>
          {report.meta.game.version && <span className="playtest-pill playtest-pill-muted">v{report.meta.game.version}</span>}
          {report.meta.game.git_sha && <span className="playtest-pill playtest-pill-muted">git {report.meta.game.git_sha}</span>}
          <span className="playtest-pill playtest-pill-muted">passes: {report.meta.passes_run.join(", ")}</span>
          {view.claimed ? (
            <span className="playtest-pill playtest-pill-positive">Saved permanently</span>
          ) : (
            <span className="playtest-pill playtest-pill-warn">24h temporary link ({formatRemaining(remainingMs)})</span>
          )}
        </div>

        {error && <ErrorBox error={error} />}
        {claimMessage && (
          <div className="playtest-ttl-banner">
            <div className="playtest-ttl-copy">
              <strong>{claimMessage}</strong>
            </div>
          </div>
        )}

        {!view.claimed && (
          <section className="playtest-ttl-banner" aria-label="Save temporary playtest report">
            <div className="playtest-ttl-copy">
              <strong>Temporary 24-hour report ({formatRemaining(remainingMs)})</strong>
              <span>
                {claimToken
                  ? "Create a free Foundry account or sign in to save this report permanently and compare future builds against it."
                  : "Unclaimed reports auto-delete after 24 hours. Open the claim link from your CLI terminal to save it permanently."}
              </span>
            </div>
            <div className="playtest-ttl-actions">
              {signedIn && claimToken ? (
                <button type="button" className="btn primary" disabled={claiming} onClick={handleClaim}>
                  {claiming ? "Saving..." : "Save to my Foundry account"}
                </button>
              ) : !signedIn ? (
                <>
                  <Link className="btn primary" to={`/register?next=${encodeURIComponent(returnToClaim)}`}>
                    Create free account to save
                  </Link>
                  <Link className="btn secondary" to={`/sign-in?next=${encodeURIComponent(returnToClaim)}`}>
                    Sign in
                  </Link>
                </>
              ) : null}
            </div>
          </section>
        )}

        {/* Headline Verdict */}
        <section className="toolkit-card">
          <div className="toolkit-card-head">
            <div>
              <h2>Player 0 Verdict</h2>
              <p className="toolkit-card-sub">
                Model: {report.meta.model_version} · Report ID: {view.id}
              </p>
            </div>
          </div>

          {report.verdict ? (
            <div className="playtest-verdict-grid">
              <div className="playtest-score-box">
                <span className="playtest-score-label">Fun Scale</span>
                <span className="playtest-score-number">
                  {report.verdict.fun_score !== null && report.verdict.fun_score !== undefined
                    ? `${report.verdict.fun_score}/10`
                    : "n/a"}
                </span>
                {report.verdict.fun_stage && (
                  <span className="playtest-pill">{STAGE_LABELS[report.verdict.fun_stage] || report.verdict.fun_stage}</span>
                )}
                {report.verdict.would_play_again && (
                  <span className="playtest-score-label">Play again: {report.verdict.would_play_again.replace(/_/g, " ")}</span>
                )}
              </div>
              <div className="playtest-verdict-details">
                {report.verdict.one_liner && <p className="playtest-oneliner">{report.verdict.one_liner}</p>}
                <div className="playtest-hook-grid">
                  {report.verdict.strongest_hook && (
                    <div className="playtest-hook-card">
                      <small>Strongest Hook</small>
                      <p>{report.verdict.strongest_hook}</p>
                    </div>
                  )}
                  {report.verdict.biggest_fun_killer && (
                    <div className="playtest-hook-card">
                      <small>Biggest Fun Drag</small>
                      <p>{report.verdict.biggest_fun_killer}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <p className="toolkit-card-sub">
              Deterministic smoke/baseline pass (no AI fun model attached). Crashes, hangs, stderr exceptions, and baseline metrics are reported below.
            </p>
          )}
        </section>

        {/* Telemetry & Agency */}
        <section className="toolkit-card">
          <div className="toolkit-card-head">
            <div>
              <h2>Runtime Telemetry & Agency</h2>
              <p className="toolkit-card-sub">Measured deterministically by the local Foundry harness.</p>
            </div>
          </div>
          <div className="playtest-metrics-grid">
            <div className="playtest-metric-tile">
              <span>Steps Executed</span>
              <strong>{tel.total_steps ?? 0}</strong>
            </div>
            <div className="playtest-metric-tile">
              <span>Crashes</span>
              <strong>{tel.crash_count ?? 0}</strong>
            </div>
            <div className="playtest-metric-tile">
              <span>Hangs / Timeouts</span>
              <strong>{tel.hang_count ?? 0}</strong>
            </div>
            <div className="playtest-metric-tile">
              <span>Softlocks</span>
              <strong>{tel.softlock_count ?? 0}</strong>
            </div>
            <div className="playtest-metric-tile">
              <span>Dead Time</span>
              <strong>{Math.round((tel.dead_time_pct ?? 0) * 100)}%</strong>
            </div>
            <div className="playtest-metric-tile">
              <span>Agency Ratio</span>
              <strong>
                {tel.baseline_comparison?.agency_ratio !== null && tel.baseline_comparison?.agency_ratio !== undefined
                  ? `${tel.baseline_comparison.agency_ratio}x`
                  : "n/a"}
              </strong>
            </div>
          </div>
        </section>

        {/* Dimensions */}
        {dimEntries.length > 0 && (
          <section className="toolkit-card">
            <div className="toolkit-card-head">
              <div>
                <h2>Playability & Fun Dimensions</h2>
              </div>
            </div>
            <div className="playtest-dimensions-grid">
              {dimEntries.map(([key, dim]) => (
                <div key={key} className="playtest-dimension-card">
                  <div className="playtest-dimension-head">
                    <strong>{DIMENSION_LABELS[key] || key.replace(/_/g, " ")}</strong>
                    <span className={ratingPillClass(dim.rating)}>{dim.rating}</span>
                  </div>
                  <p>{dim.summary}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Findings + Voluntary Feedback */}
        <section className="toolkit-card">
          <div className="toolkit-card-head">
            <div>
              <h2>Bugs, Friction & Fun Signals ({report.findings.length})</h2>
              <p className="toolkit-card-sub">
                Each finding carries a stable issue key so Foundry can track fixed vs. persisting issues across builds.
              </p>
            </div>
            {canRateFindings && (
              <label className="playtest-training-toggle">
                <input
                  type="checkbox"
                  checked={optInTraining}
                  onChange={e => setOptInTraining(e.target.checked)}
                />
                <span>Voluntarily share my feedback to improve Foundry's Player 0 fun model</span>
              </label>
            )}
          </div>

          {report.findings.length === 0 ? (
            <p className="toolkit-card-sub">No issues flagged in this pass.</p>
          ) : (
            <div className="playtest-finding-list">
              {report.findings.map(f => {
                const fbKey = f.issue_key.replace(/\./g, "_");
                const currentVote = view.feedback?.[fbKey]?.vote;
                return (
                  <article key={f.issue_key} className="playtest-finding-card">
                    <div className="playtest-finding-head">
                      <h3 className="playtest-finding-title">{f.title || f.issue_key}</h3>
                      <div className="playtest-ttl-actions">
                        <span className={severityPillClass(f.severity)}>{f.severity}</span>
                        <span className="playtest-pill playtest-pill-muted">{f.kind}</span>
                        <span className="playtest-code-mono">{f.issue_key}</span>
                      </div>
                    </div>
                    {f.what_happened && <p className="playtest-finding-body">{f.what_happened}</p>}
                    {f.why_it_hurts_fun && (
                      <p className="playtest-finding-body">
                        <strong>Why it matters:</strong> {f.why_it_hurts_fun}
                      </p>
                    )}
                    {f.evidence && f.evidence.length > 0 && (
                      <ul className="playtest-evidence-list">
                        {f.evidence.map((ev, idx) => (
                          <li key={idx}>
                            [{ev.run_id} turn {ev.turn_or_tick} @ {ev.elapsed_s}s] {ev.excerpt}
                          </li>
                        ))}
                      </ul>
                    )}
                    {f.suggested_fix && (
                      <div className="playtest-fix-note">
                        <strong>Suggested next test:</strong> {f.suggested_fix}
                      </div>
                    )}
                    {canRateFindings && (
                      <div className="playtest-feedback-bar">
                        <span className="playtest-code-mono">Rate this finding:</span>
                        {(["accurate", "false_positive", "fixed"] as const).map(vote => (
                          <button
                            key={vote}
                            type="button"
                            disabled={savingFeedbackKey === f.issue_key}
                            className={`playtest-feedback-btn ${currentVote === vote ? "playtest-feedback-btn-active" : ""}`}
                            onClick={() => handleFeedback(f.issue_key, vote)}
                          >
                            {vote === "accurate" ? "Accurate" : vote === "false_positive" ? "False positive" : "Fixed in next build"}
                          </button>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Top Actions */}
        {report.top_actions_next && report.top_actions_next.length > 0 && (
          <section className="toolkit-card">
            <div className="toolkit-card-head">
              <div>
                <h2>Top Next Actions</h2>
              </div>
            </div>
            <div className="playtest-finding-list">
              {report.top_actions_next.map((a, idx) => (
                <div key={idx} className="playtest-hook-card">
                  <small>Priority {a.priority ?? idx + 1}</small>
                  <strong>{a.title}</strong>
                  {a.expected_impact && <p>{a.expected_impact}</p>}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Personas */}
        {report.personas && report.personas.length > 0 && (
          <section className="toolkit-card">
            <div className="toolkit-card-head">
              <div>
                <h2>Persona Perspectives</h2>
              </div>
            </div>
            <div className="playtest-persona-grid">
              {report.personas.map(p => (
                <div key={p.persona_id} className="playtest-persona-card">
                  <div className="playtest-dimension-head">
                    <strong>{p.persona_id.replace(/_/g, " ")}</strong>
                    {p.quit_early && <span className="playtest-pill playtest-pill-danger">Quit early</span>}
                  </div>
                  {p.highlight_quote && <blockquote className="playtest-quote">"{p.highlight_quote}"</blockquote>}
                  {p.experience_summary && <p className="playtest-finding-body">{p.experience_summary}</p>}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Timeline */}
        {report.timeline && report.timeline.length > 0 && (
          <section className="toolkit-card">
            <div className="toolkit-card-head">
              <div>
                <h2>Observed Moment Timeline</h2>
              </div>
            </div>
            <div className="playtest-timeline">
              {report.timeline.map((ev, idx) => (
                <div key={idx} className="playtest-timeline-row">
                  <span className="playtest-code-mono">
                    {ev.run_id} · t={ev.turn_or_tick} · {ev.elapsed_s}s
                  </span>
                  <span className={severityPillClass(ev.severity)}>{ev.kind}</span>
                  <span>{ev.label}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Compare against saved builds & Human Tester Suite Handoff */}
        <section className="toolkit-card">
          <div className="toolkit-card-head">
            <div>
              <h2>Compare Across Builds & Graduate to Human Testing</h2>
              <p className="toolkit-card-sub">
                Compare this run against another saved Player 0 build, or push a clean build to Foundry's 0%-fee human Tester Suite.
              </p>
            </div>
          </div>
          <div className="playtest-compare-bar">
            {myRuns.length > 0 && (
              <>
                <select
                  aria-label="Choose a saved playtest run to compare against"
                  className="playtest-select"
                  value={compareTarget}
                  onChange={e => setCompareTarget(e.target.value)}
                >
                  <option value="">Select another saved run...</option>
                  {myRuns.map(r => (
                    <option key={r.id} value={r.id}>
                      {r.title} v{r.version} ({r.mode}) {r.gitSha ? `[${r.gitSha}]` : ""} - {r.id}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn secondary"
                  disabled={!compareTarget}
                  onClick={() => navigate(`/playtest/compare/${encodeURIComponent(compareTarget)}/${encodeURIComponent(view.id)}`)}
                >
                  Compare selected builds
                </button>
              </>
            )}
            <Link className="btn primary" to="/testing/new">
              Ready for real players? Post to Foundry Tester Suite (0% fee)
            </Link>
          </div>
        </section>
      </div>
    </PageFrame>
  );
}
