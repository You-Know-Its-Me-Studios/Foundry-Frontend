import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowsClockwise,
  ChatCircle,
  Check,
  Compass,
  Kanban,
  LockSimple,
  MagnifyingGlass,
  Notebook,
  Package,
  Play,
  Pulse,
  Sparkle,
  Stack
} from "@/components/icons";
import { AlloyMark, AlloyWordmarkText } from "../alloy/AlloyBrand";
import { AMITY_AVATAR, AmityWordmark } from "../alloy/ui";
import { PackageXRayBadge, ProoflineBadge } from "../components/BrandMarks";
import { GlintMark } from "../glint/brand";
import { alloyPath, glintUrl } from "../domain/origins";
import "./alloy-showcase.css";

type ShowcaseView = "pulse" | "workbench" | "board" | "amity";
type PulseFilter = "all" | "shipped" | "build-log";
type CompareMode = "wipe" | "onion";
type BoardColumn = "progress" | "review" | "done";
type AmityPromptId = "blockers" | "release-notes";

interface BoardTask {
  id: string;
  code: string;
  title: string;
  tag: string;
  owner: string;
  ownerInitials: string;
  column: BoardColumn;
  scopeLock?: { path: string; agent: string };
  hasCapsule?: boolean;
  linkedWorkbench?: boolean;
}

const INITIAL_TASKS: BoardTask[] = [
  {
    id: "lobby-sync",
    code: "KEST-21",
    title: "Rollback lobby state sync",
    tag: "Netcode",
    owner: "Tomas Vega",
    ownerInitials: "TV",
    column: "progress",
    scopeLock: { path: "src/net/lobby.ts", agent: "Claude Code" }
  },
  {
    id: "chunk-buffer",
    code: "KEST-24",
    title: "Tilemap chunk streaming buffer",
    tag: "Renderer",
    owner: "Nadia Cho",
    ownerInitials: "NC",
    column: "progress",
    scopeLock: { path: "src/gfx/chunks.ts", agent: "Codex" }
  },
  {
    id: "hud-lighting",
    code: "KEST-18",
    title: "Lanternfall HUD & tile lighting v4",
    tag: "Workbench",
    owner: "Hana Park",
    ownerInitials: "HP",
    column: "review",
    linkedWorkbench: true
  },
  {
    id: "tilemap-baker",
    code: "KEST-15",
    title: "Tilemap Baker Marketplace export",
    tag: "Release",
    owner: "Nadia Cho",
    ownerInitials: "NC",
    column: "done",
    hasCapsule: true
  }
];

const WORKBENCH_PINS = [
  {
    id: 1,
    x: 63,
    y: 23,
    author: "Hana Park",
    role: "Pixel Art & UI",
    note: "Segmented HP pips stay crisp at 720p without overlapping the upper tile row.",
    coords: "0.63, 0.23 · Iteration 4"
  },
  {
    id: 2,
    x: 68,
    y: 55,
    author: "Nadia Cho",
    role: "Graphics",
    note: "Warm brazier falloff separates playable flagstones from deep pits. Ready to approve v4.",
    coords: "0.68, 0.55 · Iteration 4"
  }
] as const;

const COLUMN_META: Array<{ id: BoardColumn; label: string; next: BoardColumn }> = [
  { id: "progress", label: "In Progress", next: "review" },
  { id: "review", label: "In Review", next: "done" },
  { id: "done", label: "Done", next: "progress" }
];

const NAV_VIEWS: Array<{ id: ShowcaseView; label: string }> = [
  { id: "pulse", label: "Pulse" },
  { id: "workbench", label: "Workbench" },
  { id: "board", label: "Board" },
  { id: "amity", label: "Amity AI" }
];

const PULSE_FILTERS: Array<{ id: PulseFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "shipped", label: "Shipped" },
  { id: "build-log", label: "Build Log" }
];

const SESSION_CAPSULE = {
  author: "Tomas Vega",
  agent: "Claude Code",
  when: "2h ago",
  summary: "Added chunk bounds serialization and deterministic zip manifest hashing for Marketplace export.",
  files: ["src/render/baker.ts", "src/io/exportZip.ts", "src/io/exportZip.test.ts"],
  verification: "vitest 48/48 passed · Package X-Ray 0 outbound hosts"
};

/** Compact tactical game thumbnail for the embedded Glint card on Pulse. */
function GlintThumbSvg({ uid }: { uid: string }) {
  return (
    <svg
      className="alloy-showcase-glint-thumb"
      viewBox="0 0 88 64"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={`${uid}-gt-glow`} cx="64%" cy="48%" r="48%">
          <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.72" />
          <stop offset="55%" stopColor="#2dd4bf" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#08101c" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="88" height="64" fill="#08101c" />
      <rect width="88" height="64" fill={`url(#${uid}-gt-glow)`} />
      <g shapeRendering="crispEdges">
        <rect x="8" y="26" width="18" height="10" fill="#182a3a" />
        <rect x="28" y="26" width="18" height="10" fill="#21384b" />
        <rect x="48" y="26" width="18" height="10" fill="#324148" />
        <rect x="68" y="26" width="14" height="10" fill="#1d2f40" />
        <rect x="8" y="38" width="18" height="10" fill="#162534" />
        <rect x="28" y="38" width="18" height="10" fill="#1d4048" stroke="#2dd4bf" strokeWidth="1" />
        <rect x="48" y="38" width="18" height="10" fill="#3a4542" />
        <rect x="68" y="38" width="14" height="10" fill="#1b2b3b" />
        <rect x="33" y="24" width="8" height="14" fill="#0d1724" stroke="#5eead4" strokeWidth="1" />
        <rect x="55" y="22" width="6" height="12" fill="#2c333f" />
        <rect x="56" y="18" width="4" height="5" fill="#fbbf24" />
        <rect x="6" y="6" width="22" height="5" fill="#122130" />
        <rect x="8" y="8" width="5" height="2" fill="#34d399" />
        <rect x="14" y="8" width="5" height="2" fill="#34d399" />
        <rect x="20" y="8" width="5" height="2" fill="#34d399" />
      </g>
    </svg>
  );
}

