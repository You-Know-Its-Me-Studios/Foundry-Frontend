# @foundry-play/sdk

The official Platform SDK, CLI validator, Local Emulator, Multi-Player Room Lab, and engine adapters for building browser games on **Foundry Play** (`https://play.joinfoundry.xyz`).

- **Zero runtime dependencies** in the browser SDK (`< 5 KB` Brotli-11).
- **Zero-network sandbox ready** (`games.joinfoundry.xyz` strict CSP & relative asset paths).
- **Full v1 runtime:** Lifecycle (`ready`, `loadingProgress`, `onPause`/`onResume`), Meter & Demo hooks, Host Master Mute, Privacy-safe Player ID, Isolated Cloud Saves (4 slots / 1 MB), Achievements, Bounded Leaderboards, and Host-Bridged Online + Local Multiplayer (2-16 players + spectators, binary `Uint8Array` frames, host migration).
- **First-class Engine Coverage:** Vanilla TypeScript, Phaser, Three.js, KAPLAY, Godot 4.3+ (`FoundryPlay.gd`), and Unity WebGL (`FoundryPlay.jslib` + `FoundryPlay.cs`).
- **AI-Agent Native:** Live progressive-disclosure docs on `https://api.joinfoundry.xyz/mcp/public` + portable `SKILL.md`.

## Quick Start

```bash
# Scaffold a starter (vanilla-ts | phaser | threejs | kaplay | multiplayer-ts | godot | unity)
npx foundry-play init vanilla-ts my-game

# Launch the Local Emulator + Multi-Player Room Lab (exact production CSP)
npx foundry-play preview my-game --players 2

# Validate budgets, CSP compliance, Performance Score, and Loads Fast badge
npx foundry-play validate my-game

# Inspect project manifest, build output, and candidate cover images
npx foundry-play publish my-game --inspect

# Interactive or agent-driven publish (creates/updates draft, uploads cover + build ZIP)
npx foundry-play publish my-game --create --title "My Game" --version "1.0.0" --description "A fast browser arcade game." --genres "arcade" --cover ./cover.png

# List your Play Studio games or upload a new build to an existing game
npx foundry-play games
npx foundry-play upload my-game --game <game-id-or-slug> --notes "Bug fixes"
```

Create a personal token (`fdy_...`) with **Marketplace write** access at `https://joinfoundry.xyz/workspace/agents` and set `FOUNDRY_API_TOKEN` in your shell.

## Browser Usage

```ts
import { FoundryPlay } from "@foundry-play/sdk";

const sdk = await FoundryPlay.init();
sdk.lifecycle.loadingProgress(0.5);

let muted = sdk.system.isMuted();
sdk.system.onMuteChange(next => { muted = next; });
sdk.lifecycle.onPause(() => { /* pause rAF, physics, and audio */ });
sdk.lifecycle.onResume(() => { /* resume loop */ });

sdk.lifecycle.ready();
```
