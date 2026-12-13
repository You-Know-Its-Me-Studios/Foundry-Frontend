---
title: "From Idea to Playable Browser Game in 7 Days (The Honest Beginner Checklist)"
description: "A realistic day-by-day checklist for shipping your first small HTML5 game from an empty folder to a live link, even if you have never coded before."
publishedAt: 2026-12-12
tags: [getting-started, browser-games, workflow, html5, indie-games]
author: leviathanisi
---

Most first-time game projects die around day three for the same two reasons: the idea is ten times too big, or the creator gets stuck tweaking menus and AI art before the actual game works.

Your first finished game does not need to be great. It needs to be small, playable from start to finish, and live on a real URL so someone else can play it. Finishing one tiny game in a week teaches you more than starting five big ones.

Follow this checklist at 30 to 60 minutes a day. Do not skip ahead to art on Day 1, and do not add new features on Day 7.

## Day 1: Pick a tiny scope and get something moving

**Goal:** One working screen with a player shape you can control.

1. Pick one single-screen game loop you can explain in one sentence:
   - Dodge falling hazards and collect coins.
   - Top-down arcade shooter against simple waves.
   - One-button endless runner.
   - Simple timed puzzle or matching board.
2. Create a folder on your computer (`my-first-game/`) and write a short `GAME.md` file with four bullets:
   - Controls (for example: Arrow keys / WASD, or tap/click)
   - How you score points
   - How you lose
   - **Not building this week:** no inventory, no multiple worlds, no cutscenes, no multiplayer
3. Set up a plain HTML5 Canvas starter (`index.html` + `game.js`). If you want a pre-wired zero-build starter with a local preview emulator, `npx @foundry-ykims/foundry glint init vanilla-ts my-first-game` from the [Glint SDK Quickstart](/help/developers/glint-sdk) sets one up, or you can ask your AI assistant to generate a minimal `index.html` and `game.js` with a moving rectangle on a `<canvas>`.

**Done when:** You open the game in your browser and your box moves smoothly when you press a key or click.

## Day 2: Build the full game loop with ugly shapes

**Goal:** A complete start -> play -> score -> lose -> restart loop using only colored rectangles and circles.

1. Add one piece at a time. Ask your AI assistant for obstacles/targets first, test it, then add collision detection, then add score and game over.
2. Keep a backup copy of your folder (or run `git commit`) every time something works cleanly.
3. When a bug shows up, open browser DevTools (**F12 -> Console**), copy the exact red error message, and paste that to your AI instead of saying "it's broken, fix it." See [How to Keep Your AI Coding Agent on Track](/blog/keep-ai-agent-on-track) if it starts undoing working code.

**Done when:** You can play a round, score points, lose, hit **Play Again**, and start a fresh round cleanly without refreshing the browser tab.

## Day 3: Replace shapes with simple, consistent visuals

**Goal:** Replace the colored boxes without spending money or breaking the layout.

1. Pick one simple look and stick to it across every asset.
2. Grab clean CC0 starter assets from [Kenney.nl](https://kenney.nl/assets) or generate a few simple sprites on a solid flat background and clean their transparency in Photopea or Krita (see [Making Your First 2D Game With AI](/blog/first-2d-game-with-ai-free-tools)).
3. Swap assets one category at a time in this order:
   1. Player
   2. Obstacles / goals
   3. Background
   4. Score and health HUD

**Done when:** No colored placeholder boxes remain, nothing stretches awkwardly, and the player stands out clearly against the background.

## Day 4: Add sound, feedback, and a clean title screen

**Goal:** Make 30 seconds of play feel responsive instead of flat.

1. Generate 4 short WAV sound effects in **jsfxr** (or pull CC0 clips from Freesound): main action, score/pickup, hit/fail, and button click.
2. Add a visible **Mute** toggle that actually silences all audio.
3. Add two small game-feel touches: a quick flash or tiny screen shake on impact, and a clean title screen with the game name, a one-line control hint, and one clear **Play** button.

**Done when:** Clicking **Play** starts immediately, actions have crisp sound and visual feedback, and Mute works.

## Day 5: Wire up saves, pause, and clean packaging

**Goal:** Make your game behave like a real web build instead of a fragile prototype.

1. Save the player's high score (using `localStorage` inside a `try/catch`, or cloud saves if you are using a portal SDK like Glint).
2. Add a Pause key (`P` or `Esc`) and pause the game loop if the player switches browser tabs.
3. Check every asset path (relative paths like `./assets/player.png`, lowercase filenames, no spaces) and test the folder on a local server (`python3 -m http.server 8000` or `npx serve .`) in an incognito window with DevTools Console open.

**Done when:** Zero red console errors, high score survives a refresh, and window resizing does not clip the game off screen.

## Day 6: Put a draft online and watch real humans play it

**Goal:** Find the blind spots you cannot see yourself.

1. Upload your build to a private or unlisted link (GitHub Pages, Cloudflare Pages, an unlisted itch.io draft, or a private draft in [Glint Studio](https://glint.joinfoundry.xyz/studio)).
2. Ask 2 or 3 people who have never seen your game to play it while you watch (over a quick Discord screen share, sitting next to them, or via a free invite-only test on [Foundry Testing](/testing)).
3. Give them two simple tasks ("Start the game without me explaining the controls" and "Play three rounds and tell me the moment that felt unfair or confusing") and stay completely quiet while they try.

**Done when:** You have a short written list of the top 3 real issues players tripped over.

## Day 7: Fix only the top 3 blockers and publish

**Goal:** Ship it publicly.

1. Fix the top 3 bugs or clarity problems from Day 6. Do **not** add new levels, new enemies, or a redesigned menu today.
2. Take 2 or 3 clear gameplay screenshots and a clean cover image (for example `16:10` at `640x400` or larger if publishing on Glint, or `630x500` for itch.io).
3. Write an honest 2-paragraph description explaining what the game is, how to play, and what tools you used to make it.
4. Flip the page from draft to **Public** (on GitHub Pages, itch.io, [Glint](https://glint.joinfoundry.xyz), or whichever host fits your goals) and share the direct playable link with a short clip of it running.

That is it. Once Day 7 is live, you are no longer someone thinking about making a game. You are someone who shipped one, and game two will be twice as fast.
