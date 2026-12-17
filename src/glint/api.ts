import { API_BASE, request } from "../services/api";
import type { MediaAttachment } from "../domain/models";
import type { ContentRatingView, RatingAnswersInput } from "../domain/content-rating";
import type {
  GlintControllerBinding,
  GlintControllerSettings,
  GlintManifestGamepadConfig,
} from "./controller";

export type GlintGenre = { value: string; label: string };
export type GlintCreator = { id: string; name: string; handle: string; avatarMediaId?: string };
export type GlintProfile = GlintCreator & { glintDisplayName?: string | null; foundryName?: string };
export type GlintBuildSummary = {
  size: number;
  fileCount: number;
  bytes: number;
  updatedAt: string;
  loadsFast?: boolean;
  brotliFiles?: number;
  savedBytes?: number;
  performanceScore?: number;
  notes?: string;
};
export type GlintChangelogEntry = { notes: string; at: string; version?: string };
/** A game's PDF as its page lists it. */
export type GlintDocumentLink = { id: string; title: string; size: number };
/** The address that opens one of a game's PDFs. */
export const glintDocumentUrl = (gameId: string, mediaId: string) =>
  `${API_BASE}/glint/games/${encodeURIComponent(gameId)}/documents/${encodeURIComponent(mediaId)}`;
export type GlintActiveSale = {
  id: string;
  percent: number;
  price: number;
  originalPrice: number;
  endsAt: string;
  startsAt?: string;
  live?: boolean;
};
/** A game as Glint shows it: on tiles, pages and in Glint Studio. */
export type GlintGame = {
  id: string;
  ownerId: string;
  slug: string;
  title: string;
  description: string;
  state: "draft" | "published" | "delisted" | "hidden";
  /** Cents; 0 is free. */
  price: number;
  revision: number;
  rightsConfirmed: boolean;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  sample: boolean;
  genres: string[];
  controls: ("keyboard" | "gamepad" | "touch")[];
  orientation: "landscape" | "portrait" | "any";
  advanced: boolean;
  mobileOptimized?: boolean;
  /** Built for phones and tablets alone: listed, played and bought only on a mobile-size screen. */
  mobileOnly?: boolean;
  multiplayer?: boolean;
  onlineMultiplayer?: boolean;
  manifest?: Record<string, unknown>;
  cover?: MediaAttachment;
  screenshots: MediaAttachment[];
  /** The creator's PDFs that passed inspection, in their order. */
  documents?: GlintDocumentLink[];
  build?: GlintBuildSummary;
  demo?: GlintBuildSummary;
  buildNotes?: string;
  changelog?: GlintChangelogEntry[];
  buildUpdatedAt?: string;
  refundPolicyId?: string;
  /** Foundry's content rating; null until the creator picks one. */
  contentRating: ContentRatingView | null;
  /** Component-level creator-declared AI authorship disclosure. */
  aiDisclosure?: import("../domain/marketplace").AiAuthorshipDisclosure | null;
};
export type GlintCard = GlintGame & {
  creator: GlintCreator;
  rating: { average: number | null; count: number };
  playingNow?: number;
  waitingPlayers?: number;
  openRooms?: number;
  sale?: GlintActiveSale | null;
};
export type GlintHome = {
  featured: GlintCard | null;
  personalized?: boolean;
  catalogTotal?: number;
  recommended?: GlintCard[];
  activeNow?: GlintCard[];
  continuing: GlintCard[];
  multiplayer?: GlintCard[];
  onSale?: GlintCard[];
  trending: GlintCard[];
  trendingStale?: boolean;
  rising?: GlintCard[];
  topRated?: GlintCard[];
  newest: GlintCard[];
  genres: GlintGenre[];
  rows: { genre: string; items: GlintCard[] }[];
  desktopOnlyCount?: number;
};
export type GlintXRay = {
  totalFiles: number;
  readableSourceFiles: number;
  binaryFiles: number;
  otherFiles: number;
  sourceReadability: string;
  obfuscationSuspected: boolean;
  outboundHosts: string[];
  outboundHostCount: number;
  touchpoints: Record<string, boolean>;
};
export type GlintPublicLeaderboardDef = { key: string; name: string; sort: "desc" | "asc" };
export type GlintPublicAchievement = {
  key: string;
  name: string;
  description: string;
  icon: string | null;
  hidden: boolean;
  unlocked: boolean;
  unlockedAt: string | null;
  unlockCount: number;
  unlockRate: number | null;
};
export type GlintGamePage = {
  game: GlintCard;
  creator: GlintCreator & { followers: number; viewerFollows: boolean; self: boolean; proofline: { earned: boolean; identityVerified: boolean } };
  plays: number;
  playingNow?: number;
  waitingPlayers?: number;
  openRooms?: number;
  updatedAt: string;
  xray: GlintXRay | null;
  leaderboards?: GlintPublicLeaderboardDef[];
  achievementCount?: number;
  more: GlintCard[];
  viewer: { signedIn: boolean; manager: boolean; owned: boolean; wishlisted: boolean; review: { rating: number; text: string; state: string } | null; canRate: boolean };
  meter: { demoRemaining: number | null };
};
/** A short-lived link that opens a build on the games host; `renewUrl` extends access in place. */
export type GlintMeterState =
  | { kind: "free"; remaining: number; limit: number; resetsAt: string; guest?: boolean; needsVerification?: boolean }
  | { kind: "demo"; remaining: number; limit: number }
  | { kind: "owned" | "pass" | "preview" };
