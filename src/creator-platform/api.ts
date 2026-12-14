import { API_BASE, request } from "../services/api";
import type { PublicSupportSummary } from "../video/monetizationApi";

export interface CreatorActor {
  id: string;
  handle: string;
  name: string;
  avatar?: string;
}

export interface AttachedVideoPreview {
  id: string;
  title: string;
  status: "uploading" | "processing" | "ready" | "errored" | "removed";
  playbackUrl: string | null;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
}

export interface CreatorPlatformOverview {
  counts: {
    streams: number;
    buildTogether: number;
    showdowns: number;
    series: number;
    sprints: number;
    videos?: number;
  };
}

// ============================================================================
// 1. Creator Live Stream
// ============================================================================

export interface CreatorStream {
  id: string;
  slug: string;
  hostId: string;
  channelId?: string | null;
  title: string;
  projectTitle: string;
  description: string;
  engine: string;
  aiTool: string;
  artTool: string;
  livePlaybackId?: string | null;
  livePlaybackUrl?: string | null;
  replayVideoId?: string | null;
  replayPlaybackUrl?: string | null;
  replayThumbnailUrl?: string | null;
  dayDurationHours: number;
  status: "scheduled" | "live" | "ended";
  activePitchId: string | null;
  activePitchStartedAt: string | null;
  pinnedNotice: string;
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreatorStreamSummary extends CreatorStream {
  host: CreatorActor;
  queuedPitchCount: number;
  shippedCount: number;
  viewerCount?: number;
  liveThumbnailUrl?: string | null;
  activePitchBody?: string | null;
  replayDurationSeconds?: number | null;
}

export interface CreatorStreamPitch {
  id: string;
  streamId: string;
  authorId: string;
  authorHandle: string;
  authorName: string;
  body: string;
  status: "queued" | "building" | "shipped" | "dismissed";
  voteCount: number;
  boostCents?: number;
  boostCount?: number;
  lastBoostedAt?: string | null;
  viewerVoted: boolean;
  createdAt: string;
  startedAt: string | null;
  shippedAt: string | null;
  buildMinutes: number | null;
}

export interface CreatorStreamShippedItem {
  id: string;
  streamId: string;
  sequence: number;
  pitchId: string | null;
  summary: string;
  pitchedByHandle: string;
  pitchedByName: string;
  votes: number | null;
  buildMinutes: number;
  videoOffsetSeconds?: number | null;
  shippedAt: string;
}

export interface CreatorStreamMessage {
  id: string;
  streamId: string;
  authorId: string;
  authorHandle: string;
  authorName: string;
  role: "viewer" | "host" | "system";
  kind: "chat" | "pitch" | "announcement" | "tip" | "boost" | "gift";
  body: string;
  pitchId: string | null;
  tipAmountCents?: number | null;
  authorIsMember?: boolean;
  authorHasPass?: boolean;
  createdAt: string;
}

export interface CreatorStreamDetail {
  stream: CreatorStream;
  host: CreatorActor;
  channel?: {
    hasLiveInput: boolean;
    liveStatus: "offline" | "live" | "reconnecting" | "errored";
    liveStartedAt?: string | null;
  };
  viewerCount?: number;
  isHost: boolean;
  activePitch: CreatorStreamPitch | null;
  pitches: CreatorStreamPitch[];
  shipped: CreatorStreamShippedItem[];
  messages: CreatorStreamMessage[];
  support?: PublicSupportSummary;
}

// ============================================================================
// 2. Build Together
// ============================================================================

export interface BuildTogetherRoom {
  id: string;
  slug: string;
  ownerId: string;
  title: string;
  description: string;
  status: "open" | "building" | "paused";
  currentBuildNumber: number;
  turnDurationSeconds: number;
  promptCostCredits: number;
  starterIdeas: string[];
  controlsHint: string;
  glintGameSlug: string | null;
  videoId?: string | null;
  attachedVideo?: AttachedVideoPreview | null;
  activeTurn: {
    profileId: string;
    handle: string;
    name: string;
    pickedAt: string;
    expiresAt: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface BuildTogetherBuildSummary {
  id: string;
  roomId: string;
  buildNumber: number;
  prompt: string;
  summary: string;
  authorId: string;
  authorHandle: string;
  authorName: string;
  state: "live" | "archived" | "queued_awaiting_model" | "failed";
  creditsCharged: number;
  glintBuildUrl: string | null;
  hasPlayableSnapshot?: boolean;
  htmlDocument?: string | null;
  createdAt: string;
}

export interface BuildTogetherRoomDetail {
  room: BuildTogetherRoom;
  viewerCount?: number;
  isOwner: boolean;
  modelReady: boolean;
  modelName: string;
  liveBuild: BuildTogetherBuildSummary | null;
  builds: BuildTogetherBuildSummary[];
  viewerCredits: { balanceCredits: number; complimentary: boolean } | null;
  creditPacks: {
    id: string;
    credits: number;
    amountCents: number;
    checkoutAvailable: boolean;
    checkoutHref: string;
  }[];
}

// ============================================================================
// 3. Live Build Showdowns
// ============================================================================

export type ShowdownInviteStatus = "invited" | "accepted" | "declined";

export interface ShowdownBuilder {
  slot: 1 | 2 | 3 | 4;
  profileId: string | null;
  name: string;
  handle: string;
  gameTitle: string;
  gamePitch: string;
  engine: string;
  aiStack: string[];
  accentColor: string;
  inviteStatus?: ShowdownInviteStatus;
  invitedAt?: string | null;
  respondedAt?: string | null;
  livePlaybackUrl?: string | null;
  liveThumbnailUrl?: string | null;
  liveStatus?: "offline" | "live" | "reconnecting" | "errored";
  replayVideoId?: string | null;
  replayPlaybackUrl?: string | null;
  replayThumbnailUrl?: string | null;
}

export interface ShowdownApplicant {
  id: string;
  profileId: string;
  handle: string;
  name: string;
  gameTitle: string;
  gamePitch: string;
  engine: string;
  aiStack: string[];
  note: string;
  status: "pending" | "approved" | "declined";
  createdAt: string;
  reviewedAt: string | null;
}

export interface ShowdownTwist {
  id: string;
  order: number;
  minuteMark: number;
  title: string;
  status: "upcoming" | "voting" | "locked";
  votingClosesAt: string | null;
  options: { id: string; title: string; description: string }[];
  winningOptionId: string | null;
}

export interface CreatorShowdown {
  id: string;
  slug: string;
  number: number;
  hostId: string;
  theme: string;
  subtitle: string;
  durationMinutes: number;
  votingDurationSeconds: number;
  status: "scheduled" | "live" | "voting" | "completed";
  startedAt: string | null;
  endsAt: string | null;
  votingEndsAt: string | null;
  builders: ShowdownBuilder[];
  applicants?: ShowdownApplicant[];
  twists: ShowdownTwist[];
  winnerSlot: number | null;
  viewerCount?: number;
  openSlots?: (1 | 2 | 3 | 4)[];
  finalVoteCount?: number;
  winnerVoteCount?: number | null;
  winnerVotePercent?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ShowdownMessage {
  id: string;
  showdownId: string;
  authorId: string;
  authorHandle: string;
  authorName: string;
  role: "viewer" | "host" | "system";
  kind?: "chat" | "system" | "twist_pitch" | "station_back" | "gift";
  amountCents?: number | null;
  stationSlot?: 1 | 2 | 3 | 4 | null;
  authorHasPass?: boolean;
  body: string;
  createdAt: string;
}

export interface ShowdownBackingSummary {
  stationBackingCents: Record<string, number>;
  stationPayoutReady: Record<string, boolean>;
  hostPayoutReady: boolean;
  totalBackedCents: number;
}

export interface ShowdownDetail {
  showdown: CreatorShowdown;
  viewerCount?: number;
  isHost: boolean;
  openSlots?: (1 | 2 | 3 | 4)[];
  viewerBuilder?: ShowdownBuilder | null;
  viewerApplicant?: ShowdownApplicant | null;
  applicants?: ShowdownApplicant[];
  twistTallies: Record<string, { total: number; counts: Record<string, number>; viewerChoice: string | null }>;
  finalVote: {
    sealed: boolean;
    total: number;
    counts: Record<number, number> | null;
    viewerChoice: number | null;
  };
  messages: ShowdownMessage[];
  backing?: ShowdownBackingSummary;
}

// ============================================================================
// 4. Episodic Games
// ============================================================================

export interface EpisodicSeries {
  id: string;
  slug: string;
  creatorId: string;
  creatorStudioLabel: string;
  title: string;
  tagline: string;
  description: string;
  genre: string;
  releaseSchedule: string;
  typicalLengthMinutes: number;
  savesCarryOver: boolean;
  accentColor: string;
  glintGameSlug: string | null;
  seasons: { number: number; title: string; status: "airing" | "confirmed" | "completed" }[];
  followerCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface EpisodicSeriesTrackItem {
  id: string;
  seasonNumber: number;
  episodeNumber: number;
  status: "scheduled" | "aired";
  airsAt: string;
  completed: boolean;
}

export interface EpisodicSeriesSummary extends EpisodicSeries {
  creator: CreatorActor;
  airedEpisodeCount: number;
  totalEpisodeCount: number;
  viewerCompletedCount?: number;
  viewerHighestCompletedEpisodeNumber?: number;
  latestAiredEpisode?: {
    id: string;
    seasonNumber: number;
    episodeNumber: number;
    title: string;
    durationMinutes: number;
    airsAt: string;
    attachedVideo: AttachedVideoPreview | null;
  } | null;
  nextEpisode?: {
    id: string;
    seasonNumber: number;
    episodeNumber: number;
    title: string;
    airsAt: string;
  } | null;
  episodeTrack?: EpisodicSeriesTrackItem[];
}

export interface EpisodicEpisode {
  id: string;
  seriesId: string;
  seasonNumber: number;
  episodeNumber: number;
  title: string;
  synopsis: string;
  withholdTitleUntilPreviousAirs: boolean;
  durationMinutes: number;
  airsAt: string;
  status: "scheduled" | "aired";
  cliffhangerTeaser: string;
  recapSummary: string;
  playUrl: string | null;
  videoId?: string | null;
  attachedVideo?: AttachedVideoPreview | null;
  completed?: boolean;
}

export interface EpisodicTheory {
  id: string;
  seriesId: string;
  authorId: string;
  authorHandle: string;
  authorName: string;
  title: string;
  body: string;
  spoilerThroughEpisode: number;
  evidenceEpisodes: number[];
  verdict: "holding" | "confirmed" | "sunk";
  verdictEpisode: number | null;
  creatorReply: string | null;
  creatorReplyAt: string | null;
  voteCount: number;
  viewerVoted: boolean;
  createdAt: string;
}

export interface EpisodicPollView {
  id: string;
  seriesId: string;
  episodeNumber: number;
  prompt: string;
  question: string;
  options: { id: string; label: string }[];
  closesAt: string | null;
  status: "open" | "closed";
  totalVotes: number;
  counts: Record<string, number>;
  viewerOptionId: string | null;
}

export interface EpisodicSeriesDetail {
  series: EpisodicSeries;
  creator: CreatorActor;
  isCreator: boolean;
  viewerFollowing: boolean;
  viewerProgress: {
    completedEpisodeIds: string[];
    highestCompletedEpisodeNumber: number;
  };
  spoilerShield: {
    active: boolean;
    throughEpisode: number;
    hiddenCount: number;
  };
  episodes: EpisodicEpisode[];
  nextEpisode: EpisodicEpisode | null;
  recapItems: { episodeNumber: number; title: string; summary: string }[];
  nextLockedRecap?: { episodeNumber: number; title: string } | null;
  activePoll: EpisodicPollView | null;
  theoryCounts?: { all: number; holding: number; confirmed: number; sunk: number };
  theories: EpisodicTheory[];
}

// ============================================================================
// 5. Micro-Sprints
// ============================================================================

export interface SprintMilestone {
  id: string;
  title: string;
  targetDay: number;
  status: "pending" | "in_progress" | "done";
  completedDay: number | null;
}

export interface CreatorSprint {
  id: string;
  slug: string;
  creatorId: string;
  studioName: string;
  category: string;
  title: string;
  tagline: string;
  durationDays: number;
  goalCents: number;
  raisedCents: number;
  backerCount: number;
  pledgeTiersCents: number[];
  startsAt: string;
  unlocksAt: string;
  status: "active" | "unlocked" | "cancelled";
  streamSlug: string | null;
  deliverableSummary: string;
  deliverableUrl: string | null;
  milestones: SprintMilestone[];
  createdAt: string;
  updatedAt: string;
}

export interface CreatorSprintActiveVotePreview {
  id: string;
  dayNumber: number;
  question: string;
  closesAt: string;
  optionCount: number;
  totalVotes: number;
  leadingOption: { id: string; title: string; votes: number; percent: number } | null;
}

export interface CreatorSprintSummary extends CreatorSprint {
  creator: CreatorActor;
  currentDay?: number;
  logCount?: number;
  latestLog?: CreatorSprintLog | null;
  activeVote?: CreatorSprintActiveVotePreview | null;
}

export interface CreatorSprintLog {
  id: string;
  sprintId: string;
  dayNumber: number;
  title: string;
  body: string;
  milestoneLabel: string | null;
  captureImageUrl: string | null;
  captureCaption: string | null;
  createdAt: string;
}

export interface CreatorSprintVoteView {
  id: string;
  sprintId: string;
  dayNumber: number;
  question: string;
  subtitle: string;
  closesAt: string;
  status: "open" | "closed";
  options: { id: string; title: string; description: string }[];
  totalVotes: number;
  counts: Record<string, number>;
  viewerOptionId: string | null;
}

export interface CreatorSprintDetail {
  sprint: CreatorSprint;
  currentDay: number;
  creator: CreatorActor;
  isCreator: boolean;
  isBacker: boolean;
  viewerPledgeCents: number | null;
  viewerFundingMode?: "free-rsvp" | "paid" | null;
  deliverableUnlocked: boolean;
  paidCheckoutAvailable: boolean;
  paidCheckoutReason?: string | null;
  logs: CreatorSprintLog[];
  activeVote: CreatorSprintVoteView | null;
  earlierVotes: CreatorSprintVoteView[];
}

// ============================================================================
// API Functions
// ============================================================================

export const getCreatorPlatformOverview = () => request<CreatorPlatformOverview>("/creator-platform/overview");

// Live Streams
export const listCreatorStreams = () => request<{ items: CreatorStreamSummary[] }>("/creator-platform/streams");
export const createCreatorStream = (payload: Record<string, unknown>) =>
  request<{ stream: CreatorStream }>("/creator-platform/streams", "POST", payload);
export const getCreatorStream = (slug: string, sort: "top" | "new" = "top") =>
  request<CreatorStreamDetail>(`/creator-platform/streams/${encodeURIComponent(slug)}?sort=${sort}`);
export const updateCreatorStream = (slug: string, payload: Record<string, unknown>) =>
  request<{ stream: CreatorStream }>(`/creator-platform/streams/${encodeURIComponent(slug)}`, "PATCH", payload);
export const submitStreamPitch = (slug: string, body: string) =>
  request<{ pitch: CreatorStreamPitch }>(`/creator-platform/streams/${encodeURIComponent(slug)}/pitches`, "POST", { body });
export const toggleStreamPitchVote = (slug: string, pitchId: string) =>
  request<{ pitch: CreatorStreamPitch | null; voted: boolean }>(
    `/creator-platform/streams/${encodeURIComponent(slug)}/pitches/${encodeURIComponent(pitchId)}/vote`,
    "POST",
    {},
  );
export const setStreamActivePitch = (slug: string, pitchId: string | null) =>
  request<{ activePitchId: string | null }>(
    `/creator-platform/streams/${encodeURIComponent(slug)}/active-pitch`,
    "POST",
    { pitchId },
  );
export const shipStreamFeature = (
  slug: string,
  payload: { pitchId?: string | null; summary: string; buildMinutes?: number; videoOffsetSeconds?: number | null },
) =>
  request<{ shipped: CreatorStreamShippedItem }>(
    `/creator-platform/streams/${encodeURIComponent(slug)}/shipped`,
    "POST",
    payload,
  );
export const postStreamMessage = (slug: string, body: string) =>
  request<{ message: CreatorStreamMessage; pitch?: CreatorStreamPitch }>(
    `/creator-platform/streams/${encodeURIComponent(slug)}/messages`,
    "POST",
    { body },
  );

// Build Together
export const listBuildTogetherRooms = () =>
  request<{ items: BuildTogetherRoom[]; modelReady: boolean; modelName: string }>("/creator-platform/build-together");
export const createBuildTogetherRoom = (payload: Record<string, unknown>) =>
  request<{ room: BuildTogetherRoom }>("/creator-platform/build-together", "POST", payload);
export const updateBuildTogetherRoom = (slug: string, payload: Record<string, unknown>) =>
  request<{ room: BuildTogetherRoom }>(`/creator-platform/build-together/${encodeURIComponent(slug)}`, "PATCH", payload);
export const getBuildTogetherRoom = (slug: string) =>
  request<BuildTogetherRoomDetail>(`/creator-platform/build-together/${encodeURIComponent(slug)}`);
export const getBuildTogetherSnapshot = (slug: string, buildNumber: number) =>
  request<{ build: BuildTogetherBuildSummary }>(
    `/creator-platform/build-together/${encodeURIComponent(slug)}/builds/${buildNumber}`,
  );
export const claimBuildTogetherTurn = (slug: string) =>
  request<{ activeTurn: BuildTogetherRoom["activeTurn"] }>(
    `/creator-platform/build-together/${encodeURIComponent(slug)}/turn/claim`,
    "POST",
    {},
  );
export const submitBuildTogetherPrompt = (slug: string, prompt: string) =>
  request<{ build: BuildTogetherBuildSummary; modelReady: boolean; message?: string }>(
    `/creator-platform/build-together/${encodeURIComponent(slug)}/prompts`,
    "POST",
    { prompt },
  );
export const publishBuildTogetherRevision = (
  slug: string,
  payload: { prompt: string; summary: string; htmlDocument?: string; glintBuildUrl?: string | null },
) =>
  request<{ build: BuildTogetherBuildSummary }>(
    `/creator-platform/build-together/${encodeURIComponent(slug)}/builds`,
    "POST",
    payload,
  );

// Live Build Showdowns
export const listShowdowns = () => request<{ items: CreatorShowdown[] }>("/creator-platform/showdowns");
export const createShowdown = (payload: Record<string, unknown>) =>
  request<{ showdown: CreatorShowdown }>("/creator-platform/showdowns", "POST", payload);
export const getShowdown = (slug: string) =>
  request<ShowdownDetail>(`/creator-platform/showdowns/${encodeURIComponent(slug)}`);
export const voteShowdownTwist = (slug: string, twistId: string, optionId: string) =>
  request<{ ok: true }>(
    `/creator-platform/showdowns/${encodeURIComponent(slug)}/twists/${encodeURIComponent(twistId)}/vote`,
    "POST",
    { optionId },
  );
export const voteShowdownFinal = (slug: string, slot: 1 | 2 | 3 | 4) =>
  request<{ ok: true }>(`/creator-platform/showdowns/${encodeURIComponent(slug)}/final-vote`, "POST", { slot });
export const controlShowdown = (
  slug: string,
  action: "start-live" | "open-twist" | "lock-twist" | "tools-down" | "reveal-winner" | "reopen-live",
  twistId?: string,
) =>
  request<{ showdown: CreatorShowdown }>(
    `/creator-platform/showdowns/${encodeURIComponent(slug)}/control`,
    "POST",
    twistId ? { action, twistId } : { action },
  );
export const updateShowdownStation = (
  slug: string,
  payload: { slot?: 1 | 2 | 3 | 4; aiStack: string[] },
) =>
  request<{ builder: ShowdownBuilder }>(
    `/creator-platform/showdowns/${encodeURIComponent(slug)}/station`,
    "PATCH",
    payload,
  );
export const postShowdownMessage = (slug: string, body: string) =>
  request<{ message: ShowdownMessage }>(
    `/creator-platform/showdowns/${encodeURIComponent(slug)}/messages`,
    "POST",
    { body },
  );
export const respondShowdownInvite = (slug: string, decision: "accept" | "decline") =>
  request<{ ok: true; inviteStatus: "accepted" | "declined"; slot: 1 | 2 | 3 | 4 }>(
    `/creator-platform/showdowns/${encodeURIComponent(slug)}/respond`,
    "POST",
    { decision },
  );
export const applyToShowdown = (
  slug: string,
  payload: {
    gameTitle: string;
    gamePitch: string;
    engine: string;
    aiStack?: string[];
    note?: string;
  },
) =>
  request<{ applicant: ShowdownApplicant }>(
    `/creator-platform/showdowns/${encodeURIComponent(slug)}/apply`,
    "POST",
    payload,
  );
export const inviteShowdownBuilder = (
  slug: string,
  payload: {
    handle?: string;
    applicantId?: string;
    decision?: "approve" | "decline";
    slot?: 1 | 2 | 3 | 4;
    gameTitle?: string;
    gamePitch?: string;
    engine?: string;
    aiStack?: string[];
    accentColor?: string;
  },
) =>
  request<{ builder?: ShowdownBuilder; ok?: true; decision?: string }>(
    `/creator-platform/showdowns/${encodeURIComponent(slug)}/invite`,
    "POST",
    payload,
  );

// Episodic Games
export const listEpisodicSeries = () => request<{ items: EpisodicSeriesSummary[] }>("/creator-platform/series");
export const createEpisodicSeries = (payload: Record<string, unknown>) =>
  request<{ series: EpisodicSeries }>("/creator-platform/series", "POST", payload);
export const getEpisodicSeries = (slug: string, opts: { revealSpoilers?: boolean; verdict?: string } = {}) => {
  const qs = new URLSearchParams();
  if (opts.revealSpoilers) qs.set("revealSpoilers", "true");
  if (opts.verdict && opts.verdict !== "all") qs.set("verdict", opts.verdict);
  const query = qs.toString() ? `?${qs.toString()}` : "";
  return request<EpisodicSeriesDetail>(`/creator-platform/series/${encodeURIComponent(slug)}${query}`);
};
export const addSeriesEpisode = (slug: string, payload: Record<string, unknown>) =>
  request<{ episode: EpisodicEpisode }>(`/creator-platform/series/${encodeURIComponent(slug)}/episodes`, "POST", payload);
export const updateSeriesEpisode = (slug: string, episodeId: string, payload: Record<string, unknown>) =>
  request<{ episode: EpisodicEpisode }>(
    `/creator-platform/series/${encodeURIComponent(slug)}/episodes/${encodeURIComponent(episodeId)}`,
    "PATCH",
    payload,
  );
export const setEpisodeProgress = (slug: string, episodeId: string, completed: boolean) =>
  request<{ completedEpisodeIds: string[]; highestCompletedEpisodeNumber: number }>(
    `/creator-platform/series/${encodeURIComponent(slug)}/episodes/${encodeURIComponent(episodeId)}/progress`,
    "POST",
    { completed },
  );
export const toggleSeriesFollow = (slug: string) =>
  request<{ following: boolean; followerCount: number }>(
    `/creator-platform/series/${encodeURIComponent(slug)}/follow`,
    "POST",
    {},
  );
export const postSeriesTheory = (slug: string, payload: Record<string, unknown>) =>
  request<{ theory: EpisodicTheory }>(`/creator-platform/series/${encodeURIComponent(slug)}/theories`, "POST", payload);
export const toggleTheoryVote = (slug: string, theoryId: string) =>
  request<{ theory: EpisodicTheory | null; voted: boolean }>(
    `/creator-platform/series/${encodeURIComponent(slug)}/theories/${encodeURIComponent(theoryId)}/vote`,
    "POST",
    {},
  );
export const setTheoryVerdict = (
  slug: string,
  theoryId: string,
  payload: { verdict: "holding" | "confirmed" | "sunk"; verdictEpisode?: number | null; creatorReply?: string | null },
) =>
  request<{ theory: EpisodicTheory }>(
    `/creator-platform/series/${encodeURIComponent(slug)}/theories/${encodeURIComponent(theoryId)}/verdict`,
    "PATCH",
    payload,
  );
export const createSeriesPoll = (slug: string, payload: Record<string, unknown>) =>
  request<{ poll: EpisodicPollView }>(`/creator-platform/series/${encodeURIComponent(slug)}/polls`, "POST", payload);
export const voteSeriesPoll = (slug: string, pollId: string, optionId: string) =>
  request<{ ok: true }>(
    `/creator-platform/series/${encodeURIComponent(slug)}/polls/${encodeURIComponent(pollId)}/vote`,
    "POST",
    { optionId },
  );

// Micro-Sprints
export const listCreatorSprints = () => request<{ items: CreatorSprintSummary[] }>("/creator-platform/sprints");
export const createCreatorSprint = (payload: Record<string, unknown>) =>
  request<{ sprint: CreatorSprint }>("/creator-platform/sprints", "POST", payload);
export const getCreatorSprint = (slug: string) =>
  request<CreatorSprintDetail>(`/creator-platform/sprints/${encodeURIComponent(slug)}`);
export const backCreatorSprint = (slug: string, pledgeCents: number) =>
  request<{
    alreadyBacked?: boolean;
    checkoutUrl?: string;
    sessionId?: string;
    pledgeId?: string;
    amountCents?: number;
  }>(`/creator-platform/sprints/${encodeURIComponent(slug)}/back`, "POST", {
    pledgeCents,
  });
export const postSprintLog = (slug: string, payload: Record<string, unknown>) =>
  request<{ log: CreatorSprintLog }>(`/creator-platform/sprints/${encodeURIComponent(slug)}/logs`, "POST", payload);
export const updateSprintState = (slug: string, payload: Record<string, unknown>) =>
  request<{ sprint: CreatorSprint }>(`/creator-platform/sprints/${encodeURIComponent(slug)}`, "PATCH", payload);
export const createSprintVote = (slug: string, payload: Record<string, unknown>) =>
  request<{ vote: CreatorSprintVoteView }>(`/creator-platform/sprints/${encodeURIComponent(slug)}/votes`, "POST", payload);
export const castSprintBallot = (slug: string, voteId: string, optionId: string) =>
  request<{ ok: true }>(
    `/creator-platform/sprints/${encodeURIComponent(slug)}/votes/${encodeURIComponent(voteId)}/ballot`,
    "POST",
    { optionId },
  );

// SSE subscription helper (fails gracefully when EventSource is unavailable)
export function subscribeCreatorEvents(path: string, onUpdate: () => void): () => void {
  if (typeof window === "undefined" || typeof EventSource === "undefined") return () => {};
  const url = `${API_BASE}${path}`;
  let source: EventSource | null = null;
  try {
    source = new EventSource(url, { withCredentials: true });
    source.addEventListener("update", onUpdate);
  } catch {
    return () => {};
  }
  return () => {
    source?.close();
  };
}
