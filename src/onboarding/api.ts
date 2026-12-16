import { request } from "../services/api";

export type OnboardingGoal =
  | "launch-project"
  | "testing"
  | "sell"
  | "glint"
  | "community"
  | "business-card"
  | "explore";

export type HeardFromOption =
  | "reddit"
  | "hacker-news"
  | "discord"
  | "x-bluesky"
  | "youtube-twitch"
  | "friend-card"
  | "search-ai";

export type TourStatus = "unseen" | "completed" | "dismissed";

export interface OnboardingStatus {
  application: "foundry" | "alloy";
  onboardingComplete: boolean;
  hasActiveWork: boolean;
  primaryGoal: OnboardingGoal | null;
  heardFrom: HeardFromOption | null;
  tourStatus: TourStatus;
  tourUpdatedAt: string | null;
}

export const onboardingApi = {
  status: (signal?: AbortSignal) =>
    request<OnboardingStatus>("/workspace/onboarding", "GET", undefined, { signal }),

  saveGoal: (input: {
    primaryGoal: OnboardingGoal;
    goals?: OnboardingGoal[];
    heardFrom?: HeardFromOption | null;
  }) =>
    request<OnboardingStatus>("/workspace/onboarding-plan", "POST", {
      primaryGoal: input.primaryGoal,
      ...(input.goals?.length ? { goals: input.goals } : {}),
      ...(input.heardFrom ? { heardFrom: input.heardFrom } : {})
    }),

  saveTourState: (status: TourStatus) =>
    request<OnboardingStatus>("/workspace/onboarding/tour", "PATCH", { status })
};
