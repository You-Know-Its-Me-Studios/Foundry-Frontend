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

- **Existing plain HTML5 folder** (has `index.html`, no `package.json`): `glint init` creates `glint.json` and adds `glint.js` without touching your existing `index.html` or game files.
- **Existing bundler project** (has `package.json`, such as Vite, Phaser, or Three.js): `glint init` creates `glint.json` (or `public/glint.json` if a `public/` folder exists) without adding `glint.js`, since bundler projects import `@foundry-ykims/foundry/glint` directly.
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

For Vite or other bundler projects, run `npm run build` first and pass `dist` (not `.`) to `glint preview`, `glint validate`, and `glint publish`.

## 4. Upload and Publish

Zip the files inside your build folder (or `dist/` after `npm run build` for Vite, Phaser, or Three.js), open [Glint Studio](/glint/studio), enter a title under **New game title** and click **Create draft game**, then open **Build & Playtest** > **Build & X-Ray** to upload the ZIP. In **Listing & Price**, add a 16:10 cover image (minimum 640x400) and an About description (20+ characters), complete the content rating, tick **I have rights to publish this game**, and click **Publish**.

To upload directly from your terminal instead, run `glint publish . --interactive` (or `glint publish dist --interactive` for bundler projects).

## Next Steps

- [Glint SDK Quickstart](/help/developers/glint-sdk): all engine templates, pause and mute hooks, and packaging rules.
- [JavaScript API Reference](/help/developers/glint-sdk-api): cloud saves, leaderboards, achievements, controller remapping, and multiplayer rooms.
- [CLI and Local Emulator](/help/developers/glint-sdk-cli): every `glint` command and validator code.
- [Building With an AI Agent](/help/developers/glint-sdk-ai-agents): publish and manage games directly from Claude Code, Cursor, or Codex.
