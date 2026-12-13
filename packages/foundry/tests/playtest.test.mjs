import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { PassThrough } from "node:stream";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { installPlaytestAdapter, PLAYTEST_ADAPTERS } from "../src/cli/playtest/adapters.mjs";
import { detectPlaytestProject } from "../src/cli/playtest/detect.mjs";
import { createGameDriver } from "../src/cli/playtest/driver.mjs";
import { runPlaytestSession, verifyGameBridge } from "../src/cli/playtest/runner.mjs";
import {
  createDefaultIntentMarkdown,
  createDefaultManifest,
  diffReports,
  formatDiffSummary,
  listLocalRuns,
  loadLocalConfig,
  loadPlaytestProject,
  PLAYTEST_TOOLS,
  readClaims,
  readLastRun,
  savePlaytestProject,
  validateManifest,
  validateReport,
} from "../src/cli/playtest/schema.mjs";
import { parseErgoControlTokens } from "../src/cli/playtest/stream-client.mjs";
import { playtestMain, startPlaytestTerminal } from "../src/cli/playtest/terminal.mjs";
import { buildExecutionPlan, executeWizardPlan } from "../src/cli/wizard.mjs";

const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function writeStdioTestGame(filePath, { crashOnTurn = null } = {}) {
  const code = `
import { createInterface } from "node:readline";
let turn = 0;
let hp = 10;
let score = 0;
let phase = "title";
const rl = createInterface({ input: process.stdin });
function obs() {
  return {
    phase,
    turn_or_tick: turn,
    elapsed_s: Number((turn * 0.5).toFixed(1)),
    ui_text: phase === "title" ? ["Press interact to start"] : ["HP: " + hp, "Score: " + score],
    player: { hp, ammo: 3 },
    world: { enemies: [{ id: "slime_1", hp: 2 }] },
    available_actions: phase === "title" ? ["interact"] : ["move", "primary", "interact"],
    score_or_progress: { score, floor: 1 },
  };
}
rl.on("line", line => {
  const trimmed = line.trim();
  if (!trimmed) return;
  const req = JSON.parse(trimmed);
  if (req.method === "handshake") {
    process.stdout.write(JSON.stringify({ id: req.id, result: { protocol_version: "1.0", game_title: "Test Dungeon", runtime_mode: "turn_based", supports_seed: true } }) + "\\n");
  } else if (req.method === "reset") {
    turn = 0; hp = 10; score = 0;
    phase = req.params?.start_at === "title" ? "title" : "playing";
    process.stdout.write(JSON.stringify({ id: req.id, result: { ok: true, observation: obs(), events: [] } }) + "\\n");
  } else if (req.method === "observe") {
    process.stdout.write(JSON.stringify({ id: req.id, result: { ok: true, observation: obs(), events: [] } }) + "\\n");
  } else if (req.method === "act") {
    turn++;
    if (${JSON.stringify(crashOnTurn)} !== null && turn === ${JSON.stringify(crashOnTurn)}) {
      process.stderr.write("NullReferenceException: Object reference not set at EnemyAI.Tick\\n");
      process.exit(1);
    }
    const events = [];
    if (phase === "title" && req.params?.action === "interact") {
      phase = "playing";
      events.push({ type: "level_or_room_change", turn_or_tick: turn, elapsed_s: turn * 0.5, data: { to: "room_1" } });
    } else if (req.params?.action === "primary") {
      score += 25;
      events.push({ type: "damage_dealt", turn_or_tick: turn, elapsed_s: turn * 0.5, data: { amount: 2 } });
      if (score >= 100) phase = "victory";
    } else if (req.params?.action === "move") {
      score += 5;
    }
    process.stdout.write(JSON.stringify({ id: req.id, result: { ok: true, observation: obs(), events } }) + "\\n");
  }
});
`;
  writeFileSync(filePath, code, "utf8");
}

