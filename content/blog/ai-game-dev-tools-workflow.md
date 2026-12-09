---
title: "Which AI Tools to Use for Game Dev, and in What Order"
description: "How to pick an engine, a coding agent and art tools for an AI-assisted game, and when placeholders, style and real assets come in."
publishedAt: 2026-11-27
updatedAt: 2026-12-07
tags: [workflow, ai-tools, game-engines, claude-code, getting-started]
author: leviathanisi
---

Ask someone for their stack and you usually get a list of tool names. The order you bring tools into a project matters more. This sequence works for most small AI-assisted games.

## Step 1: Pick an engine your coding agent can actually read

AI coding agents work by reading and editing files. The more of your game lives in plain text, the better they do.

- **Godot** is a popular pick for AI-assisted work because scenes and scripts are text files the agent can read and edit directly.
- **Web (Phaser, Three.js, plain JavaScript)** is the easiest of all for agents. Everything is code, it runs in a browser, and there's a huge amount of example code for the model to draw on.
- **Unity** works well for code, but a lot of the project lives in the editor. You'll usually want an editor bridge (an MCP server for Unity) so the agent can see and change scenes.
- **Unreal** is the hardest. Blueprints are visual, so agents can help with C++ and planning, but much of the work stays manual.

> **Unity 7:** Unity's own MCP server for the editor is in open beta now, for Unity 6 with a trial or subscription to Unity's AI tools. Unity 7 enters beta in December 2026, with full release planned for Q1 2027, and is set to include a free-to-use MCP that connects coding agents directly to Unity. ([Unity's roadmap](https://unity.com/news/unity-7-roadmap-revealed-at-unite-seoul))

> **Unreal Engine 6:** Epic has said UE6 won't support Blueprints or the Actor gameplay framework, reversing its earlier plan to keep both in early UE6 versions. Gameplay moves to Verse, Epic's text-based programming language, and a new Scene Graph, with "AI operability" as a stated goal. UE6 Early Access is targeted for the end of 2027, and Epic expects AI tools to help convert UE5 projects. If you start an Unreal project today, expect your Blueprint and Actor work to need converting before it runs on UE6. ([Epic's announcement](https://www.unrealengine.com/news/an-update-on-blueprints-and-the-path-to-ue6))

If you're new and want to finish something, web or Godot will get you there fastest. When you're ready to share playable browser builds with friends or testers, the [Glint SDK Quickstart](/help/developers/glint-sdk) walks through exporting Godot 4.3+, Unity WebGL, Phaser, or Three.js builds with built-in cloud saves, leaderboards, and multiplayer rooms.

## Step 2: Set up your coding agent with context

Whatever agent you use (Claude Code, Codex, Cursor and so on), give it a project file that explains the game: what it is, the engine, folder structure, rules like "don't change the save format." Agents start every session with no memory, so this file is what keeps them consistent.

## Step 3: Build the game with placeholders first

Skipping placeholders wastes time on art you later throw away. Before making real assets:

- Use colored boxes, circles and free placeholder packs.
- Get the core loop working: move, do the main action, win or lose.
- Play it. If it's not fun with boxes, better art won't fix it.

Placeholders also keep the agent focused on logic instead of fighting with asset paths and sprite sizes.

## Step 4: Decide the art style once

When the loop works, make the style decisions before generating real assets:

- Pick a resolution and perspective (for example 32×32 pixel art, three-quarter top-down).
- Pick a palette.
- Collect 5 to 10 reference images that show the look you want. Mood boards from existing games are fine as references for yourself, but don't copy them into your game.
- Make one finished "hero asset" in that style and use it as the reference for everything after.

## Step 5: Replace placeholders in order of what players see most

1. Player character
2. Main enemies or obstacles
3. The environment the player spends the most time in
4. UI
5. Everything else

Swap one category at a time and play after each swap. It's much easier to fix a mismatch when you only changed one thing.

## Step 6: Audio last, but don't skip it

Music and sound effects make a game feel finished more than almost anything else. AI music and sound tools work fine for this. Generate a few tracks, pick one main theme, and keep sound effects short and punchy. Normalize the volume so nothing blasts the player.

## Where each tool type fits

| Stage | Tool type | What it's for |
| --- | --- | --- |
| Planning | Chat assistant | Game design doc, scope, task list |
| Building | Coding agent | Game logic, systems, bug fixes |
| Engine access | MCP server or editor plugin | Letting the agent see scenes in Unity, Godot or Blender |
| Art | Image generator with reference support | Characters, tiles, UI |
| 3D | Image-to-3D or text-to-3D tool, then Blender | Models, cleanup, rigging |
| Audio | Music and sound effect generators | Themes, effects |

## Plugins people ask about

If you're using Blender or a game engine with a coding agent, look for MCP servers for that tool. They let the agent run actions in the program instead of you copying code back and forth. Install one at a time and test it. Connecting too many tools at once slows agents down and makes them pick the wrong one more often. Before dropping third-party skills, hooks, or MCP packages into a project, you can inspect any ZIP archive for outbound URLs and risky scripts with [Package X-Ray](/try/package-xray), or browse pre-inspected developer tools on the [Foundry Marketplace](/marketplace).

## Summary

Pick an engine your agent can read, add a project context file, get the game playable with placeholders, lock the art style, and replace assets in the order players see them. The specific tools will keep changing, but this order should still hold up.

**Next steps on Foundry:** Connect Claude Code, Cursor, or Codex via [Foundry MCP](/mcp), read our [Hive-Coding guide](/help/foundry/hive-coding) if you're building with teammates, or package a playable browser test with the [Glint SDK](/help/developers/glint-sdk).
