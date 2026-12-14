import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useApp } from "../../app/state";
import { foundryUrl } from "../../domain/origins";
import { services } from "../../services";
import { request } from "../../services/api";
import "../../styles/toolkit-primitives.css";
import { GlintLoader } from "../brand";
import { GlintError, useGlintResource } from "../GlintPages";
import {
  dollars,
  durationLabel,
  sizeLabel,
  studioApi,
  studioSdkApi,
  type GlintAchievementDef,
  type GlintLeaderboardDef,
  type GlintLeaderboardEntry,
  type StudioDocument,
  type StudioGame,
} from "../api";
import { Section } from "./shared";

export function Analytics({ gameId }: { gameId: string }) {
  const [days, setDays] = useState(30);
  const stats = useGlintResource(() => studioApi.analytics(gameId, days), [gameId, days]);
  const value = stats.value;
  return (
    <Section title="Analytics" id="analytics">
      <label className="glint-select">
        <span>Period</span>
        <select value={days} onChange={event => setDays(Number(event.target.value))}>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </label>
      {stats.loading && !value ? (
        <GlintLoader label="Loading analytics…" />
      ) : stats.error || !value ? (
        <GlintError message={stats.error || "Analytics couldn't load."} retry={stats.retry} />
      ) : (
        <ul className="glint-facts">
          <li>
            <span>Plays</span>
            <span className="glint-num">{value.plays.toLocaleString("en-US")}</span>
          </li>
          <li>
            <span>Active playtime</span>
            <span className="glint-num">{durationLabel(value.seconds)}</span>
          </li>
          <li>
            <span>Unique players</span>
            <span className="glint-num">{value.players.toLocaleString("en-US")}</span>
          </li>
          <li>
            <span>Demo plays</span>
            <span className="glint-num">{value.demoPlays.toLocaleString("en-US")}</span>
          </li>
          <li>
            <span>Demo to purchase</span>
            <span className="glint-num">
              {value.demoToPurchase === null ? "None yet" : `${Math.round(value.demoToPurchase * 100)}%`}
            </span>
          </li>
          <li>
            <span>Sales</span>
            <span className="glint-num">
              {value.sales.count.toLocaleString("en-US")} · {dollars(value.sales.gross)}
              {value.sales.refunded ? ` · ${value.sales.refunded} refunded` : ""}
            </span>
          </li>
        </ul>
      )}
      <p className="glint-muted">Excludes your own plays, staff plays, and automated traffic.</p>
    </Section>
  );
}

type TelemetryEntitlementCache = {
  key: string;
  promise: Promise<boolean>;
};
let telemetryEntitlementCache: TelemetryEntitlementCache | undefined;

function fetchTelemetryEntitlement(accountKey: string): Promise<boolean> {
  if (telemetryEntitlementCache && telemetryEntitlementCache.key === accountKey) {
    return telemetryEntitlementCache.promise;
  }
  const promise = request<{ fullAccess?: boolean; features?: Record<string, boolean> }>(
    "/membership-tools/entitlements",
  )
    .then(res => Boolean(res.fullAccess || res.features?.["glint-telemetry"]))
    .catch(err => {
      if (telemetryEntitlementCache?.key === accountKey) telemetryEntitlementCache = undefined;
      throw err;
    });
  telemetryEntitlementCache = { key: accountKey, promise };
  return promise;
}

export function resetTelemetryEntitlementCache() {
  telemetryEntitlementCache = undefined;
}

