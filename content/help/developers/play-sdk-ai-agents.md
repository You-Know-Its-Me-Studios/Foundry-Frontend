---
title: "Building With an AI Agent"
description: "Give a coding agent Foundry Play's rules and SDK docs through Foundry's public MCP server, play.joinfoundry.xyz/llms.txt and the portable SKILL.md."
keywords: [ai agent, coding agent, claude code, codex, cursor, mcp, llms.txt, skill, play_sdk_rules, play_sdk_api, play_sdk_engine_guide, play_sdk_diagnose, play_studio_game_config]
---

A coding agent builds a better Foundry Play game when it knows the platform's rules before it writes code: no network access, a ZIP with `index.html` and `foundry-play.json` at the root, size budgets, and the SDK's lifecycle and mute calls. Foundry gives agents three ways to learn them: the public MCP server, a plain-text `llms.txt`, and a skill file that ships with the SDK.

## Connect the Public MCP Server

Foundry's public MCP address needs no account and no sign-in:

```text
https://api.joinfoundry.xyz/mcp/public
```

Add it to your client the same way as the signed-in address, without the sign-in step:

```bash tab="Claude Code"
claude mcp add --transport http foundry-play https://api.joinfoundry.xyz/mcp/public
```

```bash tab="Codex"
codex mcp add foundry-play --url https://api.joinfoundry.xyz/mcp/public
```

```json tab="Cursor"
{
  "mcpServers": {
    "foundry-play": {
      "url": "https://api.joinfoundry.xyz/mcp/public"
    }
  }
}
```

Claude and ChatGPT add it as a custom connector. Setup for every client is in [Connect an AI Client](/help/developers/mcp-clients).

## The Play SDK Tools

The public address offers four read-only tools. Each returns a short, focused answer, so an agent can ask for only the part it needs.

| Tool | What it returns | Input |
| --- | --- | --- |
| `play_sdk_rules` | Size and rate budgets, Performance Score & Brotli repackaging tiers, Package X-Ray behavior, the zero-network sandbox and CSP, multiplayer + built-in Room chat/voice rules, full CLI installation/update flags, Play Studio publishing workflow, and the `foundry-play.json` v1 schema. | `section`: `all` (default), `limits`, `sandbox`, `manifest`, `multiplayer`, `cli` or `publishing` |
| `play_sdk_api` | Exact TypeScript signatures, behavior contracts, and snippets for all modules or a single runtime module. | `topic`: `all`, `overview` (default), `lifecycle`, `meter`, `demo`, `system`, `player`, `saves`, `achievements`, `leaderboards`, `multiplayer` or `input` |
| `play_sdk_engine_guide` | Setup, the always-latest starter CLI template, export settings and common pitfalls for one engine. | `engine`: `vanilla` (default), `phaser`, `threejs`, `pixijs`, `kaplay`, `godot`, `unity` or `wasm` |
| `play_sdk_diagnose` | The meaning and fix for any CLI validator code (`FP001`-`FP014`, `FP101`-`FP104`) or descriptive diagnostic key. An unknown code returns the list of known keys. | `code`: e.g. `FP003` or `FP002_INVALID_MANIFEST` |

When you're signed in to the account address (`https://api.joinfoundry.xyz/mcp`) with Marketplace access, you also get the Play Studio tools:

| Tool | Scope | What it does |
| --- | --- | --- |
| `play_list_my_games` | `marketplace:read` or `marketplace:write` | Lists all games you manage in Play Studio (drafts and published), with IDs, slugs, revisions, build/cover status, and Studio URLs. |
| `play_studio_game_config` | `marketplace:read` or `marketplace:write` | Reads one game's revision, metadata, real achievement keys, leaderboard IDs and score bounds, live/pending build status, Package X-Ray findings, and exact `publishChecklist`. |
| `play_create_game` | `marketplace:write` | Creates a new Play Studio draft game (`title`, optional `slug`). |
| `play_update_game` | `marketplace:write` | Updates title, slug (before first publish), description, genres, controls, orientation, price, cover/screenshot media IDs, and patch notes. |
| `play_upsert_achievement` | `marketplace:write` | Creates or updates an achievement definition in Play Studio to match `sdk.achievements.unlock(key)`. |
| `play_upsert_leaderboard` | `marketplace:write` | Creates or updates a leaderboard definition in Play Studio to match `sdk.leaderboards.submit(key, score)`. |

