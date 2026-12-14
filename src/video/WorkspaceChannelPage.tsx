import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useApp } from "../app/state";
import { pinStickyTabBar } from "../app/stickyMeasure";
import { Link } from "../components/ApplicationNavigation";
import { Confirm, PageHead } from "../components/ui";
import { respondShowdownInvite } from "../creator-platform/api";
import {
  ENGINE_OPTIONS,
  OTHER_OPTION_VALUE,
  resolveSelectWithOther,
} from "../creator-platform/CreatorToolOptions";
import { FoundryVideoPlayer } from "./FoundryVideoPlayer";
import { useConfirmSupportCheckout } from "./CreatorSupportControls";
import {
  createSpotlightBoostCheckout,
  formatSupportDollars,
  getMySpotlightBoosts,
  getStudioMonetization,
  startCreatorPayoutOnboarding,
  updateStudioMembershipPlan,
  type MySpotlightsResponse,
  type SpotlightBoostTierId,
  type SpotlightPlacement,
  type StudioMonetizationResponse,
} from "./monetizationApi";
import {
  VIDEO_CATEGORY_OPTIONS,
  createStudioDirectUpload,
  deleteStudioVideo,
  formatDuration,
  getVideoStudioState,
  provisionStudioLiveInput,
  revealStudioStreamKey,
  rotateStudioStreamKey,
  routeStudioLiveStream,
  subscribeStudioEvents,
  syncStudioUpload,
  updateStudioChannel,
  updateStudioVideo,
  uploadVideoFileResumable,
  type CreatorVideoItem,
  type PinnedItemKind,
  type StudioStateResponse,
  type VideoAccessMode,
  type VideoCategory,
  type VideoVisibility,
} from "./api";
import "./video.css";

type StudioTab = "videos" | "live" | "monetization" | "settings";

