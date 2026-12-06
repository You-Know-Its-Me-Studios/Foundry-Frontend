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
export interface PortfolioImportResult {
  destination: PortfolioDestinationState;
  portfolio: {
    id: string;
    title: string;
    summary: string;
    description: string;
    contactUrl: string;
    state: string;
    visibility: string;
    theme: string;
    selectedWorkIds: string[];
  };
  imported: {
    sourceUrl: string;
    title: string;
    summary: string;
    contactUrl: string;
    workItemsAdded: number;
    workItemsMatched: number;
    totalWorkItems: number;
    published: boolean;
    mode: "created" | "updated";
  };
}
export const portfolioDestination = {
  owner: (page = 1) =>
    request<PortfolioDestinationState>(`/community/portfolio-destination?page=${page}`),
  resolve: (profileId: string) =>
    request<PortfolioResolution>(`/portfolio-destination/${encodeURIComponent(profileId)}`),
  choose: (
    input: { expectedRevision: number } & (
      { mode: "foundry"; portfolioId: string } | { mode: "external"; externalUrl: string }
    )
  ) => request<PortfolioDestinationState>("/community/portfolio-destination", "PATCH", input),
  importExternal: (input: {
    externalUrl: string;
    expectedRevision?: number;
    activate?: boolean;
    publish?: boolean;
  }) =>
    request<PortfolioImportResult>("/community/portfolio-destination/import", "POST", input)
};
