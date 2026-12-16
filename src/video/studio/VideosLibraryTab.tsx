import React from "react";
import { Link } from "../../components/ApplicationNavigation";
import {
  VIDEO_CATEGORY_OPTIONS,
  formatDuration,
  type CreatorVideoItem,
  type StudioStateResponse,
  type VideoAccessMode,
  type VideoCategory,
  type VideoVisibility,
} from "../api";
import { formatSupportDollars } from "../monetizationApi";
import type { VideoEditDraftState, VideoUploadFormState } from "./useStudioVideos";

interface VideosLibraryTabProps {
  state: StudioStateResponse;
  quota: StudioStateResponse["quota"];
  selectedFile: File | null;
  setSelectedFile: (file: File | null) => void;
  uploadForm: VideoUploadFormState;
  setUploadForm: React.Dispatch<React.SetStateAction<VideoUploadFormState>>;
  uploading: boolean;
  uploadPercent: number;
  onCancelUpload: () => void;
  onUpload: (e: React.FormEvent) => void;
  editingVideoId: string | null;
  setEditingVideoId: (id: string | null) => void;
  editDraft: VideoEditDraftState;
  setEditDraft: React.Dispatch<React.SetStateAction<VideoEditDraftState>>;
  onStartEditVideo: (v: CreatorVideoItem) => void;
  onSaveVideoEdit: (e: React.FormEvent, videoId: string) => void;
  onSyncVideo: (videoId: string) => void;
  onRequestDeleteVideo: (v: CreatorVideoItem) => void;
}