export type GlintLaunch = {
  mode: "game" | "demo";
  gameId?: string;
  gameTitle?: string;
  pricing?: "free" | "paid";
  price?: number;
  regularPrice?: number;
  leaseId?: string;
  advanced: boolean;
  onlineMultiplayer?: boolean;
  voiceAvailable?: boolean;
  gamepadEnabled?: boolean;
  gamepad?: GlintManifestGamepadConfig | null;
  meter: GlintMeterState;
  contentRating?: ContentRatingView | null;
  url: string;
  renewUrl: string;
  gamesOrigin: string;
  expiresAt: string;
};
export type GlintRoomPlayer = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  isHost: boolean;
  role: "player" | "spectator";
  seat: number | null;
  status: "active" | "away" | "reconnecting";
  state: Record<string, unknown>;
};
export type GlintRoomChatMessage = {
  id: string;
  playerId: string;
  displayName: string;
  avatarUrl: string | null;
  text: string;
  sentAt: number;
  quick?: boolean;
};
export type GlintRoomVoicePeer = {
  playerId: string;
  displayName: string;
  sessionId: string;
  trackName: string;
  muted: boolean;
  speaking: boolean;
  joinedAt: number;
};
export type GlintVoiceStatus = {
  available: boolean;
  configured: boolean;
  withinBudget: boolean;
  reason?: string;
  peers: GlintRoomVoicePeer[];
};
export type GlintVoiceSession = {
  sessionId: string;
  iceServers: RTCIceServer[];
  peers: GlintRoomVoicePeer[];
};
export type GlintVoiceTrackRequest =
  | { location: "local"; mid: string; trackName: string }
  | { location: "remote"; sessionId: string; trackName: string; mid?: string };
export type GlintVoiceTracksResponse = {
  sessionDescription: { type: "offer" | "answer"; sdp: string } | null;
  tracks: Array<{ location?: string; mid?: string; trackName?: string; sessionId?: string; errorCode?: string; errorDescription?: string }>;
  requiresImmediateRenegotiation: boolean;
  peers: GlintRoomVoicePeer[];
};
/** Free-game time this month, and whether Glint Pass makes it unlimited. */
export type GlintFreeMeter = {
  pass: boolean;
  guest?: boolean;
  needsVerification?: boolean;
  free: { used: number; limit: number; remaining: number; resetsAt: string };
};
export type GlintReview = { id: string; rating: number; text: string; authorName: string; acquisition: string; createdAt: string; updatedAt: string };
export type GlintLibraryItem = { game: GlintCard; owned: boolean; wishlisted: boolean; lastPlayedAt?: string; demoRemaining: number | null };
export type GlintNotification = { id: string; kind: string; title: string; body: string; path: string; read: boolean; createdAt: string };
export type GlintMe = ({ signedIn: false } | { signedIn: true; profile: GlintProfile | null; unread: number }) & {
  meter?: GlintFreeMeter;
  kidsSession?: "active" | "paused" | null;
  kidsBeta?: boolean;
};
/** A purchase quote: the total and the exact consent wording the buyer agrees to. */
export type GlintQuote = { id: string; total: number; subtotal: number; discount?: number; tax: number; immediateConsent: string; acceptanceText: string; expiresAt: string; refundPolicy: { title: string; text: string } | null };
export type GlintPassOffer = { available: boolean; monthly: number; annual: number };
export type GlintPassStatus =
  | {
      active: false;
      adFreeVideo?: boolean;
      chatPerks?: boolean;
      includedVia?: null;
      standaloneActive?: false;
    }
  | {
      active: boolean;
      adFreeVideo?: boolean;
      chatPerks?: boolean;
      includedVia?: string | null;
      standaloneActive?: boolean;
      status?: string;
      plan?: "monthly" | "annual";
      amount?: number | null;
      periodEnd?: string;
      cancelAtPeriodEnd?: boolean;
    };
/** A support or refund request in the Marketplace's support system. */
export type GlintRequest = { id: string; orderId?: string; kind?: string; state: string; subject?: string; createdAt: string; updatedAt?: string; lastSubstantiveReplyAt?: string; lastBuyerMessageAt?: string };
export type GlintPurchase = { id: string; title: string; productId?: string; total: number; state: string; paidAt?: string; createdAt: string; receiptUrl?: string; path?: string; meteredPlaySeconds?: number; eligibleForInstantRefund?: boolean; refundRequest: GlintRequest | null };
export type GlintPreferences = { email: Record<string, boolean>; labels: Record<string, string> };

