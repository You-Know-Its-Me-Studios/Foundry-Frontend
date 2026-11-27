/** Foundry's content ratings for Marketplace products and Foundry Play games, as the backend
 * defines them (Backend/src/content-rating.ts). The Community Guidelines define each rating. */
export type ContentRatingLevel = "everyone" | "teen" | "mature" | "adult";
export type ContentTag =
  | "sexual-content"
  | "nudity"
  | "violence"
  | "blood-gore"
  | "strong-language"
  | "drugs-alcohol"
  | "gambling"
  | "horror"
  | "ai-generated";
export interface ContentRatingInput {
  rating: ContentRatingLevel;
  tags: ContentTag[];
}
/** A rating as pages and editors receive it: `moderated` is the floor a moderator set. */
export interface ContentRatingView extends ContentRatingInput {
  moderated?: ContentRatingInput;
}

export const CONTENT_RATINGS: { value: ContentRatingLevel; label: string; description: string }[] = [
  { value: "everyone", label: "Everyone", description: "Suitable for all ages. No sexual content, no blood, no strong language, and violence only in a cartoon or fantasy style." },
  { value: "teen", label: "Teen", description: "Violence without blood or gore, crude humor, mild language or suggestive themes. No nudity." },
  { value: "mature", label: "Mature", description: "Intense or realistic violence, blood and gore, strong language, drug use, or sexual themes and partial nudity that are not sexually explicit." },
  { value: "adult", label: "Adult", description: "Sexually explicit content. It may appear only inside the product or game, never on covers or screenshots." }
];
export const CONTENT_TAGS: { value: ContentTag; label: string }[] = [
  { value: "sexual-content", label: "Sexual content" },
  { value: "nudity", label: "Nudity" },
  { value: "violence", label: "Violence" },
  { value: "blood-gore", label: "Blood and gore" },
  { value: "strong-language", label: "Strong language" },
  { value: "drugs-alcohol", label: "Drugs and alcohol" },
  { value: "gambling", label: "Gambling" },
  { value: "horror", label: "Horror" },
  { value: "ai-generated", label: "AI-generated" }
];

export const contentRatingLabel = (rating?: ContentRatingLevel | null) =>
  CONTENT_RATINGS.find(item => item.value === rating)?.label || "Not rated";
export const contentTagLabel = (tag: ContentTag) => CONTENT_TAGS.find(item => item.value === tag)?.label || tag;
export const ratingRank = (rating: ContentRatingLevel) => CONTENT_RATINGS.findIndex(item => item.value === rating);
/** Mature and Adult need a verified identity to play, download or buy. */
export const isRestrictedRating = (value?: { rating?: ContentRatingLevel } | null) =>
  value?.rating === "mature" || value?.rating === "adult";
/** What an editor sends: the rating and tags only. */
export const ratingInput = (value?: ContentRatingView | null): ContentRatingInput | null =>
  value ? { rating: value.rating, tags: [...value.tags] } : null;
