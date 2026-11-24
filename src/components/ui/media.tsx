import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "@phosphor-icons/react";
import { useApp } from "../../app/state";

import type { MediaAttachment } from "../../domain/models";
import { ResponsiveMedia } from "../ResponsiveMedia";

export function MediaLink({ mediaId, label }: { mediaId: string; label: string }) {
  const { services } = useApp();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  // The address is read when the link is about to be used (pointer or keyboard focus), not
  // for every attachment on the page; a click always opens a freshly issued address.
  const prepared = useRef<{ alive: boolean; objectUrl: string; started: boolean }>({ alive: true, objectUrl: "", started: false });
  useEffect(() => {
    const state = prepared.current;
    state.alive = true;
    return () => {
      state.alive = false;
      if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
    };
  }, []);
  const prepare = () => {
    const state = prepared.current;
    if (state.started) return;
    state.started = true;
    void services.media
      .url(mediaId)
      .then(u => {
        state.objectUrl = u;
        if (state.alive) setUrl(u);
        else URL.revokeObjectURL(u);
      })
      .catch(e => {
        if (state.alive) setError(e.message);
      });
  };
  return error ? (
    <span role="alert" className="inline-error">
      {error}
    </span>
  ) : (
    <a
      href={url || "#"}
      target="_blank"
      rel="noreferrer"
      className="text-link"
      onPointerEnter={prepare}
      onFocus={prepare}
      onClick={
        event => {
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
  );
}
export function MediaImage({
  mediaId,
  alt,
  className,
  retryable = true,
  media,
  loading = "lazy",
  priority = false,
  sizes = "(max-width: 768px) calc(100vw - 48px), 768px"
}: {
  mediaId: string;
  alt: string;
  className?: string;
  retryable?: boolean;
  media?: MediaAttachment;
  loading?: "eager" | "lazy";
  /** The page's main image: loads at once, ahead of other images. */
  priority?: boolean;
  sizes?: string;
}) {
  return (
    <ResponsiveMedia
      mediaId={mediaId}
      media={media}
      alt={alt}
      className={className}
      retryable={retryable}
      loading={priority ? "eager" : loading}
      fetchPriority={priority ? "high" : undefined}
      sizes={sizes}
    />
  );
}
