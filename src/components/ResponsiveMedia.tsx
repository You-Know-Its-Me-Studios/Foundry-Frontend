import { useContext, useState, type ImgHTMLAttributes, type ReactNode } from "react";
import { usePublicApiBase } from "../app/publicApiBase";
import { AppContext } from "../app/state";
import type { MediaAttachment } from "../domain/models";
import { API_BASE } from "../services/api";
import { currentApplication } from "../services/application";
import { mediaCrossOrigin } from "../services/mediaPresentation";

/** Each media list is indexed once by id; a page with many images reads it in constant time. */
const mediaIndexes = new WeakMap<MediaAttachment[], Map<string, MediaAttachment>>();
function mediaById(list: MediaAttachment[], id: string) {
  let index = mediaIndexes.get(list);
  if (!index) {
    index = new Map();
    // The first entry for an id wins, as Array.prototype.find did.
    for (const item of list) if (!index.has(item.id)) index.set(item.id, item);
    mediaIndexes.set(list, index);
  }
  return index.get(id);
}
/** Matches Backend/src/image-variants.ts imageWidths so direct /media/:id/image/:width requests never 404. */
const STANDARD_IMAGE_WIDTHS = [64, 128, 256, 512, 768, 1280, 1920] as const;

function snapImageWidth(requested: number): number {
  return STANDARD_IMAGE_WIDTHS.find(w => w >= requested) ?? 1920;
}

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
  const media = supplied || (mediaId && app ? mediaById(app.data.media, mediaId) : undefined);
  const application = app?.application || currentApplication();
  const image = media?.image;
  const publicImage = media?.publicPresentation && image;
  const identity = `${publicImage ? "public" : `${application}:${app?.data.session.profileId || "anonymous"}`}:${mediaId || source || ""}:${image?.version || ""}:${attempt}`;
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
    src: !mediaId ? source : path(mediaId, selected?.width || snapImageWidth(width)),
    srcSet:
      mediaId && candidates?.length
        ? candidates.map(item => `${path(mediaId, item.width)} ${item.width}w`).join(", ")
        : undefined,
    width: image?.width,
    height: image?.height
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
  if (failed)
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
      // Off-screen images wait until they are near view; callers mark the page's main image eager.
      loading={props.loading || "lazy"}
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
