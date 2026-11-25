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
  // for every attachment on the page; opening it always uses a freshly issued address.
  const prepared = useRef({ generation: 0, objectUrl: "", started: false });
  // A new attachment starts over; an answer for the previous one is ignored.
  useEffect(() => {
    const state = prepared.current;
    state.generation++;
    state.started = false;
    setUrl("");
    setError("");
    return () => {
      state.generation++;
      if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
      state.objectUrl = "";
    };
  }, [mediaId]);
  const prepare = () => {
    const state = prepared.current, generation = state.generation;
    if (state.started) return;
    state.started = true;
    void services.media
      .url(mediaId)
      .then(u => {
        if (generation !== state.generation) return URL.revokeObjectURL(u);
        state.objectUrl = u;
        setUrl(u);
      })
      .catch(e => {
        if (generation === state.generation) setError(e.message);
      });
  };
  const open = () => {
    const generation = prepared.current.generation;
    const popup = window.open("about:blank", "_blank");
    if (popup) popup.opener = null;
    void services.media
      .url(mediaId)
      .then(fresh => {
        if (generation === prepared.current.generation) setUrl(fresh);
        if (popup) popup.location.href = fresh;
      })
      .catch(e => {
        popup?.close();
        if (generation === prepared.current.generation) setError(e.message);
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
      onClick={event => {
        event.preventDefault();
        open();
      }}
      // A middle click opens the attachment too, never the placeholder address.
      onAuxClick={event => {
        if (event.button !== 1) return;
        event.preventDefault();
        open();
      }}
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
  sizes = "(max-width: 768px) calc(100vw - 48px), 768px",
  onError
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
  onError?: () => void;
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
      onError={onError}
    />
  );
}
