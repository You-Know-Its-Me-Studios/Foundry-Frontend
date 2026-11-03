import { useState, type ReactNode } from "react";
import { BrowseLink } from "../BrowseReturn";
import { ImageSquare } from "@phosphor-icons/react";

/** Presentation only. Callers retain their existing media authorization and actions. */
export function BrowseMedia({
  to,
  src,
  alt = "",
  children,
  fallback,
  badge,
  kind = "image",
}: {
  to: string;
  src?: string;
  alt?: string;
  children?: ReactNode;
  fallback?: ReactNode;
  badge?: ReactNode;
  kind?: string;
}) {
  const [failed, setFailed] = useState<string>();
  return (
    <BrowseLink
      className={`browse-media browse-media-${kind}`}
      to={to}
      tabIndex={-1}
      aria-hidden={alt ? undefined : true}
    >
      {children ||
        (src && failed !== src ? (
          <img
            src={src}
            alt={alt}
            loading="lazy"
            onError={() => setFailed(src)}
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
}: {
  to: string;
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="browse-card-title">
      <h2>
        <BrowseLink to={to}>{title}</BrowseLink>
      </h2>
      {action}
    </div>
  );
}

export function BrowseMetadata({ children }: { children: ReactNode }) {
  return <div className="browse-metadata">{children}</div>;
}
