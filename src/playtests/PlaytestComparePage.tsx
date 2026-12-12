import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { ErrorBox, PageHead } from "../components/ui";
import "../styles/toolkit-primitives.css";
import "./playtest-report.css";
import { comparePlaytestReports, type PlaytestCompareResponse } from "./api";

function formatDelta(val: number | null, suffix = ""): string {
  if (val === null) return "n/a";
  const sign = val > 0 ? "+" : "";
  return `${sign}${val}${suffix}`;
}

export function PlaytestComparePage() {
  const { idA = "", idB = "" } = useParams();
  const [data, setData] = useState<PlaytestCompareResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!idA || !idB) return;
    let active = true;
    setLoading(true);
    setError(null);
    comparePlaytestReports(idA, idB)
      .then(res => {
        if (active) setData(res);
      })
      .catch(err => {
        if (active) setError(err instanceof Error ? err.message : "Could not compare playtest runs.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [idA, idB]);

  if (loading) {
    return (
      <PageFrame>
        <div className="playtest-shell">
          <PageHead title="Playtest Comparison" body="Comparing build runs..." />
        </div>
      </PageFrame>
    );
  }

  if (!data) {
    return (
      <PageFrame>
        <div className="playtest-shell">
          <PageHead title="Comparison Unavailable" body="One or both temporary playtest reports were not found or expired." />
          <ErrorBox error={error || "Could not load both playtest reports."} />
        </div>
      </PageFrame>
    );
  }

  const { diff, from, to } = data;
  const hasEphemeral = !from.claimed || !to.claimed;
  const dimChanges = Object.entries(diff.dimensions);

  return (
    <PageFrame>
      <div className="playtest-shell studio-toolkit-root">
        <PageHead
          title={`Build Diff: ${diff.to.title}`}
          body={`Comparing ${diff.from.report_id} (v${diff.from.version}${diff.from.git_sha ? ` · ${diff.from.git_sha}` : ""}) -> ${diff.to.report_id} (v${diff.to.version}${diff.to.git_sha ? ` · ${diff.to.git_sha}` : ""})`}
          actions={
            <div className="playtest-ttl-actions">
              <Link className="btn secondary" to={`/playtest/${from.id}`}>
                Open Run A
              </Link>
              <Link className="btn primary" to={`/playtest/${to.id}`}>
                Open Run B
              </Link>
            </div>
          }
        />

        {hasEphemeral && (
          <section className="playtest-ttl-banner">
            <div className="playtest-ttl-copy">
              <strong>One or both runs in this comparison will expire after 24 hours.</strong>
              <span>Claim and save both reports to a free Foundry account to preserve your build iteration history permanently.</span>
            </div>
          </section>
        )}

        <section className="toolkit-card">
          <div className="toolkit-card-head">
            <div>
              <h2>Headline Changes</h2>
            </div>
          </div>
          <div className="playtest-metrics-grid">
            <div className="playtest-metric-tile">
              <span>Fun Scale</span>
              <strong>
                {diff.verdict.fun_score_before ?? "n/a"} -&gt; {diff.verdict.fun_score_after ?? "n/a"} ({formatDelta(diff.verdict.fun_score_delta)})
              </strong>
            </div>
            <div className="playtest-metric-tile">
              <span>Resolved Issues</span>
              <strong>{diff.findings.resolved.length}</strong>
            </div>
            <div className="playtest-metric-tile">
              <span>New Regressions</span>
              <strong>{diff.findings.regressions.length}</strong>
            </div>
            <div className="playtest-metric-tile">
              <span>Still Present</span>
              <strong>{diff.findings.persisting.length}</strong>
            </div>
            <div className="playtest-metric-tile">
              <span>Crash Delta</span>
              <strong>{formatDelta(diff.telemetry.crash_count_delta)}</strong>
            </div>
            <div className="playtest-metric-tile">
              <span>Agency Ratio Delta</span>
              <strong>{formatDelta(diff.telemetry.agency_ratio_delta, "x")}</strong>
            </div>
          </div>
        </section>

        {dimChanges.length > 0 && (
          <section className="toolkit-card">
            <div className="toolkit-card-head">
              <div>
                <h2>Dimension Shifts</h2>
              </div>
            </div>
            <div className="playtest-dimensions-grid">
              {dimChanges.map(([key, change]) => (
                <div key={key} className="playtest-dimension-card">
                  <strong>{key.replace(/_/g, " ")}</strong>
                  <span className="playtest-pill">
                    {change.before || "n/a"} -&gt; {change.after || "n/a"}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="toolkit-card">
          <div className="toolkit-card-head">
            <div>
              <h2>Resolved Issues ({diff.findings.resolved.length})</h2>
            </div>
          </div>
          {diff.findings.resolved.length === 0 ? (
            <p className="toolkit-card-sub">No previously flagged issues were resolved between these two builds.</p>
          ) : (
            <div className="playtest-finding-list">
              {diff.findings.resolved.map(f => (
                <article key={f.issue_key} className="playtest-finding-card">
                  <div className="playtest-finding-head">
                    <h3 className="playtest-finding-title">{f.title || f.issue_key}</h3>
                    <span className="playtest-pill playtest-pill-positive">Resolved</span>
                  </div>
                  <span className="playtest-code-mono">{f.issue_key}</span>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="toolkit-card">
          <div className="toolkit-card-head">
            <div>
              <h2>New Issues & Regressions ({diff.findings.regressions.length})</h2>
            </div>
          </div>
          {diff.findings.regressions.length === 0 ? (
            <p className="toolkit-card-sub">No new regressions detected in Run B.</p>
          ) : (
            <div className="playtest-finding-list">
              {diff.findings.regressions.map(f => (
                <article key={f.issue_key} className="playtest-finding-card">
                  <div className="playtest-finding-head">
                    <h3 className="playtest-finding-title">{f.title || f.issue_key}</h3>
                    <span className="playtest-pill playtest-pill-danger">New ({f.severity})</span>
                  </div>
                  {f.what_happened && <p className="playtest-finding-body">{f.what_happened}</p>}
                  <span className="playtest-code-mono">{f.issue_key}</span>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="toolkit-card">
          <div className="toolkit-card-head">
            <div>
              <h2>Still Present ({diff.findings.persisting.length})</h2>
            </div>
          </div>
          {diff.findings.persisting.length === 0 ? (
            <p className="toolkit-card-sub">No persisting issues between these two runs.</p>
          ) : (
            <div className="playtest-finding-list">
              {diff.findings.persisting.map(({ after }) => (
                <article key={after.issue_key} className="playtest-finding-card">
                  <div className="playtest-finding-head">
                    <h3 className="playtest-finding-title">{after.title || after.issue_key}</h3>
                    <span className="playtest-pill playtest-pill-warn">Open ({after.severity})</span>
                  </div>
                  {after.suggested_fix && <p className="playtest-finding-body">Suggested fix: {after.suggested_fix}</p>}
                  <span className="playtest-code-mono">{after.issue_key}</span>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </PageFrame>
  );
}