export function VideosLibraryTab({
  state,
  quota,
  selectedFile,
  setSelectedFile,
  uploadForm,
  setUploadForm,
  uploading,
  uploadPercent,
  onCancelUpload,
  onUpload,
  editingVideoId,
  setEditingVideoId,
  editDraft,
  setEditDraft,
  onStartEditVideo,
  onSaveVideoEdit,
  onSyncVideo,
  onRequestDeleteVideo,
}: VideosLibraryTabProps) {
  return (
    <div className="fv-studio-stack">
      <form className="fv-studio-panel" onSubmit={onUpload}>
        <div className="fv-studio-head">
          <h2 className="fv-h2">Upload a Video</h2>
          <span className="fv-mono fv-muted" style={{ fontSize: 12 }}>
            Up to {quota.maxUploadMinutes} min per video · Resumable direct upload
          </span>
        </div>

        <div className="fv-form-grid">
          <div className="fv-field">
            <label className="fv-label" htmlFor="fv-upload-file">Video file</label>
            <input
              id="fv-upload-file"
              type="file"
              accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.mkv"
              className="fv-input"
              disabled={uploading || !state.providerConfigured}
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setSelectedFile(file);
                if (file && !uploadForm.title.trim()) {
                  const base = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
                  setUploadForm((prev) => ({ ...prev, title: base.slice(0, 120) }));
                }
              }}
            />
          </div>
          <div className="fv-field">
            <label className="fv-label" htmlFor="fv-upload-title">Title</label>
            <input
              id="fv-upload-title"
              className="fv-input"
              required
              maxLength={120}
              placeholder="Video title"
              value={uploadForm.title}
              onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
            />
          </div>
          <div className="fv-field">
            <label className="fv-label" htmlFor="fv-upload-category">Category</label>
            <select
              id="fv-upload-category"
              className="fv-select"
              value={uploadForm.category}
              onChange={(e) => setUploadForm({ ...uploadForm, category: e.target.value as VideoCategory })}
            >
              {VIDEO_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="fv-field">
            <label className="fv-label" htmlFor="fv-upload-visibility">Visibility</label>
            <select
              id="fv-upload-visibility"
              className="fv-select"
              value={uploadForm.visibility}
              onChange={(e) => setUploadForm({ ...uploadForm, visibility: e.target.value as VideoVisibility })}
            >
              <option value="public">Public</option>
              <option value="unlisted">Unlisted (direct link)</option>
              <option value="private">Private (only you)</option>
            </select>
          </div>
          <div className="fv-field">
            <label className="fv-label" htmlFor="fv-upload-access">Viewer access</label>
            <select
              id="fv-upload-access"
              className="fv-select"
              value={uploadForm.accessMode}
              onChange={(e) =>
                setUploadForm({ ...uploadForm, accessMode: e.target.value as VideoAccessMode })
              }
            >
              <option value="free">Free for everyone</option>
              <option value="members">Channel Members only</option>
              <option value="ticket">Paid Ticket / Workshop ($3-$500)</option>
            </select>
          </div>
          {uploadForm.accessMode === "ticket" && (
            <div className="fv-field">
              <label className="fv-label" htmlFor="fv-upload-ticket-price">Ticket price (USD)</label>
              <input
                id="fv-upload-ticket-price"
                type="number"
                min={3}
                max={500}
                step="1"
                className="fv-input"
                value={uploadForm.ticketPriceDollars}
                onChange={(e) => setUploadForm({ ...uploadForm, ticketPriceDollars: e.target.value })}
              />
            </div>
          )}
        </div>

        {uploadForm.accessMode === "ticket" && (
          <label className="fv-checkbox-row">
            <input
              type="checkbox"
              checked={uploadForm.membersIncluded}
              onChange={(e) => setUploadForm({ ...uploadForm, membersIncluded: e.target.checked })}
            />
            <span>Include free for active Channel Members (requires Stripe payouts ready)</span>
          </label>
        )}

        <div className="fv-field">
          <label className="fv-label" htmlFor="fv-upload-desc">Description</label>
          <textarea
            id="fv-upload-desc"
            className="fv-textarea"
            maxLength={2000}
            placeholder="What are you showing in this video?"
            value={uploadForm.description}
            onChange={(e) => setUploadForm({ ...uploadForm, description: e.target.value })}
          />
        </div>

        <div className="fv-form-grid">
          <div className="fv-field">
            <label className="fv-label" htmlFor="fv-upload-tags">Tags (comma separated)</label>
            <input
              id="fv-upload-tags"
              className="fv-input"
              placeholder="godot, shader, devlog"
              value={uploadForm.tags}
              onChange={(e) => setUploadForm({ ...uploadForm, tags: e.target.value })}
            />
          </div>
          {state.linkable.games.length > 0 && (
            <div className="fv-field">
              <label className="fv-label" htmlFor="fv-upload-game">Link a Glint game (optional)</label>
              <select
                id="fv-upload-game"
                className="fv-select"
                value={uploadForm.linkedGameSlug}
                onChange={(e) => setUploadForm({ ...uploadForm, linkedGameSlug: e.target.value })}
              >
                <option value="">None</option>
                {state.linkable.games.map((g) => (
                  <option key={g.id} value={g.slug}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
          )}
          {state.linkable.products.length > 0 && (
            <div className="fv-field">
              <label className="fv-label" htmlFor="fv-upload-product">Link a Marketplace item (optional)</label>
              <select
                id="fv-upload-product"
                className="fv-select"
                value={uploadForm.linkedProductId}
                onChange={(e) => setUploadForm({ ...uploadForm, linkedProductId: e.target.value })}
              >
                <option value="">None</option>
                {state.linkable.products.map((p) => (
                  <option key={p.id} value={p.slug}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {uploading && (
          <div className="fv-stack-sm">
            <div className="fv-row-between">
              <span className="fv-mono" style={{ fontSize: 12 }}>Uploading... {uploadPercent}%</span>
              <button
                type="button"
                className="fv-btn fv-btn-sm fv-btn-danger"
                onClick={onCancelUpload}
              >
                Cancel
              </button>
            </div>
            <div className="fv-progress-track">
              <div className="fv-progress-bar" style={{ width: `${uploadPercent}%` }} />
            </div>
          </div>
        )}

        <div className="fv-row">
          <button
            type="submit"
            className="fv-btn fv-btn-primary"
            disabled={uploading || !selectedFile || !state.providerConfigured}
          >
            {uploading ? `Uploading (${uploadPercent}%)...` : "Upload video"}
          </button>
        </div>
      </form>

      <section className="fv-studio-panel">
        <h2 className="fv-h2">Your Videos</h2>
        {state.videos.length === 0 ? (
          <p className="fv-muted" style={{ margin: 0, fontSize: 13.5 }}>
            No videos uploaded yet.
          </p>
        ) : (
          <div className="fv-stack-sm">
            {state.videos.map((v) => (
              <div key={v.id} className="fv-video-table-row">
                <div className="fv-thumb" style={{ borderBottom: "none" }}>
                  {v.thumbnailUrl ? (
                    <img src={v.thumbnailUrl} alt={v.title} className="fv-thumb-img" loading="lazy" />
                  ) : (
                    <span className="fv-thumb-empty">{v.status}</span>
                  )}
                  {v.durationSeconds ? (
                    <span className="fv-thumb-duration">{formatDuration(v.durationSeconds)}</span>
                  ) : null}
                </div>

                {editingVideoId === v.id ? (
                  <form className="fv-stack-sm" onSubmit={(e) => onSaveVideoEdit(e, v.id)}>
                    <input
                      className="fv-input"
                      value={editDraft.title}
                      onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                      required
                    />
                    <textarea
                      className="fv-textarea"
                      value={editDraft.description}
                      onChange={(e) => setEditDraft({ ...editDraft, description: e.target.value })}
                    />
                    <div className="fv-row">
                      <select
                        className="fv-select"
                        style={{ width: "auto" }}
                        value={editDraft.visibility}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, visibility: e.target.value as VideoVisibility })
                        }
                      >
                        <option value="public">Public</option>
                        <option value="unlisted">Unlisted</option>
                        <option value="private">Private</option>
                      </select>
                      <select
                        className="fv-select"
                        style={{ width: "auto" }}
                        aria-label="Video access mode"
                        value={editDraft.accessMode}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, accessMode: e.target.value as VideoAccessMode })
                        }
                      >
                        <option value="free">Free</option>
                        <option value="members">Members Only</option>
                        <option value="ticket">Paid Ticket</option>
                      </select>
                      {editDraft.accessMode === "ticket" && (
                        <input
                          type="number"
                          min={3}
                          max={500}
                          step="1"
                          className="fv-input"
                          style={{ width: 96 }}
                          aria-label="Ticket price in USD"
                          value={editDraft.ticketPriceDollars}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, ticketPriceDollars: e.target.value })
                          }
                        />
                      )}
                      <button type="submit" className="fv-btn fv-btn-primary fv-btn-sm">Save</button>
                      <button
                        type="button"
                        className="fv-btn fv-btn-sm"
                        onClick={() => setEditingVideoId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                    {editDraft.accessMode === "ticket" && (
                      <label className="fv-checkbox-row">
                        <input
                          type="checkbox"
                          checked={editDraft.membersIncluded}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, membersIncluded: e.target.checked })
                          }
                        />
                        <span>Channel Members watch included</span>
                      </label>
                    )}
                  </form>
                ) : (
                  <div className="fv-stack-sm" style={{ gap: 4 }}>
                    <div className="fv-row">
                      <strong>{v.title}</strong>
                      <span className="fv-pill">{v.status}</span>
                      <span className="fv-pill">{v.visibility}</span>
                      {v.accessMode === "ticket" && v.ticketPriceCents ? (
                        <span className="fv-pill fv-pill-accent">
                          Ticket · {formatSupportDollars(v.ticketPriceCents)}
                        </span>
                      ) : v.accessMode === "members" ? (
                        <span className="fv-pill fv-pill-accent">Members Only</span>
                      ) : null}
                      {v.source === "stream_replay" && <span className="fv-pill fv-pill-accent">Replay</span>}
                    </div>
                    <div className="fv-mono fv-muted" style={{ fontSize: 12 }}>
                      {v.viewCount.toLocaleString("en-US")} views · {v.commentCount} comments · {v.category}
                    </div>
                    {v.errorMessage && (
                      <span style={{ color: "var(--error)", fontSize: 12 }}>{v.errorMessage}</span>
                    )}
                  </div>
                )}

                <div className="fv-row">
                  {v.status === "ready" && (
                    <Link to={`/watch/${encodeURIComponent(v.id)}`} className="fv-btn fv-btn-sm">
                      Watch
                    </Link>
                  )}
                  {(v.status === "uploading" || v.status === "processing") && (
                    <button
                      type="button"
                      className="fv-btn fv-btn-sm"
                      onClick={() => onSyncVideo(v.id)}
                    >
                      Refresh status
                    </button>
                  )}
                  <button
                    type="button"
                    className="fv-btn fv-btn-sm"
                    onClick={() => onStartEditVideo(v)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="fv-btn fv-btn-sm fv-btn-danger"
                    onClick={() => onRequestDeleteVideo(v)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
