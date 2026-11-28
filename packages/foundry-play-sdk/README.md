# @foundry-play/sdk

The official Platform SDK, CLI validator, Local Emulator, Multi-Player Room Lab, and engine adapters for building browser games on **Foundry Play** (`https://play.joinfoundry.xyz`).

- **Zero runtime dependencies** in the browser SDK (`< 7 KB` Brotli-11).
- **Zero-network sandbox ready** (`games.joinfoundry.xyz` strict CSP & relative asset paths).
- **Full v1 runtime:** Lifecycle (`ready`, `loadingProgress`, `onPause`/`onResume`), Meter & Demo hooks, Host Master Mute, Privacy-safe Player ID, Isolated Cloud Saves (4 slots / 1 MB), Achievements, Bounded Leaderboards, Universal Controller & Remappable Button Input (`sdk.input`, with Play's in-game and Account remapper + Xbox/PlayStation/Nintendo prompt glyphs), and Host-Bridged Online + Local Multiplayer (2-16 players + up to 32 spectators, binary `Uint8Array` frames, host migration, plus built-in Room Text & Voice Chat beside the game iframe).
- **First-class Engine Coverage:** Vanilla TypeScript, Phaser, Three.js, KAPLAY, Godot 4.3+ (`FoundryPlay.gd`), and Unity WebGL (`FoundryPlay.jslib` + `FoundryPlay.cs`).
- **AI-Agent Native:** Live progressive-disclosure docs on `https://api.joinfoundry.xyz/mcp/public` + portable `SKILL.md`.

## Always Use the Latest Package (Node.js 20+)

Because `@foundry-play/sdk` is a scoped npm package and `npx` caches older versions, always make sure you are running the latest version before scaffolding, validating, or uploading:

```bash
# Check latest published version on npm
npm view @foundry-play/sdk version

# Run the latest CLI directly from any folder (bypasses stale npx cache)
npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play help

# Or install/update globally
npm install --global @foundry-play/sdk@latest

# Or update inside an existing project
npm install @foundry-play/sdk@latest
```

> Bare `npx foundry-play ...` only works inside a project that already has `@foundry-play/sdk` installed in `node_modules`. Outside an initialized project, always pass `-p @foundry-play/sdk@latest`.

## Quick Start

```bash
# Scaffold a starter (vanilla-ts | phaser | threejs | kaplay | multiplayer-ts | godot | unity)
npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play init vanilla-ts my-game

# Launch the Local Emulator + Multi-Player Room Lab (exact production CSP)
npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play preview my-game --players 2

# Validate budgets, CSP compliance, Performance Score, and Loads Fast badge
npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play validate my-game

# Inspect project manifest, build output, and candidate cover images
npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play publish my-game --inspect

# Interactive or agent-driven publish (creates/updates draft, uploads cover + build ZIP)
npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play publish my-game --create --title "My Game" --version "1.0.0" --description "A fast browser arcade game." --genres "arcade" --cover ./cover.png

# List your Play Studio games or upload a new build to an existing game
npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play games
npx --yes --prefer-online -p @foundry-play/sdk@latest foundry-play upload my-game --game <game-id-or-slug> --notes "Bug fixes"
```

Create a personal token (`fdy_...`) with **Marketplace write** access at `https://joinfoundry.xyz/workspace/agents` and set `FOUNDRY_API_TOKEN` in your shell (or pass `--token fdy_...`). Uploaded drafts appear in **Play Studio** at `https://play.joinfoundry.xyz/studio` under **Waiting to publish**.

## Browser Usage

```ts
import { FoundryPlay } from "@foundry-play/sdk";

const sdk = await FoundryPlay.init();
sdk.lifecycle.loadingProgress(0.5);

let muted = sdk.system.isMuted();
sdk.system.onMuteChange(next => { muted = next; });
sdk.lifecycle.onPause(() => { /* pause rAF, physics, and audio */ });
sdk.lifecycle.onResume(() => { /* resume loop */ });

sdk.input.defineActions([
  { id: "move", label: "Move", kind: "axis2d", default: "left_stick" },
  { id: "jump", label: "Jump", kind: "button", default: "south" },
]);

// Inside requestAnimationFrame:
const pad = sdk.input.poll(0);
if (pad.connected) {
  const { x, y } = pad.actionAxis("move");
  if (pad.justPressed("jump")) player.jump();
}

sdk.lifecycle.ready();
```
