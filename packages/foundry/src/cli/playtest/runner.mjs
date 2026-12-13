import { createHash } from "node:crypto";
import { createGameDriver } from "./driver.mjs";
import {
  DEFAULT_FOUNDRY_API_BASE,
  detectGitSha,
  generateReportId,
  PLAYTEST_MODE_BY_ID,
  PLAYTEST_SCHEMA_VERSION,
  PLAYTEST_TOOLS,
  readLastRun,
  saveLocalRun,
  validateManifest,
  validateReport,
} from "./schema.mjs";
import { streamChatCompletion } from "./stream-client.mjs";

function hashState(obs) {
  const minimal = {
    phase: obs?.phase ?? null,
    player: obs?.player ?? null,
    score_or_progress: obs?.score_or_progress ?? null,
    ui_text: obs?.ui_text ?? null,
  };
  return createHash("sha1").update(JSON.stringify(minimal)).digest("hex").slice(0, 12);
}

function extractNumericScore(obs) {
  const sp = obs?.score_or_progress;
  if (typeof sp === "number" && Number.isFinite(sp)) return sp;
  if (sp && typeof sp === "object") {
    for (const key of ["score", "points", "progress", "rooms_cleared", "floor", "level"]) {
      if (typeof sp[key] === "number" && Number.isFinite(sp[key])) return sp[key];
    }
  }
  return 0;
}

function sampleActionParams(actionDef, stepIdx) {
  const params = {};
  const schema = actionDef?.params;
  if (!schema || typeof schema !== "object") return params;
  for (const [key, spec] of Object.entries(schema)) {
    if (!spec || typeof spec !== "object") continue;
    if (spec.optional && stepIdx % 2 === 0) continue;
    if (Array.isArray(spec.enum) && spec.enum.length > 0) {
      params[key] = spec.enum[stepIdx % spec.enum.length];
    } else if (spec.type === "integer" || spec.type === "number") {
      const min = typeof spec.min === "number" ? spec.min : 0;
      const max = typeof spec.max === "number" ? spec.max : min + 3;
      const span = Math.max(1, max - min + 1);
      params[key] = min + (stepIdx % span);
    } else if (spec.type === "boolean") {
      params[key] = stepIdx % 2 === 0;
    } else if (spec.default !== undefined) {
      params[key] = spec.default;
    }
  }
  return params;
}

function pickBaselineAction(manifestActions, availableActions, stepIdx) {
  const availSet = Array.isArray(availableActions) && availableActions.length > 0 ? new Set(availableActions) : null;
  let candidates = manifestActions.filter(a => a.baseline_policy !== "ignore" && (!availSet || availSet.has(a.name)));
  if (candidates.length === 0) {
    candidates = manifestActions.filter(a => !availSet || availSet.has(a.name));
  }
  if (candidates.length === 0) candidates = manifestActions;

  // Prefer spam_safe on alternating turns to measure whether button-mashing beats strategic play
  const spamSafe = candidates.filter(a => a.baseline_policy === "spam_safe");
  const chosen =
    spamSafe.length > 0 && stepIdx % 2 === 0
      ? spamSafe[stepIdx % spamSafe.length]
      : candidates[stepIdx % candidates.length];

  return {
    action: chosen.name,
    params: sampleActionParams(chosen, stepIdx),
  };
}

function computeActionStats(actionCounts) {
  const entries = Object.entries(actionCounts);
  const total = entries.reduce((sum, [, c]) => sum + c, 0);
  if (total === 0) {
    return { topActionShare: null, entropy: 0 };
  }
  let top = entries[0];
  let entropy = 0;
  for (const item of entries) {
    if (item[1] > top[1]) top = item;
    const p = item[1] / total;
    if (p > 0) entropy -= p * Math.log2(p);
  }
  return {
    topActionShare: { action: top[0], share: Number((top[1] / total).toFixed(3)) },
    entropy: Number(entropy.toFixed(3)),
  };
}

