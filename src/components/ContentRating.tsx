import { useId } from "react";
import {
  CONTENT_RATINGS,
  CONTENT_TAGS,
  contentRatingLabel,
  contentTagLabel,
  ratingRank,
  type ContentRatingInput,
  type ContentRatingView,
  type ContentTag
} from "../domain/content-rating";

/** A page's rating line: "Rated Mature · Violence, Blood and gore", or "Not rated". */
export function ContentRatingSummary({ value }: { value?: ContentRatingView | null }) {
  return (
    <p className="content-rating" data-rating={value?.rating || "none"}>
      <span className="content-rating-badge">{value ? `Rated ${contentRatingLabel(value.rating)}` : "Not rated"}</span>
      {!!value?.tags.length && <span className="content-rating-tags">{value.tags.map(contentTagLabel).join(", ")}</span>}
    </p>
  );
}

/** The small label on a card, for Teen, Mature and Adult. Everyone and unrated show nothing. */
export function ContentRatingBadge({ value }: { value?: ContentRatingView | null }) {
  if (!value || value.rating === "everyone") return null;
  return (
    <span className="content-rating-badge" data-rating={value.rating}>
      {contentRatingLabel(value.rating)}
    </span>
  );
}

/** The creator's choice when publishing. A moderator's rating is the floor: lower ratings are
 * unavailable and the moderator's tags stay checked. */
export function ContentRatingField({
  value,
  floor,
  onChange
}: {
  value: ContentRatingInput | null;
  floor?: ContentRatingInput | null;
  onChange: (value: ContentRatingInput) => void;
}) {
  const id = useId();
  const tags = value?.tags || [];
  const choose = (rating: ContentRatingInput["rating"]) => onChange({ rating, tags: [...new Set([...tags, ...(floor?.tags || [])])] });
  const toggle = (tag: ContentTag, on: boolean) => {
    if (!value) return;
    onChange({ ...value, tags: on ? [...tags, tag] : tags.filter(item => item !== tag) });
  };
  return (
    <div className="content-rating-field">
      <fieldset className="content-rating-options" aria-describedby={`${id}-note`}>
        <legend>Content rating</legend>
        {CONTENT_RATINGS.map(option => {
          const below = !!floor && ratingRank(option.value) < ratingRank(floor.rating);
          return (
            <label key={option.value} className="content-rating-option" data-selected={value?.rating === option.value || undefined}>
              <input
                type="radio"
                name={`${id}-rating`}
                checked={value?.rating === option.value}
                disabled={below}
                onChange={() => choose(option.value)}
              />
              <span>
                <strong>{option.label}</strong>
                <small>{option.description}</small>
              </span>
            </label>
          );
        })}
      </fieldset>
      <p className="content-rating-note" id={`${id}-note`}>
        {floor
          ? `Foundry rated this ${contentRatingLabel(floor.rating)}. You can choose a higher rating, but not a lower one, and the tags Foundry added stay.`
          : "Players and buyers need a verified identity to play, download or buy anything rated Mature or Adult."}
      </p>
      <fieldset className="content-rating-tag-list">
        <legend>Content tags</legend>
        {CONTENT_TAGS.map(tag => {
          const locked = !!floor?.tags.includes(tag.value);
          return (
            <label key={tag.value} className="checkbox-label content-rating-tag">
              <input
                type="checkbox"
                checked={tags.includes(tag.value)}
                disabled={!value || locked}
                onChange={event => toggle(tag.value, event.target.checked)}
              />
              <span>{tag.label}</span>
            </label>
          );
        })}
        {!value && <p className="content-rating-note">Choose a rating first.</p>}
      </fieldset>
    </div>
  );
}
