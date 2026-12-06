import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChatCircle,
  Check,
  CheckCircle,
  Heart,
  Kanban,
  Pulse,
  Sparkle,
  Stack
} from "@/components/icons";
import { AlloyWordmark } from "../alloy/AlloyBrand";
import { GlintMark } from "../glint/brand";
import { alloyPath, glintUrl } from "../domain/origins";
import "./alloy-showcase.css";

type ShowcaseTab = "workbench" | "board" | "room" | "pulse";
type BoardColumn = "progress" | "review" | "done";

interface BoardTask {
  id: string;
  title: string;
  tag: string;
  owner: string;
  column: BoardColumn;
}

const INITIAL_TASKS: BoardTask[] = [
  { id: "lighting", title: "Arena lighting v3", tag: "Workbench", owner: "Maya", column: "review" },
  { id: "dash", title: "Dash-cancel hitboxes", tag: "Code", owner: "Devon", column: "progress" },
  { id: "saves", title: "Glint cloud save slots", tag: "Glint SDK", owner: "Sam", column: "progress" },
  { id: "foley", title: "Reactor hum & footsteps", tag: "Audio", owner: "Eli", column: "done" }
];

const WORKBENCH_PINS = [
  {
    id: 1,
    x: 56,
    y: 37,
    author: "Maya",
    role: "Art Lead",
    note: "Rim light separates the spire cleanly from the sky dome. Ready to lock v3.",
    detail: "Pinned to coordinates (0.56, 0.37) · Iteration 3"
  },
  {
    id: 2,
    x: 33,
    y: 72,
    author: "Devon",
    role: "Gameplay",
    note: "Floor hazard ring holds contrast even when scaled down for mobile screens.",
    detail: "Pinned to coordinates (0.33, 0.72) · Iteration 3"
  }
] as const;

const COLUMN_META: Array<{ id: BoardColumn; label: string; next: BoardColumn }> = [
  { id: "progress", label: "In Progress", next: "review" },
  { id: "review", label: "In Review", next: "done" },
  { id: "done", label: "Done", next: "progress" }
];

const TABS: Array<{ id: ShowcaseTab; label: string; Icon: typeof Stack }> = [
  { id: "workbench", label: "Workbench", Icon: Stack },
  { id: "board", label: "Board", Icon: Kanban },
  { id: "room", label: "Room", Icon: ChatCircle },
  { id: "pulse", label: "Pulse", Icon: Pulse }
];