export async function verifyGameBridge(manifest, { cwd = process.cwd(), driverFactory = createGameDriver, onLog } = {}) {
  const validation = validateManifest(manifest);
  if (!validation.ok) {
    return { ok: false, validation, handshake: null, observation: null, processTelemetry: null };
  }

  const startedAt = Date.now();
  const driver = driverFactory(manifest, { cwd, onLog });
  try {
    await driver.start();
    const handshake = await driver.handshake();
    const obsRes = await driver.observe("summary");
    return {
      ok: true,
      validation,
      handshake,
      observation: obsRes.observation,
      events: obsRes.events,
      processTelemetry: driver.getProcessTelemetry(),
      durationMs: Date.now() - startedAt,
    };
  } catch (err) {
    return {
      ok: false,
      validation,
      error: err instanceof Error ? err.message : String(err),
      handshake: null,
      observation: null,
      processTelemetry: driver.getProcessTelemetry(),
      durationMs: Date.now() - startedAt,
    };
  } finally {
    await driver.close();
  }
}

export async function runBaselinePass(driver, manifest, { onEvent = () => {} } = {}) {
  const runs = Math.max(1, Number(manifest.limits?.baseline_runs) || 2);
  const maxSteps = Math.min(40, Math.max(5, Number(manifest.limits?.max_steps_per_run) || 30));
  const stepMs = manifest.runtime?.mode === "step_realtime" ? 250 : null;

  let totalSteps = 0;
  let wins = 0;
  let deaths = 0;
  let softlocks = 0;
  let invalidActions = 0;
  let deadSteps = 0;
  const scores = [];
  const actionCounts = {};
  const errors = [];

  for (let r = 0; r < runs; r++) {
    onEvent({ type: "phase", phase: "baseline", message: `Baseline bot run ${r + 1}/${runs}` });
    let state;
    try {
      state = await driver.reset({ seed: 1000 + r, startAt: "gameplay" });
    } catch (err) {
      errors.push(`Baseline reset failed on run ${r + 1}: ${err instanceof Error ? err.message : String(err)}`);
      break;
    }

    let obs = state.observation || {};
    let prevHash = hashState(obs);
    let unchangedStreak = 0;
    let bestScore = extractNumericScore(obs);

    for (let step = 0; step < maxSteps; step++) {
      if (obs.phase === "victory") {
        wins++;
        break;
      }
      if (obs.phase === "game_over") {
        deaths++;
        break;
      }
      const picked = pickBaselineAction(manifest.actions, obs.available_actions, step + r);
      actionCounts[picked.action] = (actionCounts[picked.action] || 0) + 1;

      let res;
      try {
        res = await driver.act({ action: picked.action, params: picked.params, stepMs });
      } catch (err) {
        errors.push(`Baseline act("${picked.action}") failed at step ${step}: ${err instanceof Error ? err.message : String(err)}`);
        break;
      }

      totalSteps++;
      if (!res.ok) invalidActions++;
      obs = res.observation || {};
      const nextScore = extractNumericScore(obs);
      if (nextScore > bestScore) bestScore = nextScore;

      const nextHash = hashState(obs);
      if (nextHash === prevHash && (!res.events || res.events.length === 0)) {
        deadSteps++;
        unchangedStreak++;
      } else {
        unchangedStreak = 0;
      }
      prevHash = nextHash;

      if (unchangedStreak >= 12) {
        softlocks++;
        break;
      }
    }
    scores.push(bestScore);
  }

  const avgScore = scores.length > 0 ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2)) : 0;
  return {
    runs,
    totalSteps,
    wins,
    deaths,
    softlocks,
    invalidActions,
    deadSteps,
    avgScore,
    winRate: Number((wins / runs).toFixed(3)),
    invalidActionRate: totalSteps > 0 ? Number((invalidActions / totalSteps).toFixed(3)) : 0,
    deadTimePct: totalSteps > 0 ? Number((deadSteps / totalSteps).toFixed(3)) : 0,
    actionCounts,
    errors,
  };
}

