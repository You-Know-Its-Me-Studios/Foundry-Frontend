import { API_BASE, request } from "../services/api";

export interface CreatorActor {
  id: string;
  handle: string;
  name: string;
  avatar?: string;
}

export interface CreatorPlatformStatus {
  enabled: boolean;
  previewAccess: boolean;
  accessible: boolean;
  surfaces: string[];
}

export interface CreatorPlatformOverview {
  enabled: boolean;
  counts: {
    streams: number;
    buildTogether: number;
    showdowns: number;
    series: number;
    sprints: number;
    kits: number;
  };
}

// ============================================================================
// 1. Creator Live Stream
// ============================================================================

export interface CreatorStream {
  id: string;
  slug: string;
  hostId: string;
  title: string;
  projectTitle: string;
  description: string;
  engine: string;
  aiTool: string;
  artTool: string;
  streamEmbedUrl: string | null;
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
  shippedAt: string;
}

export interface CreatorStreamMessage {
  id: string;
  streamId: string;
  authorId: string;
  authorHandle: string;
  authorName: string;
  role: "viewer" | "host" | "system";
  kind: "chat" | "pitch" | "announcement";
  body: string;
  pitchId: string | null;
  createdAt: string;
}

export interface CreatorStreamDetail {
  stream: CreatorStream;
  host: CreatorActor;
  isHost: boolean;
  activePitch: CreatorStreamPitch | null;
  pitches: CreatorStreamPitch[];
  shipped: CreatorStreamShippedItem[];
  messages: CreatorStreamMessage[];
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
// 3. Iron Chef Showdowns
// ============================================================================

export interface ShowdownBuilder {
  slot: 1 | 2 | 3 | 4;
  profileId: string | null;
  name: string;
  handle: string;
  gameTitle: string;
  gamePitch: string;
  engine: string;
  aiStack: string[];
  streamEmbedUrl: string | null;
  accentColor: string;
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
  commentaryEmbedUrl: string | null;
  builders: ShowdownBuilder[];
  twists: ShowdownTwist[];
  winnerSlot: number | null;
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
  body: string;
  createdAt: string;
}

export interface ShowdownDetail {
  showdown: CreatorShowdown;
  isHost: boolean;
  twistTallies: Record<string, { total: number; counts: Record<string, number>; viewerChoice: string | null }>;
  finalVote: {
    sealed: boolean;
    total: number;
    counts: Record<number, number> | null;
    viewerChoice: number | null;
  };
  messages: ShowdownMessage[];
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

export interface EpisodicSeriesSummary extends EpisodicSeries {
  creator: CreatorActor;
  airedEpisodeCount: number;
  totalEpisodeCount: number;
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
  activePoll: EpisodicPollView | null;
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

export interface CreatorSprintSummary extends CreatorSprint {
  creator: CreatorActor;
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
  deliverableUnlocked: boolean;
  paidCheckoutAvailable: boolean;
  logs: CreatorSprintLog[];
  activeVote: CreatorSprintVoteView | null;
  earlierVotes: CreatorSprintVoteView[];
}

// ============================================================================
// 6. Creator Pipelines & Style Kits
// ============================================================================

export interface CreatorKit {
  id: string;
  slug: string;
  listingCode: string;
  version: string;
  category: string;
  title: string;
  tagline: string;
  creatorId: string;
  creatorRole: string;
  provenanceStatement: string;
  showcaseFrames: { label: string; engine: string; imageUrl: string | null }[];
  pipelineStages: { step: number; title: string; description: string; artifactLabel: string }[];
  alsoInBox: { label: string; detail: string }[];
  compatibility: {
    engine: string;
    version: string;
    support: "native" | "port" | "lookdev" | "grade-only";
    shipsWith: string;
  }[];
  licenses: {
    tier: "solo" | "studio" | "company";
    label: string;
    seatsLabel: string;
    priceCents: number;
  }[];
  plainLicense: {
    can: string[];
    cant: string[];
    creatorKeeps: string[];
  };
  marketplaceProductId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreatorKitSummary extends CreatorKit {
  creator: CreatorActor;
  startingPriceCents: number;
}

export interface CreatorKitDetail {
  kit: CreatorKit;
  creator: CreatorActor;
  isCreator: boolean;
  provenance: {
    verifiedCreatorOwned: boolean;
    identityConfirmed: boolean;
    payoutAccountConfirmed: boolean;
    verifiedYear: number;
    statement: string;
  };
  licensesWithNet: {
    tier: "solo" | "studio" | "company";
    label: string;
    seatsLabel: string;
    priceCents: number;
    commissionBps: number;
    foundryFeeCents: number;
    creatorReceivesCents: number;
    creatorSharePct: number;
  }[];
  checkoutHref: string | null;
}

// ============================================================================
// API Functions
// ============================================================================

export const getCreatorPlatformStatus = () => request<CreatorPlatformStatus>("/creator-platform/status");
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
export const shipStreamFeature = (slug: string, payload: { pitchId?: string | null; summary: string; buildMinutes?: number }) =>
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

// Iron Chef Showdowns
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
  action: "open-twist" | "lock-twist" | "tools-down" | "reveal-winner" | "reopen-live",
  twistId?: string,
) =>
  request<{ showdown: CreatorShowdown }>(
    `/creator-platform/showdowns/${encodeURIComponent(slug)}/control`,
    "POST",
    twistId ? { action, twistId } : { action },
  );
export const postShowdownMessage = (slug: string, body: string) =>
  request<{ message: ShowdownMessage }>(
    `/creator-platform/showdowns/${encodeURIComponent(slug)}/messages`,
    "POST",
    { body },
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
  request<{ alreadyBacked: boolean }>(`/creator-platform/sprints/${encodeURIComponent(slug)}/back`, "POST", {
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

// Pipelines & Style Kits
export const listCreatorKits = (category?: string) => {
  const qs = category ? `?category=${encodeURIComponent(category)}` : "";
  return request<{ items: CreatorKitSummary[] }>(`/creator-platform/kits${qs}`);
};
export const createCreatorKit = (payload: Record<string, unknown>) =>
  request<{ kit: CreatorKit }>("/creator-platform/kits", "POST", payload);
export const getCreatorKit = (slug: string) =>
  request<CreatorKitDetail>(`/creator-platform/kits/${encodeURIComponent(slug)}`);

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
