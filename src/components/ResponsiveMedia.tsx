import { useContext, useEffect, useState, type ImgHTMLAttributes, type ReactNode } from "react";
import { usePublicApiBase } from "../app/publicPresentation";
import { AppContext } from "../app/state";
import type { MediaAttachment } from "../domain/models";
import { API_BASE, isLocalMockMode } from "../services/api";
import { currentApplication } from "../services/application";
import { mediaCrossOrigin } from "../services/mediaPresentation";

/** Sources are delivery endpoints, never evidence that a viewer is authorized. */
export function useMediaSource(
  mediaId?: string,
  source?: string,
  width = 768,
  supplied?: MediaAttachment,
  attempt = 0
) {
  const app = useContext(AppContext);
  const apiBase = usePublicApiBase() || API_BASE;
  const media = supplied || app?.data.media.find(item => item.id === mediaId);
  const application = app?.application || currentApplication();
  const legacy = isLocalMockMode;
  const image = media?.image;
  const publicImage = !legacy && media?.publicPresentation && image;
  const identity = `${publicImage ? "public" : `${application}:${app?.data.session.profileId || "anonymous"}`}:${mediaId || source || ""}:${image?.version || ""}:${attempt}`;
  const [resolved, setResolved] = useState<{ identity: string; url?: string; failed?: boolean }>();
  useEffect(() => {
    if (!legacy || !mediaId || !app?.services) return;
    let active = true;
    void app.services.media.url(mediaId).then(
      url => {
        if (active) setResolved({ identity, url });
      },
      () => {
        if (active) setResolved({ identity, failed: true });
      }
    );
    return () => {
      active = false;
    };
  }, [legacy, mediaId, app?.services, identity]);
  const path = (id: string, pixels: number) =>
    publicImage
      ? `/presentation-images/${encodeURIComponent(id)}/${encodeURIComponent(image.version)}/${pixels}.webp`
      : `${apiBase}/media/${encodeURIComponent(id)}/image/${pixels}?app=${application}`;
  const candidates = image?.variants
    .filter(item => item.width > 0)
    .sort((a, b) => a.width - b.width);
  const selected = candidates?.find(item => item.width >= width) || candidates?.at(-1);
  return {
    identity,
    src: !mediaId
      ? source
      : legacy
        ? resolved?.identity === identity
          ? resolved.url
          : undefined
        : path(mediaId, selected?.width || width),
    srcSet:
      mediaId && !legacy && candidates?.length
        ? candidates.map(item => `${path(mediaId, item.width)} ${item.width}w`).join(", ")
        : undefined,
    width: image?.width,
    height: image?.height,
    failed: legacy && resolved?.identity === identity && resolved.failed
  };
}

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet"> & {
  mediaId?: string;
  src?: string;
  media?: MediaAttachment;
  imageWidth?: number;
  retryable?: boolean;
  fallback?: ReactNode;
};

export function ResponsiveMedia({
  mediaId,
  src,
  media,
  imageWidth = 768,
  retryable = true,
  fallback,
  ...props
}: Props) {
  const [attempt, setAttempt] = useState(0);
  const source = useMediaSource(mediaId, src, imageWidth, media, attempt);
  return (
    <ResolvedImage
      key={source.identity}
      source={source}
      retryable={retryable}
      retry={() => setAttempt(value => value + 1)}
      fallback={fallback}
      {...props}
    />
  );
}

function ResolvedImage({
  source,
  retryable,
  retry,
  fallback,
  ...props
}: Omit<Props, "mediaId" | "media" | "src" | "imageWidth"> & {
  source: ReturnType<typeof useMediaSource>;
  retry: () => void;
}) {
  const [failed, setFailed] = useState(false),
    [loaded, setLoaded] = useState(false);
  if (failed || source.failed)
    return (
      fallback || (
        <span className={props.className} data-media-state="failed" role="status">
          {retryable ? (
            <button type="button" className="text-link" onClick={retry}>
              Retry Loading Image
            </button>
          ) : (
            "Image unavailable"
          )}
        </span>
      )
    );
  if (!source.src)
    return (
      <span
        className={props.className}
        data-media-state="loading"
        aria-label="Loading image"
        aria-busy="true"
      />
    );
  return (
    <img
      {...props}
      src={source.src}
      srcSet={source.srcSet}
      crossOrigin={mediaCrossOrigin(source.src)}
      width={props.width || source.width}
      height={props.height || source.height}
      decoding={props.decoding || "async"}
      loading={props.loading || "eager"}
      data-media-state={loaded ? "loaded" : "loading"}
      aria-busy={!loaded}
      onLoad={event => {
        setLoaded(true);
        props.onLoad?.(event);
      }}
      onError={event => {
        setFailed(true);
        props.onError?.(event);
      }}
    />
  );
}
