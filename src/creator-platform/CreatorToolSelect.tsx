import { useId } from "react";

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

export function SelectWithOtherField({
  label,
  value,
  otherValue,
  options,
  placeholder,
  otherPlaceholder,
  required = false,
  onChange,
  onOtherChange,
}: {
  label: string;
  value: string;
  otherValue: string;
  options: readonly string[];
  placeholder: string;
  otherPlaceholder: string;
  required?: boolean;
  onChange: (value: string) => void;
  onOtherChange: (value: string) => void;
}) {
  const selectId = useId();
  const isOther = value === OTHER_OPTION_VALUE;

  return (
    <div className="cp-field">
      <label className="cp-label" htmlFor={selectId}>
        {label}
      </label>
      <select
        id={selectId}
        className="cp-select"
        required={required}
        value={value}
        onChange={(e) => {
          const next = e.target.value;
          onChange(next);
          if (next !== OTHER_OPTION_VALUE && otherValue) onOtherChange("");
        }}
      >
        <option value="">{placeholder}</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
        <option value={OTHER_OPTION_VALUE}>Other</option>
      </select>
      {isOther && (
        <input
          className="cp-input"
          style={{ marginTop: 6 }}
          required
          aria-label={`Custom ${label}`}
          placeholder={otherPlaceholder}
          value={otherValue}
          onChange={(e) => onOtherChange(e.target.value)}
        />
      )}
    </div>
  );
}
