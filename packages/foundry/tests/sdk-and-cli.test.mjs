import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, constants as zlibConstants } from "node:zlib";
import { inspectImageFile, scanProjectImages } from "../src/cli/images.mjs";
import { initProject } from "../src/cli/init.mjs";
import { FOUNDRY_MEMBER_MCP_URL, FOUNDRY_PUBLIC_MCP_URL, writeMcpConfig } from "../src/cli/mcp.mjs";
import { startPreview } from "../src/cli/preview.mjs";
import { inspectProjectForPublish, parsePriceToCents, publishGame } from "../src/cli/publish.mjs";
import { estimateBuildProgress, formatProgressBar, packCleanZip } from "../src/cli/upload.mjs";
import { validateBuild } from "../src/cli/validate.mjs";
import {
  buildExecutionPlan,
  executeWizardPlan,
  getAvailableScopes,
  runWizard,
  toggleModule,
  WIZARD_MODULES,
  WIZARD_SCOPES,
} from "../src/cli/wizard.mjs";

const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("built @foundry-ykims/foundry browser bundle stays under 7 KB Brotli-11 and exports Glint", () => {
  const bundle = readFileSync(resolve(PKG_ROOT, "dist/glint.js"));
  const br = brotliCompressSync(bundle, {
    params: {
      [zlibConstants.BROTLI_PARAM_QUALITY]: 11,
      [zlibConstants.BROTLI_PARAM_MODE]: zlibConstants.BROTLI_MODE_TEXT,
    },
  });
  assert.ok(bundle.length > 500, "bundle should not be empty");
  assert.ok(br.length <= 7168, `expected Brotli size <= 7168 bytes, got ${br.length}`);
  assert.match(bundle.toString("utf8"), /Glint/);
});

test("SDK runtime works in standalone fallback without crashing", async () => {
  const sdkMod = await import("../dist/index.mjs");
  sdkMod._resetForTesting();
  const sdk = await sdkMod.Glint.init();
  assert.equal(sdk.protocol, 1);
  assert.equal(sdk.system.getHints().environment, "standalone");
  assert.equal(sdk.system.isMuted(), false);
  const ach = await sdk.achievements.unlock("first_win");
  assert.equal(ach.newlyUnlocked, true);
  const dup = await sdk.achievements.unlock("first_win");
  assert.equal(dup.newlyUnlocked, false);
});

test("CLI init + validate certifies vanilla-ts and multiplayer-ts with 100/100 and Loads Fast", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "fp-sdk-test-"));
  try {
    const vanillaDir = join(tmp, "vanilla");
    await initProject("vanilla-ts", vanillaDir);
    const vReport = validateBuild(vanillaDir);
    assert.equal(vReport.ok, true, JSON.stringify(vReport.errors));
    assert.equal(vReport.errors.length, 0);
    assert.equal(vReport.warnings.length, 0, JSON.stringify(vReport.warnings));
    assert.equal(vReport.loadsFast, true);
    assert.equal(vReport.performanceScore, 100);

    // Pack to ZIP and validate the ZIP directly as well
    const zipBuf = packCleanZip(vanillaDir);
    const zipPath = join(tmp, "vanilla.zip");
    writeFileSync(zipPath, zipBuf);
    const zReport = validateBuild(zipPath);
    assert.equal(zReport.ok, true);
    assert.equal(zReport.loadsFast, true);

    const mpDir = join(tmp, "mp");
    await initProject("multiplayer-ts", mpDir);
    const mpReport = validateBuild(mpDir);
    assert.equal(mpReport.ok, true, JSON.stringify(mpReport.errors));
    assert.equal(mpReport.loadsFast, true);
    assert.equal(mpReport.performanceScore, 100);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});


test("CLI validate catches GL003 external URL, GL004 raw WebSocket, GL005 root-absolute path, GL010 bad ext, GL103/GL104 warnings", () => {
  const tmp = mkdtempSync(join(tmpdir(), "fp-bad-build-"));
  try {
    writeFileSync(
      join(tmp, "index.html"),
      '<!doctype html><script src="https://cdn.example.com/lib.js"></script><script src="/app.js"></script>',
    );
    writeFileSync(join(tmp, "app.js"), 'const ws = new WebSocket("wss://evil.example"); localStorage.setItem("a","1");');
    writeFileSync(join(tmp, "app.js.map"), "{}");
    writeFileSync(join(tmp, "malware.exe"), "nope");

    const report = validateBuild(tmp);
    assert.equal(report.ok, false);
    const errCodes = new Set(report.errors.map(e => e.code));
    const warnCodes = new Set(report.warnings.map(w => w.code));
    assert.ok(errCodes.has("GL003"));
    assert.ok(errCodes.has("GL004"));
    assert.ok(errCodes.has("GL005"));
    assert.ok(errCodes.has("GL010"));
    assert.ok(warnCodes.has("GL103"));
    assert.ok(warnCodes.has("GL104"));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});


test("Local Emulator enforces zero-network CSP and relays multiplayer binary frames + host migration", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "fp-preview-test-"));
  await initProject("multiplayer-ts", tmp);
  const preview = await startPreview({ dir: tmp, port: 0, players: 2 });
  try {
    // Verify isolated games CDN headers
    const gameRes = await fetch(`${preview.gamesUrl}/preview/b/dev/index.html`);
    assert.equal(gameRes.status, 200);
    const csp = gameRes.headers.get("content-security-policy") || "";
    assert.ok(csp.includes("connect-src 'self'"), `missing connect-src 'self' in ${csp}`);
    assert.ok(csp.includes(`frame-ancestors ${preview.hostUrl}`), `missing frame-ancestors in ${csp}`);

    // Create room via local emulator relay
    const room = await fetch(`${preview.hostUrl}/local-mp/rooms`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "arena", maxPlayers: 4 }),
    }).then(r => r.json());
    assert.equal(room.code.length, 6);

    const wsBase = preview.hostUrl.replace(/^http/, "ws");
    const connect = (playerId, name) =>
      new Promise((resolveWs, rejectWs) => {
        const ws = new WebSocket(`${wsBase}/local-mp/ws?room=${room.code}&player=${playerId}&name=${encodeURIComponent(name)}`);
        ws.binaryType = "arraybuffer";
        const inbox = [];
        let welcome = null;
        ws.onmessage = ev => {
          if (ev.data instanceof ArrayBuffer) {
            inbox.push({ binary: true, data: new Uint8Array(ev.data) });
            return;
          }
          const parsed = JSON.parse(String(ev.data));
          if (parsed.type === "welcome") {
            welcome = parsed;
            resolveWs({ ws, welcome, inbox });
          } else {
            inbox.push(parsed);
          }
        };
        ws.onerror = rejectWs;
      });

    const p1 = await connect("fp_p1", "Alice");
    const p2 = await connect("fp_p2", "Bob");
    assert.equal(p1.welcome.hostId, "fp_p1");
    assert.equal(p2.welcome.hostId, "fp_p1");

    // Send a v1 binary frame from p1 -> others
    const enc = new TextEncoder();
    const target = enc.encode("others");
    const msgType = enc.encode("pos");
    const payload = new Uint8Array([1, 2, 3, 4]);
    const frame = new Uint8Array(3 + target.length + 1 + msgType.length + payload.length);
    frame[0] = 1;
    frame[1] = 0;
    frame[2] = target.length;
    frame.set(target, 3);
    frame[3 + target.length] = msgType.length;
    frame.set(msgType, 4 + target.length);
    frame.set(payload, 4 + target.length + msgType.length);
    p1.ws.send(frame);

    await new Promise(r => setTimeout(r, 80));
    const binMsg = p2.inbox.find(m => m.binary);
    assert.ok(binMsg, "Player 2 should receive binary frame");
    assert.deepEqual(Array.from(binMsg.data.slice(-4)), [1, 2, 3, 4]);

    // Trigger Drop Room Host chaos endpoint -> Bob becomes host!
    const dropped = await fetch(`${preview.hostUrl}/local-mp/drop-host`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: room.code }),
    }).then(r => r.json());
    assert.equal(dropped.dropped, true);

    await new Promise(r => setTimeout(r, 120));
    const hostEvent = p2.inbox.find(m => m.type === "host_change");
    assert.ok(hostEvent, "Player 2 should receive host_change event");
    assert.equal(hostEvent.hostId, "fp_p2");

    p2.ws.close();
  } finally {
    await preview.close();
    rmSync(tmp, { recursive: true, force: true });
  }
});

