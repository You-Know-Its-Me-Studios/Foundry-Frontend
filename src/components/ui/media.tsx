import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "@/components/icons";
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
  const isInlineImageUrl = (href: string) => {
    try {
      return new URL(href, window.location.href).pathname.includes("/image/");
    } catch {
      return false;
    }
  };
  const activate = (href: string) => {
    const inlineImage = isInlineImageUrl(href);
    const target = new URL(href, window.location.href);
    if (!inlineImage && !target.searchParams.has("download")) {
      target.searchParams.set("download", "1");
    }
    const link = document.createElement("a");
    link.href = target.href;
    link.rel = "noopener noreferrer";
    link.referrerPolicy = "no-referrer";
    if (inlineImage) link.target = "_blank";
    else link.setAttribute("download", "");
    document.body.appendChild(link);
    link.click();
    link.remove();
  };
  const open = () => {
    const generation = prepared.current.generation;
    void services.media
      .url(mediaId)
      .then(fresh => {
        if (generation === prepared.current.generation) setUrl(fresh);
        activate(fresh);
      })
      .catch(e => {
        if (generation === prepared.current.generation) setError(e.message);
      });
  };
  const inlineImage = !!url && isInlineImageUrl(url);
  return error ? (
    <span role="alert" className="inline-error">
      {error}
    </span>
  ) : (
    <a
      href={url || "#"}
      target={inlineImage ? "_blank" : undefined}
      rel="noopener noreferrer"
      className="text-link"
      onPointerEnter={prepare}
      onFocus={prepare}
      onClick={event => {
        if (url && inlineImage) return;
        event.preventDefault();
        if (url) activate(url);
        else open();
      }}
      // A middle click opens the attachment too, never the placeholder address.
      onAuxClick={event => {
        if (event.button !== 1) return;
        if (url && inlineImage) return;
        event.preventDefault();
        if (url) activate(url);
        else open();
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
