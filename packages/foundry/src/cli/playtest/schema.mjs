import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

export const PLAYTEST_SCHEMA_VERSION = "1.0";
export const PLAYTEST_PROTOCOL_VERSION = "1.0";
export const MANIFEST_FILENAME = "foundry.playtest.json";
export const INTENT_FILENAME = "PLAYTEST.md";
export const LOCAL_STATE_DIR = ".foundry";
export const DEFAULT_FOUNDRY_API_BASE = "https://api.joinfoundry.xyz";

export const PLAYTEST_MODES = Object.freeze([
  Object.freeze({
    id: "smoke",
    label: "Bug & Crash Smoke Test",
    description: "Deterministic build launch, crash/hang/stderr capture & baseline action sweep (no model required)",
    requiresModel: false,
    defaultPasses: ["baseline", "smoke"],
  }),
  Object.freeze({
    id: "blind",
    label: "First-60s Blind Onboarding",
    description: "Withholds PLAYTEST.md to test first-time player clarity, menus & onboarding friction",
    requiresModel: true,
    defaultPasses: ["baseline", "blind"],
  }),
  Object.freeze({
    id: "fun",
    label: "Is It Fun? Core Loop",
    description: "Informed Player 0 pass evaluating core loop hook, pacing, agency & intent vs. reality",
    requiresModel: true,
    defaultPasses: ["baseline", "informed"],
  }),
  Object.freeze({
    id: "exploit",
    label: "Exploit & Balance Stress Test",
    description: "Hunts dominant spam strategies, broken economies, softlocks & difficulty cliffs",
    requiresModel: true,
    defaultPasses: ["baseline", "exploit"],
  }),
  Object.freeze({
    id: "full",
    label: "Full Player 0 Pass",
    description: "Runs baseline bot + blind onboarding + informed fun pass + exploit sweep",
    requiresModel: true,
    defaultPasses: ["baseline", "blind", "informed", "exploit"],
  }),
]);

export const PLAYTEST_MODE_BY_ID = new Map(PLAYTEST_MODES.map(m => [m.id, m]));
export const PLAYTEST_ENGINES = Object.freeze([
  "godot",
  "unity",
  "unreal",
  "gamemaker",
  "bevy",
  "sdl",
  "pygame",
  "web",
  "custom",
]);
export const PLAYTEST_TRANSPORTS = Object.freeze(["ws_server", "ws", "http", "tcp", "stdio"]);
export const RUNTIME_MODES = Object.freeze(["turn_based", "step_realtime", "realtime_macro"]);
export const DRIVER_TYPES = Object.freeze(["adapter", "blackbox"]);
export const FUN_STAGES = Object.freeze(["broken_loop", "functional_not_fun", "promising_rough", "genuinely_fun"]);
export const WOULD_PLAY_AGAIN = Object.freeze(["no", "maybe_after_fixes", "yes"]);
export const DIMENSION_RATINGS = Object.freeze(["poor", "mixed", "solid", "strong"]);
export const FINDING_KINDS = Object.freeze([
  "crash_or_error",
  "softlock_or_bug",
  "confusion",
  "boredom",
  "difficulty_spike",
  "exploit",
  "low_agency",
  "intent_mismatch",
  "delight",
]);
export const FINDING_SEVERITIES = Object.freeze(["blocker", "high", "medium", "low", "positive"]);
export const DEFAULT_PERSONAS = Object.freeze(["impatient_newbie", "min_maxer", "core_genre_fan"]);

/**
 * Native tool definitions shared between the local CLI runner and Ergo Playtester QLoRA training.
 */
