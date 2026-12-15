import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createEpisodicSeries } from "../api";

interface CreateSeriesFormProps {
  onError: (message: string | null) => void;
}

export function CreateSeriesForm({ onError }: CreateSeriesFormProps) {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: "",
    tagline: "",
    description: "",
    genre: "",
    releaseSchedule: "",
    typicalLengthMinutes: "",
    accentColor: "#fcc800",
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    onError(null);
    try {
      const res = await createEpisodicSeries({
        title: form.title,
        tagline: form.tagline,
        description: form.description,
        genre: form.genre,
        releaseSchedule: form.releaseSchedule,
        typicalLengthMinutes: Number(form.typicalLengthMinutes) || 30,
        accentColor: form.accentColor,
      });
      navigate(`/series/${encodeURIComponent(res.series.slug)}`);
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : "Could not create series.");
    }
  }

  return (
    <form className="cp-card cp-card-accent we-create-form" onSubmit={handleCreate}>
      <h2 className="cp-display cp-display-md" style={{ marginBottom: 12 }}>
        Create an Episodic Game Series
      </h2>
      <div className="cp-form-grid">
        <div className="cp-field">
          <label className="cp-label">Series title</label>
          <input
            className="cp-input"
            required
            placeholder="Enter series title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Genre</label>
          <input
            className="cp-input"
            required
            placeholder="e.g. Mystery, RPG, Sci-Fi"
            value={form.genre}
            onChange={(e) => setForm({ ...form, genre: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Weekly drop schedule</label>
          <input
            className="cp-input"
            required
            placeholder="e.g. Fridays, 6:00 PM EST"
            value={form.releaseSchedule}
            onChange={(e) => setForm({ ...form, releaseSchedule: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Typical episode length (min)</label>
          <input
            className="cp-input"
            type="number"
            min={5}
            max={180}
            placeholder="5 to 180"
            value={form.typicalLengthMinutes}
            onChange={(e) => setForm({ ...form, typicalLengthMinutes: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Show accent color</label>
          <input
            className="cp-input"
            type="color"
            value={form.accentColor}
            onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
          />
        </div>
      </div>
      <div className="cp-field">
        <label className="cp-label">Tagline</label>
        <input
          className="cp-input"
          required
          placeholder="Enter a short one-line hook"
          value={form.tagline}
          onChange={(e) => setForm({ ...form, tagline: e.target.value })}
        />
      </div>
      <div className="cp-field">
        <label className="cp-label">Premise</label>
        <textarea
          className="cp-textarea"
          required
          placeholder="Describe the ongoing story and what players come back for every week."
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </div>
      <button type="submit" className="cp-btn cp-btn-primary">
        Create series
      </button>
    </form>
  );
}
