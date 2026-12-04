import { useId } from "react";
import { contentRatingLabel, contentTagList, type ContentRatingLevel, type ContentRatingView, type ContentTag } from "../domain/content-rating";
import "./content-rating.css";

type BadgeKey = ContentRatingLevel | "not-rated";
type BadgeSize = "small" | "regular";

/** The badge images (public/media/ratings, made from the owner's originals in references/ratings):
 * each rating at its two display sizes, as 1x and 2x WebP with PNG fallbacks. Only this component
 * knows their paths. Sizes are set so the layout never shifts while they load. */
const BADGES = "/media/ratings";
const DIMENSIONS: Record<BadgeKey, Record<BadgeSize, [number, number]>> = {
  everyone: { small: [97, 20], regular: [136, 28] },
  teen: { small: [97, 20], regular: [135, 28] },
  mature: { small: [97, 20], regular: [136, 28] },
  adult: { small: [96, 20], regular: [135, 28] },
  "not-rated": { small: [96, 20], regular: [134, 28] }
};
const MEANINGS: Record<BadgeKey, string> = {
  everyone: "Suitable for all ages.",
  teen: "May have realistic violence without gore, some blood, mild language, suggestive themes or simulated gambling.",
  mature:
    "May have intense violence, gore, strong language, drug use, nudity or sexual themes that aren't explicit. Needs a verified identity to play, download or buy.",
  adult: "May have sexually explicit content or real-money gambling. Needs a verified identity to play, download or buy.",
  "not-rated": "The creator hasn't answered Foundry's rating questions yet."
};

/** One line on what a rating means, for the badge's tip and the rating questions' result. */
export const ratingMeaning = (rating?: ContentRatingLevel | null) => MEANINGS[rating || "not-rated"];

/** A rating badge: small on cards and tiles, regular on product and game pages. Hovering, or
 * focusing a regular badge (tapping it on a phone), shows what the rating means and its tags. */
export function RatingBadge({
  rating,
  tags = [],
  size = "regular"
}: {
  rating?: ContentRatingLevel | null;
  tags?: ContentTag[];
  size?: BadgeSize;
}) {
  const id = useId();
  const key: BadgeKey = rating || "not-rated";
  const [width, height] = DIMENSIONS[key][size];
  const file = `${BADGES}/rating-${key}-${size}`;
  const listed = contentTagList(tags);
  return (
    <span className="rating-badge" data-size={size} tabIndex={size === "regular" ? 0 : undefined} aria-describedby={id}>
      <picture>
        <source type="image/webp" srcSet={`${file}.webp 1x, ${file}@2x.webp 2x`} />
        <img
          src={`${file}.png`}
          srcSet={`${file}.png 1x, ${file}@2x.png 2x`}
          width={width}
          height={height}
          alt={rating ? `Rated ${contentRatingLabel(rating)}` : "Not rated"}
          decoding="async"
        />
      </picture>
      <span className="rating-badge-tip" role="tooltip" id={id}>
        {MEANINGS[key]}
        {listed && ` Content: ${listed}.`}
      </span>
    </span>
  );
}

/** A product or game page's rating: the badge, then its content tags as text. */
export function ContentRatingSummary({ value }: { value?: ContentRatingView | null }) {
  const listed = contentTagList(value?.tags);
  return (
    <div className="content-rating">
      <RatingBadge rating={value?.rating} tags={value?.tags} />
      {listed && <span className="content-rating-tags">{listed}</span>}
    </div>
  );
}
