import { useEffect } from "react";
import { BLOG_FEED_PATH } from "../domain/blog";
import { CANONICAL_ORIGIN } from "../domain/public-routes";

/** The blog's RSS autodiscovery link, kept in the head while a blog page is open. The edge adds it
 * to the first page's HTML; this keeps it right as the visitor moves between pages. */
export function useBlogFeedLink() {
  useEffect(() => {
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="alternate"][type="application/rss+xml"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "alternate";
      link.type = "application/rss+xml";
      link.title = "Foundry Blog";
      link.href = CANONICAL_ORIGIN + BLOG_FEED_PATH;
      document.head.appendChild(link);
    }
    return () => document.head.querySelectorAll('link[rel="alternate"][type="application/rss+xml"]').forEach(node => node.remove());
  }, []);
}
