---
title: "Get Your Game on Glint in 60 Seconds"
description: "Install the Foundry npm package, prep your browser game folder, test it locally, and upload it to Glint in four direct steps."
keywords: ["@foundry-ykims/foundry", glint, quickstart, 60 seconds, npm, npx, browser game, upload, publish, beginner]
---

Follow these four steps from your browser game folder (the folder with `index.html`, or `dist/` if you use Vite, Phaser, or Three.js). You need [Node.js 20+](https://nodejs.org) and a free Foundry account.

## 1. Install the Foundry Package

Open a terminal inside your game folder and install the Foundry CLI:

```bash
npm install --global @foundry-ykims/foundry@latest
```

Run the setup wizard inside your game folder to add the Glint SDK:

```bash
foundry setup
```

Select **Glint SDK & CLI** and choose **This project (local)**. If your folder has no `package.json`, it drops `glint.js` directly into your folder. If it has a `package.json`, it installs `@foundry-ykims/foundry` into your project.

## 2. Create `glint.json` and Signal Ready

Create a file named `glint.json` right next to your `index.html`:

```json
{
  "schemaVersion": 1,
  "name": "My Game",
  "version": "1.0.0"
}
```

Add two lines to your game startup code so Glint knows your game has loaded:

```js tab="Plain HTML / JS"
// Put <script src="./glint.js"></script> in index.html before your game script
const sdk = await window.Glint.init();
sdk.lifecycle.ready();
```

```ts tab="npm / Bundler (Vite, Phaser, Three.js)"
import { Glint } from "@foundry-ykims/foundry/glint";

const sdk = await Glint.init();
sdk.lifecycle.ready();
```

Keep all scripts, fonts, images, and audio inside your folder with relative paths like `./assets/player.png`. Glint runs games in a locked sandbox with no external network requests.

## 3. Preview and Validate Locally

Run:

```bash
glint preview .
```

Open `http://127.0.0.1:4173` to test your game inside Glint's exact sandbox. Press `Ctrl+C` to stop the preview, then run:

```bash
glint validate .
```

Fix any reported error until it prints `PASS`.

## 4. Upload and Publish

Zip the files inside your build folder so `index.html` and `glint.json` sit at the top level of the ZIP (not nested inside an extra subfolder).

Open [Glint Studio](/glint/studio), click **New Game**, drop the ZIP into **Build & X-Ray**, answer the content rating questions, and click **Publish**.

## Next Steps

- [Glint SDK Quickstart](/help/developers/glint-sdk): starter templates (`glint init`), pause/mute handling, and terminal publishing (`glint publish`).
- [JavaScript API Reference](/help/developers/glint-sdk-api): cloud saves, leaderboards, achievements, controller remapping, and multiplayer rooms.
- [CLI and Local Emulator](/help/developers/glint-sdk-cli): all `glint` commands and validator error codes.
- [Building With an AI Agent](/help/developers/glint-sdk-ai-agents): connect Claude Code, Cursor, or Codex to Foundry MCP.
