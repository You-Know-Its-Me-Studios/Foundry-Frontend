import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Link } from "../../components/ApplicationNavigation";
import {
  AI_STACK_OPTIONS,
  ART_TOOL_OPTIONS,
  ENGINE_OPTIONS,
  resolveSelectWithOther,
  SelectWithOtherField,
} from "../CreatorToolSelect";
import { createCreatorStream } from "../api";

export interface CreateStreamFormProps {
  onError: (message: string | null) => void;
}

export function CreateStreamForm({ onError }: CreateStreamFormProps) {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: "",
    projectTitle: "",
    description: "",
    engine: "",
    engineOther: "",
    aiTool: "",
    aiToolOther: "",
    artTool: "",
    artToolOther: "",
    dayDurationHours: "",
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    onError(null);
    const resolvedEngine = resolveSelectWithOther(form.engine, form.engineOther);
    const resolvedAiTool = resolveSelectWithOther(form.aiTool, form.aiToolOther);
    const resolvedArtTool = resolveSelectWithOther(form.artTool, form.artToolOther);
    if (!resolvedEngine) {
      onError("Select or enter an engine.");
      return;
    }
    setSubmitting(true);
    try {
      const hours = form.dayDurationHours.trim() ? Number(form.dayDurationHours) : undefined;
      const res = await createCreatorStream({
        title: form.title,
        projectTitle: form.projectTitle,
        description: form.description,
        engine: resolvedEngine,
        aiTool: resolvedAiTool === "None" ? "" : resolvedAiTool,
        artTool: resolvedArtTool === "None" ? "" : resolvedArtTool,
        ...(hours ? { dayDurationHours: hours } : {}),
      });
      navigate(`/live/${encodeURIComponent(res.stream.slug)}`);
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : "Could not start stream.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="cp-card cp-card-accent" onSubmit={handleCreate}>
      <h2 className="cp-display cp-display-md" style={{ marginBottom: 12 }}>
        Launch a Code with Me Stream
      </h2>
      <div className="cp-form-grid">
        <div className="cp-field">
          <label className="cp-label">Stream headline</label>
          <input
            className="cp-input"
            required
            placeholder="Enter a stream title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
        </div>
        <div className="cp-field">
          <label className="cp-label">Game / project being built</label>
          <input
            className="cp-input"
            required
            placeholder="Enter your game or project name"
            value={form.projectTitle}
            onChange={(e) => setForm({ ...form, projectTitle: e.target.value })}
          />
        </div>
        <SelectWithOtherField
          label="Engine"
          required
          value={form.engine}
          otherValue={form.engineOther}
          options={ENGINE_OPTIONS}
          placeholder="Select an engine"
          otherPlaceholder="Enter engine name"
          onChange={(value) => setForm({ ...form, engine: value })}
          onOtherChange={(value) => setForm({ ...form, engineOther: value })}
        />
        <SelectWithOtherField
          label="AI stack (optional)"
          value={form.aiTool}
          otherValue={form.aiToolOther}
          options={AI_STACK_OPTIONS}
          placeholder="No AI (optional, change anytime)"
          otherPlaceholder="Enter AI tool or stack"
          onChange={(value) => setForm({ ...form, aiTool: value })}
          onOtherChange={(value) => setForm({ ...form, aiToolOther: value })}
        />
        <SelectWithOtherField
          label="Art / audio tool (optional)"
          value={form.artTool}
          otherValue={form.artToolOther}
          options={ART_TOOL_OPTIONS}
          placeholder="Select art or audio tool"
          otherPlaceholder="Enter art or audio tool"
          onChange={(value) => setForm({ ...form, artTool: value })}
          onOtherChange={(value) => setForm({ ...form, artToolOther: value })}
        />
        <div className="cp-field">
          <label className="cp-label">Build-day length (hours)</label>
          <input
            className="cp-input"
            type="number"
            min={1}
            max={24}
            placeholder="1 to 24"
            value={form.dayDurationHours}
            onChange={(e) => setForm({ ...form, dayDurationHours: e.target.value })}
          />
        </div>
      </div>
      <div className="cp-field">
        <label className="cp-label">What are you building today?</label>
        <textarea
          className="cp-textarea"
          required
          placeholder="Briefly describe what you are building during this stream."
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </div>
      <div className="cp-row">
        <button type="submit" className="cp-btn cp-btn-primary" disabled={submitting}>
          {submitting ? "Opening room…" : "Open stream room"}
        </button>
        <Link to="/workspace/channel" className="cp-btn">
          OBS Stream Key Setup
        </Link>
      </div>
    </form>
  );
}
