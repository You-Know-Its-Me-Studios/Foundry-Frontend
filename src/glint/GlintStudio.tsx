import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Check, Clock, X } from "@/components/icons";
import { useApp } from "../app/state";
import { ServiceError } from "../domain/models";
import { alloyPath, canonicalDestination, foundryUrl, glintPath } from "../domain/origins";
import "../components/NextStepBar.css";
import { GlintLoader } from "./brand";
import { dollars, sizeLabel, studioApi, type GlintGame, type StudioGame } from "./api";
import { GlintError, useGlintResource } from "./GlintPages";
import {
  Section,
  STATE_LABELS,
  StudioError,
  StudioSignedOut,
  StudioUnauthorized,
  VisibilityPill,
  working,
} from "./studio/shared";
import { UploadSlot } from "./studio/UploadPipeline";
import {
  Analytics,
  GameDocuments,
  StudioAchievements,
  StudioLeaderboards,
  StudioTelemetry
} from "./studio/StudioFeatures";
import {
  PricingPayoutsTab,
  RatingAiTab,
  StoreDetailsTab,
  StudioSaveBar,
  useStudioGameDraft,
} from "./studio/StudioGameEditor";
import { StudioPromoteBanner } from "./studio/StudioPromoteBanner";
import { StudioSdkInspector } from "./studio/StudioSdkInspector";

export { StudioDocsPage, StudioOrdersPage, StudioPayoutsPage, StudioStoragePage } from "./studio/StudioCommerce";
export { StudioJamsPage } from "./studio/StudioJamsPlaytests";

const STUDIO_TABS = [
  { id: "build", label: "Build & Playtest" },
  { id: "listing", label: "Listing & Price" },
  { id: "sdk", label: "SDK & Features" },
] as const;

type StudioTabId = (typeof STUDIO_TABS)[number]["id"];

function normalizeStudioTab(value: string | null): StudioTabId {
  if (value === "listing" || value === "store" || value === "pricing" || value === "rating") return "listing";
  if (value === "sdk" || value === "features") return "sdk";
  return "build";
}

