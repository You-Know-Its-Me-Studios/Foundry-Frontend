import { request } from "../services/api";

export interface PlaytestEvidence {
  run_id: string;
  turn_or_tick: number;
  elapsed_s: number;
  excerpt: string;
}

export interface PlaytestFinding {
  issue_key: string;
  kind: string;
  severity: "blocker" | "high" | "medium" | "low" | "positive";
  pass?: string;
  personas?: string[];
  title?: string;
  summary?: string;
  what_happened?: string;
  why_it_hurts_fun?: string;
  evidence?: PlaytestEvidence[];
  suggested_fix?: string;
}

export interface PlaytestVerdict {
  fun_score?: number | null;
  fun_stage?: "broken_loop" | "functional_not_fun" | "promising_rough" | "genuinely_fun";
  would_play_again?: "no" | "maybe_after_fixes" | "yes";
  one_liner?: string;
  strongest_hook?: string;
  biggest_fun_killer?: string;
}

export interface PlaytestDimension {
  rating: "poor" | "mixed" | "solid" | "strong";
  summary: string;
}

export interface PlaytestPersona {
  persona_id: string;
  quit_early?: boolean;
  quit_reason?: string | null;
  experience_summary?: string;
  highlight_quote?: string;
  favorite_moment?: string;
  most_frustrating_moment?: string;
}

export interface PlaytestNextAction {
  priority?: number;
  title: string;
  linked_issues?: string[];
  expected_impact?: string;
}

export interface PlaytestTimelineEntry {
  run_id: string;
  turn_or_tick: number;
  elapsed_s: number;
  kind: string;
  severity: string;
  label: string;
}

export interface PlaytestReportPayload {
  schema_version: "1.0";
  meta: {
    report_id?: string;
    parent_report_id?: string | null;
    created_at?: string;
    duration_ms?: number;
    mode: string;
    model_version: string;
    player_0_notice?: string;
    opt_in_training?: boolean;
    game: {
      title: string;
      version?: string;
      git_sha?: string | null;
      engine?: string;
      genres?: string[];
    };
    passes_run: string[];
    personas_run?: string[];
  };
  verdict?: PlaytestVerdict | null;
  dimensions?: Record<string, PlaytestDimension>;
  telemetry_summary: {
    ergo_runs?: number;
    total_steps?: number;
    crash_count?: number;
    hang_count?: number;
    stderr_error_count?: number;
    softlock_count?: number;
    invalid_action_rate?: number;
    dead_time_pct?: number;
    top_action_share?: { action: string; share: number } | null;
    action_entropy?: number;
    baseline_comparison?: {
      baseline_runs?: number;
      baseline_avg_score?: number;
      baseline_win_rate?: number;
      ergo_avg_score?: number | null;
      ergo_win_rate?: number | null;
      agency_ratio?: number | null;
    };
  };
  findings: PlaytestFinding[];
  personas?: PlaytestPersona[];
  top_actions_next?: PlaytestNextAction[];
  timeline?: PlaytestTimelineEntry[];
}

export interface FindingFeedbackRecord {
  issue_key: string;
  vote: "accurate" | "false_positive" | "fixed";
  note?: string;
  updated_at: string;
}

export interface PlaytestReportView {
  id: string;
  claimed: boolean;
  isOwner: boolean;
  projectId: string | null;
  parentReportId: string | null;
  parentAvailable: boolean;
  createdAt: string;
  claimedAt: string | null;
  expiresAt: string | null;
  remainingMs: number | null;
  report: PlaytestReportPayload;
  feedback: Record<string, FindingFeedbackRecord>;
}

export interface OwnedPlaytestSummary {
  id: string;
  title: string;
  version: string;
  engine: string;
  gitSha: string | null;
  mode: string;
  funScore: number | null;
  funStage: string | null;
  findingsCount: number;
  crashCount: number;
  projectId: string | null;
  parentReportId: string | null;
  createdAt: string;
  claimedAt: string | null;
}

export interface PlaytestDiffResult {
  schema_version: "1.0";
  from: { report_id: string; title: string; version: string; git_sha: string | null; created_at: string };
  to: { report_id: string; title: string; version: string; git_sha: string | null; created_at: string };
  verdict: {
    fun_score_before: number | null;
    fun_score_after: number | null;
    fun_score_delta: number | null;
    fun_stage_before: string | null;
    fun_stage_after: string | null;
  };
  dimensions: Record<string, { before: string | null; after: string | null }>;
  telemetry: {
    crash_count_delta: number | null;
    softlock_count_delta: number | null;
    dead_time_pct_delta: number | null;
    invalid_action_rate_delta: number | null;
    agency_ratio_delta: number | null;
  };
  findings: {
    resolved: PlaytestFinding[];
    persisting: { before: PlaytestFinding; after: PlaytestFinding }[];
    regressions: PlaytestFinding[];
    positiveNew: PlaytestFinding[];
  };
}

export interface PlaytestCompareResponse {
  from: PlaytestReportView;
  to: PlaytestReportView;
  diff: PlaytestDiffResult;
}

export function getPlaytestReport(id: string) {
  return request<PlaytestReportView>(`/playtests/${encodeURIComponent(id)}`);
}

export function claimPlaytestReport(id: string, claimToken: string, projectId?: string) {
  return request<PlaytestReportView>(`/playtests/${encodeURIComponent(id)}/claim`, "POST", {
    claim_token: claimToken,
    ...(projectId ? { project_id: projectId } : {}),
  });
}

export function listMyPlaytests(game?: string) {
  const qs = game ? `?game=${encodeURIComponent(game)}` : "";
  return request<{ items: OwnedPlaytestSummary[] }>(`/playtests/mine${qs}`);
}

export function comparePlaytestReports(idA: string, idB: string) {
  return request<PlaytestCompareResponse>(
    `/playtests/compare/${encodeURIComponent(idA)}/${encodeURIComponent(idB)}`,
  );
}

export function submitPlaytestFeedback(
  id: string,
  payload: {
    issue_key: string;
    vote: "accurate" | "false_positive" | "fixed";
    note?: string;
    opt_in_training?: boolean;
    claim_token?: string;
  },
) {
  return request<{ ok: true; feedback: FindingFeedbackRecord; trainingSignalRecorded: boolean }>(
    `/playtests/${encodeURIComponent(id)}/feedback`,
    "POST",
    payload,
  );
}

export function deletePlaytestReport(id: string) {
  return request<{ deleted: true }>(`/playtests/${encodeURIComponent(id)}`, "DELETE");
}
