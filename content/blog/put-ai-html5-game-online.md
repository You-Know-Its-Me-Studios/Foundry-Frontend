---
title: "ChatGPT or Claude Gave You an HTML5 Game File. Now How Do You Put It Online?"
description: "How to turn a single local HTML file from an AI chat into a clean, working browser game anyone can open, plus free hosting and save options."
publishedAt: 2026-12-12
tags: [html5, browser-games, hosting, getting-started, workflow]
author: leviathanisi
---

Getting a working browser game out of ChatGPT, Claude, or Gemini takes twenty minutes. Turning that raw `.html` file on your desktop into a clean link your friends, students, or players can actually open is where most beginners hit a wall.

You do not need to rent a server or learn DevOps to put an HTML5 game online. You just need to clean up the folder structure, test it the way a real web server serves it, and upload it to a static host.

## Step 1: Put your game in a clean folder

Even if the AI handed you one big file, put it in its own folder and name the entry file `index.html`. Every static web host and browser game portal looks for `index.html` at the root of your project.

If your game has images or sound files, organize them in simple lowercase folders with no spaces in file names:

```text
my-game/
  index.html
  game.js
  style.css
  assets/
    player.png
    hit.wav
```

Spaces and mixed capitalization (`Player Walk.PNG`) often work on Windows or macOS, then break the second you upload to a Linux web server. Stick to lowercase letters, numbers, and hyphens.

## Step 2: Fix relative file paths

The most common reason a game works on your computer and breaks online is a bad file path.

- **Broken:** `C:\Users\you\Desktop\my-game\player.png` or `/assets/player.png` (leading slash breaks on hosts that put your game in a subfolder).
- **Works everywhere:** `./assets/player.png` or `assets/player.png`.

Also watch out for external CDN links to images or audio that the AI guessed. If the URL does not exist or blocks cross-origin loading, download a real asset you have rights to use and put it inside `assets/`.

## Step 3: Test it on a local server (not by double-clicking)

Double-clicking `index.html` opens a `file://` address in your browser. Modern browsers block loading local JSON, modules, and some audio/image operations under `file://` (CORS errors), so a game that fails when double-clicked might actually work fine on a real server, and vice versa.

Run a one-line local server inside your game folder to test properly:

```bash
# If you have Python installed:
python3 -m http.server 8000

# Or if you have Node.js installed:
npx serve .
```

Open `http://localhost:8000` in your browser, press **F12** (or right-click -> Inspect -> **Console**), and play through one full round. Fix every red error before uploading anywhere.

## Step 4: Pick a free place to host it

Because your game is just HTML, CSS, JavaScript, and assets, hosting is free in several places:

- **GitHub Pages (Free):** Push your folder to a GitHub repo, go to **Settings -> Pages**, pick your main branch, and you get a permanent `username.github.io/my-game/` URL. Great if you want full control and plan to push updates via Git.
- **Cloudflare Pages or Netlify Drop (Free):** Drag and drop your `my-game/` folder straight onto the dashboard and get a live HTTPS link in under a minute. Fast global CDN and no Git required for quick drops.
- **itch.io (Free):** Zip the *contents* of your folder (so `index.html` is at the top level of the ZIP, not buried inside an extra `my-game/` folder), create a project set to **HTML**, and tick "This file will be played in the browser." Good for discoverability alongside other indie web games.
- **Glint Studio on Foundry (Free):** Upload your ZIP in [Glint Studio](https://glint.joinfoundry.xyz/studio) for a dedicated browser game page with automatic static file checks, mobile/desktop targeting, and optional cloud saves and leaderboards via the [Glint SDK](/help/developers/glint-sdk).

> **Common ZIP mistake:** Select the files *inside* your folder (`index.html`, `game.js`, `assets/`) and compress those. If you zip the outer folder itself, the host sees `my-game/index.html` instead of `index.html` and shows a 404 or blank page.

## Step 5: Decide how high scores and saves should work

For a first game, keep saving simple:

- **Same-device saves (`localStorage`):** Zero setup. Ask your AI assistant to save and load `bestScore` with `localStorage.getItem` / `setItem` wrapped in a `try/catch` (browsers in private mode or strict iframes sometimes block `localStorage`, and an unwrapped call can crash your whole game).
- **Cross-device saves or global leaderboards:** You cannot store shared scores in plain HTML alone. You either wire up a lightweight backend like Supabase or Firebase (making sure never to leak secret keys in frontend JS), or use a game portal SDK like Glint's built-in cloud save and leaderboard API so you do not have to run a backend at all.

## Quick pre-upload check

Before sharing the link publicly:

1. Play one full round from title screen to game over and hit **Restart**.
2. Resize the browser window and check if the game canvas clips off screen.
3. Open it in a private/incognito window to confirm nothing depends on cached files on your machine.
4. Make sure keyboard controls (like Spacebar or arrow keys) call `event.preventDefault()` so pressing Down does not scroll the whole web page.

Once those four pass, your game is ready to share as a single link anyone can click and play.
