import { useId } from "react";
import { Star, StarHalf } from "@phosphor-icons/react";
import "./star-rating.css";

const scores = [1, 2, 3, 4, 5];

export function RatingStars({ value }: { value: number }) {
  const rounded = Math.round(value * 2) / 2;
  const label = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value);
  return (
    <span className="rating-stars" role="img" aria-label={`${label} out of 5 stars`}>
      {scores.map(score => {
        const Icon = rounded === score - 0.5 ? StarHalf : Star;
        return (
          <Icon key={score} size={17} weight={rounded >= score ? "fill" : "regular"} aria-hidden="true" />
        );
      })}
    </span>
  );
}

export function StarRatingInput({
  value,
  onChange,
  disabled
}: {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="rating-field" disabled={disabled}>
      <legend>Rating <span className="rating-required" aria-hidden="true">*</span></legend>
      <div className="rating-choices">
        {scores.map(score => (
          <label className="rating-choice" key={score}>
            <input
              className="sr-only"
              type="radio"
              name={name}
              value={score}
              checked={value === score}
              onChange={() => onChange(score)}
              aria-label={score === 1 ? "1 star" : `${score} stars`}
              required
            />
            <span className="rating-choice-icon" aria-hidden="true">
              <Star size={24} weight={score <= value ? "fill" : "regular"} />
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
