import React from "react";
import type { SprintLogFormState, SprintVoteFormState } from "./useSprintDetail";

interface SprintCreatorDrawerProps {
  durationDays: number;
  logForm: SprintLogFormState;
  setLogForm: React.Dispatch<React.SetStateAction<SprintLogFormState>>;
  voteForm: SprintVoteFormState;
  setVoteForm: React.Dispatch<React.SetStateAction<SprintVoteFormState>>;
  deliverableUrlInput: string;
  setDeliverableUrlInput: (value: string) => void;
  onPostLog: (e: React.FormEvent) => void;
  onCreateVote: (e: React.FormEvent) => void;
  onUnlockBuild: (e: React.FormEvent) => void;
}

export function SprintCreatorDrawer({
  durationDays,
  logForm,
  setLogForm,
  voteForm,
  setVoteForm,
  deliverableUrlInput,
  setDeliverableUrlInput,
  onPostLog,
  onCreateVote,
  onUnlockBuild,
}: SprintCreatorDrawerProps) {
  return (
    <div className="ms-studio-grid">
      <form className="cp-card cp-card-accent" onSubmit={onPostLog}>
        <h3 className="cp-display cp-display-md" style={{ marginBottom: 10 }}>
          Post Daily Build Log
        </h3>
        <div className="cp-form-grid">
          <div className="cp-field">
            <label className="cp-label">Day #</label>
            <input
              className="cp-input"
              type="number"
              min={1}
              max={durationDays}
              value={logForm.dayNumber}
              onChange={(e) => setLogForm({ ...logForm, dayNumber: e.target.value })}
            />
          </div>
          <div className="cp-field">
            <label className="cp-label">Headline</label>
            <input
              className="cp-input"
              required
              placeholder="What changed today?"
              value={logForm.title}
              onChange={(e) => setLogForm({ ...logForm, title: e.target.value })}
            />
          </div>
        </div>
        <div className="cp-field">
          <label className="cp-label">Progress note</label>
          <textarea
            className="cp-textarea"
            required
            value={logForm.body}
            onChange={(e) => setLogForm({ ...logForm, body: e.target.value })}
          />
        </div>
        <div className="cp-form-grid">
          <div className="cp-field">
            <label className="cp-label">Milestone reached (optional)</label>
            <input
              className="cp-input"
              placeholder="Matches a milestone title"
              value={logForm.milestoneLabel}
              onChange={(e) => setLogForm({ ...logForm, milestoneLabel: e.target.value })}
            />
          </div>
          <div className="cp-field">
            <label className="cp-label">Capture image URL (optional)</label>
            <input
              className="cp-input"
              type="url"
              placeholder="https://..."
              value={logForm.captureImageUrl}
              onChange={(e) => setLogForm({ ...logForm, captureImageUrl: e.target.value })}
            />
          </div>
        </div>
        <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
          Publish daily log
        </button>
      </form>

      <div className="cp-stack">
        <form className="cp-card" onSubmit={onCreateVote}>
          <h3 className="cp-display cp-display-md" style={{ marginBottom: 10 }}>
            Open Today&apos;s Backer Vote
          </h3>
          <div className="cp-field">
            <label className="cp-label">Question</label>
            <input
              className="cp-input"
              required
              placeholder="What should get built tomorrow?"
              value={voteForm.question}
              onChange={(e) => setVoteForm({ ...voteForm, question: e.target.value })}
            />
          </div>
          <div className="cp-field">
            <label className="cp-label">Options (one per line as Title | Description)</label>
            <textarea
              className="cp-textarea"
              required
              value={voteForm.optionsText}
              onChange={(e) => setVoteForm({ ...voteForm, optionsText: e.target.value })}
            />
          </div>
          <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
            Open backer vote
          </button>
        </form>

        <form className="cp-card" onSubmit={onUnlockBuild}>
          <h3 className="cp-display cp-display-md" style={{ marginBottom: 8 }}>
            Release Finished Build
          </h3>
          <div className="cp-field">
            <label className="cp-label">Deliverable HTTPS URL</label>
            <input
              className="cp-input"
              type="url"
              required
              placeholder="https://..."
              value={deliverableUrlInput}
              onChange={(e) => setDeliverableUrlInput(e.target.value)}
            />
          </div>
          <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm">
            Release build to backers
          </button>
        </form>
      </div>
    </div>
  );
}
