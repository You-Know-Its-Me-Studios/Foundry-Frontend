import { useEffect, useState, type ReactNode } from "react";
import { useApp } from "../../app/state";
import { mediaCrossOrigin } from "../../services/mediaPresentation";
import { BrowseLink } from "../BrowseReturn";
import { ImageSquare } from "@phosphor-icons/react";

/** Presentation only. Callers retain their existing media authorization and actions. */
export function BrowseMedia({
  to,
  src,
  mediaId,
  alt = "",
  children,
  fallback,
  badge,
  kind = "image",
}: {
  to: string;
  src?: string;
  mediaId?: string;
  alt?: string;
  children?: ReactNode;
  fallback?: ReactNode;
  badge?: ReactNode;
  kind?: string;
}) {
  const [failed, setFailed] = useState<string>();
  const { services } = useApp();
  const [resolved, setResolved] = useState<{ id: string; services: typeof services; url: string }>();
  useEffect(() => {
    if (!mediaId) return;
    let active = true;
    void services.media.url(mediaId).then(url => { if (active) setResolved({ id: mediaId, services, url }); }).catch(() => { if (active) setResolved(undefined); });
    return () => { active = false; };
  }, [mediaId, services]);
  const source = mediaId ? resolved?.id === mediaId && resolved.services === services ? resolved.url : undefined : src;
  return (
    <BrowseLink
      className={`browse-media browse-media-${kind}`}
      to={to}
      tabIndex={-1}
      aria-hidden={alt ? undefined : true}
    >
      {children ||
        (source && failed !== source ? (
          <img
            src={source}
            crossOrigin={mediaCrossOrigin(source)}
            alt={alt}
            loading="lazy"
            onError={() => setFailed(source)}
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