export function StudioTelemetry({ gameId }: { gameId: string }) {
  const { account } = useApp();
  const accountKey = account?.email || "";
  const [entitled, setEntitled] = useState<boolean | null>(null);
  const [checkingEntitlement, setCheckingEntitlement] = useState(Boolean(accountKey));
  const [telemetry, setTelemetry] = useState<{
    totalSessions: number;
    totalPlayers: number;
    retention: { reached1mPct: number; reached5mPct: number; day1Pct: number; day7Pct: number };
    crashes: { message: string; count: number }[];
  } | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(
    (signal?: AbortSignal) => {
      if (!gameId) return;
      setLoading(true);
      request<NonNullable<typeof telemetry>>(
        `/glint/studio/games/${encodeURIComponent(gameId)}/telemetry`,
        "GET",
        undefined,
        signal ? { signal } : undefined,
      )
        .then(res => {
          if (signal?.aborted) return;
          setEntitled(true);
          setTelemetry(res);
        })
        .catch(err => {
          if (signal?.aborted) return;
          if (err && typeof err === "object" && "code" in err && err.code === "PERMISSION") {
            setEntitled(false);
          }
          setTelemetry(null);
        })
        .finally(() => {
          if (!signal?.aborted) setLoading(false);
        });
    },
    [gameId],
  );

  useEffect(() => {
    if (!gameId || !accountKey) return;
    let active = true;
    const controller = new AbortController();
    setCheckingEntitlement(true);
    fetchTelemetryEntitlement(accountKey)
      .then(hasFeature => {
        if (!active) return;
        setCheckingEntitlement(false);
        if (!hasFeature) {
          setEntitled(false);
          setTelemetry(null);
          setLoading(false);
          return;
        }
        setEntitled(true);
        load(controller.signal);
      })
      .catch(() => {
        if (!active) return;
        setCheckingEntitlement(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [gameId, accountKey, load]);

  return (
    <Section title="Telemetry & Crash Logs" id="telemetry">
      <div className="glint-actions" style={{ justifyContent: "space-between" }}>
        <p className="glint-muted" style={{ margin: 0 }}>
          30-day session drop-off funnel, Day-1 / Day-7 retention, and runtime crash groups.
        </p>
        <div className="glint-actions">
          {entitled === false ? (
            <a className="glint-link-button" href={foundryUrl("/pricing?feature=glint-telemetry")}>
              Unlock Telemetry
            </a>
          ) : (
            <button
              type="button"
              className="glint-button"
              disabled={loading || checkingEntitlement}
              onClick={() => load()}
            >
              {loading ? "Refreshing…" : "Refresh Telemetry"}
            </button>
          )}
        </div>
      </div>
      {telemetry?.retention ? (
        <div className="toolkit-stack" style={{ gap: 14, marginTop: 12 }}>
          <div className="toolkit-metrics-grid">
            <div className="toolkit-metric-box">
              <span className="toolkit-metric-label">Sessions (30d)</span>
              <span className="toolkit-metric-value">{telemetry.totalSessions ?? 0}</span>
            </div>
            <div className="toolkit-metric-box">
              <span className="toolkit-metric-label">Reached 1 min</span>
              <span className="toolkit-metric-value">{telemetry.retention.reached1mPct ?? 0}%</span>
              <div className="toolkit-bar-track">
                <div
                  className="toolkit-bar-fill"
                  style={{ width: `${Math.min(100, telemetry.retention.reached1mPct ?? 0)}%` }}
                />
              </div>
            </div>
            <div className="toolkit-metric-box">
              <span className="toolkit-metric-label">Reached 5 min</span>
              <span className="toolkit-metric-value">{telemetry.retention.reached5mPct ?? 0}%</span>
              <div className="toolkit-bar-track">
                <div
                  className="toolkit-bar-fill"
                  style={{ width: `${Math.min(100, telemetry.retention.reached5mPct ?? 0)}%` }}
                />
              </div>
            </div>
            <div className="toolkit-metric-box">
              <span className="toolkit-metric-label">Day-1 / Day-7</span>
              <span className="toolkit-metric-value">
                {telemetry.retention.day1Pct ?? 0}% / {telemetry.retention.day7Pct ?? 0}%
              </span>
            </div>
          </div>
          {(telemetry.crashes?.length ?? 0) > 0 && (
            <div className="toolkit-list">
              <strong style={{ fontSize: 13.5 }}>Recent Crash Groups</strong>
              {telemetry.crashes.map((c, idx) => (
                <div key={idx} className="toolkit-row">
                  <code className="glint-mono">{c.message}</code>
                  <span className="glint-neutral-pill">{c.count} hits</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className="glint-muted" style={{ marginTop: 10 }}>
          {entitled === false
            ? "Unlock Glint Game Telemetry with Creator Suite or Foundry Complete to inspect session funnels and runtime crash logs."
            : "No telemetry events recorded in the last 30 days yet."}
        </p>
      )}
    </Section>
  );
}

export function StudioAchievements({ gameId }: { gameId: string }) {
  const { toast } = useApp();
  const list = useGlintResource(() => studioSdkApi.listAchievements(gameId), [gameId]);
  const [key, setKey] = useState(""),
    [name, setName] = useState(""),
    [description, setDescription] = useState(""),
    [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const updated = await studioSdkApi.upsertAchievement(gameId, {
        key: key.trim().toLowerCase(),
        name: name.trim(),
        description: description.trim(),
        hidden,
      });
      list.set(updated);
      setKey("");
      setName("");
      setDescription("");
      setHidden(false);
      toast("Achievement saved.");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Achievement couldn't save.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (achKey: string) => {
    setBusy(true);
    try {
      list.set(await studioSdkApi.deleteAchievement(gameId, achKey));
      toast("Achievement removed.");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Achievement couldn't be removed.");
    } finally {
      setBusy(false);
    }
  };

  const items: GlintAchievementDef[] = list.value?.items || [];
  return (
    <Section title="Achievements" id="achievements">
      <p className="glint-muted">
        Unlock from your game via <code className="glint-mono">sdk.achievements.unlock("key")</code>. Glint displays the unlock
        toast.
      </p>
      {items.length > 0 ? (
        <ul className="glint-sdk-list">
          {items.map(item => (
            <li key={item.key} className="glint-sdk-row">
              <div>
                <strong>{item.name}</strong> <code className="glint-muted glint-mono">{item.key}</code>
                {item.hidden && <span className="glint-muted"> · Hidden</span>}
                {item.description && <p className="glint-muted">{item.description}</p>}
              </div>
              <button type="button" className="glint-link-button" disabled={busy} onClick={() => void remove(item.key)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="glint-muted">No achievements defined yet.</p>
      )}
      <form className="glint-sdk-form" onSubmit={save}>
        <label className="glint-field">
          <span>Key</span>
          <input value={key} onChange={e => setKey(e.target.value)} placeholder="first_win" pattern="[a-zA-Z0-9_-]{2,48}" required />
        </label>
        <label className="glint-field">
          <span>Title</span>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="First Victory" maxLength={80} required />
        </label>
        <label className="glint-field">
          <span>Description</span>
          <input value={description} onChange={e => setDescription(e.target.value)} placeholder="Win your first round" maxLength={240} />
        </label>
        <label className="glint-check">
          <input type="checkbox" checked={hidden} onChange={e => setHidden(e.target.checked)} />
          <span>Hidden until unlocked</span>
        </label>
        <button type="submit" className="glint-button" disabled={busy || !key.trim() || !name.trim()}>
          Save achievement
        </button>
      </form>
    </Section>
  );
}

function StudioLeaderboardModeration({ gameId, boardKey }: { gameId: string; boardKey: string }) {
  const { toast } = useApp();
  const [scope, setScope] = useState<"all" | "weekly" | "daily">("all");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const entries = useGlintResource(
    () => studioSdkApi.listLeaderboardEntries(gameId, boardKey, scope, flaggedOnly),
    [gameId, boardKey, scope, flaggedOnly],
  );
  const rows: (GlintLeaderboardEntry & { entryId: string; flagged: boolean })[] = entries.value?.entries || [];

  const remove = async (entryId: string) => {
    setBusyId(entryId);
    try {
      await studioSdkApi.deleteLeaderboardEntry(gameId, boardKey, entryId);
      toast("Score removed.");
      entries.retry();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Score couldn't be removed.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="glint-mod-panel">
      <div className="glint-actions">
        <label className="glint-select">
          <span>Period</span>
          <select value={scope} onChange={e => setScope(e.target.value as "all" | "weekly" | "daily")}>
            <option value="all">All-time</option>
            <option value="weekly">Weekly</option>
            <option value="daily">Daily</option>
          </select>
        </label>
        <label className="glint-check">
          <input type="checkbox" checked={flaggedOnly} onChange={e => setFlaggedOnly(e.target.checked)} />
          <span>Flagged outliers only</span>
        </label>
      </div>
      {entries.loading && !entries.value ? (
        <GlintLoader label="Loading scores…" />
      ) : rows.length > 0 ? (
        <ul className="glint-sdk-list">
          {rows.map(row => (
            <li key={row.entryId} className="glint-sdk-row">
              <div>
                <span className="glint-num">#{row.rank}</span> <strong>{row.displayName}</strong> ·{" "}
                <strong className="glint-num">{row.score.toLocaleString("en-US")}</strong>
                {row.flagged && <span className="glint-flag-pill">Flagged</span>}
              </div>
              <button
                type="button"
                className="glint-link-button glint-danger-link"
                disabled={busyId === row.entryId}
                onClick={() => void remove(row.entryId)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="glint-muted">{flaggedOnly ? "No flagged scores in this period." : "No scores recorded yet."}</p>
      )}
    </div>
  );
}

export function StudioLeaderboards({ gameId }: { gameId: string }) {
  const { toast } = useApp();
  const list = useGlintResource(() => studioSdkApi.listLeaderboards(gameId), [gameId]);
  const [key, setKey] = useState(""),
    [name, setName] = useState(""),
    [sort, setSort] = useState<"desc" | "asc">("desc");
  const [minScore, setMinScore] = useState("0"),
    [maxScore, setMaxScore] = useState("1000000");
  const [maxPerMin, setMaxPerMin] = useState("10"),
    [minRunSeconds, setMinRunSeconds] = useState("0");
  const [inspectBoard, setInspectBoard] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const updated = await studioSdkApi.upsertLeaderboard(gameId, {
        key: key.trim().toLowerCase(),
        name: name.trim(),
        sort,
        minScore: Number(minScore),
        maxScore: Number(maxScore),
        maxSubmissionsPerMinute: Math.max(1, Math.min(60, Number(maxPerMin) || 10)),
        minRunSeconds: Math.max(0, Number(minRunSeconds) || 0),
      });
      list.set(updated);
      setKey("");
      setName("");
      toast("Leaderboard saved.");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Leaderboard couldn't save.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (boardKey: string) => {
    setBusy(true);
    try {
      list.set(await studioSdkApi.deleteLeaderboard(gameId, boardKey));
      if (inspectBoard === boardKey) setInspectBoard(null);
      toast("Leaderboard removed.");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Leaderboard couldn't be removed.");
    } finally {
      setBusy(false);
    }
  };

  const items: GlintLeaderboardDef[] = list.value?.items || [];
  return (
    <Section title="Leaderboards" id="leaderboards">
      <p className="glint-muted">
        Submit bounded scores via <code className="glint-mono">sdk.leaderboards.submit("key", score)</code>. Out-of-range scores
        are rejected server-side.
      </p>
      {items.length > 0 ? (
        <ul className="glint-sdk-list">
          {items.map(item => (
            <li key={item.key} className="glint-sdk-row-wrap">
              <div className="glint-sdk-row">
                <div>
                  <strong>{item.name}</strong> <code className="glint-muted glint-mono">{item.key}</code>
                  <p className="glint-muted glint-num">
                    {item.sort === "desc" ? "Highest first" : "Lowest first"} · {item.minScore.toLocaleString("en-US")} to{" "}
                    {item.maxScore.toLocaleString("en-US")}
                    {item.minRunSeconds > 0 ? ` · min ${item.minRunSeconds}s` : ""}
                  </p>
                </div>
                <div className="glint-actions">
                  <button
                    type="button"
                    className="glint-link-button"
                    aria-expanded={inspectBoard === item.key}
                    onClick={() => setInspectBoard(current => (current === item.key ? null : item.key))}
                  >
                    {inspectBoard === item.key ? "Hide scores" : "Inspect scores"}
                  </button>
                  <button type="button" className="glint-link-button" disabled={busy} onClick={() => void remove(item.key)}>
                    Delete
                  </button>
                </div>
              </div>
              {inspectBoard === item.key && <StudioLeaderboardModeration gameId={gameId} boardKey={item.key} />}
            </li>
          ))}
        </ul>
      ) : (
        <p className="glint-muted">No leaderboards defined yet.</p>
      )}
      <form className="glint-sdk-form" onSubmit={save}>
        <label className="glint-field">
          <span>Key</span>
          <input value={key} onChange={e => setKey(e.target.value)} placeholder="high_score" pattern="[a-zA-Z0-9_-]{2,48}" required />
        </label>
        <label className="glint-field">
          <span>Name</span>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="High Score" maxLength={80} required />
        </label>
        <label className="glint-select">
          <span>Sort</span>
          <select value={sort} onChange={e => setSort(e.target.value as "desc" | "asc")}>
            <option value="desc">Highest score first</option>
            <option value="asc">Lowest score / fastest time first</option>
          </select>
        </label>
        <div className="glint-sdk-inline">
          <label className="glint-field">
            <span>Min score</span>
            <input type="number" value={minScore} onChange={e => setMinScore(e.target.value)} required />
          </label>
          <label className="glint-field">
            <span>Max score</span>
            <input type="number" value={maxScore} onChange={e => setMaxScore(e.target.value)} required />
          </label>
        </div>
        <div className="glint-sdk-inline">
          <label className="glint-field">
            <span>Max / min</span>
            <input type="number" min={1} max={60} value={maxPerMin} onChange={e => setMaxPerMin(e.target.value)} />
          </label>
          <label className="glint-field">
            <span>Min play (sec)</span>
            <input type="number" min={0} max={86400} value={minRunSeconds} onChange={e => setMinRunSeconds(e.target.value)} />
          </label>
        </div>
        <button type="submit" className="glint-button" disabled={busy || !key.trim() || !name.trim()}>
          Save leaderboard
        </button>
      </form>
    </Section>
  );
}

const DOCUMENT_BYTES = 10 * 1024 * 1024;
const DOCUMENT_LIMIT = 10;
const DOCUMENT_STATUS: Record<StudioDocument["status"], string> = {
  ready: "On the game page",
  checking: "Checking. It shows on the game page once it passes",
  failed: "Didn't pass inspection",
};

/** One game's PDF manuals & guides: add, rename and remove them. Each change saves at once. */
export function GameDocuments({
  gameId,
  initialStudio,
  onSaved,
  embedded = false,
}: {
  gameId: string;
  initialStudio?: StudioGame;
  onSaved?: (value: StudioGame) => void;
  embedded?: boolean;
}) {
  const { toast } = useApp();
  const studio = useGlintResource(
    () => (initialStudio ? Promise.resolve(initialStudio) : studioApi.game(gameId)),
    [gameId, initialStudio ? initialStudio.game.revision : 0],
  );
  const [game, setGame] = useState<StudioGame | undefined>(initialStudio);
  const latest = useRef<StudioGame | undefined>(initialStudio);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [saving, setSaving] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [titles, setTitles] = useState<Record<string, string>>({});
  const checking = !!game?.documents?.some(item => item.status === "checking");
  const retryStudio = studio.retry;
  const fetched = initialStudio ?? studio.value;

  useEffect(() => {
    if (!fetched || (latest.current && fetched.game.revision < latest.current.game.revision)) return;
    latest.current = fetched;
    setGame(fetched);
  }, [fetched]);

  useEffect(() => {
    if (!checking || saving) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) retryStudio();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [checking, saving, retryStudio]);

  if (!game) {
    if (studio.loading || fetched) return <GlintLoader label="Loading manuals…" />;
    return <GlintError message={studio.error || "This game's manuals couldn't load."} retry={studio.retry} />;
  }

  const documentsList = game.documents || [];
  type Listed = { mediaId: string; title: string };
  const save = (change: (documents: Listed[]) => Listed[], done: string) => {
    setSaving(count => count + 1);
    const run = queue.current.then(async () => {
      try {
        const current = latest.current!;
        const before = (current.documents || []).map(item => ({ mediaId: item.id, title: item.title }));
        const documents = change(before);
        if (JSON.stringify(documents) === JSON.stringify(before)) return true;
        const saved = await studioApi.update(gameId, { documents, revision: current.game.revision });
        latest.current = saved;
        setGame(saved);
        onSaved?.(saved);
        toast(done);
        return true;
      } catch (error) {
        toast(error instanceof Error ? error.message : "The manuals couldn't be saved. Try again.");
        retryStudio();
        return false;
      } finally {
        setSaving(count => count - 1);
      }
    });
    queue.current = run;
    return run;
  };
  const add = async (file: File | undefined) => {
    if (!file) return;
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) return toast("Choose a PDF file.");
    if (file.size > DOCUMENT_BYTES) return toast("Each PDF can be up to 10 MB.");
    setUploading(true);
    try {
      const media = await services.media.upload(file, {
        destination: {
          key: `glint-studio:documents:${gameId}`,
          label: "Game Manuals",
          href: window.location.pathname,
          replace: true,
          silent: true,
        },
      });
      const title = file.name.replace(/\.pdf$/i, "").trim().slice(0, 80) || "Document";
      await save(
        documents => [...documents, { mediaId: media.id, title }],
        "PDF added. It shows on your game's page once it passes inspection.",
      );
    } catch (error) {
      toast(error instanceof Error ? error.message : "The PDF didn't upload. Try again.");
    } finally {
      setUploading(false);
    }
  };
  const dropDraft = (id: string, typed: string) =>
    setTitles(current => {
      if (current[id] !== typed) return current;
      const { [id]: _, ...rest } = current;
      return rest;
    });
  const rename = async (id: string) => {
    const typed = titles[id];
    if (typed === undefined) return;
    const title = typed.trim();
    if (!title) {
      dropDraft(id, typed);
      return toast("Give each manual a title.");
    }
    if (await save(documents => documents.map(item => (item.mediaId === id ? { ...item, title } : item)), "Title saved."))
      dropDraft(id, typed);
  };
  const full = documentsList.length >= DOCUMENT_LIMIT;

  const body = (
    <div className={embedded ? "studio-docs-embedded" : "studio-sheet-body"}>
      {documentsList.length ? (
        <ul className="studio-docs-list">
          {documentsList.map(item => (
            <li key={item.id} data-status={item.status}>
              <label className="glint-field">
                <span>Title</span>
                <input
                  value={titles[item.id] ?? item.title}
                  maxLength={80}
                  onChange={event => setTitles(current => ({ ...current, [item.id]: event.target.value }))}
                  onBlur={() => void rename(item.id)}
                />
              </label>
              <p className="glint-muted">
                <span className="glint-mono">{item.name || "PDF"}</span> · <span className="glint-num">{sizeLabel(item.size)}</span> ·{" "}
                <span className="studio-docs-status">{DOCUMENT_STATUS[item.status]}</span>
              </p>
              {item.status === "failed" && item.error && <p className="glint-form-error">{item.error}</p>}
              <button
                type="button"
                className="glint-button"
                onClick={() =>
                  void save(
                    documents => documents.filter(entry => entry.mediaId !== item.id),
                    "Removed from the game. The PDF stays in My Files.",
                  )
                }
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="glint-muted">No PDF manuals yet. Add a manual, controls guide, or rules sheet for players.</p>
      )}
      <label className="glint-button glint-button-accent" aria-disabled={uploading || full ? true : undefined}>
        {uploading ? "Uploading…" : "Add PDF"}
        <input
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          disabled={uploading || full}
          onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = "";
            void add(file);
          }}
        />
      </label>
      <p className="glint-muted" role="status">
        {saving > 0 ? "Saving…" : ""}
      </p>
      <p className="glint-muted">
        {full ? "You've reached the document limit for this game. Remove one to add another. " : ""}
        Up to {DOCUMENT_LIMIT} PDFs, 10 MB each. Changes save immediately and count toward your Foundry storage.
      </p>
    </div>
  );

  return embedded ? (
    <Section title="Manuals & PDFs" id="manuals">
      {body}
    </Section>
  ) : (
    body
  );
}
