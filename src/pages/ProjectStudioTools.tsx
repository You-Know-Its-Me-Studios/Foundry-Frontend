import { useState } from "react";
import { ArrowRight } from "@/components/icons";
import { useExpansion } from "../app/expansion";
import { Link } from "../components/ApplicationNavigation";
import { DataState } from "../components/ExpansionUI";
import { FeatureGate, tool } from "../components/MembershipTools";
import { Badge, DateLabel, ErrorBox } from "../components/ui";
import { API_BASE } from "../services/api";
import { applicationHeaders } from "../services/application";
import "./project-studio-tools.css";

interface RadarRiskFlag {
  kind: "availability" | "hours" | "compensation" | "timezone";
  severity: "info" | "warning";
  message: string;
}

interface TeamRadarReport {
  project: { id: string; name: string; stage: string };
  roster: {
    profileId: string;
    name: string;
    handle: string;
    roleTitle: string;
    isOwner: boolean;
    availability: string;
    hours: number;
    timeZone: string | null;
    workingWindow: { start: string; end: string; timeZone: string } | null;
  }[];
  timezoneRadar: {
    membersWithWindow: number;
    undisclosedCount: number;
    hourlyUtc: { hour: number; count: number; memberIds: string[] }[];
    peakOverlapCount: number;
    peakWindowUtc: { startHour: number; endHour: number; durationHours: number } | null;
    minPairOverlapHours: number | null;
  };
  skillRadar: {
    totalTracked: number;
    uncoveredCount: number;
    singlePointCount: number;
    coveredCount: number;
    skills: {
      skill: string;
      status: "uncovered" | "single-point" | "covered";
      holderCount: number;
      holders: { profileId: string; name: string }[];
    }[];
  };
  candidates: {
    shortlistId: string;
    personId: string;
    name: string;
    handle: string;
    roleTitle: string | null;
    availability: string;
    hours: number;
    timeZone: string | null;
    overlapWithOwnerHours: number | null;
    minOverlapWithRosterHours: number | null;
    fillsUncoveredSkills: string[];
    reinforcesSinglePointSkills: string[];
    riskFlags: RadarRiskFlag[];
  }[];
  generatedAt: string;
}

interface ProjectClearanceReport {
  schema: "foundry-clearance/1";
  project: { id: string; name: string; stage: string; status: string; activeTeamSize: number };
  licenseSummary: {
    totalAssets: number;
    clearedCount: number;
    attentionCount: number;
    aiTaggedAssets: number;
    assets: {
      productId: string;
      title: string;
      status: string;
      licenseTitle: string | null;
      seatsCovered: number | null;
      activeTeamSize: number;
      aiGeneratedTag: boolean;
      xraySummary: {
        scannedFiles: number;
        obfuscationSuspected: boolean;
        outboundHostCount: number;
        touchpoints: string[];
      } | null;
      note: string;
    }[];
  };
  provenance: {
    hasLinkedHub: boolean;
    workbenchContributions: number;
    workbenchIterations: number;
    completedKanbanTasks: number;
    sessionCapsules: number;
    agentLabels: string[];
    mcpWriteEvents: number;
    declaredAiTools: string;
    declaredAiResponsibilities: string;
    declaredHumanReview: string;
  };
  credits: {
    profileId: string;
    name: string;
    handle: string;
    roleTitle: string;
    status: string;
    joinedAt: string | null;
    departedAt: string | null;
    verifiedOffer: boolean;
    workbenchIterations: number;
    completedKanbanTasks: number;
    acceptedTrialIterations: number;
  }[];
  proof: {
    algorithm: "sha256";
    digest: string;
    generatedAt: string;
  };
}

