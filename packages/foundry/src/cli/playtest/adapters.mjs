import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

export const PLAYTEST_ADAPTERS = Object.freeze({
  godot: Object.freeze({
    id: "godot",
    label: "Godot 4 (GDScript AutoLoad)",
    dir: "adapters/playtest/godot",
    defaultOutSubdir: "addons/foundry_playtest",
    instructions: [
      "Add FoundryPlaytest.gd as an AutoLoad singleton (Project Settings -> Autoload).",
      "Implement get_playtest_observation(), reset_playtest(seed, start_at), and handle_playtest_action(action, params, step_ms) on your game controller or hook them to the autoload callbacks.",
      "Set build_path/launch_cmd in foundry.playtest.json (e.g. godot --headless --path .) and run /verify.",
    ],
  }),
  unity: Object.freeze({
    id: "unity",
    label: "Unity (C# MonoBehaviour)",
    dir: "adapters/playtest/unity",
    defaultOutSubdir: "Assets/FoundryPlaytest",
    instructions: [
      "Attach FoundryPlaytestBridge.cs to a persistent GameObject (DontDestroyOnLoad).",
      "Bind OnReset, OnObserve, and OnAct delegates to your game manager.",
      "Build your Unity player (or pass -batchmode -nographics for headless runs), set build_path in foundry.playtest.json, and run /verify.",
    ],
  }),
  unreal: Object.freeze({
    id: "unreal",
    label: "Unreal Engine (C++ WebSocket Subsystem)",
    dir: "adapters/playtest/unreal",
    defaultOutSubdir: "Source/FoundryPlaytest",
    instructions: [
      "Enable the built-in WebSockets module in your *.Build.cs PrivateDependencyModuleNames.",
      "Add FoundryPlaytestBridge.h/.cpp to your game module and bind your GameInstance observe/act/reset hooks.",
      "Launch your packaged build (optionally with -nullrhi for headless runs), set build_path in foundry.playtest.json, and run /verify.",
    ],
  }),
  generic: Object.freeze({
    id: "generic",
    label: "Generic (WS / HTTP / TCP / stdio + JS reference)",
    dir: "adapters/playtest/generic",
    defaultOutSubdir: "foundry-playtest",
    instructions: [
      "Follow PROTOCOL.md (4 JSON messages: handshake, reset, observe, act) in Rust/Bevy, C++/SDL, Python/Pygame, GameMaker, Love2D, or JS/TS.",
      "Connect to process.env.FOUNDRY_PLAYTEST_URL when FOUNDRY_PLAYTEST=1 is set (or expose ws/http/tcp/stdio).",
      "Run /verify inside `foundry playtest` to confirm handshake and initial observation.",
    ],
  }),
});

export function mapEngineToAdapterId(engine) {
  const norm = String(engine || "").toLowerCase().trim();
  if (norm === "godot" || norm === "unity" || norm === "unreal") return norm;
  return "generic";
}

export function installPlaytestAdapter(engineOrAdapter = "generic", targetDir = ".") {
  const adapterId = PLAYTEST_ADAPTERS[engineOrAdapter] ? engineOrAdapter : mapEngineToAdapterId(engineOrAdapter);
  const spec = PLAYTEST_ADAPTERS[adapterId];
  const srcDir = resolve(PKG_ROOT, spec.dir);
  if (!existsSync(srcDir)) {
    throw new Error(`Playtest adapter source missing: ${srcDir}`);
  }
  const destination = resolve(targetDir);
  mkdirSync(destination, { recursive: true });
  cpSync(srcDir, destination, { recursive: true });
  const files = readdirSync(destination).filter(f => existsSync(join(srcDir, f)));
  return {
    adapterId,
    label: spec.label,
    destination,
    files,
    instructions: [...spec.instructions],
  };
}
