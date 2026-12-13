---
title: "Get Your Game on Glint in 60 Seconds"
description: "Install the Foundry npm package, prep your game automatically with the CLI or your AI agent, preview it locally, and publish on Glint."
keywords: ["@foundry-ykims/foundry", glint, quickstart, 60 seconds, npm, npx, glint init, browser game, upload, publish]
---

You need [Node.js 20+](https://nodejs.org) and a free Foundry account. No hand-writing config files.

## 1. Install the Foundry CLI

```bash
npm install --global @foundry-ykims/foundry@latest
```

## 2. Set Up Your Game Folder

**Starting a new game:** run `glint init` to generate a ready-to-run project with `glint.json`, the Glint SDK, and `Glint.init()` already wired up:

```bash
glint init vanilla-ts my-game
cd my-game
```

Swap `vanilla-ts` for `phaser`, `threejs`, `kaplay`, `multiplayer-ts`, `godot`, or `unity` for another engine.

**Already have an AI-built game folder (Claude Code, Cursor, Codex):** run the setup wizard inside your game folder:

```bash
foundry setup
```

Keep **Glint SDK & CLI** checked (it starts checked by default), press Down and Space to also check **Foundry MCP Server**, press Enter, and pick **This project (local)**. That creates `glint.json`, adds the Glint SDK, and writes `.mcp.json`. Then tell your AI tool:

> Wire up the Glint SDK in this game using Foundry MCP rules and run `glint validate .` until it passes.

## 3. Preview and Validate Locally

Run your game inside Glint's exact sandbox:

```bash
glint preview .
```

Open `http://127.0.0.1:4173` to test it. Press `Ctrl+C` when done, then confirm your build passes every Glint rule:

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
