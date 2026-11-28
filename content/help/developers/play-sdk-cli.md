---
title: "CLI and Local Emulator"
description: "Every foundry-play command: init, preview with the Local Emulator and Multi-Player Room Lab, validate with its full error and warning code table, and upload."
keywords: [foundry-play, cli, init, preview, validate, upload, local emulator, room lab, performance score, loads fast, error codes, FP001, FP101, json report]
---

The `foundry-play` command ships in the `@foundry-play/sdk` package. It scaffolds starters, runs your build in a Local Emulator with Play's exact sandbox, and checks a build against Play's rules before you upload it.

## Install and Update the CLI

The CLI needs Node.js 20 or later. Always make sure you are on the latest `@foundry-play/sdk` release before starting or uploading:

```bash
# Check latest published version on npm
npm view @foundry-play/sdk version

# Install or update globally
npm install --global @foundry-play/sdk@latest
foundry-play help
```

Without a global install, run the always-latest release from any folder (bypassing stale `npx` caches):

```bash
npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play <command>
```

In a project that has `@foundry-play/sdk` as a dependency, update it with `npm install @foundry-play/sdk@latest`, after which `npx foundry-play <command>` runs that local copy. Because `@foundry-play/sdk` is scoped, bare `npx foundry-play` fails in folders where the package isn't installed.

```text
foundry-play init [template] [dir]
foundry-play preview [dir] [--port <port>] [--players <n>] [--advanced]
foundry-play validate [dir|zip] [--json]
foundry-play games [--token <fdy_...>] [--api <url>] [--json]
foundry-play publish [dir|zip] [--inspect | --interactive | --create | --game <id|slug>] [options]
foundry-play upload [dir|zip] --game <id|slug> [--token <fdy_...>] [--slot build|demo] [--notes <text>] [--content-changed true|false] [--no-wait] [--json]
```

Flags take a value after a space or an equals sign: `--port 5000` or `--port=5000`.

## `init`

```bash
foundry-play init [template] [dir]
```

Copies a starter into `dir` (default: the current folder) and adds `foundry-play.js`, the browser build of the SDK. For `unity`, that file goes into `WebGLTemplate/`. Files with the same names in `dir` are overwritten, so scaffold into a new folder if you're unsure. The template defaults to `vanilla-ts`.

| Template | Files | Next step |
| --- | --- | --- |
| `vanilla-ts` | `index.html`, `main.js`, `foundry-play.json` | `foundry-play preview <dir>` |
| `multiplayer-ts` | `index.html`, `main.js`, `foundry-play.json` | `foundry-play preview <dir> --players 2` |
| `phaser` | `package.json`, `vite.config.ts`, `index.html`, `src/main.ts`, `foundry-play.json` | `npm install`, `npm run build`, then preview `dist` |
| `threejs` | Same layout as `phaser` | Same as `phaser` |
| `kaplay` | Same layout as `phaser` | Same as `phaser` |
| `godot` | `FoundryPlay.gd`, `export_presets.cfg`, `foundry-shell.html`, `foundry-play.json` | See [Godot 4.3+](/help/developers/play-sdk-godot) |
| `unity` | `FoundryPlay.jslib`, `FoundryPlay.cs`, `WebGLTemplate/index.html`, `foundry-play.json` | See [Unity WebGL](/help/developers/play-sdk-unity) |

The Vite starters need a build before you preview them, because their `index.html` loads TypeScript source. See [Web Engines](/help/developers/play-sdk-web-engines).

## `preview`

```bash
foundry-play preview [dir] [--port <port>] [--players <n>] [--advanced]
```

Starts the Local Emulator for the build in `dir` (default: the current folder) and prints its addresses. Open the Emulator address in your browser.

