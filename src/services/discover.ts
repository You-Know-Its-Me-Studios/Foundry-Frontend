import { request } from "./api";
import type { MediaAttachment } from "../domain/models";

export type DiscoverSectionKey =
  | "marketplace"
  | "glint"
  | "projects"
  | "testing"
  | "live"
  | "courses"
  | "creators";

export type DiscoverMode = "preview" | "personalized";

export type DiscoverMarketplaceItem = {
  id: string;
  title: string;
  summary: string;
  category: string;
  pricing: string;
  priceCents: number;
  priceLabel: string;
  isFree: boolean;
  hasXRay: boolean;
  ownerId: string;
  creatorName?: string;
  ratingAverage: number | null;
  ratingCount: number;
  coverUrl?: string;
  coverMediaId?: string;
  coverMedia?: MediaAttachment;
  coverAlt?: string;
};

export type DiscoverGlintItem = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  genres: string[];
  genreLabel: string;
  controls: string[];
  priceCents: number;
  priceLabel: string;
  loadsFast: boolean;
  onlineMultiplayer: boolean;
  playingNow: number;
  openRooms: number;
  ownerId: string;
  creatorName?: string;
  coverMediaId?: string;
  coverMedia?: MediaAttachment;
  lastPlayedAt?: string;
};

export type DiscoverLiveItem = {
  id: string;
  slug: string;
  kind: "stream" | "showdown" | "build-together" | "series" | "sprint";
  title: string;
  subtitle: string;
  status: "live" | "scheduled" | "active" | "ended";
  hostName: string;
  engine: string;
  metaLabel: string;
  to: string;
};

export type DiscoverProjectItem = {
  id: string;
  name: string;
  tagline: string;
  stage?: string;
  demo?: boolean;
  engineLabel: string;
  termsLabel: string;
  roles: { id?: string; title: string }[];
  totalOpenRoles: number;
};

export type DiscoverTestingItem = {
  id: string;
  title: string;
  versionLabel: string;
  targetKind: string;
  targetLabel: string;
  bountyPerTesterCents: number;
  bountyLabel: string;
  isPaid: boolean;
  openSlots: number;
  totalSlots: number;
  minTesterTier: string;
  creatorName: string;
};

export type DiscoverCourseItem = {
  id: string;
  title: string;
  summary: string;
  difficulty?: string;
  priceLabel: string;
  isFree: boolean;
  instructorName: string;
  categories: string[];
  coverMediaId?: string;
  coverMedia?: MediaAttachment;
};

export type DiscoverCreatorItem = {
  id: string;
  name: string;
  handle: string;
  headline: string;
  avatarMediaId?: string;
  avatarMedia?: MediaAttachment;
  disciplines: string[];
  productCount: number;
  gameCount: number;
  projectCount: number;
  courseCount: number;
  following: boolean;
};

export type DiscoverSpotlight = {
  kind: "live" | "glint" | "marketplace" | "project" | "testing" | "course";
  id: string;
  title: string;
  subtitle: string;
  eyebrow: string;
  ctaLabel: string;
  to: string;
  isLive?: boolean;
  coverUrl?: string;
  coverMediaId?: string;
  coverMedia?: MediaAttachment;
};

export type DiscoverResumeItem = {
  kind: "glint" | "testing" | "project" | "course";
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  to: string;
  coverMediaId?: string;
  coverMedia?: MediaAttachment;
  updatedAt?: string;
};

export type DiscoverFeed = {
  mode: DiscoverMode;
  canPersonalize: boolean;
  signals: {
    topCategories: string[];
    topGenres: string[];
    followedCount: number;
    purchaseCount: number;
    playCount: number;
    savedCount: number;
    testClaimCount: number;
  };
  sectionOrder: DiscoverSectionKey[];
  spotlight: DiscoverSpotlight | null;
  continuePlaying: DiscoverGlintItem[];
  resumeItems?: DiscoverResumeItem[];
  glintMeta: {
    openRoomCount: number;
    activeJam: { slug: string; title: string; theme: string; phase: "upcoming" | "live" | "voting" } | null;
  };
  sections: {
    marketplace: DiscoverMarketplaceItem[];
    glint: DiscoverGlintItem[];
    live: DiscoverLiveItem[];
    projects: DiscoverProjectItem[];
    testing: DiscoverTestingItem[];
    courses: DiscoverCourseItem[];
    creators: DiscoverCreatorItem[];
  };
};

export const discoverApi = {
  getFeed: (opts?: { mode?: "auto" | "preview"; mobile?: boolean }) => {
    const params = new URLSearchParams();
    if (opts?.mode && opts.mode !== "auto") params.set("mode", opts.mode);
    if (opts?.mobile) params.set("mobile", "1");
    const qs = params.toString();
    return request<DiscoverFeed>(`/discover${qs ? `?${qs}` : ""}`);
  },
};
