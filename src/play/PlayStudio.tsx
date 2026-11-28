import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useApp } from "../app/state";
import { ServiceError, type MediaAttachment } from "../domain/models";
import { FOUNDRY_ORIGIN, playPath } from "../domain/origins";
import { MediaImage } from "../components/ui/media";
import { PlayEmpty, PlayLoader } from "./brand";
import { services } from "../services";
import { putUploadPart } from "../uploads/transport";
import { dollars, durationLabel, playApi, sizeLabel, studioApi, studioSdkApi, supportApi, type PlayAchievementDef, type PlayActiveSale, type PlayGame, type PlayLeaderboardDef, type PlayLeaderboardEntry, type StudioGame, type StudioGameInput, type StudioOrder, type StudioUpload } from "./api";
import { requestState, SupportThread } from "./support";
import { PlayError, usePlayResource } from "./PlayPages";
import { useSignIn } from "./PlayApp";
import { RatingQuestions } from "../components/RatingQuestions";

const CONTROLS = [["keyboard", "Keyboard"], ["gamepad", "Controller"], ["touch", "Touch"]] as const;
const ORIENTATIONS = [["landscape", "Landscape"], ["portrait", "Portrait"], ["any", "Any orientation"]] as const;
const STATE_LABELS: Record<PlayGame["state"], string> = { draft: "Draft", published: "Published", delisted: "Unpublished", hidden: "Removed by Foundry" };
/** Uploads still on their way through storage, inspection and Package X-Ray. */
const working = (upload?: StudioUpload) => !!upload && ["uploading", "quarantined", "scanning", "inspecting", "inspection_passed"].includes(upload.state);

