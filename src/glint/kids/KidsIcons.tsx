import "./kids.css";

export const AVATAR_META: Record<string, { label: string; bg: string; fg: string; ear: string }> = {
  gloop: { label: "Gloop", bg: "#10b981", fg: "#ecfdf5", ear: "#34d399" },
  owl: { label: "Wise Owl", bg: "#d97706", fg: "#fffbeb", ear: "#f59e0b" },
  otter: { label: "River Otter", bg: "#0284c7", fg: "#f0f9ff", ear: "#38bdf8" },
  fox: { label: "Meadow Fox", bg: "#ea580c", fg: "#fff7ed", ear: "#fb923c" },
  dragon: { label: "Lantern Dragon", bg: "#7c3aed", fg: "#f5f3ff", ear: "#a78bfa" },
  frog: { label: "Lily Frog", bg: "#16a34a", fg: "#f0fdf4", ear: "#4ade80" },
  bear: { label: "Cloud Bear", bg: "#db2777", fg: "#fdf2f8", ear: "#f472b6" },
  bee: { label: "Sun Bee", bg: "#ca8a04", fg: "#fefce8", ear: "#facc15" },
  turtle: { label: "Moss Turtle", bg: "#0d9488", fg: "#f0fdfa", ear: "#2dd4bf" },
  panda: { label: "Bamboo Panda", bg: "#475569", fg: "#f8fafc", ear: "#94a3b8" },
  bunny: { label: "Clover Bunny", bg: "#e11d48", fg: "#fff1f2", ear: "#fb7185" },
  starling: { label: "Sky Starling", bg: "#2563eb", fg: "#eff6ff", ear: "#60a5fa" },
};

export const SYMBOL_META: Record<string, { label: string; color: string }> = {
  rocket: { label: "Rocket", color: "#ea580c" },
  frog: { label: "Frog", color: "#16a34a" },
  star: { label: "Star", color: "#eab308" },
  cloud: { label: "Cloud", color: "#0ea5e9" },
  acorn: { label: "Acorn", color: "#b45309" },
  whale: { label: "Whale", color: "#2563eb" },
  kite: { label: "Kite", color: "#db2777" },
  lantern: { label: "Lantern", color: "#f59e0b" },
  sun: { label: "Sun", color: "#f59e0b" },
  boat: { label: "Boat", color: "#0284c7" },
  owl: { label: "Owl", color: "#9333ea" },
  moon: { label: "Moon", color: "#4f46e5" },
  drum: { label: "Drum", color: "#dc2626" },
  leaf: { label: "Leaf", color: "#15803d" },
  bell: { label: "Bell", color: "#d97706" },
  shell: { label: "Shell", color: "#0d9488" },
  spark: { label: "Spark", color: "#7c3aed" },
};