export function WorkspaceChannelPage() {
  const { toast } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTab = (() => {
    const raw = searchParams.get("tab");
    if (raw === "live" || raw === "monetization" || raw === "settings") return raw;
    return "videos";
  })();
  const [state, setState] = useState<StudioStateResponse | null>(null);
  const [monetization, setMonetization] = useState<StudioMonetizationResponse | null>(null);
  const [spotlights, setSpotlights] = useState<MySpotlightsResponse | null>(null);
  const [spotlightForm, setSpotlightForm] = useState<{
    selectedKey: string;
    placement: SpotlightPlacement;
    tierId: SpotlightBoostTierId;
    summary: string;
  }>({
    selectedKey: "",
    placement: "project-discovery",
    tierId: "7d",
    summary: "",
  });
  const [spotlightBusy, setSpotlightBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const tabsRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<StudioTab>(initialTab);
  const selectTab = (next: StudioTab) => {
    pinStickyTabBar(tabsRef.current);
    setTab(next);
  };
  const [error, setError] = useState<string | null>(null);
  const [payoutBusy, setPayoutBusy] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [planForm, setPlanForm] = useState({
    enabled: false,
    title: "Channel Member",
    description: "",
    priceDollars: "5",
    perksText: "Member badge in channel comments and live chat\nDirect recurring support for upcoming games and devlogs",
  });

  // Upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadForm, setUploadForm] = useState<{
    title: string;
    description: string;
    category: VideoCategory;
    visibility: VideoVisibility;
    accessMode: VideoAccessMode;
    ticketPriceDollars: string;
    membersIncluded: boolean;
    tags: string;
    linkedGameSlug: string;
    linkedProductId: string;
  }>({
    title: "",
    description: "",
    category: "devlog",
    visibility: "public",
    accessMode: "free",
    ticketPriceDollars: "5",
    membersIncluded: true,
    tags: "",
    linkedGameSlug: "",
    linkedProductId: "",
  });
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  // Inline video edit & delete confirmation state
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [pendingDeleteVideo, setPendingDeleteVideo] = useState<CreatorVideoItem | null>(null);
  const [editDraft, setEditDraft] = useState<{
    title: string;
    description: string;
    category: VideoCategory;
    visibility: VideoVisibility;
    accessMode: VideoAccessMode;
    ticketPriceDollars: string;
    membersIncluded: boolean;
  }>({
    title: "",
    description: "",
    category: "devlog",
    visibility: "public",
    accessMode: "free",
    ticketPriceDollars: "5",
    membersIncluded: true,
  });

  // Live stream key & routing state
  const [liveBusy, setLiveBusy] = useState(false);
  const [routeBusy, setRouteBusy] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [routeStreamForm, setRouteStreamForm] = useState({
    title: "",
    projectTitle: "",
    engine: "",
    engineOther: "",
  });

  // Channel settings state
  const [channelForm, setChannelForm] = useState<{
    title: string;
    description: string;
    pinnedKind: PinnedItemKind | "";
    pinnedId: string;
  }>({ title: "", description: "", pinnedKind: "", pinnedId: "" });
  const [savingChannel, setSavingChannel] = useState(false);
  const hydratedFormsRef = useRef(false);

  const load = useCallback(async (opts?: { background?: boolean }) => {
    try {
      const [res, mon, spot] = await Promise.all([
        getVideoStudioState(),
        opts?.background ? Promise.resolve(null) : getStudioMonetization().catch(() => null),
        opts?.background ? Promise.resolve(null) : getMySpotlightBoosts().catch(() => null),
      ]);
      setState(res);
      if (!opts?.background || !hydratedFormsRef.current) {
        hydratedFormsRef.current = true;
        setChannelForm({
          title: res.channel.title,
          description: res.channel.description,
          pinnedKind: res.channel.pinnedItem?.kind ?? "",
          pinnedId: res.channel.pinnedItem?.id ?? "",
        });
      }
      if (mon) {
        setMonetization(mon);
        setPlanForm({
          enabled: mon.membershipPlan.enabled,
          title: mon.membershipPlan.title,
          description: mon.membershipPlan.description,
          priceDollars: String(Math.round(mon.membershipPlan.priceCents / 100)),
          perksText: mon.membershipPlan.perks.join("\n"),
        });
      }
      if (spot) {
        setSpotlights(spot);
        setSpotlightForm((prev) => {
          if (prev.selectedKey || spot.boostable.length === 0) return prev;
          const first = spot.boostable[0];
          return {
            ...prev,
            selectedKey: `${first.targetKind}:${first.targetId}`,
            placement: first.defaultPlacement,
          };
        });
      }
      if (!opts?.background) setError(null);
    } catch (err: unknown) {
      if (!opts?.background) {
        setError(err instanceof Error ? err.message : "Could not load channel studio.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCheckoutConfirmed = useCallback(
    (msg: string) => {
      toast?.(msg);
      void load();
    },
    [load, toast],
  );
  const handleCheckoutError = useCallback(
    (msg: string) => {
      toast?.(msg);
    },
    [toast],
  );
  useConfirmSupportCheckout(handleCheckoutConfirmed, handleCheckoutError);

  // Real-time SSE updates: auto-refreshes immediately when OBS connects/disconnects,
  // a VOD replay finishes processing, or a Showdown invite arrives.
  // Also refreshes on window focus/visibility and periodically while Go Live is open
  // so multi-instance deployments stay in sync without manual page refreshes.
  useEffect(() => {
    const refresh = () => {
      void load({ background: true });
    };
    const unsub = subscribeStudioEvents(refresh);
    const onFocus = () => refresh();
    const onVisibility = () => {
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      unsub();
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [load]);

  const hasLiveInput = Boolean(state?.channel.hasLiveInput);
  useEffect(() => {
    if (!hasLiveInput) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void load({ background: true });
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [hasLiveInput, load]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      toast?.("Choose a video file to upload.");
      return;
    }
    if (!uploadForm.title.trim()) {
      toast?.("Enter a video title.");
      return;
    }
    setUploading(true);
    setUploadPercent(0);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const tags = uploadForm.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8);
      const ticketPriceCents =
        uploadForm.accessMode === "ticket"
          ? Math.round((Number(uploadForm.ticketPriceDollars) || 0) * 100)
          : null;
      if (
        uploadForm.accessMode === "ticket" &&
        (!ticketPriceCents || ticketPriceCents < 300 || ticketPriceCents > 50_000)
      ) {
        toast?.("Ticketed workshops require a price between $3 and $500.");
        setUploading(false);
        return;
      }
      const created = await createStudioDirectUpload({
        title: uploadForm.title.trim(),
        description: uploadForm.description.trim(),
        category: uploadForm.category,
        visibility: uploadForm.visibility,
        accessMode: uploadForm.accessMode,
        ...(uploadForm.accessMode === "ticket" ? { ticketPriceCents } : {}),
        membersIncluded: uploadForm.membersIncluded,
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
        accessMode: "free",
        ticketPriceDollars: "5",
        membersIncluded: true,
        tags: "",
        linkedGameSlug: "",
        linkedProductId: "",
      });
      toast?.("Upload complete. Video is processing and will appear on your channel shortly.");
      await load();
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Video upload failed.");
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
      accessMode: v.accessMode ?? "free",
      ticketPriceDollars: v.ticketPriceCents ? String(Math.round(v.ticketPriceCents / 100)) : "5",
      membersIncluded: v.membersIncluded ?? true,
    });
  }

  async function handleSaveVideoEdit(e: React.FormEvent, videoId: string) {
    e.preventDefault();
    const ticketPriceCents =
      editDraft.accessMode === "ticket"
        ? Math.round((Number(editDraft.ticketPriceDollars) || 0) * 100)
        : null;
    if (
      editDraft.accessMode === "ticket" &&
      (!ticketPriceCents || ticketPriceCents < 300 || ticketPriceCents > 50_000)
    ) {
      toast?.("Ticketed workshops require a price between $3 and $500.");
      return;
    }
    try {
      await updateStudioVideo(videoId, {
        title: editDraft.title,
        description: editDraft.description,
        category: editDraft.category,
        visibility: editDraft.visibility,
        accessMode: editDraft.accessMode,
        ticketPriceCents,
        membersIncluded: editDraft.membersIncluded,
      });
      setEditingVideoId(null);
      toast?.("Video updated.");
      await load();
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not save video changes.");
    }
  }

  async function handleDeleteVideo(videoId: string) {
    await deleteStudioVideo(videoId);
    if (editingVideoId === videoId) setEditingVideoId(null);
    toast?.("Video deleted.");
    await load();
  }

  async function handleSyncVideo(videoId: string) {
    try {
      await syncStudioUpload(videoId);
      await load();
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not refresh video status.");
    }
  }

  async function handleProvisionLive() {
    setLiveBusy(true);
    try {
      const res = await provisionStudioLiveInput();
      if (res.streamKey) setRevealedKey(res.streamKey);
      toast?.("Live stream channel is ready. Paste the server URL and stream key into OBS.");
      await load();
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not set up live streaming.");
    } finally {
      setLiveBusy(false);
    }
  }

  async function handleRevealKey() {
    setLiveBusy(true);
    try {
      const res = await revealStudioStreamKey();
      setRevealedKey(res.streamKey);
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not load stream key.");
    } finally {
      setLiveBusy(false);
    }
  }

  async function handleRotateKey() {
    setLiveBusy(true);
    try {
      const res = await rotateStudioStreamKey();
      setRevealedKey(res.streamKey);
      toast?.("Stream key rotated. Update OBS with the new key before your next broadcast.");
      await load();
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not rotate stream key.");
    } finally {
      setLiveBusy(false);
    }
  }

  async function handleRouteToExistingStream(streamSlug: string) {
    setRouteBusy(true);
    try {
      const res = await routeStudioLiveStream({ kind: "code_with_me", streamSlug });
      await load({ background: true });
      if (res.href) navigate(res.href);
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not route stream to Code with Me.");
    } finally {
      setRouteBusy(false);
    }
  }

  async function handleRouteToNewCodeWithMe(e: React.FormEvent) {
    e.preventDefault();
    const engine = resolveSelectWithOther(routeStreamForm.engine, routeStreamForm.engineOther);
    if (!routeStreamForm.title.trim() || !routeStreamForm.projectTitle.trim()) {
      toast?.("Enter both a stream title and project name.");
      return;
    }
    if (!engine) {
      toast?.("Select or enter an engine.");
      return;
    }
    setRouteBusy(true);
    try {
      const res = await routeStudioLiveStream({
        kind: "code_with_me",
        title: routeStreamForm.title.trim(),
        projectTitle: routeStreamForm.projectTitle.trim(),
        engine,
      });
      await load({ background: true });
      if (res.href) navigate(res.href);
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not start Code with Me stream.");
    } finally {
      setRouteBusy(false);
    }
  }

  async function handleRouteToShowdown(showdownSlug: string) {
    setRouteBusy(true);
    try {
      const res = await routeStudioLiveStream({ kind: "showdown", showdownSlug });
      await load({ background: true });
      if (res.href) navigate(res.href);
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not route stream into this Showdown.");
    } finally {
      setRouteBusy(false);
    }
  }

  async function handleUnrouteLive() {
    setRouteBusy(true);
    try {
      await routeStudioLiveStream({ kind: "unroute" });
      toast?.("Broadcast returned to private preview. Your OBS signal is still connected.");
      await load({ background: true });
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not unroute broadcast.");
    } finally {
      setRouteBusy(false);
    }
  }

  async function handleRespondShowdownInvite(showdownSlug: string, decision: "accept" | "decline") {
    setRouteBusy(true);
    try {
      await respondShowdownInvite(showdownSlug, decision);
      toast?.(
        decision === "accept"
          ? "Showdown invite accepted. You can route your live broadcast to your station."
          : "Showdown invite declined.",
      );
      await load({ background: true });
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not respond to Showdown invite.");
    } finally {
      setRouteBusy(false);
    }
  }

  async function handleSaveChannel(e: React.FormEvent) {
    e.preventDefault();
    setSavingChannel(true);
    try {
      const updated = await updateStudioChannel({
        title: channelForm.title.trim(),
        description: channelForm.description.trim(),
        pinnedItemKind: channelForm.pinnedKind || null,
        pinnedItemId: channelForm.pinnedKind ? channelForm.pinnedId || null : null,
      });
      setState(updated);
      toast?.("Channel settings saved.");
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not save channel settings.");
    } finally {
      setSavingChannel(false);
    }
  }

  async function handleConnectPayouts() {
    setPayoutBusy(true);
    try {
      const res = await startCreatorPayoutOnboarding("/workspace/channel?tab=monetization&payout=return");
      window.location.assign(res.url);
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not start Stripe payout setup.");
      setPayoutBusy(false);
    }
  }

  async function handleSaveMembershipPlan(e: React.FormEvent) {
    e.preventDefault();
    setSavingPlan(true);
    const priceCents = Math.round((Number(planForm.priceDollars) || 0) * 100);
    if (priceCents < 300 || priceCents > 10_000) {
      toast?.("Monthly membership price must be between $3 and $100.");
      setSavingPlan(false);
      return;
    }
    const perks = planForm.perksText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 6);
    try {
      await updateStudioMembershipPlan({
        enabled: planForm.enabled,
        title: planForm.title.trim(),
        description: planForm.description.trim(),
        priceCents,
        perks,
      });
      toast?.(
        planForm.enabled
          ? "Channel Membership is live on your channel."
          : "Channel Membership settings saved.",
      );
      await load();
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not save Channel Membership settings.");
    } finally {
      setSavingPlan(false);
    }
  }

  async function handleLaunchSpotlight(e: React.FormEvent) {
    e.preventDefault();
    const item = spotlights?.boostable.find(
      (entry) => `${entry.targetKind}:${entry.targetId}` === spotlightForm.selectedKey,
    );
    if (!item) {
      toast?.("Choose a published item to boost.");
      return;
    }
    setSpotlightBusy(true);
    try {
      const res = await createSpotlightBoostCheckout({
        targetKind: item.targetKind,
        targetId: item.targetId,
        placement: spotlightForm.placement,
        tierId: spotlightForm.tierId,
        ...(spotlightForm.summary.trim() ? { summary: spotlightForm.summary.trim() } : {}),
      });
      window.location.assign(res.checkoutUrl);
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not start Launch Boost checkout.");
      setSpotlightBusy(false);
    }
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast?.(`${label} copied.`);
    } catch {
      toast?.(`Could not copy ${label.toLowerCase()}.`);
    }
  }

  const ch = state?.channel;
  const quota = state?.quota;
  const routingStreams = state?.routingOptions?.streams ?? [];
  const routingShowdowns = state?.routingOptions?.showdowns ?? [];
  const activeRouteKind =
    ch?.liveRouteKind ??
    (ch?.activeShowdownSlug ? "showdown" : ch?.activeStreamSlug ? "code_with_me" : null);
  const isRoutedLive = ch?.liveStatus === "live" && Boolean(activeRouteKind);
  const activeDestinationHref =
    isRoutedLive && activeRouteKind === "showdown" && ch?.activeShowdownSlug
      ? `/showdowns/${encodeURIComponent(ch.activeShowdownSlug)}`
      : isRoutedLive && ch?.activeStreamSlug
        ? `/live/${encodeURIComponent(ch.activeStreamSlug)}`
        : null;
  const activeDestinationLabel =
    isRoutedLive && activeRouteKind === "showdown"
      ? "Open Showdown Arena"
      : isRoutedLive && activeRouteKind === "code_with_me"
        ? "Open Live Room"
        : null;

  return (
    <div className="fv-studio-stack">
      <PageHead
        variant="operational"
        title="My Channel"
        actions={
          ch ? (
            <div className="fv-row">
              <Link to={`/channel/${encodeURIComponent(ch.handle)}`} className="fv-btn fv-btn-sm">
                View Public Channel
              </Link>
              {isRoutedLive && activeDestinationHref && activeDestinationLabel && (
                <Link to={activeDestinationHref} className="fv-btn fv-btn-primary fv-btn-sm">
                  {activeDestinationLabel}
                </Link>
              )}
            </div>
          ) : undefined
        }
      />

      {error && <div className="fv-error" role="alert">{error}</div>}

      {loading || !state || !ch || !quota ? (
        <div className="fv-empty-box">
          <span className="fv-muted">{loading ? "Loading channel studio..." : "Channel studio unavailable."}</span>
        </div>
      ) : (
        <>
          {!state.providerConfigured && (
            <div className="fv-notice">
              Video uploads and live streaming are temporarily unavailable on this server. You can still update your channel details.
            </div>
          )}

          <div className="fv-studio-grid">
            <div className="fv-stat-box">
              <span className="fv-stat-label">Broadcast Status</span>
              <span className="fv-stat-value">
                {ch.liveStatus === "live"
                  ? activeRouteKind === "showdown"
                    ? "LIVE · Showdown"
                    : activeRouteKind === "code_with_me"
                      ? "LIVE · Code with Me"
                      : "LIVE · Private Preview"
                  : ch.liveStatus === "reconnecting"
                    ? "Reconnecting"
                    : "Offline"}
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

          {ch.liveStatus === "live" && (
            <section className="fv-route-panel" aria-label="Live broadcast destination">
              {isRoutedLive ? (
                <div className="fv-studio-head">
                  <div className="fv-stack-sm" style={{ gap: 4 }}>
                    <div className="fv-row">
                      <span className="fv-pill fv-pill-live">LIVE ON AIR</span>
                      <h2 className="fv-h2">
                        {activeRouteKind === "showdown"
                          ? `Broadcasting in Showdown${ch.activeShowdownSlot ? ` (Station 0${ch.activeShowdownSlot})` : ""}`
                          : "Broadcasting in Code with Me"}
                      </h2>
                    </div>
                    <p className="fv-muted" style={{ margin: 0, fontSize: 13 }}>
                      Your OBS stream is live to viewers now. You can return to private preview without disconnecting OBS.
                    </p>
                  </div>
                  <div className="fv-row">
                    {activeDestinationHref && activeDestinationLabel && (
                      <Link to={activeDestinationHref} className="fv-btn fv-btn-primary fv-btn-sm">
                        {activeDestinationLabel}
                      </Link>
                    )}
                    <button
                      type="button"
                      className="fv-btn fv-btn-sm"
                      disabled={routeBusy}
                      onClick={handleUnrouteLive}
                    >
                      {routeBusy ? "Updating..." : "Return to Private Preview"}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="fv-studio-head">
                    <div className="fv-stack-sm" style={{ gap: 4 }}>
                      <div className="fv-row">
                        <span className="fv-pill fv-pill-live">OBS CONNECTED</span>
                        <span className="fv-pill fv-pill-accent">PRIVATE PREVIEW</span>
                      </div>
                      <h2 className="fv-h2">Choose Where to Route Your Live Stream</h2>
                      <p className="fv-muted" style={{ margin: 0, fontSize: 13 }}>
                        Your signal is live from OBS and stays private here until you pick Code with Me or an invited Showdown.
                      </p>
                    </div>
                  </div>

                  {ch.livePlaybackUrl && (
                    <div className="fv-route-preview">
                      <FoundryVideoPlayer
                        src={ch.livePlaybackUrl}
                        title="Private OBS preview"
                        isLive
                        muted
                        autoPlay
                      />
                    </div>
                  )}

                  <div className="fv-route-grid">
                    <div className="fv-route-card">
                      <div>
                        <span className="fv-kicker">DESTINATION 1</span>
                        <h3 className="fv-h2" style={{ marginTop: 4 }}>Code with Me</h3>
                      </div>

                      {routingStreams.length > 0 && (
                        <div className="fv-stack-sm">
                          <span className="fv-label">Your scheduled rooms</span>
                          {routingStreams.map((room) => (
                            <div key={room.id} className="fv-route-list-row">
                              <div className="fv-stack-sm" style={{ gap: 2 }}>
                                <strong>{room.title}</strong>
                                <span className="fv-muted" style={{ fontSize: 12 }}>
                                  {room.projectTitle}
                                </span>
                              </div>
                              <button
                                type="button"
                                className="fv-btn fv-btn-primary fv-btn-sm"
                                disabled={routeBusy}
                                onClick={() => handleRouteToExistingStream(room.slug)}
                              >
                                Go Live Here
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <form className="fv-stack-sm" onSubmit={handleRouteToNewCodeWithMe}>
                        <div className="fv-field">
                          <label className="fv-label" htmlFor="fv-route-title">Stream title</label>
                          <input
                            id="fv-route-title"
                            className="fv-input"
                            required
                            maxLength={120}
                            placeholder="Enter stream title"
                            value={routeStreamForm.title}
                            onChange={(e) =>
                              setRouteStreamForm((prev) => ({ ...prev, title: e.target.value }))
                            }
                          />
                        </div>
                        <div className="fv-field">
                          <label className="fv-label" htmlFor="fv-route-project">Game or project</label>
                          <input
                            id="fv-route-project"
                            className="fv-input"
                            required
                            maxLength={100}
                            placeholder="Enter project or game name"
                            value={routeStreamForm.projectTitle}
                            onChange={(e) =>
                              setRouteStreamForm((prev) => ({ ...prev, projectTitle: e.target.value }))
                            }
                          />
                        </div>
                        <div className="fv-field">
                          <label className="fv-label" htmlFor="fv-route-engine">Engine</label>
                          <select
                            id="fv-route-engine"
                            className="fv-select"
                            required
                            value={routeStreamForm.engine}
                            onChange={(e) =>
                              setRouteStreamForm((prev) => ({
                                ...prev,
                                engine: e.target.value,
                                engineOther: e.target.value === OTHER_OPTION_VALUE ? prev.engineOther : "",
                              }))
                            }
                          >
                            <option value="">Select an engine</option>
                            {ENGINE_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                            <option value={OTHER_OPTION_VALUE}>Other</option>
                          </select>
                          {routeStreamForm.engine === OTHER_OPTION_VALUE && (
                            <input
                              className="fv-input"
                              required
                              placeholder="Enter engine name"
                              aria-label="Custom engine"
                              value={routeStreamForm.engineOther}
                              onChange={(e) =>
                                setRouteStreamForm((prev) => ({ ...prev, engineOther: e.target.value }))
                              }
                            />
                          )}
                        </div>
                        <button type="submit" className="fv-btn fv-btn-primary" disabled={routeBusy}>
                          {routeBusy ? "Going live..." : "Go Live in Code with Me"}
                        </button>
                      </form>
                    </div>

                    <div className="fv-route-card">
                      <div>
                        <span className="fv-kicker">DESTINATION 2</span>
                        <h3 className="fv-h2" style={{ marginTop: 4 }}>Join a Showdown</h3>
                      </div>

                      {routingShowdowns.length === 0 ? (
                        <div className="fv-stack-sm">
                          <p className="fv-muted" style={{ margin: 0, fontSize: 13 }}>
                            You can join a Showdown once the host invites your handle or approves your application for an open station.
                          </p>
                          <Link to="/showdowns" className="fv-btn fv-btn-sm">
                            Browse Showdowns
                          </Link>
                        </div>
                      ) : (
                        <div className="fv-stack-sm">
                          {routingShowdowns.map((sd) => (
                            <div key={sd.id} className="fv-route-list-row">
                              <div className="fv-stack-sm" style={{ gap: 2 }}>
                                <div className="fv-row">
                                  <strong>{sd.theme}</strong>
                                  <span className="fv-pill">Station 0{sd.slot}</span>
                                  {sd.inviteStatus === "invited" && (
                                    <span className="fv-pill fv-pill-accent">Pending Invite</span>
                                  )}
                                </div>
                                <span className="fv-muted" style={{ fontSize: 12 }}>
                                  {sd.gameTitle}
                                </span>
                              </div>
                              <div className="fv-row">
                                {sd.inviteStatus === "accepted" ? (
                                  <button
                                    type="button"
                                    className="fv-btn fv-btn-primary fv-btn-sm"
                                    disabled={routeBusy}
                                    onClick={() => handleRouteToShowdown(sd.slug)}
                                  >
                                    Join Station 0{sd.slot}
                                  </button>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      className="fv-btn fv-btn-primary fv-btn-sm"
                                      disabled={routeBusy}
                                      onClick={() => handleRespondShowdownInvite(sd.slug, "accept")}
                                    >
                                      Accept Invite
                                    </button>
                                    <button
                                      type="button"
                                      className="fv-btn fv-btn-sm fv-btn-danger"
                                      disabled={routeBusy}
                                      onClick={() => handleRespondShowdownInvite(sd.slug, "decline")}
                                    >
                                      Decline
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </section>
          )}

          <div ref={tabsRef} className="fv-tabs" role="tablist" aria-label="Channel studio sections">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "videos"}
              className={`fv-tab ${tab === "videos" ? "is-active" : ""}`}
              onClick={() => selectTab("videos")}
            >
              Videos &amp; Upload ({state.videos.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "live"}
              className={`fv-tab ${tab === "live" ? "is-active" : ""}`}
              onClick={() => selectTab("live")}
            >
              Go Live (OBS Setup)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "monetization"}
              className={`fv-tab ${tab === "monetization" ? "is-active" : ""}`}
              onClick={() => selectTab("monetization")}
            >
              Earnings &amp; Membership
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "settings"}
              className={`fv-tab ${tab === "settings" ? "is-active" : ""}`}
              onClick={() => selectTab("settings")}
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
                            onClick={() => setPendingDeleteVideo(v)}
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
                    Stream from OBS Studio into Foundry. Once OBS connects, this page updates automatically so you can route your feed to Code with Me or an invited Showdown.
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

                  {ch.liveStatus !== "live" && routingShowdowns.length > 0 && (
                    <div className="fv-route-card">
                      <span className="fv-kicker">YOUR SHOWDOWN STATIONS</span>
                      {routingShowdowns.map((sd) => (
                        <div key={sd.id} className="fv-route-list-row">
                          <div className="fv-stack-sm" style={{ gap: 2 }}>
                            <div className="fv-row">
                              <strong>{sd.theme}</strong>
                              <span className="fv-pill">Station 0{sd.slot}</span>
                              <span className="fv-pill fv-pill-accent">
                                {sd.inviteStatus === "accepted" ? "Accepted" : "Invited"}
                              </span>
                            </div>
                            <span className="fv-muted" style={{ fontSize: 12 }}>
                              Start OBS to route your live feed into Station 0{sd.slot}.
                            </span>
                          </div>
                          <div className="fv-row">
                            {sd.inviteStatus === "invited" ? (
                              <>
                                <button
                                  type="button"
                                  className="fv-btn fv-btn-primary fv-btn-sm"
                                  disabled={routeBusy}
                                  onClick={() => handleRespondShowdownInvite(sd.slug, "accept")}
                                >
                                  Accept Invite
                                </button>
                                <button
                                  type="button"
                                  className="fv-btn fv-btn-sm fv-btn-danger"
                                  disabled={routeBusy}
                                  onClick={() => handleRespondShowdownInvite(sd.slug, "decline")}
                                >
                                  Decline
                                </button>
                              </>
                            ) : (
                              <Link to={`/showdowns/${encodeURIComponent(sd.slug)}`} className="fv-btn fv-btn-sm">
                                Open Arena
                              </Link>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {tab === "monetization" && (
            <div className="fv-studio-stack">
              <section className="fv-studio-panel">
                <div className="fv-studio-head">
                  <div>
                    <h2 className="fv-h2">Stripe Payout Account</h2>
                    <p className="fv-muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
                      Tips, Channel Memberships, and paid Micro-Sprint pledges pay straight to your unified Foundry Stripe Connect account.
                    </p>
                  </div>
                  <span className={`fv-pill ${monetization?.payout.ready ? "fv-pill-accent" : ""}`}>
                    {monetization?.payout.ready
                      ? "Payouts Ready"
                      : monetization?.payout.connected
                        ? "Setup Incomplete"
                        : "Not Connected"}
                  </span>
                </div>

                {monetization ? (
                  <>
                    <div className="fv-studio-grid">
                      <div className="fv-stat-box">
                        <span className="fv-stat-label">Your Creator Share</span>
                        <span className="fv-stat-value">{monetization.payout.creatorSharePercent}%</span>
                        <span className="fv-muted" style={{ fontSize: 11.5 }}>
                          {monetization.payout.tierName} plan ({monetization.payout.feePercent}% Foundry fee)
                        </span>
                      </div>
                      <div className="fv-stat-box">
                        <span className="fv-stat-label">Active Members</span>
                        <span className="fv-stat-value">{monetization.summary.activeMemberCount}</span>
                        <span className="fv-muted" style={{ fontSize: 11.5 }}>
                          {formatSupportDollars(monetization.summary.estimatedMrrCents)}/mo recurring
                        </span>
                      </div>
                      <div className="fv-stat-box">
                        <span className="fv-stat-label">Tips Received</span>
                        <span className="fv-stat-value">{formatSupportDollars(monetization.summary.tipsGrossCents)}</span>
                        <span className="fv-muted" style={{ fontSize: 11.5 }}>
                          {monetization.summary.tipsCount} tip{monetization.summary.tipsCount === 1 ? "" : "s"}
                        </span>
                      </div>
                      <div className="fv-stat-box">
                        <span className="fv-stat-label">Sprint Backing</span>
                        <span className="fv-stat-value">{formatSupportDollars(monetization.summary.sprintGrossCents)}</span>
                        <span className="fv-muted" style={{ fontSize: 11.5 }}>
                          {monetization.summary.sprintPledgesCount} paid pledge{monetization.summary.sprintPledgesCount === 1 ? "" : "s"}
                        </span>
                      </div>
                      <div className="fv-stat-box">
                        <span className="fv-stat-label">Gifted Subs</span>
                        <span className="fv-stat-value">
                          {formatSupportDollars(monetization.summary.giftsGrossCents ?? 0)}
                        </span>
                        <span className="fv-muted" style={{ fontSize: 11.5 }}>
                          {monetization.summary.giftsCount ?? 0} gifted sub
                          {(monetization.summary.giftsCount ?? 0) === 1 ? "" : "s"}
                        </span>
                      </div>
                      <div className="fv-stat-box">
                        <span className="fv-stat-label">Live Boosts &amp; Showdowns</span>
                        <span className="fv-stat-value">
                          {formatSupportDollars(monetization.summary.liveInteractionsGrossCents ?? 0)}
                        </span>
                        <span className="fv-muted" style={{ fontSize: 11.5 }}>
                          {monetization.summary.liveInteractionsCount ?? 0} interaction
                          {(monetization.summary.liveInteractionsCount ?? 0) === 1 ? "" : "s"}
                        </span>
                      </div>
                      <div className="fv-stat-box">
                        <span className="fv-stat-label">Workshop Tickets</span>
                        <span className="fv-stat-value">
                          {formatSupportDollars(monetization.summary.ticketsGrossCents ?? 0)}
                        </span>
                        <span className="fv-muted" style={{ fontSize: 11.5 }}>
                          {monetization.summary.ticketsCount ?? 0} ticket
                          {(monetization.summary.ticketsCount ?? 0) === 1 ? "" : "s"}
                        </span>
                      </div>
                    </div>

                    {!monetization.payout.ready && (
                      <div className="fv-notice">
                        {monetization.payout.reason ||
                          "Connect Stripe once to accept tips, monthly channel memberships, and paid Micro-Sprint pledges."}
                      </div>
                    )}

                    <div className="fv-row">
                      {!monetization.payout.ready && monetization.payout.paymentsConfigured && (
                        <button
                          type="button"
                          className="fv-btn fv-btn-primary"
                          disabled={payoutBusy}
                          onClick={handleConnectPayouts}
                        >
                          {payoutBusy
                            ? "Opening Stripe..."
                            : monetization.payout.connected
                              ? "Finish Stripe Setup"
                              : "Connect Stripe Payouts"}
                        </button>
                      )}
                      <Link to="/workspace/billing" className="fv-btn fv-btn-sm">
                        Billing &amp; Plan
                      </Link>
                    </div>
                  </>
                ) : (
                  <p className="fv-muted" style={{ margin: 0, fontSize: 13 }}>
                    Monetization details are unavailable right now.
                  </p>
                )}
              </section>

              <form className="fv-studio-panel" onSubmit={handleSaveMembershipPlan}>
                <div className="fv-studio-head">
                  <div>
                    <h2 className="fv-h2">Channel Membership Tier</h2>
                    <p className="fv-muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
                      Offer an optional monthly membership on your channel. Members receive a Member badge across your videos and Code with Me live chat.
                    </p>
                  </div>
                </div>

                <label className="fv-checkbox-row">
                  <input
                    type="checkbox"
                    checked={planForm.enabled}
                    disabled={!monetization?.payout.ready && !planForm.enabled}
                    onChange={(e) => setPlanForm({ ...planForm, enabled: e.target.checked })}
                  />
                  <span>Enable monthly Channel Membership on my public channel</span>
                </label>

                <div className="fv-form-grid">
                  <div className="fv-field">
                    <label className="fv-label" htmlFor="fv-plan-title">Tier name</label>
                    <input
                      id="fv-plan-title"
                      className="fv-input"
                      required
                      minLength={2}
                      maxLength={60}
                      value={planForm.title}
                      onChange={(e) => setPlanForm({ ...planForm, title: e.target.value })}
                    />
                  </div>
                  <div className="fv-field">
                    <label className="fv-label" htmlFor="fv-plan-price">Monthly price (USD, $3 to $100)</label>
                    <input
                      id="fv-plan-price"
                      type="number"
                      min={3}
                      max={100}
                      step="1"
                      className="fv-input"
                      required
                      value={planForm.priceDollars}
                      onChange={(e) => setPlanForm({ ...planForm, priceDollars: e.target.value })}
                    />
                  </div>
                </div>

                <div className="fv-field">
                  <label className="fv-label" htmlFor="fv-plan-desc">Description</label>
                  <input
                    id="fv-plan-desc"
                    className="fv-input"
                    maxLength={280}
                    placeholder="What monthly members help fund on your channel"
                    value={planForm.description}
                    onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                  />
                </div>

                <div className="fv-field">
                  <label className="fv-label" htmlFor="fv-plan-perks">Member perks (one per line, up to 6)</label>
                  <textarea
                    id="fv-plan-perks"
                    className="fv-textarea"
                    value={planForm.perksText}
                    onChange={(e) => setPlanForm({ ...planForm, perksText: e.target.value })}
                  />
                </div>

                <div className="fv-row">
                  <button type="submit" className="fv-btn fv-btn-primary fv-save-btn" disabled={savingPlan}>
                    {savingPlan ? "Saving..." : "Save Channel Membership"}
                  </button>
                </div>
              </form>

              {spotlights && (
                <section className="fv-studio-panel" aria-label="Self-Serve Launch Boosts">
                  <div className="fv-studio-head">
                    <div>
                      <h2 className="fv-h2">Launch Boosts &amp; Spotlight Slots</h2>
                      <p className="fv-muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
                        Feature your published Glint game, Marketplace product, project, or video across Foundry. Clearly labeled Sponsored with live impression and click tracking.
                      </p>
                    </div>
                  </div>

                  {spotlights.boostable.length === 0 ? (
                    <p className="fv-muted" style={{ margin: 0, fontSize: 13 }}>
                      Publish a project, Glint game, Marketplace item, or public video to unlock self-serve Spotlight placements.
                    </p>
                  ) : (
                    <form className="fv-stack-sm" onSubmit={handleLaunchSpotlight}>
                      <div className="fv-form-grid">
                        <div className="fv-field">
                          <label className="fv-label" htmlFor="fv-spot-item">Item to feature</label>
                          <select
                            id="fv-spot-item"
                            className="fv-select"
                            value={spotlightForm.selectedKey}
                            onChange={(e) => {
                              const nextKey = e.target.value;
                              const match = spotlights.boostable.find(
                                (b) => `${b.targetKind}:${b.targetId}` === nextKey,
                              );
                              setSpotlightForm((prev) => ({
                                ...prev,
                                selectedKey: nextKey,
                                placement: match?.defaultPlacement ?? prev.placement,
                              }));
                            }}
                          >
                            {spotlights.boostable.map((item) => (
                              <option
                                key={`${item.targetKind}:${item.targetId}`}
                                value={`${item.targetKind}:${item.targetId}`}
                              >
                                [{item.targetKind.toUpperCase()}] {item.title}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="fv-field">
                          <label className="fv-label" htmlFor="fv-spot-placement">Placement slot</label>
                          <select
                            id="fv-spot-placement"
                            className="fv-select"
                            value={spotlightForm.placement}
                            onChange={(e) =>
                              setSpotlightForm((prev) => ({
                                ...prev,
                                placement: e.target.value as SpotlightPlacement,
                              }))
                            }
                          >
                            <option value="project-discovery">Discover Projects</option>
                            <option value="marketplace">Marketplace</option>
                            <option value="watch">Live &amp; Play Watch</option>
                            <option value="learning">Courses &amp; Learning</option>
                          </select>
                        </div>
                      </div>

                      <div className="fv-field">
                        <span className="fv-label">Intro pricing tier</span>
                        <div className="fv-row">
                          {(["3d", "7d", "14d"] as const).map((tierKey) => {
                            const tier = spotlights.tiers[tierKey];
                            if (!tier) return null;
                            return (
                              <button
                                key={tierKey}
                                type="button"
                                className={`fv-btn fv-btn-sm ${spotlightForm.tierId === tierKey ? "fv-btn-primary" : ""}`}
                                onClick={() => setSpotlightForm((prev) => ({ ...prev, tierId: tierKey }))}
                              >
                                {tier.label} · {formatSupportDollars(tier.amountCents)}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="fv-field">
                        <label className="fv-label" htmlFor="fv-spot-summary">Short pitch (optional)</label>
                        <input
                          id="fv-spot-summary"
                          className="fv-input"
                          maxLength={180}
                          placeholder="One-line highlight shown on the Sponsored card"
                          value={spotlightForm.summary}
                          onChange={(e) =>
                            setSpotlightForm((prev) => ({ ...prev, summary: e.target.value }))
                          }
                        />
                      </div>

                      <div className="fv-row">
                        <button
                          type="submit"
                          className="fv-btn fv-btn-primary fv-btn-sm"
                          disabled={spotlightBusy || !spotlights.paymentsConfigured}
                        >
                          {spotlightBusy
                            ? "Opening Stripe..."
                            : `Boost for ${formatSupportDollars(spotlights.tiers[spotlightForm.tierId]?.amountCents ?? 900)}`}
                        </button>
                        {!spotlights.paymentsConfigured && (
                          <span className="fv-muted" style={{ fontSize: 12 }}>
                            Stripe checkout is not configured in this environment.
                          </span>
                        )}
                      </div>
                    </form>
                  )}

                  {spotlights.boosts.length > 0 && (
                    <div className="fv-stack-sm" style={{ marginTop: 12 }}>
                      <span className="fv-label">Your Launch Boosts ({spotlights.boosts.length})</span>
                      {spotlights.boosts.map((b) => (
                        <div key={b.id} className="fv-support-ledger-row">
                          <div className="fv-stack-sm" style={{ gap: 2 }}>
                            <div className="fv-row">
                              <strong>{b.title}</strong>
                              <span className={`fv-pill ${b.status === "active" ? "fv-pill-accent" : ""}`}>
                                {b.status}
                              </span>
                              <span className="fv-pill">{b.placement}</span>
                            </div>
                            <span className="fv-mono fv-muted" style={{ fontSize: 12 }}>
                              {b.impressions.toLocaleString("en-US")} views · {b.clicks.toLocaleString("en-US")} clicks
                              {b.endsAt ? ` · ends ${new Date(b.endsAt).toLocaleDateString()}` : ""}
                            </span>
                          </div>
                          <span className="fv-mono" style={{ fontSize: 12.5 }}>
                            {formatSupportDollars(b.amountCents)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {monetization &&
                (monetization.recentTips.length > 0 ||
                  monetization.members.length > 0 ||
                  monetization.recentSprintPledges.length > 0 ||
                  (monetization.recentGifts?.length ?? 0) > 0 ||
                  (monetization.recentTickets?.length ?? 0) > 0) && (
                <section className="fv-studio-panel">
                  <h2 className="fv-h2">Recent Support Activity</h2>
                  {monetization.members.length > 0 && (
                    <div className="fv-stack-sm">
                      <span className="fv-label">Channel Members ({monetization.members.length})</span>
                      {monetization.members.map((m) => (
                        <div key={m.id} className="fv-support-ledger-row">
                          <div className="fv-row">
                            <strong>{m.subscriberName}</strong>
                            <span className="fv-mono fv-muted" style={{ fontSize: 12 }}>@{m.subscriberHandle}</span>
                            <span className="fv-pill fv-pill-accent">{m.planTitle}</span>
                          </div>
                          <span className="fv-mono" style={{ fontSize: 12.5 }}>
                            {m.giftedByHandle
                              ? `Gifted by @${m.giftedByHandle}`
                              : `${formatSupportDollars(m.priceCents)}/mo · ${m.cancelAtPeriodEnd ? "Ending" : m.status}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {(monetization.recentGifts?.length ?? 0) > 0 && (
                    <div className="fv-stack-sm">
                      <span className="fv-label">Gifted Channel Subs ({monetization.recentGifts!.length})</span>
                      {monetization.recentGifts!.map((g) => (
                        <div key={g.id} className="fv-support-ledger-row">
                          <div className="fv-row">
                            <strong>{g.gifterName}</strong>
                            <span className="fv-mono fv-muted" style={{ fontSize: 12 }}>@{g.gifterHandle}</span>
                            <span className="fv-muted" style={{ fontSize: 12 }}>
                              gifted {g.quantity} sub{g.quantity === 1 ? "" : "s"}
                            </span>
                          </div>
                          <span className="fv-pill fv-pill-accent">{formatSupportDollars(g.totalCents)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {(monetization.recentTickets?.length ?? 0) > 0 && (
                    <div className="fv-stack-sm">
                      <span className="fv-label">Workshop Ticket Sales ({monetization.recentTickets!.length})</span>
                      {monetization.recentTickets!.map((tk) => (
                        <div key={tk.id} className="fv-support-ledger-row">
                          <div className="fv-row">
                            <strong>{tk.buyerName}</strong>
                            <span className="fv-mono fv-muted" style={{ fontSize: 12 }}>@{tk.buyerHandle}</span>
                            <Link to={`/watch/${encodeURIComponent(tk.videoId)}`} className="fv-back-link">
                              {tk.videoTitle}
                            </Link>
                          </div>
                          <span className="fv-pill fv-pill-accent">{formatSupportDollars(tk.amountCents)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {monetization.recentTips.length > 0 && (
                    <div className="fv-stack-sm">
                      <span className="fv-label">Recent Tips ({monetization.recentTips.length})</span>
                      {monetization.recentTips.map((t) => (
                        <div key={t.id} className="fv-support-ledger-row">
                          <div className="fv-stack-sm" style={{ gap: 2 }}>
                            <div className="fv-row">
                              <strong>{t.tipperName}</strong>
                              <span className="fv-mono fv-muted" style={{ fontSize: 12 }}>@{t.tipperHandle}</span>
                              <span className="fv-muted" style={{ fontSize: 12 }}>on {t.targetLabel}</span>
                            </div>
                            {t.message && <span className="fv-muted" style={{ fontSize: 12.5 }}>{t.message}</span>}
                          </div>
                          <span className="fv-pill fv-pill-tip">{formatSupportDollars(t.amountCents)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {monetization.recentSprintPledges.length > 0 && (
                    <div className="fv-stack-sm">
                      <span className="fv-label">Paid Sprint Pledges ({monetization.recentSprintPledges.length})</span>
                      {monetization.recentSprintPledges.map((p) => (
                        <div key={p.id} className="fv-support-ledger-row">
                          <div className="fv-row">
                            <strong>{p.backerName}</strong>
                            <span className="fv-mono fv-muted" style={{ fontSize: 12 }}>@{p.backerHandle}</span>
                            <Link to={`/sprints/${encodeURIComponent(p.sprintSlug)}`} className="fv-back-link">
                              {p.sprintTitle}
                            </Link>
                          </div>
                          <span className="fv-pill fv-pill-accent">{formatSupportDollars(p.amountCents)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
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
                <button type="submit" className="fv-btn fv-btn-primary fv-save-btn" disabled={savingChannel}>
                  {savingChannel ? "Saving..." : "Save channel settings"}
                </button>
              </div>
            </form>
          )}
        </>
      )}

      {pendingDeleteVideo && (
        <Confirm
          title="Delete video?"
          body={`Permanently delete "${pendingDeleteVideo.title}" from your channel? This removes the video and cannot be undone.`}
          confirmLabel="Delete video"
          onClose={() => setPendingDeleteVideo(null)}
          onConfirm={() => handleDeleteVideo(pendingDeleteVideo.id)}
        />
      )}
    </div>
  );
}