export type GlintSort = "new" | "trending" | "playing" | "rating" | "title";
export type GlintBrowseQuery = {
  q?: string;
  genre?: string;
  price?: "free" | "paid" | "demo" | "sale";
  multiplayer?: "1" | "online" | "local";
  control?: "keyboard" | "gamepad" | "touch";
  loadsFast?: "1";
  mobileOptimized?: "1";
  /** Sent from a phone or tablet-size screen, which is also shown Mobile Only games. */
  screen?: "mobile";
  aiFilter?: "no-ai" | "no-shipped-generated" | "includes-ai";
  sort?: GlintSort;
  cursor?: string;
  page?: number;
};

/** A page of Browse results as /glint/games returns it. */
export type GlintBrowseResults = { items: GlintCard[]; page: number; pageSize: number; total: number; nextCursor?: string | null; trendingStale?: boolean };
/** The query string of a Browse request: every set field. */
export const glintBrowseParams = (query: GlintBrowseQuery) =>
  new URLSearchParams(Object.entries(query).filter(([, value]) => value !== undefined && value !== "").map(([key, value]) => [key, String(value)]));

const id = (value: string) => encodeURIComponent(value);
const screenQuery = (mobile: boolean) => (mobile ? "?screen=mobile" : "");
export const glintApi = {
  genres: () => request<{ items: GlintGenre[] }>("/glint/genres"),
  me: (signal?: AbortSignal) => request<GlintMe>("/glint/me", "GET", undefined, { signal }),
  home: (mobile: boolean) => request<GlintHome>(`/glint/home${screenQuery(mobile)}`),
  list: (query: GlintBrowseQuery) => request<GlintBrowseResults>(`/glint/games?${glintBrowseParams(query)}`),
  game: (slug: string, mobile: boolean) => request<GlintGamePage>(`/glint/games/${id(slug)}${screenQuery(mobile)}`),
  achievements: (slug: string) => request<{ total: number; unlockedCount: number; items: GlintPublicAchievement[] }>(`/glint/games/${id(slug)}/achievements`),
  leaderboards: (slug: string) => request<{ items: GlintPublicLeaderboardDef[] }>(`/glint/games/${id(slug)}/leaderboards`),
  launch: (slug: string, mode: "game" | "demo", mobile: boolean) =>
    request<GlintLaunch>(`/glint/games/${id(slug)}/launch`, "POST", { mode, ...(mobile ? { screen: "mobile" } : {}) }),
  /** Reports up to a minute of active play; the reply says how much time is left. */
  heartbeat: (slug: string, mode: "game" | "demo", seconds: number, session: string, keepalive = false, leaseId?: string) =>
    request<{ meter: GlintMeterState; superseded?: boolean }>(
      `/glint/games/${id(slug)}/heartbeat`,
      "POST",
      { mode, seconds, session, ...(leaseId ? { leaseId } : {}) },
      keepalive ? { keepalive: true } : {},
    ),
  /** Lightweight 15s presence ping keeping the 45s live-player clock accurate without metering writes. */
  presence: (slug: string, mode: "game" | "demo" = "game") =>
    request<{ live: boolean }>(`/glint/games/${id(slug)}/presence`, "POST", { mode }),
  leave: (slug: string, keepalive = true) =>
    request<{ left: boolean }>(`/glint/games/${id(slug)}/leave`, "POST", {}, keepalive ? { keepalive: true } : {}),
  quote: (slug: string, mobile = false) => request<GlintQuote>(`/glint/games/${id(slug)}/quote${screenQuery(mobile)}`, "POST", {}),
  checkout: (
    slug: string,
    input: {
      quoteId: string;
      requestId: string;
      immediateDelivery: boolean;
      withdrawalAcknowledged: boolean;
      accepted: true;
      purchaseConfirmation: {
        intentAccepted: true;
        typedConfirmation?: string;
        digitalDeliveryAccepted?: boolean;
        deviceFingerprint?: string;
      };
    },
    mobile = false,
  ) => request<{ id?: string; state?: string; checkoutUrl?: string }>(`/glint/games/${id(slug)}/checkout${screenQuery(mobile)}`, "POST", input),
  purchases: () => request<{ items: GlintPurchase[] }>("/glint/purchases"),
  pass: () => request<{ offer: GlintPassOffer; status: GlintPassStatus }>("/glint/pass"),
  subscribe: (
    plan: "monthly" | "annual",
    requestId: string,
    purchaseConfirmation: {
      intentAccepted: true;
      typedConfirmation?: string;
      renewalAccepted: true;
      deviceFingerprint?: string;
    }
  ) => request<{ url: string }>("/glint/pass/subscribe", "POST", { plan, requestId, purchaseConfirmation }),
  cancelPass: () => request<GlintPassStatus>("/glint/pass/cancel", "POST", {}),
  resumePass: (purchaseConfirmation: {
    intentAccepted: true;
    typedConfirmation?: string;
    renewalAccepted: true;
    deviceFingerprint?: string;
  }) => request<GlintPassStatus>("/glint/pass/resume", "POST", { purchaseConfirmation }),
  passCard: () => request<{ url: string }>("/glint/pass/card", "POST", {}),
  reviews: (slug: string, page = 1) => request<{ items: GlintReview[]; page: number }>(`/glint/games/${id(slug)}/reviews?page=${page}`),
  review: (slug: string, rating: number, text: string) => request<GlintReview>(`/glint/games/${id(slug)}/review`, "PUT", { rating, text }),
  report: (slug: string, details: string, reason: "broken" | "rating" = "broken") => request<{ reported: true }>(`/glint/games/${id(slug)}/report`, "POST", { reason, details }),
  wishlist: (slug: string, active: boolean) => request<{ active: boolean }>(`/glint/games/${id(slug)}/wishlist`, "PUT", { active }),
  creator: (handle: string, mobile: boolean) =>
    request<{
      creator: GlintGamePage["creator"] & {
        headline: string;
        profilePublic?: boolean;
        profileSlug?: string;
        storefront?: { handle: string; name: string } | null;
      };
      games: GlintCard[];
      mobileOnlyGames: number;
      desktopOnlyGames?: number;
    }>(
      `/glint/creators/${id(handle)}${screenQuery(mobile)}`,
    ),
  follow: (creatorId: string, on: boolean) => request<{ on: boolean }>(`/glint/creators/${id(creatorId)}/follow`, "PUT", { on }),
  library: (mobile = false) => request<{ items: GlintLibraryItem[]; meter: GlintFreeMeter }>(`/glint/library${screenQuery(mobile)}`),
  notifications: () => request<{ items: GlintNotification[] }>("/glint/notifications"),
  readNotifications: (notification?: string) => request<{ read: true }>("/glint/notifications/read", "POST", notification ? { id: notification } : {}),
  preferences: () => request<GlintPreferences>("/glint/preferences"),
  savePreferences: (email: Record<string, boolean>) => request<GlintPreferences>("/glint/preferences", "PUT", { email }),
  controller: () => request<{ signedIn: boolean; settings: GlintControllerSettings }>("/glint/controller"),
  saveController: (settings: GlintControllerSettings) =>
    request<{ signedIn: boolean; settings: GlintControllerSettings }>("/glint/controller", "PUT", settings),
  saveGameController: (slug: string, input: { bindings?: Record<string, GlintControllerBinding>; reset?: boolean }) =>
    request<{ signedIn: boolean; settings: GlintControllerSettings }>(`/glint/games/${id(slug)}/controller`, "PUT", input),
};

