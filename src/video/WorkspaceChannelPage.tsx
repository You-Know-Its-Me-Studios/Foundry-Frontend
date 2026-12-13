import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "../components/ApplicationNavigation";
import { PageHead } from "../components/ui";
import {
  VIDEO_CATEGORY_OPTIONS,
  createStudioDirectUpload,
  deleteStudioVideo,
  formatDuration,
  getVideoStudioState,
  provisionStudioLiveInput,
  revealStudioStreamKey,
  rotateStudioStreamKey,
  syncStudioUpload,
  updateStudioChannel,
  updateStudioVideo,
  uploadVideoFileResumable,
  type CreatorVideoItem,
  type PinnedItemKind,
  type StudioStateResponse,
  type VideoCategory,
  type VideoVisibility,
} from "./api";
import "./video.css";

type StudioTab = "videos" | "live" | "settings";

export function WorkspaceChannelPage() {
  const [state, setState] = useState<StudioStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<StudioTab>("videos");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadForm, setUploadForm] = useState<{
    title: string;
    description: string;
    category: VideoCategory;
    visibility: VideoVisibility;
    tags: string;
    linkedGameSlug: string;
    linkedProductId: string;
  }>({
    title: "",
    description: "",
    category: "devlog",
    visibility: "public",
    tags: "",
    linkedGameSlug: "",
    linkedProductId: "",
  });
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  // Inline video edit state
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    title: string;
    description: string;
    category: VideoCategory;
    visibility: VideoVisibility;
  }>({ title: "", description: "", category: "devlog", visibility: "public" });

  // Live stream key state
  const [liveBusy, setLiveBusy] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);

  // Channel settings state
  const [channelForm, setChannelForm] = useState<{
    title: string;
    description: string;
    pinnedKind: PinnedItemKind | "";
    pinnedId: string;
  }>({ title: "", description: "", pinnedKind: "", pinnedId: "" });
  const [savingChannel, setSavingChannel] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await getVideoStudioState();
      setState(res);
      setChannelForm({
        title: res.channel.title,
        description: res.channel.description,
        pinnedKind: res.channel.pinnedItem?.kind ?? "",
        pinnedId: res.channel.pinnedItem?.id ?? "",
      });
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load channel studio.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setError("Choose a video file to upload.");
      return;
    }
    if (!uploadForm.title.trim()) {
      setError("Enter a video title.");
      return;
    }
    setUploading(true);
    setUploadPercent(0);
    setError(null);
    setNotice(null);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const tags = uploadForm.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8);
      const created = await createStudioDirectUpload({
        title: uploadForm.title.trim(),
        description: uploadForm.description.trim(),
        category: uploadForm.category,
        visibility: uploadForm.visibility,
        tags,
        linkedGameSlug: uploadForm.linkedGameSlug || null,
        linkedProductId: uploadForm.linkedProductId || null,
      });

      await uploadVideoFileResumable(
        created.uploadUrl,
        selectedFile,
        (pct) => setUploadPercent(pct),
        controller.signal,
      );

      await syncStudioUpload(created.video.id).catch(() => undefined);
      setSelectedFile(null);
      setUploadForm({
        title: "",
        description: "",
        category: "devlog",
        visibility: "public",
        tags: "",
        linkedGameSlug: "",
        linkedProductId: "",
      });
      setNotice("Upload complete. Video is processing and will appear on your channel shortly.");
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Video upload failed.");
    } finally {
      abortRef.current = null;
      setUploading(false);
    }
  }

  function startEditVideo(v: CreatorVideoItem) {
    setEditingVideoId(v.id);
    setEditDraft({
      title: v.title,
      description: v.description,
      category: v.category,
      visibility: v.visibility,
    });
  }

  async function handleSaveVideoEdit(e: React.FormEvent, videoId: string) {
    e.preventDefault();
    setError(null);
    try {
      await updateStudioVideo(videoId, editDraft);
      setEditingVideoId(null);
      setNotice("Video updated.");
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not save video changes.");
    }
  }

  async function handleDeleteVideo(videoId: string) {
    setError(null);
    try {
      await deleteStudioVideo(videoId);
      setNotice("Video deleted.");
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not delete video.");
    }
  }

  async function handleSyncVideo(videoId: string) {
    setError(null);
    try {
      await syncStudioUpload(videoId);
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not refresh video status.");
    }
  }

  async function handleProvisionLive() {
    setLiveBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await provisionStudioLiveInput();
      if (res.streamKey) setRevealedKey(res.streamKey);
      setNotice("Live stream channel is ready. Paste the server URL and stream key into OBS.");
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not set up live streaming.");
    } finally {
      setLiveBusy(false);
    }
  }

  async function handleRevealKey() {
    setLiveBusy(true);
    setError(null);
    try {
      const res = await revealStudioStreamKey();
      setRevealedKey(res.streamKey);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load stream key.");
    } finally {
      setLiveBusy(false);
    }
  }

  async function handleRotateKey() {
    setLiveBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await rotateStudioStreamKey();
      setRevealedKey(res.streamKey);
      setNotice("Stream key rotated. Update OBS with the new key before your next broadcast.");
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not rotate stream key.");
    } finally {
      setLiveBusy(false);
    }
  }

  async function handleSaveChannel(e: React.FormEvent) {
    e.preventDefault();
    setSavingChannel(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateStudioChannel({
        title: channelForm.title.trim(),
        description: channelForm.description.trim(),
        pinnedItemKind: channelForm.pinnedKind || null,
        pinnedItemId: channelForm.pinnedKind ? channelForm.pinnedId || null : null,
      });
      setState(updated);
      setNotice("Channel settings saved.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not save channel settings.");
    } finally {
      setSavingChannel(false);
    }
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(`${label} copied.`);
    } catch {
      setError(`Could not copy ${label.toLowerCase()}.`);
    }
  }

  const ch = state?.channel;
  const quota = state?.quota;

  return (
    <div className="fv-studio-stack">
      <PageHead
        title="My Channel"
        actions={
          ch ? (
            <div className="fv-row">
              <Link to={`/channel/${encodeURIComponent(ch.handle)}`} className="fv-btn fv-btn-sm">
                View Public Channel
              </Link>
              <Link to="/live" className="fv-btn fv-btn-primary fv-btn-sm">
                Open Code with Me
              </Link>
            </div>
          ) : undefined
        }
      />

      {error && <div className="fv-error" role="alert">{error}</div>}
      {notice && <div className="fv-notice" role="status">{notice}</div>}

      {loading || !state || !ch || !quota ? (
        <div className="fv-empty-box">
          <span className="fv-muted">{loading ? "Loading channel studio..." : "Channel studio unavailable."}</span>
        </div>
      ) : (
        <>
          {!state.providerConfigured && (
            <div className="fv-notice">
              Video uploads and native RTMP streaming require server video provider credentials (`MUX_TOKEN_ID`, `MUX_TOKEN_SECRET`, `MUX_WEBHOOK_SECRET`). You can still configure your channel details here.
            </div>
          )}

          <div className="fv-studio-grid">
            <div className="fv-stat-box">
              <span className="fv-stat-label">Broadcast Status</span>
              <span className="fv-stat-value">
                {ch.liveStatus === "live" ? "LIVE" : ch.liveStatus === "reconnecting" ? "Reconnecting" : "Offline"}
              </span>
            </div>
            <div className="fv-stat-box">
              <span className="fv-stat-label">Stored Video Minutes</span>
              <span className="fv-stat-value">
                {quota.usedStoredMinutes} / {quota.maxStoredMinutes} min
              </span>
            </div>
            <div className="fv-stat-box">
              <span className="fv-stat-label">Max Single Upload</span>
              <span className="fv-stat-value">{quota.maxUploadMinutes} min</span>
            </div>
            <div className="fv-stat-box">
              <span className="fv-stat-label">Replay Retention</span>
              <span className="fv-stat-value">
                {quota.replayRetentionDays === null ? "Permanent" : `${quota.replayRetentionDays} days`}
              </span>
            </div>
          </div>

          <div className="fv-tabs" role="tablist" aria-label="Channel studio sections">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "videos"}
              className={`fv-tab ${tab === "videos" ? "is-active" : ""}`}
              onClick={() => setTab("videos")}
            >
              Videos &amp; Upload ({state.videos.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "live"}
              className={`fv-tab ${tab === "live" ? "is-active" : ""}`}
              onClick={() => setTab("live")}
            >
              Go Live (OBS Setup)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "settings"}
              className={`fv-tab ${tab === "settings" ? "is-active" : ""}`}
              onClick={() => setTab("settings")}
            >
              Channel Settings
            </button>
          </div>

          {tab === "videos" && (
            <div className="fv-studio-stack">
              <form className="fv-studio-panel" onSubmit={handleUpload}>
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
                </div>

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
                        onClick={() => abortRef.current?.abort()}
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
                          <form className="fv-stack-sm" onSubmit={(e) => handleSaveVideoEdit(e, v.id)}>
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
                              <button type="submit" className="fv-btn fv-btn-primary fv-btn-sm">Save</button>
                              <button
                                type="button"
                                className="fv-btn fv-btn-sm"
                                onClick={() => setEditingVideoId(null)}
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="fv-stack-sm" style={{ gap: 4 }}>
                            <div className="fv-row">
                              <strong>{v.title}</strong>
                              <span className="fv-pill">{v.status}</span>
                              <span className="fv-pill">{v.visibility}</span>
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
                              onClick={() => handleSyncVideo(v.id)}
                            >
                              Refresh status
                            </button>
                          )}
                          <button
                            type="button"
                            className="fv-btn fv-btn-sm"
                            onClick={() => startEditVideo(v)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="fv-btn fv-btn-sm fv-btn-danger"
                            onClick={() => handleDeleteVideo(v.id)}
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
          )}

          {tab === "live" && (
            <section className="fv-studio-panel">
              <div className="fv-studio-head">
                <div>
                  <h2 className="fv-h2">Native Livestreaming (OBS / RTMP)</h2>
                  <p className="fv-muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
                    Stream directly from OBS Studio into Foundry. Your Code with Me room flips live automatically when OBS connects and saves a VOD replay when you finish.
                  </p>
                </div>
                <span className={`fv-pill ${ch.liveStatus === "live" ? "fv-pill-live" : ""}`}>
                  {ch.liveStatus}
                </span>
              </div>

              {!ch.hasLiveInput ? (
                <div className="fv-empty-box">
                  <p className="fv-muted" style={{ margin: 0, fontSize: 13.5 }}>
                    Generate your private Foundry RTMP server URL and stream key to start broadcasting.
                  </p>
                  <button
                    type="button"
                    className="fv-btn fv-btn-primary"
                    disabled={liveBusy || !state.providerConfigured}
                    onClick={handleProvisionLive}
                  >
                    {liveBusy ? "Setting up..." : "Enable Live Streaming"}
                  </button>
                </div>
              ) : (
                <div className="fv-stack">
                  <div className="fv-field">
                    <span className="fv-label">OBS Server (RTMPS URL)</span>
                    <div className="fv-key-box">
                      <span style={{ flex: 1 }}>{ch.ingestUrl}</span>
                      {ch.ingestUrl && (
                        <button
                          type="button"
                          className="fv-btn fv-btn-sm"
                          onClick={() => copyText(ch.ingestUrl!, "Server URL")}
                        >
                          Copy
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="fv-field">
                    <span className="fv-label">Stream Key (keep secret)</span>
                    <div className="fv-key-box">
                      <span style={{ flex: 1 }}>
                        {revealedKey ?? `••••••••••••••••••••${ch.streamKeyLast4 || ""}`}
                      </span>
                      {revealedKey ? (
                        <>
                          <button
                            type="button"
                            className="fv-btn fv-btn-sm"
                            onClick={() => copyText(revealedKey, "Stream key")}
                          >
                            Copy
                          </button>
                          <button
                            type="button"
                            className="fv-btn fv-btn-sm"
                            onClick={() => setRevealedKey(null)}
                          >
                            Hide
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="fv-btn fv-btn-sm"
                          disabled={liveBusy}
                          onClick={handleRevealKey}
                        >
                          Reveal key
                        </button>
                      )}
                      <button
                        type="button"
                        className="fv-btn fv-btn-sm fv-btn-danger"
                        disabled={liveBusy}
                        onClick={handleRotateKey}
                      >
                        Rotate key
                      </button>
                    </div>
                  </div>

                  <div className="fv-notice">
                    <strong>Recommended OBS Settings:</strong> Service: Custom · Paste the RTMPS URL and Stream Key · Output Keyframe Interval: <code>2s</code> · Max session length: {quota.maxLiveMinutesPerSession} minutes.
                  </div>

                  <div className="fv-row">
                    <Link to="/live" className="fv-btn fv-btn-primary">
                      Open Code with Me
                    </Link>
                    <Link to={`/channel/${encodeURIComponent(ch.handle)}`} className="fv-btn">
                      Open Public Channel
                    </Link>
                  </div>
                </div>
              )}
            </section>
          )}

          {tab === "settings" && (
            <form className="fv-studio-panel" onSubmit={handleSaveChannel}>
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
                        state.linkable.games.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.title}
                          </option>
                        ))}
                      {channelForm.pinnedKind === "product" &&
                        state.linkable.products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title}
                          </option>
                        ))}
                      {channelForm.pinnedKind === "project" &&
                        state.linkable.projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title}
                          </option>
                        ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="fv-row">
                <button type="submit" className="fv-btn fv-btn-primary" disabled={savingChannel}>
                  {savingChannel ? "Saving..." : "Save channel settings"}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
