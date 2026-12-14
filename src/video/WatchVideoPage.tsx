import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { CreatorShell } from "../creator-platform/CreatorShell";
import {
  CreatorSupportActions,
  RecentTipsStrip,
  useConfirmSupportCheckout,
} from "./CreatorSupportControls";
import { createVideoTicketCheckout, formatSupportDollars } from "./monetizationApi";
import { FoundryVideoPlayer } from "./FoundryVideoPlayer";
import {
  deleteVideoComment,
  formatDuration,
  getVideoDetail,
  postVideoComment,
  recordVideoView,
  setChannelFollow,
  type VideoDetailResponse,
} from "./api";
import "./video.css";

function initials(name: string) {
  return (name || "F")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

function formatDate(iso: string | null) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return "";
  }
}

export function WatchVideoPage() {
  const { id = "" } = useParams();
  const { data } = useApp();
  const [detail, setDetail] = useState<VideoDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [commentBody, setCommentBody] = useState("");
  const [posting, setPosting] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [ticketBusy, setTicketBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await getVideoDetail(id);
      setDetail(res);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load video.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const handleSupportConfirmed = useCallback(
    (msg: string) => {
      setNotice(msg);
      load();
    },
    [load],
  );
  const handleSupportError = useCallback((msg: string) => setError(msg), []);
  useConfirmSupportCheckout(handleSupportConfirmed, handleSupportError);

  async function handlePlayStarted() {
    if (!detail) return;
    try {
      const res = await recordVideoView(detail.video.id);
      if (res.counted) {
        setDetail((prev) =>
          prev ? { ...prev, video: { ...prev.video, viewCount: res.viewCount } } : prev,
        );
      }
    } catch {
      /* View count ping is non-blocking. */
    }
  }

  async function handleToggleFollow() {
    if (!detail || !data.session.profileId) return;
    setFollowBusy(true);
    try {
      const res = await setChannelFollow(detail.channel.handle, !detail.channel.viewerFollows);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              channel: {
                ...prev.channel,
                viewerFollows: res.following,
                followers: res.followers,
              },
            }
          : prev,
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update follow state.");
    } finally {
      setFollowBusy(false);
    }
  }

  async function handleBuyTicket() {
    if (!detail) return;
    setTicketBusy(true);
    setError(null);
    try {
      const res = await createVideoTicketCheckout(detail.video.id);
      window.location.assign(res.checkoutUrl);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not start ticket checkout.");
      setTicketBusy(false);
    }
  }

  async function handleComment(e: React.FormEvent) {
    e.preventDefault();
    if (!detail || !commentBody.trim()) return;
    setPosting(true);
    setError(null);
    try {
      const res = await postVideoComment(detail.video.id, commentBody.trim());
      setCommentBody("");
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              video: { ...prev.video, commentCount: prev.video.commentCount + 1 },
              comments: [res.comment, ...prev.comments],
            }
          : prev,
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not post comment.");
    } finally {
      setPosting(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (!detail) return;
    try {
      await deleteVideoComment(detail.video.id, commentId);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              video: { ...prev.video, commentCount: Math.max(0, prev.video.commentCount - 1) },
              comments: prev.comments.filter((c) => c.id !== commentId),
            }
          : prev,
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not delete comment.");
    }
  }

  const video = detail?.video;
  const channel = detail?.channel;

  return (
    <CreatorShell surface="hub" register="theater">
      <div className="fv-container">
        <div className="fv-row-between" style={{ marginBottom: 14 }}>
          <Link to="/creator" className="fv-back-link">
            &larr; Back to Watch
          </Link>
          {detail?.isOwner && (
            <Link to="/workspace/channel" className="fv-btn fv-btn-sm">
              Manage in Workspace
            </Link>
          )}
        </div>

        {error && <div className="fv-error" style={{ marginBottom: 14 }}>{error}</div>}
        {notice && <div className="fv-notice" style={{ marginBottom: 14 }}>{notice}</div>}

        {loading || !detail || !video || !channel ? (
          <div className="fv-empty-box">
            <span className="fv-muted">{loading ? "Loading video..." : "Video not found."}</span>
          </div>
        ) : (
          <div className="fv-watch-layout">
            <div className="fv-watch-main">
              {video.viewerHasAccess === false && video.status === "ready" ? (
                <div className="fv-paywall-stage" role="region" aria-label="Unlock video">
                  {video.thumbnailUrl && (
                    <img
                      src={video.thumbnailUrl}
                      alt=""
                      aria-hidden="true"
                      className="fv-paywall-backdrop"
                    />
                  )}
                  <div className="fv-paywall-card">
                    <span className="fv-pill fv-pill-accent">
                      {video.accessMode === "members"
                        ? "CHANNEL MEMBERS ONLY"
                        : `TICKETED WORKSHOP · ${formatSupportDollars(video.ticketPriceCents ?? 0)}`}
                    </span>
                    <h2 className="fv-h2" style={{ margin: "6px 0 0" }}>
                      {video.accessMode === "members"
                        ? `Members-only video by ${channel.title}`
                        : `Unlock "${video.title}"`}
                    </h2>
                    <p className="fv-muted" style={{ margin: 0, fontSize: 13.5, maxWidth: 460 }}>
                      {video.accessMode === "members"
                        ? `Join ${channel.title}'s Channel Membership below to watch this video.`
                        : video.membersIncluded !== false && detail.support?.membershipPlan
                          ? `One-time ticket paid directly to ${channel.title} via Stripe, or join their Channel Membership below to watch included.`
                          : `One-time ticket paid directly to ${channel.title} via Stripe for permanent replay access.`}
                    </p>
                    <div className="fv-row" style={{ marginTop: 8 }}>
                      {video.accessMode === "ticket" && video.ticketPriceCents ? (
                        data.session.profileId ? (
                          <button
                            type="button"
                            className="fv-btn fv-btn-primary"
                            disabled={ticketBusy}
                            onClick={handleBuyTicket}
                          >
                            {ticketBusy
                              ? "Opening Stripe..."
                              : `Unlock for ${formatSupportDollars(video.ticketPriceCents)}`}
                          </button>
                        ) : (
                          <Link to="/sign-in" className="fv-btn fv-btn-primary">
                            Sign in to unlock ({formatSupportDollars(video.ticketPriceCents)})
                          </Link>
                        )
                      ) : !data.session.profileId ? (
                        <Link to="/sign-in" className="fv-btn fv-btn-primary">
                          Sign in to join channel
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : (
                <FoundryVideoPlayer
                  src={video.playbackUrl}
                  poster={video.thumbnailUrl}
                  title={video.title}
                  onPlayStarted={handlePlayStarted}
                  emptyTitle={
                    video.status === "processing" || video.status === "uploading"
                      ? "Processing video"
                      : video.status === "errored"
                        ? "Video failed to process"
                        : "Video unavailable"
                  }
                  emptyDescription={
                    video.errorMessage ||
                    (video.status === "processing"
                      ? "Adaptive HLS playback is being prepared. Check back shortly."
                      : "This video cannot be played right now.")
                  }
                />
              )}

              <div className="fv-watch-header">
                <h1 className="fv-watch-title">{video.title}</h1>
                <div className="fv-row">
                  <span className="fv-pill">{video.category}</span>
                  {video.accessMode === "ticket" && video.ticketPriceCents ? (
                    <span className="fv-pill fv-pill-accent">
                      Ticket · {formatSupportDollars(video.ticketPriceCents)}
                    </span>
                  ) : video.accessMode === "members" ? (
                    <span className="fv-pill fv-pill-accent">Members Only</span>
                  ) : null}
                  {video.source === "stream_replay" && <span className="fv-pill fv-pill-accent">Stream Replay</span>}
                  {video.visibility !== "public" && <span className="fv-pill">{video.visibility}</span>}
                  <span className="fv-mono fv-muted" style={{ fontSize: 12 }}>
                    {video.viewCount.toLocaleString("en-US")} view{video.viewCount === 1 ? "" : "s"}
                  </span>
                  {video.publishedAt && (
                    <span className="fv-mono fv-muted" style={{ fontSize: 12 }}>
                      {formatDate(video.publishedAt)}
                    </span>
                  )}
                  {video.durationSeconds ? (
                    <span className="fv-mono fv-muted" style={{ fontSize: 12 }}>
                      {formatDuration(video.durationSeconds)}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="fv-channel-bar">
                <div className="fv-channel-identity">
                  <Link to={`/channel/${encodeURIComponent(channel.handle)}`} className="fv-avatar">
                    {channel.avatar ? (
                      <img src={channel.avatar} alt={channel.title} className="fv-avatar-img" />
                    ) : (
                      initials(channel.title)
                    )}
                  </Link>
                  <div className="fv-stack-sm" style={{ gap: 2 }}>
                    <div className="fv-row">
                      <Link
                        to={`/channel/${encodeURIComponent(channel.handle)}`}
                        style={{ fontWeight: 700, color: "var(--ink)", textDecoration: "none" }}
                      >
                        {channel.title}
                      </Link>
                      {channel.liveStatus === "live" && (
                        <span className="fv-pill fv-pill-live">LIVE</span>
                      )}
                    </div>
                    <div className="fv-mono fv-muted" style={{ fontSize: 12 }}>
                      @{channel.handle} · {channel.followers.toLocaleString("en-US")} follower
                      {channel.followers === 1 ? "" : "s"}
                    </div>
                  </div>
                </div>
                <div className="fv-row">
                  {video.linkedStreamSlug && (
                    <Link
                      to={`/live/${encodeURIComponent(video.linkedStreamSlug)}`}
                      className="fv-btn fv-btn-sm"
                    >
                      Open Code with Me log
                    </Link>
                  )}
                  <Link to={`/channel/${encodeURIComponent(channel.handle)}`} className="fv-btn fv-btn-sm">
                    View Channel
                  </Link>
                  {data.session.profileId && !detail.isOwner && (
                    <button
                      type="button"
                      className={`fv-btn fv-btn-sm ${channel.viewerFollows ? "" : "fv-btn-primary"}`}
                      disabled={followBusy}
                      onClick={handleToggleFollow}
                    >
                      {channel.viewerFollows ? "Following" : "Follow"}
                    </button>
                  )}
                </div>
              </div>

              <CreatorSupportActions
                creatorHandle={channel.handle}
                creatorName={channel.title}
                targetKind="video"
                targetId={video.id}
                isOwner={detail.isOwner}
                signedIn={Boolean(data.session.profileId)}
                support={detail.support}
                onUpdated={load}
                onNotice={setNotice}
                onError={setError}
              />

              <RecentTipsStrip support={detail.support} />

              {channel.pinnedItem && (
                <div className="fv-pinned-bar">
                  <div className="fv-stack-sm" style={{ gap: 2 }}>
                    <span className="fv-kicker">Pinned by {channel.title}</span>
                    <strong>{channel.pinnedItem.title}</strong>
                  </div>
                  <Link to={channel.pinnedItem.href} className="fv-btn fv-btn-primary fv-btn-sm">
                    Open {channel.pinnedItem.kind === "game" ? "Game" : channel.pinnedItem.kind === "product" ? "Item" : "Project"}
                  </Link>
                </div>
              )}

              {(video.description || video.tags.length > 0 || video.linkedGameSlug || video.linkedProductId) && (
                <div className="fv-description">
                  {video.description}
                  {(video.linkedGameSlug || video.linkedProductId || video.linkedProjectId) && (
                    <div className="fv-row" style={{ marginTop: video.description ? 12 : 0 }}>
                      {video.linkedGameSlug && (
                        <Link
                          to={`/glint/games/${encodeURIComponent(video.linkedGameSlug)}`}
                          className="fv-btn fv-btn-sm"
                        >
                          Play linked Glint game
                        </Link>
                      )}
                      {video.linkedProductId && (
                        <Link
                          to={`/marketplace/products/${encodeURIComponent(video.linkedProductId)}`}
                          className="fv-btn fv-btn-sm"
                        >
                          View Marketplace item
                        </Link>
                      )}
                      {video.linkedProjectId && (
                        <Link
                          to={`/projects/${encodeURIComponent(video.linkedProjectId)}`}
                          className="fv-btn fv-btn-sm"
                        >
                          View Project
                        </Link>
                      )}
                    </div>
                  )}
                  {video.tags.length > 0 && (
                    <div className="fv-row" style={{ marginTop: 12 }}>
                      {video.tags.map((tag) => (
                        <span key={tag} className="fv-pill">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <section className="fv-comments" aria-label="Comments">
                <div className="fv-row-between">
                  <h2 className="fv-h2">
                    Comments ({video.commentCount})
                  </h2>
                </div>

                {data.session.profileId ? (
                  <form className="fv-stack-sm" onSubmit={handleComment}>
                    <textarea
                      className="fv-textarea"
                      placeholder="Add a comment..."
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      maxLength={1000}
                      required
                    />
                    <div className="fv-row" style={{ justifyContent: "flex-end" }}>
                      <button
                        type="submit"
                        className="fv-btn fv-btn-primary fv-btn-sm"
                        disabled={posting || !commentBody.trim()}
                      >
                        {posting ? "Posting..." : "Post comment"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="fv-muted" style={{ margin: 0, fontSize: 13 }}>
                    <Link to="/sign-in">Sign in</Link> to post a comment.
                  </p>
                )}

                {detail.comments.length === 0 ? (
                  <p className="fv-muted" style={{ margin: 0, fontSize: 13 }}>
                    No comments yet.
                  </p>
                ) : (
                  detail.comments.map((comment) => {
                    const canDelete =
                      detail.isOwner || data.session.profileId === comment.authorId;
                    return (
                      <div key={comment.id} className="fv-comment-row">
                        <div className="fv-comment-head">
                          <div className="fv-row">
                            <Link
                              to={`/channel/${encodeURIComponent(comment.authorHandle)}`}
                              style={{ fontWeight: 700, color: "var(--ink)", textDecoration: "none" }}
                            >
                              {comment.authorName}
                            </Link>
                            {comment.authorIsMember && <span className="fv-pill fv-pill-accent">Member</span>}
                            <span className="fv-mono fv-muted">@{comment.authorHandle}</span>
                            <span className="fv-mono fv-muted">{formatDate(comment.createdAt)}</span>
                          </div>
                          {canDelete && (
                            <button
                              type="button"
                              className="fv-btn fv-btn-sm fv-btn-danger"
                              onClick={() => handleDeleteComment(comment.id)}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                        <p className="fv-comment-body">{comment.body}</p>
                      </div>
                    );
                  })
                )}
              </section>
            </div>

            <aside className="fv-watch-sidebar" aria-label="Up next">
              <div className="fv-kicker">Up Next</div>
              {detail.related.length === 0 ? (
                <p className="fv-muted" style={{ margin: 0, fontSize: 13 }}>
                  No more videos yet.
                </p>
              ) : (
                detail.related.map((item) => (
                  <Link
                    key={item.id}
                    to={`/watch/${encodeURIComponent(item.id)}`}
                    className="fv-related-card"
                  >
                    <div className="fv-thumb" style={{ borderBottom: "none" }}>
                      {item.thumbnailUrl ? (
                        <img src={item.thumbnailUrl} alt={item.title} className="fv-thumb-img" loading="lazy" />
                      ) : (
                        <span className="fv-thumb-empty">VIDEO</span>
                      )}
                      {item.durationSeconds ? (
                        <span className="fv-thumb-duration">{formatDuration(item.durationSeconds)}</span>
                      ) : null}
                    </div>
                    <div className="fv-stack-sm" style={{ gap: 4 }}>
                      <div className="fv-card-title">{item.title}</div>
                      <div className="fv-card-meta">
                        <span>{item.creator.channelTitle || item.creator.name}</span>
                      </div>
                      <div className="fv-mono fv-muted" style={{ fontSize: 11 }}>
                        {item.viewCount.toLocaleString("en-US")} views
                      </div>
                    </div>
                  </Link>
                ))
              )}
            </aside>
          </div>
        )}
      </div>
    </CreatorShell>
  );
}