export const priceLabel = (cents: number) => (cents ? `$${(cents / 100).toFixed(2)}` : "Free");

/** Whole hours and minutes, for meters and timers. */
export function durationLabel(seconds: number) {
  const minutes = Math.max(0, Math.floor(seconds / 60)), hours = Math.floor(minutes / 60);
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}
export const clockLabel = (seconds: number) => `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.max(0, Math.floor(seconds)) % 60).padStart(2, "0")}`;

export const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

/** One upload of a build or demo, with its inspection, stage progress, and Package X-Ray. */
export type StudioUpload = {
  id: string;
  name: string;
  size: number;
  state: string;
  inspectionState?: string;
  validationError?: string;
  processing?: { stage: string; percent: number; detail?: string };
  xray?: GlintXRay;
  updatedAt: string;
};
/** A listed PDF in Glint Studio: "checking" until inspection passes; only "ready" ones appear on the game page. */
export type StudioDocument = {
  id: string;
  title: string;
  name: string;
  size: number;
  status: "ready" | "checking" | "failed";
  error?: string;
};
export type StudioPreviousBuild = { size: number; fileCount: number; updatedAt: string; hash: string };
export type StudioGame = {
  game: GlintGame;
  sale?: GlintActiveSale | null;
  documents: StudioDocument[];
  /** Slots whose new upload waits for the rating questions to be answered again. */
  ratingDue: ("build" | "demo")[];
  refundPolicies: { id: string; title: string; text: string }[];
  store: {
    owner: boolean;
    name?: string;
    handle?: string;
    visibility?: "private" | "public";
    ownerProfileVisibility?: "public" | "members" | "private";
    ownerEmail?: string;
    paymentStatus?: string;
    seller: { ready: boolean; supportEmail: string; sellerDisclosure: string };
  };
  uploads: {
    build?: StudioUpload;
    demo?: StudioUpload;
    pendingBuild?: StudioUpload;
    pendingDemo?: StudioUpload;
    previousBuild?: StudioPreviousBuild;
    previousDemo?: StudioPreviousBuild;
  };
};
export type StudioGameInput = Partial<{
  title: string;
  description: string;
  genres: string[];
  controls: GlintGame["controls"];
  orientation: GlintGame["orientation"];
  advanced: boolean;
  mobileOptimized: boolean;
  mobileOnly: boolean;
  price: number;
  coverMediaId: string;
  screenshotMediaIds: string[];
  documents: { mediaId: string; title: string }[];
  slug: string;
  rightsConfirmed: boolean;
  refundPolicyId: string;
  buildNotes: string;
  aiDisclosure: import("../domain/marketplace").AiAuthorshipDisclosure;
  revision: number;
}>;
export type StudioAnalytics = {
  days: number;
  plays: number;
  seconds: number;
  players: number;
  demoPlays: number;
  demoPlayers: number;
  demoToPurchase: number | null;
  sales: { count: number; gross: number; refunded: number };
  daily: { day: string; plays: number; seconds: number; players: number; demoPlays: number }[];
};
type UploadStart = { id: string; partSize: number; partCount: number; parts: { number: number; etag: string }[]; state?: string };
export type StudioPayoutAgreement = {
  complete: boolean;
  policyId?: string;
  version?: string;
  effectiveAt?: string;
  digest?: string;
  consentText?: string;
};
export type StudioPayouts = {
  status: string;
  available: boolean;
  countries: string[];
  requirements?: {
    account: { complete: boolean; message?: string };
    agreement: StudioPayoutAgreement;
    identity: { complete: boolean };
  };
};
export type StudioAlloyBuildSummary = {
  artifactId: string;
  versionId: string;
  title: string;
  version: number;
  notes: string;
  fileName: string;
  size: number;
  fileCount: number;
  bytes: number;
  entry: string;
  createdAt: string;
};
const studio = (path: string) => `/glint/studio${path}`;
export const studioApi = {
  games: () => request<{ items: GlintGame[] }>(studio("/games")),
  create: (title: string) => request<StudioGame>(studio("/games"), "POST", { title }),
  game: (gameId: string) => request<StudioGame>(studio(`/games/${id(gameId)}`)),
  alloyBuild: (artifactId: string, versionId: string) =>
    request<StudioAlloyBuildSummary>(studio(`/alloy-builds/${id(artifactId)}/${id(versionId)}`)),
  importAlloyBuild: (
    gameId: string,
    input: { artifactId: string; versionId: string; slot?: "build" | "demo"; contentChanged?: boolean; notes?: string },
  ) =>
    request<{ upload: { id: string; state: string }; studio: StudioGame }>(
      studio(`/games/${id(gameId)}/import-alloy-build`),
      "POST",
      input,
    ),
  update: (gameId: string, input: StudioGameInput) => request<StudioGame>(studio(`/games/${id(gameId)}`), "PATCH", input),
  rate: (gameId: string, input: RatingAnswersInput) => request<StudioGame>(studio(`/games/${id(gameId)}/rating`), "POST", input),
  seller: (gameId: string, input: { supportEmail: string; sellerDisclosure: string }) => request<StudioGame>(studio(`/games/${id(gameId)}/seller`), "PUT", input),
  publish: (gameId: string, options?: { supportEmail?: string }) =>
    request<StudioGame>(
      studio(`/games/${id(gameId)}/publish`),
      "POST",
      options?.supportEmail ? { supportEmail: options.supportEmail } : {},
    ),
  unpublish: (gameId: string) => request<StudioGame>(studio(`/games/${id(gameId)}/unpublish`), "POST", {}),
  rollback: (gameId: string, slot: "build" | "demo" = "build") =>
    request<StudioGame>(studio(`/games/${id(gameId)}/rollback`), "POST", { slot }),
  /** Permanently deletes a game nobody has bought or claimed, with its builds. */
  deleteGame: (gameId: string, deleteFiles = true) =>
    request<{ completed: true }>(studio(`/games/${id(gameId)}?deleteFiles=${deleteFiles ? "1" : "0"}`), "DELETE"),
  analytics: (gameId: string, days: number) => request<StudioAnalytics>(studio(`/games/${id(gameId)}/analytics?days=${days}`)),
  storage: () => request<{ usedBytes: number; limitBytes: number | null; designation: string }>(studio("/storage")),
  payouts: (refresh = false) => request<StudioPayouts>(studio(refresh ? "/payouts?refresh=1" : "/payouts")),
  startPayouts: (country?: string) => request<{ url: string; status: string }>(studio("/payouts"), "POST", country ? { country } : {}),
  acceptSellerAgreement: (input: { policyId: string; version: string; digest: string; consentText: string }) =>
    request<{ id: string; signedAt?: string }>("/marketplace/agreement/sign", "POST", { accepted: true, ...input }),
  startUpload: (gameId: string, slot: "build" | "demo", file: File, clientId: string, contentChanged?: boolean, notes?: string) =>
    request<UploadStart>(studio(`/games/${id(gameId)}/uploads/${slot}`), "POST", {
      name: file.name,
      size: file.size,
      clientId,
      ...(contentChanged !== undefined ? { contentChanged } : {}),
      ...(notes?.trim() ? { notes: notes.trim() } : {}),
    }),
  getSale: (gameId: string) => request<{ sale: GlintActiveSale | null }>(studio(`/games/${id(gameId)}/sale`)),
  saveSale: (gameId: string, input: { percent: number; startsAt: string; endsAt: string }) =>
    request<{ sale: GlintActiveSale }>(studio(`/games/${id(gameId)}/sale`), "PUT", input),
  endSale: (gameId: string) => request<{ sale: null }>(studio(`/games/${id(gameId)}/sale`), "DELETE"),
  uploadPart: (uploadId: string, part: number) => request<{ url: string }>(studio(`/uploads/${id(uploadId)}/part`), "POST", { part }),
  completeUpload: (uploadId: string, parts: { number: number; etag: string }[]) => request<{ id: string; state: string }>(studio(`/uploads/${id(uploadId)}/complete`), "POST", { parts }),
  retryInspection: (uploadId: string) => request<{ id: string; state: string }>(studio(`/uploads/${id(uploadId)}/inspection/retry`), "POST", {}),
};
export const sizeLabel = (bytes: number) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(2)} GB` : bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);

export type StudioOrder = {
  id: string;
  state: string;
  total: number;
  paidAt?: string;
  createdAt: string;
  path?: string;
  buyer: string;
  canRefund: boolean;
  lines: { id: string; title: string; productAmount: number; refunded: number }[];
  requests: GlintRequest[];
};
export type SupportMessage = { id: string; senderId?: string; authorId?: string; body?: string; createdAt?: string };
/** Support and refunds: the Marketplace's own endpoints. */
export const supportApi = {
  requestRefund: (input: { productId: string; orderId: string; subject: string; text: string; appeal?: boolean }) => request<GlintRequest>("/marketplace/support", "POST", { ...input, kind: "refund" }),
  selfRefund: (orderId: string, reason?: string) =>
    request(`/marketplace/orders/${id(orderId)}/self-refund`, "POST", {
      requestId: crypto.randomUUID(),
      ...(reason && reason.trim().length >= 10 ? { reason: reason.trim() } : {}),
    }),
  messages: (ticketId: string) => request<{ messages: SupportMessage[]; nextBefore?: string }>(`/marketplace/support/${id(ticketId)}/messages`),
  reply: (ticketId: string, body: string) => request(`/marketplace/support/${id(ticketId)}/messages`, "POST", { clientId: crypto.randomUUID(), body }),
  escalate: (ticketId: string) => request<GlintRequest>(`/marketplace/support/${id(ticketId)}/escalate`, "POST"),
  resolve: (ticketId: string, reason: string) => request<GlintRequest>(`/marketplace/support/${id(ticketId)}/resolve`, "POST", { reason }),
  refund: (orderId: string, input: { requestId: string; reason: string; ticketId?: string; allocations: { lineId: string; amount: number }[] }) => request(`/marketplace/orders/${id(orderId)}/refunds`, "POST", input),
  orders: (cursor?: string, limit = 50) => {
    const qs = new URLSearchParams({ limit: String(limit) });
    if (cursor) qs.set("cursor", cursor);
    return request<{ items: StudioOrder[]; nextCursor: string | null }>(`/glint/studio/orders?${qs.toString()}`);
  },
};
export type GlintSaveConflict = {
  slot: string;
  detectedAt: number;
  guestSave: { bytes: number; updatedAt: number; label: string | null; summary: string | null };
  accountSave: { bytes: number; updatedAt: number; label: string | null; summary: string | null };
};
export type GlintSdkBoot = {
  gameId: string;
  slug: string;
  player: { isSignedIn: boolean; id: string; displayName: string; avatarUrl: string | null };
  saves: { slot: string; bytes: number; updatedAt: number; label?: string; summary?: string; revision?: number }[];
  saveConflicts?: GlintSaveConflict[];
  unlockedAchievements: string[];
  achievements: { key: string; name: string; description: string; icon?: string; hidden: boolean }[];
  multiplayer: Record<string, unknown> | null;
  gamepadEnabled?: boolean;
  gamepad?: GlintManifestGamepadConfig | null;
  controller?: GlintControllerSettings | null;
};
export type GlintPublicRoom = {
  code: string;
  mode: string;
  bucket: string;
  playerCount: number;
  maxPlayers: number;
  spectatorCount: number;
  createdAt: number;
};
export type GlintDirectoryRoom = {
  code: string;
  gameId: string;
  gameSlug: string;
  gameTitle: string;
  hostName: string;
  mode: string;
  playerCount: number;
  maxPlayers: number;
  spectatorCount: number;
  allowSpectators: boolean;
  locked: boolean;
  status: "open" | "full" | "locked";
  createdAt: number;
};
export type GlintRoomLookupResult =
  | {
      found: true;
      code: string;
      gameId: string;
      gameSlug: string;
      gameTitle: string;
      hostName: string;
      mode: string;
      playerCount: number;
      maxPlayers: number;
      spectatorCount: number;
      allowSpectators: boolean;
      allowJoinInProgress: boolean;
      locked: boolean;
      status: "open" | "full" | "locked";
      createdAt: number;
    }
  | { found: false; code: string; reason: "invalid" | "expired" };
export type GlintSaveMeta = { slot: string; bytes: number; updatedAt: number };
export type GlintSaveRecord = { slot: string; data: unknown; bytes: number; updatedAt: number };
export type GlintLeaderboardEntry = {
  rank: number;
  entryId?: string;
  playerId: string;
  displayName: string;
  score: number;
  metadata: Record<string, string | number> | null;
  submittedAt: string;
};
export type GlintAchievementDef = {
  key: string;
  name: string;
  description: string;
  icon?: string;
  hidden: boolean;
  createdAt?: string;
  updatedAt?: string;
};
export type GlintLeaderboardDef = {
  key: string;
  name: string;
  sort: "desc" | "asc";
  minScore: number;
  maxScore: number;
  maxSubmissionsPerMinute: number;
  minRunSeconds: number;
  createdAt?: string;
  updatedAt?: string;
};

/** Runtime APIs called by the Glint host MessageChannel bridge on behalf of `@foundry-ykims/foundry/glint`. */
export const glintSdkApi = {
  boot: (slug: string) => request<GlintSdkBoot>(`/glint/games/${id(slug)}/sdk/boot`),
  listSaves: (slug: string) => request<{ slots: GlintSaveMeta[] }>(`/glint/games/${id(slug)}/sdk/saves`),
  exportSaves: (slug: string) =>
    request<{ schema: string; gameId: string; slug: string; exportedAt: string; slots: GlintSaveRecord[] }>(
      `/glint/games/${id(slug)}/sdk/saves-export`,
    ),
  importSaves: (slug: string, bundle: { slots: { slot: string; data: unknown; label?: string; summary?: string }[] }) =>
    request<{ ok: boolean; imported: number }>(`/glint/games/${id(slug)}/sdk/saves-import`, "POST", bundle),
  loadSave: (slug: string, slot: string) => request<{ save: GlintSaveRecord | null }>(`/glint/games/${id(slug)}/sdk/saves/${id(slot)}`),
  writeSave: (slug: string, slot: string, data: unknown, meta?: { label?: string; summary?: string }) =>
    request<{ ok: boolean; slot: string; bytes: number; bytesUsed: number; updatedAt: number; revision?: number }>(
      `/glint/games/${id(slug)}/sdk/saves/${id(slot)}`,
      "PUT",
      { data, ...(meta?.label ? { label: meta.label } : {}), ...(meta?.summary ? { summary: meta.summary } : {}) },
    ),
  resolveSaveConflict: (slug: string, slot: string, choice: "guest" | "account") =>
    request<{ resolved: boolean; slot: string; choice?: string }>(
      `/glint/games/${id(slug)}/sdk/saves/${id(slot)}/resolve`,
      "POST",
      { choice },
    ),
  deleteSave: (slug: string, slot: string) => request<{ deleted: boolean }>(`/glint/games/${id(slug)}/sdk/saves/${id(slot)}`, "DELETE"),
  listUnlocked: (slug: string) => request<{ keys: string[] }>(`/glint/games/${id(slug)}/sdk/achievements`),
  unlockAchievement: (slug: string, key: string) =>
    request<{ newlyUnlocked: boolean; achievement?: { key: string; name: string; description: string; icon: string | null } }>(
      `/glint/games/${id(slug)}/sdk/achievements/${id(key)}/unlock`,
      "POST",
      {},
    ),
  submitScore: (slug: string, boardKey: string, score: number, metadata?: Record<string, string | number>) =>
    request<{ accepted: boolean; rank?: number; flagged?: boolean; reason?: string }>(
      `/glint/games/${id(slug)}/sdk/leaderboards/${id(boardKey)}/submit`,
      "POST",
      { score, ...(metadata ? { metadata } : {}) },
    ),
  topScores: (slug: string, boardKey: string, scope: "all" | "weekly" | "daily" = "all", limit = 10) =>
    request<{ entries: GlintLeaderboardEntry[] }>(`/glint/games/${id(slug)}/sdk/leaderboards/${id(boardKey)}?scope=${encodeURIComponent(scope)}&limit=${limit}`),
  myRank: (slug: string, boardKey: string, scope: "all" | "weekly" | "daily" = "all") =>
    request<{ entry: GlintLeaderboardEntry | null }>(`/glint/games/${id(slug)}/sdk/leaderboards/${id(boardKey)}/me?scope=${encodeURIComponent(scope)}`),
  listAllRooms: (opts?: { hideFull?: boolean; hideInProgress?: boolean; gameSlug?: string }) => {
    const params = new URLSearchParams();
    if (opts?.hideFull) params.set("hideFull", "1");
    if (opts?.hideInProgress) params.set("hideInProgress", "1");
    if (opts?.gameSlug) params.set("gameSlug", opts.gameSlug);
    const qs = params.toString();
    return request<{ rooms: GlintDirectoryRoom[]; totalRooms: number; totalPlayers: number }>(
      `/glint/rooms${qs ? `?${qs}` : ""}`,
    );
  },
  lookupRoom: (code: string) =>
    request<GlintRoomLookupResult>(`/glint/rooms/lookup/${id(code)}`),
  listRooms: (slug: string, mode?: string) =>
    request<{ rooms: GlintPublicRoom[]; waitingPlayers: number }>(
      `/glint/games/${id(slug)}/rooms${mode ? `?mode=${encodeURIComponent(mode)}` : ""}`,
    ),
  createRoom: (slug: string, opts: Record<string, unknown>) =>
    request<{ code: string; wsUrl: string; roomId: string; hostId: string }>(`/glint/games/${id(slug)}/rooms`, "POST", opts),
  joinRoom: (slug: string, code: string, asSpectator = false) =>
    request<{ code: string; wsUrl: string; roomId: string }>(`/glint/games/${id(slug)}/rooms/${id(code)}/join`, "POST", { asSpectator }),
  quickJoin: (slug: string, opts: Record<string, unknown>) =>
    request<{ code: string; wsUrl: string; roomId: string }>(`/glint/games/${id(slug)}/rooms/quick-join`, "POST", opts),
  reportChat: (slug: string, code: string, messageId: string, reason = "Inappropriate chat message") =>
    request<{ reported: boolean }>(`/glint/games/${id(slug)}/rooms/${id(code)}/report-chat`, "POST", { messageId, reason }),
  voiceStatus: (slug: string, code: string) =>
    request<GlintVoiceStatus>(`/glint/games/${id(slug)}/rooms/${id(code)}/voice/status`),
  voiceCreateSession: (slug: string, code: string) =>
    request<GlintVoiceSession>(`/glint/games/${id(slug)}/rooms/${id(code)}/voice/session`, "POST", {}),
  voiceAddTracks: (
    slug: string,
    code: string,
    input: { sessionId: string; sessionDescription?: { type: "offer" | "answer"; sdp: string }; tracks: GlintVoiceTrackRequest[] },
  ) => request<GlintVoiceTracksResponse>(`/glint/games/${id(slug)}/rooms/${id(code)}/voice/tracks`, "POST", input),
  voiceRenegotiate: (
    slug: string,
    code: string,
    input: { sessionId: string; sessionDescription: { type: "offer" | "answer"; sdp: string } },
  ) => request<{ ok: boolean }>(`/glint/games/${id(slug)}/rooms/${id(code)}/voice/renegotiate`, "PUT", input),
  voiceLeave: (slug: string, code: string, sessionId?: string) =>
    request<{ left: boolean; peers: GlintRoomVoicePeer[] }>(
      `/glint/games/${id(slug)}/rooms/${id(code)}/voice/leave`,
      "POST",
      sessionId ? { sessionId } : {},
    ),
};

/** Studio CRUD & moderation endpoints for Glint SDK achievements and leaderboards. */
export const studioSdkApi = {
  listAchievements: (gameId: string) => request<{ items: GlintAchievementDef[] }>(studio(`/games/${id(gameId)}/achievements`)),
  upsertAchievement: (gameId: string, input: { key: string; name: string; description: string; hidden: boolean; icon?: string }) =>
    request<{ items: GlintAchievementDef[] }>(studio(`/games/${id(gameId)}/achievements`), "PUT", input),
  deleteAchievement: (gameId: string, key: string) =>
    request<{ items: GlintAchievementDef[] }>(studio(`/games/${id(gameId)}/achievements/${id(key)}`), "DELETE"),
  listLeaderboards: (gameId: string) => request<{ items: GlintLeaderboardDef[] }>(studio(`/games/${id(gameId)}/leaderboards`)),
  upsertLeaderboard: (
    gameId: string,
    input: { key: string; name: string; sort: "desc" | "asc"; minScore: number; maxScore: number; maxSubmissionsPerMinute: number; minRunSeconds: number },
  ) => request<{ items: GlintLeaderboardDef[] }>(studio(`/games/${id(gameId)}/leaderboards`), "PUT", input),
  deleteLeaderboard: (gameId: string, key: string) =>
    request<{ items: GlintLeaderboardDef[] }>(studio(`/games/${id(gameId)}/leaderboards/${id(key)}`), "DELETE"),
  listLeaderboardEntries: (gameId: string, boardKey: string, scope: "all" | "weekly" | "daily" = "all", flaggedOnly = false) =>
    request<{ board: GlintPublicLeaderboardDef; scope: string; entries: (GlintLeaderboardEntry & { entryId: string; flagged: boolean })[] }>(
      studio(`/games/${id(gameId)}/leaderboards/${id(boardKey)}/entries?scope=${encodeURIComponent(scope)}${flaggedOnly ? "&flaggedOnly=1" : ""}`),
    ),
  deleteLeaderboardEntry: (gameId: string, boardKey: string, entryId: string) =>
    request<{ deleted: boolean }>(studio(`/games/${id(gameId)}/leaderboards/${id(boardKey)}/entries/${id(entryId)}`), "DELETE"),
};

/** An ordinary request can go to Foundry seven days after the player's last unanswered message. */
export function canEscalate(ticket: GlintRequest, now = Date.now()) {
  if (ticket.state === "escalated" || ticket.state === "resolved") return false;
  const waiting = ticket.lastBuyerMessageAt || ticket.createdAt;
  if (ticket.lastSubstantiveReplyAt && ticket.lastSubstantiveReplyAt >= waiting) return false;
  return now - Date.parse(waiting) >= 7 * 86400000;
}