function buildProcessFindings(processTelemetry, baseline) {
  const findings = [];
  if (processTelemetry.crashed) {
    findings.push({
      issue_key: "crash_or_error:unexpected_process_exit",
      kind: "crash_or_error",
      severity: "blocker",
      pass: "smoke",
      personas: ["baseline_bot"],
      title: "Game process exited unexpectedly during automated play",
      what_happened: `Process terminated with code=${processTelemetry.exitCode} signal=${processTelemetry.exitSignal || "none"}.`,
      why_it_hurts_fun: "Hard crashes terminate the play session immediately.",
      evidence: processTelemetry.stderrTail.slice(-3).map(line => ({
        run_id: "process",
        turn_or_tick: 0,
        elapsed_s: 0,
        excerpt: line,
      })),
      suggested_fix: "Inspect the captured stderr/exception trace and guard the failing code path.",
    });
  }
  if (processTelemetry.hangCount > 0) {
    findings.push({
      issue_key: "softlock_or_bug:rpc_freeze_timeout",
      kind: "softlock_or_bug",
      severity: "blocker",
      pass: "smoke",
      personas: ["baseline_bot"],
      title: `Game stopped responding ${processTelemetry.hangCount} time(s)`,
      what_happened: "The game bridge timed out waiting for a state/action reply.",
      why_it_hurts_fun: "Freezes or infinite loops make the build unplayable.",
      evidence: [],
      suggested_fix: "Check the main loop for blocking calls or deadlocks during action handling or reset.",
    });
  }
  if (processTelemetry.errorLines.length > 0) {
    findings.push({
      issue_key: "crash_or_error:runtime_stderr_errors",
      kind: "crash_or_error",
      severity: "high",
      pass: "smoke",
      personas: ["baseline_bot"],
      title: `Captured ${processTelemetry.errorLines.length} runtime error line(s) in logs`,
      what_happened: processTelemetry.errorLines[0].line,
      why_it_hurts_fun: "Unhandled runtime errors commonly cause broken mechanics or silent state corruption.",
      evidence: processTelemetry.errorLines.slice(0, 4).map(e => ({
        run_id: "process",
        turn_or_tick: 0,
        elapsed_s: 0,
        excerpt: `[${e.stream}] ${e.line}`,
      })),
      suggested_fix: "Resolve the logged runtime exceptions before shipping to human playtesters.",
    });
  }
  if (baseline.softlocks > 0) {
    findings.push({
      issue_key: "softlock_or_bug:state_stalled_no_progress",
      kind: "softlock_or_bug",
      severity: "high",
      pass: "baseline",
      personas: ["baseline_bot"],
      title: `State stalled with zero changes in ${baseline.softlocks}/${baseline.runs} baseline run(s)`,
      what_happened: "12+ consecutive legal actions produced identical player/UI state and zero events.",
      why_it_hurts_fun: "Players can get stuck in unresponsive menus, modals, or dead-end rooms.",
      evidence: [],
      suggested_fix: "Verify all menus/modals expose valid progression actions and cannot trap input.",
    });
  }
  if (baseline.invalidActionRate > 0.35 && baseline.totalSteps >= 5) {
    findings.push({
      issue_key: "softlock_or_bug:high_invalid_action_rate",
      kind: "softlock_or_bug",
      severity: "medium",
      pass: "baseline",
      personas: ["baseline_bot"],
      title: `High rejected action rate (${Math.round(baseline.invalidActionRate * 100)}%)`,
      what_happened: "Many declared actions returned ok=false even when listed as available.",
      why_it_hurts_fun: "Silent or frequent rejected inputs make controls feel broken or unresponsive.",
      evidence: [],
      suggested_fix: "Keep observation.available_actions synchronized with legal inputs in the current phase.",
    });
  }
  return findings;
}

function buildSystemPrompt({ manifest, modeSpec, passName, persona, intentMd }) {
  const blind = passName === "blind";
  const lines = [
    "You are Foundry Player 0, an honest, evidence-driven automated game playtester.",
    "You are NOT a cheerleader and NOT a replacement for human review. Your job is to play the real game through tools and surface concrete bugs, confusion, pacing drags, exploits, and fun signals.",
    "",
    `Game: ${manifest.game.title} (engine: ${manifest.game.engine}, genres: ${(manifest.game.genres || []).join(", ")})`,
    `Playtest Mode: ${modeSpec.label} (${modeSpec.id})`,
    `Current Pass: ${passName} | Persona: ${persona}`,
    "",
    "Rules:",
    "1. Actually play using `game_act`, `game_observe`, and `game_reset`. Do not guess mechanics you did not observe.",
    "2. Call `log_observation` immediately whenever you hit confusion, boredom, a difficulty spike, an exploit, a bug/softlock, or a genuine moment of delight.",
    "3. Never give polite filler or default 7/10 scores. Anchor every finding in observed turns, actions, and telemetry.",
    "4. Available manifest actions: " + JSON.stringify(manifest.actions.map(a => ({ name: a.name, description: a.description, params: a.params }))),
  ];

  if (blind) {
    lines.push(
      "",
      "BLIND PASS: The creator's design doc is intentionally withheld. Test whether a first-time player can figure out controls, goals, and UI feedback solely from what the game shows.",
    );
  } else if (intentMd && intentMd.trim()) {
    lines.push(
      "",
      "CREATOR INTENT (PLAYTEST.md) - compare intended experience vs. reality, and strictly respect any Known Incomplete ignore items:",
      intentMd.trim(),
    );
  }

  return lines.join("\n");
}

