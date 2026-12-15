import React from "react";
import type { EpisodicEpisode, EpisodicSeriesDetail, EpisodicTheory } from "../api";
import type { VerdictFilter } from "./helpers";
import type { TheoryFormState, VerdictDraftState } from "./useSeriesDetail";

interface SeriesTheoryBoardProps {
  detail: EpisodicSeriesDetail;
  viewerProfileId: string | null | undefined;
  shieldEnabled: boolean;
  setRevealSpoilers: React.Dispatch<React.SetStateAction<boolean>>;
  verdictFilter: VerdictFilter;
  setVerdictFilter: (filter: VerdictFilter) => void;
  theoryCounts: { all: number; holding: number; confirmed: number; sunk: number };
  showTheoryComposer: boolean;
  setShowTheoryComposer: React.Dispatch<React.SetStateAction<boolean>>;
  theoryForm: TheoryFormState;
  setTheoryForm: React.Dispatch<React.SetStateAction<TheoryFormState>>;
  airedEpisodesAll: EpisodicEpisode[];
  editingVerdictId: string | null;
  setEditingVerdictId: (id: string | null) => void;
  verdictDraft: VerdictDraftState;
  setVerdictDraft: React.Dispatch<React.SetStateAction<VerdictDraftState>>;
  onToggleEvidenceEp: (epNum: number) => void;
  onPostTheory: (e: React.FormEvent) => void;
  onTheoryVote: (theoryId: string) => void;
  onOpenVerdictEditor: (t: EpisodicTheory) => void;
  onSaveVerdict: (e: React.FormEvent, theoryId: string) => void;
}

