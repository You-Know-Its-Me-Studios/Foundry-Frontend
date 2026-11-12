import { useEffect, useState } from "react";
import { ArrowUpRight } from "@phosphor-icons/react";
import { useApp } from "../../app/state";
import { isDemoMode } from "../../services/api";
import type { MediaAttachment } from "../../domain/models";
import { InlineLoader } from "../loading/Loaders";
import { ResponsiveMedia } from "../ResponsiveMedia";

export function MediaLink({ mediaId, label }: { mediaId: string; label: string }) {
  const { services } = useApp();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    let objectUrl = "";
    void services.media
      .url(mediaId)
      .then(u => {
        objectUrl = u;
        if (alive) setUrl(u);
        else URL.revokeObjectURL(u);
      })
      .catch(e => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [mediaId, services]);
  return error ? (
    <span role="alert" className="inline-error">
      {error}
    </span>
  ) : url ? (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="text-link"
      onClick={
        isDemoMode
          ? undefined
          : event => {
              event.preventDefault();
              const popup = window.open("about:blank", "_blank");
              if (popup) popup.opener = null;
              void services.media
                .url(mediaId)
                .then(fresh => {
                  setUrl(fresh);
                  if (popup) popup.location.href = fresh;
                })
                .catch(e => {
                  popup?.close();
                  setError(e.message);
                });
            }
      }
    >
      {label}
      <ArrowUpRight size={18} />
    </a>
  ) : (
    <InlineLoader className="muted" label="Loading attachment…" />
  );
}
export function MediaImage({
  mediaId,
  alt,
  className,
  retryable = true,
  media,
  loading = "eager",
  sizes = "(max-width: 768px) calc(100vw - 48px), 768px"
}: {
  mediaId: string;
  alt: string;
  className?: string;
  retryable?: boolean;
  media?: MediaAttachment;
  loading?: "eager" | "lazy";
  sizes?: string;
}) {
  return (
    <ResponsiveMedia
      mediaId={mediaId}
      media={media}
      alt={alt}
      className={className}
      retryable={retryable}
      loading={loading}
      sizes={sizes}
    />
  );
}