function safeParseJsonArgs(raw) {
  if (raw && typeof raw === "object") return raw;
  try {
    return JSON.parse(String(raw || "{}"));
  } catch {
    return {};
  }
}

export async function uploadEphemeralReport(
  report,
  { apiBaseUrl = DEFAULT_FOUNDRY_API_BASE, token = process.env.FOUNDRY_API_TOKEN || "", parentReportId = null } = {},
) {
  const base = String(apiBaseUrl || DEFAULT_FOUNDRY_API_BASE).replace(/\/+$/, "");
  const url = `${base}/api/playtests/ephemeral`;
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const payload = {
    report,
    ...(parentReportId ? { parent_report_id: parentReportId } : {}),
  };

  try {
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
    const text = await res.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: data?.error || data?.message || `HTTP ${res.status}: ${text.slice(0, 200)}`,
      };
    }
    return {
      ok: true,
      report_id: data?.report_id || report.meta?.report_id,
      view_url: data?.view_url || null,
      claim_url: data?.claim_url || null,
      claim_token: data?.claim_token || null,
      expires_at: data?.expires_at || null,
      diff_preview_url: data?.diff_preview_url || null,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function runPlaytestSession({
  dir = process.cwd(),
  manifest,
  intentMd = "",
  mode = "smoke",
  endpoint = "",
  model = "ergo-playtest",
  apiKey = "",
  apiBaseUrl = DEFAULT_FOUNDRY_API_BASE,
  token = process.env.FOUNDRY_API_TOKEN || "",
  upload = false,
  optInTraining = false,
  driverFactory = createGameDriver,
  streamFn = streamChatCompletion,
  onEvent = () => {},
  signal,
} = {}) {
  const modeSpec = PLAYTEST_MODE_BY_ID.get(mode);
  if (!modeSpec) {
    throw new Error(`Unknown playtest mode "${mode}". Choose one of: ${[...PLAYTEST_MODE_BY_ID.keys()].join(", ")}.`);
  }

  const validation = validateManifest(manifest);
  if (!validation.ok) {
    throw new Error(`Invalid foundry.playtest.json:\n- ${validation.errors.join("\n- ")}`);
  }

  if (modeSpec.requiresModel && !endpoint && streamFn === streamChatCompletion) {
    throw new Error(
      `Playtest mode "${mode}" requires a streaming model endpoint. Configure one with "/endpoint http://127.0.0.1:8000/v1" ` +
        `or FOUNDRY_PLAYTEST_ENDPOINT, or run "smoke" mode for local deterministic checks without a model.`,
    );
  }

  const prevRun = readLastRun(dir);
  const reportId = generateReportId();
  const gitSha = detectGitSha(dir);
  const startedAt = Date.now();
  const driver = driverFactory(manifest, {
    cwd: dir,
    onLog: log => onEvent({ type: "game_log", ...log }),
  });

  const stampedObservations = [];
  let modelSubmittedReport = null;

  const ergoStats = {
    runs: 0,
    totalSteps: 0,
    wins: 0,
    deaths: 0,
    softlocks: 0,
    invalidActions: 0,
    deadSteps: 0,
    actionCounts: {},
    scores: [],
  };

  try {
    onEvent({ type: "status", message: "Connecting to game adapter..." });
    await driver.start();
    const hs = await driver.handshake();
    onEvent({ type: "handshake", handshake: hs });

    const baseline = await runBaselinePass(driver, manifest, { onEvent });
    onEvent({ type: "baseline_complete", baseline });

    const passesRun = ["baseline"];
    const personasRun = [];

    if (!modeSpec.requiresModel) {
      passesRun.push("smoke");
    } else {
      const aiPasses = modeSpec.defaultPasses.filter(p => p !== "baseline");
      const maxStepsPerPass = Math.max(5, Number(manifest.limits?.max_steps_per_run) || 60);
      const stepMs = manifest.runtime?.mode === "step_realtime" ? 250 : null;
      const personaList =
        Array.isArray(manifest.personas) && manifest.personas.length > 0
          ? manifest.personas
          : ["impatient_newbie", "min_maxer", "core_genre_fan"];

      const conversationHistory = [];
      let currentRunIdx = 0;

      for (const [passIdx, passName] of aiPasses.entries()) {
        passesRun.push(passName);
        const persona =
          passName === "blind"
            ? personaList[0]
            : passName === "exploit"
              ? personaList.includes("min_maxer")
                ? "min_maxer"
                : personaList[Math.min(1, personaList.length - 1)]
              : personaList[passIdx % personaList.length];

        if (!personasRun.includes(persona)) personasRun.push(persona);

        currentRunIdx++;
        ergoStats.runs++;
        const runId = `run_${currentRunIdx}`;
        const resetRes = await driver.reset({
          seed: 2000 + currentRunIdx,
          startAt: passName === "blind" ? "title" : "gameplay",
        });

        let lastObs = resetRes.observation || {};
        let lastAction = "reset";
        let prevHash = hashState(lastObs);
        let unchangedStreak = 0;
        let runBestScore = extractNumericScore(lastObs);

        onEvent({ type: "phase", phase: passName, persona, runId, message: `Starting ${passName} pass (${persona})` });

        const messages = [
          { role: "system", content: buildSystemPrompt({ manifest, modeSpec, passName, persona, intentMd }) },
          {
            role: "user",
            content:
              `Run ${runId} started. Initial observation:\n${JSON.stringify(lastObs)}\n` +
              `Play up to ${maxStepsPerPass} steps using game_act/game_observe/log_observation. ` +
              (passIdx === aiPasses.length - 1
                ? "When finished playing, wait for the telemetry summary or call submit_playtest_report."
                : "Play this pass thoroughly, log observations as they happen, and summarize your experience briefly when done."),
          },
        ];

        for (let turn = 0; turn < maxStepsPerPass; turn++) {
          const reply = await streamFn({
            endpoint,
            model,
            apiKey,
            messages,
            tools: PLAYTEST_TOOLS,
            onReasoning: delta => onEvent({ type: "reasoning", delta }),
            onContent: delta => onEvent({ type: "content", delta }),
            onToolDelta: info => onEvent({ type: "tool_delta", ...info }),
            signal,
          });

          messages.push({
            role: "assistant",
            content: reply.content || null,
            ...(reply.toolCalls.length > 0 ? { tool_calls: reply.toolCalls } : {}),
          });

          if (!reply.toolCalls || reply.toolCalls.length === 0) {
            break;
          }

          let passEnded = false;
          for (const tc of reply.toolCalls) {
            const name = tc.function?.name;
            const args = safeParseJsonArgs(tc.function?.arguments);
            onEvent({ type: "tool_call", name, args, runId });

            let toolResult;
            if (name === "game_act") {
              const actName = String(args.action || "");
              lastAction = actName;
              ergoStats.actionCounts[actName] = (ergoStats.actionCounts[actName] || 0) + 1;
              try {
                const actRes = await driver.act({
                  action: actName,
                  params: args.params || {},
                  stepMs: args.step_ms ?? stepMs,
                });
                ergoStats.totalSteps++;
                if (!actRes.ok) ergoStats.invalidActions++;
                lastObs = actRes.observation || {};
                const score = extractNumericScore(lastObs);
                if (score > runBestScore) runBestScore = score;
                const nextHash = hashState(lastObs);
                if (nextHash === prevHash && (!actRes.events || actRes.events.length === 0)) {
                  ergoStats.deadSteps++;
                  unchangedStreak++;
                } else {
                  unchangedStreak = 0;
                }
                prevHash = nextHash;
                if (unchangedStreak >= 12) ergoStats.softlocks++;
                if (lastObs.phase === "victory") ergoStats.wins++;
                if (lastObs.phase === "game_over") ergoStats.deaths++;
                toolResult = actRes;
              } catch (err) {
                toolResult = { ok: false, error: err instanceof Error ? err.message : String(err) };
              }
            } else if (name === "game_observe") {
              try {
                const obsRes = await driver.observe(args.detail || "summary");
                lastObs = obsRes.observation || lastObs;
                toolResult = obsRes;
              } catch (err) {
                toolResult = { ok: false, error: err instanceof Error ? err.message : String(err) };
              }
            } else if (name === "game_reset") {
              try {
                const res = await driver.reset({ seed: args.seed ?? null, startAt: "gameplay" });
                lastObs = res.observation || {};
                lastAction = "reset";
                prevHash = hashState(lastObs);
                unchangedStreak = 0;
                toolResult = { ok: true, reason: args.reason, observation: lastObs };
              } catch (err) {
                toolResult = { ok: false, error: err instanceof Error ? err.message : String(err) };
              }
            } else if (name === "log_observation") {
              const stamped = {
                run_id: runId,
                pass: passName,
                persona,
                turn_or_tick: lastObs.turn_or_tick ?? ergoStats.totalSteps,
                elapsed_s: lastObs.elapsed_s ?? Number(((Date.now() - startedAt) / 1000).toFixed(1)),
                phase: lastObs.phase || "playing",
                last_action: lastAction,
                kind: args.kind || "confusion",
                severity: args.severity || "medium",
                summary: String(args.summary || "").trim(),
              };
              stampedObservations.push(stamped);
              onEvent({ type: "observation", observation: stamped });
              toolResult = { ok: true, stamped };
            } else if (name === "submit_playtest_report") {
              modelSubmittedReport = args;
              toolResult = { ok: true, accepted: true };
              passEnded = true;
            } else {
              toolResult = { ok: false, error: `Unknown tool: ${name}` };
            }

            messages.push({
              role: "tool",
              tool_call_id: tc.id || `call_${turn}`,
              name,
              content: JSON.stringify(toolResult),
            });
          }

          if (passEnded) break;
        }

        ergoStats.scores.push(runBestScore);
        conversationHistory.push({ passName, persona, runId, summary: messages[messages.length - 1]?.content || "" });
        if (modelSubmittedReport) break;
      }

      const processTelemetryNow = driver.getProcessTelemetry();
      const ergoAvgScore =
        ergoStats.scores.length > 0
          ? Number((ergoStats.scores.reduce((a, b) => a + b, 0) / ergoStats.scores.length).toFixed(2))
          : 0;
      const agencyRatio =
        baseline.avgScore > 0 ? Number((ergoAvgScore / baseline.avgScore).toFixed(2)) : ergoAvgScore > 0 ? 2.0 : 1.0;

      // Explicit synthesis turn if model hasn't already called submit_playtest_report
      if (!modelSubmittedReport) {
        onEvent({ type: "phase", phase: "synthesis", message: "Synthesizing Player 0 report from telemetry & observations" });
        const synthMessages = [
          {
            role: "system",
            content: buildSystemPrompt({
              manifest,
              modeSpec,
              passName: "synthesis",
              persona: personasRun.join(", ") || "player_0",
              intentMd,
            }),
          },
          {
            role: "user",
            content:
              "All play passes are complete. Call `submit_playtest_report` now using ONLY the verified telemetry, process errors, and harness-stamped observations below.\n\n" +
              JSON.stringify(
                {
                  baseline_summary: baseline,
                  ergo_summary: { ...ergoStats, avg_score: ergoAvgScore, agency_ratio: agencyRatio },
                  process_telemetry: {
                    crashed: processTelemetryNow.crashed,
                    exit_code: processTelemetryNow.exitCode,
                    hang_count: processTelemetryNow.hangCount,
                    error_lines: processTelemetryNow.errorLines.slice(0, 10),
                  },
                  stamped_observations: stampedObservations,
                  pass_summaries: conversationHistory,
                },
                null,
                2,
              ),
          },
        ];

        const synthReply = await streamFn({
          endpoint,
          model,
          apiKey,
          messages: synthMessages,
          tools: PLAYTEST_TOOLS.filter(t => t.function.name === "submit_playtest_report"),
          onReasoning: delta => onEvent({ type: "reasoning", delta }),
          onContent: delta => onEvent({ type: "content", delta }),
          onToolDelta: info => onEvent({ type: "tool_delta", ...info }),
          signal,
        });

        const subCall = synthReply.toolCalls?.find(tc => tc.function?.name === "submit_playtest_report");
        if (subCall) {
          modelSubmittedReport = safeParseJsonArgs(subCall.function.arguments);
        } else {
          throw new Error("Playtest model completed synthesis without calling submit_playtest_report.");
        }
      }
    }

    const processTelemetry = driver.getProcessTelemetry();
    const processFindings = buildProcessFindings(processTelemetry, baseline);
    const activeActionCounts = ergoStats.totalSteps > 0 ? ergoStats.actionCounts : baseline.actionCounts;
    const actionStats = computeActionStats(activeActionCounts);
    const ergoAvgScore =
      ergoStats.scores.length > 0
        ? Number((ergoStats.scores.reduce((a, b) => a + b, 0) / ergoStats.scores.length).toFixed(2))
        : 0;
    const agencyRatio =
      ergoStats.runs > 0
        ? baseline.avgScore > 0
          ? Number((ergoAvgScore / baseline.avgScore).toFixed(2))
          : ergoAvgScore > 0
            ? 2.0
            : 1.0
        : null;

    const mergedFindings = [...processFindings, ...(Array.isArray(modelSubmittedReport?.findings) ? modelSubmittedReport.findings : [])];

    const report = {
      schema_version: PLAYTEST_SCHEMA_VERSION,
      meta: {
        report_id: reportId,
        parent_report_id: prevRun?.report_id || null,
        created_at: new Date().toISOString(),
        duration_ms: Date.now() - startedAt,
        mode,
        model_version: modeSpec.requiresModel ? model : "deterministic-smoke",
        player_0_notice:
          "Automated Player 0 first-pass review. Designed to surface bugs, onboarding walls, and early loop friction before human testing on Foundry.",
        opt_in_training: !!optInTraining,
        game: {
          title: manifest.game.title,
          version: manifest.game.version || "0.1.0",
          git_sha: gitSha,
          engine: manifest.game.engine || "custom",
          genres: manifest.game.genres || [],
        },
        passes_run: passesRun,
        personas_run: personasRun,
      },
      verdict: modelSubmittedReport?.verdict || null,
      dimensions: modelSubmittedReport?.dimensions || {},
      telemetry_summary: {
        ergo_runs: ergoStats.runs,
        total_steps: ergoStats.totalSteps > 0 ? ergoStats.totalSteps : baseline.totalSteps,
        crash_count: processTelemetry.crashed ? 1 : 0,
        hang_count: processTelemetry.hangCount,
        stderr_error_count: processTelemetry.errorLines.length,
        softlock_count: ergoStats.softlocks + baseline.softlocks,
        invalid_action_rate:
          ergoStats.totalSteps > 0
            ? Number((ergoStats.invalidActions / ergoStats.totalSteps).toFixed(3))
            : baseline.invalidActionRate,
        dead_time_pct:
          ergoStats.totalSteps > 0
            ? Number((ergoStats.deadSteps / ergoStats.totalSteps).toFixed(3))
            : baseline.deadTimePct,
        top_action_share: actionStats.topActionShare,
        action_entropy: actionStats.entropy,
        baseline_comparison: {
          baseline_runs: baseline.runs,
          baseline_avg_score: baseline.avgScore,
          baseline_win_rate: baseline.winRate,
          ergo_avg_score: ergoStats.runs > 0 ? ergoAvgScore : null,
          ergo_win_rate: ergoStats.runs > 0 ? Number((ergoStats.wins / ergoStats.runs).toFixed(3)) : null,
          agency_ratio: agencyRatio,
        },
      },
      findings: mergedFindings,
      personas: Array.isArray(modelSubmittedReport?.personas) ? modelSubmittedReport.personas : [],
      top_actions_next: Array.isArray(modelSubmittedReport?.top_actions_next) ? modelSubmittedReport.top_actions_next.slice(0, 3) : [],
      timeline: stampedObservations.map(o => ({
        run_id: o.run_id,
        turn_or_tick: o.turn_or_tick,
        elapsed_s: o.elapsed_s,
        kind: o.kind,
        severity: o.severity,
        label: o.summary,
      })),
    };

    const reportCheck = validateReport(report);
    if (!reportCheck.ok) {
      throw new Error(`Generated report failed schema validation: ${reportCheck.errors.join("; ")}`);
    }

    let uploadMeta = null;
    if (upload) {
      onEvent({ type: "status", message: "Uploading 24h ephemeral report to Foundry..." });
      uploadMeta = await uploadEphemeralReport(report, {
        apiBaseUrl,
        token,
        parentReportId: prevRun?.report_id || null,
      });
    }

    const saved = saveLocalRun(dir, report, uploadMeta?.ok ? uploadMeta : null);
    onEvent({ type: "complete", report, saved, uploadMeta });
    return { ok: true, report, saved, uploadMeta };
  } finally {
    await driver.close();
  }
}

export function formatReportTerminalSummary(report, { reportPath = null, uploadMeta = null } = {}) {
  const lines = [
    `Foundry Player 0 Report (${report.meta.report_id}) | ${report.meta.game.title} [${report.meta.mode}]`,
    "Notice: Automated Player 0 pass (first-pass bug & fun signal scan, not a replacement for human review).",
    "",
  ];

  if (report.verdict) {
    const score = report.verdict.fun_score !== undefined && report.verdict.fun_score !== null ? `${report.verdict.fun_score}/10` : "n/a";
    lines.push(`Verdict:  ${report.verdict.fun_stage || "n/a"} | Fun Scale: ${score} | Play again: ${report.verdict.would_play_again || "n/a"}`);
    if (report.verdict.one_liner) lines.push(`Summary:  ${report.verdict.one_liner}`);
    if (report.verdict.strongest_hook) lines.push(`Hook:     ${report.verdict.strongest_hook}`);
    if (report.verdict.biggest_fun_killer) lines.push(`Drag:     ${report.verdict.biggest_fun_killer}`);
    lines.push("");
  } else {
    lines.push("Verdict:  Deterministic smoke/baseline pass (connect a playtest model endpoint for AI fun/onboarding review).");
    lines.push("");
  }

  const tel = report.telemetry_summary || {};
  lines.push(
    `Telemetry: steps=${tel.total_steps ?? 0} | crashes=${tel.crash_count ?? 0} | hangs=${tel.hang_count ?? 0} | ` +
      `stderr_errors=${tel.stderr_error_count ?? 0} | softlocks=${tel.softlock_count ?? 0} | dead_time=${Math.round((tel.dead_time_pct || 0) * 100)}%`,
  );
  if (tel.baseline_comparison?.agency_ratio !== null && tel.baseline_comparison?.agency_ratio !== undefined) {
    lines.push(
      `Agency:    Ergo avg score ${tel.baseline_comparison.ergo_avg_score} vs baseline bot ${tel.baseline_comparison.baseline_avg_score} (ratio ${tel.baseline_comparison.agency_ratio}x)`,
    );
  }

  lines.push("");
  lines.push(`Findings (${report.findings.length}):`);
  if (report.findings.length === 0) {
    lines.push("  None flagged in this pass.");
  } else {
    for (const f of report.findings.slice(0, 8)) {
      lines.push(`  [${f.severity || "medium"}] ${f.title || f.issue_key} (${f.issue_key})`);
      if (f.suggested_fix) lines.push(`      Fix: ${f.suggested_fix}`);
    }
  }

  if (report.top_actions_next?.length > 0) {
    lines.push("");
    lines.push("Top next actions:");
    for (const a of report.top_actions_next) {
      lines.push(`  ${a.priority || "-"}. ${a.title}`);
    }
  }

  if (reportPath) {
    lines.push("");
    lines.push(`Saved locally: ${reportPath}`);
  }
  if (uploadMeta) {
    if (uploadMeta.ok && uploadMeta.view_url) {
      lines.push(`Foundry 24h report: ${uploadMeta.view_url}${uploadMeta.expires_at ? ` (expires ${uploadMeta.expires_at})` : ""}`);
      if (uploadMeta.claim_url) {
        lines.push(`Claim & save permanently: ${uploadMeta.claim_url}`);
      }
      if (uploadMeta.diff_preview_url) {
        lines.push(`Run-to-run diff preview: ${uploadMeta.diff_preview_url}`);
      }
    } else if (!uploadMeta.ok) {
      lines.push(`Foundry upload skipped/failed: ${uploadMeta.error} (local report preserved).`);
    }
  }

  return lines.join("\n");
}
