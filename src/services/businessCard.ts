import { request } from "./api";
import { API_ROOT, fetchJsonWithRecovery } from "./connection";
import { ServiceError } from "../domain/models";
import type { CardTemplate, CustomCardDesign, PublicCustomCardDesign } from "../businessCard/CardArt";

/** Backend `business-card/card.ts` is the authority for these shapes and their validation. */
export const CARD_FIELDS = ["title", "company", "email", "phone", "website"] as const;
export type CardField = (typeof CARD_FIELDS)[number];
export const MAX_CARD_LINKS = 6;
export type CardDetail = { value: string; include: boolean };
export type CardLink = { label: string; url: string; include: boolean };
export type CardCanvasLayout = {
  version: 1;
  orientation?: "horizontal" | "vertical";
  front: Record<string, unknown>;
  back: Record<string, unknown>;
};

export type BusinessCardSettings = {
  template: CardTemplate;
  name: string;
  fields: Record<CardField, CardDetail>;
  links: CardLink[];
  includePhoto: boolean;
  includeProfile: boolean;
  includePortfolio: boolean;
  custom?: CustomCardDesign;
  canvasLayout?: CardCanvasLayout;
};
export type OwnBusinessCard = {
  card: BusinessCardSettings;
  token: string | null;
  saved: boolean;
  available: { photo: boolean; profile: boolean; portfolio: boolean };
};
/** What a recipient sees: only the chosen details. */
export type RecipientBusinessCard = {
  template: CardTemplate;
  name: string;
  title?: string;
  company?: string;
  email?: string;
  phone?: string;
  website?: string;
  photo: boolean;
  logo?: boolean;
  custom?: PublicCustomCardDesign;
  links: { label: string; url: string }[];
  profileUrl?: string;
  portfolioUrl?: string;
};

export const businessCards = {
  mine: () => request<OwnBusinessCard>("/business-card"),
  save: (card: BusinessCardSettings) => request<OwnBusinessCard>("/business-card", "PUT", card),
  resetLink: () => request<OwnBusinessCard>("/business-card/link", "POST", {}),
  /** Read without credentials: a card is opened by its link alone. */
  async shared(token: string, signal?: AbortSignal) {
    const { response, data } = await fetchJsonWithRecovery<RecipientBusinessCard>(
      `${API_ROOT}/public/cards/${encodeURIComponent(token)}`,
      { credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer" },
      { signal }
    );
    if (response.status === 404) throw new ServiceError("NOT_FOUND", "This business card is unavailable. Ask its owner for a current link.");
    if (!response.ok) throw new ServiceError("STORAGE", "Couldn't load this business card. Try again in a moment.");
    return data;
  }
};

export const businessCardLink = (token: string) => `${window.location.origin}/card/${encodeURIComponent(token)}`;
export const businessCardPhoto = (token: string) => `${API_ROOT}/public/cards/${encodeURIComponent(token)}/photo`;
export const businessCardLogo = (token: string) => `${API_ROOT}/public/cards/${encodeURIComponent(token)}/logo`;
export const businessCardContact = (token: string) => `${API_ROOT}/public/cards/${encodeURIComponent(token)}/contact.vcf`;
