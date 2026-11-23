import { ArrowSquareIn, ArrowSquareOut } from "@phosphor-icons/react";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** "Pop Out Lesson": the current lesson moves into an always-on-top Document Picture-in-Picture
 * window, so a learner can follow it over their editor, Blender, Unreal or anything else. The
 * window shows the same React lesson (same access, data, links and progress saving) through a
 * portal; only its document is different. Browsers without the API keep the normal reader. */

type PictureInPicture = {
  requestWindow: (options?: { width?: number; height?: number }) => Promise<Window>;
  window: Window | null;
};
const api = () =>
  typeof window === "undefined"
    ? undefined
    : (window as Window & { documentPictureInPicture?: PictureInPicture }).documentPictureInPicture;
export const lessonPopOutSupported = () => !!api();

let popOut: Window | null = null;
const listeners = new Set<() => void>();
const publish = (next: Window | null) => {
  popOut = next;
  listeners.forEach(listener => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useLessonPopOut = () => useSyncExternalStore(subscribe, () => popOut, () => null);

/** Copies the page's styles and theme attributes into the window, and keeps the theme in step. */
function adopt(target: Window) {
  for (const sheet of [...document.styleSheets]) {
    try {
      const style = target.document.createElement("style");
      style.textContent = [...sheet.cssRules].map(rule => rule.cssText).join("\n");
      target.document.head.appendChild(style);
    } catch {
      // A cross-origin stylesheet cannot be read; link to it instead.
      if (sheet.href) {
        const link = target.document.createElement("link");
        link.rel = "stylesheet";
        link.href = sheet.href;
        target.document.head.appendChild(link);
      }
    }
  }
  // The ink outlines refer to the page's #boil filters; without them Chromium paints primary
  // buttons with no fill in the window.
  const filters = document.querySelector("svg:has(#boil)");
  if (filters)
    target.document.body.insertBefore(target.document.importNode(filters, true), target.document.body.firstChild);
  const mirror = () => {
    for (const { name, value } of [...document.documentElement.attributes])
      target.document.documentElement.setAttribute(name, value);
    target.document.body.className = `${document.body.className} lesson-pop-out-body`;
  };
  mirror();
  const observer = new MutationObserver(mirror);
  observer.observe(document.documentElement, { attributes: true });
  observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  target.addEventListener("pagehide", () => observer.disconnect(), { once: true });
}

/** Playback position and state of each video, in document order, so the lesson's video carries on
 * from the same moment when it moves between the page and the window. */
type Playback = { time: number; playing: boolean }[];
const capture = (root: ParentNode): Playback =>
  [...root.querySelectorAll("video")].map(video => ({ time: video.currentTime, playing: !video.paused }));
function restore(root: ParentNode, playback: Playback) {
  if (!playback.some(item => item.time > 0 || item.playing)) return;
  // The lesson renders a moment after the move; wait for its videos to appear.
  let tries = 0;
  const apply = () => {
    const videos = [...root.querySelectorAll("video")];
    if (!videos.length && tries++ < 40) return void setTimeout(apply, 50);
    videos.forEach((video, index) => {
      const state = playback[index];
      if (!state) return;
      const resume = () => {
        video.currentTime = state.time;
        if (state.playing) void video.play().catch(() => undefined);
      };
      if (video.readyState >= 1) resume();
      else video.addEventListener("loadedmetadata", resume, { once: true });
    });
  };
  apply();
}

export async function openLessonPopOut(title: string) {
  const pictureInPicture = api();
  if (!pictureInPicture || popOut) return;
  const playback = capture(document);
  const target = await pictureInPicture.requestWindow({ width: 440, height: 620 });
  target.document.title = title;
  adopt(target);
  target.addEventListener(
    "pagehide",
    () => {
      // Closed from the window itself: the lesson returns to the page where it left off.
      const back = capture(target.document);
      publish(null);
      restore(document, back);
    },
    { once: true }
  );
  publish(target);
  restore(target.document, playback);
}
export function closeLessonPopOut() {
  popOut?.close();
}

/** Keeps the window open while moving between lessons, and closes it on leaving the reader. */
let readers = 0;
export function useLessonPopOutLifetime() {
  useEffect(() => {
    readers++;
    return () => {
      readers--;
      // A remount (the next lesson, or React's development double-mount) re-registers first.
      setTimeout(() => {
        if (readers === 0) closeLessonPopOut();
      }, 0);
    };
  }, []);
}

/** Renders `children` in the pop-out window while it is open, leaving a short notice and a way to
 * bring the lesson back on the page; otherwise renders them in place with a Pop Out button. */
export function LessonPopOut({ title, children }: { title: string; children: ReactNode }) {
  const target = useLessonPopOut();
  useEffect(() => {
    if (target) target.document.title = title;
  }, [target, title]);
  if (!lessonPopOutSupported()) return <>{children}</>;
  if (!target)
    return (
      <>
        <div className="lesson-pop-out-bar">
          <button type="button" className="button subtle" onClick={() => void openLessonPopOut(title)}>
            <ArrowSquareOut size={16} aria-hidden="true" />
            Pop Out Lesson
          </button>
        </div>
        {children}
      </>
    );
  return (
    <>
      <div className="lesson-pop-out-notice" role="status">
        <p>This lesson is open in a pop-out window that stays above your other apps.</p>
        <button type="button" className="button subtle" onClick={closeLessonPopOut}>
          <ArrowSquareIn size={16} aria-hidden="true" />
          Return Lesson Here
        </button>
      </div>
      {createPortal(
        <main className="lesson-pop-out">
          <div className="lesson-pop-out-bar">
            <button type="button" className="text-link" onClick={closeLessonPopOut}>
              <ArrowSquareIn size={15} aria-hidden="true" />
              Return to main window
            </button>
          </div>
          {children}
        </main>,
        target.document.body
      )}
    </>
  );
}

/** For reader steps that are not lessons (tests): the open window points back to the page. */
export function LessonPopOutElsewhere() {
  const target = useLessonPopOut();
  if (!target) return null;
  return createPortal(
    <main className="lesson-pop-out">
      <p>Continue this step in the main window.</p>
      <button type="button" className="text-link" onClick={closeLessonPopOut}>
        Close this window
      </button>
    </main>,
    target.document.body
  );
}
