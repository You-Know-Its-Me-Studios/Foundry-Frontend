import { API_BASE, request } from "../services/api";
import type {
  BuildTogetherRoom,
  CreatorShowdown,
  CreatorSprintSummary,
  CreatorStream,
  EpisodicSeriesSummary,
} from "../creator-platform/api";
import type { PublicSupportSummary } from "./monetizationApi";

export type VideoCategory = "devlog" | "gameplay" | "tutorial" | "showcase" | "replay" | "other";
export type VideoVisibility = "public" | "unlisted" | "private";
export type VideoAccessMode = "free" | "ticket" | "members";
export type VideoStatus = "uploading" | "processing" | "ready" | "errored" | "removed";
export type LiveChannelStatus = "offline" | "live" | "reconnecting" | "errored";
export type LiveRouteKind = "code_with_me" | "showdown";
export type PinnedItemKind = "game" | "product" | "project";

export const VIDEO_CATEGORY_OPTIONS: { value: VideoCategory; label: string }[] = [
  { value: "devlog", label: "Devlog" },
  { value: "gameplay", label: "Gameplay" },
  { value: "tutorial", label: "Tutorial" },
  { value: "showcase", label: "Showcase" },
  { value: "replay", label: "Stream Replay" },
  { value: "other", label: "Other" },
];

export interface VideoCreatorSummary {
  id: string;
  handle: string;
  name: string;
  avatar?: string;
  channelTitle?: string;
}

export interface CreatorVideoItem {
  id: string;
  ownerId: string;
  channelId: string;
  source: "upload" | "stream_replay";
  status: VideoStatus;
  errorMessage: string | null;
  title: string;
  description: string;
  tags: string[];
  category: VideoCategory;
  visibility: VideoVisibility;
  accessMode?: VideoAccessMode;
  ticketPriceCents?: number | null;
  membersIncluded?: boolean;
  viewerHasAccess?: boolean;
  durationSeconds: number | null;
  aspectRatio: string | null;
  playbackUrl: string | null;
  thumbnailUrl: string | null;
  linkedStreamSlug: string | null;
  linkedShowdownSlug?: string | null;
  linkedGameSlug: string | null;
  linkedProductId: string | null;
  linkedProjectId: string | null;
  viewCount: number;
  commentCount: number;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  creator: VideoCreatorSummary;
}

export interface PinnedChannelItem {
  kind: PinnedItemKind;
  id: string;
  title: string;
  href: string;
}

export interface VideoCommentItem {
  id: string;
  videoId: string;
  authorId: string;
  authorHandle: string;
  authorName: string;
  body: string;
  authorIsMember?: boolean;
  createdAt: string;
}

export interface VideoDetailResponse {
  video: CreatorVideoItem;
  isOwner: boolean;
  channel: {
    id: string;
    ownerId: string;
    handle: string;
    name: string;
    avatar?: string;
    title: string;
    description: string;
    liveStatus: LiveChannelStatus;
    liveRouteKind?: LiveRouteKind | null;
    livePlaybackUrl: string | null;
    activeStreamSlug: string | null;
    activeShowdownSlug?: string | null;
    followers: number;
    viewerFollows: boolean;
    pinnedItem: PinnedChannelItem | null;
  };
  comments: VideoCommentItem[];
  related: CreatorVideoItem[];
  support?: PublicSupportSummary;
}

export interface StudioRoutingStreamOption {
  id: string;
  slug: string;
  title: string;
  projectTitle: string;
  status: string;
}

export interface StudioRoutingShowdownOption {
  id: string;
  slug: string;
  theme: string;
  status: string;
  slot: 1 | 2 | 3 | 4;
  gameTitle: string;
  inviteStatus: "invited" | "accepted" | "declined";
  isHost: boolean;
}

export interface StudioStateResponse {
  providerConfigured: boolean;
  providerName: string;
  channel: {
    id: string;
    ownerId: string;
    handle: string;
    name: string;
    title: string;
    description: string;
    pinnedItem: PinnedChannelItem | null;
    hasLiveInput: boolean;
    ingestUrl: string | null;
    streamKeyLast4: string | null;
    liveStatus: LiveChannelStatus;
    liveRouteKind?: LiveRouteKind | null;
    livePlaybackUrl: string | null;
    activeStreamSlug: string | null;
    activeShowdownSlug?: string | null;
    activeShowdownSlot?: 1 | 2 | 3 | 4 | null;
    liveStartedAt: string | null;
    lastConnectedAt: string | null;
  };
  routingOptions?: {
    streams: StudioRoutingStreamOption[];
    showdowns: StudioRoutingShowdownOption[];
  };
  quota: {
    tier: string;
    usedStoredMinutes: number;
    maxStoredMinutes: number;
    maxUploadMinutes: number;
    maxLiveMinutesPerSession: number;
    replayRetentionDays: number | null;
  };
  videos: CreatorVideoItem[];
  linkable: {
    games: { id: string; slug: string; title: string }[];
    products: { id: string; slug: string; title: string }[];
    projects: { id: string; title: string }[];
  };
}