| Flag | Default | Meaning |
| --- | --- | --- |
| `--port <port>` | `4173` | Port for the Emulator page. Your game is served from the next port up, as a separate origin. |
| `--players <n>` | `1` | How many player panes to open at the start, 1 to 4. |
| `--advanced` | Off | Serves the game and the Emulator with `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy`, as Play does for [advanced mode](/help/developers/play-sdk-platform-rules#advanced-mode-for-threads). It's also on when `capabilities.threads` is `true` in `foundry-play.json`. |

With the defaults, the Emulator is at `http://127.0.0.1:4173` and your game at `http://127.0.0.1:4174`. Your files are served with Play's production Content Security Policy and caching turned off, so reload after each change. The entry page comes from `entry` in `foundry-play.json`, or `index.html`.

If the build folder has no `foundry-play.js`, the Emulator serves the package's own copy. Play doesn't, so make sure the file is in your build if `index.html` loads it.

### Multi-Player Room Lab

Each pane is a separate player (Player 1, Player 2 and so on) with its own SDK connection. The toolbar works on every pane at once:

| Control | What it does |
| --- | --- |
| Mute | Toggles master mute, firing `sdk.system.onMuteChange`. |
| Pause / Resume | Pauses with reason `host_overlay`, then resumes. |
| + Spawn Player | Opens another pane. Its `getPendingInviteCode()` returns the most recent room code, so a game that joins pending invites joins that room. |
| Drop Room Host | Closes the current host's connection to test host migration. |
| Mode | Switches the meter between Free (5h/mo), Demo (15m), Owned and Play Pass, firing `sdk.meter.onUpdate`. |
| Latency | Adds 0, 60 or 150 ms to room messages. |
| Signed-in | Whether panes opened from now on start signed in. |
| Clear Saves | Empties the Emulator's saves. |

The side panel shows the sandbox status, the current saves and unlocked achievements, and a log of SDK events such as `ready()`, saves, unlocks, score submissions and room changes. `openInviteDialog()` shows the room code in a toast.

### What the Emulator Simulates

- **Same as Play:** the Content Security Policy, the frame's sandbox and permissions, a separate origin for your game, the SDK handshake, pause, mute and meter events, and the room message format, including binary frames and host migration.
- **Simplified:** saves, achievements and leaderboards live in memory, are shared by all panes and are cleared when the Emulator stops. Any achievement or leaderboard key works, defined in Play Studio or not. `demo.isDemo()` is `true` for panes that start while Demo mode is selected. Meter times don't count down. `openPurchaseModal()` resolves with `{ purchased: false }`.
- **Not enforced:** the 15-second `ready()` limit, save slot and size limits, and the relay's rate and state size limits (the SDK's own 20-per-second and 4 KB checks on `send()` still apply). Locked rooms still accept joins, and `invite_only` rooms show up in quick join.
- **Different:** room codes are 6 characters instead of 4, and a message sent to `"all"` also comes back to its sender. On Play, `"all"` reaches everyone except the sender.

## `validate`

```bash
foundry-play validate [dir|zip] [--json]
```

Checks a build folder or ZIP (default: the current folder) without running it. Point it at the build output, such as `dist`, not your source folder: source files like `.ts` fail the file type check. When validating a folder, `node_modules` and `.git` are skipped.

The command exits with code 1 if there are errors, so you can use it in scripts and CI.

### Report

```text
Foundry Play Build Validation: PASS
Target: /home/me/my-game
Files: 4 / 1500 | Est. Initial Boot: 0.01 MB | Est. Total: 0.01 MB
Performance Score: 100/100 | Loads Fast Badge: YES (<= 5 MB)
```

Errors (blocking) and Warnings (recommended) follow, one per line, with the code, the message and the file when there is one.