test("playtest manifest validation, modular wizard install (playtest-only), and engine adapters drop only what is requested", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "foundry-pt-mod-"));
  try {
    // Selecting ONLY playtest in a non-JS game folder creates foundry.playtest.json + PLAYTEST.md and NEVER drops glint.js
    const plan = buildExecutionPlan({
      modules: ["playtest"],
      scope: "local",
      cwd: tmp,
      hasPackageJson: false,
    });
    assert.equal(plan.actions.length, 1);
    assert.equal(plan.actions[0].type, "init-playtest");

    const res = await executeWizardPlan(plan, { dryRun: false, logger: () => {} });
    assert.equal(res.ok, true);
    assert.equal(existsSync(join(tmp, "foundry.playtest.json")), true);
    assert.equal(existsSync(join(tmp, "PLAYTEST.md")), true);
    assert.equal(existsSync(join(tmp, "glint.js")), false);

    const project = loadPlaytestProject(tmp);
    assert.equal(project.exists, true);
    assert.equal(validateManifest(project.manifest).ok, true);

    // Install each engine adapter independently
    for (const id of Object.keys(PLAYTEST_ADAPTERS)) {
      const outDir = join(tmp, `adapter-${id}`);
      const installed = installPlaytestAdapter(id, outDir);
      assert.equal(installed.adapterId, id);
      assert.ok(installed.files.length >= 1, `adapter ${id} should copy at least one file`);
      assert.equal(existsSync(join(outDir, installed.files[0])), true);
    }

    // Option C blackbox driver fails honestly with explicit guidance
    const bbManifest = createDefaultManifest({ dir: tmp, driver: "blackbox" });
    const bbDriver = createGameDriver(bbManifest, { cwd: tmp });
    await assert.rejects(() => bbDriver.start(), /Black-box zero-code .exe mode/i);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("AdapterGameDriver works end-to-end over both ws_server (using shipped JS bridge) and stdio, and smoke mode runs without a model", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "foundry-pt-e2e-"));
  try {
    // 1. stdio end-to-end verify + smoke run
    const stdioGame = join(tmp, "stdio-game.mjs");
    writeStdioTestGame(stdioGame);
    const stdioManifest = createDefaultManifest({
      dir: tmp,
      title: "Test Dungeon",
      engine: "custom",
      runtimeMode: "turn_based",
      transport: "stdio",
      launchCmd: `"${process.execPath}" "${stdioGame}"`,
    });
    stdioManifest.limits.baseline_runs = 2;
    stdioManifest.limits.max_steps_per_run = 10;

    const ver = await verifyGameBridge(stdioManifest, { cwd: tmp });
    assert.equal(ver.ok, true, ver.error);
    assert.equal(ver.handshake.game_title, "Test Dungeon");

    const smoke = await runPlaytestSession({
      dir: tmp,
      manifest: stdioManifest,
      mode: "smoke",
    });
    assert.equal(smoke.ok, true);
    assert.equal(smoke.report.verdict, null, "smoke mode must never fabricate an AI fun verdict");
    assert.equal(smoke.report.telemetry_summary.crash_count, 0);
    assert.ok(smoke.report.telemetry_summary.total_steps > 0);
    assert.equal(existsSync(smoke.saved.reportPath), true);
    assert.equal(readLastRun(tmp)?.report_id, smoke.report.meta.report_id);

    // 2. ws_server end-to-end using the shipped adapters/playtest/generic/foundry-playtest-bridge.mjs
    const adapterOut = join(tmp, "foundry-playtest");
    installPlaytestAdapter("generic", adapterOut);
    const wsGame = join(tmp, "ws-game.mjs");
    writeFileSync(
      wsGame,
      `
import { attachFoundryPlaytestBridge } from "./foundry-playtest/foundry-playtest-bridge.mjs";
let ticks = 0;
attachFoundryPlaytestBridge({
  gameTitle: "WS Arena",
  runtimeMode: "step_realtime",
  onReset: () => ({ phase: "playing", turn_or_tick: 0, elapsed_s: 0, ui_text: ["Ready"], player: { hp: 5 }, available_actions: ["primary"], score_or_progress: { score: 0 } }),
  onObserve: () => ({ phase: "playing", turn_or_tick: ticks, elapsed_s: ticks * 0.25, ui_text: ["Live"], player: { hp: 5 }, available_actions: ["primary"], score_or_progress: { score: ticks * 10 } }),
  onAct: () => { ticks++; return { ok: true, observation: { phase: ticks >= 3 ? "victory" : "playing", turn_or_tick: ticks, elapsed_s: ticks * 0.25, ui_text: ["Hit"], player: { hp: 5 }, available_actions: ["primary"], score_or_progress: { score: ticks * 10 } }, events: [{ type: "hit" }] }; },
});
setInterval(() => {}, 1000);
`,
      "utf8",
    );
    const wsManifest = createDefaultManifest({
      dir: tmp,
      title: "WS Arena",
      engine: "custom",
      runtimeMode: "step_realtime",
      transport: "ws_server",
      launchCmd: `"${process.execPath}" "${wsGame}"`,
    });
    const wsVer = await verifyGameBridge(wsManifest, { cwd: tmp });
    assert.equal(wsVer.ok, true, wsVer.error);
    assert.equal(wsVer.handshake.game_title, "WS Arena");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("process crash + stderr exception detection records blocker findings accurately", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "foundry-pt-crash-"));
  try {
    const crashGame = join(tmp, "crash-game.mjs");
    writeStdioTestGame(crashGame, { crashOnTurn: 2 });
    const manifest = createDefaultManifest({
      dir: tmp,
      title: "Crashy Build",
      runtimeMode: "turn_based",
      transport: "stdio",
      launchCmd: `"${process.execPath}" "${crashGame}"`,
    });
    manifest.limits.baseline_runs = 1;
    manifest.limits.max_steps_per_run = 5;

    const res = await runPlaytestSession({ dir: tmp, manifest, mode: "smoke" });
    assert.equal(res.report.telemetry_summary.crash_count, 1);
    assert.ok(res.report.telemetry_summary.stderr_error_count >= 1);
    const keys = new Set(res.report.findings.map(f => f.issue_key));
    assert.ok(keys.has("crash_or_error:unexpected_process_exit"));
    assert.ok(keys.has("crash_or_error:runtime_stderr_errors"));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("full streaming AI pass withholds PLAYTEST.md on blind pass, stamps real log_observation metadata, uploads 24h ephemeral report, and diffs runs", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "foundry-pt-ai-"));
  const gameFile = join(tmp, "game.mjs");
  writeStdioTestGame(gameFile);

  const manifest = createDefaultManifest({
    dir: tmp,
    title: "Test Dungeon",
    engine: "godot",
    runtimeMode: "turn_based",
    transport: "stdio",
    launchCmd: `"${process.execPath}" "${gameFile}"`,
  });
  manifest.limits.baseline_runs = 1;
  manifest.limits.max_steps_per_run = 8;
  const secretIntentMarker = "SECRET_INTENT_SCARCE_AMMO_DESIGN_GOAL";
  const intentMd = createDefaultIntentMarkdown("Test Dungeon", { fantasy: secretIntentMarker });
  savePlaytestProject(tmp, manifest, intentMd);

  // Verify Ergo raw control token parser handles <ctrl1>..<ctrl4> cleanly
  const parsedErgo = parseErgoControlTokens(
    '<ctrl1>Checking title menu clarity.</ctrl2><ctrl1>Need to press interact<ctrl2><ctrl3>{"name":"game_act","arguments":{"action":"interact"}}<ctrl4>',
  );
  assert.equal(parsedErgo.toolCalls.length, 1);
  assert.equal(parsedErgo.toolCalls[0].function.name, "game_act");

  // Local SSE model server + ephemeral Foundry upload server
  const seenModelPrompts = [];
  let modelTurn = 0;
  let uploadedPayload = null;

  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));

    if (req.url === "/api/playtests/ephemeral") {
      uploadedPayload = body;
      res.writeHead(201, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          report_id: body.report.meta.report_id,
          view_url: `https://joinfoundry.xyz/playtest/${body.report.meta.report_id}`,
          claim_url: `https://joinfoundry.xyz/playtest/${body.report.meta.report_id}?claim=tok_secret_123`,
          claim_token: "tok_secret_123",
          expires_at: "2026-12-12T19:00:00Z",
        }),
      );
      return;
    }

    if (req.url === "/v1/chat/completions") {
      modelTurn++;
      seenModelPrompts.push(body.messages?.[0]?.content || "");
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
      const sendSse = obj => res.write(`data: ${JSON.stringify(obj)}\n\n`);

      if (modelTurn === 1) {
        sendSse({ choices: [{ delta: { reasoning_content: "Testing title screen blind. " } }] });
        sendSse({
          choices: [
            {
              delta: {
                tool_calls: [
                  { index: 0, id: "tc_1", function: { name: "game_act", arguments: '{"action":"interact"}' } },
                ],
              },
            },
          ],
        });
      } else if (modelTurn === 2) {
        sendSse({
          choices: [
            {
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: "tc_2",
                    function: {
                      name: "log_observation",
                      arguments: JSON.stringify({
                        kind: "exploit",
                        severity: "high",
                        summary: "Primary attack wins with zero ammo spent.",
                      }),
                    },
                  },
                ],
              },
            },
          ],
        });
      } else if (modelTurn === 3) {
        sendSse({ choices: [{ delta: { content: "Finished blind pass." }, finish_reason: "stop" }] });
      } else if (modelTurn === 4) {
        // Informed pass turn: submit final Player 0 report
        const reportArgs = {
          verdict: {
            fun_score: 6,
            fun_stage: "promising_rough",
            would_play_again: "maybe_after_fixes",
            one_liner: "Clean controls, but primary spam ignores ammo.",
            strongest_hook: "Immediate start prompt on title screen.",
            biggest_fun_killer: "Primary attack never consumes ammo.",
          },
          dimensions: {
            first_60s_clarity: { rating: "solid", summary: "Title prompt was unambiguous." },
            decision_agency: { rating: "poor", summary: "Spamming primary wins trivially." },
          },
          findings: [
            {
              issue_key: "exploit:primary_ignores_ammo",
              kind: "exploit",
              severity: "high",
              pass: "informed",
              personas: ["min_maxer"],
              title: "Primary attack ignores ammo counter",
              what_happened: "Repeated primary attacks raised score without reducing ammo.",
              why_it_hurts_fun: "Removes the core ammo conservation loop.",
              evidence: [{ run_id: "run_1", turn_or_tick: 1, elapsed_s: 0.5, excerpt: "ammo stayed 3" }],
              suggested_fix: "Decrement ammo on primary or add melee risk.",
            },
          ],
          personas: [
            {
              persona_id: "impatient_newbie",
              quit_early: false,
              experience_summary: "Got into gameplay on turn 1.",
              highlight_quote: "Started immediately, then realized mashing attack wins.",
            },
          ],
          top_actions_next: [
            { priority: 1, title: "Make primary respect ammo or cooldown", linked_issues: ["exploit:primary_ignores_ammo"] },
          ],
        };
        sendSse({
          choices: [
            {
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: "tc_submit",
                    function: { name: "submit_playtest_report", arguments: JSON.stringify(reportArgs) },
                  },
                ],
              },
            },
          ],
        });
      }
      res.write("data: [DONE]\n\n");
      res.end();
      return;
    }

    res.writeHead(404);
    res.end();
  });

  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // AI mode without endpoint must fail honestly (no fake results)
    await assert.rejects(
      () => runPlaytestSession({ dir: tmp, manifest, intentMd, mode: "fun", endpoint: "" }),
      /requires a streaming model endpoint/i,
    );

    const streamedReasoning = [];
    const stampedEvents = [];
    const run1 = await runPlaytestSession({
      dir: tmp,
      manifest,
      intentMd,
      mode: "full",
      endpoint: `${baseUrl}/v1`,
      model: "ergo-playtest-v1",
      apiBaseUrl: baseUrl,
      upload: true,
      optInTraining: true,
      onEvent: ev => {
        if (ev.type === "reasoning") streamedReasoning.push(ev.delta);
        if (ev.type === "observation") stampedEvents.push(ev.observation);
      },
    });

    assert.equal(run1.ok, true);
    assert.equal(validateReport(run1.report).ok, true);
    assert.equal(run1.report.meta.opt_in_training, true);
    assert.ok(streamedReasoning.join("").includes("Testing title screen blind"));
    assert.equal(stampedEvents.length, 1);
    assert.equal(stampedEvents[0].run_id, "run_1");
    assert.equal(stampedEvents[0].turn_or_tick, 1);

    // Verify Blind Pass strictly withheld PLAYTEST.md while Informed Pass included it
    assert.equal(seenModelPrompts[0].includes(secretIntentMarker), false, "Blind pass must withhold PLAYTEST.md");
    assert.equal(seenModelPrompts[3].includes(secretIntentMarker), true, "Informed pass must receive PLAYTEST.md");

    // Verify 24h ephemeral upload + claim_token stored separately in .foundry/claims.json
    assert.equal(run1.uploadMeta.ok, true);
    assert.ok(uploadedPayload?.report?.meta?.report_id);
    const claims = readClaims(tmp);
    assert.equal(claims[run1.report.meta.report_id]?.claim_token, "tok_secret_123");

    // Build synthetic Run 2 where the exploit is fixed and verify diffReports
    const run2Report = structuredClone(run1.report);
    run2Report.meta.report_id = "pt_run2_fixed";
    run2Report.verdict.fun_score = 8;
    run2Report.verdict.fun_stage = "genuinely_fun";
    run2Report.dimensions.decision_agency = { rating: "solid", summary: "Ammo management now matters." };
    run2Report.findings = [];

    const diff = diffReports(run1.report, run2Report);
    assert.equal(diff.verdict.fun_score_delta, 2);
    assert.equal(diff.findings.resolved.length, 1);
    assert.equal(diff.findings.resolved[0].issue_key, "exploit:primary_ignores_ammo");
    assert.equal(diff.dimensions.decision_agency.after, "solid");
    assert.match(formatDiffSummary(diff), /\[fixed\] exploit:primary_ignores_ammo/);
  } finally {
    await new Promise(r => server.close(r));
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("interactive playtest terminal handles slash commands (/endpoint, /training, /status, /runs, /exit) and CLI tools export", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "foundry-pt-tty-"));
  try {
    const stdin = new PassThrough();
    const stdout = new PassThrough();
    stdin.isTTY = true;
    stdout.isTTY = true;
    stdout.columns = 100;

    const logs = [];
    const sessionPromise = startPlaytestTerminal({
      dir: tmp,
      stdin,
      stdout,
      logger: line => logs.push(String(line)),
    });

    stdin.write("/status\n");
    stdin.write("/endpoint http://127.0.0.1:8000/v1 ergo-playtest-local\n");
    stdin.write("/training on\n");
    stdin.write("/runs\n");
    stdin.write("/exit\n");
    stdin.end();

    const res = await sessionPromise;
    assert.equal(res.ok, true);

    const cfg = loadLocalConfig(tmp);
    assert.equal(cfg.endpoint, "http://127.0.0.1:8000/v1");
    assert.equal(cfg.model, "ergo-playtest-local");
    assert.equal(cfg.optInTraining, true);
    assert.ok(logs.some(l => l.includes("Foundry Playtester")));
    assert.ok(logs.some(l => l.includes("Voluntary training data opt-in is ON")));

    // CLI `playtest tools` outputs the exact 5 Ergo tool definitions
    const toolOut = [];
    await playtestMain(["tools"], { logger: line => toolOut.push(line) });
    const parsedTools = JSON.parse(toolOut.join("\n"));
    assert.equal(parsedTools.length, PLAYTEST_TOOLS.length);
    assert.deepEqual(
      parsedTools.map(t => t.function.name),
      ["game_act", "game_observe", "game_reset", "log_observation", "submit_playtest_report"],
    );

    // CLI `playtest init --adapter` works non-interactively
    const initLogs = [];
    await playtestMain(["init", "--dir", tmp, "--title", "CLI Test", "--engine", "godot", "--adapter", "--json"], {
      logger: line => initLogs.push(line),
    });
    const initJson = JSON.parse(initLogs.join("\n"));
    assert.equal(initJson.ok, true);
    assert.equal(existsSync(join(tmp, "addons/foundry_playtest/FoundryPlaytest.gd")), true);
    assert.equal(listLocalRuns(tmp).length, 0);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("detectPlaytestProject auto-detects title, engine, version, builds, input actions, and adapter folder across all major engines", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "foundry-pt-detect-"));
  try {
    // 1. Unreal Engine
    const ueDir = join(tmp, "NightfallUE");
    mkdirSync(join(ueDir, "Config"), { recursive: true });
    mkdirSync(join(ueDir, "Saved", "StagedBuilds", "Windows"), { recursive: true });
    writeFileSync(
      join(ueDir, "Nightfall.uproject"),
      JSON.stringify({ EngineAssociation: "5.5", Modules: [{ Name: "NightfallCore" }] }),
    );
    writeFileSync(
      join(ueDir, "Config", "DefaultGame.ini"),
      'ProjectDisplayedTitle=NSLOCTEXT("", "", "Nightfall Protocol")\nProjectVersion=0.4.1\n',
    );
    writeFileSync(
      join(ueDir, "Config", "DefaultInput.ini"),
      '+ActionMappings=(ActionName="Attack",Key=LeftMouseButton)\n+ActionMappings=(ActionName="Dodge",Key=SpaceBar)\n',
    );
    writeFileSync(join(ueDir, "Saved", "StagedBuilds", "Windows", "Nightfall.exe"), "stub");
    writeFileSync(join(ueDir, "Saved", "StagedBuilds", "Windows", "CrashReportClient.exe"), "ignore");

    const ue = detectPlaytestProject(ueDir);
    assert.equal(ue.engine, "unreal");
    assert.equal(ue.title, "Nightfall Protocol");
    assert.equal(ue.version, "0.4.1");
    assert.equal(ue.moduleName, "NightfallCore");
    assert.match(ue.adapterOutSubdir, /Source[\\/]NightfallCore[\\/]FoundryPlaytest$/);
    assert.equal(ue.buildCandidates.length, 1);
    assert.match(ue.buildPath, /Nightfall\.exe$/);
    assert.deepEqual(ue.actions.map(a => a.name), ["Attack", "Dodge"]);

    // Verify `/init -y` inside interactive terminal uses auto-detected Unreal defaults and drops into Source/NightfallCore/FoundryPlaytest
    const stdin = new PassThrough();
    const stdout = new PassThrough();
    stdin.isTTY = true;
    stdout.isTTY = true;
    stdout.columns = 100;
    const ueTerm = startPlaytestTerminal({ dir: ueDir, stdin, stdout, logger: () => {} });
    stdin.write("/init -y\n/exit\n");
    stdin.end();
    await ueTerm;
    const ueProj = loadPlaytestProject(ueDir);
    assert.equal(ueProj.manifest.game.title, "Nightfall Protocol");
    assert.equal(ueProj.manifest.game.engine, "unreal");
    assert.equal(existsSync(join(ueDir, "Source", "NightfallCore", "FoundryPlaytest", "FoundryPlaytestBridge.h")), true);

    // 2. Godot
    const gdDir = join(tmp, "GodotGame");
    mkdirSync(join(gdDir, "export"), { recursive: true });
    writeFileSync(
      join(gdDir, "project.godot"),
      'config/name="Starforge"\nconfig/version="1.2.0"\n[input]\nui_accept={}\njump={}\nshoot={}\n',
    );
    writeFileSync(join(gdDir, "export", "Starforge.exe"), "stub");
    const gd = detectPlaytestProject(gdDir);
    assert.equal(gd.engine, "godot");
    assert.equal(gd.title, "Starforge");
    assert.equal(gd.version, "1.2.0");
    assert.deepEqual(gd.actions.map(a => a.name), ["jump", "shoot"]);
    assert.match(gd.buildPath, /Starforge\.exe$/);

    // 3. Unity
    const unDir = join(tmp, "UnityGame");
    mkdirSync(join(unDir, "ProjectSettings"), { recursive: true });
    mkdirSync(join(unDir, "Assets"), { recursive: true });
    mkdirSync(join(unDir, "Builds"), { recursive: true });
    writeFileSync(join(unDir, "ProjectSettings", "ProjectSettings.asset"), "  productName: IronVale\n  bundleVersion: 0.9.0\n");
    writeFileSync(
      join(unDir, "Assets", "Controls.inputactions"),
      JSON.stringify({ maps: [{ actions: [{ name: "Move" }, { name: "Parry" }] }] }),
    );
    writeFileSync(join(unDir, "Builds", "IronVale.exe"), "stub");
    writeFileSync(join(unDir, "Builds", "UnityCrashHandler64.exe"), "ignore");
    const un = detectPlaytestProject(unDir);
    assert.equal(un.engine, "unity");
    assert.equal(un.title, "IronVale");
    assert.equal(un.version, "0.9.0");
    assert.deepEqual(un.actions.map(a => a.name), ["Move", "Parry"]);
    assert.equal(un.buildCandidates.length, 1);

    // 4. GameMaker, Bevy/Rust, Pygame, Web/Glint, Generic fallback
    const gmDir = join(tmp, "GMGame");
    mkdirSync(gmDir, { recursive: true });
    writeFileSync(join(gmDir, "PixelKnight.yyp"), "{}");
    assert.equal(detectPlaytestProject(gmDir).engine, "gamemaker");
    assert.equal(detectPlaytestProject(gmDir).title, "PixelKnight");

    const rsDir = join(tmp, "RustGame");
    mkdirSync(rsDir, { recursive: true });
    writeFileSync(join(rsDir, "Cargo.toml"), '[package]\nname = "void_drifter"\nversion = "0.2.0"\n[dependencies]\nbevy = "0.15"\n');
    const rs = detectPlaytestProject(rsDir);
    assert.equal(rs.engine, "bevy");
    assert.equal(rs.title, "void_drifter");

    const pyDir = join(tmp, "PyGame");
    mkdirSync(pyDir, { recursive: true });
    writeFileSync(join(pyDir, "main.py"), "import pygame\n");
    const py = detectPlaytestProject(pyDir);
    assert.equal(py.engine, "pygame");
    assert.equal(py.launchCmd, "python main.py");

    const webDir = join(tmp, "WebGame");
    mkdirSync(webDir, { recursive: true });
    writeFileSync(join(webDir, "glint.json"), JSON.stringify({ name: "Orbit Dash", version: "1.0.0", genres: ["arcade"] }));
    const web = detectPlaytestProject(webDir);
    assert.equal(web.engine, "web");
    assert.equal(web.title, "Orbit Dash");

    const plainDir = join(tmp, "CustomEngineTitle");
    mkdirSync(plainDir, { recursive: true });
    const plain = detectPlaytestProject(plainDir);
    assert.equal(plain.detected, false);
    assert.equal(plain.engine, "custom");
    assert.equal(plain.title, "CustomEngineTitle");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
