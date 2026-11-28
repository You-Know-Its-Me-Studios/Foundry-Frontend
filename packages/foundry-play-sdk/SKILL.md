---
name: foundry-play-sdk
description: Build, optimize, test, certify, and upload browser games (single-player and online/local multiplayer) to Foundry Play (play.joinfoundry.xyz) using JS/TS, Phaser, Three.js, KAPLAY, Godot 4.3+, or Unity WebGL.
---

# Foundry Play Game Development & Publishing Skill

Use this skill whenever building, porting, optimizing, debugging, or uploading a browser game targeting **Foundry Play** (`https://play.joinfoundry.xyz`).

## 0. Always Ensure the Latest `@foundry-play/sdk` Package First
Before scaffolding, validating, or uploading, make sure the developer has the latest `@foundry-play/sdk` release (Node.js 20+):
- Check the latest version on npm: `npm view @foundry-play/sdk version`
- Run the always-latest CLI from any folder (bypasses stale `npx` caches and works outside initialized projects):
  `npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play <command>`
- Update a project's local dependency: `npm install @foundry-play/sdk@latest`
- Update a global CLI install: `npm install --global @foundry-play/sdk@latest`
- Never tell the user to run bare `npx foundry-play ...` in an uninitialized folder; `@foundry-play/sdk` is scoped, so bare `npx foundry-play` fails unless it is already in `node_modules`.

## 1. Pull Live Rules & API Docs via Foundry MCP First
Foundry exposes complete, progressive-disclosure SDK docs on its **unauthenticated public MCP server**:
- **Public MCP URL:** `https://api.joinfoundry.xyz/mcp/public`
- **Public Read-Only Tools:**
  1. `play_sdk_rules(section?)` (`all` | `limits` | `sandbox` | `manifest` | `multiplayer` | `cli` | `publishing`) - Hard constraints, performance budgets, Brotli repackaging tiers, Package X-Ray rules, CSP sandbox rules, multiplayer + built-in Room chat/voice rules, full CLI flags, and Play Studio publishing workflow.
  2. `play_sdk_api(topic?)` (`all` | `overview` | `lifecycle` | `meter` | `demo` | `system` | `player` | `saves` | `achievements` | `leaderboards` | `multiplayer` | `input`) - Exact `@foundry-play/sdk` TypeScript signatures and snippets.
  3. `play_sdk_engine_guide(engine)` (`vanilla` | `phaser` | `threejs` | `pixijs` | `kaplay` | `godot` | `unity` | `wasm`) - Step-by-step presets and export settings.
  4. `play_sdk_diagnose(code)` - Exact fixes for CLI validator codes (`FP001`-`FP014`, `FP101`-`FP104`) and runtime sandbox errors.
- **Authenticated Play Studio MCP Tools** (`https://api.joinfoundry.xyz/mcp`, requires `marketplace:read` / `marketplace:write`):
  5. `play_list_my_games()` - Lists all Play Studio games you manage (drafts and published).
  6. `play_studio_game_config(gameIdOrSlug)` - Reads revision, editable metadata, real achievement keys, leaderboard IDs/bounds, build status, Package X-Ray findings, and `publishChecklist`.
  7. `play_create_game(title, slug?)` - Creates a new Play Studio draft game.
  8. `play_update_game(gameIdOrSlug, revision?, ...)` - Updates title, slug, description, genres, controls, orientation, price, cover/screenshots, and patch notes.
  9. `play_upsert_achievement(...)` and `play_upsert_leaderboard(...)` - Syncs achievement and leaderboard definitions in Play Studio with your game code.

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
6. **Isolated Cloud Saves:** Use `sdk.saves.load(slot)` / `sdk.saves.save(slot, data)` / `list()` / `delete(slot)` (4 slots, 1 MB total, auto guest-to-account migration) instead of raw `localStorage`.
7. **Multiplayer (Online + Local):**
   - Never use `new WebSocket()` or `new RTCPeerConnection()` inside the iframe (blocked by CSP).
   - Use `sdk.multiplayer.createRoom / joinRoom / quickJoin / listRooms / openInviteDialog` (2-16 active players + up to 32 spectators, 20 msg/s cap, 4 KB/msg, `Uint8Array` binary frames for high-frequency snapshots).
   - Check `sdk.multiplayer.getPendingInviteCode()` on startup to auto-join `?room=CODE` invite links.
   - Always subscribe to `room.onHostChange((newHostId, isSelfHost) => ...)` so gameplay survives host disconnect or tab switch.
   - **Built-in Room Text & Voice Chat:** Foundry Play automatically renders a collapsible right-hand Room, Text Chat, and Voice Chat sidebar beside the game frame for games with `multiplayer.online.enabled: true`. Creators do NOT need to build in-game chat or voice UI; just ensure the game fills `100%` of its iframe cleanly on live resize when players collapse or expand the sidebar.
8. **Threads / Advanced Mode:** Keep `capabilities.threads: false` (default) unless `SharedArrayBuffer` / multithreaded WASM is strictly required (Godot 4.3+ should use single-threaded Web export by default).
9. **Universal Controller Support & Button Remapping:** Add `"gamepad"` to `inputs.supported` and declare `inputs.gamepad.actions` in `foundry-play.json` (or call `sdk.input.defineActions(...)`), then read remapped actions each frame via `sdk.input.poll(0)` (`pressed`, `justPressed`, `actionValue`, `actionAxis`, `getActionLabel`, `rumble`). Foundry Play renders an in-game Controller button and an Account controller hub where players can map any USB/Bluetooth controller and rebind actions live without page reload.

