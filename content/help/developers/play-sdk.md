---
title: "Play SDK Quickstart"
description: "Go from an empty folder to a published Foundry Play game: install the SDK and CLI, scaffold a starter, preview it in the Local Emulator, validate it, and upload it in Play Studio."
keywords: ["@foundry-play/sdk", foundry-play, play sdk, browser game, html5 game, getting started, starter template, npx]
---

The Foundry Play SDK (`@foundry-play/sdk`) connects a browser game to Play: loading progress, pause and mute, cloud saves, achievements, leaderboards, universal controller support with player button remapping (`sdk.input`), and multiplayer rooms. The same package includes the `foundry-play` command line tool, which scaffolds starters, runs a Local Emulator with Play's exact sandbox, and checks a build before you upload it. This guide is the shortest path from nothing to a published game.

## What You Need

- Node.js 20 or later.
- A Foundry account that can use Play Studio. Making games needs Foundry's account setup; playing doesn't. See [Create a Game](/help/play/create-a-game).
- A game. You can start from one of the starters below or bring an existing browser build.

## Install and Update the CLI

The CLI is the `foundry-play` command in the scoped `@foundry-play/sdk` package. Always make sure you have the latest version before starting a build or uploading, so you get current validation rules and upload improvements.

```bash
# Check the latest published version on npm
npm view @foundry-play/sdk version

# Install or update globally
npm install --global @foundry-play/sdk@latest
foundry-play help
```

To run the latest CLI from any folder without a global install (and bypass stale `npx` caches), pass `-p @foundry-play/sdk@latest`:

```bash
npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play <command>
```

Inside a project that already lists `@foundry-play/sdk` as a dependency (the Phaser, Three.js and KAPLAY starters do), update it with `npm install @foundry-play/sdk@latest` and then `npx foundry-play <command>` runs the installed copy. Bare `npx foundry-play` fails in folders where `@foundry-play/sdk` isn't installed.

## Create a Starter

```bash
foundry-play init vanilla-ts my-game
```

`init` copies a starter into the folder you name (the current folder if you leave it out) and adds `foundry-play.js`, the browser build of the SDK. Files with the same names in that folder are overwritten.

| Template | What you get |
| --- | --- |
| `vanilla-ts` | A canvas game in plain JavaScript with no build step. It saves the best score to a cloud save slot. This is the default. |
| `multiplayer-ts` | A canvas arena with Quick Join, Create Room and Invite buttons, binary position updates and host migration. |
| `phaser` | Phaser 3 with Vite. |
| `threejs` | Three.js with Vite. |
| `kaplay` | KAPLAY with Vite. |
| `godot` | The Godot 4.3+ adapter: `FoundryPlay.gd`, an export preset and an HTML shell. See [Godot 4.3+](/help/developers/play-sdk-godot). |
| `unity` | The Unity WebGL adapter: `FoundryPlay.jslib`, `FoundryPlay.cs` and a WebGL template. See [Unity WebGL](/help/developers/play-sdk-unity). |

The `vanilla-ts` starter is ready to play as it is: `index.html`, `main.js`, `foundry-play.json` and `foundry-play.js`.

## Add the SDK to Your Game

Every game needs the same few calls: start the SDK, report loading progress, say when the first screen is interactive, stop on pause, and follow Play's mute button.

```js tab="Script tag"
// index.html loads ./foundry-play.js before your game script.
const sdk = await window.FoundryPlay.init();
sdk.lifecycle.loadingProgress(0.5);

let muted = sdk.system.isMuted();
sdk.system.onMuteChange(next => { muted = next; });
sdk.lifecycle.onPause(() => { /* stop requestAnimationFrame, physics and audio */ });
sdk.lifecycle.onResume(() => { /* start the loop again */ });

sdk.lifecycle.ready();
```

