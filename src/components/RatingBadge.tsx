import { useId } from "react";
import {
  contentRatingLabel,
  contentTagList,
  type ContentRatingLevel,
  type ContentRatingView,
  type ContentTag
} from "../domain/content-rating";
import "./content-rating.css";

type BadgeKey = ContentRatingLevel | "not-rated";
type BadgeSize = "small" | "regular";

type PigmentSpec = {
  code: string;
  upper: string;
  bg: string;
  ink: string;
  border: string;
};

const PIGMENTS: Record<BadgeKey, PigmentSpec> = {
  everyone: {
    code: "E",
    upper: "EVERYONE",
    bg: "#B8F2C9",
    ink: "#072614",
    border: "#072614"
  },
  teen: {
    code: "T",
    upper: "TEEN",
    bg: "#BAE0FF",
    ink: "#081F3D",
    border: "#081F3D"
  },
  mature: {
    code: "M",
    upper: "MATURE",
    bg: "#FFD659",
    ink: "#1C1302",
    border: "#1C1302"
  },
  adult: {
    code: "18+",
    upper: "ADULT",
    bg: "#111114",
    ink: "#FFFFFF",
    border: "#EF4444"
  },
  "not-rated": {
    code: "?",
    upper: "NOT RATED",
    bg: "#E2E8F0",
    ink: "#1E293B",
    border: "#475569"
  }
};

const SIZE_PX: Record<BadgeSize, number> = {
  small: 32,
  regular: 56
};

const MEANINGS: Record<BadgeKey, string> = {
  everyone: "Suitable for all ages.",
  teen: "May have realistic violence without gore, some blood, mild language, suggestive themes or simulated gambling.",
  mature:
    "May have intense violence, gore, strong language, drug use, nudity or sexual themes that aren't explicit. Restricted to verified adults (18+).",
  adult: "May have sexually explicit content or real-money gambling. Restricted to verified adults (18+).",
  "not-rated": "The creator hasn't answered Foundry's rating questions yet."
};

/** One line on what a rating means, for the badge's tip and the rating questions' result. */
export const ratingMeaning = (rating?: ContentRatingLevel | null) => MEANINGS[rating || "not-rated"];

/** Square Print Pigment Monoblock SVG stamp: flat structural pigments, distinct grayscale-safe
 * corner geometry, and Swiss grotesque typography across Foundry Marketplace and Glint. */
