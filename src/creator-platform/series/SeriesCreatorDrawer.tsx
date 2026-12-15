import React from "react";
import type { CreatorVideoItem } from "../../video/api";
import type { EpisodeFormState, PollFormState } from "./useSeriesDetail";

interface SeriesCreatorDrawerProps {
  epForm: EpisodeFormState;
  setEpForm: React.Dispatch<React.SetStateAction<EpisodeFormState>>;
  pollForm: PollFormState;
  setPollForm: React.Dispatch<React.SetStateAction<PollFormState>>;
  studioVideos: CreatorVideoItem[];
  onAddEpisode: (e: React.FormEvent) => void;
  onCreatePoll: (e: React.FormEvent) => void;
}

export function SeriesCreatorDrawer({
  epForm,
  setEpForm,
  pollForm,
  setPollForm,
  studioVideos,
  onAddEpisode,
  onCreatePoll,
}: SeriesCreatorDrawerProps) {
  return (
    <div className="cp-grid-2 we-studio-drawer">
      <form className="cp-card cp-card-accent" onSubmit={onAddEpisode}>
        <h2 className="cp-display cp-display-md" style={{ marginBottom: 10 }}>
          Add Episode
        </h2>
        <div className="cp-form-grid">
          <div className="cp-field">
            <label className="cp-label">Season</label>
            <input
              className="cp-input"
              type="number"
              min={1}
              value={epForm.seasonNumber}
              onChange={(e) => setEpForm({ ...epForm, seasonNumber: e.target.value })}
            />
          </div>
          <div className="cp-field">
            <label className="cp-label">Episode #</label>
            <input
              className="cp-input"
              type="number"
              min={1}
              value={epForm.episodeNumber}
              onChange={(e) => setEpForm({ ...epForm, episodeNumber: e.target.value })}
            />
          </div>
          <div className="cp-field">
            <label className="cp-label">Status</label>
            <select
              className="cp-select"
              value={epForm.status}
              onChange={(e) => setEpForm({ ...epForm, status: e.target.value as "aired" | "scheduled" })}
            >
              <option value="aired">Aired (live now)</option>
              <option value="scheduled">Scheduled (upcoming)</option>
            </select>
          </div>
          <div className="cp-field">
            <label className="cp-label">Air date/time</label>
            <input
              className="cp-input"
              type="datetime-local"
              value={epForm.airsAt}
              onChange={(e) => setEpForm({ ...epForm, airsAt: e.target.value })}
            />
          </div>
        </div>
        <div className="cp-field">
          <label className="cp-label">Episode title</label>
          <input
            className="cp-input"
            required
            value={epForm.title}
            onChange={(e) => setEpForm({ ...epForm, title: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Synopsis</label>
          <textarea
            className="cp-textarea"
            required
            value={epForm.synopsis}
            onChange={(e) => setEpForm({ ...epForm, synopsis: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Cliffhanger teaser (optional)</label>
          <input
            className="cp-input"
            value={epForm.cliffhangerTeaser}
            onChange={(e) => setEpForm({ ...epForm, cliffhangerTeaser: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Recap line (optional)</label>
          <input
            className="cp-input"
            value={epForm.recapSummary}
            onChange={(e) => setEpForm({ ...epForm, recapSummary: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Attach Foundry video / devlog (optional)</label>
          <select
            className="cp-select"
            value={epForm.videoId}
            onChange={(e) => setEpForm({ ...epForm, videoId: e.target.value })}
          >
            <option value="">No attached video</option>
            {studioVideos.map((v) => (
              <option key={v.id} value={v.id}>
                {v.title} ({v.status})
              </option>
            ))}
          </select>
        </div>
        <div className="cp-field">
          <label className="cp-row" style={{ cursor: "pointer", fontSize: 13 }}>
            <input
              type="checkbox"
              checked={epForm.withholdTitleUntilPreviousAirs}
              onChange={(e) => setEpForm({ ...epForm, withholdTitleUntilPreviousAirs: e.target.checked })}
            />
            Withhold episode title until the previous episode airs
          </label>
        </div>
        <button type="submit" className="cp-btn cp-btn-primary">
          Save episode
        </button>
      </form>

      <form className="cp-card" onSubmit={onCreatePoll}>
        <h2 className="cp-display cp-display-md" style={{ marginBottom: 10 }}>
          Open Cliffhanger Poll
        </h2>
        <div className="cp-field">
          <label className="cp-label">After Episode #</label>
          <input
            className="cp-input"
            type="number"
            min={1}
            value={pollForm.episodeNumber}
            onChange={(e) => setPollForm({ ...pollForm, episodeNumber: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Cliffhanger beat</label>
          <input
            className="cp-input"
            required
            placeholder="A light comes on in the lighthouse."
            value={pollForm.prompt}
            onChange={(e) => setPollForm({ ...pollForm, prompt: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Question</label>
          <input
            className="cp-input"
            required
            placeholder="Who lit it? Vote before Friday."
            value={pollForm.question}
            onChange={(e) => setPollForm({ ...pollForm, question: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Choices (comma separated)</label>
          <input
            className="cp-input"
            required
            placeholder="Option one, Option two, Option three"
            value={pollForm.options}
            onChange={(e) => setPollForm({ ...pollForm, options: e.target.value })}
          />
        </div>
        <button type="submit" className="cp-btn cp-btn-primary">
          Publish poll
        </button>
      </form>
    </div>
  );
}
