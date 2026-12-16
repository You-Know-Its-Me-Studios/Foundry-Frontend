import React from "react";
import { Link } from "../../components/ApplicationNavigation";
import { AI_STACK_OPTIONS, SelectWithOtherField } from "../CreatorToolSelect";
import type { CreatorStreamDetail } from "../api";

export interface StreamHostControlsProps {
  detail: CreatorStreamDetail;
  shipSummary: string;
  onShipSummaryChange: (value: string) => void;
  hostAiTool: string;
  onHostAiToolChange: (value: string) => void;
  hostAiOther: string;
  onHostAiOtherChange: (value: string) => void;
  aiSaving: boolean;
  onShip: (e: React.FormEvent) => void;
  onClearActivePitch: () => void;
  onEndStream: () => void;
  onUpdateAiTool: (e: React.FormEvent) => void;
  onTurnOffAi: () => void;
}

export function StreamHostControls({
  detail,
  shipSummary,
  onShipSummaryChange,
  hostAiTool,
  onHostAiToolChange,
  hostAiOther,
  onHostAiOtherChange,
  aiSaving,
  onShip,
  onClearActivePitch,
  onEndStream,
  onUpdateAiTool,
  onTurnOffAi,
}: StreamHostControlsProps) {
  const { stream } = detail;

  return (
    <div className="cp-card cp-card-accent">
      <div className="cp-row-between" style={{ marginBottom: 12 }}>
        <h2 className="cp-display cp-display-md">Host Controls</h2>
        <div className="cp-row">
          <Link to="/workspace/channel" className="cp-btn cp-btn-sm">
            OBS Stream Key
          </Link>
          {stream.status !== "ended" && (
            <button type="button" className="cp-btn cp-btn-sm" onClick={onEndStream}>
              End stream
            </button>
          )}
        </div>
      </div>
      <form className="cp-form-grid" onSubmit={onShip}>
        <div className="cp-field">
          <label className="cp-label">Log shipped checkpoint into Built today</label>
          <input
            className="cp-input"
            value={shipSummary}
            onChange={(e) => onShipSummaryChange(e.target.value)}
            placeholder={
              detail.activePitch
                ? `Default: ${detail.activePitch.body}`
                : "Describe what you just shipped"
            }
          />
        </div>
        <div className="cp-field" style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
          <button type="submit" className="cp-btn cp-btn-primary">
            Mark shipped
          </button>
          {detail.activePitch && (
            <button
              type="button"
              className="cp-btn cp-btn-ghost"
              onClick={onClearActivePitch}
            >
              Clear active
            </button>
          )}
        </div>
      </form>
      {stream.status !== "ended" && (
        <form
          className="cp-form-grid"
          style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--cp-border)" }}
          onSubmit={onUpdateAiTool}
        >
          <SelectWithOtherField
            label="AI tools (optional, turn on or off anytime)"
            value={hostAiTool}
            otherValue={hostAiOther}
            options={AI_STACK_OPTIONS}
            placeholder="No AI"
            otherPlaceholder="Enter AI tool or stack"
            onChange={onHostAiToolChange}
            onOtherChange={onHostAiOtherChange}
          />
          <div className="cp-field" style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
            <button type="submit" className="cp-btn cp-btn-sm cp-btn-primary" disabled={aiSaving}>
              {aiSaving ? "Saving..." : "Update AI status"}
            </button>
            {stream.aiTool && (
              <button
                type="button"
                className="cp-btn cp-btn-sm cp-btn-ghost"
                disabled={aiSaving}
                onClick={onTurnOffAi}
              >
                Turn off AI
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