/** Warm geometric mascot badge for zero-PII child profiles (works identically across every browser/OS). */
export function KidAvatarBadge({ avatarId, size = 72 }: { avatarId: string; size?: number }) {
  const meta = AVATAR_META[avatarId] || AVATAR_META.gloop;
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" role="img" aria-label={meta.label}>
      <circle cx="40" cy="40" r="38" fill={meta.bg} />
      <circle cx="22" cy="22" r="10" fill={meta.ear} />
      <circle cx="58" cy="22" r="10" fill={meta.ear} />
      <circle cx="40" cy="44" r="24" fill={meta.fg} opacity="0.96" />
      <circle cx="31" cy="40" r="4" fill="#1e293b" />
      <circle cx="49" cy="40" r="4" fill="#1e293b" />
      <circle cx="32.5" cy="38.5" r="1.3" fill="#ffffff" />
      <circle cx="50.5" cy="38.5" r="1.3" fill="#ffffff" />
      <path d="M32 51 Q40 58 48 51" fill="none" stroke="#1e293b" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

/** Friendly pre-reader visual icon for 3-Picture Passcodes and 6-Icon Magic Pair sequences. */
export function KidSymbolIcon({ iconId, size = 30 }: { iconId: string; size?: number }) {
  const meta = SYMBOL_META[iconId] || { label: iconId, color: "#0f766e" };
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      {iconId === "sun" && (
        <>
          <circle cx="16" cy="16" r="7" fill={meta.color} />
          <path d="M16 3v4M16 25v4M3 16h4M25 16h4M7 7l3 3M22 22l3 3M25 7l-3 3M10 22l-3 3" stroke={meta.color} strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}
      {iconId === "moon" && <path d="M21 6a11 11 0 1 0 5 18 9 9 0 0 1-5-18Z" fill={meta.color} />}
      {iconId === "star" && <path d="M16 4l3.6 7.4L28 12.6l-6 5.8 1.4 8.2L16 22.6 8.6 26.6 10 18.4 4 12.6l8.4-1.2Z" fill={meta.color} />}
      {iconId === "cloud" && <path d="M10 24h13a5 5 0 0 0 .8-9.9A7 7 0 0 0 10.5 12 4.5 4.5 0 0 0 10 24Z" fill={meta.color} />}
      {iconId === "rocket" && (
        <>
          <path d="M16 4c5 3 7 9 7 15l-7 4-7-4c0-6 2-12 7-15Z" fill={meta.color} />
          <circle cx="16" cy="14" r="3" fill="#ffffff" />
          <path d="M12 24l4 5 4-5" fill="#facc15" />
        </>
      )}
      {iconId === "frog" && (
        <>
          <circle cx="11" cy="10" r="4" fill={meta.color} />
          <circle cx="21" cy="10" r="4" fill={meta.color} />
          <ellipse cx="16" cy="19" rx="11" ry="8" fill={meta.color} />
          <circle cx="11" cy="10" r="1.6" fill="#ffffff" />
          <circle cx="21" cy="10" r="1.6" fill="#ffffff" />
          <path d="M11 21q5 4 10 0" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      )}
      {iconId === "boat" && (
        <>
          <path d="M16 6v13H8l8-13Z" fill={meta.color} />
          <path d="M5 21h22l-3 6H8l-3-6Z" fill={meta.color} opacity="0.85" />
        </>
      )}
      {iconId === "owl" && (
        <>
          <ellipse cx="16" cy="17" rx="10" ry="11" fill={meta.color} />
          <circle cx="12" cy="14" r="3.4" fill="#ffffff" />
          <circle cx="20" cy="14" r="3.4" fill="#ffffff" />
          <circle cx="12" cy="14" r="1.4" fill="#1e293b" />
          <circle cx="20" cy="14" r="1.4" fill="#1e293b" />
          <path d="M14 19l2 3 2-3Z" fill="#facc15" />
        </>
      )}
      {iconId === "drum" && (
        <>
          <ellipse cx="16" cy="11" rx="10" ry="4" fill="#facc15" />
          <path d="M6 11v11c0 2.2 4.5 4 10 4s10-1.8 10-4V11" fill={meta.color} />
          <path d="M9 14l4 8 3-8 4 8 3-8" stroke="#ffffff" strokeWidth="1.8" fill="none" />
        </>
      )}
      {iconId === "leaf" && (
        <>
          <path d="M25 6C13 6 7 13 7 25c12 0 18-7 18-19Z" fill={meta.color} />
          <path d="M7 25L20 12" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {iconId === "kite" && (
        <>
          <path d="M16 4l9 10-9 11-9-11 9-10Z" fill={meta.color} />
          <path d="M16 25c0 2 3 3 5 3" stroke={meta.color} strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      )}
      {iconId === "bell" && (
        <>
          <path d="M16 5a8 8 0 0 0-8 8v6l-2 3h20l-2-3v-6a8 8 0 0 0-8-8Z" fill={meta.color} />
          <circle cx="16" cy="25" r="2.6" fill={meta.color} />
        </>
      )}
      {iconId === "shell" && (
        <>
          <path d="M16 25c-7 0-11-5-11-11 0-4 5-8 11-8s11 4 11 8c0 6-4 11-11 11Z" fill={meta.color} />
          <path d="M16 6v19M11 8l5 17M21 8l-5 17" stroke="#ffffff" strokeWidth="1.6" />
        </>
      )}
      {iconId === "spark" && <path d="M16 3l3 10 10 3-10 3-3 10-3-10-10-3 10-3Z" fill={meta.color} />}
      {iconId === "acorn" && (
        <>
          <path d="M7 13c0-4 4-7 9-7s9 3 9 7H7Z" fill="#78350f" />
          <path d="M9 13h14v4c0 5-3 9-7 10-4-1-7-5-7-10v-4Z" fill={meta.color} />
        </>
      )}
      {iconId === "whale" && (
        <>
          <path d="M5 19c0-6 5-10 12-10 5 0 8 3 9 7 2-1 3-3 3-5 1 3 0 6-2 8-1 4-5 6-11 6-7 0-11-2-11-6Z" fill={meta.color} />
          <circle cx="11" cy="17" r="1.5" fill="#ffffff" />
        </>
      )}
      {iconId === "lantern" && (
        <>
          <rect x="11" y="5" width="10" height="3" rx="1" fill="#78350f" />
          <ellipse cx="16" cy="17" rx="8" ry="9" fill={meta.color} />
          <rect x="11" y="25" width="10" height="3" rx="1" fill="#78350f" />
        </>
      )}
    </svg>
  );
}
