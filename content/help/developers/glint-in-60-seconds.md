---
title: "Get Your Game on Glint in 60 Seconds"
description: "Install the Foundry npm package, prep your browser game folder, test it locally, and upload it to Glint in four quick steps."
keywords: ["@foundry-ykims/foundry", glint, quickstart, 60 seconds, npm, npx, browser game, upload, publish, beginner]
---

Already have a browser game sitting in a folder (HTML5, Canvas, WebGL, Phaser, Three.js, Godot, or Unity web export)? Here is the fastest way to get it ready and live on Glint.

## What You Need

- Your game build folder (the folder with `index.html` inside; for Vite/Phaser/Three.js projects, that is usually `dist/` after `npm run build`).
- [Node.js 20 or later](https://nodejs.org).
- A free Foundry account to publish in [Glint Studio](/glint/studio).

## 1. Install the Foundry Package (15 seconds)

Open a terminal inside your game folder and run:

```bash
npx @foundry-ykims/foundry
```

This opens a guided setup menu. Pick **Glint SDK & CLI** and press Enter to install it into your project.

Prefer to install it once so the `foundry` and `glint` commands work in every folder? Run:

```bash
npm install --global @foundry-ykims/foundry@latest
```

If you build with Claude Code, Cursor, or Codex, select **Foundry MCP Server** in the same setup menu so your AI tool can read Glint's rules and fix build issues for you.

## 2. Add `glint.json` and Tell Glint When Your Game Loads (15 seconds)

Put a tiny `glint.json` file next to your `index.html` (if you used the setup wizard or `glint init`, it is already there):

```json
{
  "schemaVersion": 1,
  "name": "My Game",
  "version": "1.0.0"
}
```

Then add two lines to your game startup code so Glint knows your game is ready to play:

```js tab="Plain HTML / JS"
// Include <script src="./glint.js"></script> in index.html before your game script
const sdk = await window.Glint.init();
sdk.lifecycle.ready();
```

```ts tab="npm / Bundler (Vite, Phaser, Three.js)"
import { Glint } from "@foundry-ykims/foundry/glint";

const sdk = await Glint.init();
sdk.lifecycle.ready();
```

Remember one core rule: keep all scripts, fonts, images, and audio inside your folder with relative paths like `./assets/player.png`. Glint runs games inside a locked sandbox with no outside internet access so players stay safe.

Using an AI coding tool? Paste this straight into your chat:

> Wire up the Glint SDK (`Glint.init()`, `sdk.lifecycle.ready()`, pause/resume, and mute) in this game, add a valid `glint.json` next to `index.html`, and make sure all scripts, fonts, and assets are local relative files with no external CDN URLs.

## 3. Preview and Check Your Build Locally (15 seconds)

Run the local preview from your game folder (or pass your build folder like `dist`):

```bash
npx @foundry-ykims/foundry glint preview .
```

Open `http://127.0.0.1:4173` in your browser. It runs your game inside the exact same security sandbox Glint uses live, so if it plays there, it will play on Glint.

Next, run the checker:

```bash
npx @foundry-ykims/foundry glint validate .
```

If it prints `PASS`, you are ready to upload. If anything would block your build (like an external script link or missing file), it tells you the exact file to fix.

## 4. Upload and Publish (15 seconds)

Pick whichever way you prefer:

- **Upload in your browser (fastest for your first game):** Zip the files inside your build folder so `index.html` and `glint.json` are right at the top of the ZIP (not nested inside an extra subfolder). Open [Glint Studio](/glint/studio), create your game, drop the ZIP into **Build & X-Ray**, answer the quick content rating questions, and click **Publish**.
- **Upload from your terminal:** Create a personal token with **Marketplace write** access in [Developers & AI settings](/workspace/agents), set `FOUNDRY_API_TOKEN` in your terminal, and run:
  ```bash
  npx @foundry-ykims/foundry glint publish . --interactive
  ```
  The CLI packages your folder, runs the security scan, uploads the build, and prints a direct link to Glint Studio to finish publishing.

## Starting From Scratch?

If you do not have a game folder yet, generate a working starter in one command:

```bash
npx @foundry-ykims/foundry glint init vanilla-ts my-game
npx @foundry-ykims/foundry glint preview my-game
```

Replace `vanilla-ts` with `phaser`, `threejs`, `kaplay`, `multiplayer-ts`, `godot`, or `unity` if you want a starter for another engine.

## Next Steps

- [Glint SDK Quickstart](/help/developers/glint-sdk): full walkthrough of templates, pause/mute handling, and packaging.
- [JavaScript API Reference](/help/developers/glint-sdk-api): add cloud saves, leaderboards, achievements, controller remapping, and multiplayer rooms.
- [CLI and Local Emulator](/help/developers/glint-sdk-cli): every CLI command, flag, and validator error code.
- [Building With an AI Agent](/help/developers/glint-sdk-ai-agents): connect Claude Code, Cursor, or Codex directly to Foundry MCP.