/** Custom 2D pixel-tactics viewport & HUD pass: v3 flat pass vs v4 rim lighting and final HUD. */
function LanternfallSceneSvg({ mode, uid }: { mode: "v3" | "v4"; uid: string }) {
  const final = mode === "v4";
  const tileCols = [0, 1, 2, 3, 4, 5, 6];
  const tileRows = [0, 1, 2, 3];

  const tileFill = (col: number, row: number) => {
    if (!final) {
      return (col + row) % 2 === 0 ? "#24303e" : "#1e2936";
    }
    const dx = col - 4.3;
    const dy = row - 1.4;
    const dist = Math.hypot(dx, dy);
    if (dist < 1.35) return "#4a4337";
    if (dist < 2.25) return "#333f48";
    if (dist < 3.2) return "#223344";
    return (col + row) % 2 === 0 ? "#182636" : "#142030";
  };

  return (
    <svg viewBox="0 0 600 280" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${uid}-bg-${mode}`} x1="0" y1="0" x2="0" y2="1">
          {final ? (
            <>
              <stop offset="0%" stopColor="#060c16" />
              <stop offset="55%" stopColor="#0c1826" />
              <stop offset="100%" stopColor="#09121c" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#121a24" />
              <stop offset="100%" stopColor="#17212d" />
            </>
          )}
        </linearGradient>
        <radialGradient id={`${uid}-lantern-${mode}`} cx="67%" cy="52%" r="42%">
          {final ? (
            <>
              <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.44" />
              <stop offset="40%" stopColor="#f59e0b" stopOpacity="0.16" />
              <stop offset="76%" stopColor="#2dd4bf" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#060c16" stopOpacity="0" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#64748b" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#121a24" stopOpacity="0" />
            </>
          )}
        </radialGradient>
        <linearGradient id={`${uid}-moon-${mode}`} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Backdrop */}
      <rect width="600" height="280" fill={`url(#${uid}-bg-${mode})`} />

      {/* Background moonlit ruins or v3 reference grid */}
      {final ? (
        <g>
          <polygon points="90,0 205,0 130,190 45,190" fill={`url(#${uid}-moon-${mode})`} />
          <polygon points="260,0 355,0 285,175 205,175" fill={`url(#${uid}-moon-${mode})`} opacity="0.6" />
          <circle cx="485" cy="40" r="1.4" fill="#cbd5e1" opacity="0.7" />
          <circle cx="534" cy="64" r="1.1" fill="#5eead4" opacity="0.65" />
          <circle cx="170" cy="30" r="1.2" fill="#e2e8f0" opacity="0.55" />
          <rect x="0" y="74" width="600" height="32" fill="#091320" opacity="0.7" />
        </g>
      ) : (
        <g stroke="#2a394a" strokeWidth="0.75" opacity="0.5">
          {[40, 80, 120, 160, 200, 240].map(y => (
            <line key={`h-${y}`} x1="0" y1={y} x2="600" y2={y} />
          ))}
          {[100, 200, 300, 400, 500].map(x => (
            <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="280" />
          ))}
        </g>
      )}

      {/* Ruined stone bridge archway wall */}
      <g shapeRendering="crispEdges">
        <rect x="46" y="76" width="508" height="34" fill={final ? "#142131" : "#1f2b38"} />
        <rect x="46" y="76" width="508" height="4" fill={final ? "#2a4158" : "#344557"} />
        {/* Crenellations */}
        {[64, 136, 212, 360, 436, 504].map(x => (
          <g key={`merlon-${x}`}>
            <rect x={x} y="62" width="32" height="16" fill={final ? "#19293b" : "#253342"} />
            <rect x={x} y="62" width="32" height="3" fill={final ? "#3b5670" : "#3e5062"} />
          </g>
        ))}
        {/* Moss & carved stone cracks on v4 */}
        {final && (
          <>
            <rect x="140" y="76" width="18" height="6" fill="#1d5b54" />
            <rect x="148" y="82" width="10" height="5" fill="#164642" />
            <rect x="442" y="76" width="22" height="5" fill="#1d5b54" />
          </>
        )}
      </g>

      {/* Courtyard floor foundation lip */}
      <rect x="58" y="232" width="484" height="14" fill={final ? "#0a121c" : "#151e28"} />

      {/* Courtyard stone tile grid (7x4 crisp flagstones) */}
      <g shapeRendering="crispEdges">
        {tileRows.map(row =>
          tileCols.map(col => {
            const x = 62 + col * 68;
            const y = 112 + row * 30;
            const moveTile =
              (col === 1 && row === 2) ||
              (col === 2 && row === 1) ||
              (col === 2 && row === 2) ||
              (col === 3 && row === 2) ||
              (col === 2 && row === 3);
            return (
              <g key={`t-${col}-${row}`}>
                <rect
                  x={x}
                  y={y}
                  width="64"
                  height="26"
                  fill={tileFill(col, row)}
                  stroke={final ? "#0d1623" : "#354759"}
                  strokeWidth="1"
                />
                {/* Top bevel highlight on v4 */}
                {final && (
                  <rect
                    x={x + 1}
                    y={y + 1}
                    width="62"
                    height="2"
                    fill={col >= 3 && col <= 5 && row <= 2 ? "#7a684f" : "#304860"}
                    opacity="0.45"
                  />
                )}
                {/* Tactical movement range tiles */}
                {moveTile && (
                  <rect
                    x={x + 2}
                    y={y + 2}
                    width="60"
                    height="22"
                    fill={final ? "#2dd4bf" : "none"}
                    fillOpacity={final ? "0.14" : undefined}
                    stroke={final ? "#2dd4bf" : "#5e768e"}
                    strokeWidth={final ? "1.3" : "1"}
                    strokeDasharray={final ? undefined : "4 3"}
                  />
                )}
              </g>
            );
          })
        )}
      </g>

      {/* Left stone pillar */}
      <g shapeRendering="crispEdges">
        {final && <ellipse cx="148" cy="158" rx="22" ry="6" fill="#050a11" opacity="0.55" />}
        <rect x="134" y="96" width="24" height="60" fill={final ? "#1d2f42" : "#2e3d4d"} />
        <rect x="152" y="96" width="6" height="60" fill={final ? "#4f4638" : "#253342"} />
        <rect x="130" y="90" width="32" height="8" fill={final ? "#294159" : "#3b4d5f"} />
        {final && <rect x="157" y="96" width="2" height="58" fill="#fbbf24" opacity="0.65" />}
      </g>

      {/* Right stone pillar */}
      <g shapeRendering="crispEdges">
        {final && <ellipse cx="478" cy="158" rx="24" ry="6" fill="#050a11" opacity="0.6" />}
        <rect x="462" y="96" width="24" height="60" fill={final ? "#2a3442" : "#2e3d4d"} />
        <rect x="462" y="96" width="5" height="60" fill={final ? "#68553f" : "#374859"} />
        <rect x="458" y="90" width="32" height="8" fill={final ? "#354659" : "#3b4d5f"} />
        {final && <rect x="461" y="96" width="2" height="58" fill="#fbbf24" opacity="0.72" />}
      </g>

      {/* Hooded Lantern-Bearer character sprite (col 2, row 2) */}
      <g shapeRendering="crispEdges">
        {final && <ellipse cx="228" cy="192" rx="18" ry="5" fill="#040910" opacity="0.65" />}
        {/* Boots */}
        <rect x="220" y="182" width="6" height="8" fill={final ? "#0f172a" : "#334155"} />
        <rect x="230" y="182" width="6" height="8" fill={final ? "#0f172a" : "#334155"} />
        {/* Cloak body */}
        <rect x="215" y="156" width="26" height="28" fill={final ? "#172b3d" : "#394b5d"} />
        <rect x="219" y="160" width="18" height="22" fill={final ? "#1e3a52" : "#44586c"} />
        {/* Hood & visor */}
        <rect x="218" y="142" width="20" height="16" fill={final ? "#142636" : "#394b5d"} />
        <rect x="223" y="148" width="11" height="6" fill={final ? "#08101a" : "#22303e"} />
        <rect x="229" y="150" width="3" height="2" fill={final ? "#5eead4" : "#8aa0b5"} />
        {/* Rim light edge on right side of cloak facing brazier */}
        {final && (
          <>
            <rect x="239" y="144" width="2" height="38" fill="#fbbf24" opacity="0.82" />
            <rect x="215" y="144" width="2" height="38" fill="#5eead4" opacity="0.45" />
          </>
        )}
        {/* Lantern staff */}
        <rect x="245" y="146" width="3" height="42" fill={final ? "#64748b" : "#55687b"} />
        <rect x="243" y="142" width="7" height="7" fill={final ? "#fbbf24" : "#6b7e91"} />
        {final && <rect x="245" y="144" width="3" height="3" fill="#fef3c7" />}
      </g>

      {/* Courtyard Brazier Pedestal (col 4, row 1-2) */}
      <g shapeRendering="crispEdges">
        {final && <ellipse cx="401" cy="176" rx="26" ry="7" fill="#050a11" opacity="0.6" />}
        {/* Plinth */}
        <rect x="385" y="154" width="32" height="20" fill={final ? "#2c3846" : "#344454"} />
        <rect x="381" y="148" width="40" height="8" fill={final ? "#3c4855" : "#415364"} />
        {/* Iron fire bowl */}
        <rect x="387" y="138" width="28" height="10" fill={final ? "#1e2630" : "#2a3846"} />
        {/* Flame core */}
        {final ? (
          <>
            <rect x="392" y="124" width="18" height="14" fill="#f97316" />
            <rect x="395" y="118" width="12" height="18" fill="#fbbf24" />
            <rect x="398" y="124" width="6" height="10" fill="#fef3c7" />
            {/* Rising ember motes */}
            <rect x="394" y="106" width="3" height="3" fill="#fde68a" />
            <rect x="408" y="98" width="2" height="2" fill="#fbbf24" />
            <rect x="401" y="88" width="2" height="2" fill="#f97316" />
          </>
        ) : (
          <rect x="392" y="130" width="18" height="8" fill="#4f6275" />
        )}
      </g>

      {/* Warm brazier bloom overlay on v4 */}
      <rect width="600" height="280" fill={`url(#${uid}-lantern-${mode})`} />

      {/* Top-Center Game HUD: v3 raw debug bar vs v4 polished indie HUD (clear of corner tags) */}
      {final ? (
        <g>
          <rect
            x="204"
            y="10"
            width="192"
            height="46"
            rx="6"
            fill="#09111d"
            fillOpacity="0.9"
            stroke="#2dd4bf"
            strokeOpacity="0.5"
            strokeWidth="1"
          />
          {/* Portrait frame */}
          <rect x="212" y="17" width="32" height="32" rx="4" fill="#132234" stroke="#334155" strokeWidth="1" />
          <g shapeRendering="crispEdges">
            <rect x="220" y="24" width="16" height="14" fill="#1e3a52" />
            <rect x="224" y="29" width="8" height="4" fill="#08101a" />
            <rect x="228" y="30" width="3" height="2" fill="#5eead4" />
            <rect x="218" y="38" width="20" height="8" fill="#152b3e" />
          </g>
          {/* Segmented HP pips */}
          <rect x="252" y="19" width="30" height="7" rx="1.5" fill="#34d399" />
          <rect x="285" y="19" width="30" height="7" rx="1.5" fill="#34d399" />
          <rect x="318" y="19" width="30" height="7" rx="1.5" fill="#34d399" />
          <rect x="351" y="19" width="34" height="7" rx="1.5" fill="#1e293b" stroke="#334155" strokeWidth="0.8" />
          {/* Lantern oil gauge */}
          <rect x="252" y="31" width="133" height="5" rx="2" fill="#172334" />
          <rect x="252" y="31" width="104" height="5" rx="2" fill="#fbbf24" />
          {/* Crisp HUD sub-label */}
          <text x="252" y="48" fill="#94a3b8" fontSize="9" fontFamily="monospace" fontWeight="600">
            WARDEN LV.04 · OIL 78%
          </text>
        </g>
      ) : (
        <g>
          <rect
            x="204"
            y="10"
            width="192"
            height="46"
            fill="#17222e"
            stroke="#516478"
            strokeWidth="1"
            strokeDasharray="3 2"
          />
          <rect x="212" y="17" width="32" height="32" fill="none" stroke="#4b5e73" strokeWidth="1" />
          <text x="252" y="29" fill="#94a3b8" fontSize="10" fontFamily="monospace">
            HP: 3/4 [DEBUG]
          </text>
          <text x="252" y="44" fill="#64748b" fontSize="9" fontFamily="monospace">
            TILE 14,08 · UNLIT
          </text>
        </g>
      )}

      {/* Bottom-Right Tactical Action Strip: v3 wire boxes vs v4 framed actions */}
      {final ? (
        <g>
          <rect
            x="372"
            y="214"
            width="178"
            height="52"
            rx="6"
            fill="#09111d"
            fillOpacity="0.9"
            stroke="#334155"
            strokeWidth="1"
          />
          <text x="384" y="230" fill="#5eead4" fontSize="9" fontFamily="monospace" fontWeight="600">
            TURN 04 · 2 AP
          </text>
          <rect x="384" y="237" width="48" height="20" rx="3" fill="#2b2316" stroke="#fbbf24" strokeWidth="1" />
          <text x="394" y="250" fill="#fde68a" fontSize="9" fontFamily="monospace" fontWeight="700">
            FLARE
          </text>
          <rect x="438" y="237" width="48" height="20" rx="3" fill="#10292d" stroke="#2dd4bf" strokeWidth="1" />
          <text x="450" y="250" fill="#99f6e4" fontSize="9" fontFamily="monospace" fontWeight="700">
            DASH
          </text>
          <rect x="492" y="237" width="46" height="20" rx="3" fill="#152030" stroke="#475569" strokeWidth="1" />
          <text x="503" y="250" fill="#cbd5e1" fontSize="9" fontFamily="monospace" fontWeight="700">
            WARD
          </text>
        </g>
      ) : (
        <g>
          <rect
            x="372"
            y="220"
            width="178"
            height="44"
            fill="#17222e"
            stroke="#516478"
            strokeWidth="1"
            strokeDasharray="3 2"
          />
          <rect x="384" y="232" width="46" height="20" fill="none" stroke="#64748b" strokeWidth="1" />
          <rect x="438" y="232" width="46" height="20" fill="none" stroke="#64748b" strokeWidth="1" />
          <rect x="492" y="232" width="46" height="20" fill="none" stroke="#64748b" strokeWidth="1" />
          <text x="403" y="246" fill="#7c90a6" fontSize="9" fontFamily="monospace">
            1
          </text>
          <text x="457" y="246" fill="#7c90a6" fontSize="9" fontFamily="monospace">
            2
          </text>
          <text x="511" y="246" fill="#7c90a6" fontSize="9" fontFamily="monospace">
            3
          </text>
        </g>
      )}
    </svg>
  );
}

/** Live Alloy workspace preview for the Foundry homepage mirroring Pulse, Workbench, Board + Hive, and Amity AI. */
export function AlloyShowcase({ compact = false }: { compact?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [view, setView] = useState<ShowcaseView>("pulse");
  const [pulseFilter, setPulseFilter] = useState<PulseFilter>("all");
  const [liked, setLiked] = useState<Record<string, boolean>>({ p1: false, p2: false, p3: false });
  const [reposted, setReposted] = useState<Record<string, boolean>>({ p1: false, p2: false, p3: false });
  const [compareMode, setCompareMode] = useState<CompareMode>("wipe");
  const [wipe, setWipe] = useState(46);
  const [onionOpacity, setOnionOpacity] = useState(45);
  const [activePin, setActivePin] = useState<1 | 2>(1);
  const [approved, setApproved] = useState(false);
  const [tasks, setTasks] = useState<BoardTask[]>(INITIAL_TASKS);
  const [capsuleOpen, setCapsuleOpen] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [amityPrompt, setAmityPrompt] = useState<AmityPromptId | null>(null);
  const amityLogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (view === "amity" && amityPrompt && amityLogRef.current) {
      amityLogRef.current.scrollTop = amityLogRef.current.scrollHeight;
    }
  }, [view, amityPrompt]);

  const pin = WORKBENCH_PINS.find(item => item.id === activePin) || WORKBENCH_PINS[0];

  const activeLocks = tasks.filter(task => task.column !== "done" && task.scopeLock);
  const openTasks = tasks.filter(task => task.column !== "done");
  const doneTasks = tasks.filter(task => task.column === "done");

  const toggleApprove = () => {
    const next = !approved;
    setApproved(next);
    setTasks(current =>
      current.map(task =>
        task.id === "hud-lighting" ? { ...task, column: next ? "done" : "review" } : task
      )
    );
  };

  const advanceTask = (id: string) => {
    setTasks(current =>
      current.map(task => {
        if (task.id !== id) return task;
        const meta = COLUMN_META.find(col => col.id === task.column)!;
        if (id === "hud-lighting") setApproved(meta.next === "done");
        return { ...task, column: meta.next };
      })
    );
  };

  const renderNavIcon = (id: ShowcaseView) => {
    if (id === "pulse") return <Pulse size={16} aria-hidden="true" />;
    if (id === "workbench") return <Stack size={16} aria-hidden="true" />;
    if (id === "board") return <Kanban size={16} aria-hidden="true" />;
    return <img className="alloy-showcase-amity-icon" src={AMITY_AVATAR} alt="" width={16} height={16} />;
  };

  const hubActive = view === "workbench" || view === "board";
  const showPost = (tag: "shipped" | "build-log") => pulseFilter === "all" || pulseFilter === tag;

  return (
    <figure className={`alloy-showcase${compact ? " is-compact" : ""}`}>
      <div className="alloy-showcase-frame" data-surface="alloy" data-density="compact" data-surface-scope="">
        <div className="alloy-showcase-shell">
          <aside className="alloy-showcase-rail" aria-label="Alloy workspace navigation">
            <div className="alloy-showcase-rail-head">
              <span className="alloy-showcase-brand">
                <AlloyMark className="alloy-showcase-mark" />
                <AlloyWordmarkText className="alloy-showcase-wordmark" />
              </span>
              <span className="alloy-showcase-mobile-hub">
                <span className="alloy-showcase-monogram" aria-hidden="true">
                  KE
                </span>
                Kestrel Engine
              </span>
            </div>

            <div className="alloy-showcase-jump-wrap">
              <button
                type="button"
                className="alloy-showcase-jump"
                aria-expanded={jumpOpen}
                aria-haspopup="menu"
                onClick={() => setJumpOpen(open => !open)}
              >
                <MagnifyingGlass size={15} aria-hidden="true" />
                <span>Jump to...</span>
                <kbd>Ctrl K</kbd>
              </button>
              {jumpOpen && (
                <div className="alloy-showcase-jump-menu" role="menu" aria-label="Jump to view">
                  {NAV_VIEWS.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setView(item.id);
                        setJumpOpen(false);
                      }}
                    >
                      {renderNavIcon(item.id)}
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="alloy-showcase-tabs" role="tablist" aria-label="Alloy workspace views">
              {NAV_VIEWS.map(item => {
                const selected = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className={`alloy-showcase-rail-item${selected ? " is-active" : ""}`}
                    onClick={() => {
                      setView(item.id);
                      setJumpOpen(false);
                    }}
                  >
                    <span className="alloy-showcase-rail-icon" aria-hidden="true">
                      {renderNavIcon(item.id)}
                    </span>
                    <span className="alloy-showcase-rail-label">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="alloy-showcase-hubs">
              <p className="alloy-showcase-group-label">HUBS</p>
              <button
                type="button"
                className={`alloy-showcase-rail-item${hubActive ? " is-hub-active" : ""}`}
                onClick={() => {
                  setView(view === "workbench" ? "board" : "workbench");
                  setJumpOpen(false);
                }}
              >
                <span className="alloy-showcase-monogram" aria-hidden="true">
                  KE
                </span>
                <span className="alloy-showcase-rail-label">Kestrel Engine</span>
              </button>
              <a
                className="alloy-showcase-rail-item"
                href={alloyPath("/alloy/communities")}
                suppressHydrationWarning
              >
                <span className="alloy-showcase-rail-icon" aria-hidden="true">
                  <Compass size={16} />
                </span>
                <span className="alloy-showcase-rail-label">Explore Hubs</span>
              </a>
            </div>
          </aside>

          <div className="alloy-showcase-pane" role="tabpanel">
            {view === "pulse" && (
              <div className="alloy-showcase-pulse">
                <div className="alloy-showcase-pane-head">
                  <div className="alloy-showcase-crumb">
                    <strong>Pulse</strong>
                  </div>
                  <div className="alloy-showcase-pills" role="group" aria-label="Filter Pulse posts">
                    {PULSE_FILTERS.map(item => (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={pulseFilter === item.id}
                        onClick={() => setPulseFilter(item.id)}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="alloy-showcase-feed">
                  {showPost("shipped") && (
                    <article className="alloy-showcase-post">
                      <div className="alloy-showcase-post-top">
                        <span className="alloy-showcase-avatar">NC</span>
                        <div className="alloy-showcase-byline">
                          <span className="alloy-showcase-author">
                            <strong>Nadia Cho</strong>
                            <ProoflineBadge size="small" iconSize={15} />
                            <span className="alloy-showcase-handle">@nadiacho · 14m</span>
                          </span>
                          <span className="alloy-showcase-tag">
                            <Package size={12} aria-hidden="true" />
                            Shipped
                          </span>
                        </div>
                      </div>
                      <p className="alloy-showcase-post-text">
                        Shipped Kestrel Tilemap Baker v1.4 to Marketplace. Baked chunk culling cut
                        frame time from 11.2 ms to 4.1 ms on integrated GPUs.
                      </p>
                      <div className="alloy-showcase-embed">
                        <span className="alloy-showcase-embed-icon" aria-hidden="true">
                          <Package size={20} />
                        </span>
                        <div className="alloy-showcase-embed-copy">
                          <small>Marketplace · Engine Tools</small>
                          <strong>Kestrel Tilemap Baker v1.4</strong>
                          <span className="alloy-showcase-embed-meta">
                            <strong>$12</strong>
                            <PackageXRayBadge size="small" iconSize={16} />
                            <span>0 outbound hosts</span>
                          </span>
                        </div>
                      </div>
                      <div className="alloy-showcase-actions">
                        <span className="alloy-showcase-stat" aria-label="6 replies">
                          <ChatCircle size={14} aria-hidden="true" />6
                        </span>
                        <button
                          type="button"
                          className={`alloy-showcase-action${liked.p1 ? " is-active" : ""}`}
                          aria-pressed={liked.p1}
                          aria-label={liked.p1 ? "Unlike post by Nadia Cho" : "Like post by Nadia Cho"}
                          onClick={() => setLiked(cur => ({ ...cur, p1: !cur.p1 }))}
                        >
                          <Sparkle size={14} weight={liked.p1 ? "fill" : "regular"} aria-hidden="true" />
                          {liked.p1 ? 39 : 38}
                        </button>
                        <button
                          type="button"
                          className={`alloy-showcase-action${reposted.p1 ? " is-reposted" : ""}`}
                          aria-pressed={reposted.p1}
                          aria-label={
                            reposted.p1 ? "Undo repost by Nadia Cho" : "Repost post by Nadia Cho"
                          }
                          onClick={() => setReposted(cur => ({ ...cur, p1: !cur.p1 }))}
                        >
                          <ArrowsClockwise size={14} aria-hidden="true" />
                          {reposted.p1 ? 10 : 9}
                        </button>
                      </div>
                    </article>
                  )}

                  {showPost("build-log") && (
                    <article className="alloy-showcase-post">
                      <div className="alloy-showcase-post-top">
                        <span className="alloy-showcase-avatar is-alt">TV</span>
                        <div className="alloy-showcase-byline">
                          <span className="alloy-showcase-author">
                            <strong>Tomas Vega</strong>
                            <ProoflineBadge size="small" iconSize={15} />
                            <span className="alloy-showcase-handle">@tvega · 1h</span>
                          </span>
                          <span className="alloy-showcase-tag">
                            <Notebook size={12} aria-hidden="true" />
                            Build Log
                          </span>
                        </div>
                      </div>
                      <p className="alloy-showcase-post-text">
                        Pushed a playable Lanternfall combat test to Glint. Rollback netcode now
                        syncs 4-player co-op lobbies under 42 ms.
                      </p>
                      <div className="alloy-showcase-embed is-glint">
                        <GlintThumbSvg uid={uid} />
                        <div className="alloy-showcase-embed-copy">
                          <small className="alloy-showcase-glint-head">
                            <GlintMark decorative />
                            <span>Browser Build · 1.3 MB</span>
                          </small>
                          <strong>Lanternfall Co-op Test</strong>
                          <span className="alloy-showcase-embed-meta">
                            <a
                              className="alloy-showcase-glint-link"
                              href={glintUrl("/")}
                              suppressHydrationWarning
                            >
                              <Play size={12} weight="fill" aria-hidden="true" />
                              Play on Glint
                            </a>
                          </span>
                        </div>
                      </div>
                      <div className="alloy-showcase-actions">
                        <span className="alloy-showcase-stat" aria-label="11 replies">
                          <ChatCircle size={14} aria-hidden="true" />
                          11
                        </span>
                        <button
                          type="button"
                          className={`alloy-showcase-action${liked.p2 ? " is-active" : ""}`}
                          aria-pressed={liked.p2}
                          aria-label={liked.p2 ? "Unlike post by Tomas Vega" : "Like post by Tomas Vega"}
                          onClick={() => setLiked(cur => ({ ...cur, p2: !cur.p2 }))}
                        >
                          <Sparkle size={14} weight={liked.p2 ? "fill" : "regular"} aria-hidden="true" />
                          {liked.p2 ? 55 : 54}
                        </button>
                        <button
                          type="button"
                          className={`alloy-showcase-action${reposted.p2 ? " is-reposted" : ""}`}
                          aria-pressed={reposted.p2}
                          aria-label={
                            reposted.p2 ? "Undo repost by Tomas Vega" : "Repost post by Tomas Vega"
                          }
                          onClick={() => setReposted(cur => ({ ...cur, p2: !cur.p2 }))}
                        >
                          <ArrowsClockwise size={14} aria-hidden="true" />
                          {reposted.p2 ? 15 : 14}
                        </button>
                      </div>
                    </article>
                  )}

                  {showPost("build-log") && (
                    <article className="alloy-showcase-post">
                      <div className="alloy-showcase-post-top">
                        <span className="alloy-showcase-avatar is-warm">HP</span>
                        <div className="alloy-showcase-byline">
                          <span className="alloy-showcase-author">
                            <strong>Hana Park</strong>
                            <span className="alloy-showcase-handle">@hanapark · 3h</span>
                          </span>
                          <span className="alloy-showcase-tag">
                            <Notebook size={12} aria-hidden="true" />
                            Build Log
                          </span>
                        </div>
                      </div>
                      <p className="alloy-showcase-post-text">
                        Uploaded Lanternfall HUD &amp; tile lighting v4 to Kestrel Engine Workbench
                        with pixel-snapped health pips and warm brazier falloff.
                      </p>
                      <div className="alloy-showcase-actions">
                        <span className="alloy-showcase-stat" aria-label="4 replies">
                          <ChatCircle size={14} aria-hidden="true" />4
                        </span>
                        <button
                          type="button"
                          className={`alloy-showcase-action${liked.p3 ? " is-active" : ""}`}
                          aria-pressed={liked.p3}
                          aria-label={liked.p3 ? "Unlike post by Hana Park" : "Like post by Hana Park"}
                          onClick={() => setLiked(cur => ({ ...cur, p3: !cur.p3 }))}
                        >
                          <Sparkle size={14} weight={liked.p3 ? "fill" : "regular"} aria-hidden="true" />
                          {liked.p3 ? 22 : 21}
                        </button>
                        <button
                          type="button"
                          className={`alloy-showcase-action${reposted.p3 ? " is-reposted" : ""}`}
                          aria-pressed={reposted.p3}
                          aria-label={
                            reposted.p3 ? "Undo repost by Hana Park" : "Repost post by Hana Park"
                          }
                          onClick={() => setReposted(cur => ({ ...cur, p3: !cur.p3 }))}
                        >
                          <ArrowsClockwise size={14} aria-hidden="true" />
                          {reposted.p3 ? 4 : 3}
                        </button>
                        <button
                          type="button"
                          className="alloy-showcase-jump-chip"
                          onClick={() => setView("workbench")}
                        >
                          Open v4 in Workbench <ArrowRight size={12} aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  )}
                </div>
              </div>
            )}

            {view === "workbench" && (
              <div className="alloy-showcase-workbench">
                <div className="alloy-showcase-pane-head">
                  <div className="alloy-showcase-crumb">
                    <strong>Lanternfall HUD &amp; Tile Lighting</strong>
                    <span>Kestrel Engine · v3 vs v4</span>
                  </div>
                  <div className="alloy-showcase-wb-controls">
                    <div className="alloy-showcase-segmented" role="group" aria-label="Comparison view">
                      <button
                        type="button"
                        aria-pressed={compareMode === "wipe"}
                        onClick={() => setCompareMode("wipe")}
                      >
                        Wipe
                      </button>
                      <button
                        type="button"
                        aria-pressed={compareMode === "onion"}
                        onClick={() => setCompareMode("onion")}
                      >
                        Onion Skin
                      </button>
                    </div>
                    <button
                      type="button"
                      className={`alloy-showcase-approve${approved ? " is-approved" : ""}`}
                      aria-pressed={approved}
                      onClick={toggleApprove}
                    >
                      {approved ? (
                        <>
                          <Check size={14} weight="bold" aria-hidden="true" />
                          v4 Approved
                        </>
                      ) : (
                        "Approve v4"
                      )}
                    </button>
                  </div>
                </div>

                <div className="alloy-showcase-stage">
                  <div className="alloy-showcase-layer">
                    <LanternfallSceneSvg mode="v4" uid={uid} />
                  </div>
                  <div
                    className="alloy-showcase-layer"
                    style={
                      compareMode === "wipe"
                        ? { clipPath: `inset(0 ${100 - wipe}% 0 0)` }
                        : { opacity: onionOpacity / 100 }
                    }
                  >
                    <LanternfallSceneSvg mode="v3" uid={uid} />
                  </div>

                  <span className="alloy-showcase-stage-tag is-left">v3 · Flat Pass</span>
                  <span className="alloy-showcase-stage-tag is-right">v4 · Rim &amp; HUD</span>
                  <span className="alloy-showcase-metric">120 fps · 1.1 ms</span>

                  {compareMode === "wipe" && (
                    <>
                      <div
                        className="alloy-showcase-divider"
                        style={{ left: `${wipe}%` }}
                        aria-hidden="true"
                      >
                        <span className="alloy-showcase-knob">‹ ›</span>
                      </div>
                      <input
                        className="alloy-showcase-slider"
                        type="range"
                        min={10}
                        max={90}
                        value={wipe}
                        aria-label="Compare iteration 3 and iteration 4 wipe position"
                        onChange={event => setWipe(Number(event.target.value))}
                      />
                    </>
                  )}

                  {WORKBENCH_PINS.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      className={`alloy-showcase-pin${activePin === item.id ? " is-selected" : ""}`}
                      style={{ left: `${item.x}%`, top: `${item.y}%` }}
                      aria-label={`Review pin ${item.id} by ${item.author}`}
                      aria-pressed={activePin === item.id}
                      onClick={() => setActivePin(item.id)}
                    >
                      {item.id}
                    </button>
                  ))}
                </div>

                {compareMode === "onion" && (
                  <label className="alloy-showcase-onion">
                    <span>v4</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={onionOpacity}
                      aria-label="Iteration 3 onion skin opacity"
                      onChange={event => setOnionOpacity(Number(event.target.value))}
                    />
                    <span>v3 ({onionOpacity}%)</span>
                  </label>
                )}

                <div className="alloy-showcase-pin-note">
                  <span className="alloy-showcase-pin-tag">Pin #{pin.id}</span>
                  <div>
                    <p>
                      <strong>{pin.author}</strong>{" "}
                      <span className="alloy-showcase-role">{pin.role}</span>: &ldquo;{pin.note}&rdquo;
                    </p>
                    <small>{pin.coords}</small>
                  </div>
                </div>
              </div>
            )}

            {view === "board" && (
              <div className="alloy-showcase-board">
                <div className="alloy-showcase-pane-head">
                  <div className="alloy-showcase-crumb">
                    <strong>Kestrel Engine · Board</strong>
                    <span>Milestone 06 · Lanternfall Alpha</span>
                  </div>
                  <div className="alloy-showcase-board-meta">
                    <button
                      type="button"
                      className={`alloy-showcase-capsule-btn${capsuleOpen ? " is-open" : ""}`}
                      aria-expanded={capsuleOpen}
                      onClick={() => setCapsuleOpen(open => !open)}
                    >
                      <Package size={13} aria-hidden="true" />
                      Session Capsule
                    </button>
                    <span className="alloy-showcase-done-count">
                      {doneTasks.length}/{tasks.length} done
                    </span>
                  </div>
                </div>

                {capsuleOpen && (
                  <div className="alloy-showcase-capsule">
                    <div className="alloy-showcase-capsule-head">
                      <strong>
                        {SESSION_CAPSULE.author} with {SESSION_CAPSULE.agent}
                      </strong>
                      <span>{SESSION_CAPSULE.when}</span>
                    </div>
                    <p>{SESSION_CAPSULE.summary}</p>
                    <div className="alloy-showcase-capsule-files">
                      {SESSION_CAPSULE.files.map(file => (
                        <code key={file}>{file}</code>
                      ))}
                    </div>
                    <small>{SESSION_CAPSULE.verification}</small>
                  </div>
                )}

                <div className="alloy-showcase-columns">
                  {COLUMN_META.map(col => {
                    const colTasks = tasks.filter(item => item.column === col.id);
                    return (
                      <section key={col.id} className="alloy-showcase-col" aria-label={col.label}>
                        <header className="alloy-showcase-col-head">
                          <span>
                            <span className={`alloy-showcase-col-dot is-${col.id}`} aria-hidden="true" />
                            {col.label}
                          </span>
                          <span className="alloy-showcase-col-count">{colTasks.length}</span>
                        </header>
                        <div className="alloy-showcase-cards">
                          {colTasks.map(task => (
                            <button
                              key={task.id}
                              type="button"
                              className={`alloy-showcase-card${col.id === "done" ? " is-done" : ""}`}
                              aria-label={`${task.code} ${task.title}, ${col.label}`}
                              onClick={() => advanceTask(task.id)}
                            >
                              <span className="alloy-showcase-card-top">
                                <span className="alloy-showcase-card-code">{task.code}</span>
                                <span className="alloy-showcase-card-tag">{task.tag}</span>
                              </span>
                              <span className="alloy-showcase-card-title">{task.title}</span>
                              {col.id !== "done" && task.scopeLock && (
                                <span className="alloy-showcase-lock">
                                  <LockSimple size={12} aria-hidden="true" />
                                  <code>{task.scopeLock.path}</code>
                                  <span>· {task.scopeLock.agent}</span>
                                </span>
                              )}
                              {task.hasCapsule && (
                                <span className="alloy-showcase-capsule-pill">
                                  <Package size={12} aria-hidden="true" />
                                  Session Capsule
                                </span>
                              )}
                              <span className="alloy-showcase-card-foot">
                                {task.linkedWorkbench ? (
                                  <span className="alloy-showcase-card-wb">
                                    <Stack size={12} aria-hidden="true" />
                                    {approved ? "v4 Approved" : "v4 In Review"}
                                  </span>
                                ) : (
                                  <span className="alloy-showcase-card-owner">{task.owner}</span>
                                )}
                                <span className="alloy-showcase-mini-avatar" aria-hidden="true">
                                  {task.ownerInitials}
                                </span>
                              </span>
                            </button>
                          ))}
                        </div>
                      </section>
                    );
                  })}
                </div>
              </div>
            )}

            {view === "amity" && (
              <div className="alloy-showcase-amity">
                <div className="alloy-showcase-pane-head">
                  <div className="alloy-showcase-amity-head">
                    <AmityWordmark height={18} className="alloy-showcase-amity-wordmark" />
                    <span className="alloy-showcase-amity-scope">Kestrel Engine</span>
                  </div>
                </div>

                <div ref={amityLogRef} className="alloy-showcase-messages">
                  <div className="alloy-showcase-msg">
                    <span className="alloy-showcase-avatar is-alt">TV</span>
                    <div>
                      <p className="alloy-showcase-msg-head">
                        <strong>Tomas Vega</strong> <span>14:22</span>
                      </p>
                      <p>Which MCP file scope locks are active before Hana merges the HUD pass?</p>
                    </div>
                  </div>

                  <div className="alloy-showcase-msg is-amity">
                    <img src={AMITY_AVATAR} alt="" width={24} height={24} />
                    <div>
                      <p className="alloy-showcase-msg-head">
                        <strong>Amity AI</strong> <span>14:22</span>
                      </p>
                      <p>
                        {activeLocks.length ? (
                          <>
                            <strong>{activeLocks.length} active file scope {activeLocks.length === 1 ? "lock" : "locks"}</strong>{" "}
                            in Kestrel Engine:{" "}
                            {activeLocks.map((task, idx) => (
                              <span key={task.id}>
                                {idx > 0 ? ", " : ""}
                                <code>{task.scopeLock!.path}</code> ({task.code} ·{" "}
                                {task.scopeLock!.agent})
                              </span>
                            ))}
                            . Zero overlap with <code>src/ui/hud/</code>.
                          </>
                        ) : (
                          <>
                            No active file scope locks in Kestrel Engine. All tracked paths are
                            clear to merge.
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  {amityPrompt === "blockers" && (
                    <div className="alloy-showcase-msg is-amity">
                      <img src={AMITY_AVATAR} alt="" width={24} height={24} />
                      <div>
                        <p className="alloy-showcase-msg-head">
                          <strong>Amity AI</strong> <span>just now</span>
                        </p>
                        <p>
                          <strong>Open items ({openTasks.length}):</strong>{" "}
                          {openTasks.length
                            ? openTasks.map(task => `${task.code} ${task.title}`).join(" · ")
                            : "All Milestone 06 cards are Done. Ready to tag Lanternfall Alpha."}
                        </p>
                        {!approved && (
                          <button
                            type="button"
                            className="alloy-showcase-jump-chip"
                            onClick={() => setView("workbench")}
                          >
                            Review HUD v4 in Workbench <ArrowRight size={12} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {amityPrompt === "release-notes" && (
                    <div className="alloy-showcase-msg is-amity">
                      <img src={AMITY_AVATAR} alt="" width={24} height={24} />
                      <div>
                        <p className="alloy-showcase-msg-head">
                          <strong>Amity AI</strong> <span>just now</span>
                        </p>
                        <p>
                          <strong>Draft release notes ({doneTasks.length} shipped):</strong>{" "}
                          {doneTasks.length
                            ? doneTasks.map(task => `${task.title} (${task.code})`).join(" · ")
                            : "No cards in Done yet."}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="alloy-showcase-amity-prompts">
                  <button
                    type="button"
                    className={amityPrompt === "blockers" ? "is-active" : undefined}
                    onClick={() =>
                      setAmityPrompt(cur => (cur === "blockers" ? null : "blockers"))
                    }
                  >
                    <Sparkle size={13} aria-hidden="true" />
                    Check open blockers
                  </button>
                  <button
                    type="button"
                    className={amityPrompt === "release-notes" ? "is-active" : undefined}
                    onClick={() =>
                      setAmityPrompt(cur => (cur === "release-notes" ? null : "release-notes"))
                    }
                  >
                    <Sparkle size={13} aria-hidden="true" />
                    Draft release notes
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="alloy-showcase-foot">
          <span className="alloy-showcase-status">
            <span className="alloy-showcase-dot" aria-hidden="true" />
            Kestrel Engine · 3 active
          </span>
          <a className="alloy-showcase-open" href={alloyPath("/alloy")} suppressHydrationWarning>
            Open Alloy <ArrowRight size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
    </figure>
  );
}
