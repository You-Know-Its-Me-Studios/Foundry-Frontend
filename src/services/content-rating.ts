import { request } from "./api";
import type { ContentRatingView, RatingAnswersInput, RatingQuestionnaire } from "../domain/content-rating";

let questions: Promise<RatingQuestionnaire> | null = null;

/** The rating questions and a creator's answers. Glint games are rated through Glint Studio's API. */
export const contentRatingApi = {
  questions: () =>
    (questions ??= request<RatingQuestionnaire>("/marketplace/content-rating/questions").catch(error => {
      questions = null;
      throw error;
    })),
  rateProduct: (productId: string, input: RatingAnswersInput) =>
    request<{ contentRating: ContentRatingView }>(`/marketplace/manage/products/${encodeURIComponent(productId)}/rating`, "POST", input)
};
