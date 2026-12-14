export const OTHER_OPTION_VALUE = "__other__";

export const ENGINE_OPTIONS = [
  "Godot 4",
  "Unreal Engine 5",
  "Unity",
  "GameMaker",
  "Bevy",
  "Phaser",
  "Three.js",
  "KAPLAY",
  "Love2D",
  "Construct 3",
  "RPG Maker",
  "Defold",
  "Raylib",
  "Pico-8",
  "HTML5 / Canvas",
  "Custom Engine",
] as const;

export const AI_STACK_OPTIONS = [
  "None",
  "Claude Code",
  "Cursor",
  "Codex",
  "GitHub Copilot",
  "Windsurf",
  "Antigravity",
  "Gemini",
  "ChatGPT",
  "Cline",
  "Aider",
  "Local LLM",
] as const;

export const ART_TOOL_OPTIONS = [
  "None",
  "Aseprite",
  "Blender",
  "Photoshop",
  "Clip Studio Paint",
  "Krita",
  "Figma",
  "Procreate",
  "MagicaVoxel",
  "Substance 3D",
  "FMOD",
  "Wwise",
  "FL Studio",
  "Ableton Live",
  "Audacity",
] as const;

export function resolveSelectWithOther(choice: string, custom: string): string {
  return choice === OTHER_OPTION_VALUE ? custom.trim() : choice.trim();
}