export interface PublicChannelResponse {
  channel: {
    id: string;
    ownerId: string;
    handle: string;
    name: string;
    avatar?: string;
    title: string;
    description: string;
    liveStatus: LiveChannelStatus;
    liveRouteKind?: LiveRouteKind | null;
    livePlaybackUrl: string | null;
    activeStreamSlug: string | null;
    activeShowdownSlug?: string | null;
    activeShowdownSlot?: 1 | 2 | 3 | 4 | null;
    liveStartedAt: string | null;
    followers: number;
    viewerFollows: boolean;
    isOwner: boolean;
    prooflineEarned: boolean;
    pinnedItem: PinnedChannelItem | null;
  };
  videos: CreatorVideoItem[];
  streams: CreatorStream[];
  games: {
    id: string;
    slug: string;
    title: string;
    summary: string;
    free: boolean;
    priceCents: number;
    genres: string[];
  }[];
  products: {
    id: string;
    slug: string;
    title: string;
    summary: string;
    category: string;
    free: boolean;
    priceCents: number;
  }[];
  support?: PublicSupportSummary;
}

export interface WatchLiveItem {
  channelId: string;
  handle: string;
  name: string;
  avatar?: string;
  channelTitle: string;
  routeKind?: LiveRouteKind;
  title: string;
  projectTitle: string | null;
  engine: string | null;
  streamSlug: string | null;
  showdownSlug?: string | null;
  playbackUrl: string | null;
  thumbnailUrl: string | null;
  startedAt: string | null;
  viewerCount?: number;
}

export type WatchShowdownItem = Omit<CreatorShowdown, "builders"> & {
  viewerCount?: number;
  finalVoteCount?: number;
  builders: (CreatorShowdown["builders"][number] & {
    liveThumbnailUrl?: string | null;
  })[];
};

export type WatchSort = "newest" | "views" | "oldest";

export interface WatchFeedResponse {
  liveNow: WatchLiveItem[];
  videos: CreatorVideoItem[];
  showdowns: WatchShowdownItem[];
  buildTogether: BuildTogetherRoom[];
  sprints: CreatorSprintSummary[];
  series: EpisodicSeriesSummary[];
  counts: {
    liveNow: number;
    videos: number;
    showdowns: number;
    buildTogether: number;
    sprints: number;
    series: number;
  };
}

export function formatDuration(seconds: number | null | undefined): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) return "";
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function getWatchFeed(params: { category?: string; q?: string; sort?: WatchSort } = {}) {
  const qs = new URLSearchParams();
  if (params.category && params.category !== "all") qs.set("category", params.category);
  if (params.q && params.q.trim()) qs.set("q", params.q.trim());
  if (params.sort && params.sort !== "newest") qs.set("sort", params.sort);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return request<WatchFeedResponse>(`/video/watch${suffix}`);
}

export function getVideoDetail(videoId: string) {
  return request<VideoDetailResponse>(`/video/videos/${encodeURIComponent(videoId)}`);
}

export function recordVideoView(videoId: string) {
  return request<{ counted: boolean; viewCount: number }>(
    `/video/videos/${encodeURIComponent(videoId)}/view`,
    "POST",
  );
}

export function postVideoComment(videoId: string, body: string) {
  return request<{ comment: VideoCommentItem }>(
    `/video/videos/${encodeURIComponent(videoId)}/comments`,
    "POST",
    { body },
  );
}

export function deleteVideoComment(videoId: string, commentId: string) {
  return request<{ ok: true }>(
    `/video/videos/${encodeURIComponent(videoId)}/comments/${encodeURIComponent(commentId)}`,
    "DELETE",
  );
}

export function getPublicChannel(handle: string) {
  return request<PublicChannelResponse>(`/video/channels/${encodeURIComponent(handle)}`);
}

export function setChannelFollow(handle: string, on: boolean) {
  return request<{ following: boolean; followers: number }>(
    `/video/channels/${encodeURIComponent(handle)}/follow`,
    "PUT",
    { on },
  );
}

export function getVideoStudioState() {
  return request<StudioStateResponse>("/video/studio");
}

export function updateStudioChannel(payload: {
  title?: string;
  description?: string;
  pinnedItemKind?: PinnedItemKind | null;
  pinnedItemId?: string | null;
}) {
  return request<StudioStateResponse>("/video/studio/channel", "PATCH", payload);
}

