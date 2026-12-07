/** Foundry's content ratings for Marketplace products and Glint games. Creators never pick a
 * rating: they answer the rating questions, which the backend serves with what each answer means
 * (Backend/src/content-rating.ts), and Foundry works out the rating and tags. */
export type ContentRatingLevel = "everyone" | "teen" | "mature" | "adult";
export type ContentTag =
  | "violence"
  | "blood-gore"
  | "sexual-content"
  | "nudity"
  | "language"
  | "drugs-alcohol"
  | "gambling"
  | "horror"
  | "online-interaction"
  | "in-game-purchases"
  | "ai-generated";
/** A rating as pages and editors receive it: the saved answers once the creator has answered, and
 * `moderated`, the floor a moderator set. */
export interface ContentRatingView {
  rating: ContentRatingLevel;
  tags: ContentTag[];
  answers?: Record<string, string>;
  questionnaire?: string;
  answeredAt?: string;
  moderated?: { rating: ContentRatingLevel; tags: ContentTag[] };
}
export interface RatingOption {
  id: string;
  label: string;
  example?: string;
  rating?: ContentRatingLevel;
  tag?: ContentTag;
}
export interface RatingQuestion {
  id: string;
  prompt: string;
  example?: string;
  options: RatingOption[];
}
export interface RatingQuestionnaire {
  version: string;
  questions: RatingQuestion[];
}
export interface RatingAnswersInput {
  questionnaire: string;
  answers: Record<string, string>;
}

const LEVELS: ContentRatingLevel[] = ["everyone", "teen", "mature", "adult"];
const LABELS: Record<ContentRatingLevel, string> = { everyone: "Everyone", teen: "Teen", mature: "Mature", adult: "Adult" };
const TAGS: Record<ContentTag, string> = {
  violence: "Violence",
  "blood-gore": "Blood and gore",
  "sexual-content": "Sexual content",
  nudity: "Nudity",
  language: "Language",
  "drugs-alcohol": "Drugs, alcohol and tobacco",
  gambling: "Gambling",
  horror: "Horror",
  "online-interaction": "Players interact",
  "in-game-purchases": "In-game purchases",
  "ai-generated": "AI-generated"
};
const TAG_ORDER = Object.keys(TAGS) as ContentTag[];

export const contentRatingLabel = (rating?: ContentRatingLevel | null) => (rating ? LABELS[rating] : "Not rated");
export const contentTagLabel = (tag: ContentTag) => TAGS[tag] || tag;
export const contentTagList = (tags?: ContentTag[] | null) => (tags || []).map(contentTagLabel).join(", ");
/** Only Adult (18+) requires a verified adult identity to play, download or buy. */
export const isRestrictedRating = (
  value?: { rating?: ContentRatingLevel; answers?: Record<string, string>; moderated?: { rating?: ContentRatingLevel } } | null
) => value?.rating === "adult" || (value?.answers?.nudity === "full" && !value?.moderated);

/** What the answers give, using the meanings the backend sent with the questions. A moderator's
 * floor keeps the result from going lower and keeps its tags. The backend works it out again. */
export function rateAnswers(questionnaire: RatingQuestionnaire, answers: Record<string, string>, floor?: ContentRatingView["moderated"]) {
  let rank = floor ? LEVELS.indexOf(floor.rating) : 0;
  const tags = new Set<ContentTag>(floor?.tags || []);
  for (const question of questionnaire.questions) {
    const option = question.options.find(item => item.id === answers[question.id]);
    if (option?.rating) rank = Math.max(rank, LEVELS.indexOf(option.rating));
    if (option?.tag) tags.add(option.tag);
  }
  return { rating: LEVELS[rank], tags: TAG_ORDER.filter(tag => tags.has(tag)) };
}