```ts tab="npm"
import { FoundryPlay } from "@foundry-play/sdk";

const sdk = await FoundryPlay.init();
sdk.lifecycle.loadingProgress(0.5);

let muted = sdk.system.isMuted();
sdk.system.onMuteChange(next => { muted = next; });
sdk.lifecycle.onPause(() => { /* stop requestAnimationFrame, physics and audio */ });
sdk.lifecycle.onResume(() => { /* start the loop again */ });

sdk.lifecycle.ready();
```

Outside Play, `FoundryPlay.init()` still resolves, with a standalone fallback, so the same build runs when you open it directly. Everything else the SDK can do is in the [JavaScript API Reference](/help/developers/play-sdk-api). For engine-specific setup, see [Web Engines](/help/developers/play-sdk-web-engines).

## Preview in the Local Emulator

```bash
foundry-play preview my-game
```

Open `http://127.0.0.1:4173`. The Local Emulator serves your build from a separate local origin with Play's production Content Security Policy, so anything that would break on Play breaks here too. Its toolbar mutes, pauses and resumes the game, switches between free, demo, owned and Play Pass modes, and spawns extra players. Add `--players 2` to open two panes for multiplayer. See [preview](/help/developers/play-sdk-cli#preview).

## Validate the Build

```bash
foundry-play validate my-game
```

The validator checks the folder or ZIP against Play's rules and budgets, then prints PASS or FAIL, a Performance Score out of 100 and whether the build qualifies for the Loads Fast badge. Errors make the command fail. Fix every error and as many warnings as you can; each code is explained in [Error and Warning Codes](/help/developers/play-sdk-cli#error-and-warning-codes).

## Package the Build

Zip the contents of the build folder so that `index.html` and `foundry-play.json` sit at the top level of the ZIP, not inside a folder. For the Phaser, Three.js and KAPLAY starters, the build folder is `dist` after `npm run build`. Use standard ZIP compression and leave the files themselves uncompressed: Play compresses them with Brotli when you upload. The full layout rules are in [Platform Rules and Budgets](/help/developers/play-sdk-platform-rules#zip-layout).

## Upload and Publish

You can upload from the command line or directly in Play Studio (`play.joinfoundry.xyz/studio`, under **Play Studio** in the account menu and the footer):

1. **From the CLI (fastest):** Create a Foundry personal token with **Marketplace write** (`marketplace:write`) access in [AI Agents settings](/workspace/agents), set `FOUNDRY_API_TOKEN`, and run:
   ```bash
   npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play publish my-game --interactive
   ```
   This creates or updates your Play Studio game, uploads your cover and screenshots, packages and uploads the build ZIP, waits for Package X-Ray and automatic Brotli repackaging, and prints your direct Play Studio link. For subsequent build updates, use `foundry-play upload my-game --game <id-or-slug>`.
2. **Or in Play Studio:** Create the game in Play Studio ([Create a Game](/help/play/create-a-game)) and upload the ZIP in **Build** ([Upload a Build](/help/play/upload-a-build)). Drafts appear at the top of Play Studio under **Waiting to publish**.
3. If your game unlocks achievements or submits scores, define their keys in Play Studio (or via the MCP tools `play_upsert_achievement` / `play_upsert_leaderboard`). See [Achievements and Leaderboards](/help/play/achievements-and-leaderboards).
4. Open your game in Play Studio to complete the Content Rating questionnaire, confirm your publishing rights, add seller details if paid, and click **Publish**. See [Ratings and Publishing](/help/play/ratings-and-publishing).

## Next Steps

- [Platform Rules and Budgets](/help/developers/play-sdk-platform-rules): the sandbox, file layout and size limits.
- [Manifest Reference](/help/developers/play-sdk-manifest): every field in `foundry-play.json`.
- [JavaScript API Reference](/help/developers/play-sdk-api): saves, achievements, leaderboards, controller remapping (`sdk.input`) and multiplayer.
- [CLI and Local Emulator](/help/developers/play-sdk-cli): every command, flag and validator code.
- [Building With an AI Agent](/help/developers/play-sdk-ai-agents): Foundry's MCP tools and the portable skill file.
- If a published game doesn't load, see [Troubleshooting](/help/play/troubleshooting).