function makePngBuffer(width, height, padBytes = 2400) {
  // Minimal PNG header + IHDR chunk with exact dimensions plus trailing padding so scanner size threshold passes.
  const buf = Buffer.alloc(33 + padBytes);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write("IHDR", 12, "ascii");
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  buf[24] = 8;
  buf[25] = 2;
  return buf;
}

test("CLI image inspection and project scanner enforce 16:10 >= 640x400 cover dimensions", () => {
  const tmp = mkdtempSync(join(tmpdir(), "fp-img-test-"));
  try {
    const validCover = join(tmp, "cover.png");
    const wrongRatio = join(tmp, "banner.png");
    writeFileSync(validCover, makePngBuffer(1280, 800));
    writeFileSync(wrongRatio, makePngBuffer(1280, 720));

    const okInfo = inspectImageFile(validCover);
    assert.equal(okInfo.mime, "image/png");
    assert.equal(okInfo.width, 1280);
    assert.equal(okInfo.height, 800);
    assert.equal(okInfo.coverEligible, true);

    const badInfo = inspectImageFile(wrongRatio);
    assert.equal(badInfo.coverEligible, false);

    const scanned = scanProjectImages(tmp);
    assert.equal(scanned.length, 2);
    assert.equal(scanned[0].path, "cover.png");
    assert.equal(scanned[0].coverEligible, true);
    assert.equal(scanned[1].coverEligible, false);

    assert.equal(parsePriceToCents("free"), 0);
    assert.equal(parsePriceToCents("$4.99"), 499);
    assert.equal(parsePriceToCents("1299"), 1299);
    assert.throws(() => parsePriceToCents("25"), /at least \$0\.50/i);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});


test("CLI publish --inspect and full agent publish workflow upload cover, metadata, and build ZIP cleanly", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "fp-pub-test-"));
  const gameDir = join(tmp, "game");
  await initProject("vanilla-ts", gameDir);
  const coverPath = join(tmp, "cover.png");
  const badCoverPath = join(tmp, "wide.png");
  writeFileSync(coverPath, makePngBuffer(640, 400));
  writeFileSync(badCoverPath, makePngBuffer(1280, 720));

  const state = {
    created: null,
    patched: [],
    uploadedMedia: 0,
    uploadedBuildBytes: 0,
    completedParts: null,
    uploadDone: false,
  };

  const server = createServer(async (req, res) => {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    const json = (status, data) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };

    if (req.method === "PUT" && url.pathname === "/r2/part-1") {
      state.uploadedBuildBytes = body.length;
      res.writeHead(200, { ETag: '"etag-part-1"' });
      res.end();
      return;
    }

    assert.equal(req.headers.authorization, "Bearer fdy_test_token");

    if (req.method === "GET" && url.pathname === "/api/glint/studio/games") {
      return json(200, { items: [] });
    }
    if (req.method === "POST" && url.pathname === "/api/glint/studio/games") {
      const parsed = JSON.parse(body.toString("utf8"));
      state.created = parsed;
      return json(201, {
        game: { id: "game-1", slug: "orbit-rush", title: parsed.title, state: "draft", revision: 1, screenshots: [], manifest: null },
        studioUrl: "https://joinfoundry.xyz/glint/studio/game-1",
        glintUrl: "https://joinfoundry.xyz/glint/games/orbit-rush",
        publishChecklist: { ready: false, missing: ["a build", "a cover image"] },
        uploads: {},
      });
    }
    if (req.method === "POST" && url.pathname === "/api/glint/studio/media") {
      state.uploadedMedia++;
      return json(201, { id: `media-${state.uploadedMedia}`, inspectionState: "passed" });
    }
    if (req.method === "PATCH" && url.pathname === "/api/glint/studio/games/game-1") {
      const parsed = JSON.parse(body.toString("utf8"));
      state.patched.push(parsed);
      return json(200, {
        game: {
          id: "game-1",
          slug: "orbit-rush",
          title: state.created.title,
          state: "draft",
          revision: 2,
          cover: parsed.coverMediaId ? { id: parsed.coverMediaId } : undefined,
          screenshots: [],
        },
        studioUrl: "https://joinfoundry.xyz/glint/studio/game-1",
        glintUrl: "https://joinfoundry.xyz/glint/games/orbit-rush",
        publishChecklist: { ready: false, missing: ["answers to the content rating questions"] },
        uploads: {},
      });
    }
    if (req.method === "POST" && url.pathname === "/api/glint/studio/games/game-1/uploads/build") {
      return json(200, { id: "upload-1", partSize: 10 * 1024 * 1024, partCount: 1, parts: [] });
    }
    if (req.method === "POST" && url.pathname === "/api/glint/studio/uploads/upload-1/part") {
      const addr = server.address();
      return json(200, { url: `http://127.0.0.1:${addr.port}/r2/part-1` });
    }
    if (req.method === "POST" && url.pathname === "/api/glint/studio/uploads/upload-1/complete") {
      state.completedParts = JSON.parse(body.toString("utf8")).parts;
      state.uploadDone = true;
      return json(200, { id: "upload-1", state: "inspecting" });
    }
    if (req.method === "GET" && url.pathname === "/api/glint/studio/games/game-1") {
      return json(200, {
        game: {
          id: "game-1",
          slug: "orbit-rush",
          title: state.created.title,
          state: "draft",
          revision: 3,
          cover: state.uploadedMedia ? { id: "media-1" } : undefined,
          screenshots: [],
          manifest: { version: "1.2.0" },
          build: state.uploadDone ? { size: state.uploadedBuildBytes, loadsFast: true, performanceScore: 100 } : undefined,
        },
        studioUrl: "https://joinfoundry.xyz/glint/studio/game-1",
        glintUrl: "https://joinfoundry.xyz/glint/games/orbit-rush",
        publishChecklist: { ready: false, missing: ["confirmation that you have the rights to publish it", "answers to the content rating questions"] },
        uploads: state.uploadDone ? { build: { id: "upload-1", state: "inspection_passed" } } : {},
      });
    }
    json(404, { error: { code: "NOT_FOUND", message: `Unhandled ${req.method} ${url.pathname}` } });
  });

  await new Promise(resolveListen => server.listen(0, "127.0.0.1", resolveListen));
  const apiBase = `http://127.0.0.1:${server.address().port}`;
  try {
    // 1. Inspect finds cover candidate and manifest
    const inspected = await inspectProjectForPublish({ target: gameDir, projectDir: tmp, token: "fdy_test_token", apiBase });
    assert.equal(inspected.hasBuild, true);
    assert.equal(inspected.coverCandidates.length, 1);
    assert.equal(inspected.coverCandidates[0].path, "cover.png");
    assert.deepEqual(inspected.existingGames, []);

    // 2. Non-16:10 cover is rejected locally before uploading
    await assert.rejects(
      () =>
        publishGame({
          target: gameDir,
          create: true,
          title: "Orbit Rush",
          cover: badCoverPath,
          token: "fdy_test_token",
          apiBase,
          json: true,
        }),
      /16:10/i,
    );
    assert.equal(state.uploadedMedia, 0);

    // 3. Full agent publish creates draft, syncs version into manifest, uploads cover + build, and returns checklist
    const published = await publishGame({
      target: gameDir,
      create: true,
      title: "Orbit Rush",
      version: "1.2.0",
      description: "Fast-paced orbital arcade shooter built for Glint.",
      genres: "action,arcade",
      controls: "keyboard,gamepad",
      orientation: "landscape",
      mobileOptimized: true,
      price: "free",
      cover: coverPath,
      token: "fdy_test_token",
      apiBase,
      json: true,
    });
    assert.equal(published.ok, true);
    assert.equal(published.created, true);
    assert.equal(published.gameId, "game-1");
    assert.equal(published.version, "1.2.0");
    assert.equal(published.coverUploaded, true);
    assert.equal(published.coverSkipped, false);
    assert.equal(published.upload.live, true);
    assert.equal(published.studioUrl, "https://joinfoundry.xyz/glint/studio/game-1");
    assert.equal(state.patched[0].coverMediaId, "media-1");
    assert.deepEqual(state.patched[0].genres, ["action", "arcade"]);
    assert.equal(state.patched[0].mobileOptimized, true);
    const syncedManifest = JSON.parse(readFileSync(join(gameDir, "glint.json"), "utf8"));
    assert.equal(syncedManifest.version, "1.2.0");
    assert.equal(syncedManifest.inputs.mobileOptimized, true);
    assert.ok(state.uploadedBuildBytes > 100);
    assert.deepEqual(state.completedParts, [{ number: 1, etag: '"etag-part-1"' }]);
  } finally {
    await new Promise(resolveClose => server.close(resolveClose));
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("ZIP target inspection scans the ZIP's folder, ignores dot-directories, and reads title from ZIP manifest", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "glint-zip-inspect-"));
  const srcDir = join(tmp, "src-build");
  const hiddenDir = join(tmp, ".claude", "tmp");
  mkdirSync(srcDir, { recursive: true });
  mkdirSync(hiddenDir, { recursive: true });
  writeFileSync(join(srcDir, "index.html"), "<!doctype html><html><body>OK</body></html>");
  writeFileSync(
    join(srcDir, "glint.json"),
    JSON.stringify({
      schemaVersion: 1,
      name: "VoltBreach",
      version: "2.1.0",
      entry: "index.html",
      display: { orientation: "landscape", aspect: "responsive", background: "#000000" },
      inputs: { supported: ["keyboard"], primary: "keyboard", touchPlayable: false },
      capabilities: { threads: false, webgl2: true, webgpu: false, audio: true, pointerLock: false },
      sdk: { version: "1", features: ["lifecycle"] },
    }),
  );
  // Put an image inside hidden .claude/ folder (should be skipped) and pack a ZIP
  writeFileSync(join(hiddenDir, "secret.png"), makePngBuffer(640, 400));
  const zipPath = join(tmp, "voltbreach-glint.zip");
  writeFileSync(zipPath, packCleanZip(srcDir));

  try {
    const inspected = await inspectProjectForPublish({ target: zipPath });
    assert.equal(inspected.isZip, true);
    assert.equal(inspected.projectDir, tmp);
    assert.equal(inspected.suggestedTitle, "VoltBreach");
    assert.equal(inspected.suggestedVersion, "2.1.0");
    assert.equal(inspected.candidateImages.length, 0);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("progress bar formatting and server-stage progress estimates advance monotonically up to 100%", () => {
  const bar0 = formatProgressBar(0, { width: 10, label: "Queued", elapsedSec: 1 });
  assert.equal(bar0, "[----------]   0% | Queued | 1s");

  const bar68 = formatProgressBar(68, { width: 10, label: "Brotli-11 repackaging (84/159 files)", elapsedSec: 18, etaSec: 9 });
  assert.equal(bar68, "[#######---]  68% | Brotli-11 repackaging (84/159 files) | 18s (~9s left)");

  const bar100 = formatProgressBar(100, { width: 10, label: "Build ready in Glint Studio", elapsedSec: 27, etaSec: 0 });
  assert.equal(bar100, "[##########] 100% | Build ready in Glint Studio | 27s");

  const s1 = estimateBuildProgress({ state: "quarantined", processing: { stage: "queued", percent: 5, detail: "Queued for security scan" } }, { elapsedMs: 1000, previousPercent: 0 });
  const s2 = estimateBuildProgress({ state: "inspecting", processing: { stage: "scanning", percent: 25, detail: "Running security scan & Package X-Ray" } }, { elapsedMs: 6000, previousPercent: s1.percent });
  const s3 = estimateBuildProgress({ state: "inspection_passed", processing: { stage: "repackaging", percent: 78, detail: "Brotli-11 repackaging (80/159 files)" } }, { elapsedMs: 18000, previousPercent: s2.percent });
  assert.ok(s1.percent >= 5 && s1.percent < s2.percent);
  assert.ok(s2.percent >= 25 && s2.percent < s3.percent);
  assert.ok(s3.percent >= 78 && s3.percent <= 99);
  assert.equal(s3.label, "Brotli-11 repackaging (80/159 files)");
  assert.ok(typeof s3.etaSec === "number" && s3.etaSec >= 1);
});

test("sdk.input supports named actions, deadzones, device remapping, and glyph labels", async () => {
  const { Glint, _resetForTesting } = await import("../dist/index.mjs");
  _resetForTesting();

  const origNav = globalThis.navigator;
  const origStorage = globalThis.localStorage;
  let fakePad = {
    id: "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)",
    connected: true,
    buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
    axes: [0, 0, 0, 0],
  };

  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { userAgent: "Mozilla/5.0", language: "en-US", getGamepads: () => [fakePad] },
  });
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: key =>
        key === "glint:controller:v1"
          ? JSON.stringify({
              glyphStyle: "auto",
              deadzone: 0.2,
              invertY: false,
              rumble: true,
              devices: {
                [fakePad.id]: {
                  buttons: { south: { type: "button", index: 2 } },
                },
              },
              games: {
                standalone: { dash: "rt" },
              },
            })
          : null,
      setItem: () => {},
      removeItem: () => {},
    },
  });

  try {
    const sdk = await Glint.init();
    sdk.input.defineActions([
      { id: "move", label: "Move", kind: "axis2d", default: "left_stick" },
      { id: "jump", label: "Jump", kind: "button", default: "south" },
      { id: "dash", label: "Dash", kind: "trigger", default: "east" },
    ]);

    assert.equal(sdk.input.getActionLabel("jump"), "Cross");
    assert.equal(sdk.input.getActionLabel("dash"), "R2");

    // Frame 1: physical button 2 (remapped to south -> jump) pressed + stick inside deadzone
    fakePad.buttons[2] = { pressed: true, value: 1 };
    fakePad.axes = [0.1, 0, 0, 0];
    const f1 = sdk.input.poll(0);
    assert.equal(f1.connected, true);
    assert.equal(f1.glyphStyle, "playstation");
    assert.equal(f1.pressed("jump"), true);
    assert.equal(f1.justPressed("jump"), true);
    assert.equal(f1.justReleased("jump"), false);
    assert.deepEqual(f1.actionAxis("move"), { x: 0, y: 0 });

    // Frame 2: jump held, stick pushed past deadzone, RT analog 0.8 -> dash pressed
    fakePad.axes = [0.6, 0, 0, 0];
    fakePad.buttons[7] = { pressed: true, value: 0.8 };
    const f2 = sdk.input.poll(0);
    assert.equal(f2.pressed("jump"), true);
    assert.equal(f2.justPressed("jump"), false);
    assert.equal(f2.pressed("dash"), true);
    assert.equal(f2.justPressed("dash"), true);
    assert.equal(f2.actionValue("dash"), 0.8);
    assert.ok(f2.actionAxis("move").x > 0.45 && f2.actionAxis("move").x < 0.55);

    // Frame 3: jump released
    fakePad.buttons[2] = { pressed: false, value: 0 };
    const f3 = sdk.input.poll(0);
    assert.equal(f3.pressed("jump"), false);
    assert.equal(f3.justReleased("jump"), true);
  } finally {
    _resetForTesting();
    Object.defineProperty(globalThis, "navigator", { configurable: true, value: origNav });
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: origStorage });
  }
});