export const PLAYTEST_TOOLS = Object.freeze([
  {
    type: "function",
    function: {
      name: "game_act",
      description: "Execute one legal game action and receive the updated Observation and gameplay events.",
      parameters: {
        type: "object",
        properties: {
          action: { type: "string", description: "Action name from manifest.actions or observation.available_actions." },
          params: { type: "object", description: "Parameters matching the action schema." },
          step_ms: { type: "integer", description: "Optional simulation advance in ms (step_realtime mode only)." },
        },
        required: ["action"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "game_observe",
      description: "Inspect the current game state without advancing a turn or executing an action.",
      parameters: {
        type: "object",
        properties: {
          detail: { type: "string", enum: ["summary", "full"] },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "game_reset",
      description: "Start a new playtest run after win, loss, softlock, rage-quit, or to test another strategy.",
      parameters: {
        type: "object",
        properties: {
          reason: {
            type: "string",
            enum: ["completed", "died", "softlock", "rage_quit", "test_new_strategy"],
          },
          seed: { type: "integer" },
        },
        required: ["reason"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "log_observation",
      description:
        "Stamp a real-time think-aloud playtest observation right as it happens. The harness automatically attaches the verified run_id, turn_or_tick, elapsed_s, phase, and last_action.",
      parameters: {
        type: "object",
        properties: {
          kind: { type: "string", enum: [...FINDING_KINDS] },
          severity: { type: "string", enum: [...FINDING_SEVERITIES] },
          summary: {
            type: "string",
            description: "Concrete 1-2 sentence description of what just happened and how it felt.",
          },
        },
        required: ["kind", "severity", "summary"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "submit_playtest_report",
      description:
        "Submit the final Player 0 structured PlaytestReport v1.0 payload after all runs and baseline telemetry review are complete.",
      parameters: {
        type: "object",
        properties: {
          verdict: {
            type: "object",
            properties: {
              fun_score: { type: "number", minimum: 1, maximum: 10 },
              fun_stage: { type: "string", enum: [...FUN_STAGES] },
              would_play_again: { type: "string", enum: [...WOULD_PLAY_AGAIN] },
              one_liner: { type: "string" },
              strongest_hook: { type: "string" },
              biggest_fun_killer: { type: "string" },
            },
            required: ["fun_score", "fun_stage", "would_play_again", "one_liner", "strongest_hook", "biggest_fun_killer"],
          },
          dimensions: { type: "object" },
          findings: { type: "array", items: { type: "object" } },
          personas: { type: "array", items: { type: "object" } },
          top_actions_next: { type: "array", items: { type: "object" } },
        },
        required: ["verdict", "dimensions", "findings", "personas", "top_actions_next"],
      },
    },
  },
]);

export function generateReportId() {
  return `pt_${randomBytes(9).toString("base64url")}`;
}

export function detectGitSha(dir = process.cwd()) {
  try {
    const out = execFileSync("git", ["-C", resolve(dir), "rev-parse", "--short", "HEAD"], {
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 2000,
    });
    const sha = out.toString("utf8").trim();
    return sha || null;
  } catch {
    return null;
  }
}

export function createDefaultManifest(overrides = {}) {
  const title = String(overrides.title || basename(resolve(overrides.dir || process.cwd())) || "My Game").trim();
  const engine = PLAYTEST_ENGINES.includes(overrides.engine) ? overrides.engine : "custom";
  const transport = PLAYTEST_TRANSPORTS.includes(overrides.transport) ? overrides.transport : "ws_server";
  const mode = RUNTIME_MODES.includes(overrides.runtimeMode) ? overrides.runtimeMode : "step_realtime";
  const driver = DRIVER_TYPES.includes(overrides.driver) ? overrides.driver : "adapter";

  const manifest = {
    $schema: "https://joinfoundry.xyz/schemas/playtest-manifest-v1.json",
    schema_version: PLAYTEST_SCHEMA_VERSION,
    game: {
      title,
      version: String(overrides.version || "0.1.0"),
      engine,
      genres: Array.isArray(overrides.genres) && overrides.genres.length > 0 ? overrides.genres : ["action"],
      perspective: String(overrides.perspective || "2d_topdown"),
    },
    runtime: {
      driver,
      mode,
      transport,
      endpoint: overrides.endpoint || (transport === "ws_server" ? "ws://127.0.0.1:0" : "ws://127.0.0.1:47100"),
      build_path: overrides.buildPath || "",
      launch_cmd: overrides.launchCmd || "",
      launch_args: Array.isArray(overrides.launchArgs) ? overrides.launchArgs : [],
      ready_timeout_ms: Number(overrides.readyTimeoutMs) || 15000,
      rpc_timeout_ms: Number(overrides.rpcTimeoutMs) || 10000,
      deterministic_seeds: overrides.deterministicSeeds !== false,
    },
    actions:
      Array.isArray(overrides.actions) && overrides.actions.length > 0
        ? overrides.actions
        : [
            {
              name: "move",
              description: "Move in a direction",
              params: { direction: { type: "string", enum: ["up", "down", "left", "right"] } },
              baseline_policy: "explore",
            },
            {
              name: "primary",
              description: "Primary action or attack",
              params: {},
              baseline_policy: "spam_safe",
            },
            {
              name: "interact",
              description: "Interact or confirm highlighted menu option",
              params: {},
              baseline_policy: "explore",
            },
          ],
    limits: {
      max_state_bytes: 16384,
      blind_runs: 1,
      informed_runs: 2,
      baseline_runs: 3,
      max_steps_per_run: 80,
      max_run_seconds: 180,
    },
    personas: [...DEFAULT_PERSONAS],
    intent_file: INTENT_FILENAME,
  };

  return manifest;
}

export function createDefaultIntentMarkdown(title = "My Game", overrides = {}) {
  const fantasy =
    overrides.fantasy ||
    "Describe the core feeling you want players to experience (e.g. tense scarce-resource tactics, fast arcade flow, cozy discovery).";
  const coreLoop =
    overrides.coreLoop ||
    "Describe what the player does minute-to-minute and which decisions are supposed to matter.";
  const audience =
    overrides.audience ||
    "Who is this game for, and what reference games should it feel closest to?";
  const knownIncomplete =
    overrides.knownIncomplete ||
    "- Placeholder visuals or missing audio\n- Only early levels/content implemented so far";
  const questions =
    overrides.questions ||
    "1. Where did you get confused in the first 60 seconds?\n2. Did any strategy feel trivially dominant or boring?";

  return `# Playtest Intent: ${title}

<!-- Withheld during Blind Onboarding pass; provided during Informed Fun & Exploit passes. -->

## Core Fantasy & Vibe
${fantasy}

## Intended Core Loop
${coreLoop}

## Target Audience
${audience}

## Known Incomplete (Do Not Flag)
${knownIncomplete}

## Specific Creator Questions
${questions}
`;
}

export function validateManifest(manifest) {
  const errors = [];
  const warnings = [];

  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    return { ok: false, errors: ["Manifest must be a JSON object."], warnings };
  }

  if (manifest.schema_version !== PLAYTEST_SCHEMA_VERSION) {
    errors.push(`manifest.schema_version must be "${PLAYTEST_SCHEMA_VERSION}".`);
  }

  if (!manifest.game || typeof manifest.game !== "object") {
    errors.push("manifest.game object is required.");
  } else {
    if (!manifest.game.title || typeof manifest.game.title !== "string" || !manifest.game.title.trim()) {
      errors.push("manifest.game.title must be a non-empty string.");
    }
    if (manifest.game.engine && !PLAYTEST_ENGINES.includes(manifest.game.engine)) {
      warnings.push(`manifest.game.engine "${manifest.game.engine}" is non-standard (expected one of: ${PLAYTEST_ENGINES.join(", ")}).`);
    }
  }

  if (!manifest.runtime || typeof manifest.runtime !== "object") {
    errors.push("manifest.runtime object is required.");
  } else {
    const driver = manifest.runtime.driver || "adapter";
    if (!DRIVER_TYPES.includes(driver)) {
      errors.push(`manifest.runtime.driver must be one of: ${DRIVER_TYPES.join(", ")}.`);
    }
    if (!RUNTIME_MODES.includes(manifest.runtime.mode)) {
      errors.push(`manifest.runtime.mode must be one of: ${RUNTIME_MODES.join(", ")}.`);
    }
    if (!PLAYTEST_TRANSPORTS.includes(manifest.runtime.transport)) {
      errors.push(`manifest.runtime.transport must be one of: ${PLAYTEST_TRANSPORTS.join(", ")}.`);
    }
    if (["ws", "http", "tcp"].includes(manifest.runtime.transport) && !manifest.runtime.endpoint) {
      errors.push(`manifest.runtime.endpoint is required for transport "${manifest.runtime.transport}".`);
    }
    if (manifest.runtime.transport === "stdio" && !manifest.runtime.build_path && !manifest.runtime.launch_cmd) {
      errors.push('manifest.runtime.build_path or launch_cmd is required for transport "stdio".');
    }
    if (!manifest.runtime.build_path && !manifest.runtime.launch_cmd && manifest.runtime.transport === "ws_server") {
      warnings.push("No build_path or launch_cmd set; harness will wait for an external game instance to connect.");
    }
  }

  if (!Array.isArray(manifest.actions) || manifest.actions.length === 0) {
    errors.push("manifest.actions must declare at least one action.");
  } else {
    const seen = new Set();
    for (const [idx, act] of manifest.actions.entries()) {
      if (!act || typeof act !== "object" || typeof act.name !== "string" || !act.name.trim()) {
        errors.push(`manifest.actions[${idx}].name must be a non-empty string.`);
        continue;
      }
      if (seen.has(act.name)) {
        errors.push(`Duplicate action name "${act.name}" in manifest.actions.`);
      }
      seen.add(act.name);
    }
  }

  if (manifest.limits && typeof manifest.limits === "object") {
    if (manifest.limits.max_steps_per_run !== undefined && !(Number(manifest.limits.max_steps_per_run) >= 1)) {
      errors.push("manifest.limits.max_steps_per_run must be >= 1.");
    }
    if (manifest.limits.max_state_bytes !== undefined && !(Number(manifest.limits.max_state_bytes) >= 512)) {
      errors.push("manifest.limits.max_state_bytes must be >= 512.");
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}

export function validateReport(report) {
  const errors = [];
  const warnings = [];

  if (!report || typeof report !== "object" || Array.isArray(report)) {
    return { ok: false, errors: ["Report must be a JSON object."], warnings };
  }
  if (report.schema_version !== PLAYTEST_SCHEMA_VERSION) {
    errors.push(`report.schema_version must be "${PLAYTEST_SCHEMA_VERSION}".`);
  }
  if (!report.meta || typeof report.meta !== "object") {
    errors.push("report.meta is required.");
  } else {
    if (!report.meta.report_id) errors.push("report.meta.report_id is required.");
    if (!report.meta.game?.title) errors.push("report.meta.game.title is required.");
    if (!Array.isArray(report.meta.passes_run) || report.meta.passes_run.length === 0) {
      errors.push("report.meta.passes_run must be a non-empty array.");
    }
  }

  if (!report.telemetry_summary || typeof report.telemetry_summary !== "object") {
    errors.push("report.telemetry_summary is required.");
  }

  if (report.verdict !== null && report.verdict !== undefined) {
    if (typeof report.verdict !== "object") {
      errors.push("report.verdict must be an object or null.");
    } else {
      if (
        report.verdict.fun_score !== null &&
        report.verdict.fun_score !== undefined &&
        (typeof report.verdict.fun_score !== "number" || report.verdict.fun_score < 1 || report.verdict.fun_score > 10)
      ) {
        errors.push("report.verdict.fun_score must be a number between 1 and 10.");
      }
      if (report.verdict.fun_stage && !FUN_STAGES.includes(report.verdict.fun_stage)) {
        errors.push(`report.verdict.fun_stage must be one of: ${FUN_STAGES.join(", ")}.`);
      }
      if (report.verdict.would_play_again && !WOULD_PLAY_AGAIN.includes(report.verdict.would_play_again)) {
        errors.push(`report.verdict.would_play_again must be one of: ${WOULD_PLAY_AGAIN.join(", ")}.`);
      }
    }
  }

  if (report.dimensions && typeof report.dimensions === "object") {
    for (const [key, val] of Object.entries(report.dimensions)) {
      if (val && val.rating && !DIMENSION_RATINGS.includes(val.rating)) {
        errors.push(`report.dimensions.${key}.rating must be one of: ${DIMENSION_RATINGS.join(", ")}.`);
      }
    }
  }

  if (!Array.isArray(report.findings)) {
    errors.push("report.findings must be an array.");
  } else {
    for (const [idx, f] of report.findings.entries()) {
      if (!f || typeof f !== "object") {
        errors.push(`report.findings[${idx}] must be an object.`);
        continue;
      }
      if (!f.issue_key || typeof f.issue_key !== "string") {
        errors.push(`report.findings[${idx}].issue_key is required for cross-run diffs.`);
      }
      if (f.kind && !FINDING_KINDS.includes(f.kind)) {
        warnings.push(`report.findings[${idx}].kind "${f.kind}" is non-standard.`);
      }
      if (f.severity && !FINDING_SEVERITIES.includes(f.severity)) {
        errors.push(`report.findings[${idx}].severity must be one of: ${FINDING_SEVERITIES.join(", ")}.`);
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}

export function loadPlaytestProject(dir = process.cwd()) {
  const root = resolve(dir);
  const manifestPath = join(root, MANIFEST_FILENAME);
  if (!existsSync(manifestPath)) {
    return { exists: false, root, manifestPath, manifest: null, intentPath: join(root, INTENT_FILENAME), intentMd: "" };
  }
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid JSON in ${manifestPath}: ${msg}`);
  }
  const intentName = manifest.intent_file || INTENT_FILENAME;
  const intentPath = resolve(root, intentName);
  const intentMd = existsSync(intentPath) ? readFileSync(intentPath, "utf8") : "";
  return { exists: true, root, manifestPath, manifest, intentPath, intentMd };
}

export function savePlaytestProject(dir, manifest, intentMd) {
  const root = resolve(dir);
  mkdirSync(root, { recursive: true });
  const manifestPath = join(root, MANIFEST_FILENAME);
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  let intentPath = null;
  if (typeof intentMd === "string") {
    intentPath = resolve(root, manifest.intent_file || INTENT_FILENAME);
    mkdirSync(resolve(intentPath, ".."), { recursive: true });
    writeFileSync(intentPath, intentMd.endsWith("\n") ? intentMd : `${intentMd}\n`, "utf8");
  }
  return { manifestPath, intentPath };
}

export function getLocalStateDir(dir = process.cwd()) {
  return join(resolve(dir), LOCAL_STATE_DIR);
}

export function loadLocalConfig(dir = process.cwd()) {
  const filePath = join(getLocalStateDir(dir), "playtest.local.json");
  if (!existsSync(filePath)) {
    return {
      endpoint: process.env.FOUNDRY_PLAYTEST_ENDPOINT || "",
      model: process.env.FOUNDRY_PLAYTEST_MODEL || "ergo-playtest",
      apiBaseUrl: process.env.FOUNDRY_API_BASE_URL || DEFAULT_FOUNDRY_API_BASE,
      optInTraining: false,
    };
  }
  try {
    const parsed = JSON.parse(readFileSync(filePath, "utf8"));
    return {
      endpoint: parsed.endpoint || process.env.FOUNDRY_PLAYTEST_ENDPOINT || "",
      model: parsed.model || process.env.FOUNDRY_PLAYTEST_MODEL || "ergo-playtest",
      apiBaseUrl: parsed.apiBaseUrl || process.env.FOUNDRY_API_BASE_URL || DEFAULT_FOUNDRY_API_BASE,
      optInTraining: !!parsed.optInTraining,
    };
  } catch {
    return {
      endpoint: process.env.FOUNDRY_PLAYTEST_ENDPOINT || "",
      model: process.env.FOUNDRY_PLAYTEST_MODEL || "ergo-playtest",
      apiBaseUrl: process.env.FOUNDRY_API_BASE_URL || DEFAULT_FOUNDRY_API_BASE,
      optInTraining: false,
    };
  }
}

export function saveLocalConfig(dir, patch) {
  const stateDir = getLocalStateDir(dir);
  mkdirSync(stateDir, { recursive: true });
  const current = loadLocalConfig(dir);
  const next = {
    endpoint: patch.endpoint !== undefined ? String(patch.endpoint).trim() : current.endpoint,
    model: patch.model !== undefined ? String(patch.model).trim() : current.model,
    apiBaseUrl: patch.apiBaseUrl !== undefined ? String(patch.apiBaseUrl).trim() : current.apiBaseUrl,
    optInTraining: patch.optInTraining !== undefined ? !!patch.optInTraining : current.optInTraining,
  };
  const filePath = join(stateDir, "playtest.local.json");
  writeFileSync(filePath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  return { filePath, config: next };
}

export function readLastRun(dir = process.cwd()) {
  const p = join(getLocalStateDir(dir), "last-run.json");
  if (!existsSync(p)) return null;
  try {
    return JSON.parse(readFileSync(p, "utf8"));
  } catch {
    return null;
  }
}

export function readClaims(dir = process.cwd()) {
  const p = join(getLocalStateDir(dir), "claims.json");
  if (!existsSync(p)) return {};
  try {
    const parsed = JSON.parse(readFileSync(p, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLocalRun(dir, report, uploadMeta = null) {
  const stateDir = getLocalStateDir(dir);
  const runsDir = join(stateDir, "playtests");
  mkdirSync(runsDir, { recursive: true });

  const reportId = report.meta?.report_id || generateReportId();
  const reportPath = join(runsDir, `${reportId}.json`);
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");

  const lastRunPath = join(stateDir, "last-run.json");
  writeFileSync(
    lastRunPath,
    `${JSON.stringify(
      {
        report_id: reportId,
        report_path: reportPath,
        created_at: report.meta?.created_at || new Date().toISOString(),
        git_sha: report.meta?.game?.git_sha || null,
        mode: report.meta?.mode || null,
        view_url: uploadMeta?.view_url || null,
        expires_at: uploadMeta?.expires_at || null,
      },
      null,
      2,
    )}\n`,
    "utf8",
  );

  if (uploadMeta?.claim_token) {
    const claims = readClaims(dir);
    claims[reportId] = {
      claim_token: uploadMeta.claim_token,
      claim_url: uploadMeta.claim_url || null,
      view_url: uploadMeta.view_url || null,
      expires_at: uploadMeta.expires_at || null,
      saved_at: new Date().toISOString(),
    };
    writeFileSync(join(stateDir, "claims.json"), `${JSON.stringify(claims, null, 2)}\n`, "utf8");
  }

  return { reportId, reportPath, lastRunPath };
}

export function listLocalRuns(dir = process.cwd()) {
  const runsDir = join(getLocalStateDir(dir), "playtests");
  if (!existsSync(runsDir)) return [];
  const entries = readdirSync(runsDir).filter(f => f.endsWith(".json"));
  const items = [];
  for (const name of entries) {
    const full = join(runsDir, name);
    try {
      const r = JSON.parse(readFileSync(full, "utf8"));
      items.push({
        report_id: r.meta?.report_id || name.replace(/\.json$/, ""),
        created_at: r.meta?.created_at || "",
        mode: r.meta?.mode || "unknown",
        git_sha: r.meta?.game?.git_sha || null,
        fun_score: r.verdict?.fun_score ?? null,
        fun_stage: r.verdict?.fun_stage || null,
        findings_count: Array.isArray(r.findings) ? r.findings.length : 0,
        path: full,
      });
    } catch {
      // skip corrupt file
    }
  }
  items.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  return items;
}

export function loadLocalRun(dir, idOrPath) {
  if (!idOrPath) throw new Error("Provide a report ID or file path.");
  const direct = resolve(dir, idOrPath);
  if (existsSync(direct)) {
    return JSON.parse(readFileSync(direct, "utf8"));
  }
  const byId = join(getLocalStateDir(dir), "playtests", idOrPath.endsWith(".json") ? idOrPath : `${idOrPath}.json`);
  if (existsSync(byId)) {
    return JSON.parse(readFileSync(byId, "utf8"));
  }
  throw new Error(`Playtest report not found: ${idOrPath}`);
}

export function diffReports(reportA, reportB) {
  const issuesA = new Map();
  const issuesB = new Map();
  for (const f of reportA.findings || []) {
    if (f?.issue_key) issuesA.set(f.issue_key, f);
  }
  for (const f of reportB.findings || []) {
    if (f?.issue_key) issuesB.set(f.issue_key, f);
  }

  const resolved = [];
  const persisting = [];
  const regressions = [];
  const positiveNew = [];

  for (const [key, item] of issuesA.entries()) {
    if (!issuesB.has(key)) {
      if (item.severity !== "positive") resolved.push(item);
    } else {
      persisting.push({ before: item, after: issuesB.get(key) });
    }
  }
  for (const [key, item] of issuesB.entries()) {
    if (!issuesA.has(key)) {
      if (item.severity === "positive") positiveNew.push(item);
      else regressions.push(item);
    }
  }

  const telA = reportA.telemetry_summary || {};
  const telB = reportB.telemetry_summary || {};
  const deltaNum = (a, b) => (typeof a === "number" && typeof b === "number" ? Number((b - a).toFixed(3)) : null);

  const dimensionChanges = {};
  const dimKeys = new Set([...Object.keys(reportA.dimensions || {}), ...Object.keys(reportB.dimensions || {})]);
  for (const k of dimKeys) {
    const before = reportA.dimensions?.[k]?.rating || null;
    const after = reportB.dimensions?.[k]?.rating || null;
    if (before !== after) {
      dimensionChanges[k] = { before, after };
    }
  }

  return {
    schema_version: PLAYTEST_SCHEMA_VERSION,
    from: {
      report_id: reportA.meta?.report_id || "A",
      git_sha: reportA.meta?.game?.git_sha || null,
      created_at: reportA.meta?.created_at || null,
    },
    to: {
      report_id: reportB.meta?.report_id || "B",
      git_sha: reportB.meta?.game?.git_sha || null,
      created_at: reportB.meta?.created_at || null,
    },
    verdict: {
      fun_score_before: reportA.verdict?.fun_score ?? null,
      fun_score_after: reportB.verdict?.fun_score ?? null,
      fun_score_delta: deltaNum(reportA.verdict?.fun_score, reportB.verdict?.fun_score),
      fun_stage_before: reportA.verdict?.fun_stage || null,
      fun_stage_after: reportB.verdict?.fun_stage || null,
    },
    dimensions: dimensionChanges,
    telemetry: {
      crash_count_delta: deltaNum(telA.crash_count ?? 0, telB.crash_count ?? 0),
      softlock_count_delta: deltaNum(telA.softlock_count ?? 0, telB.softlock_count ?? 0),
      dead_time_pct_delta: deltaNum(telA.dead_time_pct, telB.dead_time_pct),
      invalid_action_rate_delta: deltaNum(telA.invalid_action_rate, telB.invalid_action_rate),
      agency_ratio_delta: deltaNum(
        telA.baseline_comparison?.agency_ratio,
        telB.baseline_comparison?.agency_ratio,
      ),
    },
    findings: {
      resolved,
      persisting,
      regressions,
      positiveNew,
    },
  };
}

export function formatDiffSummary(diff) {
  const lines = [
    `Playtest Diff: ${diff.from.report_id}${diff.from.git_sha ? ` (${diff.from.git_sha})` : ""} -> ${diff.to.report_id}${diff.to.git_sha ? ` (${diff.to.git_sha})` : ""}`,
    "",
  ];
  if (diff.verdict.fun_score_before !== null || diff.verdict.fun_score_after !== null) {
    const deltaStr =
      diff.verdict.fun_score_delta !== null
        ? ` (${diff.verdict.fun_score_delta >= 0 ? "+" : ""}${diff.verdict.fun_score_delta})`
        : "";
    lines.push(`Fun Score: ${diff.verdict.fun_score_before ?? "n/a"} -> ${diff.verdict.fun_score_after ?? "n/a"}${deltaStr}`);
  }
  if (diff.verdict.fun_stage_before || diff.verdict.fun_stage_after) {
    lines.push(`Fun Stage: ${diff.verdict.fun_stage_before || "n/a"} -> ${diff.verdict.fun_stage_after || "n/a"}`);
  }

  const dimEntries = Object.entries(diff.dimensions);
  if (dimEntries.length > 0) {
    lines.push("Dimension shifts:");
    for (const [k, v] of dimEntries) {
      lines.push(`  - ${k}: ${v.before || "n/a"} -> ${v.after || "n/a"}`);
    }
  }

  lines.push(
    `Findings: ${diff.findings.resolved.length} resolved | ${diff.findings.persisting.length} persisting | ${diff.findings.regressions.length} new`,
  );
  if (diff.findings.resolved.length > 0) {
    lines.push("Resolved:");
    for (const f of diff.findings.resolved) lines.push(`  [fixed] ${f.issue_key}: ${f.title || f.summary || ""}`);
  }
  if (diff.findings.regressions.length > 0) {
    lines.push("New issues / regressions:");
    for (const f of diff.findings.regressions) lines.push(`  [new]   ${f.issue_key} (${f.severity || "medium"}): ${f.title || f.summary || ""}`);
  }
  if (diff.findings.persisting.length > 0) {
    lines.push("Still present:");
    for (const p of diff.findings.persisting) lines.push(`  [open]  ${p.after.issue_key} (${p.after.severity || "medium"}): ${p.after.title || p.after.summary || ""}`);
  }

  return lines.join("\n");
}