/** Glint Studio home: the release log. One row per game, newest change first, and a line to start a new one. */
export function StudioHome() {
  const { account } = useApp(),
    navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const promoteArtifact = params.get("promoteArtifact");
  const promoteVersion = params.get("version");
  const list = useGlintResource(
    () => (account ? studioApi.games() : Promise.resolve({ items: [] as GlintGame[] })),
    [account?.email],
  );
  const storage = useGlintResource(
    () =>
      account && typeof studioApi.storage === "function"
        ? studioApi.storage().catch(() => null)
        : Promise.resolve(null),
    [account?.email],
  );
  const [title, setTitle] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (!account) return <StudioSignedOut />;
  // Payout setup returns here; its status lives on the Payouts page.
  if (params.get("payment") === "return") {
    return <Navigate to={`${glintPath("/studio/payouts")}?payment=return`} replace />;
  }

  const create = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const created = await studioApi.create(title.trim());
      navigate(glintPath(`/studio/games/${created.game.id}`));
    } catch (failure) {
      setError(failure);
      setBusy(false);
    }
  };

  const items = list.value?.items || [];
  const publishedCount = items.filter(item => item.state === "published").length;
  const draftCount = items.filter(item => item.state === "draft").length;
  const builtCount = items.filter(item => Boolean(item.build)).length;
  const fastCount = items.filter(item => Boolean(item.build?.loadsFast)).length;
  const totalBuildBytes = items.reduce((sum, item) => sum + (item.build?.size || 0), 0);

  const renderRegisterRow = (game: GlintGame) => {
    const expanded = expandedId === game.id;
    const hasBuild = Boolean(game.build);
    return (
      <li key={game.id} className={`studio-register-row${expanded ? " is-expanded" : ""}`}>
        <div className="studio-register-cells">
          <time className="studio-register-date glint-num" dateTime={game.updatedAt}>
            {new Date(game.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </time>
          <div className="studio-register-build">
            <Link to={glintPath(`/studio/games/${game.id}`)} className="studio-register-title">
              <strong>{game.title}</strong>
            </Link>
            <span className="studio-register-slug glint-mono">/games/{game.slug}</span>
            <a
              className="studio-row-expand"
              style={{ minHeight: "auto", fontSize: 12.5, justifySelf: "start", marginTop: 2 }}
              href={foundryUrl(`/testing/new?glintGameId=${encodeURIComponent(game.id)}`)}
            >
              Request Playtesters
            </a>
          </div>
          <div className="studio-register-cell glint-num" data-label="Offer">
            {game.price ? dollars(game.price) : "Free"}
          </div>
          <div className="studio-register-cell glint-num" data-label="Build">
            {game.build ? (
              <div className="studio-build-cell">
                <span>Build {game.revision}</span>
                <span className="glint-muted">
                  {sizeLabel(game.build.size)}
                  {game.build.loadsFast ? " · Fast" : ""}
                </span>
              </div>
            ) : (
              "No build"
            )}
          </div>
          <div className="studio-register-cell" data-label="Checks">
            <span className={`studio-status-badge ${hasBuild ? "is-ready" : "is-checking"}`}>
              <span className="studio-status-square" aria-hidden="true" />
              {hasBuild ? <Check size={13} aria-hidden="true" /> : <Clock size={13} aria-hidden="true" />}
              {hasBuild ? "Ready" : "Awaiting build"}
            </span>
          </div>
          <div className="studio-register-cell" data-label="Visibility">
            <VisibilityPill state={game.state} />
          </div>
          <div className="studio-register-actions">
            {game.build && (
              <Link
                className="studio-row-expand"
                to={glintPath(
                  `/games/${game.slug}?preview=1&studio=${encodeURIComponent(game.id)}&build=${game.revision}`,
                )}
              >
                Preview
              </Link>
            )}
            <Link className="studio-row-expand" to={glintPath(`/studio/games/${game.id}?tab=sdk`)}>
              SDK
            </Link>
            <button
              type="button"
              className="studio-row-expand"
              aria-expanded={expanded}
              onClick={() => setExpandedId(current => (current === game.id ? null : game.id))}
            >
              {expanded ? "Collapse" : "Inspect"}
            </button>
            <Link className="glint-button glint-button-small" to={glintPath(`/studio/games/${game.id}`)}>
              Open
            </Link>
          </div>
        </div>
        {expanded && (
          <div className="studio-register-drawer">
            <dl className="studio-register-meta">
              <div>
                <dt>Package</dt>
                <dd className="glint-num">
                  {game.build
                    ? `Build ${game.revision} · ${sizeLabel(game.build.size)} · ${game.build.fileCount.toLocaleString("en-US")} files`
                    : "No ZIP uploaded yet"}
                </dd>
              </div>
              {game.build && (game.build.savedBytes || typeof game.build.performanceScore === "number") && (
                <div>
                  <dt>Optimization</dt>
                  <dd className="glint-num">
                    {[
                      game.build.savedBytes
                        ? `${sizeLabel(game.build.savedBytes)} saved (${game.build.brotliFiles ?? 0} Brotli files)`
                        : null,
                      typeof game.build.performanceScore === "number"
                        ? `Score ${game.build.performanceScore}/100`
                        : null,
                      game.build.loadsFast ? "Loads Fast" : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </dd>
                </div>
              )}
              <div>
                <dt>Visibility</dt>
                <dd>{STATE_LABELS[game.state]}</dd>
              </div>
              <div>
                <dt>Preview</dt>
                <dd>
                  {game.build ? (
                    <Link
                      to={glintPath(
                        `/games/${game.slug}?preview=1&studio=${encodeURIComponent(game.id)}&build=${game.revision}`,
                      )}
                    >
                      Open private preview
                    </Link>
                  ) : (
                    <span className="glint-muted">Upload a build to preview</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Playtesting</dt>
                <dd>
                  <a href={foundryUrl(`/testing/new?glintGameId=${encodeURIComponent(game.id)}`)}>
                    Request Playtesters
                  </a>
                </dd>
              </div>
              <div>
                <dt>Manuals</dt>
                <dd>
                  <Link to={glintPath(`/studio/games/${game.id}?tab=sdk#documents`)}>
                    Game Manuals &amp; Docs
                  </Link>
                </dd>
              </div>
            </dl>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="glint-page studio-sheet" id="games">
      <header className="studio-head">
        <div className="studio-head-copy">
          <h1>Releases</h1>
          <p className="glint-muted">
            Upload an HTML5 or WebGL ZIP. Builds run through Package X-Ray and Brotli-11 compression before preview and
            release.
          </p>
        </div>
        <form className="studio-new-entry" onSubmit={create}>
          <label className="glint-field">
            <span>New game title</span>
            <input value={title} onChange={event => setTitle(event.target.value)} minLength={2} maxLength={120} required />
          </label>
          <button type="submit" className="glint-button glint-button-accent" disabled={busy || title.trim().length < 2}>
            Create draft game
          </button>
          {error !== undefined && (
            <p className="glint-form-error" role="alert">
              {error instanceof Error ? error.message : "The game couldn't be created."}
            </p>
          )}
        </form>
      </header>

      <section className="studio-kpi-strip" aria-label="Studio summary">
        <div className="studio-kpi-cell">
          <span className="studio-kpi-label">Releases</span>
          <strong className="studio-kpi-value glint-num">{items.length}</strong>
          <span className="studio-kpi-sub glint-num">
            {publishedCount} public · {draftCount} draft
          </span>
        </div>
        <div className="studio-kpi-cell">
          <span className="studio-kpi-label">Active Builds</span>
          <strong className="studio-kpi-value glint-num">
            {builtCount}/{items.length}
          </strong>
          <span className="studio-kpi-sub glint-num">
            {totalBuildBytes > 0 ? `${sizeLabel(totalBuildBytes)} total` : "No ZIPs uploaded"}
            {fastCount > 0 ? ` · ${fastCount} Loads Fast` : ""}
          </span>
        </div>
        <div className="studio-kpi-cell">
          <span className="studio-kpi-label">Storage</span>
          <strong className="studio-kpi-value glint-num">
            {storage.value ? sizeLabel(storage.value.usedBytes) : "--"}
          </strong>
          <span className="studio-kpi-sub">
            {storage.value?.limitBytes
              ? `of ${sizeLabel(storage.value.limitBytes)} quota`
              : storage.value?.designation || (
                  <Link to={glintPath("/studio/storage")}>View storage</Link>
                )}
          </span>
        </div>
        <div className="studio-kpi-cell">
          <span className="studio-kpi-label">SDK &amp; CLI</span>
          <strong className="studio-kpi-value glint-mono">glint upload</strong>
          <span className="studio-kpi-sub studio-kpi-links">
            <a href={foundryUrl("/workspace/agents")}>Tokens</a>
            <a href={foundryUrl("/help/developers/glint-sdk-cli")}>CLI Docs</a>
            <Link to={glintPath("/studio/jams")}>Host Jam</Link>
          </span>
        </div>
      </section>

      {promoteArtifact && promoteVersion && (
        <StudioPromoteBanner
          artifactId={promoteArtifact}
          versionId={promoteVersion}
          games={items}
          onDismiss={() => {
            const next = new URLSearchParams(params);
            next.delete("promoteArtifact");
            next.delete("version");
            setParams(next, { replace: true });
          }}
        />
      )}
      {list.loading && !list.value ? (
        <GlintLoader label="Loading your releases…" />
      ) : list.error ? (
        <StudioError error={list.error} retry={list.retry} />
      ) : items.length ? (
        <section className="studio-register-table" aria-label="Game releases">
          <div className="studio-register-head" aria-hidden="true">
            <span>Updated</span>
            <span>Game</span>
            <span>Offer</span>
            <span>Build</span>
            <span>Checks</span>
            <span>Visibility</span>
            <span />
          </div>
          <ul className="studio-register-rows">{items.map(renderRegisterRow)}</ul>
        </section>
      ) : (
        <p className="studio-blank">
          No games yet. Enter a title above, push with <code className="glint-mono">glint publish</code>, or promote a
          build from <a href={alloyPath("/alloy")}>Alloy Workbench</a>.
        </p>
      )}

      {!list.loading && !list.error && <StudioSdkInspector games={items} />}
    </div>
  );
}

/** The sign-off sheet: what is about to go public, confirmed once before it does. */
function PublishReviewModal({
  game,
  ratingDue = false,
  busy,
  onConfirm,
  onOpenRating,
  onClose,
}: {
  game: GlintGame;
  ratingDue?: boolean;
  busy: boolean;
  onConfirm: () => void;
  onOpenRating?: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const hasBuild = Boolean(game.build);
  const hasContentRating = Boolean(game.contentRating?.rating && game.contentRating?.answeredAt && !ratingDue);
  const canPublish = hasBuild && hasContentRating;

  return (
    <div className="glint-invite-backdrop" role="dialog" aria-modal="true" aria-labelledby="publish-review-title">
      <div className="glint-invite-modal glint-publish-review">
        <div className="glint-publish-review-head">
          <h2 id="publish-review-title">Release Review</h2>
          <button type="button" className="glint-icon-button" aria-label="Close release review" disabled={busy} onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <p className="glint-muted">Confirm these release details before making your game public on Glint.</p>
        <dl className="glint-publish-review-list">
          <div>
            <dt>Title</dt>
            <dd>{game.title}</dd>
          </div>
          <div>
            <dt>Build</dt>
            <dd className="glint-num">
              {game.build
                ? `Build ${game.revision} · ${sizeLabel(game.build.size)} · ${game.build.fileCount.toLocaleString("en-US")} files`
                : "No build uploaded yet"}
            </dd>
          </div>
          <div>
            <dt>Pricing</dt>
            <dd>
              {game.price
                ? dollars(game.price)
                : "Free to play (does not earn from Player Pass; set a price to earn)"}
            </dd>
          </div>
          <div>
            <dt>Visibility</dt>
            <dd>Public on Glint (/games/{game.slug})</dd>
          </div>
          <div>
            <dt>Content Rating</dt>
            <dd>{ratingDue ? "Update required" : game.contentRating?.rating || "Not rated yet"}</dd>
          </div>
        </dl>
        {!hasBuild && (
          <p className="glint-note" role="status">
            Upload a ZIP build in Build &amp; Playtest before publishing to Glint.
          </p>
        )}
        {!hasContentRating && (
          <p className="glint-note" role="status">
            Save your Content Rating before publishing to Glint.
            {onOpenRating && (
              <>
                {" "}
                <button type="button" className="glint-link-button" onClick={onOpenRating}>
                  Go to Listing &amp; Price
                </button>
              </>
            )}
          </p>
        )}
        <div className="glint-actions">
          <button
            type="button"
            className="glint-button glint-button-accent"
            disabled={busy || !canPublish}
            onClick={onConfirm}
          >
            {busy ? "Publishing…" : "Publish to Glint"}
          </button>
          <button type="button" className="glint-button" disabled={busy} onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

function StudioGameWorkspace({
  value,
  error,
  onSaved,
  onRetry,
}: {
  value: StudioGame;
  error?: string;
  onSaved: (next: StudioGame) => void;
  onRetry: () => void;
}) {
  const { toast } = useApp();
  const [params, setParams] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [publishError, setPublishError] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [justPublished, setJustPublished] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteAssociatedFiles, setDeleteAssociatedFiles] = useState(true);
  const navigate = useNavigate();
  const editor = useStudioGameDraft(value, onSaved);

  const rawTab = params.get("tab");
  const activeTab: StudioTabId = normalizeStudioTab(rawTab);
  const selectTab = (tab: StudioTabId) => {
    const next = new URLSearchParams(params);
    if (tab === "build") next.delete("tab");
    else next.set("tab", tab);
    setParams(next, { replace: true });
  };

  const game = value.game;
  const pending = working(value.uploads.pendingBuild) || working(value.uploads.pendingDemo);
  const previewHref = glintPath(`/games/${game.slug}?preview=1&studio=${encodeURIComponent(game.id)}&build=${game.revision}`);

  const act = async (work: () => Promise<StudioGame>, done: string, onSuccess?: () => void) => {
    setBusy(true);
    setPublishError("");
    try {
      onSaved(await work());
      setReviewOpen(false);
      onSuccess?.();
      toast(done);
    } catch (failure) {
      setPublishError(failure instanceof Error ? failure.message : "That didn't work. Try again.");
      setReviewOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const paid = game.price > 0;
  const ratingAttention = value.ratingDue.length > 0 || !game.contentRating?.answeredAt;

  return (
    <div className="glint-page studio-sheet studio-game">
      <header className="studio-head">
        <div className="studio-head-copy">
          <Link className="studio-back" to={glintPath("/studio")}>
            <ArrowLeft size={15} aria-hidden="true" /> Releases
          </Link>
          <div className="glint-studio-title-row">
            <h1>{game.title}</h1>
            <VisibilityPill state={game.state} />
          </div>
          <p className="studio-head-address glint-mono">
            /games/{game.slug}
            {game.build ? ` · Build ${game.revision}` : " · No build yet"}
          </p>
        </div>
        <div className="glint-actions">
          <a
            className="glint-button"
            href={foundryUrl(`/testing/new?glintGameId=${encodeURIComponent(game.id)}`)}
          >
            Request Playtesters
          </a>
          {game.build ? (
            <Link className="glint-button" to={previewHref}>
              Private preview
            </Link>
          ) : (
            <button type="button" className="glint-button" disabled title="Upload a build first">
              Private preview
            </button>
          )}
          <button
            type="button"
            className="glint-button"
            disabled={busy}
            onClick={() => {
              setDeleteAssociatedFiles(true);
              setConfirmDelete(true);
            }}
          >
            Delete game
          </button>
        </div>
      </header>
      {justPublished && game.state === "published" && (
        <section className="next-step-bar" role="status" aria-label="Game published next steps">
          <div className="next-step-bar-head">
            <div className="next-step-bar-copy">
              <span className="next-step-bar-eyebrow">Published on Glint</span>
              <h2 className="next-step-bar-title">{game.title} is live</h2>
              <p className="next-step-bar-body">
                Live at /games/{game.slug}. Invite playtesters, post on Pulse, or link an Alloy Team Hub.
              </p>
            </div>
            <button
              type="button"
              className="next-step-bar-dismiss"
              aria-label="Dismiss next steps"
              onClick={() => setJustPublished(false)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="next-step-bar-actions">
            <Link className="glint-button glint-button-accent" to={glintPath(`/games/${game.slug}`)}>
              Open Game Page
            </Link>
            <a
              className="glint-button"
              href={foundryUrl(`/testing/new?glintGameId=${encodeURIComponent(game.id)}`)}
            >
              Request Playtesters
            </a>
            <a className="glint-button" href={canonicalDestination("/alloy/pulse")}>
              Share on Pulse
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <a
              className="glint-button"
              href={canonicalDestination(
                `/alloy/communities/new?name=${encodeURIComponent(game.title)}`
              )}
            >
              Link Team Hub
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>
        </section>
      )}
      {confirmDelete && (
        <div className="studio-delete-confirm" role="alertdialog" aria-labelledby="studio-delete-title">
          <p id="studio-delete-title">
            Permanently delete {game.title}? Achievements and leaderboards will be removed. Games players have bought or
            claimed can only be unpublished.
          </p>
          <fieldset style={{ border: "1px solid var(--line)", borderRadius: 0, padding: "10px 12px", margin: "8px 0 12px", display: "grid", gap: 6 }}>
            <legend style={{ fontWeight: 600, fontSize: 13, padding: "0 4px" }}>
              Delete uploaded build files too?
            </legend>
            <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
              <input
                type="radio"
                name="delete-game-files"
                checked={deleteAssociatedFiles}
                disabled={busy}
                onChange={() => setDeleteAssociatedFiles(true)}
              />
              <span>
                <strong>Yes:</strong> Permanently delete uploaded build files too.
              </span>
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
              <input
                type="radio"
                name="delete-game-files"
                checked={!deleteAssociatedFiles}
                disabled={busy}
                onChange={() => setDeleteAssociatedFiles(false)}
              />
              <span>
                <strong>No:</strong> Keep uploaded build files in My Files.
              </span>
            </label>
          </fieldset>
          <div className="glint-actions">
            <button
              type="button"
              className="glint-button glint-button-danger"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setPublishError("");
                try {
                  await studioApi.deleteGame(game.id, deleteAssociatedFiles);
                  toast(deleteAssociatedFiles ? "Game and build files deleted." : "Game deleted. Build files kept in My Files.");
                  navigate(glintPath("/studio"), { replace: true });
                } catch (failure) {
                  setPublishError(failure instanceof Error ? failure.message : "The game couldn't be deleted. Try again.");
                  setConfirmDelete(false);
                  setBusy(false);
                }
              }}
            >
              {deleteAssociatedFiles ? "Delete game & files" : "Delete game (keep files)"}
            </button>
            <button type="button" className="glint-button" disabled={busy} onClick={() => setConfirmDelete(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <ol className="studio-release-sequence" aria-label="Release sequence">
        <li className={game.build ? "is-done" : "is-current"}>
          <span className="studio-step-num glint-num">1</span>
          <span>Build</span>
        </li>
        <li className={game.build && !pending ? "is-done" : game.build && pending ? "is-current" : ""}>
          <span className="studio-step-num glint-num">2</span>
          <span>Checks</span>
        </li>
        <li className={game.build && !pending ? "is-done" : ""}>
          <span className="studio-step-num glint-num">3</span>
          <span>Preview</span>
        </li>
        <li className={game.rightsConfirmed ? "is-done" : game.build && !pending ? "is-current" : ""}>
          <span className="studio-step-num glint-num">4</span>
          <span>Offer</span>
        </li>
        <li
          className={
            game.state === "published"
              ? "is-done"
              : game.build && !pending && game.rightsConfirmed
                ? "is-current"
                : ""
          }
        >
          <span className="studio-step-num glint-num">5</span>
          <span>Release</span>
        </li>
      </ol>

      <section className="glint-studio-compare" aria-label="Live public build compared with private draft">
        <div className="glint-compare-card">
          <div className="glint-compare-head">
            <h2>Live public build</h2>
            {game.state === "published" ? (
              <VisibilityPill state="published" />
            ) : (
              <span className="glint-neutral-pill">Not live</span>
            )}
          </div>
          {game.state === "published" && game.build ? (
            <>
              <p className="glint-num">
                <strong>Build {game.revision}</strong> · {sizeLabel(game.build.size)} ·{" "}
                {game.build.fileCount.toLocaleString("en-US")} files
              </p>
              <p className="glint-muted">
                Public at <Link to={glintPath(`/games/${game.slug}`)}>/games/{game.slug}</Link>
              </p>
            </>
          ) : (
            <p className="glint-muted">Not published yet. Upload a build and save game details before publishing.</p>
          )}
        </div>

        <div className="glint-compare-card">
          <div className="glint-compare-head">
            <h2>Private draft</h2>
            <VisibilityPill state="draft" />
          </div>
          {value.uploads.pendingBuild ? (
            <>
              <p>
                <strong className="glint-mono">{value.uploads.pendingBuild.name}</strong> ·{" "}
                <span className="glint-num">{sizeLabel(value.uploads.pendingBuild.size)}</span>
              </p>
              {value.uploads.pendingBuild.state === "uploading" ? (
                <p className="glint-form-error" role="alert">
                  {value.uploads.pendingBuild.validationError ||
                    "Upload did not finish. Upload the ZIP again in Build & X-Ray below."}
                </p>
              ) : working(value.uploads.pendingBuild) ? (
                <p className="glint-muted">
                  {value.uploads.pendingBuild.processing?.detail || "Inspection running"}
                </p>
              ) : (
                <p className="glint-form-error" role="alert">
                  {value.uploads.pendingBuild.validationError ||
                    `Build stopped: ${value.uploads.pendingBuild.state.replace(/_/g, " ")}`}
                </p>
              )}
            </>
          ) : game.build ? (
            <>
              <p className="glint-num">
                <strong>Build {game.revision}</strong> · {sizeLabel(game.build.size)} · updated{" "}
                {new Date(game.build.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
              </p>
              <p className="glint-muted">Preview mode does not use free hours, allow purchases, or record analytics.</p>
            </>
          ) : (
            <p className="glint-muted">No draft build uploaded yet. Upload a ZIP file in Build &amp; X-Ray below.</p>
          )}
          {game.build && (
            <div className="glint-actions">
              <Link className="glint-link-button" to={previewHref}>
                Open private preview
              </Link>
            </div>
          )}
        </div>
      </section>

      {publishError && (
        <p className="glint-form-error" role="alert">
          {publishError}
        </p>
      )}
      {error && (
        <p className="glint-form-error" role="alert">
          Live status refresh paused: {error}
        </p>
      )}

      <div className="studio-sections studio-tabs" role="tablist" aria-label="Game studio sections">
        {STUDIO_TABS.map(tab => {
          const isActive = activeTab === tab.id;
          const showDot =
            (tab.id === "listing" && (ratingAttention || editor.dirty)) ||
            (tab.id === "build" && pending);
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`studio-tab-${tab.id}`}
              aria-selected={isActive}
              aria-controls={`studio-panel-${tab.id}`}
              className={`studio-tab${isActive ? " is-active" : ""}`}
              onClick={() => selectTab(tab.id)}
            >
              <span>{tab.label}</span>
              {showDot && <span className="studio-tab-dot" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      <div
        id={`studio-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`studio-tab-${activeTab}`}
        className="studio-tab-panel"
      >
        {activeTab === "build" && (
          <div className="studio-entries">
            <Section title="Build & X-Ray" id="build">
              <UploadSlot studio={value} slot="build" onChange={onRetry} onOpenRating={() => selectTab("listing")} />
            </Section>
            {paid && (
              <Section title="Demo build" id="demo">
                <UploadSlot studio={value} slot="demo" onChange={onRetry} onOpenRating={() => selectTab("listing")} />
              </Section>
            )}
            <Section title="Human Playtesting" id="playtest">
              <p className="glint-muted">
                Send a draft or live build to Testing Suite for playtest reports.
              </p>
              <div className="glint-actions">
                <a
                  className="glint-button glint-button-accent"
                  href={foundryUrl(`/testing/new?glintGameId=${encodeURIComponent(game.id)}`)}
                >
                  Request Playtesters
                </a>
                {game.build && (
                  <Link className="glint-button" to={previewHref}>
                    Open private preview
                  </Link>
                )}
              </div>
            </Section>
          </div>
        )}

        {activeTab === "listing" && (
          <div className="studio-entries">
            <StoreDetailsTab studio={value} editor={editor} showSaveBar={false} />
            <PricingPayoutsTab studio={value} editor={editor} onSaved={onSaved} onRefresh={onRetry} showSaveBar={false} />
            <RatingAiTab studio={value} editor={editor} onSaved={onSaved} showSaveBar={false} />
          </div>
        )}

        {activeTab === "sdk" && (
          <div className="studio-entries">
            <StudioSdkInspector games={[game]} initialGameId={game.id} compact />
            <Analytics gameId={game.id} />
            <StudioTelemetry gameId={game.id} />
            <StudioAchievements gameId={game.id} />
            <StudioLeaderboards gameId={game.id} />
            <GameDocuments gameId={game.id} initialStudio={value} onSaved={onSaved} embedded />
          </div>
        )}
      </div>

      <StudioSaveBar
        editor={editor}
        publishControls={
          game.state === "published" ? (
            <button
              type="button"
              className="glint-button glint-button-large"
              disabled={busy}
              onClick={() =>
                void act(() => studioApi.unpublish(game.id), "Unpublished.", () =>
                  setJustPublished(false)
                )
              }
            >
              Unpublish
            </button>
          ) : (
            <button
              type="button"
              className="glint-button glint-button-large"
              disabled={busy || game.state === "hidden"}
              onClick={() => setReviewOpen(true)}
            >
              Publish
            </button>
          )
        }
      />

      {reviewOpen && (
        <PublishReviewModal
          game={game}
          ratingDue={value.ratingDue.length > 0}
          busy={busy}
          onConfirm={() =>
            void act(() => studioApi.publish(game.id), "Published on Glint.", () => {
              setJustPublished(true);
              window.scrollTo?.({ top: 0, behavior: "smooth" });
            })
          }
          onOpenRating={() => {
            setReviewOpen(false);
            selectTab("listing");
          }}
          onClose={() => setReviewOpen(false)}
        />
      )}
    </div>
  );
}

/** One game's sheet: release sequence, live vs draft compare, and five focused tabs with one shared save model. */
export function StudioGamePage() {
  const { id = "" } = useParams();
  const { account } = useApp();
  const studio = useGlintResource(
    () => (account ? studioApi.game(id) : Promise.reject(new ServiceError("PERMISSION", "Sign in to open this Studio page."))),
    [id, account?.email],
  );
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

  if (studio.loading && !value) return <GlintLoader label="Loading Studio page…" />;

  if (!value) {
    const unauthorized =
      !account ||
      studio.code === "PERMISSION" ||
      studio.code === "NOT_FOUND" ||
      /unauthorized|forbidden|not found|access|permission/i.test(studio.error || "");
    if (unauthorized) {
      return <StudioUnauthorized />;
    }
    return <GlintError message={studio.error || "This Studio page couldn't load."} retry={studio.retry} />;
  }

  return <StudioGameWorkspace key={value.game.id} value={value} error={studio.error} onSaved={studio.set} onRetry={studio.retry} />;
}
