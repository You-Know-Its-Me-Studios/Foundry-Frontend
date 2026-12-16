import React from "react";
import type { PinnedItemKind, StudioStateResponse } from "../api";
import type { ChannelFormState } from "./useWorkspaceChannel";

interface ChannelSettingsTabProps {
  linkable: StudioStateResponse["linkable"];
  channelForm: ChannelFormState;
  setChannelForm: React.Dispatch<React.SetStateAction<ChannelFormState>>;
  savingChannel: boolean;
  onSaveChannel: (e: React.FormEvent) => void;
}

export function ChannelSettingsTab({
  linkable,
  channelForm,
  setChannelForm,
  savingChannel,
  onSaveChannel,
}: ChannelSettingsTabProps) {
  return (
    <form className="fv-studio-panel" onSubmit={onSaveChannel}>
      <h2 className="fv-h2">Channel Details</h2>
      <div className="fv-field">
        <label className="fv-label" htmlFor="fv-ch-title">Channel name</label>
        <input
          id="fv-ch-title"
          className="fv-input"
          required
          minLength={2}
          maxLength={80}
          value={channelForm.title}
          onChange={(e) => setChannelForm({ ...channelForm, title: e.target.value })}
        />
      </div>
      <div className="fv-field">
        <label className="fv-label" htmlFor="fv-ch-desc">Channel bio</label>
        <textarea
          id="fv-ch-desc"
          className="fv-textarea"
          maxLength={800}
          placeholder="Tell viewers what you build and stream."
          value={channelForm.description}
          onChange={(e) => setChannelForm({ ...channelForm, description: e.target.value })}
        />
      </div>

      <div className="fv-form-grid">
        <div className="fv-field">
          <label className="fv-label" htmlFor="fv-pin-kind">Pinned showcase item</label>
          <select
            id="fv-pin-kind"
            className="fv-select"
            value={channelForm.pinnedKind}
            onChange={(e) =>
              setChannelForm({
                ...channelForm,
                pinnedKind: e.target.value as PinnedItemKind | "",
                pinnedId: "",
              })
            }
          >
            <option value="">Nothing pinned</option>
            <option value="game">Glint Game</option>
            <option value="product">Marketplace Item</option>
            <option value="project">Project</option>
          </select>
        </div>

        {channelForm.pinnedKind && (
          <div className="fv-field">
            <label className="fv-label" htmlFor="fv-pin-item">Select item to pin</label>
            <select
              id="fv-pin-item"
              className="fv-select"
              value={channelForm.pinnedId}
              onChange={(e) => setChannelForm({ ...channelForm, pinnedId: e.target.value })}
            >
              <option value="">Choose one...</option>
              {channelForm.pinnedKind === "game" &&
                linkable.games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              {channelForm.pinnedKind === "product" &&
                linkable.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              {channelForm.pinnedKind === "project" &&
                linkable.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
            </select>
          </div>
        )}
      </div>

      <div className="fv-row">
        <button type="submit" className="fv-btn fv-btn-primary fv-save-btn" disabled={savingChannel}>
          {savingChannel ? "Saving..." : "Save channel settings"}
        </button>
      </div>
    </form>
  );
}
