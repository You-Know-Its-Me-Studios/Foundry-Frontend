import { useEffect, useSyncExternalStore } from "react";
import { ChatCircle } from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { request } from "../services/api";
import type { Conversation } from "../alloy/api";
import type { Inbox } from "./Messages";

/* The bar's Messages lives apart from Foundry's messages dialog (Messages.tsx), so Alloy and Glint
 * load only the button and the inbox count. */

let unreadTotal: number | undefined;
const unreadListeners = new Set<() => void>();
const setUnread = (conversations: Conversation[]) => {
  unreadTotal = conversations.reduce((sum, c) => sum + (c.unread || 0), 0);
  unreadListeners.forEach(listener => listener());
};
export const loadInbox = async () => {
  const inbox = await request<Inbox>("/messages");
  setUnread(inbox.conversations);
  return inbox;
};

/** Messages in the family bar of every app: Alloy's direct messages with their unread count, opened
 * in this tab. Alloy passes the count it already holds; elsewhere the button reads the inbox. */
export function MessagesButton({
  href,
  crossApp = true,
  unread: known
}: {
  href: string;
  /** Alloy itself routes in place; every other app loads Alloy's page. */
  crossApp?: boolean;
  unread?: number;
}) {
  const polled = useSyncExternalStore(
    listener => {
      unreadListeners.add(listener);
      return () => void unreadListeners.delete(listener);
    },
    () => unreadTotal,
    () => undefined
  );
  const reads = known === undefined;
  useEffect(() => {
    if (!reads) return;
    let last = 0;
    const refresh = (event?: Event) => {
      if (document.visibilityState !== "visible") return;
      // Returning to the tab rechecks at most every 20 seconds.
      if (event?.type === "focus" && Date.now() - last < 20_000) return;
      last = Date.now();
      void loadInbox().catch(() => undefined);
    };
    refresh();
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [reads]);
  const unread = reads ? polled : known;
  const props = {
    className: "family-bar-icon family-bar-messages",
    "aria-label": `Messages${unread ? `, ${unread} unread` : ""}`
  };
  const body = (
    <>
      <ChatCircle size={20} aria-hidden="true" />
      {!!unread && (
        <span className="family-bar-count" aria-hidden="true">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </>
  );
  return crossApp ? (
    <a {...props} href={href} suppressHydrationWarning>
      {body}
    </a>
  ) : (
    <Link {...props} to={href}>
      {body}
    </Link>
  );
}

