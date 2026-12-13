import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Check, Clock, Code, Copy, Play, Terminal, WarningCircle } from "@/components/icons";
import { API_BASE } from "../../services/api";
import { contentRatingLabel } from "../../domain/content-rating";
import { foundryUrl, glintPath } from "../../domain/origins";
import { glintSdkApi, sizeLabel, studioSdkApi, type GlintGame } from "../api";
import { STATE_LABELS } from "./shared";

type ProbeLog = {
  id: number;
  at: string;
  label: string;
  ok: boolean;
  ms: number;
  payload: string;
};

type SnippetTab = "boot" | "saves" | "scores" | "rooms";

const SNIPPETS: Record<SnippetTab, { label: string; code: (slug: string) => string }> = {
  boot: {
    label: "Boot & Lifecycle",
    code: () => `import { Glint } from "@foundry-ykims/foundry/glint";

const sdk = await Glint.init();
sdk.lifecycle.onPause(() => {
  pauseLoop();
  void sdk.saves.flush();
});
sdk.lifecycle.onResume(() => resumeLoop());

await loadAssets(p => sdk.lifecycle.loadingProgress(p));
sdk.lifecycle.ready();
sdk.lifecycle.gameplayStart();`,
  },
  saves: {
    label: "Cloud Saves",
    code: () => `const existing = await sdk.saves.load("main");
const state = existing?.data ?? { level: 1, score: 0 };

state.level += 1;
await sdk.saves.save("main", state, { immediate: true });`,
  },
  scores: {
    label: "Scores & Medals",
    code: () => `const result = await sdk.leaderboards.submit("high_score", score, { stage: 3 });
const weekly = await sdk.leaderboards.getTop("high_score", { scope: "weekly", limit: 10 });
const medal = await sdk.achievements.unlock("first_clear");`,
  },
  rooms: {
    label: "Multiplayer Rooms",
    code: slug => `// Enable multiplayer.online.enabled in glint.json for ${slug}
const invite = sdk.multiplayer.getPendingInviteCode();
const room = invite
  ? await sdk.multiplayer.joinRoom(invite)
  : await sdk.multiplayer.quickJoin({ mode: "default", maxPlayers: 4, createIfNone: true });

room.onHostChange((newHostId, isSelfHost) => {
  syncAuthoritativeLoop(isSelfHost);
});`,
  },
};

function formatClock(date = new Date()) {
  return date.toTimeString().slice(0, 8);
}