export function provisionStudioLiveInput() {
  return request<{
    alreadyProvisioned: boolean;
    ingestUrl: string;
    streamKey?: string;
    streamKeyLast4: string | null;
    livePlaybackUrl: string | null;
    liveStatus: LiveChannelStatus;
  }>("/video/studio/live-input", "POST", {});
}

export function revealStudioStreamKey() {
  return request<{
    ingestUrl: string;
    streamKey: string;
    streamKeyLast4: string;
    livePlaybackUrl: string | null;
  }>("/video/studio/stream-key");
}

export function rotateStudioStreamKey() {
  return request<{
    ingestUrl: string;
    streamKey: string;
    streamKeyLast4: string;
  }>("/video/studio/stream-key/rotate", "POST", {});
}

export type RouteLiveStreamPayload =
  | {
      kind: "code_with_me";
      streamSlug?: string;
      title?: string;
      projectTitle?: string;
      description?: string;
      engine?: string;
      aiTool?: string;
      artTool?: string;
      dayDurationHours?: number;
    }
  | {
      kind: "showdown";
      showdownSlug: string;
    }
  | {
      kind: "unroute";
    };

export function routeStudioLiveStream(payload: RouteLiveStreamPayload) {
  return request<{
    routeKind: LiveRouteKind | null;
    slug: string | null;
    slot?: 1 | 2 | 3 | 4;
    href: string | null;
  }>("/video/studio/route-live", "POST", payload);
}

export function subscribeStudioEvents(onUpdate: () => void): () => void {
  if (typeof window === "undefined" || typeof EventSource === "undefined") return () => {};
  let source: EventSource | null = null;
  try {
    source = new EventSource(`${API_BASE}/video/studio/events`, { withCredentials: true });
    source.addEventListener("update", onUpdate);
  } catch {
    return () => {};
  }
  return () => {
    source?.close();
  };
}

export function createStudioDirectUpload(payload: {
  title: string;
  description?: string;
  category?: VideoCategory;
  visibility?: VideoVisibility;
  accessMode?: VideoAccessMode;
  ticketPriceCents?: number | null;
  membersIncluded?: boolean;
  tags?: string[];
  linkedGameSlug?: string | null;
  linkedProductId?: string | null;
  linkedProjectId?: string | null;
}) {
  return request<{
    video: CreatorVideoItem;
    uploadUrl: string;
    uploadId: string;
    maxUploadMinutes: number;
  }>("/video/studio/uploads", "POST", payload);
}

export function syncStudioUpload(videoId: string) {
  return request<{ video: CreatorVideoItem }>(
    `/video/studio/uploads/${encodeURIComponent(videoId)}/sync`,
    "POST",
    {},
  );
}

export function updateStudioVideo(
  videoId: string,
  payload: {
    title?: string;
    description?: string;
    category?: VideoCategory;
    visibility?: VideoVisibility;
    accessMode?: VideoAccessMode;
    ticketPriceCents?: number | null;
    membersIncluded?: boolean;
    tags?: string[];
  },
) {
  return request<{ video: CreatorVideoItem }>(
    `/video/studio/videos/${encodeURIComponent(videoId)}`,
    "PATCH",
    payload,
  );
}

export function deleteStudioVideo(videoId: string) {
  return request<{ ok: true }>(`/video/studio/videos/${encodeURIComponent(videoId)}`, "DELETE");
}

/**
 * Resumable direct upload from browser straight to the video provider (Mux)
 * using @mux/upchunk (code-split dynamically so non-upload routes never load it).
 */
export async function uploadVideoFileResumable(
  uploadUrl: string,
  file: File,
  onProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  const { createUpload } = await import("@mux/upchunk");
  return new Promise<void>((resolve, reject) => {
    const upload = createUpload({
      endpoint: uploadUrl,
      file,
      chunkSize: 5120,
    });

    const onAbort = () => {
      upload.abort();
      reject(new Error("Upload cancelled."));
    };
    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    upload.on("progress", (evt) => {
      const detail = typeof evt.detail === "number" ? evt.detail : 0;
      onProgress(Math.max(0, Math.min(100, Math.round(detail))));
    });
    upload.on("success", () => {
      signal?.removeEventListener("abort", onAbort);
      onProgress(100);
      resolve();
    });
    upload.on("error", (evt) => {
      signal?.removeEventListener("abort", onAbort);
      const msg =
        evt.detail && typeof evt.detail === "object" && "message" in evt.detail
          ? String((evt.detail as { message?: unknown }).message || "Upload failed.")
          : "Upload failed.";
      reject(new Error(msg));
    });
  });
}
