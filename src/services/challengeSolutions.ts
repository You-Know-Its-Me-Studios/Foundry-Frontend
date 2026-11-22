import { request } from "./api";

export type SolutionFile = { mediaId: string; name: string; mime: string; size: number };
export type ChallengeSolution = {
  id: string;
  challengeId: string;
  profileId: string;
  submittedAt: string;
  updatedAt: string;
  showcased: boolean;
  withdrawnAt?: string;
  hiddenAt?: string;
  own: boolean;
  challenge: { id: string; title: string; available: boolean };
  writeUp: string;
  links: string[];
  files: SolutionFile[];
};
export type SolutionInput = {
  writeUp: string;
  links: string[];
  mediaIds: string[];
  showcased: boolean;
};
export type SuggestedPrep = {
  id: string;
  title: string;
  summary: string;
  access: "free" | "paid";
  price: { amount: number; currency: "usd" };
  viewerSolution?: { id: string; showcased: boolean };
};
export type ShowcasedSolution = {
  id: string;
  challengeId: string;
  challengeTitle: string;
  submittedAt: string;
  updatedAt: string;
};

const base = "/challenge-solutions";
export const challengeSolutionsApi = {
  mineFor: (challengeId: string) =>
    request<{
      solution: ChallengeSolution | null;
      canSubmit: boolean;
      refusal?: { code: string; message: string };
    }>(`${base}/challenges/${encodeURIComponent(challengeId)}/mine`),
  save: (challengeId: string, input: SolutionInput) =>
    request<ChallengeSolution>(
      `${base}/challenges/${encodeURIComponent(challengeId)}`,
      "PUT",
      input
    ),
  withdraw: (id: string) =>
    request<ChallengeSolution>(`${base}/${encodeURIComponent(id)}/withdraw`, "POST"),
  showcase: (id: string, showcased: boolean) =>
    request<ChallengeSolution>(`${base}/${encodeURIComponent(id)}/showcase`, "POST", { showcased }),
  get: (id: string) => request<ChallengeSolution>(`${base}/${encodeURIComponent(id)}`),
  report: (id: string, reason: string) =>
    request(`${base}/${encodeURIComponent(id)}/report`, "POST", { reason }),
  file: (id: string, mediaId: string) =>
    request<{ url: string }>(
      `${base}/${encodeURIComponent(id)}/files/${encodeURIComponent(mediaId)}`
    ),
  forProfile: (profileId: string, challengeIds?: string[]) =>
    request<{ items: ShowcasedSolution[] }>(
      `${base}/profiles/${encodeURIComponent(profileId)}${challengeIds ? `?challengeIds=${challengeIds.map(encodeURIComponent).join(",")}` : ""}`
    ),
  prep: (challengeIds: string[]) =>
    request<{ items: SuggestedPrep[] }>(
      `${base}/challenges?ids=${challengeIds.map(encodeURIComponent).join(",")}`
    )
};
export const solutionPath = (id: string) => `/learning/solutions/${encodeURIComponent(id)}`;