export function SeriesTheoryBoard({
  detail,
  viewerProfileId,
  shieldEnabled,
  setRevealSpoilers,
  verdictFilter,
  setVerdictFilter,
  theoryCounts,
  showTheoryComposer,
  setShowTheoryComposer,
  theoryForm,
  setTheoryForm,
  airedEpisodesAll,
  editingVerdictId,
  setEditingVerdictId,
  verdictDraft,
  setVerdictDraft,
  onToggleEvidenceEp,
  onPostTheory,
  onTheoryVote,
  onOpenVerdictEditor,
  onSaveVerdict,
}: SeriesTheoryBoardProps) {
  return (
    <section className="we-theories-col" aria-label="Theory Board">
      <div className="we-theories-head">
        <div className="we-theories-head-title">
          <h2>Theory Board</h2>
          <span className="we-dir-count">
            {theoryCounts.all} {theoryCounts.all === 1 ? "theory" : "theories"}
          </span>
        </div>
        {viewerProfileId && (
          <button
            type="button"
            className="cp-btn cp-btn-primary cp-btn-sm"
            onClick={() => setShowTheoryComposer((v) => !v)}
          >
            {showTheoryComposer ? "Cancel" : "+ Submit a theory"}
          </button>
        )}
      </div>

      {/* Spoiler Shield Bar */}
      <div className="we-shield-bar">
        <div className="we-shield-copy">
          <span className="we-shield-title">
            Spoiler Shield: <strong>{shieldEnabled ? "On" : "Off"}</strong>
          </span>
          <span className="we-shield-meta">
            {detail.isCreator
              ? "Creator view · all theories visible"
              : shieldEnabled
                ? `Shielding past Ep ${detail.spoilerShield.throughEpisode} · ${detail.spoilerShield.hiddenCount} hidden`
                : "Showing all episodes"}
          </span>
        </div>
        {!detail.isCreator && (
          <button
            type="button"
            role="switch"
            aria-checked={shieldEnabled}
            aria-label="Toggle Spoiler Shield"
            className="cp-switch"
            onClick={() => setRevealSpoilers((v) => !v)}
          >
            <span className="cp-switch-track">
              <span className="cp-switch-thumb" />
            </span>
            <span>{shieldEnabled ? "On" : "Off"}</span>
          </button>
        )}
      </div>

      {/* Collapsible Theory Composer */}
      {showTheoryComposer && viewerProfileId && (
        <form className="cp-card cp-card-accent we-theory-composer" onSubmit={onPostTheory}>
          <div className="cp-field">
            <label className="cp-label">Headline</label>
            <input
              className="cp-input"
              required
              placeholder="What do you think happened?"
              value={theoryForm.title}
              onChange={(e) => setTheoryForm({ ...theoryForm, title: e.target.value })}
            />
          </div>
          <div className="cp-field">
            <label className="cp-label">Evidence &amp; theory</label>
            <textarea
              className="cp-textarea"
              required
              placeholder="Cite clues from the episodes you played…"
              value={theoryForm.body}
              onChange={(e) => setTheoryForm({ ...theoryForm, body: e.target.value })}
            />
          </div>
          {airedEpisodesAll.length > 0 && (
            <div className="cp-field">
              <label className="cp-label">Evidence episodes</label>
              <div className="we-evidence-picker">
                {airedEpisodesAll.map((ep) => {
                  const picked = theoryForm.evidenceEpisodes.includes(ep.episodeNumber);
                  return (
                    <button
                      key={ep.id}
                      type="button"
                      className={`we-evidence-chip ${picked ? "is-picked" : ""}`}
                      onClick={() => onToggleEvidenceEp(ep.episodeNumber)}
                    >
                      E{String(ep.episodeNumber).padStart(2, "0")}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="cp-row-between">
            <label className="cp-row" style={{ fontSize: 12.5 }}>
              <span className="cp-muted">Spoilers through Ep</span>
              <input
                className="cp-input"
                style={{ width: 64, padding: "5px 8px" }}
                type="number"
                min={1}
                max={100}
                value={theoryForm.spoilerThroughEpisode}
                onChange={(e) => setTheoryForm({ ...theoryForm, spoilerThroughEpisode: e.target.value })}
              />
            </label>
            <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
              Post theory
            </button>
          </div>
        </form>
      )}

      {/* Verdict Filter Tabs */}
      <div className="we-verdict-tabs" role="tablist" aria-label="Filter theories by verdict">
        {(
          [
            ["all", "All", theoryCounts.all],
            ["holding", "Holding", theoryCounts.holding],
            ["confirmed", "Confirmed", theoryCounts.confirmed],
            ["sunk", "Sunk", theoryCounts.sunk],
          ] as const
        ).map(([tab, label, count]) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={verdictFilter === tab}
            className={`we-verdict-tab ${verdictFilter === tab ? "is-active" : ""}`}
            onClick={() => setVerdictFilter(tab)}
          >
            <span>{label}</span>
            <span className="we-verdict-count">{count}</span>
          </button>
        ))}
      </div>

      {/* Theory Cards Grid */}
      {detail.theories.length > 0 ? (
        <div className="we-theory-grid">
          {detail.theories.map((t) => (
            <article key={t.id} className="we-theory-card">
              <div className="we-theory-top">
                <span className={`we-verdict-badge is-${t.verdict}`}>
                  {t.verdict === "confirmed"
                    ? "✓ CONFIRMED"
                    : t.verdict === "sunk"
                      ? "↓ SUNK"
                      : "· HOLDING"}
                </span>
                <span className="we-theory-ep">THROUGH EP {t.spoilerThroughEpisode}</span>
              </div>

              <h3 className="we-theory-title">{t.title}</h3>
              <p className="we-theory-body">{t.body}</p>

              {t.evidenceEpisodes.length > 0 && (
                <div className="we-evidence-row">
                  <span className="we-evidence-label">EVIDENCE</span>
                  {t.evidenceEpisodes.map((epNum) => (
                    <span key={epNum} className="we-evidence-tag">
                      E{String(epNum).padStart(2, "0")}
                    </span>
                  ))}
                </div>
              )}

              {t.creatorReply && (
                <div className="we-creator-reply">
                  <div className="we-creator-reply-head">
                    <strong>@{detail.creator.handle}</strong>
                    <span className="we-creator-badge">CREATOR</span>
                  </div>
                  <p>&ldquo;{t.creatorReply}&rdquo;</p>
                </div>
              )}

              {detail.isCreator && editingVerdictId === t.id && (
                <form className="we-verdict-editor" onSubmit={(e) => onSaveVerdict(e, t.id)}>
                  <div className="we-verdict-editor-choices">
                    {(["holding", "confirmed", "sunk"] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        className={`cp-btn cp-btn-sm ${verdictDraft.verdict === v ? "cp-btn-primary" : ""}`}
                        onClick={() => setVerdictDraft((prev) => ({ ...prev, verdict: v }))}
                      >
                        {v[0]!.toUpperCase() + v.slice(1)}
                      </button>
                    ))}
                  </div>
                  <input
                    className="cp-input"
                    placeholder="Optional creator note (shown on the card)"
                    value={verdictDraft.creatorReply}
                    onChange={(e) => setVerdictDraft((prev) => ({ ...prev, creatorReply: e.target.value }))}
                  />
                  <div className="cp-row">
                    <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
                      Save verdict
                    </button>
                    <button
                      type="button"
                      className="cp-btn cp-btn-sm"
                      onClick={() => setEditingVerdictId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="we-theory-foot">
                <div className="we-theory-foot-left">
                  <button
                    type="button"
                    className={`we-upvote-btn ${t.viewerVoted ? "is-voted" : ""}`}
                    onClick={() => onTheoryVote(t.id)}
                    disabled={!viewerProfileId}
                  >
                    <span aria-hidden="true">▲</span>
                    <span>{t.voteCount.toLocaleString("en-US")}</span>
                  </button>
                  <span className="we-theory-author">@{t.authorHandle}</span>
                </div>

                {detail.isCreator && (
                  <button
                    type="button"
                    className="cp-btn cp-btn-sm cp-btn-ghost"
                    onClick={() => onOpenVerdictEditor(t)}
                  >
                    {editingVerdictId === t.id ? "Close" : "Verdict"}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : detail.spoilerShield.hiddenCount === 0 ? (
        <div className="we-empty-card">
          {verdictFilter === "all"
            ? "No theories submitted yet."
            : `No ${verdictFilter} theories visible yet.`}
        </div>
      ) : null}

      {/* Shielded Theories Banner */}
      {detail.spoilerShield.hiddenCount > 0 && (
        <div className="we-shield-notice">
          <div className="we-shield-notice-copy">
            <strong>
              {detail.spoilerShield.hiddenCount}{" "}
              {detail.spoilerShield.hiddenCount === 1 ? "theory" : "theories"} past Ep{" "}
              {detail.spoilerShield.throughEpisode}{" "}
              {detail.spoilerShield.hiddenCount === 1 ? "is" : "are"} shielded
            </strong>
            <span>
              Tagged past your progress. Mark the episode played to unlock it, or reveal now.
            </span>
          </div>
          <button
            type="button"
            className="cp-btn cp-btn-sm"
            onClick={() => setRevealSpoilers(true)}
          >
            Reveal anyway
          </button>
        </div>
      )}
    </section>
  );
}