/** Making games needs the Foundry setup that playing never asks for. */
function StudioError({ error, retry }: { error: string; code?: string; retry?: () => void }) {
  return <PlayError message={error} retry={retry} />;
}
function useStudioAccess(error?: unknown) {
  return error instanceof ServiceError && error.code === "ONBOARDING_REQUIRED";
}
function SetupRequired() {
  return (
    <div className="play-page">
      <PlayEmpty heading="h1" title="Finish your Foundry setup to share games" action={<a className="play-button play-button-accent" href={`${FOUNDRY_ORIGIN}/onboarding`}>Finish setup</a>}>
        <p>Playing needs only an account. Publishing games uses your Foundry creator profile, so it needs Foundry's setup first.</p>
      </PlayEmpty>
    </div>
  );
}
function Section({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <section className="play-card play-studio-section" id={id} aria-label={title}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/** Uploads a ZIP in parts straight to private storage, then hands it to inspection. */
async function uploadZip(gameId: string, slot: "build" | "demo", file: File, progress: (fraction: number) => void, signal: AbortSignal, contentChanged?: boolean, notes?: string) {
  const start = await studioApi.startUpload(gameId, slot, file, crypto.randomUUID(), contentChanged, notes);
  const parts = [...start.parts.map(({ number, etag }) => ({ number, etag }))];
  for (let part = 1; part <= start.partCount; part++) {
    if (parts.some(value => value.number === part)) continue;
    const begin = (part - 1) * start.partSize, chunk = file.slice(begin, Math.min(file.size, begin + start.partSize));
    const grant = await studioApi.uploadPart(start.id, part);
    const etag = await putUploadPart(grant.url, chunk, signal, loaded => progress((begin + loaded) / file.size));
    parts.push({ number: part, etag });
  }
  progress(1);
  await studioApi.completeUpload(start.id, parts.sort((a, b) => a.number - b.number));
}

function UploadSlot({ studio, slot, onChange }: { studio: StudioGame; slot: "build" | "demo"; onChange: () => void }) {
  const { toast } = useApp();
  const live = slot === "build" ? studio.game.build : studio.game.demo, liveUpload = slot === "build" ? studio.uploads.build : studio.uploads.demo;
  const pending = slot === "build" ? studio.uploads.pendingBuild : studio.uploads.pendingDemo;
  const [progress, setProgress] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  // Replacing a rated game's build or demo asks whether the content changed in a way that affects the rating.
  const asks = !!studio.game.contentRating?.answeredAt && !!live;
  const [changed, setChanged] = useState<"" | "yes" | "no">("");
  const input = useRef<HTMLInputElement>(null), abort = useRef<AbortController>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    abort.current = new AbortController();
    setProgress(0);
    try {
      await uploadZip(studio.game.id, slot, file, setProgress, abort.current.signal, asks ? changed === "yes" : undefined, slot === "build" ? notes : undefined);
      toast(asks && changed === "yes" ? "Uploaded. Answer the rating questions again to put it live." : "Uploaded. Inspection and Package X-Ray are running.");
      setChanged("");
      setNotes("");
    } catch (error) {
      toast(error instanceof Error ? error.message : "The upload failed. Try again.");
    } finally {
      setProgress(null);
      if (input.current) input.current.value = "";
      onChange();
    }
  };
  const retry = async (upload: StudioUpload) => {
    try {
      await studioApi.retryInspection(upload.id);
      onChange();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Inspection couldn't restart.");
    }
  };
  const xray = (pending && pending.xray) || liveUpload?.xray;
  const stalled =
    !!pending &&
    working(pending) &&
    Number.isFinite(Date.parse(pending.updatedAt)) &&
    Date.now() - Date.parse(pending.updatedAt) > 3 * 60_000;
  return (
    <div className="play-upload">
      {live ? (
        <>
          <p>
            <strong>{slot === "build" ? "Live build" : "Live demo"}</strong> · <span className="play-num">{sizeLabel(live.size)}</span> · {live.fileCount.toLocaleString("en-US")} files · updated {new Date(live.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </p>
          {(live.loadsFast || live.performanceScore !== undefined || (live.brotliFiles ?? 0) > 0) && (
            <p className="play-sdk-metrics">
              {live.loadsFast && <span className="play-fast-badge">Loads Fast</span>}
              {live.performanceScore !== undefined && (
                <span className="play-muted">Score <strong className="play-num">{live.performanceScore}/100</strong></span>
              )}
              {(live.brotliFiles ?? 0) > 0 && (
                <span className="play-muted">Brotli-11: {live.brotliFiles} files ({sizeLabel(live.savedBytes || 0)} saved)</span>
              )}
            </p>
          )}
        </>
      ) : (
        <p className="play-muted">{slot === "build" ? "No build yet. Upload a ZIP with index.html at its top level." : "No demo yet. A demo is optional: players get 15 minutes of it."}</p>
      )}
      {pending && (
        <div className="play-upload-pending" role="status">
          <p>
            <strong>{pending.name}</strong> ·{" "}
            {working(pending)
              ? pending.processing?.detail
                ? `${pending.processing.detail} (${Math.min(99, Math.max(0, Math.round(pending.processing.percent)))}%)`
                : "Checking…"
              : pending.state === "inspection_failed"
                ? "Didn't pass"
                : pending.state.replace(/_/g, " ")}
          </p>
          {working(pending) && pending.processing && (
            <div
              className="play-meter-bar"
              role="progressbar"
              aria-label="Build processing progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(99, Math.max(0, Math.round(pending.processing.percent)))}
            >
              <span style={{ width: `${Math.min(99, Math.max(2, Math.round(pending.processing.percent)))}%` }} />
            </div>
          )}
          {pending.validationError && <p className="play-form-error">{pending.validationError}</p>}
          {(pending.state === "inspection_failed" || stalled) && (
            <button type="button" className="play-button" onClick={() => retry(pending)}>
              Retry inspection
            </button>
          )}
          {working(pending) && <p className="play-muted">The current {slot} keeps playing until this one passes.</p>}
        </div>
      )}
      {progress !== null && (
        <div className="play-meter-bar" role="progressbar" aria-label="Upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <span style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      )}
      {studio.ratingDue.includes(slot) && (
        <p className="play-note" role="status">This {slot} goes live after you answer the rating questions again.</p>
      )}
      {asks && (
        <fieldset className="play-rating-check">
          <legend>Did the content change in a way that affects the rating?</legend>
          <label className="play-check">
            <input type="radio" name={`rating-change-${slot}`} checked={changed === "no"} onChange={() => setChanged("no")} />
            <span>No</span>
          </label>
          <label className="play-check">
            <input type="radio" name={`rating-change-${slot}`} checked={changed === "yes"} onChange={() => setChanged("yes")} />
            <span>Yes. I'll answer the rating questions again before it goes live.</span>
          </label>
        </fieldset>
      )}
      {slot === "build" && (
        <label className="play-field">
          <span>What's new in this build (optional)</span>
          <textarea
            value={notes}
            onChange={event => setNotes(event.target.value)}
            rows={2}
            maxLength={1500}
            placeholder="Bug fixes, new levels, balance tweaks… Shown on your game page and included in buyer update notices."
          />
        </label>
      )}
      <div className="play-actions">
        <label className="play-button" aria-disabled={asks && !changed ? true : undefined}>
          {live ? `Replace ${slot}` : `Upload ${slot}`}
          <input ref={input} type="file" accept=".zip,application/zip" className="sr-only" disabled={progress !== null || (asks && !changed)} onChange={event => pick(event.target.files?.[0])} />
        </label>
        {progress !== null && <button type="button" className="play-button" onClick={() => abort.current?.abort()}>Cancel upload</button>}
      </div>
      {xray && (
        <details className="play-xray">
          <summary>Package X-Ray</summary>
          <ul className="play-facts">
            <li><span>Files</span><span className="play-num">{xray.totalFiles.toLocaleString("en-US")}</span></li>
            <li><span>Readable source</span><span className="play-num">{xray.readableSourceFiles.toLocaleString("en-US")}</span></li>
            <li><span>Obfuscation</span><span>{xray.obfuscationSuspected ? "Suspected" : "None found"}</span></li>
            <li><span>Outside addresses</span><span>{xray.outboundHosts.join(", ") || "None"}</span></li>
          </ul>
        </details>
      )}
      <p className="play-muted">Up to 250 MB compressed (500 MB unzipped) and 1,500 files. Export uncompressed so Play applies Brotli-11 automatically; Unity .br and .gz files stay as-is.</p>
    </div>
  );
}

function ImagePicker({ label, onUploaded, disabled }: { label: string; onUploaded: (media: MediaAttachment) => void; disabled?: boolean }) {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const pick = async (files: FileList | null) => {
    setBusy(true);
    try {
      for (const file of Array.from(files || [])) {
        const media = await services.media.upload(file, { destination: { key: `play-studio:${label}:${crypto.randomUUID()}`, label, href: window.location.pathname, replace: true, silent: true } });
        onUploaded(media);
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : "The image didn't upload. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <label className="play-button">
      {busy ? "Uploading…" : label}
      <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" multiple={label === "Add screenshots"} disabled={busy || disabled} onChange={event => pick(event.target.files)} />
    </label>
  );
}

function SellerDetails({ studio, onSaved }: { studio: StudioGame; onSaved: (value: StudioGame) => void }) {
  const { toast } = useApp();
  const [email, setEmail] = useState(studio.store.seller.supportEmail), [disclosure, setDisclosure] = useState(studio.store.seller.sellerDisclosure), [busy, setBusy] = useState(false);
  if (!studio.store.owner) return <p className="play-muted">The store owner adds the seller details for paid games.</p>;
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      onSaved(await studioApi.seller(studio.game.id, { supportEmail: email, sellerDisclosure: disclosure }));
      toast("Seller details saved.");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Seller details didn't save.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={save} className="play-seller">
      <p className="play-muted">Buyers of paid games see who sells them and how to reach you.{studio.store.seller.ready ? " Saved." : ""}</p>
      <label className="play-field">
        <span>Support email</span>
        <input type="email" value={email} onChange={event => setEmail(event.target.value)} required />
      </label>
      <label className="play-field">
        <span>Seller disclosure</span>
        <textarea value={disclosure} onChange={event => setDisclosure(event.target.value)} rows={3} minLength={10} maxLength={2000} required placeholder="Who is selling: your name or business, and where you are based." />
      </label>
      <button type="submit" className="play-button play-button-accent" disabled={busy}>Save seller details</button>
    </form>
  );
}

function Analytics({ gameId }: { gameId: string }) {
  const [days, setDays] = useState(30);
  const stats = usePlayResource(() => studioApi.analytics(gameId, days), [gameId, days]);
  const value = stats.value;
  return (
    <Section title="Analytics">
      <label className="play-select">
        <span>Period</span>
        <select value={days} onChange={event => setDays(Number(event.target.value))}>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </label>
      {stats.loading && !value ? (
        <PlayLoader label="Loading analytics…" />
      ) : stats.error || !value ? (
        <PlayError message={stats.error || "Analytics couldn't load."} retry={stats.retry} />
      ) : (
        <ul className="play-facts">
          <li><span>Plays</span><span className="play-num">{value.plays.toLocaleString("en-US")}</span></li>
          <li><span>Active playtime</span><span className="play-num">{durationLabel(value.seconds)}</span></li>
          <li><span>Unique players</span><span className="play-num">{value.players.toLocaleString("en-US")}</span></li>
          <li><span>Demo plays</span><span className="play-num">{value.demoPlays.toLocaleString("en-US")}</span></li>
          <li><span>Demo to purchase</span><span className="play-num">{value.demoToPurchase === null ? "None yet" : `${Math.round(value.demoToPurchase * 100)}%`}</span></li>
          <li><span>Sales</span><span className="play-num">{value.sales.count.toLocaleString("en-US")} · {dollars(value.sales.gross)}{value.sales.refunded ? ` · ${value.sales.refunded} refunded` : ""}</span></li>
        </ul>
      )}
      <p className="play-muted">Only real play counts: never you or your staff, never automated visits.</p>
    </Section>
  );
}

function StudioAchievements({ gameId }: { gameId: string }) {
  const { toast } = useApp();
  const list = usePlayResource(() => studioSdkApi.listAchievements(gameId), [gameId]);
  const [key, setKey] = useState(""), [name, setName] = useState(""), [description, setDescription] = useState(""), [hidden, setHidden] = useState(false);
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

  const items: PlayAchievementDef[] = list.value?.items || [];
  return (
    <Section title="Achievements">
      <p className="play-muted">Unlock from your game via <code>sdk.achievements.unlock("key")</code>. Play displays the unlock toast.</p>
      {items.length > 0 ? (
        <ul className="play-sdk-list">
          {items.map(item => (
            <li key={item.key} className="play-sdk-row">
              <div>
                <strong>{item.name}</strong> <code className="play-muted">{item.key}</code>
                {item.hidden && <span className="play-muted"> · Hidden</span>}
                {item.description && <p className="play-muted">{item.description}</p>}
              </div>
              <button type="button" className="play-link-button" disabled={busy} onClick={() => void remove(item.key)}>Delete</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="play-muted">No achievements defined yet.</p>
      )}
      <form className="play-sdk-form" onSubmit={save}>
        <label className="play-field">
          <span>Key</span>
          <input value={key} onChange={e => setKey(e.target.value)} placeholder="first_win" pattern="[a-zA-Z0-9_-]{2,48}" required />
        </label>
        <label className="play-field">
          <span>Title</span>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="First Victory" maxLength={80} required />
        </label>
        <label className="play-field">
          <span>Description</span>
          <input value={description} onChange={e => setDescription(e.target.value)} placeholder="Win your first round" maxLength={240} />
        </label>
        <label className="play-check">
          <input type="checkbox" checked={hidden} onChange={e => setHidden(e.target.checked)} />
          <span>Hidden until unlocked</span>
        </label>
        <button type="submit" className="play-button" disabled={busy || !key.trim() || !name.trim()}>Save achievement</button>
      </form>
    </Section>
  );
}

function StudioLeaderboardModeration({ gameId, boardKey }: { gameId: string; boardKey: string }) {
  const { toast } = useApp();
  const [scope, setScope] = useState<"all" | "weekly" | "daily">("all");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const entries = usePlayResource(
    () => studioSdkApi.listLeaderboardEntries(gameId, boardKey, scope, flaggedOnly),
    [gameId, boardKey, scope, flaggedOnly],
  );
  const rows: (PlayLeaderboardEntry & { entryId: string; flagged: boolean })[] = entries.value?.entries || [];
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
    <div className="play-mod-panel">
      <div className="play-actions">
        <label className="play-select">
          <span>Period</span>
          <select value={scope} onChange={e => setScope(e.target.value as "all" | "weekly" | "daily")}>
            <option value="all">All-time</option>
            <option value="weekly">Weekly</option>
            <option value="daily">Daily</option>
          </select>
        </label>
        <label className="play-check">
          <input type="checkbox" checked={flaggedOnly} onChange={e => setFlaggedOnly(e.target.checked)} />
          <span>Flagged outliers only</span>
        </label>
      </div>
      {entries.loading && !entries.value ? (
        <PlayLoader label="Loading scores…" />
      ) : rows.length > 0 ? (
        <ul className="play-sdk-list">
          {rows.map(row => (
            <li key={row.entryId} className="play-sdk-row">
              <div>
                <span className="play-num">#{row.rank}</span> <strong>{row.displayName}</strong> ·{" "}
                <strong className="play-num">{row.score.toLocaleString("en-US")}</strong>
                {row.flagged && <span className="play-flag-pill">Flagged</span>}
              </div>
              <button type="button" className="play-link-button play-danger-link" disabled={busyId === row.entryId} onClick={() => void remove(row.entryId)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="play-muted">{flaggedOnly ? "No flagged scores in this period." : "No scores recorded yet."}</p>
      )}
    </div>
  );
}

function StudioLeaderboards({ gameId }: { gameId: string }) {
  const { toast } = useApp();
  const list = usePlayResource(() => studioSdkApi.listLeaderboards(gameId), [gameId]);
  const [key, setKey] = useState(""), [name, setName] = useState(""), [sort, setSort] = useState<"desc" | "asc">("desc");
  const [minScore, setMinScore] = useState("0"), [maxScore, setMaxScore] = useState("1000000");
  const [maxPerMin, setMaxPerMin] = useState("10"), [minRunSeconds, setMinRunSeconds] = useState("0");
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

  const items: PlayLeaderboardDef[] = list.value?.items || [];
  return (
    <Section title="Leaderboards">
      <p className="play-muted">Submit bounded scores via <code>sdk.leaderboards.submit("key", score)</code>. Out-of-range scores are rejected server-side.</p>
      {items.length > 0 ? (
        <ul className="play-sdk-list">
          {items.map(item => (
            <li key={item.key} className="play-sdk-row-wrap">
              <div className="play-sdk-row">
                <div>
                  <strong>{item.name}</strong> <code className="play-muted">{item.key}</code>
                  <p className="play-muted play-num">
                    {item.sort === "desc" ? "Highest first" : "Lowest first"} · {item.minScore.toLocaleString("en-US")} to {item.maxScore.toLocaleString("en-US")}
                    {item.minRunSeconds > 0 ? ` · min ${item.minRunSeconds}s` : ""}
                  </p>
                </div>
                <div className="play-actions">
                  <button
                    type="button"
                    className="play-link-button"
                    aria-expanded={inspectBoard === item.key}
                    onClick={() => setInspectBoard(current => (current === item.key ? null : item.key))}
                  >
                    {inspectBoard === item.key ? "Hide scores" : "Inspect scores"}
                  </button>
                  <button type="button" className="play-link-button" disabled={busy} onClick={() => void remove(item.key)}>Delete</button>
                </div>
              </div>
              {inspectBoard === item.key && <StudioLeaderboardModeration gameId={gameId} boardKey={item.key} />}
            </li>
          ))}
        </ul>
      ) : (
        <p className="play-muted">No leaderboards defined yet.</p>
      )}
      <form className="play-sdk-form" onSubmit={save}>
        <label className="play-field">
          <span>Key</span>
          <input value={key} onChange={e => setKey(e.target.value)} placeholder="high_score" pattern="[a-zA-Z0-9_-]{2,48}" required />
        </label>
        <label className="play-field">
          <span>Name</span>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="High Score" maxLength={80} required />
        </label>
        <label className="play-select">
          <span>Sort</span>
          <select value={sort} onChange={e => setSort(e.target.value as "desc" | "asc")}>
            <option value="desc">Highest score first</option>
            <option value="asc">Lowest score / fastest time first</option>
          </select>
        </label>
        <div className="play-sdk-inline">
          <label className="play-field">
            <span>Min score</span>
            <input type="number" value={minScore} onChange={e => setMinScore(e.target.value)} required />
          </label>
          <label className="play-field">
            <span>Max score</span>
            <input type="number" value={maxScore} onChange={e => setMaxScore(e.target.value)} required />
          </label>
        </div>
        <div className="play-sdk-inline">
          <label className="play-field">
            <span>Max / min</span>
            <input type="number" min={1} max={60} value={maxPerMin} onChange={e => setMaxPerMin(e.target.value)} />
          </label>
          <label className="play-field">
            <span>Min play (sec)</span>
            <input type="number" min={0} max={86400} value={minRunSeconds} onChange={e => setMinRunSeconds(e.target.value)} />
          </label>
        </div>
        <button type="submit" className="play-button" disabled={busy || !key.trim() || !name.trim()}>Save leaderboard</button>
      </form>
    </Section>
  );
}

function toLocalInput(iso: string) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function StudioSale({ studio, onChange }: { studio: StudioGame; onChange: () => void }) {
  const { toast } = useApp();
  const [sale, setSale] = useState<PlayActiveSale | null>(studio.sale ?? null);
  const [percent, setPercent] = useState(String(studio.sale?.percent || 25));
  const [startsAt, setStartsAt] = useState(() => toLocalInput(studio.sale?.startsAt || new Date().toISOString()));
  const [endsAt, setEndsAt] = useState(() => toLocalInput(studio.sale?.endsAt || new Date(Date.now() + 7 * 86400000).toISOString()));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSale(studio.sale ?? null);
  }, [studio.sale]);

  const pct = Math.max(5, Math.min(90, Math.round(Number(percent) || 0)));
  const previewPrice = Math.max(0, studio.game.price - Math.floor((studio.game.price * pct) / 100));
  // Break-even unit lift at standard Stripe 2.9% + $0.30 and 5% baseline Foundry fee.
  const netAfterFees = (cents: number) => cents - Math.round(cents * 0.05) - Math.round(cents * 0.029 + 30);
  const regularNet = netAfterFees(studio.game.price);
  const saleNet = netAfterFees(previewPrice);
  const breakEvenLift = regularNet > 0 && saleNet > 0 ? Math.ceil(((regularNet / saleNet) - 1) * 100) : null;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const startIso = new Date(startsAt).toISOString();
    const endIso = new Date(endsAt).toISOString();
    setBusy(true);
    try {
      const result = await studioApi.saveSale(studio.game.id, { percent: pct, startsAt: startIso, endsAt: endIso });
      setSale(result.sale);
      toast(result.sale.live ? "Sale is live. Wishlisters are being notified." : "Sale scheduled.");
      onChange();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Sale couldn't be saved.");
    } finally {
      setBusy(false);
    }
  };

  const end = async () => {
    setBusy(true);
    try {
      await studioApi.endSale(studio.game.id);
      setSale(null);
      toast("Sale ended.");
      onChange();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Sale couldn't be ended.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Sale">
      {sale ? (
        <div className="play-note">
          <p>
            <strong>{sale.live ? "Live sale" : "Scheduled sale"}</strong> · <span className="play-num">-{sale.percent}%</span> ({dollars(sale.price)}, was {dollars(sale.originalPrice)})
          </p>
          <p className="play-muted">
            Ends {new Date(sale.endsAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </p>
          <button type="button" className="play-link-button play-danger-link" disabled={busy} onClick={() => void end()}>
            End sale now
          </button>
        </div>
      ) : (
        <p className="play-muted">Run a temporary discount on this game. Players who wishlisted it get a sale notification when it goes live.</p>
      )}
      <form className="play-sdk-form" onSubmit={save}>
        <label className="play-field">
          <span>Discount percent (5% to 90%)</span>
          <input type="number" min={5} max={90} value={percent} onChange={e => setPercent(e.target.value)} required />
        </label>
        <p className="play-muted play-num">
          Sale price: <strong>{dollars(previewPrice)}</strong> (regular {dollars(studio.game.price)}){previewPrice < 50 ? " · Must be at least $0.50" : breakEvenLift !== null && breakEvenLift > 0 ? ` · Break-even lift: +${breakEvenLift}% more units (at 5% Free fee + Stripe 2.9%+$0.30)` : ""}
        </p>
        <div className="play-sdk-inline">
          <label className="play-field">
            <span>Starts</span>
            <input type="datetime-local" value={startsAt} onChange={e => setStartsAt(e.target.value)} required />
          </label>
          <label className="play-field">
            <span>Ends</span>
            <input type="datetime-local" value={endsAt} onChange={e => setEndsAt(e.target.value)} required />
          </label>
        </div>
        <button type="submit" className="play-button" disabled={busy || previewPrice < 50}>
          {sale ? "Update sale" : "Start sale"}
        </button>
      </form>
    </Section>
  );
}

function Editor({ studio, onSaved }: { studio: StudioGame; onSaved: (value: StudioGame) => void }) {
  const { toast } = useApp();
  const genres = usePlayResource(() => playApi.genres(), []);
  const game = studio.game;
  const validRefundPolicyId = studio.refundPolicies.some(policy => policy.id === game.refundPolicyId)
    ? game.refundPolicyId
    : studio.refundPolicies[0]?.id || "";
  const [draft, setDraft] = useState(() => ({ title: game.title, description: game.description, buildNotes: game.buildNotes || "", genres: game.genres, controls: game.controls, orientation: game.orientation, advanced: game.advanced, paid: game.price > 0, price: game.price ? (game.price / 100).toFixed(2) : "4.99", slug: game.slug, rightsConfirmed: game.rightsConfirmed, refundPolicyId: validRefundPolicyId }));
  const [cover, setCover] = useState(game.cover), [shots, setShots] = useState(game.screenshots);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const set = <K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) => setDraft(current => ({ ...current, [key]: value }));
  const toggle = <T extends string>(list: T[], value: T, max: number) => (list.includes(value) ? list.filter(item => item !== value) : list.length < max ? [...list, value] : list);
  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    setBusy(true);
    setError("");
    const cents = draft.paid ? Math.round(Number(draft.price) * 100) : 0;
    const input: StudioGameInput = {
      title: draft.title,
      description: draft.description,
      buildNotes: draft.buildNotes,
      genres: draft.genres,
      controls: draft.controls,
      orientation: draft.orientation,
      advanced: draft.advanced,
      price: Number.isFinite(cents) ? cents : 0,
      coverMediaId: cover?.id || "",
      screenshotMediaIds: shots.map(shot => shot.id),
      rightsConfirmed: draft.rightsConfirmed,
      ...(draft.paid && draft.refundPolicyId ? { refundPolicyId: draft.refundPolicyId } : {}),
      revision: game.revision,
      ...(!game.publishedAt && draft.slug !== game.slug ? { slug: draft.slug } : {}),
    };
    try {
      onSaved(await studioApi.update(game.id, input));
      toast("Saved.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Your changes didn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="play-studio-form" onSubmit={save} noValidate>
      <Section title="Game">
        <label className="play-field">
          <span>Title</span>
          <input value={draft.title} onChange={event => set("title", event.target.value)} minLength={2} maxLength={120} required />
        </label>
        <label className="play-field">
          <span>Address</span>
          <input value={draft.slug} onChange={event => set("slug", event.target.value.toLowerCase())} disabled={!!game.publishedAt} pattern="[a-z0-9-]{3,48}" aria-describedby="slug-note" />
        </label>
        <p className="play-muted" id="slug-note">{game.publishedAt ? "The address can't change after publishing." : `Players open it at /games/${draft.slug}.`}</p>
        <label className="play-field">
          <span>About</span>
          <textarea value={draft.description} onChange={event => set("description", event.target.value)} rows={6} maxLength={8000} />
        </label>
        <label className="play-field">
          <span>Latest update notes (optional)</span>
          <textarea value={draft.buildNotes} onChange={event => set("buildNotes", event.target.value)} rows={3} maxLength={1500} placeholder="Shown under What's new on your game page." />
        </label>
      </Section>
      <Section title="Cover and screenshots">
        <div className="play-studio-images">
          <div className="play-studio-cover">
            {cover ? <MediaImage mediaId={cover.id} media={cover} alt="Cover" className="play-cover-image" /> : <span className="play-cover-blank">16:10</span>}
          </div>
          <div className="play-actions">
            <ImagePicker label={cover ? "Replace cover" : "Upload cover"} onUploaded={setCover} />
            {cover && <button type="button" className="play-button" onClick={() => setCover(undefined)}>Remove cover</button>}
          </div>
          <p className="play-muted">The cover is 16:10, at least 640 by 400 pixels.</p>
        </div>
        <div className="play-shots">
          {shots.map(shot => (
            <figure key={shot.id} className="play-studio-shot">
              <MediaImage mediaId={shot.id} media={shot} alt="Screenshot" className="play-shot" />
              <button type="button" className="play-link-button" onClick={() => setShots(current => current.filter(item => item.id !== shot.id))}>Remove</button>
            </figure>
          ))}
        </div>
        {shots.length < 8 && <ImagePicker label="Add screenshots" onUploaded={media => setShots(current => (current.length < 8 ? [...current, media] : current))} />}
      </Section>
      <Section title="How it plays">
        <fieldset className="play-chips" aria-label="Genres">
          <legend>Genres (up to 3)</legend>
          {genres.value?.items.map(genre => (
            <label key={genre.value} className={`play-chip${draft.genres.includes(genre.value) ? " is-active" : ""}`}>
              <input type="checkbox" className="sr-only" checked={draft.genres.includes(genre.value)} onChange={() => set("genres", toggle(draft.genres, genre.value, 3))} />
              {genre.label}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>Controls</legend>
          {CONTROLS.map(([value, label]) => (
            <label key={value} className="play-check">
              <input type="checkbox" checked={draft.controls.includes(value)} onChange={() => set("controls", toggle(draft.controls, value, 3))} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <label className="play-select">
          <span>Orientation</span>
          <select value={draft.orientation} onChange={event => set("orientation", event.target.value as PlayGame["orientation"])}>
            {ORIENTATIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="play-check">
          <input type="checkbox" checked={draft.advanced} onChange={event => set("advanced", event.target.checked)} />
          <span>Needs advanced browser features (threads or SharedArrayBuffer, as Godot 4 and some Unity builds do). The game opens in a full-screen player.</span>
        </label>
      </Section>
      <Section title="Content rating">
        <RatingQuestions title="Rate your game" value={game.contentRating} onApply={async input => onSaved(await studioApi.rate(game.id, input))} />
      </Section>
      <Section title="Price">
        <div className="play-switch" role="radiogroup" aria-label="Price">
          <button type="button" role="radio" aria-checked={!draft.paid} className={!draft.paid ? "is-active" : ""} onClick={() => set("paid", false)} disabled={game.state === "published"}>Free</button>
          <button type="button" role="radio" aria-checked={draft.paid} className={draft.paid ? "is-active" : ""} onClick={() => set("paid", true)} disabled={game.state === "published"}>Paid</button>
        </div>
        {game.state === "published" && <p className="play-muted">Unpublish the game to switch between free and paid.</p>}
        {draft.paid && (
          <label className="play-field">
            <span>Price (USD)</span>
            <input type="number" min={0.5} step={0.01} value={draft.price} onChange={event => set("price", event.target.value)} />
          </label>
        )}
        {draft.paid && studio.refundPolicies.length > 0 && (
          <>
            <label className="play-field">
              <span>Refund policy</span>
              <select value={draft.refundPolicyId} onChange={event => set("refundPolicyId", event.target.value)}>
                {studio.refundPolicies.map(policy => <option key={policy.id} value={policy.id}>{policy.title}</option>)}
              </select>
            </label>
            <p className="play-muted">{studio.refundPolicies.find(policy => policy.id === draft.refundPolicyId)?.text} Buyers see it before they pay, and you handle their refund requests in Orders.</p>
          </>
        )}
        {draft.paid && <p className="play-muted">Players buy it once and keep it. Foundry's platform fee for your membership applies. Paid games aren't part of Play Pass.</p>}
      </Section>
      <label className="play-check">
        <input type="checkbox" checked={draft.rightsConfirmed} onChange={event => set("rightsConfirmed", event.target.checked)} />
        <span>I have the rights to publish this game and everything in it.</span>
      </label>
      {error && <p className="play-form-error" role="alert">{error}</p>}
      <button type="submit" className="play-button play-button-accent play-button-large" disabled={busy}>Save changes</button>
    </form>
  );
}

function Payouts() {
  const { toast } = useApp();
  const payouts = usePlayResource(() => studioApi.payouts(), []);
  const [country, setCountry] = useState("US"), [busy, setBusy] = useState(false);
  if (payouts.loading && !payouts.value) return <PlayLoader label="Loading payouts…" />;
  if (payouts.error || !payouts.value) return <PlayError message={payouts.error || "Payouts couldn't load."} retry={payouts.retry} />;
  const { status, available, countries } = payouts.value;
  const start = async () => {
    setBusy(true);
    try {
      window.location.assign((await studioApi.startPayouts(countries.length ? country : undefined)).url);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Payout setup couldn't open.");
      setBusy(false);
    }
  };
  return (
    <Section title="Payouts">
      <p>{status === "ready" ? "Payouts are set up. Paid games can be published." : "Set up payouts before publishing a paid game. Free games don't need them."}</p>
      {!available ? (
        <p className="play-muted">Payouts aren't available right now.</p>
      ) : status !== "ready" && (
        <div className="play-actions">
          {countries.length > 0 && (
            <label className="play-select">
              <span>Country</span>
              <select value={country} onChange={event => setCountry(event.target.value)}>{countries.map(code => <option key={code} value={code}>{code}</option>)}</select>
            </label>
          )}
          <button type="button" className="play-button play-button-accent" disabled={busy} onClick={start}>{status === "not-started" ? "Set up payouts" : "Finish payout setup"}</button>
        </div>
      )}
    </Section>
  );
}

/** One Play order: its buyer, what they paid, their requests, and the refund form (store owner). */
function OrderRow({ order, onChange }: { order: StudioOrder; onChange: () => void }) {
  const { toast, data } = useApp();
  const line = order.lines[0];
  const remaining = line ? line.productAmount - line.refunded : 0;
  const [thread, setThread] = useState<string>(), [refunding, setRefunding] = useState(false);
  const [amount, setAmount] = useState((remaining / 100).toFixed(2)), [reason, setReason] = useState(""), [busy, setBusy] = useState(false);
  const requestId = useRef(crypto.randomUUID());
  const ticket = order.requests[0];
  const refund = async (event: FormEvent) => {
    event.preventDefault();
    if (!line) return;
    const cents = Math.round(Number(amount) * 100);
    if (!Number.isFinite(cents) || cents < 1 || cents > remaining) return toast(`Refund between $0.01 and ${dollars(remaining)}.`);
    setBusy(true);
    try {
      await supportApi.refund(order.id, { requestId: requestId.current, reason: reason.trim(), ...(ticket ? { ticketId: ticket.id } : {}), allocations: [{ lineId: line.id, amount: cents }] });
      requestId.current = crypto.randomUUID();
      toast("Refund started. The buyer is refunded through Stripe.");
      setRefunding(false);
      onChange();
    } catch (error) {
      toast(error instanceof Error ? error.message : "The refund didn't start. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const resolve = async (id: string) => {
    try {
      await supportApi.resolve(id, "Resolved by the creator in Play Studio.");
      onChange();
    } catch (error) {
      toast(error instanceof Error ? error.message : "That didn't work. Try again.");
    }
  };
  return (
    <li className="play-order">
      <div className="play-purchase-line">
        <span>
          <strong>{line?.title || "Game"}</strong> <span className="play-muted">· {order.buyer} · {new Date(order.paidAt || order.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
        </span>
        <span className="play-num">
          {dollars(order.total)}
          {order.state === "refunded" ? " · Refunded" : order.state === "partially-refunded" ? " · Partly refunded" : ""}
        </span>
      </div>
      {order.requests.map(request => (
        <div key={request.id} className="play-request">
          <p>
            <strong>{request.kind === "refund" ? "Refund request" : "Support request"}</strong> · {requestState(request)}
            {request.subject ? <span className="play-muted"> · {request.subject}</span> : null}
          </p>
          <div className="play-actions">
            <button type="button" className="play-link-button" aria-expanded={thread === request.id} onClick={() => setThread(current => (current === request.id ? undefined : request.id))}>
              {thread === request.id ? "Hide messages" : "Messages"}
            </button>
            {request.state !== "resolved" && request.state !== "escalated" && (
              <button type="button" className="play-link-button" onClick={() => resolve(request.id)}>Mark resolved</button>
            )}
          </div>
          {thread === request.id && <SupportThread ticketId={request.id} me={data.session.profileId || ""} />}
        </div>
      ))}
      {order.canRefund && remaining > 0 && ["paid", "partially-refunded"].includes(order.state) && (
        refunding ? (
          <form className="play-request" onSubmit={refund}>
            <label className="play-field">
              <span>Refund amount (USD, up to {dollars(remaining)})</span>
              <input type="number" min={0.01} max={remaining / 100} step={0.01} value={amount} onChange={event => setAmount(event.target.value)} required />
            </label>
            <label className="play-field">
              <span>Reason (kept with the order)</span>
              <textarea value={reason} onChange={event => setReason(event.target.value)} rows={2} minLength={10} maxLength={2000} required />
            </label>
            <div className="play-actions">
              <button type="submit" className="play-button play-button-accent" disabled={busy || reason.trim().length < 10}>Refund</button>
              <button type="button" className="play-button play-button-lavender" onClick={() => setRefunding(false)}>Cancel</button>
            </div>
          </form>
        ) : (
          <button type="button" className="play-link-button" onClick={() => setRefunding(true)}>Issue a refund</button>
        )
      )}
    </li>
  );
}
/** Orders for the creator's paid Play games, with refund and support requests. Cursor-paginated. */
function Orders() {
  const { toast } = useApp();
  const orders = usePlayResource(() => supportApi.orders(), []);
  const [extra, setExtra] = useState<StudioOrder[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    setExtra([]);
    setCursor(undefined);
  }, [orders.value]);

  if (orders.loading && !orders.value) return <PlayLoader label="Loading orders…" />;
  if (orders.error || !orders.value) return <PlayError message={orders.error || "Orders couldn't load."} retry={orders.retry} />;
  const items = [...orders.value.items, ...extra];
  const nextCursor = cursor !== undefined ? cursor : orders.value.nextCursor;
  const loadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await supportApi.orders(nextCursor);
      setExtra(prev => [...prev, ...page.items]);
      setCursor(page.nextCursor);
    } catch (error) {
      toast(error instanceof Error ? error.message : "More orders couldn't load. Try again.");
    } finally {
      setLoadingMore(false);
    }
  };
  return (
    <Section title="Orders" id="orders">
      {items.length ? (
        <>
          <ul className="play-purchases">{items.map(order => <OrderRow key={order.id} order={order} onChange={orders.retry} />)}</ul>
          {nextCursor && (
            <button type="button" className="play-button play-button-lavender" disabled={loadingMore} onClick={() => void loadMore()}>
              {loadingMore ? "Loading…" : "Load more orders"}
            </button>
          )}
        </>
      ) : (
        <p className="play-muted">Sales of your paid games show up here, with any refund or support requests from buyers.</p>
      )}
      <p className="play-muted">Buyers ask for refunds under the policy you chose for the game. If a request goes seven days without your answer, or if they appeal a resolved decision, Foundry support steps in.</p>
    </Section>
  );
}

function Storage() {
  const storage = usePlayResource(() => studioApi.storage(), []);
  if (!storage.value) return null;
  const { usedBytes, limitBytes } = storage.value;
  return (
    <Section title="Storage">
      <p><span className="play-num">{sizeLabel(usedBytes)}</span>{limitBytes !== null ? <> of <span className="play-num">{sizeLabel(limitBytes)}</span></> : ""} used, across everything you store on Foundry.</p>
      {limitBytes !== null && (
        <div className="play-meter-bar" role="progressbar" aria-label="Storage used" aria-valuemin={0} aria-valuemax={limitBytes} aria-valuenow={usedBytes}>
          <span style={{ width: `${Math.min(100, Math.round((usedBytes / Math.max(1, limitBytes)) * 100))}%` }} />
        </div>
      )}
    </Section>
  );
}

/** Play Studio: a creator's games, storage and payouts. */
export function StudioHome() {
  const { account } = useApp(), signIn = useSignIn(), navigate = useNavigate();
  const [params] = useSearchParams();
  const list = usePlayResource(() => (account ? studioApi.games() : Promise.resolve({ items: [] as PlayGame[] })), [account?.email]);
  const [title, setTitle] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState<unknown>();
  const setup = useStudioAccess(error);
  if (!account)
    return (
      <div className="play-page">
        <PlayEmpty heading="h1" title="Play Studio" action={<button type="button" className="play-button play-button-accent" onClick={signIn}>Sign In</button>}>
          <p>Manage your uploaded games, drafts waiting to publish, and builds on Play.</p>
        </PlayEmpty>
      </div>
    );
  if (setup || (list.error && /setup/i.test(list.error))) return <SetupRequired />;
  const create = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const created = await studioApi.create(title.trim());
      navigate(playPath(`/studio/games/${created.game.id}`));
    } catch (failure) {
      setError(failure);
      setBusy(false);
    }
  };
  const items = list.value?.items || [];
  const waitingToPublish = items.filter(game => game.state === "draft" || game.state === "delisted");
  const publishedGames = items.filter(game => game.state === "published");
  const otherGames = items.filter(game => game.state !== "draft" && game.state !== "delisted" && game.state !== "published");
  const renderGameRow = (game: PlayGame) => (
    <li key={game.id}>
      <Link to={playPath(`/studio/games/${game.id}`)}>
        <strong>{game.title}</strong>
        <span className="play-muted">
          {STATE_LABELS[game.state]} · {game.price ? dollars(game.price) : "Free"}
          {game.build
            ? ` · Build uploaded (${sizeLabel(game.build.size)})${game.state === "draft" ? " · Open to publish" : ""}`
            : " · No build yet"}
        </span>
      </Link>
    </li>
  );
  return (
    <div className="play-page play-narrow">
      <h1>Play Studio</h1>
      <p className="play-muted">All of your uploaded browser games, drafts waiting to publish, and published Play titles live here.</p>
      {params.get("payment") === "return" && <p className="play-note" role="status">Back from payout setup. Your status below updates once Stripe confirms it.</p>}
      {list.loading && !list.value ? (
        <PlayLoader label="Loading your games…" />
      ) : list.error ? (
        <StudioError error={list.error} retry={list.retry} />
      ) : items.length ? (
        <>
          {waitingToPublish.length > 0 && (
            <Section title={`Waiting to publish (${waitingToPublish.length})`}>
              <ul className="play-studio-list">{waitingToPublish.map(renderGameRow)}</ul>
            </Section>
          )}
          {publishedGames.length > 0 && (
            <Section title={`Published games (${publishedGames.length})`}>
              <ul className="play-studio-list">{publishedGames.map(renderGameRow)}</ul>
            </Section>
          )}
          {otherGames.length > 0 && (
            <Section title="Other games">
              <ul className="play-studio-list">{otherGames.map(renderGameRow)}</ul>
            </Section>
          )}
        </>
      ) : (
        <p className="play-muted">No games yet. Create one below or push a build with <code>foundry-play publish</code>.</p>
      )}
      <form className="play-card play-new-game" onSubmit={create}>
        <h2>New game</h2>
        <label className="play-field">
          <span>Title</span>
          <input value={title} onChange={event => setTitle(event.target.value)} minLength={2} maxLength={120} required />
        </label>
        {error !== undefined && !setup && <p className="play-form-error" role="alert">{error instanceof Error ? error.message : "The game couldn't be created."}</p>}
        <button type="submit" className="play-button play-button-accent" disabled={busy || title.trim().length < 2}>Create game</button>
      </form>
      <Orders />
      <Storage />
      <Payouts />
    </div>
  );
}

/** One game in Play Studio: details, builds, seller details, publishing and analytics. */
export function StudioGamePage() {
  const { id = "" } = useParams();
  const { toast } = useApp();
  const studio = usePlayResource(() => studioApi.game(id), [id]);
  const [busy, setBusy] = useState(false), [publishError, setPublishError] = useState("");
  const value = studio.value;
  const pending = !!value && (working(value.uploads.pendingBuild) || working(value.uploads.pendingDemo));
  const retryStudio = studio.retry;
  useEffect(() => {
    if (!pending) return;
    const poll = () => {
      if (!document.hidden) retryStudio();
    };
    const timer = window.setInterval(poll, 5000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [pending, retryStudio]);
  if (studio.loading && !value) return <PlayLoader label="Loading your game…" />;
  if (!value) return /setup/i.test(studio.error || "") ? <SetupRequired /> : <PlayError message={studio.error || "This game couldn't load."} retry={studio.retry} />;
  const game = value.game;
  const act = async (work: () => Promise<StudioGame>, done: string) => {
    setBusy(true);
    setPublishError("");
    try {
      studio.set(await work());
      toast(done);
    } catch (error) {
      setPublishError(error instanceof Error ? error.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="play-page play-studio">
      <div className="play-page-head">
        <Link to={playPath("/studio")}>Play Studio</Link>
        <h1>{game.title}</h1>
        <span className="play-state">{STATE_LABELS[game.state]}</span>
      </div>
      <div className="play-actions">
        <Link className="play-button" to={playPath(`/games/${game.slug}`)}>Preview</Link>
        {game.state === "published" ? (
          <button type="button" className="play-button" disabled={busy} onClick={() => act(() => studioApi.unpublish(game.id), "Unpublished.")}>Unpublish</button>
        ) : (
          <button type="button" className="play-button play-button-accent" disabled={busy || game.state === "hidden"} onClick={() => act(() => studioApi.publish(game.id), "Published on Play.")}>Publish</button>
        )}
      </div>
      <p className="play-muted">Preview plays the game without using hours or counting toward its stats.</p>
      {publishError && <p className="play-form-error" role="alert">{publishError}</p>}
      {studio.error && <p className="play-form-error" role="alert">Live status refresh paused: {studio.error}</p>}
      <div className="play-studio-grid">
        <Editor key={game.id} studio={value} onSaved={studio.set} />
        <div className="play-studio-side">
          <Section title="Build">
            <UploadSlot studio={value} slot="build" onChange={studio.retry} />
          </Section>
          {game.price > 0 && (
            <Section title="Demo">
              <UploadSlot studio={value} slot="demo" onChange={studio.retry} />
            </Section>
          )}
          {game.price > 0 && (
            <Section title="Seller details" id="seller">
              <SellerDetails studio={value} onSaved={studio.set} />
            </Section>
          )}
          {game.price > 0 && <StudioSale studio={value} onChange={studio.retry} />}
          <Analytics gameId={game.id} />
          <StudioAchievements gameId={game.id} />
          <StudioLeaderboards gameId={game.id} />
        </div>
      </div>
    </div>
  );
}