/** Procedural two-pass indie game arena scene: unlit v2 greybox vs lit v3 shader. */
function ArenaSceneSvg({ mode, uid }: { mode: "v2" | "v3"; uid: string }) {
  const lit = mode === "v3";
  return (
    <svg viewBox="0 0 560 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${uid}-sky-${mode}`} x1="0" y1="0" x2="0" y2="1">
          {lit ? (
            <>
              <stop offset="0%" stopColor="#08111f" />
              <stop offset="56%" stopColor="#142338" />
              <stop offset="100%" stopColor="#2e1e1c" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#121a23" />
              <stop offset="100%" stopColor="#19232e" />
            </>
          )}
        </linearGradient>
        <radialGradient id={`${uid}-glow-${mode}`} cx="54%" cy="46%" r="48%">
          {lit ? (
            <>
              <stop offset="0%" stopColor="#f59a73" stopOpacity="0.48" />
              <stop offset="42%" stopColor="#f08c66" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#08111f" stopOpacity="0" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#6a7e93" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#121a23" stopOpacity="0" />
            </>
          )}
        </radialGradient>
        <linearGradient id={`${uid}-deck-${mode}`} x1="0" y1="0" x2="1" y2="1">
          {lit ? (
            <>
              <stop offset="0%" stopColor="#223244" />
              <stop offset="55%" stopColor="#182534" />
              <stop offset="100%" stopColor="#2c2224" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#26323f" />
              <stop offset="100%" stopColor="#1d2732" />
            </>
          )}
        </linearGradient>
        <linearGradient id={`${uid}-beam-${mode}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f5a584" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#f5a584" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Sky dome */}
      <rect width="560" height="260" fill={`url(#${uid}-sky-${mode})`} />
      <rect width="560" height="260" fill={`url(#${uid}-glow-${mode})`} />

      {/* Background horizon grid / stars */}
      {lit ? (
        <g opacity="0.75">
          <circle cx="88" cy="36" r="1.3" fill="#e7eef4" />
          <circle cx="152" cy="54" r="1" fill="#9daebf" />
          <circle cx="436" cy="34" r="1.4" fill="#f5a584" />
          <circle cx="486" cy="64" r="1.1" fill="#e7eef4" />
          <circle cx="388" cy="24" r="1" fill="#7fb8f5" />
          <ellipse cx="420" cy="48" rx="92" ry="18" fill="none" stroke="#f08c66" strokeOpacity="0.22" strokeWidth="1.2" transform="rotate(-14 420 48)" />
          {/* Volumetric diagonal shafts */}
          <polygon points="348,0 440,0 326,210 250,210" fill={`url(#${uid}-beam-${mode})`} />
          <polygon points="448,0 520,0 434,200 378,200" fill={`url(#${uid}-beam-${mode})`} opacity="0.65" />
        </g>
      ) : (
        <g stroke="#324354" strokeWidth="0.75" opacity="0.45">
          <line x1="0" y1="52" x2="560" y2="52" />
          <line x1="0" y1="104" x2="560" y2="104" />
          <line x1="0" y1="156" x2="560" y2="156" />
          <line x1="112" y1="0" x2="112" y2="260" />
          <line x1="224" y1="0" x2="224" y2="260" />
          <line x1="336" y1="0" x2="336" y2="260" />
          <line x1="448" y1="0" x2="448" y2="260" />
        </g>
      )}

      {/* Distant architectural silhouette */}
      <polygon
        points="0,168 78,128 142,146 218,116 320,140 412,102 496,126 560,110 560,260 0,260"
        fill={lit ? "#0c1522" : "#16202a"}
      />

      {/* Isometric floating hexagonal arena deck */}
      <polygon
        points="74,186 196,136 392,136 492,186 392,244 196,244"
        fill={lit ? "#0f1722" : "#18222c"}
      />
      <polygon
        points="82,178 198,130 390,130 484,178 390,234 198,234"
        fill={`url(#${uid}-deck-${mode})`}
        stroke={lit ? "#f08c66" : "#4a5d70"}
        strokeOpacity={lit ? "0.7" : "0.65"}
        strokeWidth={lit ? "1.6" : "1"}
      />

      {/* Arena inner floor geometry & hazard ring */}
      <polygon
        points="132,178 214,144 372,144 436,178 372,218 214,218"
        fill="none"
        stroke={lit ? "#f08c66" : "#4b5f73"}
        strokeOpacity={lit ? "0.85" : "0.5"}
        strokeWidth={lit ? "2" : "1"}
        strokeDasharray={lit ? undefined : "5 4"}
      />
      <ellipse
        cx="292"
        cy="178"
        rx="88"
        ry="24"
        fill={lit ? "#f08c66" : "none"}
        fillOpacity={lit ? "0.1" : undefined}
        stroke={lit ? "#7fb8f5" : "#495d70"}
        strokeOpacity={lit ? "0.75" : "0.45"}
        strokeWidth="1.4"
      />

      {/* Flanking pylons */}
      <g>
        <polygon points="154,158 172,108 184,114 174,162" fill={lit ? "#28394c" : "#2e3d4c"} />
        <polygon points="172,108 184,114 190,158 174,162" fill={lit ? "#182330" : "#222f3c"} />
        {lit && <line x1="172" y1="108" x2="154" y2="158" stroke="#7fb8f5" strokeWidth="1.4" />}

        <polygon points="402,158 412,110 424,104 428,158" fill={lit ? "#2a3c50" : "#2e3d4c"} />
        <polygon points="424,104 436,112 442,158 428,158" fill={lit ? "#47302c" : "#222f3c"} />
        {lit && <line x1="424" y1="104" x2="428" y2="158" stroke="#f5a584" strokeWidth="1.6" />}
      </g>

      {/* Central Reactor Obelisk / Spire */}
      <g>
        {/* Ground shadow */}
        {lit && <ellipse cx="282" cy="182" rx="52" ry="12" fill="#060b12" opacity="0.6" />}
        {/* Left facet */}
        <polygon
          points="296,38 262,166 296,178"
          fill={lit ? "#23364b" : "#384858"}
          stroke={lit ? "#7fb8f5" : "#5e7286"}
          strokeWidth={lit ? "1.1" : "0.9"}
        />
        {/* Right rim-lit facet */}
        <polygon
          points="296,38 332,166 296,178"
          fill={lit ? "#43312f" : "#2a3846"}
          stroke={lit ? "#f5a584" : "#4b5e70"}
          strokeWidth={lit ? "1.8" : "0.9"}
        />
        {/* Glowing core slit */}
        <polygon
          points="296,72 306,118 296,160 286,118"
          fill={lit ? "#f7b292" : "#586c80"}
        />
        {lit && (
          <>
            <polygon points="296,84 301,118 296,148 291,118" fill="#fff3eb" />
            <ellipse
              cx="296"
              cy="118"
              rx="42"
              ry="11"
              fill="none"
              stroke="#f08c66"
              strokeWidth="1.6"
              strokeOpacity="0.8"
              transform="rotate(-12 296 118)"
            />
            <ellipse
              cx="296"
              cy="118"
              rx="54"
              ry="14"
              fill="none"
              stroke="#7fb8f5"
              strokeWidth="1.1"
              strokeOpacity="0.55"
              transform="rotate(14 296 118)"
            />
          </>
        )}
      </g>

      {/* Player character silhouette on near deck */}
      <g>
        {lit && <polygon points="214,202 232,198 188,214 176,210" fill="#060b12" opacity="0.65" />}
        <path
          d="M216 202 L220 184 L214 176 L221 164 L229 164 L234 175 L230 186 L232 202 L227 202 L225 190 L221 202 Z"
          fill={lit ? "#121c27" : "#3a4c5e"}
          stroke={lit ? "#f5a584" : "#64788c"}
          strokeWidth={lit ? "1.3" : "0.8"}
        />
        <circle cx="225" cy="158" r="4.5" fill={lit ? "#121c27" : "#3a4c5e"} stroke={lit ? "#f5a584" : "#64788c"} strokeWidth="1.1" />
        {lit && <circle cx="227" cy="157" r="1.4" fill="#c8ff2e" />}
      </g>

      {/* Wireframe bounding callout visible only on v2 greybox */}
      {!lit && (
        <rect
          x="252"
          y="30"
          width="88"
          height="154"
          fill="none"
          stroke="#7a8fa4"
          strokeWidth="0.9"
          strokeDasharray="4 4"
          opacity="0.7"
        />
      )}
    </svg>
  );
}

/** Interactive Alloy Hub preview for the Foundry homepage (sample indie game hub, zero live data). */
export function AlloyShowcase({ compact = false }: { compact?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [tab, setTab] = useState<ShowcaseTab>("workbench");
  const [wipe, setWipe] = useState(48);
  const [activePin, setActivePin] = useState<1 | 2>(1);
  const [accepted, setAccepted] = useState(false);
  const [tasks, setTasks] = useState<BoardTask[]>(INITIAL_TASKS);
  const [amityRan, setAmityRan] = useState(false);
  const [liked, setLiked] = useState<Record<string, boolean>>({ p1: false, p2: false, p3: false });
  const messagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (tab === "room" && amityRan && messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [tab, amityRan]);

  const pin = WORKBENCH_PINS.find(item => item.id === activePin) || WORKBENCH_PINS[0];

  const toggleAccept = () => {
    const next = !accepted;
    setAccepted(next);
    setTasks(current =>
      current.map(task =>
        task.id === "lighting" ? { ...task, column: next ? "done" : "review" } : task
      )
    );
  };

  const advanceTask = (id: string) => {
    setTasks(current =>
      current.map(task => {
        if (task.id !== id) return task;
        const meta = COLUMN_META.find(col => col.id === task.column)!;
        if (id === "lighting") setAccepted(meta.next === "done");
        return { ...task, column: meta.next };
      })
    );
  };

  return (
    <figure className={`alloy-showcase${compact ? " is-lead-plate" : ""}`}>
      <div
        className="alloy-showcase-frame"
        data-surface="alloy"
        data-theme="dark"
        data-density="compact"
        data-surface-scope=""
      >
        <div className="alloy-showcase-bar">
          <span className="alloy-showcase-brand">
            <AlloyWordmark decorative />
            <span className="alloy-showcase-hub">Starfall Protocol</span>
          </span>
          <span className="alloy-showcase-live">
            <span className="alloy-showcase-dot" aria-hidden="true" />
            3 online
          </span>
        </div>

        <div className="alloy-showcase-body">
          <div className="alloy-showcase-nav" role="tablist" aria-label="Alloy workspace views">
            {TABS.map(({ id, label, Icon }) => {
              const selected = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={selected ? "is-active" : undefined}
                  onClick={() => setTab(id)}
                >
                  <Icon size={15} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="alloy-showcase-pane" role="tabpanel">
            {tab === "workbench" && (
              <div className="alloy-showcase-workbench">
                <div className="alloy-showcase-pane-head">
                  <div>
                    <strong>Boss Arena Lighting</strong>
                    <span>Wipe compare · v2 vs v3</span>
                  </div>
                  <button
                    type="button"
                    className={`alloy-showcase-accept${accepted ? " is-accepted" : ""}`}
                    aria-pressed={accepted}
                    onClick={toggleAccept}
                  >
                    {accepted ? (
                      <>
                        <Check size={14} weight="bold" aria-hidden="true" />
                        v3 Accepted
                      </>
                    ) : (
                      "Accept v3"
                    )}
                  </button>
                </div>

                <div className="alloy-showcase-stage">
                  <div className="alloy-showcase-layer">
                    <ArenaSceneSvg mode="v3" uid={uid} />
                  </div>
                  <div
                    className="alloy-showcase-layer alloy-showcase-layer-before"
                    style={{ clipPath: `inset(0 ${100 - wipe}% 0 0)` }}
                  >
                    <ArenaSceneSvg mode="v2" uid={uid} />
                  </div>

                  <span className="alloy-showcase-badge is-left">v2 · Greybox</span>
                  <span className="alloy-showcase-badge is-right">v3 · Final Shader</span>
                  <span className="alloy-showcase-metric">60 fps · 42 draws</span>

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
                    aria-label="Drag to compare Iteration 2 and Iteration 3 lighting"
                    onChange={event => setWipe(Number(event.target.value))}
                  />

                  {WORKBENCH_PINS.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      className={`alloy-showcase-pin${activePin === item.id ? " is-selected" : ""}`}
                      style={{ left: `${item.x}%`, top: `${item.y}%` }}
                      aria-label={`View review pin ${item.id} by ${item.author}`}
                      aria-pressed={activePin === item.id}
                      onClick={() => setActivePin(item.id)}
                    >
                      {item.id}
                    </button>
                  ))}
                </div>

                <div className="alloy-showcase-pin-note">
                  <span className="alloy-showcase-pin-tag">Pin #{pin.id}</span>
                  <div>
                    <p>
                      <strong>{pin.author}</strong>{" "}
                      <span className="alloy-showcase-role">{pin.role}</span>: “{pin.note}”
                    </p>
                    <small>{pin.detail}</small>
                  </div>
                </div>
              </div>
            )}

            {tab === "board" && (
              <div className="alloy-showcase-board-wrap">
                <div className="alloy-showcase-pane-head">
                  <div>
                    <strong>Sprint 04 · Vertical Slice</strong>
                    <span>Click any card to move status</span>
                  </div>
                  <span className="alloy-showcase-pill">
                    {tasks.filter(item => item.column === "done").length}/{tasks.length} done
                  </span>
                </div>
                <div className="alloy-showcase-columns">
                  {COLUMN_META.map(col => {
                    const colTasks = tasks.filter(item => item.column === col.id);
                    return (
                      <div key={col.id} className="alloy-showcase-col">
                        <div className="alloy-showcase-col-head">
                          <span>{col.label}</span>
                          <span>{colTasks.length}</span>
                        </div>
                        <div className="alloy-showcase-cards">
                          {colTasks.map(task => (
                            <button
                              key={task.id}
                              type="button"
                              className={`alloy-showcase-card${col.id === "done" ? " is-done" : ""}`}
                              onClick={() => advanceTask(task.id)}
                              title="Click to move to next column"
                            >
                              <span className="alloy-showcase-card-title">{task.title}</span>
                              <span className="alloy-showcase-card-meta">
                                <span>{task.tag}</span>
                                <span>{task.owner}</span>
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === "room" && (
              <div className="alloy-showcase-room">
                <div className="alloy-showcase-pane-head">
                  <div>
                    <strong>#ship-checklist</strong>
                    <span>Room thread · Amity AI enabled</span>
                  </div>
                </div>
                <div ref={messagesRef} className="alloy-showcase-messages">
                  <div className="alloy-showcase-msg">
                    <span className="alloy-showcase-avatar">M</span>
                    <div>
                      <p className="alloy-showcase-msg-head">
                        <strong>Maya</strong> <span>18:14</span>
                      </p>
                      <p>Uploaded Arena Lighting v3 and pinned the spire rim light for sign-off.</p>
                      <button
                        type="button"
                        className="alloy-showcase-inline-chip"
                        onClick={() => {
                          setActivePin(1);
                          setTab("workbench");
                        }}
                      >
                        Inspect v3 in Workbench <ArrowRight size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div className="alloy-showcase-msg">
                    <span className="alloy-showcase-avatar is-alt">D</span>
                    <div>
                      <p className="alloy-showcase-msg-head">
                        <strong>Devon</strong> <span>18:16</span>
                      </p>
                      <p>
                        <code>/amity</code> check our build budget before we upload to Glint Studio
                      </p>
                    </div>
                  </div>
                  <div className="alloy-showcase-msg is-amity">
                    <img src="/media/amity-ai.png" alt="" width={24} height={24} />
                    <div>
                      <p className="alloy-showcase-msg-head">
                        <strong>Amity AI</strong> <span>18:16</span>
                      </p>
                      <p>
                        Boot bundle is <strong>1.42 MB</strong> (under 2.0 MB Loads Fast limit),{" "}
                        <code>sdk.saves</code> is wired, zero external URLs. Ready for Glint Studio.
                      </p>
                    </div>
                  </div>
                  {amityRan && (
                    <div className="alloy-showcase-msg is-amity">
                      <img src="/media/amity-ai.png" alt="" width={24} height={24} />
                      <div>
                        <p className="alloy-showcase-msg-head">
                          <strong>Amity AI</strong> <span>just now</span>
                        </p>
                        <p>
                          Sprint blockers:{" "}
                          {tasks.filter(item => item.column !== "done").length
                            ? tasks
                                .filter(item => item.column !== "done")
                                .map(item => item.title)
                                .join(" · ")
                            : "All sprint tasks are Done. Clear to publish."}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
                <div className="alloy-showcase-composer">
                  <button
                    type="button"
                    className="alloy-showcase-amity-btn"
                    onClick={() => setAmityRan(value => !value)}
                  >
                    <Sparkle size={14} aria-hidden="true" />
                    {amityRan ? "Clear /amity summary" : "Try /amity summarize sprint blockers"}
                  </button>
                </div>
              </div>
            )}

            {tab === "pulse" && (
              <div className="alloy-showcase-pulse">
                <div className="alloy-showcase-pane-head">
                  <div>
                    <strong>Pulse Feed</strong>
                    <span>Progress logs from builders across Foundry</span>
                  </div>
                </div>
                <div className="alloy-showcase-feed">
                  <article className="alloy-showcase-post">
                    <div className="alloy-showcase-post-head">
                      <strong>@maya</strong>
                      <span className="alloy-showcase-tag">Shipped</span>
                    </div>
                    <p>
                      Locked the volumetric boss arena shader in Workbench. Cut draw calls by 18%
                      while keeping rim lighting sharp on mobile.
                    </p>
                    <button
                      type="button"
                      className={`alloy-showcase-like${liked.p1 ? " is-liked" : ""}`}
                      aria-pressed={liked.p1}
                      onClick={() => setLiked(cur => ({ ...cur, p1: !cur.p1 }))}
                    >
                      <Heart size={14} weight={liked.p1 ? "fill" : "regular"} aria-hidden="true" />
                      {liked.p1 ? 25 : 24}
                    </button>
                  </article>
                  <article className="alloy-showcase-post">
                    <div className="alloy-showcase-post-head">
                      <strong>@devon</strong>
                      <span className="alloy-showcase-tag is-playtest">Playtest</span>
                    </div>
                    <p>
                      3-minute playable vertical slice of Starfall Protocol is live in the browser.
                      Drop hitbox feedback in the thread.
                    </p>
                    <div className="alloy-showcase-post-foot">
                      <button
                        type="button"
                        className={`alloy-showcase-like${liked.p2 ? " is-liked" : ""}`}
                        aria-pressed={liked.p2}
                        onClick={() => setLiked(cur => ({ ...cur, p2: !cur.p2 }))}
                      >
                        <Heart size={14} weight={liked.p2 ? "fill" : "regular"} aria-hidden="true" />
                        {liked.p2 ? 19 : 18}
                      </button>
                      <a
                        className="alloy-showcase-glint-chip"
                        href={glintUrl("/")}
                        target="_blank"
                        rel="noopener noreferrer"
                        suppressHydrationWarning
                      >
                        <GlintMark decorative />
                        Play on Glint <ArrowUpRight size={13} aria-hidden="true" />
                      </a>
                    </div>
                  </article>
                  <article className="alloy-showcase-post">
                    <div className="alloy-showcase-post-head">
                      <strong>@eli</strong>
                      <span className="alloy-showcase-tag is-devlog">Devlog</span>
                    </div>
                    <p>
                      Uploaded 4-layer adaptive reactor stems to Workbench for the boss phase
                      transition.
                    </p>
                    <button
                      type="button"
                      className={`alloy-showcase-like${liked.p3 ? " is-liked" : ""}`}
                      aria-pressed={liked.p3}
                      onClick={() => setLiked(cur => ({ ...cur, p3: !cur.p3 }))}
                    >
                      <Heart size={14} weight={liked.p3 ? "fill" : "regular"} aria-hidden="true" />
                      {liked.p3 ? 13 : 12}
                    </button>
                  </article>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="alloy-showcase-foot">
          <span>
            <CheckCircle size={13} aria-hidden="true" />
            Interactive preview · Drag slider, click pins, move cards, or try /amity
          </span>
          <a
            href={alloyPath("/alloy")}
            target="_blank"
            rel="noopener noreferrer"
            suppressHydrationWarning
          >
            Open Alloy <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
    </figure>
  );
}
