import { type CSSProperties, type ReactNode } from "react";
import type { LinkProps } from "react-router-dom";
import { ResponsiveMedia } from "../ResponsiveMedia";
import { BrowseLink } from "../BrowseReturn";
import { ImageSquare } from "@/components/icons";
import type { MediaAttachment } from "../../domain/models";
// Cards also appear outside browse pages (profile sidebars, home), so they bring their own styles.
import "./browse.css";

/** Presentation only. Callers retain their existing media authorization and actions. */
export function BrowseMedia({
  to,
  src,
  mediaId,
  media,
  alt = "",
  children,
  fallback,
  badge,
  kind = "image",
  loading = "lazy",
  priority = false,
  style,
  link
}: {
  to: string;
  src?: string;
  mediaId?: string;
  media?: MediaAttachment;
  alt?: string;
  children?: ReactNode;
  fallback?: ReactNode;
  badge?: ReactNode;
  kind?: string;
  loading?: "eager" | "lazy";
  /** One of the first cards on screen: loads at once, ahead of other images. */
  priority?: boolean;
  /** Shared-element styling and link options from `useSharedElements`. */
  style?: CSSProperties;
  link?: Partial<LinkProps>;
}) {
  return (
    <BrowseLink
      className={`browse-media browse-media-${kind}`}
      to={to}
      style={style}
      {...link}
      tabIndex={-1}
      aria-hidden={alt ? undefined : true}
    >
      {children ||
        (mediaId || src ? (
          <ResponsiveMedia
            mediaId={mediaId}
            media={media}
            src={src}
            alt={alt}
            loading={priority ? "eager" : loading}
            fetchPriority={priority ? "high" : undefined}
            imageWidth={768}
            sizes="(max-width: 600px) calc(100vw - 64px), (max-width: 1100px) 42vw, 360px"
            retryable={false}
          />
        ) : (
          <span className="browse-media-fallback">
            {fallback || <ImageSquare size={38} weight="thin" />}
          </span>
        ))}
      {badge && <span className="browse-media-badge">{badge}</span>}
    </BrowseLink>
  );
}

export function BrowseCardTitle({
  to,
  title,
  action,
  titleStyle,
  link,
  stretch = true
}: {
  to: string;
  title: string;
  action?: ReactNode;
  titleStyle?: CSSProperties;
  link?: Partial<LinkProps>;
  /** The title link covers the whole card, so the card opens from anywhere inside it (styles.css).
   * Editor previews turn this off so a click there never leaves the editor. */
  stretch?: boolean;
}) {
  return (
    <div className="browse-card-title">
      <h2>
        <BrowseLink to={to} {...link} className={stretch ? "card-link" : undefined}>
          {titleStyle ? <span style={titleStyle}>{title}</span> : title}
        </BrowseLink>
      </h2>
      {action}
    </div>
  );
}

export function BrowseMetadata({ children }: { children: ReactNode }) {
  return <div className="browse-metadata">{children}</div>;
}