interface PresskitStatusResponse {
  live: boolean;
  reason: string | null;
  path: string;
  presskit: {
    project: {
      name: string;
      tagline: string;
      overview: string;
      stage: string;
      funding: string;
      platforms: string;
      stack: string[];
      nextMilestone: string;
    };
    owner: { name: string; handle: string } | null;
    facts: {
      teamSize: number;
      openRoleCount: number;
      completedMilestones: number;
      totalMilestones: number;
    };
    credits: { name: string; handle: string; roleTitle: string }[];
    builtWith: { id: string; title: string }[];
  } | null;
}

function padHour(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`;
}

export function TeamRadarPanel({ projectId }: { projectId: string }) {
  return (
    <FeatureGate feature="team-radar">
      <TeamRadarContent projectId={projectId} />
    </FeatureGate>
  );
}

function TeamRadarContent({ projectId }: { projectId: string }) {
  const state = useExpansion(`team-radar:${projectId}`, () =>
    tool<TeamRadarReport>(`/projects/${encodeURIComponent(projectId)}/team-radar`)
  );
  const report = state.data;
  const maxBar = Math.max(1, report?.timezoneRadar.peakOverlapCount || 1);

  return (
    <section className="panel studio-tool-panel" aria-labelledby="team-radar-heading">
      <div className="studio-tool-head">
        <div>
          <h2 id="team-radar-heading">Team Chemistry &amp; Timezone Radar</h2>
          <p>
            Deterministic working-window overlap, skill bus-factor gaps, and shortlisted candidate
            risk flags computed directly from disclosed team and candidate records.
          </p>
        </div>
        <button type="button" className="button subtle small" onClick={() => void state.refresh()}>
          Refresh Radar
        </button>
      </div>
      <DataState
        loading={state.loading}
        hasData={!!report}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {report && (
          <>
            <dl className="studio-stat-row">
              <div className="studio-stat">
                <dt>Active Roster</dt>
                <dd>{report.roster.length}</dd>
              </div>
              <div className="studio-stat">
                <dt>Peak Sync Window (UTC)</dt>
                <dd>
                  {report.timezoneRadar.peakWindowUtc
                    ? `${padHour(report.timezoneRadar.peakWindowUtc.startHour)}-${padHour(report.timezoneRadar.peakWindowUtc.endHour)}`
                    : "Not enough windows"}
                </dd>
              </div>
              <div className="studio-stat">
                <dt>Min Pair Overlap</dt>
                <dd>
                  {report.timezoneRadar.minPairOverlapHours !== null
                    ? `${report.timezoneRadar.minPairOverlapHours} hrs`
                    : "N/A"}
                </dd>
              </div>
              <div className="studio-stat">
                <dt>Uncovered / Bus-Factor-1 Skills</dt>
                <dd>
                  {report.skillRadar.uncoveredCount} / {report.skillRadar.singlePointCount}
                </dd>
              </div>
            </dl>

            <div>
              <h3>24-Hour UTC Roster Coverage</h3>
              <p className="small muted">
                {report.timezoneRadar.membersWithWindow} of {report.roster.length} active team
                member(s) have a disclosed working window.
                {report.timezoneRadar.undisclosedCount > 0
                  ? ` ${report.timezoneRadar.undisclosedCount} member(s) have not shared a working window.`
                  : ""}
              </p>
              <div
                className="studio-utc-grid"
                role="img"
                aria-label="24-hour UTC team working-window coverage histogram"
              >
                {report.timezoneRadar.hourlyUtc.map(slot => {
                  const pct = Math.max(12, Math.round((slot.count / maxBar) * 52));
                  const isPeak =
                    report.timezoneRadar.peakOverlapCount >= 2 &&
                    slot.count === report.timezoneRadar.peakOverlapCount;
                  return (
                    <div
                      key={slot.hour}
                      className="studio-utc-cell"
                      title={`${padHour(slot.hour)} UTC: ${slot.count} active member(s)`}
                    >
                      <div
                        className={`studio-utc-bar${isPeak ? " is-peak" : slot.count > 0 ? " is-active" : ""}`}
                        style={{ height: `${slot.count > 0 ? pct : 6}px` }}
                      />
                      <span className="studio-utc-hour">{String(slot.hour).padStart(2, "0")}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="studio-skill-groups">
              <div className="studio-skill-group">
                <h3>Uncovered Skills ({report.skillRadar.uncoveredCount})</h3>
                {report.skillRadar.skills.some(skill => skill.status === "uncovered") ? (
                  <ul className="studio-chip-list">
                    {report.skillRadar.skills
                      .filter(skill => skill.status === "uncovered")
                      .map(skill => (
                        <li key={skill.skill} className="studio-chip is-warning">
                          {skill.skill}
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="small muted">Every tracked stack and open-role skill has coverage.</p>
                )}
              </div>
              <div className="studio-skill-group">
                <h3>Single-Point / Bus-Factor-1 ({report.skillRadar.singlePointCount})</h3>
                {report.skillRadar.skills.some(skill => skill.status === "single-point") ? (
                  <ul className="studio-chip-list">
                    {report.skillRadar.skills
                      .filter(skill => skill.status === "single-point")
                      .map(skill => (
                        <li
                          key={skill.skill}
                          className="studio-chip"
                          title={`Held only by ${skill.holders[0]?.name || "one member"}`}
                        >
                          {skill.skill} ({skill.holders[0]?.name})
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="small muted">No single-point-of-failure skills detected.</p>
                )}
              </div>
              <div className="studio-skill-group">
                <h3>Covered 2+ Members ({report.skillRadar.coveredCount})</h3>
                {report.skillRadar.skills.some(skill => skill.status === "covered") ? (
                  <ul className="studio-chip-list">
                    {report.skillRadar.skills
                      .filter(skill => skill.status === "covered")
                      .map(skill => (
                        <li key={skill.skill} className="studio-chip">
                          {skill.skill} ({skill.holderCount})
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="small muted">Add team skills or roles to track overlap coverage.</p>
                )}
              </div>
            </div>

            <div>
              <h3>Shortlisted Candidate Impact ({report.candidates.length})</h3>
              {report.candidates.length ? (
                <div className="studio-candidate-list">
                  {report.candidates.map(candidate => (
                    <article key={candidate.shortlistId} className="studio-candidate-card">
                      <div className="studio-candidate-head">
                        <h4>
                          {candidate.name} (@{candidate.handle})
                          {candidate.roleTitle ? ` · ${candidate.roleTitle}` : ""}
                        </h4>
                        <div className="actions">
                          <Badge>
                            {candidate.overlapWithOwnerHours !== null
                              ? `${candidate.overlapWithOwnerHours}h owner overlap`
                              : "Working window undisclosed"}
                          </Badge>
                          {candidate.hours > 0 && <Badge>{candidate.hours} hrs/wk</Badge>}
                        </div>
                      </div>
                      {candidate.fillsUncoveredSkills.length > 0 && (
                        <p className="small">
                          <strong>Fills gaps:</strong> {candidate.fillsUncoveredSkills.join(", ")}
                        </p>
                      )}
                      {candidate.reinforcesSinglePointSkills.length > 0 && (
                        <p className="small">
                          <strong>Reinforces bus-factor-1:</strong>{" "}
                          {candidate.reinforcesSinglePointSkills.join(", ")}
                        </p>
                      )}
                      {candidate.riskFlags.length > 0 ? (
                        <ul className="studio-risk-list">
                          {candidate.riskFlags.map((flag, idx) => (
                            <li key={`${flag.kind}-${idx}`}>{flag.message}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="small muted">No availability, hours, compensation, or timezone warnings flagged.</p>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <p className="small muted">
                  Save candidates in{" "}
                  <Link to={`/workspace/shortlists?project=${encodeURIComponent(projectId)}`}>
                    Recruiting Shortlists
                  </Link>{" "}
                  to simulate how they impact team overlap and skill gaps.
                </p>
              )}
            </div>
          </>
        )}
      </DataState>
    </section>
  );
}

export function ProjectClearancePanel({ projectId }: { projectId: string }) {
  return (
    <FeatureGate feature="project-clearance">
      <ProjectClearanceContent projectId={projectId} />
    </FeatureGate>
  );
}

function ProjectClearanceContent({ projectId }: { projectId: string }) {
  const state = useExpansion(`project-clearance:${projectId}`, () =>
    tool<ProjectClearanceReport>(`/projects/${encodeURIComponent(projectId)}/clearance`)
  );
  const [downloadError, setDownloadError] = useState<Error | null>(null);
  const [downloading, setDownloading] = useState<"markdown" | "json" | null>(null);
  const report = state.data;

  async function downloadPack(format: "markdown" | "json") {
    setDownloadError(null);
    setDownloading(format);
    try {
      const response = await fetch(
        `${API_BASE}/membership-tools/projects/${encodeURIComponent(projectId)}/clearance/export?format=${format}`,
        {
          credentials: "include",
          headers: applicationHeaders()
        }
      );
      if (!response.ok) throw new Error("Could not export clearance pack.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `foundry-clearance-${projectId}.${format === "json" ? "json" : "md"}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setDownloadError(error instanceof Error ? error : new Error("Export failed."));
    } finally {
      setDownloading(null);
    }
  }

  return (
    <section className="panel studio-tool-panel" aria-labelledby="project-clearance-heading">
      <div className="studio-tool-head">
        <div>
          <h2 id="project-clearance-heading">
            Provenance, License Clearance &amp; Studio Credit Roll
          </h2>
          <p>
            Verify active Built With asset licenses against your team headcount, review human vs.
            AI workspace provenance, and export a publisher-ready signed clearance pack.
          </p>
        </div>
        <div className="actions">
          <button
            type="button"
            className="button small"
            disabled={downloading !== null || !report}
            onClick={() => void downloadPack("markdown")}
          >
            {downloading === "markdown" ? "Exporting..." : "Export Markdown Pack"}
          </button>
          <button
            type="button"
            className="button subtle small"
            disabled={downloading !== null || !report}
            onClick={() => void downloadPack("json")}
          >
            {downloading === "json" ? "Exporting..." : "Export JSON"}
          </button>
        </div>
      </div>
      <ErrorBox error={downloadError || undefined} />
      <DataState
        loading={state.loading}
        hasData={!!report}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {report && (
          <>
            <dl className="studio-stat-row">
              <div className="studio-stat">
                <dt>Built With Cleared</dt>
                <dd>
                  {report.licenseSummary.clearedCount}/{report.licenseSummary.totalAssets}
                </dd>
              </div>
              <div className="studio-stat">
                <dt>Needs Attention</dt>
                <dd>{report.licenseSummary.attentionCount}</dd>
              </div>
              <div className="studio-stat">
                <dt>Workbench Iterations</dt>
                <dd>{report.provenance.workbenchIterations}</dd>
              </div>
              <div className="studio-stat">
                <dt>AI Session Capsules / MCP</dt>
                <dd>
                  {report.provenance.sessionCapsules} / {report.provenance.mcpWriteEvents}
                </dd>
              </div>
            </dl>

            <div>
              <h3>Built With Asset License Chain</h3>
              {report.licenseSummary.assets.length ? (
                <div className="studio-table-wrap">
                  <table className="studio-table">
                    <thead>
                      <tr>
                        <th>Asset</th>
                        <th>Status</th>
                        <th>Seats</th>
                        <th>AI Tag</th>
                        <th>Package X-Ray</th>
                        <th>Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.licenseSummary.assets.map(asset => (
                        <tr key={asset.productId}>
                          <td>
                            <Link to={`/marketplace/products/${encodeURIComponent(asset.productId)}`}>
                              {asset.title}
                            </Link>
                          </td>
                          <td>
                            <Badge>{asset.status}</Badge>
                          </td>
                          <td>{asset.seatsCovered ?? "N/A"}</td>
                          <td>{asset.aiGeneratedTag ? "AI-generated" : "No"}</td>
                          <td>
                            {asset.xraySummary
                              ? `${asset.xraySummary.scannedFiles} file(s)${asset.xraySummary.touchpoints.length ? ` · ${asset.xraySummary.touchpoints.join(", ")}` : " · clean"}`
                              : "Pending"}
                          </td>
                          <td>{asset.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="small muted">
                  No Marketplace products are linked in Built With yet. Add tools in Project Settings
                  to track license seats and Package X-Ray compliance automatically.
                </p>
              )}
            </div>

            <div>
              <h3>Cryptographic Studio Credit Roll</h3>
              <div className="studio-table-wrap">
                <table className="studio-table">
                  <thead>
                    <tr>
                      <th>Contributor</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Verified Offer</th>
                      <th>Iterations</th>
                      <th>Completed Tasks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.credits.map(row => (
                      <tr key={row.profileId}>
                        <td>
                          {row.name} <span className="muted">(@{row.handle})</span>
                        </td>
                        <td>{row.roleTitle}</td>
                        <td>{row.status}</td>
                        <td>{row.verifiedOffer ? "Yes" : "No"}</td>
                        <td>{row.workbenchIterations}</td>
                        <td>{row.completedKanbanTasks}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="small muted">
                Canonical SHA-256 verification digest (computed{" "}
                <DateLabel value={report.proof.generatedAt} />):
              </p>
              <div className="studio-digest-box">{report.proof.digest}</div>
            </div>
          </>
        )}
      </DataState>
    </section>
  );
}

export function ProjectPresskitPanel({ projectId }: { projectId: string }) {
  return (
    <FeatureGate feature="project-presskit">
      <ProjectPresskitStatusContent projectId={projectId} />
    </FeatureGate>
  );
}

function ProjectPresskitStatusContent({ projectId }: { projectId: string }) {
  const state = useExpansion(`project-presskit-status:${projectId}`, () =>
    tool<PresskitStatusResponse>(`/projects/${encodeURIComponent(projectId)}/presskit-status`)
  );
  const [copied, setCopied] = useState(false);
  const info = state.data;

  async function copyUrl() {
    if (!info) return;
    const absolute = `${window.location.origin}${info.path}`;
    await navigator.clipboard.writeText(absolute);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section className="panel studio-tool-panel" aria-labelledby="project-presskit-heading">
      <div className="studio-tool-head">
        <div>
          <h2 id="project-presskit-heading">Live Project Presskit</h2>
          <p>
            Automatically compiles your project overview, public media, milestones, verified team
            credits, Built With stack, and updates into one clean press page.
          </p>
        </div>
        {info?.live && (
          <div className="actions">
            <button type="button" className="button subtle small" onClick={() => void copyUrl()}>
              {copied ? "Link Copied" : "Copy Presskit Link"}
            </button>
            <Link className="button small" to={info.path}>
              Open Live Presskit <ArrowRight size={16} />
            </Link>
          </div>
        )}
      </div>
      <DataState
        loading={state.loading}
        hasData={!!info}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {info &&
          (info.live ? (
            <p className="small">
              Your live presskit is active at{" "}
              <Link to={info.path}>
                <code>{info.path}</code>
              </Link>
              . Updates automatically whenever you edit your project, team, or milestones.
            </p>
          ) : (
            <p className="info-box">{info.reason}</p>
          ))}
      </DataState>
    </section>
  );
}

export function ProjectStudioTools({ projectId }: { projectId: string }) {
  return (
    <div className="studio-tools-stack">
      <ProjectPresskitPanel projectId={projectId} />
      <TeamRadarPanel projectId={projectId} />
      <ProjectClearancePanel projectId={projectId} />
    </div>
  );
}
