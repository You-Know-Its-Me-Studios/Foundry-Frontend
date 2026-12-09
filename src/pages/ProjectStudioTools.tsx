import { useEffect, useState } from "react";
import { ArrowRight } from "@/components/icons";
import { useExpansion } from "../app/expansion";
import { useApp, useTask } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { DataState } from "../components/ExpansionUI";
import {
  FeatureGate,
  SandboxPreviewBanner,
  SandboxUnlockButton,
  tool,
  useMembership,
  useUpgradeDraft
} from "../components/MembershipTools";
import { PlaytestVaultSection } from "../components/PlaytestVaultSection";
import { CopyTextButton } from "../components/PresenceHubBar";
import { Badge, DateLabel, ErrorBox, Field, HintTip } from "../components/ui";
import { API_BASE, request } from "../services/api";
import { applicationHeaders } from "../services/application";
import "./project-studio-tools.css";
import "../styles/toolkit-primitives.css";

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
  lockfile?: {
    updatedAt: string;
    packageCount: number;
    externalPackages: { name: string; version: string; sha256?: string; spdx?: string }[];
  } | null;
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
          <h2 id="team-radar-heading">
            Timezone &amp; Skill Overlap <HintTip term="team-radar" align="start" />
          </h2>
          <p>
            Shows when your team&apos;s working hours overlap, which skills only one person covers,
            and warnings for shortlisted candidates, using the hours and skills people have shared.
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
                <dt>Skill Gaps / Single-Owner Skills</dt>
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
                  to see how they would change team overlap and skill gaps.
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
            Publisher License &amp; Credits Report <HintTip term="clearance-pack" align="start" />
          </h2>
          <p>
            Check your Built With licenses against your team size, review human and AI work in the
            project Hub, and export a clearance pack for publishers with a SHA-256 digest.
          </p>
        </div>
        <div className="actions">
          <button
            type="button"
            className="button small"
            disabled={downloading !== null || !report}
            onClick={() => void downloadPack("markdown")}
          >
            {downloading === "markdown" ? "Exporting…" : "Export Markdown Pack"}
          </button>
          <button
            type="button"
            className="button subtle small"
            disabled={downloading !== null || !report}
            onClick={() => void downloadPack("json")}
          >
            {downloading === "json" ? "Exporting…" : "Export JSON"}
          </button>
          <label className="button subtle small" style={{ cursor: "pointer" }}>
            Sync foundry-lock.json
            <input
              type="file"
              accept=".json,application/json"
              hidden
              onChange={e => {
                const file = e.target.files?.[0];
                e.currentTarget.value = "";
                if (!file) return;
                void (async () => {
                  try {
                    setDownloadError(null);
                    const parsed = JSON.parse(await file.text());
                    const rawPkgs = Array.isArray(parsed?.packages) ? parsed.packages : [];
                    const packages = rawPkgs.map((pkg: Record<string, unknown>) => ({
                      ...(typeof pkg.productId === "string" ? { productId: pkg.productId } : {}),
                      name: String(pkg.name || pkg.productId || "package"),
                      version: String(pkg.version || "0.0.0"),
                      ...(typeof pkg.sha256 === "string"
                        ? { sha256: pkg.sha256 }
                        : Array.isArray(pkg.files) && typeof (pkg.files[0] as { sha256?: unknown })?.sha256 === "string"
                          ? { sha256: String((pkg.files[0] as { sha256: string }).sha256) }
                          : {}),
                      ...(typeof pkg.spdx === "string"
                        ? { spdx: pkg.spdx }
                        : typeof pkg.licenseTitle === "string"
                          ? { spdx: pkg.licenseTitle }
                          : {})
                    }));
                    await request(
                      `/member-tools/projects/${encodeURIComponent(projectId)}/sync-lockfile`,
                      "POST",
                      { packages }
                    );
                    await state.refresh();
                  } catch (err) {
                    setDownloadError(
                      err instanceof Error ? err : new Error("Invalid foundry-lock.json file.")
                    );
                  }
                })();
              }}
            />
          </label>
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
                <dt>
                  AI Work Summaries / MCP <HintTip term="session-capsules" />
                </dt>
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
                  No Marketplace products are linked in Built With yet. Add them in Project Settings
                  to track license seats and Package X-Ray results here.
                </p>
              )}
            </div>

            <div>
              <h3>Studio Credit Roll</h3>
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
                SHA-256 digest of this report (computed{" "}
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
            A public press page built from your project overview, public media, milestones,
            verified team credits, Built With stack and updates.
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
              . It updates when you edit your project, team or milestones.
            </p>
          ) : (
            <p className="info-box">{info.reason}</p>
          ))}
      </DataState>
    </section>
  );
}