function RatingStampSvg({
  ratingKey,
  size,
  label
}: {
  ratingKey: BadgeKey;
  size: BadgeSize;
  label: string;
}) {
  const uid = useId();
  const clipId = `rating-clip-${uid}`;
  const hatchId = `rating-hatch-${uid}`;
  const spec = PIGMENTS[ratingKey];
  const px = SIZE_PX[size];
  const compact = size === "small";
  const isAdult = ratingKey === "adult";
  const isNotRated = ratingKey === "not-rated";

  if (compact) {
    return (
      <svg
        className="rating-badge-svg"
        width={px}
        height={px}
        viewBox="0 0 100 100"
        role="img"
        aria-label={label}
        focusable="false"
      >
        <defs>
          <clipPath id={clipId}>
            <rect x="1.5" y="1.5" width="97" height="97" rx="6" />
          </clipPath>
          {isNotRated && (
            <pattern
              id={hatchId}
              width="8"
              height="8"
              patternTransform="rotate(45 0 0)"
              patternUnits="userSpaceOnUse"
            >
              <line x1="0" y1="0" x2="0" y2="8" stroke="#94A3B8" strokeWidth="2" opacity="0.45" />
            </pattern>
          )}
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <rect x="0" y="0" width="100" height="100" fill={spec.bg} />
          {isNotRated && <rect x="0" y="0" width="100" height="100" fill={`url(#${hatchId})`} />}
          {isAdult && <rect x="0" y="0" width="100" height="12" fill="#EF4444" />}
          {ratingKey === "mature" && <polygon points="72,0 100,0 100,28" fill={spec.ink} />}
          {ratingKey === "everyone" && <circle cx="84" cy="16" r="6" fill={spec.ink} />}
          {ratingKey === "teen" && (
            <rect x="77" y="10" width="12" height="12" fill="none" stroke={spec.ink} strokeWidth="3" />
          )}
          <text
            x="50"
            y={isAdult ? 70 : 68}
            textAnchor="middle"
            fill={spec.ink}
            fontFamily="var(--font-condensed, 'IBM Plex Sans Condensed', 'Helvetica Neue', sans-serif)"
            fontSize={isAdult ? 42 : 54}
            fontWeight="900"
            letterSpacing="-2"
          >
            {spec.code}
          </text>
        </g>
        <rect
          x="1.5"
          y="1.5"
          width="97"
          height="97"
          rx="6"
          fill="none"
          stroke={spec.border}
          strokeWidth={isAdult ? 3 : 2.5}
          strokeOpacity={isAdult ? 1 : 0.35}
        />
      </svg>
    );
  }

  return (
    <svg
      className="rating-badge-svg"
      width={px}
      height={px}
      viewBox="0 0 100 100"
      role="img"
      aria-label={label}
      focusable="false"
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="1.5" y="1.5" width="97" height="97" rx="5" />
        </clipPath>
        {isNotRated && (
          <pattern
            id={hatchId}
            width="9"
            height="9"
            patternTransform="rotate(45 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <line x1="0" y1="0" x2="0" y2="9" stroke="#94A3B8" strokeWidth="1.6" opacity="0.35" />
          </pattern>
        )}
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="100" height="100" fill={spec.bg} />
        {isNotRated && <rect x="0" y="0" width="100" height="100" fill={`url(#${hatchId})`} />}
        {ratingKey === "everyone" && <circle cx="84" cy="16" r="5" fill={spec.ink} />}
        {ratingKey === "teen" && (
          <rect x="78" y="11" width="11" height="11" fill="none" stroke={spec.ink} strokeWidth="2.5" />
        )}
        {ratingKey === "mature" && <polygon points="75,0 100,0 100,25" fill={spec.ink} />}
        {isAdult && <rect x="0" y="0" width="100" height="8" fill="#EF4444" />}

        <text
          x="10"
          y={isAdult ? 21 : 17}
          fill={spec.ink}
          opacity="0.72"
          fontFamily="var(--font-mono, 'IBM Plex Mono', monospace)"
          fontSize="8"
          fontWeight="700"
          letterSpacing="0.8"
        >
          FOUNDRY
        </text>

        <text
          x="9"
          y="67"
          fill={spec.ink}
          fontFamily="var(--font-condensed, 'IBM Plex Sans Condensed', 'Helvetica Neue', sans-serif)"
          fontSize={isAdult ? 44 : 56}
          fontWeight="900"
          letterSpacing="-2.5"
        >
          {spec.code}
        </text>

        <line
          x1="9"
          y1="75.5"
          x2="91"
          y2="75.5"
          stroke={spec.ink}
          strokeWidth="1.5"
          strokeOpacity={isAdult ? 0.35 : 0.28}
        />

        <text
          x="9"
          y="89.5"
          fill={spec.ink}
          fontFamily="var(--font-condensed, 'IBM Plex Sans Condensed', 'Helvetica Neue', sans-serif)"
          fontSize={isNotRated ? 10.5 : 11.5}
          fontWeight="800"
          letterSpacing="0.9"
        >
          {spec.upper}
        </text>
      </g>
      <rect
        x="1.5"
        y="1.5"
        width="97"
        height="97"
        rx="5"
        fill="none"
        stroke={spec.border}
        strokeWidth="2"
        strokeOpacity={isAdult ? 1 : 0.3}
      />
    </svg>
  );
}

/** A square (1:1) rating card: small (32px) on cards and tiles, regular (56px) on product and game
 * pages. Hovering, or focusing a regular badge (tapping it on a phone), shows what the rating means
 * and its content tags. */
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
  const listed = contentTagList(tags);
  const ariaLabel = rating ? `Rated ${contentRatingLabel(rating)}` : "Not rated";
  return (
    <span
      className="rating-badge"
      data-size={size}
      data-rating={key}
      tabIndex={size === "regular" ? 0 : undefined}
      aria-describedby={id}
    >
      <RatingStampSvg ratingKey={key} size={size} label={ariaLabel} />
      <span className="rating-badge-tip" role="tooltip" id={id}>
        {MEANINGS[key]}
        {listed && ` Content: ${listed}.`}
      </span>
    </span>
  );
}

/** A product or game page's rating: the square card, then its content tags as text. */
export function ContentRatingSummary({ value }: { value?: ContentRatingView | null }) {
  const listed = contentTagList(value?.tags);
  return (
    <div className="content-rating">
      <RatingBadge rating={value?.rating} tags={value?.tags} />
      {listed && <span className="content-rating-tags">{listed}</span>}
    </div>
  );
}