- **Est. Initial Boot** and **Est. Total** are compressed size estimates. How they're measured is in [Budgets](/help/developers/play-sdk-platform-rules#budgets).
- **Performance Score** starts at 100 and loses 20 points per error, 5 per warning, 15 if the initial boot estimate is over 15 MB (or 5 if it's over 5 MB) and 5 for more than 500 files.
- **Loads Fast Badge** is YES when there are no errors and the initial boot estimate is 5 MB or less.

Play works out its own score and badge when you upload. See [Loads Fast and Performance Score](/help/developers/play-sdk-platform-rules#loads-fast-and-performance-score).

### JSON Output

`--json` prints the full report as JSON instead, which suits scripts and AI agents.

```json
{
  "ok": true,
  "target": "/home/me/my-game",
  "fileCount": 5,
  "totalRawBytes": 41984,
  "estimatedTransferBytes": 9216,
  "estimatedInitialBootBytes": 6144,
  "loadsFast": true,
  "performanceScore": 95,
  "manifest": { "schemaVersion": 1, "name": "My Game", "version": "1.0.0" },
  "errors": [],
  "warnings": [
    { "severity": "warn", "code": "FP104", "message": "Found 1 .map source map file(s). Strip source maps from production builds to reduce size.", "file": null }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `ok` | `true` when there are no errors. |
| `target` | The absolute path checked. |
| `fileCount` | Files counted, not including OS junk. |
| `totalRawBytes` | Uncompressed size of those files. |
| `estimatedTransferBytes` | Estimated compressed size of the whole build. |
| `estimatedInitialBootBytes` | Estimated compressed size of the initial boot payload. |
| `loadsFast` | The validator's Loads Fast result. |
| `performanceScore` | 0 to 100. |
| `manifest` | The parsed `foundry-play.json`, or `null`. |
| `errors`, `warnings` | Findings, each with `severity` (`"error"` or `"warn"`), `code`, `message` and `file` (a path, or `null`). |

### Error and Warning Codes

Codes from FP001 to FP014 are mostly errors; codes from FP101 to FP104 are always warnings. FP003, FP004, FP005, FP012, FP013, FP014, FP102 and FP103 come from scanning `.html`, `.htm`, `.js`, `.mjs` and `.css` files up to 4 MB.

| Code | Severity | Meaning | How to fix it |
| --- | --- | --- | --- |
| FP001 | Error | The entry page (`index.html`, or the manifest's `entry`) isn't at the top level of the build. | Put `index.html` at the top level of the folder or ZIP, not inside a subfolder. |
| FP002 | Warning when `foundry-play.json` is missing; error when it isn't valid JSON or a field is wrong | The manifest is missing or invalid. The message names the problem, such as an unknown property, `schemaVersion must be 1.` or `version must use semver format like "1.0.0".` | Add `foundry-play.json` next to `index.html` and fix the field named. See the [Manifest Reference](/help/developers/play-sdk-manifest). |
| FP003 | Error | A file loads something from an `http://` or `https://` address: a `src` or `href` attribute, `fetch()`, CSS `url()` or `importScripts()`. | Bundle the script, font or asset into the build and use a relative path such as `./assets/font.woff2`. |
| FP004 | Error | Code creates a `WebSocket`, `RTCPeerConnection` or `EventSource` directly. The sandbox blocks them. | Use `sdk.multiplayer` rooms for online play. |
| FP005 | Error | An HTML file uses a root-absolute path, such as `src="/main.js"` or `href="/style.css"`. It breaks under the build's path on Play. | Use relative paths like `./main.js`. In Vite, set `base: "./"`. |
| FP006 | Warning over 15 MB; error over 30 MB | The estimated compressed initial boot payload is too large. | Load later levels, music and video after `ready()`, compress textures and audio, and strip unused engine modules. Aim for 5 MB or less. |
| FP007 | Error | The estimated compressed size of the whole build is over 250 MB. | Remove unused assets and compress textures, audio and video. |
| FP008 | Error | A single file is over 30 MB. | Split the file, or compress the asset inside it. |
| FP009 | Error | The build has more than 1,500 files. | Pack sprites into atlases and combine small data files. |
| FP010 | Error | A file has an unsupported extension, or none. | Remove source and tool files such as `.ts`, `.psd` or `.blend` from the build output. See [Supported File Types](/help/developers/play-sdk-platform-rules#supported-file-types). |
| FP011 | Warning | OS archive junk was found: `.DS_Store`, `__MACOSX`, `Thumbs.db` or `._` files. | Delete them before zipping. Play ignores them, but they waste upload size. |
| FP012 | Error when `SharedArrayBuffer` or `Atomics.wait` is used without `"capabilities": { "threads": true }`; warning when `threads` is `true` but nothing uses them | The build's thread use and its manifest don't match. | Use a single-threaded export (recommended), or set `capabilities.threads` to `true` only if the game needs threads. |
| FP013 | Error when `multiplayer.online.enabled` is `true`; otherwise warning | No SDK integration was found: no `FoundryPlay.init`, `@foundry-play/sdk` or SDK handshake in any scanned file. | Load `./foundry-play.js` or import `@foundry-play/sdk`, call `FoundryPlay.init()` and call `sdk.lifecycle.ready()`. |
| FP014 | Warning | Online multiplayer is enabled, but no `room.onHostChange` handler was found. | Register `room.onHostChange((newHostId, isSelfHost) => ...)` so matches survive a host leaving. See [Host Migration](/help/developers/play-sdk-api#host-migration). |
| FP101 | Warning | A `.wav` file (or `.bmp` image) is larger than 256 KB. | Convert audio to OGG or MP3, and images to WebP. |
| FP102 | Warning | A file reads `window.devicePixelRatio` without `Math.min(` or `maxDpr` anywhere in the same file. | Clamp the pixel ratio to `Math.min(2, sdk.system.getHints().maxDpr)`. |
| FP103 | Warning | A file calls `localStorage.getItem` or `localStorage.setItem`. Every game on Play shares the same origin, so other games can read it. | Keep progress in `sdk.saves`. A build that bundles the SDK from npm into its own script also shows this warning, because the SDK's standalone fallback uses `localStorage`; you can ignore it then. |
| FP104 | Warning | The build contains `.map` source map files. | Turn off source maps for production builds. In Vite, set `build.sourcemap: false`. |

## `games`

```bash
foundry-play games [--token <fdy_...>] [--api <url>] [--json]
```

Lists the browser games you own or manage in Play Studio (drafts and published), with each game's ID, slug, state, build status, and Play Studio URL. Requires a Foundry personal token (`fdy_...`) with `marketplace:read` or `marketplace:write` access, passed via `--token` or `FOUNDRY_API_TOKEN`. Create a token in [AI Agents settings](/workspace/agents).

## `publish`

```bash
foundry-play publish [dir|zip] [options]
```

Creates a new Play Studio draft or updates an existing game, optionally uploads a 16:10 cover image and up to 8 screenshots, packages and uploads the build ZIP, and waits for Package X-Ray and Brotli-11 inspection. Designed for both interactive terminal use (`--interactive`) and coding agents (`--inspect --json` followed by flag-driven `--json`).

| Flag | Default | Meaning |
| --- | --- | --- |
| `--inspect` | Off | Inspects the project's `foundry-play.json`, build output, candidate cover/screenshot images (with pixel dimensions and 16:10 eligibility), and existing Play Studio games without modifying anything. |
| `--interactive` | Auto in TTY with no target flags | Prompts step by step for new vs. existing game, title, version, description, genres, controls, price, and whether to pick a detected project image or upload manually on Foundry Play. |
| `--create` | Off | Creates a new Play Studio draft game. |
| `--game <id\|slug>` | None | Updates an existing Play Studio game by ID or slug. |
| `--title <title>` | Manifest name | Sets the game title and syncs `foundry-play.json` when packaging a folder. |
| `--version <semver>` | Manifest version | Sets the semver version (such as `1.0.0`) in `foundry-play.json` before zipping. |
| `--slug <slug>` | Auto from title | Sets the game's URL slug before first publish. |
| `--description <text>` | None | Sets the About text (at least 20 characters required to publish). |
| `--genres <g1,g2>` | None | Comma-separated list of 1 to 3 Play genres. |
| `--controls <c1,c2>` | Manifest inputs | Comma-separated subset of `keyboard`, `gamepad`, `touch`. |
| `--orientation <mode>` | Manifest display | `landscape`, `portrait`, or `any`. |
| `--mobile-optimized <bool>` | `false` | Set `true` to add the **Optimized for Mobile** tag (all games remain playable on desktop). Also synced to `inputs.mobileOptimized` in `foundry-play.json`. |
| `--price <value>` | `free` | `free`, a dollar price such as `4.99` (minimum `$0.50`), or integer cents. |
| `--cover <file>` | None | Local PNG, JPEG, WebP, or GIF image (must be 16:10, at least `640x400`, up to 10 MB). Checked locally before uploading. |
| `--skip-cover` | Off | Skips uploading a cover image so you can upload it manually in Play Studio. |
| `--screenshots <f1,f2>` | None | Comma-separated list of up to 8 screenshot image files. |
| `--notes <text>` | None | Patch / update notes shown under "What's new" on the game page. |
| `--content-changed <bool>` | None | Required (`true` or `false`) when replacing a build on an already-rated game. |
| `--slot <build\|demo>` | `build` | Uploads to the main build or paid-game demo slot. |
| `--no-wait` | Wait enabled | Returns immediately after upload completes instead of waiting for inspection. |
| `--token <fdy_...>` | `FOUNDRY_API_TOKEN` | Personal token with `marketplace:write` scope from [AI Agents settings](/workspace/agents). |
| `--api <url>` | `https://api.joinfoundry.xyz` | API base URL. |
| `--json` | Off | Prints structured JSON output including `studioUrl` and `publishChecklist`. |

New games always land as a ready-to-review draft so you complete rights confirmation, the content rating questionnaire, any skipped cover art, and paid seller setup directly in Play Studio. When updating an already-published game (with `--content-changed false`), the new build goes live automatically once inspection and Brotli-11 repackaging pass.

## `upload`

```bash
foundry-play upload [dir|zip] --game <id|slug> [--token <fdy_...>] [--slot build|demo] [--notes <text>] [--content-changed true|false] [--no-wait] [--api <url>] [--json]
```

Validates the build and stops on errors, zips a folder with standard compression (skipping `node_modules`, `.git` and OS junk), uploads it in parts to an existing game's `build` or `demo` slot using a personal token with `marketplace:write` access, and polls Play Studio until Package X-Ray and Brotli-11 repackaging finish (pass `--no-wait` to return immediately).

| Flag | Default | Meaning |
| --- | --- | --- |
| `--game <id\|slug>` | Required | The game's ID or slug in Play Studio. |
| `--token <fdy_...>` | `FOUNDRY_API_TOKEN` | A Foundry personal token with `marketplace:write` access. |
| `--slot` | `build` | `build` or `demo`. |
| `--notes <text>` | None | Optional patch notes published with the build. |
| `--content-changed <bool>` | None | Required when replacing a build on a rated game (`true` or `false`). |
| `--no-wait` | Wait enabled | Skip waiting for background inspection to complete. |
| `--api <url>` | `https://api.joinfoundry.xyz` | The API address. |
| `--json` | Off | Print structured JSON output. |