## 3. Build, Preview, and Validate Workflow
1. Scaffold: `npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play init [vanilla-ts|phaser|threejs|kaplay|multiplayer-ts|godot|unity] [dir]`
2. Test locally with exact production CSP & Multi-Player Room Lab:
   `npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play preview [buildDir] --players 2`
3. Certify before shipping:
   `npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play validate [buildDir] --json`
4. Fix all `FP001`-`FP014` errors until `ok: true` and aim for `loadsFast: true`.

## 4. Uploading & Publishing From Your Coding Agent ("Upload this to Foundry Play")
When the developer asks you to upload or publish their game to Foundry Play, follow this guided workflow instead of guessing metadata or silently uploading incomplete packages:

### Step 1: Inspect the Project & Account First
Run:
```bash
npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play publish [buildDir] --inspect --json
```
This returns:
- Detected build output folder (`buildTarget`), `foundry-play.json`, suggested `title` and `version`, and local validation status.
- `candidateImages` and `coverCandidates` discovered across the repo (with exact pixel dimensions and whether each image passes Play's `16:10`, at least `640x400` cover rule).
- Whether `FOUNDRY_API_TOKEN` is configured, and (when configured) `existingGames` in their Play Studio account.

### Step 2: Interview the Developer (Ask Once, Concisely)
Pre-fill everything you already discovered from `foundry-play.json`, `package.json`, and the project files, and ask the developer to confirm or answer anything missing:
1. **New game or updating an existing game?**
   - If updating: confirm which existing game (`id` or `slug`), ask for optional **update / patch notes**, and (if the game is already rated) ask whether this build changes content in a way that affects its content rating (`--content-changed true|false`).
2. **Package & Storefront Basics:**
   - **Title** (2-120 chars), **Version** (semver like `1.0.0`), and optional **URL slug** (3-48 lowercase letters, numbers, single hyphens).
   - **About / Description** (at least 20 characters required before publishing).
   - **Genres** (1 to 3 from `action, adventure, arcade, platformer, puzzle, strategy, simulation, rpg, racing, sports, shooter, horror, card, rhythm, idle, casual, educational, sandbox`).
   - **Controls** (`keyboard`, `gamepad`, `touch`), **Orientation** (`landscape`, `portrait`, `any`), whether it is **Optimized for Mobile** (`--mobile-optimized true|false`; all games stay playable on desktop), and **Price** (`free` or dollar price like `4.99`, minimum `$0.50`).
3. **Cover / Product Image & Screenshots (Always Ask Explicitly):**
   - Play covers must be **16:10** and at least **640x400** (PNG, JPEG, WebP, or GIF, up to 10 MB).
   - If `coverCandidates` were found in the project, list them with dimensions and ask: *"Should I use one of these images as the cover, use another image file path, or skip and let you upload images manually in Play Studio?"*
   - If project images exist but none are 16:10 >= 640x400, tell the developer their dimensions and ask whether they want you to create a 16:10 cropped/resized copy, provide another file, or upload manually on the site.
   - If no images were found, ask whether they have a cover image path (and optional up to 8 screenshots) or prefer to upload images manually once the game is on Foundry Play (`--skip-cover`).
4. **Foundry Personal Token (if `tokenConfigured` is `false`):**
   - Ask the developer to set `FOUNDRY_API_TOKEN` (or provide a personal token `fdy_...`) with **Marketplace write** (`marketplace:write`) access, created at `https://joinfoundry.xyz/workspace/agents`.

### Step 3: Build, Validate, and Upload
1. Ensure the production build is up to date (run the project's build command if applicable) and that `foundry-play.json` has the confirmed name, version, controls, and orientation.
2. Run `npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play validate <buildDir> --json` and fix any blocking `FP001`-`FP014` errors before uploading.
3. Run the non-interactive publisher command:
   ```bash
   npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play publish <buildDir> \
     --create \
     --title "My Game" \
     --version "1.0.0" \
     --description "Fast-paced browser arena shooter with online rooms." \
     --genres "action,arcade" \
     --controls "keyboard,gamepad" \
     --orientation "landscape" \
     --price "free" \
     --cover ./assets/cover.png \
     --json
   ```
   (Use `--game <id-or-slug>` instead of `--create` when updating an existing game, `--skip-cover` if the developer wants to upload cover art manually on the site, `--screenshots a.png,b.png` for screenshots, and `--notes "..." --content-changed false` for build updates.)
4. If the game uses achievements or leaderboards, sync their definitions in Play Studio via `play_upsert_achievement` / `play_upsert_leaderboard` (or `PUT /api/play/studio/games/:id/achievements`).

### Step 4: Hand Off the Play Studio Link & Checklist
Report:
- Build validation & server inspection results (`performanceScore`, `loadsFast`, Brotli savings).
- Whether cover/screenshots were uploaded or skipped for manual upload.
- Direct Play Studio link (`https://play.joinfoundry.xyz/studio/games/<gameId>`, also listed under **Waiting to publish** at `https://play.joinfoundry.xyz/studio`) and any remaining items from `publishChecklist` (new games always require the developer to complete **content rating questions**, **rights confirmation**, any skipped cover art, paid seller setup if paid, and click **Publish** in Play Studio; updates to an already-published game go live automatically once inspection passes).
