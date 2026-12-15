import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AI_STACK_OPTIONS,
  ENGINE_OPTIONS,
  resolveSelectWithOther,
  SelectWithOtherField,
} from "../CreatorToolSelect";
import { createShowdown } from "../api";
import {
  emptyBuilderDraft,
  handleFromName,
  STATION_ACCENTS,
  type BuilderDraft,
} from "./helpers";

interface CreateShowdownFormProps {
  onError: (message: string | null) => void;
}

export function CreateShowdownForm({ onError }: CreateShowdownFormProps) {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    number: "",
    theme: "",
    subtitle: "",
    durationMinutes: "",
    launchMode: "scheduled" as "scheduled" | "live",
  });
  const [stations, setStations] = useState<BuilderDraft[]>([emptyBuilderDraft(), emptyBuilderDraft()]);

  function updateStation(index: number, patch: Partial<BuilderDraft>) {
    setStations((prev) => prev.map((st, idx) => (idx === index ? { ...st, ...patch } : st)));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    onError(null);
    const builders = [];
    for (let i = 0; i < stations.length; i += 1) {
      const st = stations[i];
      const engine = resolveSelectWithOther(st.engine, st.engineOther);
      const ai = resolveSelectWithOther(st.ai, st.aiOther);
      if (!engine) {
        onError(`Select or enter an engine for Station 0${i + 1}.`);
        return;
      }
      const cleanHandle = st.handle.replace(/^@/, "").trim();
      builders.push({
        slot: (i + 1) as 1 | 2 | 3 | 4,
        name: st.name,
        handle: cleanHandle || handleFromName(st.name, `station-${i + 1}`),
        gameTitle: "TBD",
        gamePitch: form.subtitle.trim() || form.theme.trim(),
        engine,
        aiStack: ai && ai !== "None" ? [ai] : [],
        accentColor: STATION_ACCENTS[i] ?? "#fcc800",
      });
    }
    try {
      const res = await createShowdown({
        number: Number(form.number) || 1,
        theme: form.theme,
        subtitle: form.subtitle,
        durationMinutes: Number(form.durationMinutes) || 90,
        status: form.launchMode,
        builders,
        twists: [
          {
            minuteMark: 60,
            title: "Curveball 1",
            options: [
              { title: "Reverse it", description: "Flip the core mechanic backwards." },
              { title: "One button", description: "Playable with a single key." },
              { title: "Two-color palette", description: "Restrict the entire game to two colors." },
            ],
          },
          {
            minuteMark: 30,
            title: "Curveball 2",
            options: [
              { title: "Add a boss", description: "Ship a surprise boss encounter." },
              { title: "Flash freeze", description: "Add a time-stop mechanic." },
            ],
          },
        ],
      });
      navigate(`/showdowns/${encodeURIComponent(res.showdown.slug)}`);
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : "Could not create showdown.");
    }
  }

  return (
    <form className="cp-card cp-card-accent" onSubmit={handleCreate}>
      <h2 className="cp-display cp-display-md" style={{ marginBottom: 12 }}>
        Start a Live Build Showdown
      </h2>
      <div className="cp-form-grid">
        <div className="cp-field">
          <label className="cp-label">Theme headline</label>
          <input
            className="cp-input"
            required
            placeholder="Enter the match theme"
            value={form.theme}
            onChange={(e) => setForm({ ...form, theme: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Match duration (minutes)</label>
          <input
            className="cp-input"
            type="number"
            min={15}
            max={360}
            placeholder="e.g. 90"
            value={form.durationMinutes}
            onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Showdown #</label>
          <input
            className="cp-input"
            type="number"
            min={1}
            placeholder="e.g. 1"
            value={form.number}
            onChange={(e) => setForm({ ...form, number: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Match summary</label>
          <input
            className="cp-input"
            required
            placeholder="Short description of the theme or constraint"
            value={form.subtitle}
            onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Start mode</label>
          <select
            className="cp-select"
            value={form.launchMode}
            onChange={(e) =>
              setForm({ ...form, launchMode: e.target.value === "live" ? "live" : "scheduled" })
            }
          >
            <option value="scheduled">Pre-match lobby (allow invites &amp; open-slot applications)</option>
            <option value="live">Start live immediately (locks roster right away)</option>
          </select>
        </div>
      </div>

      <div className="cp-stack-sm" style={{ marginTop: 12, marginBottom: 14 }}>
        <div className="cp-row-between">
          <span className="cp-kicker">CREATOR STATIONS ({stations.length} OF 4)</span>
          {stations.length < 4 && (
            <button
              type="button"
              className="cp-btn cp-btn-sm"
              onClick={() => setStations((prev) => [...prev, emptyBuilderDraft()])}
            >
              + Add station
            </button>
          )}
        </div>
        {stations.map((st, idx) => (
          <div key={idx} className="cp-card-recessed" style={{ padding: 12 }}>
            <div className="cp-row-between" style={{ marginBottom: 8 }}>
              <span className="cp-mono" style={{ fontSize: 12, fontWeight: 700 }}>
                STATION 0{idx + 1}
              </span>
              {stations.length > 1 && (
                <button
                  type="button"
                  className="cp-btn cp-btn-sm cp-btn-ghost"
                  onClick={() => setStations((prev) => prev.filter((_, i) => i !== idx))}
                >
                  Remove
                </button>
              )}
            </div>
            <div className="cp-form-grid">
              <div className="cp-field">
                <label className="cp-label">Creator name</label>
                <input
                  className="cp-input"
                  required
                  placeholder="Enter creator name"
                  value={st.name}
                  onChange={(e) => updateStation(idx, { name: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Foundry handle (sends Showdown invite)</label>
                <input
                  className="cp-input"
                  placeholder="@handle (optional)"
                  value={st.handle}
                  onChange={(e) => updateStation(idx, { handle: e.target.value })}
                />
              </div>
              <SelectWithOtherField
                label="Engine"
                required
                value={st.engine}
                otherValue={st.engineOther}
                options={ENGINE_OPTIONS}
                placeholder="Select an engine"
                otherPlaceholder="Enter engine name"
                onChange={(value) => updateStation(idx, { engine: value })}
                onOtherChange={(value) => updateStation(idx, { engineOther: value })}
              />
              <SelectWithOtherField
                label="AI stack (optional)"
                value={st.ai}
                otherValue={st.aiOther}
                options={AI_STACK_OPTIONS}
                placeholder="No AI (optional, change anytime)"
                otherPlaceholder="Enter AI tool or stack"
                onChange={(value) => updateStation(idx, { ai: value })}
                onOtherChange={(value) => updateStation(idx, { aiOther: value })}
              />
            </div>
          </div>
        ))}
      </div>
      <button type="submit" className="cp-btn cp-btn-primary">
        Open Showdown Arena
      </button>
    </form>
  );
}
