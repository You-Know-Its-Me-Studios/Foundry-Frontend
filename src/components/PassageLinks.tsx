import { LinkSimple } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import "./passage-links.css";

/** "Copy link to this passage": selecting text inside a public project description or role brief
 * offers a link that opens the page scrolled to that passage, highlighted, using the browser's
 * native text fragments (#:~:text=…). The nearest section id goes in front of the directive, so a
 * browser without text fragments, or text that has since changed, still lands on that section. */

/** Text fragments reserve "-", "," and "&"; everything else follows ordinary URL encoding. */
const encode = (text: string) =>
  encodeURIComponent(text).replace(/-/g, "%2D").replace(/,/g, "%2C").replace(/&/g, "%26");
const EXACT_LIMIT = 80;
const EDGE_WORDS = 5;

export function passageLink(selection: string, sectionId?: string) {
  const text = selection.replace(/\s+/g, " ").trim();
  // A long or multi-paragraph passage is matched by its opening and closing words.
  const multiBlock = /\n/.test(selection);
  const words = text.split(" ");
  const directive =
    text.length <= EXACT_LIMIT && !multiBlock
      ? encode(text)
      : `${encode(words.slice(0, EDGE_WORDS).join(" "))},${encode(words.slice(-EDGE_WORDS).join(" "))}`;
  const url = new URL(window.location.href);
  return `${url.origin}${url.pathname}#${sectionId ? encodeURIComponent(sectionId) : ""}:~:text=${directive}`;
}

type Offer = { top: number; left: number; text: string; sectionId?: string };

export function PassageLinks({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);
  const [offer, setOffer] = useState<Offer>();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const update = () => {
      const selection = window.getSelection();
      const root = scope.current;
      const text = selection?.toString() || "";
      if (!selection || selection.isCollapsed || !root || text.trim().length < 3) return setOffer(undefined);
      const range = selection.getRangeAt(0);
      if (!root.contains(range.commonAncestorContainer)) return setOffer(undefined);
      // Selections inside form fields or controls are not passages.
      const anchor = range.commonAncestorContainer instanceof Element
        ? range.commonAncestorContainer
        : range.commonAncestorContainer.parentElement;
      if (anchor?.closest("input, textarea, button, [contenteditable='true']")) return setOffer(undefined);
      const rects = range.getClientRects();
      const last = rects[rects.length - 1] || range.getBoundingClientRect();
      const section = anchor?.closest<HTMLElement>("[id]");
      setCopied(false);
      setOffer({
        top: Math.min(window.innerHeight - 52, last.bottom + 8),
        left: Math.max(12, Math.min(window.innerWidth - 252, last.right - 120)),
        text,
        sectionId: section && root.contains(section) ? section.id : undefined
      });
    };
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    document.addEventListener("selectionchange", schedule);
    window.addEventListener("scroll", schedule, { passive: true, capture: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("selectionchange", schedule);
      window.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
    };
  }, []);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setOffer(undefined), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);
  return (
    <div ref={scope} className="passage-scope">
      {children}
      {offer &&
        createPortal(
          <button
            type="button"
            className="passage-link-offer"
            style={{ top: offer.top, left: offer.left }}
            // Keep the selection while pressing the button.
            onPointerDown={event => event.preventDefault()}
            onClick={() => {
              const link = passageLink(offer.text, offer.sectionId);
              void navigator.clipboard?.writeText(link).then(
                () => setCopied(true),
                () => window.prompt("Copy this link to the passage:", link)
              );
            }}
          >
            <LinkSimple size={16} aria-hidden="true" />
            <span role="status">{copied ? "Link copied" : "Copy link to this passage"}</span>
          </button>,
          document.body
        )}
    </div>
  );
}
