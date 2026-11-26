import { useEffect, useState } from "react";
import { ArrowSquareOut, Copy, ShareNetwork } from "@/components/icons";
import { sharePath } from "../alloy/homeShare";
import { ServiceError } from "../domain/models";
import { CANONICAL_ORIGIN } from "../domain/public-routes";
import { ErrorBox, Modal } from "./ui";
import "./share-button.css";

/** Where a public page can be shared, in menu order. Every value is encoded with encodeURIComponent;
 * Alloy opens Home's composer through its share link. */
export function shareDestinations(url: string, title: string) {
  const enc = encodeURIComponent;
  return [
    { name: "Alloy", href: sharePath({ url, text: title }) },
    { name: "X", href: `https://x.com/intent/post?url=${enc(url)}&text=${enc(title)}` },
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
    { name: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}` },
    { name: "Reddit", href: `https://www.reddit.com/submit?url=${enc(url)}&title=${enc(title)}` }
  ];
}

/**
 * Share, right after a published item's title: Alloy and the other networks, the device's own
 * share menu where the browser has one, and Copy Link. `path` is the item's canonical public path;
 * the shared address is that path on Foundry's canonical origin, never the current address.
 */
export function ShareButton({ path, title }: { path: string; title: string }) {
  const [open, setOpen] = useState(false),
    [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  return (
    <span className="share-control">
      <button
        type="button"
        className="icon-button share-button"
        aria-label="Share"
        title="Share"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <ShareNetwork size={20} aria-hidden="true" />
      </button>
      <span className="share-notice" role="status">
        {notice}
      </span>
      {open && (
        <ShareMenu
          url={CANONICAL_ORIGIN + path}
          title={title}
          onClose={() => setOpen(false)}
          onNotice={setNotice}
        />
      )}
    </span>
  );
}

function ShareMenu({
  url,
  title,
  onClose,
  onNotice
}: {
  url: string;
  title: string;
  onClose: () => void;
  onNotice: (text: string) => void;
}) {
  const [error, setError] = useState<Error>();
  const deviceShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  // A link opens its tab only while it is still on the page, so the menu closes just after.
  const closeAfterClick = () => window.setTimeout(onClose);
  const copy = async () => {
    setError(undefined);
    try {
      await navigator.clipboard.writeText(url);
      onNotice("Link copied");
      onClose();
    } catch {
      setError(
        new ServiceError("PERMISSION", "Copying is unavailable here. Copy the address from your browser.")
      );
    }
  };
  const share = async () => {
    setError(undefined);
    try {
      await navigator.share({ title, url });
      onClose();
    } catch (reason) {
      // Dismissing the device's menu is a choice, not a failure.
      if ((reason as DOMException)?.name === "AbortError") onClose();
      else
        setError(
          new ServiceError("PERMISSION", "Sharing is unavailable here. Choose another option or copy the link.")
        );
    }
  };
  return (
    <Modal title="Share" onClose={onClose} className="share-menu-dialog" portal>
      <ul className="share-menu">
        {shareDestinations(url, title).map(destination => (
          <li key={destination.name}>
            <a
              className="share-menu-option"
              href={destination.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={closeAfterClick}
            >
              <span>{destination.name}</span>
              <span className="sr-only"> (opens in a new tab)</span>
              <ArrowSquareOut size={16} aria-hidden="true" />
            </a>
          </li>
        ))}
        {deviceShare && (
          <li>
            <button type="button" className="share-menu-option" onClick={() => void share()}>
              <span>More Options</span>
              <ShareNetwork size={16} aria-hidden="true" />
            </button>
          </li>
        )}
        <li>
          <button type="button" className="share-menu-option" onClick={() => void copy()}>
            <span>Copy Link</span>
            <Copy size={16} aria-hidden="true" />
          </button>
        </li>
      </ul>
      <ErrorBox error={error} />
    </Modal>
  );
}
