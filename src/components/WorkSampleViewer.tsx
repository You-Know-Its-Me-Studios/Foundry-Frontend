import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { MediaAttachment, PortfolioItem } from "../domain/models";
import { mediaCrossOrigin } from "../services/mediaPresentation";
import { ResponsiveMedia, useMediaSource } from "./ResponsiveMedia";
import { Modal } from "./ui";
import { MediaImage } from "./ui/media";

const NAME = "work-sample";
const SIZES = "(max-width: 1240px) calc(100vw - 48px), 1200px";
/** The longest opening waits for the large image, so the morph lands on a picture, not a blank. */
const DECODE_WAIT_MS = 600;

function reducedMotion() {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Runs a DOM change as a view transition where supported and wanted; otherwise directly. */
function morph(update: () => void, finished?: () => void) {
  if (typeof document.startViewTransition !== "function" || reducedMotion()) {
    update();
    finished?.();
    return;
  }
  const transition = document.startViewTransition(update);
  void transition.finished.finally(() => finished?.());
}

/** An image work sample that opens large in place: its thumbnail expands into the viewer and
 * shrinks back on close. Only this thumbnail carries the shared name, and only while morphing. */
export function WorkSampleImage({ item, media }: { item: PortfolioItem & { mediaId: string }; media?: MediaAttachment }) {
  const [open, setOpen] = useState(false);
  const closing = useRef(false);
  const thumbnail = useRef<HTMLButtonElement>(null);
  const large = useMediaSource(item.mediaId, undefined, 1920, media);
  const name = (value: string) => {
    if (thumbnail.current) thumbnail.current.style.viewTransitionName = value;
  };
  const show = async () => {
    if (large.src) {
      const image = new Image();
      image.crossOrigin = mediaCrossOrigin(large.src) ?? null;
      image.sizes = SIZES;
      if (large.srcSet) image.srcset = large.srcSet;
      image.src = large.src;
      await Promise.race([image.decode().catch(() => undefined), new Promise(resolve => window.setTimeout(resolve, DECODE_WAIT_MS))]);
    }
    name(NAME);
    closing.current = false;
    morph(() => {
      name("");
      flushSync(() => setOpen(true));
    });
  };
  const hide = () => {
    if (closing.current) return;
    closing.current = true;
    morph(
      () => {
        flushSync(() => setOpen(false));
        name(NAME);
      },
      () => name("")
    );
  };
  return (
    <>
      <button ref={thumbnail} type="button" className="work-sample-open" aria-label={`View ${item.title} larger`} onClick={() => void show()}>
        <MediaImage mediaId={item.mediaId} media={media} alt={item.title} className="work-sample-image" />
      </button>
      {open && (
        <Modal title={item.title} onClose={hide} wide className="work-sample-viewer" ownsClose>
          <ResponsiveMedia
            mediaId={item.mediaId}
            media={media}
            alt={item.title}
            imageWidth={1920}
            sizes={SIZES}
            className="work-sample-viewer-image"
            style={{ viewTransitionName: NAME }}
          />
        </Modal>
      )}
    </>
  );
}
