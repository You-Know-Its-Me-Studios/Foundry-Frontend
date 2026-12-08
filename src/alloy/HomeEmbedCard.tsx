import { BookOpen, FileText, GameController, Package, Play, UsersThree, X } from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { PackageXRayBadge } from "../components/BrandMarks";
import { GlintMark } from "../glint/brand";
import { usePublicApiBase } from "../app/publicApiBase";
import { glintUrl, servesGlintUnderPath } from "../domain/origins";
import { courseFileUrl } from "../services/courses";
import { pulseIsLive, pulseLabel } from "../domain/project-pulse";
import type { FoundryEmbed } from "./homeApi";
import { useProductImpression } from "../app/impressions";

const KIND_LABEL = {
  product: "Marketplace",
  course: "Course",
  project: "Project",
  blog: "Blog",
  glint: "Glint"
} as const;
const KIND_ICON = {
  product: Package,
  course: BookOpen,
  project: UsersThree,
  blog: FileText,
  glint: GameController
} as const;
const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const plural = (count: number, one: string) => `${count} ${count === 1 ? one : `${one}s`}`;

function resolveGlintHref(embed: Extract<FoundryEmbed, { kind: "glint" }>) {
  if (/^https?:\/\//i.test(embed.href)) {
    try {
      const parsed = new URL(embed.href);
      if (servesGlintUnderPath() && parsed.hostname.toLowerCase() === "glint.joinfoundry.xyz") {
        return glintUrl(parsed.pathname + parsed.search + parsed.hash);
      }
    } catch {
      // Fall through to raw href.
    }
    return embed.href;
  }
  if (embed.href.startsWith("/glint/")) return embed.href;
  if (embed.href.startsWith("/")) return glintUrl(embed.href);
  return glintUrl(`/games/${encodeURIComponent(embed.slug || embed.id)}`);
}

/** The item's picture: an upload, a listing image address, a course thumbnail or a Glint cover, or its kind's icon. */
function EmbedPicture({ embed }: { embed: FoundryEmbed }) {
  const apiBase = usePublicApiBase();
  const src =
    embed.kind === "course"
      ? embed.thumbnailId &&
        courseFileUrl(embed.id, embed.thumbnailId, undefined, false, apiBase || undefined, "foundry")
      : embed.src;
  const mediaId =
    embed.kind === "course" || embed.kind === "blog"
      ? undefined
      : embed.kind === "glint"
        ? embed.mediaId || embed.thumbnailMediaId
        : embed.mediaId;
  const Icon = KIND_ICON[embed.kind];
  const art = (
    <span className="alloy-home-embed-art" aria-hidden="true">
      <Icon size={28} />
    </span>
  );
  if (!src && !mediaId) return art;
  // A picture that cannot load shows the kind's icon instead of a retry box.
  return (
    <ResponsiveMedia
      className="alloy-home-embed-image"
      mediaId={mediaId}
      src={src || undefined}
      alt=""
      imageWidth={256}
      sizes="96px"
      loading="lazy"
      retryable={false}
      fallback={art}
    />
  );
}

/** Price and inspection for a product, level and lessons for a course, activity and roles for a
 * project, description for a blog post, and playable CTA for a Glint game. */
function EmbedFacts({ embed }: { embed: FoundryEmbed }) {
  if (embed.kind === "blog") return <span className="alloy-home-embed-line">{embed.description}</span>;
  if (embed.kind === "glint") {
    const details = [embed.priceLabel, embed.authorName].filter(Boolean).join(" · ");
    return (
      <span className="alloy-home-embed-meta alloy-home-embed-glint-meta">
        <span className="alloy-home-embed-glint-cta">
          <Play size={12} weight="fill" aria-hidden="true" />
          Play on Glint
        </span>
        {details && <span className="alloy-home-embed-glint-details">{details}</span>}
      </span>
    );
  }
  if (embed.kind === "product")
    return (
      <span className="alloy-home-embed-meta">
        <strong>{embed.priceLabel}</strong>
        {embed.hasXRay && (
          <PackageXRayBadge size="small" className="alloy-home-embed-trust" />
        )}
      </span>
    );
  if (embed.kind === "course")
    return (
      <span className="alloy-home-embed-meta">
        <strong>{embed.priceLabel}</strong>
        <span>
          {[embed.difficulty && capitalize(embed.difficulty), plural(embed.lessonCount, "Lesson")]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
    );
  const pulse = pulseLabel(embed.pulse);
  return (
    <span className="alloy-home-embed-meta">
      {pulse && (
        <span className={`alloy-home-pulse${pulseIsLive(embed.pulse) ? " is-live" : ""}`}>
          {pulse}
        </span>
      )}
      <span>
        {[embed.openRoles ? plural(embed.openRoles, "Open Role") : "", embed.stageLabel]
          .filter(Boolean)
          .join(" · ")}
      </span>
    </span>
  );
}

/**
 * A Foundry product, course, project, blog post or Glint game inside a post, read live: it opens
 * the item's page. In the composer it only shows what will be posted (`interactive={false}`), with
 * a button to take attached work off.
 */
export function FoundryEmbedCard({
  embed,
  onRemove,
  interactive = !onRemove
}: {
  embed: FoundryEmbed;
  onRemove?: () => void;
  interactive?: boolean;
}) {
  // A posted product card is a discovery impression once seen; the composer's preview is not.
  const seen = useProductImpression(interactive && embed.kind === "product" ? embed.id : undefined);
  const eyebrow =
    embed.kind === "product" && embed.categoryLabel
      ? `${KIND_LABEL.product} · ${embed.categoryLabel}`
      : embed.kind === "glint" && embed.genreLabel
        ? `${KIND_LABEL.glint} · ${embed.genreLabel}`
        : KIND_LABEL[embed.kind];
  const content = (
    <>
      <EmbedPicture embed={embed} />
      <span className="alloy-home-embed-copy">
        <small className={embed.kind === "glint" ? "alloy-home-embed-glint-head" : undefined}>
          {embed.kind === "glint" && (
            <GlintMark decorative className="alloy-home-embed-glint-mark" />
          )}
          <span>{eyebrow}</span>
        </small>
        <strong className="alloy-home-embed-title">{embed.title}</strong>
        {embed.kind === "project" && embed.tagline && (
          <span className="alloy-home-embed-line">{embed.tagline}</span>
        )}
        {embed.kind === "glint" && embed.summary && (
          <span className="alloy-home-embed-line">{embed.summary}</span>
        )}
        <EmbedFacts embed={embed} />
      </span>
    </>
  );
  if (!interactive)
    return (
      <div className="alloy-home-embed" data-kind={embed.kind}>
        {content}
        {onRemove && (
          <button
            type="button"
            className="alloy-home-embed-remove"
            aria-label={`Remove ${embed.title}`}
            onClick={onRemove}
          >
            <X size={16} weight="bold" />
          </button>
        )}
      </div>
    );
  const href = embed.kind === "glint" ? resolveGlintHref(embed) : embed.href;
  if (/^https?:\/\//i.test(href)) {
    return (
      <a className="alloy-home-embed" data-kind={embed.kind} href={href}>
        {content}
      </a>
    );
  }
  return (
    <Link ref={seen} className="alloy-home-embed" data-kind={embed.kind} to={href}>
      {content}
    </Link>
  );
}
