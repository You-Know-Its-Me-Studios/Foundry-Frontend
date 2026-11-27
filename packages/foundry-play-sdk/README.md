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

# Upload certified build to Play Studio
npx foundry-play upload my-game --game <game-id> --token <fdy_...>
```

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
