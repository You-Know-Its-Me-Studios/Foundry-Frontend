# @foundry-ykims/foundry

Official modular **Foundry SDK & interactive CLI** — install **Glint** browser game tools (`< 7 KB` runtime, Local Emulator, Multi-Player Room Lab, validator, and Glint Studio publisher) and **Foundry developer tools** (Remote MCP Server setup) from one zero-dependency npm package.

- **Interactive Modular Setup:** Run `npx @foundry-ykims/foundry` to pick modules with Spacebar and install locally, globally, or scaffold a new Glint game folder.
- **Zero runtime dependencies** in both the CLI and the browser SDK (`< 7 KB` Brotli-11).
- **Zero-network sandbox ready** (`games.joinfoundry.xyz` strict CSP & relative asset paths).
- **Full Glint v1 runtime:** Lifecycle (`ready`, `loadingProgress`, `onPause`/`onResume`), Meter & Demo hooks, Host Master Mute, Privacy-safe Player ID, Isolated Cloud Saves (4 slots / 1 MB), Achievements, Bounded Leaderboards, Universal Controller & Remappable Button Input (`sdk.input`, with Glint's in-game and Account remapper + Xbox/PlayStation/Nintendo prompt glyphs), and Host-Bridged Online + Local Multiplayer (2-16 players + up to 32 spectators, binary `Uint8Array` frames, host migration, plus built-in Room Text & Voice Chat beside the game iframe).
- **First-class Engine Coverage:** Vanilla TypeScript, Phaser, Three.js, KAPLAY, Godot 4.3+ (`Glint.gd`), and Unity WebGL (`Glint.jslib` + `Glint.cs`).
- **AI-Agent Native:** Live progressive-disclosure docs on `https://api.joinfoundry.xyz/mcp/public`, authenticated Foundry tools on `https://api.joinfoundry.xyz/mcp`, one-command `.mcp.json` setup (`npx @foundry-ykims/foundry mcp --write`), and portable `SKILL.md`.

## Interactive Setup (Recommended — Node.js 20+)

```bash
# Launch the interactive modular TUI wizard (↑/↓ move · Space toggle · Enter confirm)
npx @foundry-ykims/foundry

# Preview planned actions without running npm or writing files
npx @foundry-ykims/foundry setup --dry-run
```

Choose the modules you need (`Glint SDK & CLI`, `Foundry MCP Server`, `Foundry Playtester (Player 0)`, plus upcoming `Courses & Learning` and `Marketplace & License API`), then install:
- **This project (local)** — runs `npm install @foundry-ykims/foundry@latest` (or drops standalone `./glint.js` into plain HTML5 folders without `package.json`), and merges `.mcp.json` if selected.
- **Globally (system-wide)** — runs `npm install --global @foundry-ykims/foundry@latest` so both `foundry` and `glint` commands work everywhere.
- **New Glint game folder** — picks an engine starter/adapter and scaffolds a ready-to-run project.

## Direct CLI Commands (Zero `-p` Flag Needed)

Because the package exposes a `foundry` binary matching `@foundry-ykims/foundry`, you can invoke every command directly with `npx`:

```bash
# Scaffold a starter (vanilla-ts | phaser | threejs | kaplay | multiplayer-ts | godot | unity)
npx @foundry-ykims/foundry glint init vanilla-ts my-game

# Launch the Local Emulator + Multi-Player Room Lab (exact production CSP)
npx @foundry-ykims/foundry glint preview my-game --players 2

# Validate budgets, CSP compliance, Performance Score, and Loads Fast badge
npx @foundry-ykims/foundry glint validate my-game

# Inspect project manifest, build output, and candidate cover images
npx @foundry-ykims/foundry glint publish my-game --inspect

# Interactive or agent-driven publish (creates/updates draft, uploads cover + build ZIP)
npx @foundry-ykims/foundry glint publish my-game --create --title "My Game" --version "1.0.0" --description "A fast browser arcade game." --genres "arcade" --cover ./cover.png

# List your Glint Studio games or upload a new build to an existing game
npx @foundry-ykims/foundry glint games
npx @foundry-ykims/foundry glint upload my-game --game <game-id-or-slug> --notes "Bug fixes"

# Launch the interactive Player 0 Playtester terminal (any game engine / build)
npx @foundry-ykims/foundry playtest

# Or run playtester commands directly
npx @foundry-ykims/foundry playtest init --engine godot --adapter
npx @foundry-ykims/foundry playtest verify
npx @foundry-ykims/foundry playtest run smoke
npx @foundry-ykims/foundry playtest compare

# Display or write/merge Foundry Remote MCP servers into ./.mcp.json
npx @foundry-ykims/foundry mcp
npx @foundry-ykims/foundry mcp --write
```

### Installing or Updating Directly

```bash
# Check latest published version on npm
npm view @foundry-ykims/foundry version

# Install or update globally (exposes both `foundry` and `glint` commands)
npm install --global @foundry-ykims/foundry@latest

# Install or update inside an existing project
npm install @foundry-ykims/foundry@latest

# Bypass stale npx cache when running one-off commands
npx --yes --prefer-online @foundry-ykims/foundry@latest glint validate .
```

Create a personal token (`fdy_...`) with **Marketplace write** access at `https://joinfoundry.xyz/workspace/agents` and set `FOUNDRY_API_TOKEN` in your shell (or pass `--token fdy_...`). Uploaded drafts appear in **Glint Studio** at `https://joinfoundry.xyz/glint/studio` under **Waiting to publish**.

## Modular Runtime Imports

```ts
import { Glint } from "@foundry-ykims/foundry/glint";

const sdk = await Glint.init();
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

### Package Entry Points

| Import Path | Target |
| --- | --- |
| `@foundry-ykims/foundry/glint` | Modular Glint SDK runtime (ESM, CJS, TypeScript types) |
| `@foundry-ykims/foundry` | Root export (re-exports Glint SDK runtime) |
| `@foundry-ykims/foundry/glint/browser` | Standalone `< 7 KB` Brotli-11 browser IIFE (`window.Glint`) |
| `@foundry-ykims/foundry/browser` | Standalone `< 7 KB` Brotli-11 browser IIFE (`window.Glint`) |
