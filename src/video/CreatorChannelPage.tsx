import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useApp } from "../app/state";
import { pinStickyTabBar } from "../app/stickyMeasure";
import { Link } from "../components/ApplicationNavigation";
import { CreatorShell, formatMoneyCents } from "../creator-platform/CreatorShell";
import {
  CreatorSupportActions,
  RecentTipsStrip,
  useConfirmSupportCheckout,
} from "./CreatorSupportControls";
import { FoundryVideoPlayer } from "./FoundryVideoPlayer";
import {
  formatDuration,
  getPublicChannel,
  setChannelFollow,
  type PublicChannelResponse,
} from "./api";
import "./video.css";

type ChannelTab = "videos" | "live" | "games" | "marketplace" | "about";

function initials(name: string) {
  return (name || "F")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export function CreatorChannelPage() {
  const { handle = "" } = useParams();
  const { data } = useApp();
  const [payload, setPayload] = useState<PublicChannelResponse | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<ChannelTab>("videos");
  const selectTab = (next: ChannelTab) => {
    pinStickyTabBar(tabsRef.current);
    setTab(next);
  };
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [followBusy, setFollowBusy] = useState(false);

  const load = useCallback(async () => {
    if (!handle) return;
    try {
      const res = await getPublicChannel(handle);
      setPayload(res);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load channel.");
    } finally {
      setLoading(false);
    }
  }, [handle]);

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

  async function handleFollow() {
    if (!payload || !data.session.profileId) return;
    setFollowBusy(true);
    try {
      const res = await setChannelFollow(payload.channel.handle, !payload.channel.viewerFollows);
      setPayload((prev) =>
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
      setError(err instanceof Error ? err.message : "Could not update follow status.");
    } finally {
      setFollowBusy(false);
    }
  }

  const ch = payload?.channel;
  const uploads = (payload?.videos ?? []).filter((v) => v.source === "upload");
  const replays = (payload?.videos ?? []).filter((v) => v.source === "stream_replay");

  return (
    <CreatorShell surface="hub" register="theater">
      <div className="fv-container">
        {error && <div className="fv-error" style={{ marginBottom: 14 }}>{error}</div>}
        {notice && <div className="fv-notice" style={{ marginBottom: 14 }}>{notice}</div>}
        {loading || !payload || !ch ? (
          <div className="fv-empty-box">
            <span className="fv-muted">{loading ? "Loading channel..." : "Channel not found."}</span>
          </div>
        ) : (
          <>
            <section className="fv-channel-hero">
              <div className="fv-channel-identity">
                <div className="fv-avatar fv-avatar-lg">
                  {ch.avatar ? (
                    <img src={ch.avatar} alt={ch.title} className="fv-avatar-img" />
                  ) : (
                    initials(ch.title)
                  )}
                </div>
                <div className="fv-stack-sm" style={{ gap: 4 }}>
                  <div className="fv-row">
                    <h1 className="fv-h1">{ch.title}</h1>
                    {ch.liveStatus === "live" && <span className="fv-pill fv-pill-live">LIVE</span>}
                    {ch.prooflineEarned && <span className="fv-pill fv-pill-accent">Proofline</span>}
                  </div>
                  <div className="fv-mono fv-muted" style={{ fontSize: 12.5 }}>
                    @{ch.handle} · {ch.followers.toLocaleString("en-US")} follower
                    {ch.followers === 1 ? "" : "s"} · {payload.videos.length} video
                    {payload.videos.length === 1 ? "" : "s"}
                  </div>
                  {ch.description && (
                    <p className="fv-muted" style={{ margin: 0, maxWidth: 680, fontSize: 13.5 }}>
                      {ch.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="fv-row">
                <Link to={`/people/${encodeURIComponent(ch.handle)}`} className="fv-btn fv-btn-sm">
                  Foundry Profile
                </Link>
                {ch.isOwner ? (
                  <Link to="/workspace/channel" className="fv-btn fv-btn-primary fv-btn-sm">
                    Manage Channel
                  </Link>
                ) : data.session.profileId ? (
                  <button
                    type="button"
                    className={`fv-btn fv-btn-sm ${ch.viewerFollows ? "" : "fv-btn-primary"}`}
                    disabled={followBusy}
                    onClick={handleFollow}
                  >
                    {ch.viewerFollows ? "Following" : "Follow"}
                  </button>
                ) : (
                  <Link to="/sign-in" className="fv-btn fv-btn-primary fv-btn-sm">
                    Sign in to Follow
                  </Link>
                )}
              </div>
              <CreatorSupportActions
                creatorHandle={ch.handle}
                creatorName={ch.title}
                targetKind="channel"
                targetId={ch.handle}
                isOwner={ch.isOwner}
                signedIn={Boolean(data.session.profileId)}
                support={payload.support}
                onUpdated={load}
                onNotice={setNotice}
                onError={setError}
              />
            </section>

            {payload.support && payload.support.recentTips.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <RecentTipsStrip support={payload.support} />
              </div>
            )}

            {ch.liveStatus === "live" && ch.livePlaybackUrl && (
              <section className="fv-studio-panel" style={{ marginBottom: 16 }}>
                <div className="fv-row-between">
                  <div className="fv-row">
                    <span className="fv-pill fv-pill-live">LIVE NOW</span>
                    <h2 className="fv-h2">{ch.title} is streaming</h2>
                  </div>
                  {ch.liveRouteKind === "showdown" && ch.activeShowdownSlug ? (
                    <Link
                      to={`/showdowns/${encodeURIComponent(ch.activeShowdownSlug)}`}
                      className="fv-btn fv-btn-primary fv-btn-sm"
                    >
                      Open Showdown Arena
                    </Link>
                  ) : ch.activeStreamSlug ? (
                    <Link
                      to={`/live/${encodeURIComponent(ch.activeStreamSlug)}`}
                      className="fv-btn fv-btn-primary fv-btn-sm"
                    >
                      Join Code with Me chat &amp; pitch queue
                    </Link>
                  ) : null}
                </div>
                <FoundryVideoPlayer src={ch.livePlaybackUrl} title={`${ch.title} live stream`} isLive />
              </section>
            )}

            {ch.pinnedItem && (
              <div className="fv-pinned-bar" style={{ marginBottom: 16 }}>
                <div className="fv-stack-sm" style={{ gap: 2 }}>
                  <span className="fv-kicker">Pinned</span>
                  <strong>{ch.pinnedItem.title}</strong>
                </div>
                <Link to={ch.pinnedItem.href} className="fv-btn fv-btn-primary fv-btn-sm">
                  Open
                </Link>
              </div>
            )}

            <div ref={tabsRef} className="fv-tabs" role="tablist" aria-label="Channel sections">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "videos"}
                className={`fv-tab ${tab === "videos" ? "is-active" : ""}`}
                onClick={() => selectTab("videos")}
              >
                Videos ({uploads.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "live"}
                className={`fv-tab ${tab === "live" ? "is-active" : ""}`}
                onClick={() => selectTab("live")}
              >
                Live &amp; Replays ({replays.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "games"}
                className={`fv-tab ${tab === "games" ? "is-active" : ""}`}
                onClick={() => selectTab("games")}
              >
                Games ({payload.games.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "marketplace"}
                className={`fv-tab ${tab === "marketplace" ? "is-active" : ""}`}
                onClick={() => selectTab("marketplace")}
              >
                Marketplace ({payload.products.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "about"}
                className={`fv-tab ${tab === "about" ? "is-active" : ""}`}
                onClick={() => selectTab("about")}
              >
                About
              </button>
            </div>

            {tab === "videos" && (
              uploads.length === 0 ? (
                <div className="fv-empty-box">
                  <h2 className="fv-h2">No videos yet</h2>
                  {ch.isOwner && (
                    <Link to="/workspace/channel" className="fv-btn fv-btn-primary fv-btn-sm">
                      Upload a video
                    </Link>
                  )}
                </div>
              ) : (
                <div className="fv-grid">
                  {uploads.map((v) => (
                    <Link key={v.id} to={`/watch/${encodeURIComponent(v.id)}`} className="fv-card">
                      <div className="fv-thumb">
                        {v.thumbnailUrl ? (
                          <img src={v.thumbnailUrl} alt={v.title} className="fv-thumb-img" loading="lazy" />
                        ) : (
                          <span className="fv-thumb-empty">VIDEO</span>
                        )}
                        {v.durationSeconds ? (
                          <span className="fv-thumb-duration">{formatDuration(v.durationSeconds)}</span>
                        ) : null}
                      </div>
                      <div className="fv-card-body">
                        <h3 className="fv-card-title">{v.title}</h3>
                        <div className="fv-card-meta">
                          <span className="fv-mono">{v.viewCount.toLocaleString("en-US")} views</span>
                          <span>·</span>
                          <span>{v.category}</span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )
            )}

            {tab === "live" && (
              replays.length === 0 && payload.streams.length === 0 ? (
                <div className="fv-empty-box">
                  <h2 className="fv-h2">No streams or replays yet</h2>
                </div>
              ) : (
                <div className="fv-stack">
                  {replays.length > 0 && (
                    <div className="fv-grid">
                      {replays.map((v) => (
                        <Link key={v.id} to={`/watch/${encodeURIComponent(v.id)}`} className="fv-card">
                          <div className="fv-thumb">
                            {v.thumbnailUrl ? (
                              <img src={v.thumbnailUrl} alt={v.title} className="fv-thumb-img" loading="lazy" />
                            ) : (
                              <span className="fv-thumb-empty">REPLAY</span>
                            )}
                            {v.durationSeconds ? (
                              <span className="fv-thumb-duration">{formatDuration(v.durationSeconds)}</span>
                            ) : null}
                          </div>
                          <div className="fv-card-body">
                            <h3 className="fv-card-title">{v.title}</h3>
                            <div className="fv-card-meta">
                              <span className="fv-mono">{v.viewCount.toLocaleString("en-US")} views</span>
                              <span>·</span>
                              <span>Replay</span>
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                  {payload.streams.length > 0 && (
                    <div className="fv-stack-sm">
                      <div className="fv-kicker">Code with Me Sessions</div>
                      <div className="fv-grid">
                        {payload.streams.map((s) => (
                          <Link
                            key={s.id}
                            to={`/live/${encodeURIComponent(s.slug)}`}
                            className="fv-link-card"
                          >
                            <div className="fv-row-between">
                              <span className={`fv-pill ${s.status === "live" ? "fv-pill-live" : ""}`}>
                                {s.status}
                              </span>
                              <span className="fv-mono fv-muted" style={{ fontSize: 11.5 }}>
                                {s.engine}
                              </span>
                            </div>
                            <strong>{s.projectTitle}</strong>
                            <span className="fv-muted" style={{ fontSize: 12.5 }}>{s.title}</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )
            )}

            {tab === "games" && (
              payload.games.length === 0 ? (
                <div className="fv-empty-box">
                  <h2 className="fv-h2">No published Glint games yet</h2>
                </div>
              ) : (
                <div className="fv-grid">
                  {payload.games.map((g) => (
                    <Link
                      key={g.id}
                      to={`/glint/games/${encodeURIComponent(g.slug)}`}
                      className="fv-link-card"
                    >
                      <div className="fv-row-between">
                        <span className="fv-kicker">Glint</span>
                        <span className="fv-mono" style={{ fontSize: 12 }}>
                          {g.free ? "Free" : formatMoneyCents(g.priceCents)}
                        </span>
                      </div>
                      <strong>{g.title}</strong>
                      {g.summary && <span className="fv-muted" style={{ fontSize: 12.5 }}>{g.summary}</span>}
                    </Link>
                  ))}
                </div>
              )
            )}

            {tab === "marketplace" && (
              payload.products.length === 0 ? (
                <div className="fv-empty-box">
                  <h2 className="fv-h2">No Marketplace listings yet</h2>
                </div>
              ) : (
                <div className="fv-grid">
                  {payload.products.map((p) => (
                    <Link
                      key={p.id}
                      to={`/marketplace/products/${encodeURIComponent(p.slug)}`}
                      className="fv-link-card"
                    >
                      <div className="fv-row-between">
                        <span className="fv-kicker">{p.category || "Marketplace"}</span>
                        <span className="fv-mono" style={{ fontSize: 12 }}>
                          {p.free ? "Free" : formatMoneyCents(p.priceCents)}
                        </span>
                      </div>
                      <strong>{p.title}</strong>
                      {p.summary && <span className="fv-muted" style={{ fontSize: 12.5 }}>{p.summary}</span>}
                    </Link>
                  ))}
                </div>
              )
            )}

            {tab === "about" && (
              <div className="fv-studio-panel">
                <h2 className="fv-h2">About {ch.title}</h2>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, whiteSpace: "pre-wrap" }}>
                  {ch.description || "No channel description yet."}
                </p>
                <div className="fv-row">
                  <Link to={`/people/${encodeURIComponent(ch.handle)}`} className="fv-btn fv-btn-sm">
                    Open full Foundry profile
                  </Link>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </CreatorShell>
  );
}
