---
title: "Get Your Game on Glint in 60 Seconds"
description: "Install the Foundry npm package, run glint init to create glint.json and set up your folder, preview locally, and publish on Glint."
keywords: ["@foundry-ykims/foundry", glint, quickstart, 60 seconds, npm, npx, glint init, browser game, upload, publish]
---

You need [Node.js 20+](https://nodejs.org) and a free Foundry account. No hand-writing config files.

## 1. Install and Set Up Foundry

Install the CLI globally:

```bash
npm install --global @foundry-ykims/foundry@latest
```

Run the setup wizard to finish setting up Foundry (and connect Foundry MCP if you use Claude Code, Cursor, or Codex):

```bash
foundry setup
```

## 2. Initialize Your Game Folder (`glint init`)

Open a terminal inside your game folder and run:

```bash
glint init
```

- **Existing game folder** (already has `index.html` or `package.json`): `glint init` creates `glint.json` and adds `glint.js` without touching your existing `index.html` or game files.
- **Empty folder**: `glint init` creates a ready-to-run starter game with `index.html`, `glint.json`, and `glint.js` already wired up. Pass an engine name (`glint init phaser my-game`, `threejs`, `kaplay`, `multiplayer-ts`, `godot`, or `unity`) if you want a specific engine starter.

Using an AI coding tool (Claude Code, Cursor, Codex)? Tell it:

> Wire up the Glint SDK (`Glint.init()`, `sdk.lifecycle.ready()`, pause, and mute) in this game using Foundry MCP rules, then run `glint validate .` until it passes.

## 3. Preview and Validate Locally

Run your game inside Glint's exact sandbox:

```bash
glint preview .
```

Open the printed local URL (`http://127.0.0.1:4173`, or the next open port if `4173` is busy) to test it. Press `Ctrl+C` when done, then confirm your build passes every Glint rule:

```bash
glint validate .
```

## 4. Upload and Publish

Zip the files inside your build folder (or `dist/` for Vite, Phaser, or Three.js), open [Glint Studio](/glint/studio), click **New Game**, drop the ZIP into **Build & X-Ray**, answer the content rating questions, and click **Publish**.

To upload directly from your terminal instead, run `glint publish . --interactive`.

## Next Steps

- [Glint SDK Quickstart](/help/developers/glint-sdk): all engine templates, pause and mute hooks, and packaging rules.
- [JavaScript API Reference](/help/developers/glint-sdk-api): cloud saves, leaderboards, achievements, controller remapping, and multiplayer rooms.
- [CLI and Local Emulator](/help/developers/glint-sdk-cli): every `glint` command and validator code.
- [Building With an AI Agent](/help/developers/glint-sdk-ai-agents): publish and manage games directly from Claude Code, Cursor, or Codex.