/** Interactive Glint SDK inspector, QA pre-flight checklist, CLI commands, and API snippets. */
export function StudioSdkInspector({
  games,
  initialGameId,
  compact = false,
}: {
  games: GlintGame[];
  initialGameId?: string;
  compact?: boolean;
}) {
  const [selectedId, setSelectedId] = useState<string>(() => initialGameId || games[0]?.id || "");
  const [logs, setLogs] = useState<ProbeLog[]>([]);
  const [probing, setProbing] = useState<string | null>(null);
  const [snippetTab, setSnippetTab] = useState<SnippetTab>("boot");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (initialGameId) {
      setSelectedId(initialGameId);
      return;
    }
    if (games.length && !games.some(item => item.id === selectedId)) {
      setSelectedId(games[0].id);
    }
  }, [games, initialGameId, selectedId]);

  const game = useMemo(
    () => games.find(item => item.id === selectedId) || games[0] || null,
    [games, selectedId],
  );

  const slugForCli = game?.slug || "my-game";

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(current => (current === key ? null : current)), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  };

  const runProbe = async (label: string, call: () => Promise<unknown>) => {
    if (probing) return;
    setProbing(label);
    const started = performance.now();
    try {
      const data = await call();
      const ms = Math.max(1, Math.round(performance.now() - started));
      setLogs(prev => [
        {
          id: Date.now() + Math.random(),
          at: formatClock(),
          label,
          ok: true,
          ms,
          payload: JSON.stringify(data, null, 2),
        },
        ...prev.slice(0, 14),
      ]);
    } catch (failure) {
      const ms = Math.max(1, Math.round(performance.now() - started));
      setLogs(prev => [
        {
          id: Date.now() + Math.random(),
          at: formatClock(),
          label,
          ok: false,
          ms,
          payload: failure instanceof Error ? failure.message : "SDK call failed.",
        },
        ...prev.slice(0, 14),
      ]);
    } finally {
      setProbing(null);
    }
  };

  const checks = useMemo(() => {
    if (!game) return [];
    const build = game.build;
    const rated = Boolean(game.contentRating?.rating && game.contentRating?.answeredAt);
    const controlsList = game.controls.length ? game.controls.join(", ") : "None set";
    return [
      {
        label: "Build package",
        status: build ? "pass" : "warn",
        detail: build
          ? `Build ${game.revision} · ${sizeLabel(build.size)} · ${build.fileCount.toLocaleString("en-US")} files${
              build.savedBytes ? ` · ${sizeLabel(build.savedBytes)} saved via Brotli` : ""
            }`
          : "Upload an HTML5/WebGL ZIP or run glint upload.",
      },
      {
        label: "Boot & speed check",
        status: !build ? "pending" : build.loadsFast ? "pass" : "warn",
        detail: !build
          ? "Runs after your first build upload."
          : build.loadsFast
            ? `Loads Fast${typeof build.performanceScore === "number" ? ` (${build.performanceScore}/100)` : ""}`
            : `Above fast-load boot target${typeof build.performanceScore === "number" ? ` (${build.performanceScore}/100)` : ""}`,
      },
      {
        label: "Content rating",
        status: rated ? "pass" : "warn",
        detail: rated
          ? `${contentRatingLabel(game.contentRating?.rating)} saved`
          : "Required before publishing publicly.",
      },
      {
        label: "Controls & orientation",
        status: game.controls.length > 0 ? "pass" : "warn",
        detail: `${controlsList} · ${game.orientation}`,
      },
      {
        label: "Release status",
        status: game.state === "published" ? "pass" : "pending",
        detail: `${STATE_LABELS[game.state]} · ${game.rightsConfirmed ? "Rights confirmed" : "Rights confirmation pending"}`,
      },
    ] as const;
  }, [game]);

  const cliCommands = [
    {
      key: "preview",
      label: "Local Emulator",
      cmd: "npx @foundry-ykims/foundry glint preview ./dist --players 2",
    },
    {
      key: "validate",
      label: "Validate Build",
      cmd: "npx @foundry-ykims/foundry glint validate ./dist --json",
    },
    {
      key: "upload",
      label: "Upload Build",
      cmd: `npx @foundry-ykims/foundry glint upload ./dist --game ${slugForCli}`,
    },
  ];

  const activeSnippet = SNIPPETS[snippetTab].code(slugForCli);
  const schemaHref = `${API_BASE}/glint/sdk/manifest-schema-v2.json`;

  return (
    <section className={`studio-sdk-inspector${compact ? " is-compact" : ""}`} aria-label="SDK Workbench and QA Inspector">
      <div className="studio-sdk-head">
        <div>
          <span className="glint-eyebrow">SDK Workbench &amp; QA Pre-Flight</span>
          <h2>{compact ? "Live SDK Inspector & CLI" : "Developer Console & SDK Kit"}</h2>
        </div>
        <div className="studio-sdk-head-actions">
          {!compact && games.length > 1 && (
            <label className="studio-sdk-picker">
              <span className="glint-sr-only">Select game to inspect</span>
              <select value={game?.id || ""} onChange={event => setSelectedId(event.target.value)}>
                {games.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.title} (/games/{item.slug})
                  </option>
                ))}
              </select>
            </label>
          )}
          {game?.build && (
            <Link
              className="glint-button glint-button-small"
              to={glintPath(`/games/${game.slug}?preview=1&studio=${encodeURIComponent(game.id)}&build=${game.revision}`)}
            >
              <Play size={13} aria-hidden="true" /> Private preview
            </Link>
          )}
          <a className="glint-button glint-button-small" href={foundryUrl("/help/developers/glint-sdk")}>
            SDK Docs <ArrowUpRight size={13} aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className="studio-sdk-grid">
        {/* Left column: Automated QA Pre-Flight + Live Endpoint Probes */}
        <div className="studio-sdk-col">
          {game ? (
            <>
              <div className="studio-sdk-panel">
                <div className="studio-sdk-panel-head">
                  <h3>Release Pre-Flight</h3>
                  <span className="glint-mono glint-muted">/games/{game.slug}</span>
                </div>
                <ul className="studio-qa-list">
                  {checks.map(item => (
                    <li key={item.label} className={`studio-qa-item is-${item.status}`}>
                      <span className="studio-qa-icon" aria-hidden="true">
                        {item.status === "pass" ? (
                          <Check size={14} />
                        ) : item.status === "warn" ? (
                          <WarningCircle size={14} />
                        ) : (
                          <Clock size={14} />
                        )}
                      </span>
                      <div className="studio-qa-copy">
                        <strong>{item.label}</strong>
                        <span className="glint-muted">{item.detail}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="studio-sdk-panel">
                <div className="studio-sdk-panel-head">
                  <h3>
                    <Terminal size={15} aria-hidden="true" /> Live SDK Probe
                  </h3>
                  {logs.length > 0 && (
                    <button
                      type="button"
                      className="studio-row-expand"
                      onClick={() => setLogs([])}
                    >
                      Clear log
                    </button>
                  )}
                </div>
                <div className="studio-probe-bar">
                  <button
                    type="button"
                    className="glint-button glint-button-small"
                    disabled={probing !== null}
                    onClick={() => void runProbe("GET /sdk/boot", () => glintSdkApi.boot(game.slug))}
                  >
                    sdk.boot()
                  </button>
                  <button
                    type="button"
                    className="glint-button glint-button-small"
                    disabled={probing !== null}
                    onClick={() => void runProbe("GET /sdk/saves", () => glintSdkApi.listSaves(game.slug))}
                  >
                    saves.list()
                  </button>
                  <button
                    type="button"
                    className="glint-button glint-button-small"
                    disabled={probing !== null}
                    onClick={() => void runProbe("GET /leaderboards", () => studioSdkApi.listLeaderboards(game.id))}
                  >
                    leaderboards
                  </button>
                  <button
                    type="button"
                    className="glint-button glint-button-small"
                    disabled={probing !== null}
                    onClick={() => void runProbe("GET /achievements", () => studioSdkApi.listAchievements(game.id))}
                  >
                    achievements
                  </button>
                  <button
                    type="button"
                    className="glint-button glint-button-small"
                    disabled={probing !== null}
                    onClick={() => void runProbe("GET /rooms", () => glintSdkApi.listRooms(game.slug))}
                  >
                    rooms
                  </button>
                </div>

                <div className="studio-event-console" role="log" aria-live="polite">
                  {logs.length === 0 ? (
                    <p className="studio-console-empty">
                      Run a live SDK call above to inspect the live response for <span className="glint-mono">{game.slug}</span>.
                    </p>
                  ) : (
                    logs.map(entry => (
                      <div key={entry.id} className={`studio-console-entry ${entry.ok ? "is-probe-ok" : "is-probe-err"}`}>
                        <div className="studio-console-meta glint-mono">
                          <span>[{entry.at}]</span>
                          <strong>{entry.label}</strong>
                          <span>{entry.ok ? "OK" : "ERR"} · {entry.ms}ms</span>
                        </div>
                        <pre>{entry.payload}</pre>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="studio-sdk-panel">
              <div className="studio-sdk-panel-head">
                <h3>Release Pre-Flight</h3>
              </div>
              <p className="glint-muted">
                Create a draft game above or publish via CLI to run live SDK probes and pre-flight checks.
              </p>
            </div>
          )}
        </div>

        {/* Right column: CLI Workflow + SDK Integration Snippets */}
        <div className="studio-sdk-col">
          <div className="studio-sdk-panel">
            <div className="studio-sdk-panel-head">
              <h3>CLI &amp; Build Pipeline</h3>
              <div className="studio-sdk-links">
                <a href={foundryUrl("/workspace/agents")}>API Tokens</a>
                <a href={schemaHref} target="_blank" rel="noreferrer">glint.json Schema</a>
                <a href={foundryUrl("/help/developers/glint-sdk-cli")}>CLI Reference</a>
              </div>
            </div>
            <div className="studio-cli-list">
              {cliCommands.map(item => (
                <div key={item.key} className="studio-cli-row">
                  <span className="studio-cli-label">{item.label}</span>
                  <div className="studio-cli-box">
                    <code className="glint-mono">{item.cmd}</code>
                    <button
                      type="button"
                      className="glint-button glint-button-small"
                      aria-label={`Copy ${item.label} command`}
                      onClick={() => void copyText(item.key, item.cmd)}
                    >
                      {copiedKey === item.key ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                      {copiedKey === item.key ? "Copied" : "Copy"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="studio-sdk-panel">
            <div className="studio-sdk-panel-head">
              <h3>
                <Code size={15} aria-hidden="true" /> SDK Snippets
              </h3>
              <button
                type="button"
                className="glint-button glint-button-small"
                onClick={() => void copyText(`snippet-${snippetTab}`, activeSnippet)}
              >
                {copiedKey === `snippet-${snippetTab}` ? (
                  <Check size={13} aria-hidden="true" />
                ) : (
                  <Copy size={13} aria-hidden="true" />
                )}
                {copiedKey === `snippet-${snippetTab}` ? "Copied" : "Copy snippet"}
              </button>
            </div>
            <div className="studio-snippet-tabs" role="tablist" aria-label="SDK code examples">
              {(Object.keys(SNIPPETS) as SnippetTab[]).map(key => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={snippetTab === key}
                  className={`studio-snippet-tab${snippetTab === key ? " is-active" : ""}`}
                  onClick={() => setSnippetTab(key)}
                >
                  {SNIPPETS[key].label}
                </button>
              ))}
            </div>
            <pre className="studio-code-block glint-mono">
              <code>{activeSnippet}</code>
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