test("CLI validator accepts valid inputs.gamepad actions and rejects duplicate ids or unknown defaults", () => {
  const tmp = mkdtempSync(join(tmpdir(), "fp-val-gp-"));
  writeFileSync(join(tmp, "index.html"), "<!doctype html><html><body>ok</body></html>");
  writeFileSync(
    join(tmp, "glint.json"),
    JSON.stringify({
      schemaVersion: 1,
      name: "Pad Test",
      version: "1.0.0",
      inputs: {
        supported: ["keyboard", "gamepad", "touch"],
        primary: "gamepad",
        touchPlayable: true,
        mobileOptimized: true,
        gamepad: {
          enabled: true,
          deadzone: 0.15,
          actions: [
            { id: "move", label: "Move", kind: "axis2d", default: "left_stick" },
            { id: "jump", label: "Jump", kind: "button", default: "south" },
          ],
        },
      },
    }),
  );
  try {
    const ok = validateBuild(tmp);
    assert.equal(ok.errors.length, 0);

    writeFileSync(
      join(tmp, "glint.json"),
      JSON.stringify({
        schemaVersion: 1,
        name: "Pad Test",
        version: "1.0.0",
        inputs: {
          supported: ["gamepad"],
          mobileOptimized: "yes",
          gamepad: {
            actions: [
              { id: "jump", label: "Jump", default: "south" },
              { id: "jump", label: "Jump 2", default: "bad_btn" },
            ],
          },
        },
      }),
    );
    const bad = validateBuild(tmp);
    assert.ok(bad.errors.some(e => /inputs\.mobileOptimized must be a boolean/i.test(e.message)));
    assert.ok(bad.errors.some(e => /Duplicate inputs\.gamepad action id/i.test(e.message)));
    assert.ok(bad.errors.some(e => /invalid default/i.test(e.message)));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("package metadata, subpath exports (./glint), and engine templates target @foundry-ykims/foundry v1.3.4", async () => {
  const pkg = JSON.parse(readFileSync(resolve(PKG_ROOT, "package.json"), "utf8"));
  assert.equal(pkg.name, "@foundry-ykims/foundry");
  assert.equal(pkg.version, "1.3.4");
  assert.equal(pkg.sideEffects, false);
  assert.equal(pkg.dependencies, undefined);
  assert.deepEqual(pkg.bin, {
    foundry: "bin/foundry.mjs",
    glint: "bin/glint.mjs",
  });
  assert.deepEqual(pkg.exports["./glint"], pkg.exports["."]);
  assert.equal(pkg.exports["./glint/browser"], "./dist/glint.js");
  assert.equal(pkg.exports["./browser"], "./dist/glint.js");

  // Verify self-referencing subpath import resolves cleanly in Node 20+
  const rootMod = await import("@foundry-ykims/foundry");
  const glintMod = await import("@foundry-ykims/foundry/glint");
  assert.equal(typeof rootMod.Glint?.init, "function");
  assert.equal(typeof glintMod.Glint?.init, "function");
  assert.equal(glintMod.Glint, rootMod.Glint);

  for (const engine of ["kaplay", "phaser", "threejs"]) {
    const tplPkg = JSON.parse(readFileSync(resolve(PKG_ROOT, "templates", engine, "package.json"), "utf8"));
    assert.equal(tplPkg.dependencies["@foundry-ykims/foundry"], "^1.3.4");
    const tplMain = readFileSync(resolve(PKG_ROOT, "templates", engine, "src/main.ts"), "utf8");
    assert.match(tplMain, /from "@foundry-ykims\/foundry\/glint"/);
  }
});

function runBin(binRelPath, args = [], { cwd = PKG_ROOT } = {}) {
  try {
    const stdout = execFileSync(process.execPath, [resolve(PKG_ROOT, binRelPath), ...args], {
      cwd,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    return { status: 0, stdout, stderr: "" };
  } catch (err) {
    return {
      status: typeof err.status === "number" ? err.status : 1,
      stdout: String(err.stdout || ""),
      stderr: String(err.stderr || ""),
    };
  }
}

test("bin/foundry.mjs handles help, version, glint validate, mcp, and non-TTY fallback", async () => {
  const helpRes = runBin("bin/foundry.mjs", ["--help"]);
  assert.equal(helpRes.status, 0);
  assert.match(helpRes.stdout, /@foundry-ykims\/foundry v1\.3\.4/);
  assert.match(helpRes.stdout, /foundry glint/);
  assert.match(helpRes.stdout, /foundry playtest/);
  assert.match(helpRes.stdout, /foundry mcp/);

  const verRes = runBin("bin/foundry.mjs", ["--version"]);
  assert.equal(verRes.status, 0);
  assert.match(verRes.stdout, /@foundry-ykims\/foundry v1\.3\.4/);

  const shortVerRes = runBin("bin/foundry.mjs", ["-v"]);
  assert.equal(shortVerRes.status, 0);
  assert.match(shortVerRes.stdout, /1\.3\.4/);

  // Non-TTY fallback prints non-interactive usage cleanly and exits 0
  const fallbackRes = runBin("bin/foundry.mjs", []);
  assert.equal(fallbackRes.status, 0);
  assert.match(fallbackRes.stdout, /Interactive terminal \(TTY\) not detected/i);
  assert.match(fallbackRes.stdout, /npx @foundry-ykims\/foundry glint validate/);

  // Non-TTY dry-run prints planned actions without touching files
  const dryRes = runBin("bin/foundry.mjs", ["setup", "--dry-run"]);
  assert.equal(dryRes.status, 0);
  assert.match(dryRes.stdout, /\[dry-run\] Planned Foundry setup/);

  // Direct glint shortcut still works
  const glintHelp = runBin("bin/glint.mjs", ["--help"]);
  assert.equal(glintHelp.status, 0);
  assert.match(glintHelp.stdout, /Glint CLI \(@foundry-ykims\/foundry\)/);

  // Unknown top-level glint subcommand prints helpful suggestion
  const wrongCmd = runBin("bin/foundry.mjs", ["validate", "."]);
  assert.equal(wrongCmd.status, 1);
  assert.match(wrongCmd.stderr, /Did you mean: npx @foundry-ykims\/foundry glint validate/);

  const tmp = mkdtempSync(join(tmpdir(), "foundry-cli-test-"));
  try {
    // foundry glint validate routes cleanly into Glint CLI
    const gameDir = join(tmp, "game");
    await initProject("vanilla-ts", gameDir);
    const valRes = runBin("bin/foundry.mjs", ["glint", "validate", gameDir, "--json"]);
    assert.equal(valRes.status, 0, valRes.stderr);
    const parsed = JSON.parse(valRes.stdout);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.performanceScore, 100);

    // foundry mcp prints both endpoints without writing
    const mcpPrint = runBin("bin/foundry.mjs", ["mcp"], { cwd: tmp });
    assert.equal(mcpPrint.status, 0);
    assert.ok(mcpPrint.stdout.includes(FOUNDRY_PUBLIC_MCP_URL));
    assert.ok(mcpPrint.stdout.includes(FOUNDRY_MEMBER_MCP_URL));
    assert.equal(existsSync(join(tmp, ".mcp.json")), false);

    // foundry mcp --write merges cleanly without clobbering existing servers
    const mcpFile = join(tmp, ".mcp.json");
    writeFileSync(
      mcpFile,
      JSON.stringify({ mcpServers: { custom: { type: "http", url: "https://example.invalid/mcp" } } }, null, 2),
      "utf8",
    );
    const mcpWrite = runBin("bin/foundry.mjs", ["mcp", "--write", "--dir", tmp]);
    assert.equal(mcpWrite.status, 0, mcpWrite.stderr);
    const written = JSON.parse(readFileSync(mcpFile, "utf8"));
    assert.equal(written.mcpServers.custom.url, "https://example.invalid/mcp");
    assert.equal(written.mcpServers["foundry-public"].url, FOUNDRY_PUBLIC_MCP_URL);
    assert.equal(written.mcpServers.foundry.url, FOUNDRY_MEMBER_MCP_URL);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("wizard.mjs module toggles respect disabled [coming soon] items and execution plans cover local, global, scaffold, and --dry-run", async () => {
  // Verify catalog definitions
  const byId = new Map(WIZARD_MODULES.map(m => [m.id, m]));
  assert.equal(byId.get("glint")?.defaultSelected, true);
  assert.equal(byId.get("glint")?.disabled, false);
  assert.equal(byId.get("mcp")?.disabled, false);
  assert.equal(byId.get("playtest")?.disabled, false);
  assert.equal(byId.get("courses")?.disabled, true);
  assert.equal(byId.get("marketplace")?.disabled, true);
  assert.deepEqual(WIZARD_SCOPES.map(s => s.id), ["local", "global", "scaffold"]);

  // Checkbox toggling + disabled guard (works for Set and Array without mutating input)
  const initialSet = new Set(["glint"]);
  const withMcp = toggleModule(initialSet, "mcp");
  assert.equal(initialSet.has("mcp"), false, "toggleModule must not mutate input");
  assert.deepEqual([...withMcp], ["glint", "mcp"]);

  const tryCourses = toggleModule(withMcp, "courses");
  assert.equal(tryCourses.has("courses"), false, "disabled courses module must not toggle on");
  const tryMarketplace = toggleModule(withMcp, "marketplace");
  assert.equal(tryMarketplace.has("marketplace"), false, "disabled marketplace module must not toggle on");

  const withoutGlint = toggleModule(["glint", "mcp"], "glint");
  assert.deepEqual(withoutGlint, ["mcp"]);
  assert.deepEqual(
    getAvailableScopes(withoutGlint).map(s => s.id),
    ["local", "global"],
    "scaffold scope only shows when glint is selected",
  );
  assert.deepEqual(
    getAvailableScopes(["glint"]).map(s => s.id),
    ["local", "global", "scaffold"],
  );

  // Guard: 0 selected enabled modules throws
  assert.throws(() => buildExecutionPlan({ modules: [], scope: "local" }), /at least one enabled module/i);
  assert.throws(() => buildExecutionPlan({ modules: ["courses", "marketplace"], scope: "local" }), /at least one enabled module/i);

  // Local plan WITH package.json (cross-platform win32 vs posix)
  const winLocalPlan = buildExecutionPlan({
    modules: ["glint", "mcp"],
    scope: "local",
    cwd: "/tmp/example-app",
    hasPackageJson: true,
    platform: "win32",
  });
  assert.equal(winLocalPlan.actions.length, 3);
  assert.equal(winLocalPlan.actions[0].type, "npm");
  assert.equal(winLocalPlan.actions[0].command, "npm.cmd");
  assert.equal(winLocalPlan.actions[0].shell, true);
  assert.deepEqual(winLocalPlan.actions[0].args, ["install", "@foundry-ykims/foundry@latest"]);
  assert.equal(winLocalPlan.actions[1].type, "write-glint-manifest");
  assert.equal(winLocalPlan.actions[2].type, "write-mcp");

  // Local plan WITHOUT package.json drops standalone glint.js and creates glint.json cleanly
  const htmlLocalPlan = buildExecutionPlan({
    modules: ["glint"],
    scope: "local",
    cwd: "/tmp/plain-html5",
    hasPackageJson: false,
    platform: "linux",
  });
  assert.equal(htmlLocalPlan.actions.length, 2);
  assert.equal(htmlLocalPlan.actions[0].type, "copy-browser-sdk");
  assert.equal(htmlLocalPlan.actions[1].type, "write-glint-manifest");

  // Global plan on POSIX
  const globalPlan = buildExecutionPlan({
    modules: ["glint", "mcp"],
    scope: "global",
    cwd: "/tmp/example-app",
    platform: "linux",
  });
  assert.equal(globalPlan.actions[0].type, "npm");
  assert.equal(globalPlan.actions[0].command, "npm");
  assert.equal(globalPlan.actions[0].shell, false);
  assert.deepEqual(globalPlan.actions[0].args, ["install", "--global", "@foundry-ykims/foundry@latest"]);
  assert.equal(globalPlan.actions[1].type, "print-mcp");

  // Scaffold plan with engine + targetDir + mcp
  const scaffoldPlan = buildExecutionPlan({
    modules: ["glint", "mcp"],
    scope: "scaffold",
    cwd: "/tmp/games",
    engine: "phaser",
    targetDir: "star-drifter",
  });
  assert.equal(scaffoldPlan.actions.length, 2);
  assert.equal(scaffoldPlan.actions[0].type, "scaffold");
  assert.equal(scaffoldPlan.actions[0].template, "phaser");
  assert.equal(scaffoldPlan.actions[1].type, "write-mcp");
  assert.match(scaffoldPlan.actions[1].filePath, /star-drifter[\\/]\.mcp\.json$/);

  // Dry-run executes nothing and writes no files
  const tmp = mkdtempSync(join(tmpdir(), "foundry-wizard-test-"));
  try {
    const dryLogs = [];
    let runnerCalls = 0;
    const dryPlan = buildExecutionPlan({
      modules: ["glint", "mcp"],
      scope: "local",
      cwd: tmp,
      hasPackageJson: false,
    });
    const dryResult = await executeWizardPlan(dryPlan, {
      dryRun: true,
      runner: () => {
        runnerCalls++;
        return { status: 0 };
      },
      logger: line => dryLogs.push(line),
    });
    assert.equal(dryResult.dryRun, true);
    assert.equal(dryResult.executed.length, 0);
    assert.equal(runnerCalls, 0);
    assert.equal(existsSync(join(tmp, "glint.js")), false);
    assert.equal(existsSync(join(tmp, "glint.json")), false);
    assert.equal(existsSync(join(tmp, ".mcp.json")), false);
    assert.ok(dryLogs.some(l => l.includes("[dry-run]")));

    // Real execution for plain HTML5 folder drops glint.js, creates glint.json from index.html title, and merges .mcp.json without clobbering
    writeFileSync(join(tmp, "index.html"), "<!doctype html><html><head><title>Spark Catch</title></head><body></body></html>", "utf8");
    writeFileSync(join(tmp, ".mcp.json"), JSON.stringify({ mcpServers: { existing: { url: "https://keep.me/mcp" } } }), "utf8");
    const execResult = await executeWizardPlan(dryPlan, { dryRun: false, logger: () => {} });
    assert.equal(execResult.ok, true);
    assert.equal(existsSync(join(tmp, "glint.js")), true);
    assert.equal(existsSync(join(tmp, "glint.json")), true);
    const createdManifest = JSON.parse(readFileSync(join(tmp, "glint.json"), "utf8"));
    assert.equal(createdManifest.name, "Spark Catch");
    assert.equal(createdManifest.schemaVersion, 1);
    const localValidation = validateBuild(tmp);
    assert.equal(localValidation.ok, true);
    assert.equal(localValidation.warnings.some(w => w.code === "GL002"), false);

    // Re-running keeps existing glint.json without overwriting user edits
    writeFileSync(join(tmp, "glint.json"), JSON.stringify({ ...createdManifest, name: "Custom Name" }, null, 2), "utf8");
    const rerunResult = await executeWizardPlan(dryPlan, { dryRun: false, logger: () => {} });
    assert.equal(rerunResult.ok, true);
    assert.equal(JSON.parse(readFileSync(join(tmp, "glint.json"), "utf8")).name, "Custom Name");
    const mcpAfter = JSON.parse(readFileSync(join(tmp, ".mcp.json"), "utf8"));
    assert.equal(mcpAfter.mcpServers.existing.url, "https://keep.me/mcp");
    assert.equal(mcpAfter.mcpServers["foundry-public"].url, FOUNDRY_PUBLIC_MCP_URL);
    assert.equal(mcpAfter.mcpServers.foundry.url, FOUNDRY_MEMBER_MCP_URL);

    // Real execution for scaffold creates a valid Glint project + .mcp.json
    const scPlan = buildExecutionPlan({
      modules: ["glint", "mcp"],
      scope: "scaffold",
      cwd: tmp,
      engine: "vanilla-ts",
      targetDir: "my-glint-game",
    });
    const scResult = await executeWizardPlan(scPlan, { dryRun: false, logger: () => {} });
    assert.equal(scResult.ok, true);
    const scDir = join(tmp, "my-glint-game");
    assert.equal(existsSync(join(scDir, "index.html")), true);
    assert.equal(existsSync(join(scDir, "glint.js")), true);
    assert.equal(existsSync(join(scDir, ".mcp.json")), true);
    assert.equal(validateBuild(scDir).ok, true);

    // Non-TTY runWizard with dryRun returns plan cleanly; without dryRun returns nonInteractive
    const nonTtyLogs = [];
    const fakeStream = { isTTY: false };
    const nonInt = await runWizard({ stdin: fakeStream, stdout: fakeStream, logger: l => nonTtyLogs.push(l) });
    assert.equal(nonInt.nonInteractive, true);
    assert.ok(nonTtyLogs.some(l => l.includes("npx @foundry-ykims/foundry")));

    const dryNonTty = await runWizard({
      dryRun: true,
      modules: ["glint"],
      scope: "global",
      cwd: tmp,
      stdin: fakeStream,
      stdout: fakeStream,
      logger: () => {},
    });
    assert.equal(dryNonTty.dryRun, true);
    assert.equal(dryNonTty.plan.scope, "global");

    // Verify direct writeMcpConfig helper refuses invalid JSON rather than clobbering
    const badDir = join(tmp, "bad-mcp");
    mkdirSync(badDir, { recursive: true });
    writeFileSync(join(badDir, ".mcp.json"), "{not-valid-json", "utf8");
    assert.throws(() => writeMcpConfig(badDir), /invalid JSON/i);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("wizard.mjs interactive TTY flow handles Space/Arrows/Enter, empty-selection guard, cancel, and restores terminal state", async () => {
  function createMockTty() {
    const rawCalls = [];
    const writes = [];
    const stdin = new EventEmitter();
    stdin.isTTY = true;
    stdin.isRaw = false;
    stdin.setRawMode = flag => {
      stdin.isRaw = !!flag;
      rawCalls.push(!!flag);
    };
    stdin.resume = () => {};
    stdin.pause = () => {};
    const stdout = {
      isTTY: true,
      columns: 100,
      write: chunk => {
        writes.push(String(chunk));
        return true;
      },
    };
    return { stdin, stdout, rawCalls, writes };
  }

  // Flow 1: uncheck glint, attempt Enter (blocked by guard), try Space on coming-soon courses, re-check glint, toggle mcp, confirm Step 1 & Step 2 in dry-run
  const tty1 = createMockTty();
  const logs1 = [];
  const run1 = runWizard({
    dryRun: true,
    cwd: PKG_ROOT,
    stdin: tty1.stdin,
    stdout: tty1.stdout,
    logger: l => logs1.push(l),
  });
  await new Promise(r => setImmediate(r));
  tty1.stdin.emit("data", Buffer.from(" "));      // uncheck glint (cursor 0)
  tty1.stdin.emit("data", Buffer.from("\r"));     // blocked by guard
  tty1.stdin.emit("data", Buffer.from("\x1b[B")); // move to mcp (cursor 1)
  tty1.stdin.emit("data", Buffer.from("\x1b[B")); // move to playtest (cursor 2)
  tty1.stdin.emit("data", Buffer.from("\x1b[B")); // move to courses (cursor 3, disabled)
  tty1.stdin.emit("data", Buffer.from(" "));      // disabled -> cannot toggle
  tty1.stdin.emit("data", Buffer.from("\x1b[A")); // back to playtest (cursor 2)
  tty1.stdin.emit("data", Buffer.from("\x1b[A")); // back to mcp (cursor 1)
  tty1.stdin.emit("data", Buffer.from(" "));      // check mcp
  tty1.stdin.emit("data", Buffer.from("\x1b[A")); // back to glint (cursor 0)
  tty1.stdin.emit("data", Buffer.from(" "));      // re-check glint
  tty1.stdin.emit("data", Buffer.from("\r"));     // confirm Step 1 -> enters Step 2
  await new Promise(r => setImmediate(r));
  tty1.stdin.emit("data", Buffer.from("\r"));     // confirm Step 2 ("This project (local)")
  const res1 = await run1;

  assert.equal(res1.ok, true);
  assert.equal(res1.dryRun, true);
  assert.deepEqual(res1.plan.modules, ["glint", "mcp"]);
  assert.equal(res1.plan.scope, "local");
  const out1 = tty1.writes.join("");
  assert.match(out1, /Select at least one enabled module/i);
  assert.match(out1, /coming soon/i);
  assert.ok(out1.includes("\x1b[?25l"), "hides cursor during TUI");
  assert.ok(out1.endsWith("\x1b[?25h") || out1.includes("\x1b[?25h"), "restores cursor on exit");
  assert.equal(tty1.stdin.isRaw, false, "restores raw mode to false");

  // Flow 2: cancel with 'q' restores cursor & raw mode cleanly
  const tty2 = createMockTty();
  const run2 = runWizard({
    dryRun: true,
    cwd: PKG_ROOT,
    stdin: tty2.stdin,
    stdout: tty2.stdout,
    logger: () => {},
  });
  await new Promise(r => setImmediate(r));
  tty2.stdin.emit("data", Buffer.from("q"));
  const res2 = await run2;
  assert.equal(res2.cancelled, true);
  assert.equal(tty2.stdin.isRaw, false);
  assert.ok(tty2.writes.join("").includes("\x1b[?25h"));
});

test("Local Emulator auto-increments ports when requested port or games port is already in use", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "fp-preview-busy-"));
  await initProject("vanilla-ts", tmp);

  const blocker1 = createServer((_req, res) => res.end("busy1"));
  const blocker2 = createServer((_req, res) => res.end("busy2"));
  await new Promise(r => blocker1.listen(0, "127.0.0.1", r));
  const busyPort = blocker1.address().port;
  let blocker2Bound = false;
  try {
    await new Promise((res, rej) => {
      blocker2.once("error", rej);
      blocker2.listen(busyPort + 1, "127.0.0.1", () => {
        blocker2Bound = true;
        res();
      });
    });
  } catch {
    // busyPort + 1 is already occupied by another process, which still exercises the busy-port fallback.
  }

  let preview;
  try {
    preview = await startPreview({ dir: tmp, port: busyPort, players: 1 });
    const hostPort = Number(new URL(preview.hostUrl).port);
    const gamesPort = Number(new URL(preview.gamesUrl).port);
    assert.ok(hostPort > busyPort, `expected hostPort (${hostPort}) > busyPort (${busyPort})`);
    assert.notEqual(gamesPort, hostPort);

    const [hostRes, gameRes] = await Promise.all([
      fetch(preview.hostUrl),
      fetch(`${preview.gamesUrl}/preview/b/dev/index.html`),
    ]);
    assert.equal(hostRes.status, 200);
    assert.equal(gameRes.status, 200);
  } finally {
    await preview?.close();
    await new Promise(r => blocker1.close(() => r()));
    if (blocker2Bound) await new Promise(r => blocker2.close(() => r()));
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("glint init and glint init . initialize an existing game folder without overwriting index.html", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "fp-init-existing-"));
  try {
    const customHtml = "<!doctype html><html><head><title>Spark Catch</title></head><body><canvas></canvas></body></html>";
    writeFileSync(join(tmp, "index.html"), customHtml, "utf8");
    writeFileSync(join(tmp, "game.js"), "console.log('my existing game');", "utf8");

    const initRes = runBin("bin/glint.mjs", ["init"], { cwd: tmp });
    assert.equal(initRes.status, 0, initRes.stderr);
    assert.equal(readFileSync(join(tmp, "index.html"), "utf8"), customHtml, "existing index.html must not be overwritten");
    assert.equal(existsSync(join(tmp, "glint.json")), true, "glint.json must be created");
    assert.equal(existsSync(join(tmp, "glint.js")), true, "glint.js must be added for plain HTML5 folder");
    const manifest = JSON.parse(readFileSync(join(tmp, "glint.json"), "utf8"));
    assert.equal(manifest.name, "Spark Catch");
    assert.equal(manifest.schemaVersion, 1);

    const report = validateBuild(tmp);
    assert.equal(report.ok, true);
    assert.equal(report.warnings.length, 0);
    assert.equal(report.performanceScore, 100);

    // Calling `glint init .` must also succeed cleanly without treating "." as a template name or clobbering glint.json
    writeFileSync(join(tmp, "glint.json"), JSON.stringify({ ...manifest, name: "Edited Name" }, null, 2), "utf8");
    const dotRes = runBin("bin/glint.mjs", ["init", "."], { cwd: tmp });
    assert.equal(dotRes.status, 0, dotRes.stderr);
    assert.equal(JSON.parse(readFileSync(join(tmp, "glint.json"), "utf8")).name, "Edited Name");
    assert.equal(readFileSync(join(tmp, "index.html"), "utf8"), customHtml);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
