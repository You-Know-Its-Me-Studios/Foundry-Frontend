import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createCreatorSprint } from "../api";

interface CreateSprintFormProps {
  onError: (message: string | null) => void;
}

export function CreateSprintForm({ onError }: CreateSprintFormProps) {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: "",
    tagline: "",
    category: "",
    studioName: "",
    durationDays: "",
    goalDollars: "",
    deliverableSummary: "",
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    onError(null);
    const days = Number(form.durationDays) || 7;
    const now = new Date();
    const unlocksAt = new Date(now.getTime() + days * 86_400_000);
    try {
      const res = await createCreatorSprint({
        title: form.title,
        tagline: form.tagline,
        category: form.category,
        studioName: form.studioName,
        durationDays: days,
        goalCents: Math.max(0, Math.round((Number(form.goalDollars) || 0) * 100)),
        pledgeTiersCents: [0, 500, 1000, 2500],
        startsAt: now.toISOString(),
        unlocksAt: unlocksAt.toISOString(),
        deliverableSummary: form.deliverableSummary,
        milestones: [
          { title: "Core loop playable", targetDay: 2 },
          { title: "Backer-voted mechanic", targetDay: Math.max(3, Math.floor(days / 2) + 1) },
          { title: "Sound and polish pass", targetDay: Math.max(4, days - 1) },
          { title: "Finished build ships to backers", targetDay: days },
        ],
      });
      navigate(`/sprints/${encodeURIComponent(res.sprint.slug)}`);
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : "Could not create sprint.");
    }
  }

  return (
    <form className="cp-card cp-card-accent ms-create-form" onSubmit={handleCreate}>
      <h2 className="cp-display cp-display-md" style={{ marginBottom: 12 }}>
        Start a Micro-Sprint
      </h2>
      <div className="cp-form-grid">
        <div className="cp-field">
          <label className="cp-label">Title</label>
          <input
            className="cp-input"
            required
            placeholder="Enter sprint title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Category</label>
          <input
            className="cp-input"
            required
            placeholder="e.g. Game prototype, Tool, Asset pack"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Sprint length (days)</label>
          <input
            className="cp-input"
            type="number"
            min={3}
            max={30}
            placeholder="3 to 30"
            value={form.durationDays}
            onChange={(e) => setForm({ ...form, durationDays: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Funding goal (USD)</label>
          <input
            className="cp-input"
            type="number"
            min={0}
            placeholder="0 for free sprint"
            value={form.goalDollars}
            onChange={(e) => setForm({ ...form, goalDollars: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Studio label (optional)</label>
          <input
            className="cp-input"
            placeholder="Optional studio or team name"
            value={form.studioName}
            onChange={(e) => setForm({ ...form, studioName: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Deliverable</label>
          <input
            className="cp-input"
            required
            placeholder="What backers receive when the sprint finishes"
            value={form.deliverableSummary}
            onChange={(e) => setForm({ ...form, deliverableSummary: e.target.value })}
          />
        </div>
      </div>
      <div className="cp-field">
        <label className="cp-label">Pitch</label>
        <textarea
          className="cp-textarea"
          required
          placeholder="Describe what you plan to build during this sprint."
          value={form.tagline}
          onChange={(e) => setForm({ ...form, tagline: e.target.value })}
        />
      </div>
      <button type="submit" className="cp-btn cp-btn-primary">
        Launch micro-sprint
      </button>
    </form>
  );
}
