import { lazy, Suspense, useEffect, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { GitFork } from "@/components/icons";
import { Link } from "../../components/ApplicationNavigation";
import { authenticationPath } from "../../domain/application";
import { alloyPath } from "../../domain/origins";
import { tagLabel, type ForkedPost, type HomeTag, type LinkPreview } from "../homeApi";
import { HomeCodeCaption } from "../HomeCodeCaption";
import { textBeforeCard, trailingLink, type CodeLanguage, type PostBlock } from "../homeText";
import { textLinks } from "../link-rules";
import { Avatar } from "../ui";

// Code support loads only when a post shows code.
const HomeCodeView = lazy(() => import("../HomeCodeView"));

export const postPath = (id: string) => alloyPath(`/alloy/posts/${encodeURIComponent(id)}`);
/** Always the full /alloy form. On the Alloy host a bare /people/ path is a Foundry profile, so
 * the shared link helper would send it to Foundry; the /alloy form stays in Alloy everywhere. */
export const personPath = (id: string) => `/alloy/people/${encodeURIComponent(id)}`;
/** Pulse feed with these filters. */
export function feedPath(query: URLSearchParams | Record<string, string> = {}) {
  const search = new URLSearchParams(query).toString(),
    path = alloyPath("/alloy/pulse");
  return search ? `${path}?${search}` : path;
}
/** Whether a path is Pulse's feed rather than a post or a profile. */
export const isFeedPath = (pathname: string) =>
  ["/", "/home", "/pulse"].includes(pathname.replace(/^\/alloy(?=\/|$)/, "").replace(/\/+$/, "") || "/");
export const tagPath = (tag: HomeTag) => feedPath({ tag });

export function timeAgo(value: string) {
  const elapsed = Math.max(0, Date.now() - Date.parse(value));
  const minutes = Math.floor(elapsed / 60000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
  if (minutes < 10080) return `${Math.floor(minutes / 1440)}d`;
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Text with its links made clickable. Line breaks show as typed. From `hideFrom`, a trailing link
 * and what follows it give way to that link's card. */
function PostText({ text, hideFrom }: { text: string; hideFrom?: number }) {
  const shown = hideFrom === undefined ? text : textBeforeCard(text, hideFrom);
  if (!shown) return null;
  const parts: ReactNode[] = [];
  let last = 0;
  for (const link of textLinks(shown)) {
    if (link.index > last) parts.push(shown.slice(last, link.index));
    parts.push(
      <a key={link.index} href={link.href} target="_blank" rel="noopener noreferrer nofollow ugc">
        {link.url.replace(/^https?:\/\//i, "")}
      </a>
    );
    last = link.index + link.url.length;
  }
  parts.push(shown.slice(last));
  return <p className="alloy-home-text">{parts}</p>;
}

function CodePlain({ code, language }: { code: string; language: CodeLanguage }) {
  return (
    <figure className="alloy-home-code">
      <HomeCodeCaption code={code} language={language} />
      <pre>
        <code>{code}</code>
      </pre>
    </figure>
  );
}

export function PostBlocks({
  blocks,
  hide
}: {
  blocks: PostBlock[];
  /** A trailing link its card stands in for (trailingLink). */
  hide?: { block: number; from: number };
}) {
  // A post that is only its link shows just the card, with no empty body above it.
  const [only] = blocks;
  if (hide && blocks.length === 1 && only.kind === "text" && !textBeforeCard(only.text, hide.from))
    return null;
  return (
    <div className="alloy-home-body">
      {blocks.map((block, index) =>
        block.kind === "text" ? (
          <PostText
            key={index}
            text={block.text}
            hideFrom={hide?.block === index ? hide.from : undefined}
          />
        ) : (
          <Suspense
            key={index}
            fallback={<CodePlain code={block.code} language={block.language} />}
          >
            <HomeCodeView code={block.code} language={block.language} />
          </Suspense>
        )
      )}
    </div>
  );
}

export function LinkCard({ link }: { link: LinkPreview }) {
  return (
    <a
      className="alloy-home-link"
      href={link.url}
      target="_blank"
      rel="noopener noreferrer nofollow ugc"
    >
      <small>{link.siteName || link.host}</small>
      <strong>{link.title}</strong>
      {link.description && <span>{link.description}</span>}
    </a>
  );
}

/** The original post embedded inside a Fork, or a clean placeholder when unavailable. */
export function ForkedPostCard({
  forkOf,
  interactive = true
}: {
  forkOf: ForkedPost;
  interactive?: boolean;
}) {
  if ("unavailable" in forkOf) {
    return (
      <div className="alloy-home-fork-card is-unavailable">
        <GitFork size={14} aria-hidden="true" />
        <span>Original post is unavailable.</span>
      </div>
    );
  }
  const content = (
    <>
      <div className="alloy-home-fork-head">
        <GitFork size={13} aria-hidden="true" />
        <Avatar person={forkOf.author} small initials />
        <strong>{forkOf.author.name}</strong>
        {forkOf.author.handle && <span className="alloy-muted">@{forkOf.author.handle}</span>}
        <span aria-hidden="true">·</span>
        <time dateTime={forkOf.createdAt}>{timeAgo(forkOf.createdAt)}</time>
        {forkOf.tag && (
          <span className="alloy-home-fork-tag" data-tag={forkOf.tag}>
            {tagLabel(forkOf.tag)}
          </span>
        )}
      </div>
      <div className="alloy-home-fork-body">
        <PostBlocks
          blocks={forkOf.blocks}
          hide={forkOf.cardFromLink ? trailingLink(forkOf.blocks) : undefined}
        />
        {forkOf.link && !forkOf.resolvedEmbed && (
          <p className="alloy-home-fork-link">{forkOf.link.title || forkOf.link.host}</p>
        )}
        {forkOf.resolvedEmbed && (
          <p className="alloy-home-fork-link">{forkOf.resolvedEmbed.title}</p>
        )}
      </div>
    </>
  );
  if (!interactive) {
    return <div className="alloy-home-fork-card">{content}</div>;
  }
  return (
    <Link className="alloy-home-fork-card is-link" to={postPath(forkOf.id)}>
      {content}
    </Link>
  );
}

/** Shown to signed-out visitors where a member would post. */
export function SignInPrompt({ children }: { children: ReactNode }) {
  const location = useLocation();
  return (
    <div className="alloy-home-signin">
      <p>{children}</p>
      <Link
        className="alloy-primary"
        to={authenticationPath("/sign-in", "alloy", location.pathname + location.search)}
      >
        Sign In
      </Link>
    </div>
  );
}

/** Closes a menu on a press outside it or on Escape. */
export function useDismiss(
  box: RefObject<HTMLElement | null>,
  open: boolean,
  close: () => void,
  extra?: RefObject<HTMLElement | null>
) {
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!box.current?.contains(target) && !extra?.current?.contains(target)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [box, extra, open, close]);
}

export function usePhoneViewport() {
  const [phone, setPhone] = useState(
    () => typeof window !== "undefined" && !!window.matchMedia?.("(max-width: 767px)")?.matches
  );
  useEffect(() => {
    const query = window.matchMedia?.("(max-width: 767px)");
    if (!query) return;
    const sync = () => setPhone(query.matches);
    sync();
    query.addEventListener?.("change", sync);
    return () => query.removeEventListener?.("change", sync);
  }, []);
  return phone;
}

/** On phones, portals sheets outside .alloy-home-shell (which uses container-type: inline-size
 * and traps position: fixed) while staying inside the active dialog or .alloy-app so all theme tokens apply. */
export function PopoverLayer({
  anchor,
  children
}: {
  anchor: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const phone = usePhoneViewport();
  if (!phone || typeof document === "undefined") return <>{children}</>;
  const host = anchor.current?.closest("dialog, .alloy-app") ?? document.body;
  return createPortal(children, host);
}
