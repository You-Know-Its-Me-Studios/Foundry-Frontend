import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { GameController, X } from "@/components/icons";
import { useApp } from "../../app/state";
import { glintPath } from "../../domain/origins";
import { sizeLabel, studioApi, type GlintGame } from "../api";
import { GlintLoader } from "../brand";
import { GlintError, useGlintResource } from "../GlintPages";

/**
 * Promote-to-release bridge opened when a builder clicks "Promote to Glint Studio"
 * on a playable Alloy Workbench build iteration.
 */
export function StudioPromoteBanner({
  artifactId,
  versionId,
  games,
  onDismiss,
}: {
  artifactId: string;
  versionId: string;
  games: GlintGame[];
  onDismiss: () => void;
}) {
  const { toast } = useApp();
  const navigate = useNavigate();
  const source = useGlintResource(() => studioApi.alloyBuild(artifactId, versionId), [artifactId, versionId]);
  const summary = source.value;

  const [newTitle, setNewTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [targetGameId, setTargetGameId] = useState("");
  const [contentChanged, setContentChanged] = useState<"" | "yes" | "no">("");
  const [busy, setBusy] = useState<"create" | "existing" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!summary) return;
    setNewTitle(current => current || summary.title);
    setNotes(current => current || summary.notes || `Promoted from Alloy Workbench (Iteration ${summary.version}).`);
  }, [summary]);

  useEffect(() => {
    if (!targetGameId && games.length > 0) setTargetGameId(games[0].id);
  }, [games, targetGameId]);

  const selectedGame = games.find(item => item.id === targetGameId);
  const needsRatingAnswer = Boolean(selectedGame?.contentRating?.answeredAt && selectedGame?.build);

  const promoteToNew = async (event: FormEvent) => {
    event.preventDefault();
    if (!summary || newTitle.trim().length < 2) return;
    setBusy("create");
    setError("");
    try {
      const created = await studioApi.create(newTitle.trim());
      await studioApi.importAlloyBuild(created.game.id, {
        artifactId,
        versionId,
        slot: "build",
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      toast("Alloy build imported into a new Glint draft. Package X-Ray and compression are running now.");
      navigate(glintPath(`/studio/games/${created.game.id}`), { replace: true });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not promote this build right now. Try again.");
      setBusy(null);
    }
  };

  const promoteToExisting = async (event: FormEvent) => {
    event.preventDefault();
    if (!summary || !selectedGame) return;
    if (needsRatingAnswer && !contentChanged) {
      setError("Say whether this build changes content in a way that affects the rating before replacing the live build.");
      return;
    }
    setBusy("existing");
    setError("");
    try {
      await studioApi.importAlloyBuild(selectedGame.id, {
        artifactId,
        versionId,
        slot: "build",
        ...(needsRatingAnswer ? { contentChanged: contentChanged === "yes" } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      toast(`Alloy build imported into ${selectedGame.title}. Package X-Ray and compression are running now.`);
      navigate(glintPath(`/studio/games/${selectedGame.id}`), { replace: true });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not import into that game right now. Try again.");
      setBusy(null);
    }
  };

  return (
    <section className="studio-promote-banner" aria-labelledby="studio-promote-title">
      <div className="studio-promote-head">
        <div>
          <span className="glint-neutral-pill">
            <GameController size={14} aria-hidden="true" />
            Promote from Alloy Workbench
          </span>
          <h2 id="studio-promote-title">
            {summary ? `${summary.title} · Iteration ${summary.version}` : "Loading Alloy Workbench build…"}
          </h2>
          {summary && (
            <p className="glint-muted glint-num">
              <span className="glint-mono">{summary.fileName}</span> · {sizeLabel(summary.size)} ·{" "}
              {summary.fileCount.toLocaleString("en-US")} files · entry <span className="glint-mono">{summary.entry}</span>
            </p>
          )}
        </div>
        <button type="button" className="glint-icon-button" aria-label="Dismiss Alloy promotion" onClick={onDismiss}>
          <X size={18} />
        </button>
      </div>

      {source.loading && !summary ? (
        <GlintLoader label="Verifying Alloy Workbench build…" />
      ) : source.error || !summary ? (
        <GlintError message={source.error || "This Alloy build could not be loaded."} retry={source.retry} />
      ) : (
        <>
          <label className="glint-field">
            <span>Release notes for this build (optional)</span>
            <textarea
              value={notes}
              onChange={event => setNotes(event.target.value)}
              rows={2}
              maxLength={1500}
              placeholder="Shown under What's new once the build passes Package X-Ray."
            />
          </label>

          {error && (
            <p className="glint-form-error" role="alert">
              {error}
            </p>
          )}

          <div className="studio-promote-grid">
            <form className="studio-promote-card" onSubmit={promoteToNew}>
              <h3>Start a new Glint draft</h3>
              <p className="glint-muted">
                Creates a private draft game and runs this verified ZIP through Glint&apos;s security scan, Package X-Ray and
                Brotli-11 compression.
              </p>
              <label className="glint-field">
                <span>Game title</span>
                <input
                  value={newTitle}
                  onChange={event => setNewTitle(event.target.value)}
                  minLength={2}
                  maxLength={120}
                  required
                />
              </label>
              <button
                type="submit"
                className="glint-button glint-button-accent"
                disabled={busy !== null || newTitle.trim().length < 2}
              >
                {busy === "create" ? "Importing build…" : "Create draft & import build"}
              </button>
            </form>

            {games.length > 0 && (
              <form className="studio-promote-card" onSubmit={promoteToExisting}>
                <h3>Update an existing Glint game</h3>
                <p className="glint-muted">
                  Queues this Alloy iteration as a new build for an existing release. Players stay on the current live build until
                  checks finish.
                </p>
                <label className="glint-field">
                  <span>Target game</span>
                  <select
                    value={targetGameId}
                    onChange={event => {
                      setTargetGameId(event.target.value);
                      setContentChanged("");
                    }}
                  >
                    {games.map(game => (
                      <option key={game.id} value={game.id}>
                        {game.title} ({game.state === "published" ? "Public" : "Draft"})
                      </option>
                    ))}
                  </select>
                </label>
                {needsRatingAnswer && (
                  <fieldset className="glint-rating-check">
                    <legend>Did content change in a way that affects the rating?</legend>
                    <label className="glint-check">
                      <input
                        type="radio"
                        name="promote-rating-change"
                        checked={contentChanged === "no"}
                        onChange={() => setContentChanged("no")}
                      />
                      <span>No</span>
                    </label>
                    <label className="glint-check">
                      <input
                        type="radio"
                        name="promote-rating-change"
                        checked={contentChanged === "yes"}
                        onChange={() => setContentChanged("yes")}
                      />
                      <span>Yes, I&apos;ll update the rating answers</span>
                    </label>
                  </fieldset>
                )}
                <button
                  type="submit"
                  className="glint-button"
                  disabled={busy !== null || !selectedGame || (needsRatingAnswer && !contentChanged)}
                >
                  {busy === "existing" ? "Importing build…" : "Import into selected game"}
                </button>
              </form>
            )}
          </div>
        </>
      )}
    </section>
  );
}
