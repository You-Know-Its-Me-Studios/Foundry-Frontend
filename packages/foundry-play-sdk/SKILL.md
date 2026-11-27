---
name: foundry-play-sdk
description: Build, optimize, test, and certify browser games (single-player and online/local multiplayer) for Foundry Play (play.joinfoundry.xyz) using JS/TS, Phaser, Three.js, KAPLAY, Godot 4.3+, or Unity WebGL.
---

# Foundry Play Game Development Skill

Use this skill whenever building, porting, optimizing, or debugging a browser game targeting **Foundry Play** (`https://play.joinfoundry.xyz`).

## 1. Pull Live Rules & API Docs via Foundry MCP First
Foundry exposes progressive-disclosure SDK docs on its **unauthenticated public MCP server**:
- **Public MCP URL:** `https://api.joinfoundry.xyz/mcp/public`
- **Tools:**
  1. `play_sdk_rules(topic?)` - Hard constraints, performance budgets, CSP sandbox rules, Brotli-11 repackaging, and multiplayer rules.
  2. `play_sdk_api(module?)` - Exact `@foundry-play/sdk` TypeScript signatures for `lifecycle`, `meter`, `demo`, `system`, `player`, `saves`, `achievements`, `leaderboards`, and `multiplayer`.
  3. `play_sdk_engine_guide(engine)` - Step-by-step presets for `vanilla-ts`, `phaser`, `threejs`, `kaplay`, `godot4`, `unity-webgl`, and `multiplayer`.
  4. `play_sdk_diagnose(error_code_or_symptom)` - Exact fixes for validator codes (`FP001`-`FP014`, `FP101`-`FP104`) and runtime sandbox errors.
  5. `play_studio_game_config(gameIdOrSlug)` (authenticated `/mcp`, `marketplace:read`) - Inspects your game's live achievements, leaderboards, and build metrics.

## 2. Hard Platform Rules (Never Violate)
1. **Zero External Network:** `games.joinfoundry.xyz` enforces `connect-src 'self'` and `script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:`. Bundle EVERY script, font, texture, shader, and audio file inside the ZIP using relative paths (`./assets/...`). Never load Google Fonts, CDNs, analytics, or external APIs.
2. **ZIP Root Layout:** Put `index.html` and `foundry-play.json` (`$schema`: `https://play.joinfoundry.xyz/schemas/play-manifest-v1.json`) at the ZIP root. Strip `.DS_Store`, `__MACOSX`, `Thumbs.db`, and `.map` files.
3. **Performance Budgets:**
   - Initial boot: `<= 5 MB` compressed earns the **"Loads Fast"** badge; `> 15 MB` warns; `> 30 MB` is rejected.
   - Total build: `<= 250 MB` compressed (`<= 500 MB` unzipped), `<= 30 MB` per file, `<= 1,500` files, `sdk.lifecycle.ready()` within 15s.
   - Export **uncompressed** by default so Play automatically applies **Brotli-11** repackaging once on upload.
4. **Mandatory Lifecycle & Master Mute:**
   - Call `const sdk = await FoundryPlay.init()`, report `sdk.lifecycle.loadingProgress(0..1)`, and call `sdk.lifecycle.ready()` once the first frame is interactive.
   - Subscribe to `sdk.lifecycle.onPause()` and `sdk.lifecycle.onResume()`: halt `requestAnimationFrame` / physics / audio immediately on pause and flush saves.
   - Read `sdk.system.isMuted()` on boot and subscribe to `sdk.system.onMuteChange(muted)` to toggle master audio gain cleanly.
5. **Rendering & Responsiveness:**
   - Fill `100%` of the viewport (`100vw x 100vh`) with `ResizeObserver`.
   - Clamp canvas DPR to `Math.min(2, sdk.system.getHints().maxDpr)`.
6. **Isolated Cloud Saves:** Use `sdk.saves.load/save/list/delete` (4 slots, 1 MB total, auto guest-to-account migration) instead of raw `localStorage`.
7. **Multiplayer (Online + Local):**
   - Never use `new WebSocket()` or `new RTCPeerConnection()` inside the iframe (blocked by CSP).
   - Use `sdk.multiplayer.createRoom / joinRoom / quickJoin / openInviteDialog` (2-16 active players + up to 32 spectators, 20 msg/s cap, 4 KB/msg, `Uint8Array` binary frames for high-frequency snapshots).
   - Check `sdk.multiplayer.getPendingInviteCode()` on startup to auto-join `?room=CODE` invite links.
   - Always subscribe to `room.onHostChange((newHostId, isSelfHost) => ...)` so gameplay survives host disconnect or tab switch.
8. **Threads / Advanced Mode:** Keep `capabilities.threads: false` (default) unless `SharedArrayBuffer` / multithreaded WASM is strictly required (Godot 4.3+ should use single-threaded Web export by default).

## 3. Standard Development & Verification Workflow
1. Scaffold: `npx foundry-play init [vanilla-ts|phaser|threejs|kaplay|multiplayer-ts|godot|unity]`
2. Test locally with exact production CSP & Multi-Player Room Lab:
   `npx foundry-play preview --players 2`
3. Certify before shipping:
   `npx foundry-play validate --json`
4. Fix all `FP001`-`FP014` errors until `ok: true` and aim for `loadsFast: true`.
