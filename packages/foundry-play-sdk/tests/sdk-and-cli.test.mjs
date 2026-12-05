import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, constants as zlibConstants } from "node:zlib";
import { inspectImageFile, scanProjectImages } from "../src/cli/images.mjs";
import { initProject } from "../src/cli/init.mjs";
import { startPreview } from "../src/cli/preview.mjs";
import { inspectProjectForPublish, parsePriceToCents, publishGame } from "../src/cli/publish.mjs";
import { estimateBuildProgress, formatProgressBar, packCleanZip } from "../src/cli/upload.mjs";
import { validateBuild } from "../src/cli/validate.mjs";

const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("built @foundry-play/sdk browser bundle stays under 7 KB Brotli-11 and exports FoundryPlay", () => {
  const bundle = readFileSync(resolve(PKG_ROOT, "dist/foundry-play.js"));
  const br = brotliCompressSync(bundle, {
    params: {
      [zlibConstants.BROTLI_PARAM_QUALITY]: 11,
      [zlibConstants.BROTLI_PARAM_MODE]: zlibConstants.BROTLI_MODE_TEXT,
    },
  });
  assert.ok(bundle.length > 500, "bundle should not be empty");
  assert.ok(br.length <= 7168, `expected Brotli size <= 7168 bytes, got ${br.length}`);
  assert.match(bundle.toString("utf8"), /FoundryPlay/);
});

test("SDK runtime works in standalone fallback without crashing", async () => {
  const sdkMod = await import("../dist/index.mjs");
  sdkMod._resetForTesting();
  const sdk = await sdkMod.FoundryPlay.init();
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


test("CLI validate catches FP003 external URL, FP004 raw WebSocket, FP005 root-absolute path, FP010 bad ext, FP103/FP104 warnings", () => {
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
    assert.ok(errCodes.has("FP003"));
    assert.ok(errCodes.has("FP004"));
    assert.ok(errCodes.has("FP005"));
    assert.ok(errCodes.has("FP010"));
    assert.ok(warnCodes.has("FP103"));
    assert.ok(warnCodes.has("FP104"));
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

    if (req.method === "GET" && url.pathname === "/api/play/studio/games") {
      return json(200, { items: [] });
    }
    if (req.method === "POST" && url.pathname === "/api/play/studio/games") {
      const parsed = JSON.parse(body.toString("utf8"));
      state.created = parsed;
      return json(201, {
        game: { id: "game-1", slug: "orbit-rush", title: parsed.title, state: "draft", revision: 1, screenshots: [], manifest: null },
        studioUrl: "https://glint.joinfoundry.xyz/studio/game-1",
        playUrl: "https://glint.joinfoundry.xyz/games/orbit-rush",
        publishChecklist: { ready: false, missing: ["a build", "a cover image"] },
        uploads: {},
      });
    }
    if (req.method === "POST" && url.pathname === "/api/play/studio/media") {
      state.uploadedMedia++;
      return json(201, { id: `media-${state.uploadedMedia}`, inspectionState: "passed" });
    }
    if (req.method === "PATCH" && url.pathname === "/api/play/studio/games/game-1") {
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
        studioUrl: "https://glint.joinfoundry.xyz/studio/game-1",
        playUrl: "https://glint.joinfoundry.xyz/games/orbit-rush",
        publishChecklist: { ready: false, missing: ["answers to the content rating questions"] },
        uploads: {},
      });
    }
    if (req.method === "POST" && url.pathname === "/api/play/studio/games/game-1/uploads/build") {
      return json(200, { id: "upload-1", partSize: 10 * 1024 * 1024, partCount: 1, parts: [] });
    }
    if (req.method === "POST" && url.pathname === "/api/play/studio/uploads/upload-1/part") {
      const addr = server.address();
      return json(200, { url: `http://127.0.0.1:${addr.port}/r2/part-1` });
    }
    if (req.method === "POST" && url.pathname === "/api/play/studio/uploads/upload-1/complete") {
      state.completedParts = JSON.parse(body.toString("utf8")).parts;
      state.uploadDone = true;
      return json(200, { id: "upload-1", state: "inspecting" });
    }
    if (req.method === "GET" && url.pathname === "/api/play/studio/games/game-1") {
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
        studioUrl: "https://glint.joinfoundry.xyz/studio/game-1",
        playUrl: "https://glint.joinfoundry.xyz/games/orbit-rush",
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
    assert.equal(published.studioUrl, "https://glint.joinfoundry.xyz/studio/game-1");
    assert.equal(state.patched[0].coverMediaId, "media-1");
    assert.deepEqual(state.patched[0].genres, ["action", "arcade"]);
    assert.equal(state.patched[0].mobileOptimized, true);
    const syncedManifest = JSON.parse(readFileSync(join(gameDir, "foundry-play.json"), "utf8"));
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
  const tmp = mkdtempSync(join(tmpdir(), "foundry-play-zip-inspect-"));
  const srcDir = join(tmp, "src-build");
  const hiddenDir = join(tmp, ".claude", "tmp");
  mkdirSync(srcDir, { recursive: true });
  mkdirSync(hiddenDir, { recursive: true });
  writeFileSync(join(srcDir, "index.html"), "<!doctype html><html><body>OK</body></html>");
  writeFileSync(
    join(srcDir, "foundry-play.json"),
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
  const zipPath = join(tmp, "voltbreach-foundry-play.zip");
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
  const { FoundryPlay, _resetForTesting } = await import("../dist/index.mjs");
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
        key === "foundry-play:controller:v1"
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
    const sdk = await FoundryPlay.init();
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
    join(tmp, "foundry-play.json"),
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
      join(tmp, "foundry-play.json"),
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