export function ProjectReviewPortalsPanel({ projectId }: { projectId: string }) {
  const { toast } = useApp();
  const task = useTask();
  const membership = useMembership();
  const features = membership.data?.features || {};
  const portalLocked = Boolean(membership.data) && !features["client-review-portals"];
  const [portals, setPortals] = useState<
    { id: string; projectId?: string; title: string; clientName: string; shareToken: string }[]
  >([]);
  const [portalForm, setPortalForm] = useState({
    title: "",
    clientName: "",
    recipientEmail: "",
    passcode: ""
  });

  useUpgradeDraft(`review-portal:${projectId}`, portalForm, setPortalForm, Boolean(membership.data));

  useEffect(() => {
    request<{
      items: {
        id: string;
        projectId?: string;
        title: string;
        clientName: string;
        shareToken: string;
      }[];
    }>("/alloy/review-portals")
      .then(r =>
        setPortals((r.items || []).filter(item => !item.projectId || item.projectId === projectId))
      )
      .catch(() => undefined);
  }, [projectId]);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://joinfoundry.xyz";

  return (
    <section className="panel toolkit-card">
      <div className="toolkit-card-head">
        <div>
          <h2>External Client &amp; Publisher Review Portals</h2>
          <p className="toolkit-card-sub">
            Share a passcode-optional read-only milestone, Kanban, and Workbench review page with
            clients or publishers without requiring an account.
          </p>
        </div>
      </div>
      {portalLocked && <SandboxPreviewBanner feature="client-review-portals" />}

      <div className="toolkit-grid-2">
        <Field label="Portal Title">
          <input
            value={portalForm.title}
            onChange={e => setPortalForm(p => ({ ...p, title: e.target.value }))}
            placeholder="Milestone 2 Publisher Review"
          />
        </Field>
        <Field label="Client / Publisher Name">
          <input
            value={portalForm.clientName}
            onChange={e => setPortalForm(p => ({ ...p, clientName: e.target.value }))}
            placeholder="Client or Publisher"
          />
        </Field>
        <Field label="Recipient Email (optional)">
          <input
            type="email"
            value={portalForm.recipientEmail}
            onChange={e => setPortalForm(p => ({ ...p, recipientEmail: e.target.value }))}
            placeholder="client@example.com"
          />
        </Field>
        <Field label="Optional Portal Passcode">
          <input
            type="password"
            value={portalForm.passcode}
            onChange={e => setPortalForm(p => ({ ...p, passcode: e.target.value }))}
            placeholder="Leave blank for link-only access"
          />
        </Field>
      </div>

      <ErrorBox error={task.error} />

      <div className="toolkit-actions">
        {portalLocked ? (
          <SandboxUnlockButton feature="client-review-portals" verb="Publish" />
        ) : (
          <button
            type="button"
            className="button small"
            disabled={task.pending || membership.loading || !portalForm.title.trim()}
            onClick={() =>
              void task.run(async () => {
                const created = await request<(typeof portals)[number]>(
                  "/alloy/review-portals",
                  "POST",
                  {
                    projectId,
                    title: portalForm.title.trim(),
                    clientName: portalForm.clientName.trim() || "Client",
                    recipientEmails: portalForm.recipientEmail.trim()
                      ? [portalForm.recipientEmail.trim()]
                      : [],
                    ...(portalForm.passcode ? { passcode: portalForm.passcode } : {})
                  }
                );
                setPortals(prev => [created, ...prev]);
                setPortalForm({ title: "", clientName: "", recipientEmail: "", passcode: "" });
                toast?.("External client review portal created!");
              })
            }
          >
            Create Client Review Portal
          </button>
        )}
      </div>

      {portals.length > 0 && (
        <div className="toolkit-list">
          {portals.map(portal => {
            const reviewUrl = `${origin}/review/${encodeURIComponent(portal.shareToken)}`;
            return (
              <div key={portal.id} className="toolkit-row">
                <div className="toolkit-row-main">
                  <strong>{portal.title}</strong> ({portal.clientName})
                </div>
                <div className="toolkit-row-actions">
                  <CopyTextButton value={reviewUrl} label="Copy Link" />
                  <Link
                    className="button subtle small"
                    to={`/review/${encodeURIComponent(portal.shareToken)}`}
                  >
                    Open
                  </Link>
                  <button
                    type="button"
                    className="button subtle small"
                    onClick={() =>
                      void task.run(async () => {
                        await request(
                          `/alloy/review-portals/${encodeURIComponent(portal.id)}`,
                          "DELETE"
                        );
                        setPortals(prev => prev.filter(x => x.id !== portal.id));
                        toast?.("Review portal deleted.");
                      })
                    }
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function ScheduledPulsePanel() {
  const { toast } = useApp();
  const task = useTask();
  const membership = useMembership();
  const features = membership.data?.features || {};
  const scheduledLocked = Boolean(membership.data) && !features["scheduled-posts"];
  const [scheduledPosts, setScheduledPosts] = useState<
    { id: string; text: string; publishAt: string; status: string; sendDevlogDigest?: boolean }[]
  >([]);
  const [schedText, setSchedText] = useState("");
  const [schedAt, setSchedAt] = useState("");
  const [schedDigest, setSchedDigest] = useState(false);

  useUpgradeDraft(
    "scheduled-pulse",
    { schedText, schedAt, schedDigest },
    saved => {
      if (typeof saved?.schedText === "string") setSchedText(saved.schedText);
      if (typeof saved?.schedAt === "string") setSchedAt(saved.schedAt);
      if (typeof saved?.schedDigest === "boolean") setSchedDigest(saved.schedDigest);
    },
    Boolean(membership.data)
  );

  useEffect(() => {
    request<{ items: typeof scheduledPosts }>("/alloy/home/scheduled")
      .then(r => setScheduledPosts(r.items || []))
      .catch(() => undefined);
  }, []);

  return (
    <section className="panel toolkit-card">
      <div className="toolkit-card-head">
        <div>
          <h2>Scheduled Pulse Posts &amp; Devlog Digests</h2>
          <p className="toolkit-card-sub">
            Queue launch announcements for Alloy Pulse and optionally email opt-in devlog followers
            when they publish.
          </p>
        </div>
      </div>
      {scheduledLocked && <SandboxPreviewBanner feature="scheduled-posts" />}

      <Field label="Post Body">
        <textarea
          rows={3}
          placeholder="Write your launch post or devlog..."
          value={schedText}
          onChange={e => setSchedText(e.target.value)}
        />
      </Field>
      <ErrorBox error={task.error} />
      <div className="toolkit-actions">
        <input
          type="datetime-local"
          value={schedAt}
          onChange={e => setSchedAt(e.target.value)}
          style={{ width: "auto" }}
          aria-label="Scheduled publish date and time"
        />
        <label className="toolkit-check-line">
          <input
            type="checkbox"
            checked={schedDigest}
            onChange={e => setSchedDigest(e.target.checked)}
          />
          Email opt-in devlog subscribers on publish
        </label>
        {scheduledLocked ? (
          <SandboxUnlockButton feature="scheduled-posts" verb="Publish" />
        ) : (
          <button
            type="button"
            className="button small"
            disabled={task.pending || membership.loading || !schedText.trim() || !schedAt}
            onClick={() =>
              void task.run(async () => {
                const created = await request<(typeof scheduledPosts)[number]>(
                  "/alloy/home/scheduled",
                  "POST",
                  {
                    text: schedText.trim(),
                    publishAt: new Date(schedAt).toISOString(),
                    sendDevlogDigest: schedDigest
                  }
                );
                setScheduledPosts(prev => [...prev, created]);
                setSchedText("");
                setSchedAt("");
                toast?.("Pulse post scheduled!");
              })
            }
          >
            Schedule Post
          </button>
        )}
      </div>

      {scheduledPosts.length > 0 && (
        <div className="toolkit-list">
          <strong style={{ fontSize: 13.5 }}>Queued Posts ({scheduledPosts.length})</strong>
          {scheduledPosts.map(post => (
            <div key={post.id} className="toolkit-row">
              <div className="toolkit-row-main">
                <p style={{ margin: 0, fontSize: 14 }}>{post.text}</p>
                <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>
                  Scheduled for <DateLabel value={post.publishAt} /> <Badge>{post.status}</Badge>
                </div>
              </div>
              {post.status === "scheduled" && (
                <button
                  type="button"
                  className="button subtle small"
                  onClick={() =>
                    void task.run(async () => {
                      await request(
                        `/alloy/home/scheduled/${encodeURIComponent(post.id)}`,
                        "DELETE"
                      );
                      setScheduledPosts(prev => prev.filter(x => x.id !== post.id));
                      toast?.("Scheduled post canceled.");
                    })
                  }
                >
                  Cancel
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function ProjectContractorGrantsPanel({ projectId }: { projectId: string }) {
  const { toast } = useApp();
  const task = useTask();
  const [grants, setGrants] = useState<
    {
      id: string;
      contractorId: string;
      contractorName: string;
      contractorHandle: string;
      roleLabel: string;
      scopes: string[];
      status: string;
      expiresAt: string;
    }[]
  >([]);
  const [target, setTarget] = useState("");
  const [roleLabel, setRoleLabel] = useState("External Contractor");
  const [expiresInDays, setExpiresInDays] = useState(30);
  const [scopes, setScopes] = useState<string[]>(["workbench", "playtests"]);

  useEffect(() => {
    request<{ items: typeof grants }>(
      `/member-tools/projects/${encodeURIComponent(projectId)}/contractors`
    )
      .then(res => setGrants(res.items || []))
      .catch(() => undefined);
  }, [projectId]);

  const toggleScope = (scope: string) => {
    setScopes(prev =>
      prev.includes(scope) ? prev.filter(s => s !== scope) : [...prev, scope]
    );
  };

  return (
    <section className="panel toolkit-card">
      <div className="toolkit-card-head">
        <div>
          <h2>
            Expiring Contractor Access <HintTip term="contractor-access" align="start" />
          </h2>
          <p className="toolkit-card-sub">
            Grant temporary, time-boxed workspace access to external QA, audio, or art contractors
            for free, with zero billing, payout, or ownership permissions.
          </p>
        </div>
        <Badge tone="active">Free · No Seat Cost</Badge>
      </div>

      <ErrorBox error={task.error} />

      <div className="toolkit-grid-3">
        <Field label="Member @Handle or ID">
          <input
            value={target}
            placeholder="@contractor"
            onChange={e => setTarget(e.target.value)}
          />
        </Field>
        <Field label="Role Label">
          <input
            value={roleLabel}
            maxLength={80}
            onChange={e => setRoleLabel(e.target.value)}
          />
        </Field>
        <Field label="Auto-Expires After (Days)">
          <input
            type="number"
            min={1}
            max={180}
            value={expiresInDays}
            onChange={e => setExpiresInDays(Number(e.target.value))}
          />
        </Field>
      </div>

      <div className="toolkit-check-row">
        {(
          [
            ["workbench", "Alloy Workbench & Builds"],
            ["playtests", "Playtest Vaults"],
            ["milestones", "Milestones"],
            ["updates", "Draft Updates"]
          ] as const
        ).map(([id, labelText]) => (
          <label key={id}>
            <input
              type="checkbox"
              checked={scopes.includes(id)}
              onChange={() => toggleScope(id)}
            />
            {labelText}
          </label>
        ))}
      </div>

      <div className="toolkit-actions">
        <button
          type="button"
          className="button subtle small"
          disabled={task.pending || !target.trim() || scopes.length === 0}
          onClick={() =>
            void task.run(async () => {
              const res = await request<{ grant: (typeof grants)[number] }>(
                `/member-tools/projects/${encodeURIComponent(projectId)}/contractors`,
                "POST",
                {
                  target: target.trim(),
                  roleLabel: roleLabel.trim() || "Scoped Contractor",
                  scopes,
                  expiresInDays
                }
              );
              setGrants(prev => [res.grant, ...prev.filter(g => g.contractorId !== res.grant.contractorId)]);
              setTarget("");
              toast?.(`Granted expiring contractor access to ${res.grant.contractorName}.`);
            })
          }
        >
          Grant Expiring Access
        </button>
      </div>

      {grants.length > 0 && (
        <div className="toolkit-list">
          {grants.map(g => (
            <div key={g.id} className="toolkit-row">
              <div className="toolkit-row-main">
                <strong>{g.contractorName}</strong>
                {g.contractorHandle ? ` (@${g.contractorHandle})` : ""} · {g.roleLabel} ·{" "}
                <span className="muted">{g.scopes.join(", ")}</span>{" "}
                <Badge tone={g.status === "active" ? "active" : "neutral"}>{g.status}</Badge>{" "}
                <span className="muted" style={{ fontSize: 12.5 }}>
                  Expires <DateLabel value={g.expiresAt} />
                </span>
              </div>
              {g.status === "active" && (
                <button
                  type="button"
                  className="button subtle small"
                  disabled={task.pending}
                  onClick={() =>
                    void task.run(async () => {
                      await request(
                        `/member-tools/projects/${encodeURIComponent(projectId)}/contractors/${encodeURIComponent(g.id)}`,
                        "DELETE"
                      );
                      setGrants(prev =>
                        prev.map(row => (row.id === g.id ? { ...row, status: "revoked" } : row))
                      );
                      toast?.("Contractor access revoked.");
                    })
                  }
                >
                  Revoke Now
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function ProjectRoadmapSharingTools({ projectId }: { projectId: string }) {
  return (
    <div className="studio-tools-stack" style={{ marginTop: 20 }}>
      <ProjectPresskitPanel projectId={projectId} />
      <ProjectReviewPortalsPanel projectId={projectId} />
      <PlaytestVaultSection defaultBuildKind="desktop" fixedProjectId={projectId} compact />
      <ScheduledPulsePanel />
    </div>
  );
}
