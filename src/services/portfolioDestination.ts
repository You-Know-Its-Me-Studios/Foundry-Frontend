import { request } from "./api";

export type PortfolioResolution =
  | {
      mode: "foundry";
      profileId: string;
      portfolioId: string;
      url: string;
      selectionRequired: false;
    }
  | {
      mode: "external";
      profileId: string;
      url: string;
      selectionRequired: false;
    }
  | {
      mode: "profile";
      profileId: string;
      url: string;
      selectionRequired: boolean;
    };
export interface PortfolioDestinationState {
  selection: {
    mode: "foundry" | "external";
    portfolioId?: string;
    revision: number;
    updatedAt: string;
  } | null;
  revision: number;
  externalUrl: string;
  selectionRequired: boolean;
  resolved: PortfolioResolution;
  candidates: {
    id: string;
    title: string;
    state: string;
    visibility: string;
    demo?: boolean;
  }[];
  total: number;
  page: number;
  pageSize: number;
}
export const portfolioDestination = {
  owner: (page = 1) =>
    request<PortfolioDestinationState>(
      `/community/portfolio-destination?page=${page}`,
    ),
  resolve: (profileId: string) =>
    request<PortfolioResolution>(
      `/portfolio-destination/${encodeURIComponent(profileId)}`,
    ),
  choose: (
    input: { expectedRevision: number } & (
      | { mode: "foundry"; portfolioId: string }
      | { mode: "external"; externalUrl: string }
    ),
  ) =>
    request<PortfolioDestinationState>(
      "/community/portfolio-destination",
      "PATCH",
      input,
    ),
};
