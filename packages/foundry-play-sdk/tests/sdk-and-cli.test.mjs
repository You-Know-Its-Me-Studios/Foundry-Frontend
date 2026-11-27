import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, constants as zlibConstants } from "node:zlib";
import { initProject } from "../src/cli/init.mjs";
import { startPreview } from "../src/cli/preview.mjs";
import { packCleanZip } from "../src/cli/upload.mjs";
import { validateBuild } from "../src/cli/validate.mjs";

const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("built @foundry-play/sdk browser bundle stays under 5 KB Brotli-11 and exports FoundryPlay", () => {
  const bundle = readFileSync(resolve(PKG_ROOT, "dist/foundry-play.js"));
  const br = brotliCompressSync(bundle, {
    params: {
      [zlibConstants.BROTLI_PARAM_QUALITY]: 11,
      [zlibConstants.BROTLI_PARAM_MODE]: zlibConstants.BROTLI_MODE_TEXT,
    },
  });
  assert.ok(bundle.length > 500, "bundle should not be empty");
  assert.ok(br.length <= 5120, `expected Brotli size <= 5120 bytes, got ${br.length}`);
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