The full list of Foundry's tools is in the [Tool Reference](/help/developers/mcp-tools).

## Point an Agent at llms.txt

Foundry Play publishes a plain-text summary for AI agents at:

```text
https://play.joinfoundry.xyz/llms.txt
```

It lists the public and authenticated MCP tools, the core platform rules, and the `foundry-play` CLI commands for validating and publishing builds.

## Use the Portable Skill File

The SDK package includes `SKILL.md`, a skill file written for coding agents. After you install the SDK it's in your project at:

```text
node_modules/@foundry-play/sdk/SKILL.md
```

Copy it to wherever your coding agent reads skills or project instructions, or tell the agent to read it at the start of a task. It covers the hard platform rules, lifecycle, pause and mute handling, saves, multiplayer, local validation, and the guided **"Upload this to Foundry Play"** publishing interview.

## Upload Directly From Your Coding Agent

Once you create a Foundry personal token with **Marketplace write** (`marketplace:write`) access in [AI Agents settings](/workspace/agents) and set `FOUNDRY_API_TOKEN` in your shell, you can simply tell your coding agent:

> "Upload this to Foundry Play."

Following `SKILL.md`, your agent will:

1. Ensure you are running the latest `@foundry-play/sdk` package (`npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play ...`, or update with `npm install @foundry-play/sdk@latest` / `npm install --global @foundry-play/sdk@latest`).
2. Run `npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play publish --inspect --json` to read `foundry-play.json`, find your build folder, check your existing Play Studio games, and scan your project for candidate cover and screenshot images (including checking whether each image matches Play's `16:10`, at least `640x400` cover requirement).
3. Ask you concisely for anything missing: whether this is a new game or an update, Title, semver Version, short About text, 1 to 3 genres, controls, orientation, free vs. paid price, and **whether to use a project image for the cover/screenshots or skip and upload images manually on the site**.
4. Update `foundry-play.json`, validate the build with `npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play validate --json` (fixing any blocking `FP001`-`FP014` errors), and run `npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play publish ... --json` to create/update the game, upload the chosen cover/screenshots, upload the build ZIP, and wait for Package X-Ray and Brotli inspection.
5. Give you a direct link to Play Studio (`https://play.joinfoundry.xyz/studio/games/<gameId>`, also listed under **Waiting to publish** at `https://play.joinfoundry.xyz/studio`) along with the exact `publishChecklist` of any remaining one-click items (such as content rating questions, rights confirmation, or manually uploading a cover image if you skipped it).

## A Workflow That Works

1. Make sure you're on the latest `@foundry-play/sdk` (`npm view @foundry-play/sdk version`, `npm install @foundry-play/sdk@latest`, or use `npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play ...`).
2. Have the agent read the rules and API signatures first: `play_sdk_rules(section="all")` (or targeted sections `limits`, `sandbox`, `cli`, `publishing`) and `play_sdk_api(topic="all")`.
3. Scaffold with the CLI for your engine and build the smallest playable version. The commands are in the [Play SDK Quickstart](/help/developers/play-sdk).
4. Run the build in the local emulator, then run `npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play validate --json` and fix every error. The codes and fixes are in [CLI and Local Emulator](/help/developers/play-sdk-cli).
5. Tell your agent to upload it to Foundry Play (`npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play publish`), answer its package and cover-image questions, and open the returned Play Studio link to complete content rating and click **Publish**.
6. Use `play_upsert_achievement` / `play_upsert_leaderboard` and `play_studio_game_config` to keep your game's achievements and leaderboards in sync with Play Studio.

Keep the platform rules in your project's instruction file too, so a new session starts with them. [Platform Rules and Budgets](/help/developers/play-sdk-platform-rules) has the full list.
