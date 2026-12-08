import {
  Fragment,
  lazy,
  Suspense,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject
} from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import {
  ArrowsClockwise,
  BookmarkSimple,
  ChartBar,
  ChatCircle,
  Check,
  Clock,
  Code,
  DotsThree,
  EnvelopeSimple,
  Eye,
  ImageSquare,
  LinkSimple,
  MagnifyingGlass,
  Notebook,
  Package,
  Plus,
  Sparkle,
  Trash,
  Users,
  X,
  type Icon
} from "@/components/icons";
import { enumLabel } from "../domain/labels";
import { usePostImpression } from "../app/impressions";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { LoadingIcon } from "../components/loading/Loaders";
import { ImageLightbox } from "../components/ImageLightbox";
import { ProoflineBadge } from "../components/BrandMarks";
import { useApp, usePerson } from "../app/state";
import { alloyPath } from "../domain/origins";
import { authenticationPath } from "../domain/application";
import { services } from "../services";
import { useUploadDestination, useUploads } from "../uploads/hooks";
import { uploadManager } from "../uploads/manager";
import type { MediaAttachment } from "../domain/models";
import { Avatar, ConfirmDialog, ErrorNotice, Modal } from "./ui";
import { errorText, useAction } from "./state";
import {
  HOME_TAGS,
  homeApi,
  tagLabel,
  type FoundryEmbed,
  type HomeExpressLimits,
  type HomePost,
  type HomeTag,
  type LinkPreview,
  type ScheduledPulsePost
} from "./homeApi";
import { HomeCodeCaption } from "./HomeCodeCaption";
import { FoundryEmbedCard } from "./HomeEmbedCard";
import { textLinks } from "./link-rules";
import { useOptimisticToggle } from "./homeToggle";
import {
  MAX_BLOCKS,
  MAX_POST_UNITS,
  POST_LIMIT,
  firstLink,
  normalizeText,
  overLimitFrom,
  postLength,
  postUnits,
  publishBlocks,
  hiddenForCard,
  textBeforeCard,
  trailingLink,
  type CodeLanguage,
  type PostBlock
} from "./homeText";

// Code support loads only when a post shows or edits code.
const HomeCodeView = lazy(() => import("./HomeCodeView"));
const HomeCodeEditor = lazy(() => import("./HomeCodeEditor"));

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

function ReportDialog({ post, close }: { post: HomePost; close: () => void }) {
  const [reasons, setReasons] = useState<{ code: string; label: string }[]>([]);
  const [reason, setReason] = useState(""),
    [details, setDetails] = useState(""),
    [sent, setSent] = useState(false);
  const action = useAction();
  const reasonId = useId(),
    detailsId = useId();
  useEffect(() => {
    const controller = new AbortController();
    homeApi
      .reportReasons(controller.signal)
      .then(result => setReasons(result.reasons))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  return (
    <Modal title={post.replyToId ? "Report Reply" : "Report Post"} close={close}>
      {sent ? (
        <div className="alloy-stack">
          <p>Thanks. A Foundry moderator will review it.</p>
          <div className="alloy-actions">
            <button type="button" className="alloy-primary" onClick={close}>
              Done
            </button>
          </div>
        </div>
      ) : (
        <form
          className="alloy-stack"
          onSubmit={event => {
            event.preventDefault();
            void action.run(async () => {
              await homeApi.report(post.id, reason, details);
              setSent(true);
            });
          }}
        >
          <label className="alloy-field" htmlFor={reasonId}>
            <span>Reason</span>
            <select
              id={reasonId}
              required
              value={reason}
              onChange={event => setReason(event.target.value)}
            >
              <option value="">Choose a reason</option>
              {reasons.map(item => (
                <option key={item.code} value={item.code}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="alloy-field" htmlFor={detailsId}>
            <span>Details{reason === "other" ? "" : " (Optional)"}</span>
            <textarea
              id={detailsId}
              maxLength={4000}
              required={reason === "other"}
              value={details}
              onChange={event => setDetails(event.target.value)}
            />
          </label>
          <ErrorNotice error={action.error} />
          <div className="alloy-actions">
            <button type="button" className="alloy-secondary" onClick={close}>
              Cancel
            </button>
            <button className="alloy-primary" disabled={action.pending || !reason}>
              Send Report
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

/** Clicks on these open what they are, not the post. The post's own dialogs render inside it. */
const OWN_CLICKS =
  "a, button, input, textarea, select, label, summary, pre, code, dialog, [role='menu']";

/** One post or reply with its actions. Signed-out visitors see counts only. */
/** Counts beside action icons, compact (999, 1.2K, 12K, 1.2M), so none passes four characters. */
const compact = new Intl.NumberFormat("en-US", { notation: "compact" });
/** An action's count in its fixed four-character slot, empty at 0, so a count appearing or growing
 * never moves another action. The action's label gives screen readers the full count. */
function Count({ value }: { value: number }) {
  return (
    <span className="alloy-home-count" aria-hidden="true">
      {value > 0 ? compact.format(value) : ""}
    </span>
  );
}
/** Unique people who saw a post, in the action row with the other counts. */
function Impressions({ count }: { count: number }) {
  return (
    <span className="alloy-home-impressions" aria-label={`${count} ${count === 1 ? "impression" : "impressions"}`}>
      <ChartBar size={16} aria-hidden="true" />
      <Count value={count} />
    </span>
  );
}

/** Where each spark of a new Spark ends, from the icon's center, and its size (px). */
const SPARKS = [
  { x: -5, y: -30, size: 8 },
  { x: 4, y: -38, size: 10 },
  { x: 10, y: -24, size: 7 }
];
/** Three small sparks rise from the Spark icon and fade; the burst removes itself when done. */
function SparkBurst({ onDone }: { onDone: () => void }) {
  return (
    <span className="alloy-home-sparks" aria-hidden="true">
      {SPARKS.map((spark, index) => (
        <span
          key={index}
          style={{ "--x": `${spark.x}px`, "--y": `${spark.y}px`, "--size": `${spark.size}px`, animationDelay: `${index * 60}ms` } as CSSProperties}
          onAnimationEnd={index === SPARKS.length - 1 ? onDone : undefined}
        >
          <Sparkle size={spark.size} weight="fill" />
        </span>
      ))}
    </span>
  );
}
const reducedMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
/** The Repost icon: ArrowsClockwise's two arrows drawn as separate groups, so they can split apart
 * while the icon turns. At rest it is the same drawing. `turn` starts a new turn; 0 shows none. */
function RepostIcon({ turn = 0, onTurned }: { turn?: number; onTurned?: () => void }) {
  return (
    <svg
      className="alloy-home-repost-icon"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={16}
      height={16}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      aria-hidden="true"
      onAnimationEnd={event => {
        if (event.animationName === "alloy-home-repost-turn") onTurned?.();
      }}
    >
      <g key={turn} className={turn ? "alloy-home-repost-turn" : undefined}>
        <g className="alloy-home-repost-top">
          <path d="M4.1 10.2a8.3 8.3 0 0 1 14.6-3.6l1.8 2.1m0-5v5h-5" />
        </g>
        <g className="alloy-home-repost-bottom">
          <path d="M19.9 13.8a8.3 8.3 0 0 1-14.6 3.6l-1.8-2.1m0 5v-5h5" />
        </g>
      </g>
    </svg>
  );
}

/** The icon on a tagged post's header strip. */
const TAG_ICONS: Record<HomeTag, Icon> = {
  shipped: Package,
  "build-log": Notebook,
  feedback: Eye,
  code: Code,
  recruiting: Users
};

export function PostCard({
  post,
  onChange,
  onRemoved,
  focused = false,
  showThreadLink = true,
  openOnClick = true,
  onReply
}: {
  post: HomePost;
  onChange: (post: HomePost) => void;
  onRemoved?: (id: string) => void;
  focused?: boolean;
  showThreadLink?: boolean;
  /** A click anywhere on the post that is not a link, button or code opens its thread. */
  openOnClick?: boolean;
  /** In a thread, Reply opens the composer for this post instead of opening the thread. */
  onReply?: (post: HomePost) => void;
}) {
  const { data } = useApp(),
    signedIn = !!data.session.profileId;
  const navigate = useNavigate();
  const action = useAction();
  const open = (event: ReactMouseEvent<HTMLElement>) => {
    const target = event.target as Element;
    // The image viewer renders elsewhere in the page and never opens the post either.
    if (!openOnClick || event.button !== 0 || !event.currentTarget.contains(target)) return;
    if (target.closest(OWN_CLICKS) || window.getSelection()?.toString()) return;
    const href = postPath(post.id);
    if (event.metaKey || event.ctrlKey) window.open(href, "_blank", "noopener");
    else navigate(href);
  };
  const [menu, setMenu] = useState(false),
    [reporting, setReporting] = useState(false),
    [removing, setRemoving] = useState(false);
  // The post's menu closes on a press anywhere outside it or on Escape.
  const menuBox = useRef<HTMLDivElement>(null);
  useDismiss(menuBox, menu, () => setMenu(false));
  const [viewing, setViewing] = useState(false),
    [linkCopied, setLinkCopied] = useState(false);
  useEffect(() => {
    if (!linkCopied) return;
    const timer = setTimeout(() => setLinkCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [linkCopied]);
  const copyLink = () =>
    void navigator.clipboard
      ?.writeText(new URL(postPath(post.id), window.location.origin).href)
      .then(
        () => setLinkCopied(true),
        () => undefined
      );
  const shareButton = (
    <button
      type="button"
      className="alloy-home-share"
      aria-label={linkCopied ? "Link copied" : "Copy Link"}
      onClick={copyLink}
    >
      <LinkSimple size={16} />
      {linkCopied && <span>Copied</span>}
    </button>
  );
  // Like, Repost and Bookmark change on the tap and save in the background (homeToggle.ts). Each
  // change starts from the post as last shown, so quick taps on different actions all count.
  const current = useRef(post);
  current.current = post;
  const apply = (patch: Partial<HomePost>) => {
    const next = { ...current.current, ...patch };
    current.current = next;
    onChange(next);
  };
  // Only the member's own tap that adds a Spark plays the burst; a new tap replaces a running one,
  // and loading, refreshes, other people's Sparks and a rolled-back Spark never play it.
  const [burst, setBurst] = useState(0);
  // The same for a Repost's turn. Undoing, or a rolled-back Repost, ends a running turn at once.
  const [turn, setTurn] = useState(0);
  const like = useOptimisticToggle(
    post.liked,
    on => homeApi.like(post.id, on),
    on => apply({ liked: on, likeCount: Math.max(0, current.current.likeCount + (on ? 1 : -1)) })
  );
  const repost = useOptimisticToggle(
    post.reposted,
    on => homeApi.repost(post.id, on),
    on => {
      if (!on) setTurn(0);
      apply({ reposted: on, repostCount: Math.max(0, current.current.repostCount + (on ? 1 : -1)) });
    }
  );
  const bookmark = useOptimisticToggle(
    post.bookmarked,
    on => homeApi.bookmark(post.id, on),
    on => apply({ bookmarked: on })
  );
  const toggleError = like.error || repost.error || bookmark.error;
  const thread = postPath(post.rootId || post.id);
  const TagIcon = post.tag && TAG_ICONS[post.tag];
  const disciplines = (post.author.disciplines || []).slice(0, 2).map(enumLabel);
  // Seeing the post counts its viewer once; a repost shows, and counts toward, the original.
  const seen = usePostImpression(post.id);
  return (
    <article
      ref={seen}
      className={`alloy-home-post${focused ? " is-focused" : ""}`}
      data-openable={openOnClick || undefined}
      aria-label={`Post by ${post.author.name}`}
      onClick={open}
    >
      {/* Only a tagged post has a header strip; it opens that tag's filter, as its chip did. */}
      {post.tag && TagIcon && (
        <Link className="alloy-home-post-strip" data-tag={post.tag} to={tagPath(post.tag)}>
          <TagIcon size={14} aria-hidden="true" />
          {tagLabel(post.tag)}
        </Link>
      )}
      {post.repostedBy && (
        <p className="alloy-home-context">
          <ArrowsClockwise size={14} aria-hidden="true" />
          Reposted by <Link to={personPath(post.repostedBy.id)}>{post.repostedBy.name}</Link>
        </p>
      )}
      <div className="alloy-home-post-grid">
        <Link
          to={personPath(post.author.id)}
          className="alloy-home-avatar"
          aria-label={post.author.name}
        >
          <Avatar person={post.author} initials />
        </Link>
        <div className="alloy-home-post-main">
          <header className="alloy-home-post-head">
            <div className="alloy-home-byline">
              <Link to={personPath(post.author.id)} className="alloy-home-name">
                <strong>{post.author.name}</strong>
                {post.author.prooflineEarned && (
                  <ProoflineBadge size="small" />
                )}
              </Link>
              <p className="alloy-home-meta">
                {disciplines.length > 0 && <span>{disciplines.join(" · ")} · </span>}
                <Link to={showThreadLink ? postPath(post.id) : thread} className="alloy-home-time">
                  <time dateTime={post.createdAt}>{timeAgo(post.createdAt)}</time>
                </Link>
              </p>
            </div>
            {signedIn && (
              <div className="alloy-home-menu" ref={menuBox}>
                <button
                  type="button"
                  className="alloy-icon"
                  aria-label="Post Actions"
                  aria-expanded={menu}
                  onClick={() => setMenu(open => !open)}
                >
                  <DotsThree size={16} />
                </button>
                {menu && (
                  <div className="alloy-home-menu-list" role="menu" onClick={() => setMenu(false)}>
                    {post.mine ? (
                      <button
                        type="button"
                        role="menuitem"
                        className="danger"
                        onClick={() => setRemoving(true)}
                      >
                        <Trash size={16} /> Delete
                      </button>
                    ) : (
                      <button type="button" role="menuitem" onClick={() => setReporting(true)}>
                        Report
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </header>
          {post.replyingTo && (
            <p className="alloy-home-context">
              Replying to{" "}
              <Link to={personPath(post.replyingTo.id)}>
                @{post.replyingTo.handle || post.replyingTo.name}
              </Link>
            </p>
          )}
          {/* A first link that ends the post gives way to its card; with no card it stays. */}
          <PostBlocks
            blocks={post.blocks}
            hide={post.cardFromLink ? trailingLink(post.blocks) : undefined}
          />
          {post.image && (
            <button
              type="button"
              className="alloy-home-image-open"
              aria-label={post.image.alt ? `View image: ${post.image.alt}` : "View image"}
              onClick={() => setViewing(true)}
            >
              <ResponsiveMedia
                mediaId={post.image.mediaId}
                src={post.image.src}
                className="alloy-home-image"
                alt={post.image.alt}
                imageWidth={1280}
                sizes="(max-width: 700px) 100vw, 600px"
              />
            </button>
          )}
          {post.link && <LinkCard link={post.link} />}
          {post.resolvedEmbed && <FoundryEmbedCard embed={post.resolvedEmbed} />}
          <footer className="alloy-home-actions">
            {signedIn ? (
              <>
                {onReply ? (
                  <button
                    type="button"
                    aria-label={
                      post.replyToId
                        ? "Reply"
                        : `Reply, ${post.replyCount} ${post.replyCount === 1 ? "reply" : "replies"}`
                    }
                    onClick={() => onReply(post)}
                  >
                    <ChatCircle size={16} />
                    <Count value={post.replyToId ? 0 : post.replyCount} />
                  </button>
                ) : (
                  <Link to={thread} aria-label={`Reply, ${post.replyCount} replies`}>
                    <ChatCircle size={16} />
                    <Count value={post.replyToId ? 0 : post.replyCount} />
                  </Link>
                )}
                <button
                  type="button"
                  className="alloy-home-like"
                  aria-pressed={post.liked}
                  aria-label={
                    post.liked
                      ? `Undo Spark, ${post.likeCount} ${post.likeCount === 1 ? "spark" : "sparks"}`
                      : `Spark, ${post.likeCount} ${post.likeCount === 1 ? "spark" : "sparks"}`
                  }
                  onClick={() => {
                    if (!post.liked && !reducedMotion()) setBurst(Date.now());
                    like.toggle();
                  }}
                >
                  <Sparkle size={16} weight={post.liked ? "fill" : "regular"} />
                  <Count value={post.likeCount} />
                  {burst > 0 && <SparkBurst key={burst} onDone={() => setBurst(0)} />}
                </button>
                {!post.replyToId && (
                  <button
                    type="button"
                    className="alloy-home-repost"
                    aria-pressed={post.reposted}
                    aria-label={`${post.reposted ? "Undo Repost" : "Repost"}, ${post.repostCount} ${post.repostCount === 1 ? "repost" : "reposts"}`}
                    // The repost color waits for the turn to land; aria-pressed changes at once.
                    data-turning={turn ? "" : undefined}
                    onClick={() => {
                      setTurn(!post.reposted && !reducedMotion() ? Date.now() : 0);
                      repost.toggle();
                    }}
                  >
                    <RepostIcon turn={turn} onTurned={() => setTurn(0)} />
                    <Count value={post.repostCount} />
                  </button>
                )}
                <Impressions count={post.impressionCount} />
                <button
                  type="button"
                  className="alloy-home-bookmark"
                  aria-pressed={post.bookmarked}
                  aria-label={post.bookmarked ? "Remove Bookmark" : "Bookmark"}
                  onClick={bookmark.toggle}
                >
                  <BookmarkSimple size={16} weight={post.bookmarked ? "fill" : "regular"} />
                </button>
                {shareButton}
              </>
            ) : (
              <>
                <Link to={thread} aria-label={`${post.replyCount} replies`}>
                  <ChatCircle size={16} />
                  <Count value={post.replyToId ? 0 : post.replyCount} />
                </Link>
                <span aria-label={`${post.likeCount} ${post.likeCount === 1 ? "spark" : "sparks"}`}>
                  <Sparkle size={16} />
                  <Count value={post.likeCount} />
                </span>
                {!post.replyToId && (
                  <span aria-label={`${post.repostCount} reposts`}>
                    <RepostIcon />
                    <Count value={post.repostCount} />
                  </span>
                )}
                <Impressions count={post.impressionCount} />
                {shareButton}
              </>
            )}
          </footer>
          <ErrorNotice error={toggleError || action.error} />
        </div>
      </div>
      {viewing && post.image && (
        <ImageLightbox
          items={[{ mediaId: post.image.mediaId, src: post.image.src, alt: post.image.alt }]}
          onClose={() => setViewing(false)}
        />
      )}
      {reporting && <ReportDialog post={post} close={() => setReporting(false)} />}
      {removing && (
        <ConfirmDialog
          title={post.replyToId ? "Delete Reply" : "Delete Post"}
          confirmLabel="Delete"
          pending={action.pending}
          error={action.error}
          close={() => setRemoving(false)}
          confirm={() =>
            void action.run(async () => {
              await homeApi.remove(post.id);
              setRemoving(false);
              onRemoved?.(post.id);
            })
          }
        >
          <p>Delete this {post.replyToId ? "reply" : "post"}? This cannot be undone.</p>
        </ConfirmDialog>
      )}
    </article>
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
function useDismiss(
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

function usePhoneViewport() {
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
function PopoverLayer({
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

const KIND_NAME = {
  product: "Product",
  course: "Course",
  project: "Project",
  blog: "Blog Post",
  glint: "Glint Game"
} as const;
const attachableLine = (item: FoundryEmbed) =>
  item.kind === "product"
    ? [item.priceLabel, item.categoryLabel].filter(Boolean).join(" · ")
    : item.kind === "course"
      ? `${item.priceLabel} · ${item.lessonCount} ${item.lessonCount === 1 ? "Lesson" : "Lessons"}`
      : item.kind === "blog"
        ? item.description
        : item.kind === "glint"
          ? [item.priceLabel, item.genreLabel, item.summary].filter(Boolean).join(" · ")
          : item.tagline || `${item.openRoles} ${item.openRoles === 1 ? "Open Role" : "Open Roles"}`;

/** Attach from Foundry or Glint: the member's own published products, courses, Glint games,
 * blog posts and public projects, with a title search to reach the rest. */
function AttachMenu({ onPick }: { onPick: (item: FoundryEmbed) => void }) {
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState(""),
    [items, setItems] = useState<FoundryEmbed[]>(),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  useDismiss(box, open, () => setOpen(false), sheet);
  const q = query.trim();
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    // A search waits for a pause in typing, so each keystroke is not a request.
    const timer = setTimeout(
      () =>
        homeApi.attachables(q, controller.signal).then(
          result => {
            setError("");
            setItems(result.items);
          },
          cause => {
            if (!controller.signal.aborted) setError(errorText(cause));
          }
        ),
      q ? 250 : 0
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, q, attempt]);
  return (
    <div className="alloy-home-menu-anchor" ref={box}>
      <button
        type="button"
        className="alloy-icon"
        aria-label="Attach from Foundry or Glint"
        title="Attach a Product, Course, Project, Blog Post, or Glint Game"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
      >
        <Package size={20} />
      </button>
      {open && (
        <PopoverLayer anchor={box}>
          <div
            className="alloy-home-popover-backdrop"
            aria-hidden="true"
            onClick={() => setOpen(false)}
          />
          <div ref={sheet} className="alloy-home-popover" role="dialog" aria-label="Attach from Foundry or Glint">
            <div className="alloy-home-popover-head">
              <p className="alloy-home-popover-title">Attach from Foundry &amp; Glint</p>
              <button
                type="button"
                className="alloy-icon alloy-home-popover-close"
                aria-label="Close"
                onClick={() => setOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <label className="alloy-home-popover-search">
              <MagnifyingGlass size={16} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search your products, courses, projects, blog posts and Glint games"
                placeholder="Search your work and Glint games"
                maxLength={100}
                autoFocus={typeof window !== "undefined" && !!window.matchMedia?.("(pointer: fine)")?.matches}
                value={query}
                onChange={event => setQuery(event.target.value)}
                // Enter searches here; it never sends the post this menu sits in.
                onKeyDown={event => {
                  if (event.key === "Enter") event.preventDefault();
                }}
              />
            </label>
            <div className="alloy-home-popover-list">
              {!items && !error && (
                <span className="alloy-home-popover-note" role="status" aria-label="Loading your work">
                  <LoadingIcon size={18} />
                </span>
              )}
              <ErrorNotice
                error={error}
                retry={() => {
                  setError("");
                  setAttempt(value => value + 1);
                }}
              />
              {items && !items.length && (
                <p className="alloy-home-popover-note">
                  {q
                    ? `Nothing of yours matches "${q}".`
                    : "Publish a product, course, Glint game, or public project to attach it here."}
                </p>
              )}
              {items?.map(item => (
                <button
                  key={`${item.kind}:${item.id}`}
                  type="button"
                  className="alloy-home-attachable"
                  onClick={() => {
                    onPick(item);
                    setOpen(false);
                  }}
                >
                  <small>{KIND_NAME[item.kind]}</small>
                  <strong>{item.title}</strong>
                  <span>{attachableLine(item)}</span>
                </button>
              ))}
            </div>
          </div>
        </PopoverLayer>
      )}
    </div>
  );
}

const SCHEDULE_TEXT_LIMIT = 3000;

function toLocalDateTimeInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultScheduleDateTime() {
  const target = new Date(Date.now() + 60 * 60_000);
  target.setMinutes(Math.ceil(target.getMinutes() / 15) * 15, 0, 0);
  return toLocalDateTimeInput(target);
}

function formatScheduledTime(iso: string) {
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return iso;
  return new Date(parsed).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

/** Schedule a Pulse post and manage the member's scheduled queue. Rendered only when
 * `GET /api/alloy/home/express/limits` grants `scheduledPosts`. */
function ScheduleMenu({
  draftText,
  tag,
  hasNonTextAttachment,
  queued,
  defaultOpen = false,
  onDefaultOpenHandled,
  onScheduled,
  onCancelled
}: {
  draftText: string;
  tag?: HomeTag;
  hasNonTextAttachment: boolean;
  queued: ScheduledPulsePost[];
  defaultOpen?: boolean;
  onDefaultOpenHandled?: () => void;
  onScheduled: (post: ScheduledPulsePost) => void;
  onCancelled: (id: string) => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [when, setWhen] = useState(defaultScheduleDateTime);
  const [sendDigest, setSendDigest] = useState(false);
  const [cancellingId, setCancellingId] = useState<string>();
  const action = useAction();
  const box = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const whenId = useId();
  useDismiss(box, open, () => setOpen(false), sheet);

  useEffect(() => {
    if (!defaultOpen) return;
    setOpen(true);
    onDefaultOpenHandled?.();
  }, [defaultOpen, onDefaultOpenHandled]);

  const trimmed = draftText.trim();
  const tooLong = trimmed.length > SCHEDULE_TEXT_LIMIT;
  const parsedAt = when ? Date.parse(when) : NaN;
  const futureEnough = Number.isFinite(parsedAt) && parsedAt > Date.now() + 60_000;
  const canSubmit = !!trimmed && !tooLong && !hasNonTextAttachment && futureEnough && !action.pending;

  const submitSchedule = () =>
    void action.run(async () => {
      if (!trimmed) throw new Error("Write your post text before scheduling.");
      if (hasNonTextAttachment)
        throw new Error("Scheduled posts support text and a tag. Remove images, code, or embeds first.");
      if (tooLong) throw new Error(`Keep scheduled posts to ${SCHEDULE_TEXT_LIMIT.toLocaleString()} characters.`);
      if (!Number.isFinite(parsedAt) || parsedAt <= Date.now() + 60_000)
        throw new Error("Choose a publish time at least 1 minute in the future.");
      const created = await homeApi.schedule({
        text: trimmed,
        ...(tag ? { tag } : {}),
        publishAt: new Date(parsedAt).toISOString(),
        sendDevlogDigest: sendDigest
      });
      setWhen(defaultScheduleDateTime());
      setSendDigest(false);
      setOpen(false);
      onScheduled(created);
    });

  const cancelItem = (id: string) =>
    void action.run(async () => {
      setCancellingId(id);
      try {
        await homeApi.cancelScheduled(id);
        onCancelled(id);
      } finally {
        setCancellingId(undefined);
      }
    });

  return (
    <div className="alloy-home-menu-anchor" ref={box}>
      {queued.length > 0 ? (
        <button
          type="button"
          className="alloy-home-schedule-pill"
          aria-label={`Schedule post, ${queued.length} scheduled`}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            if (!open) setWhen(defaultScheduleDateTime());
            setOpen(value => !value);
          }}
        >
          <Clock size={14} aria-hidden="true" />
          <span>Scheduled · {queued.length}</span>
        </button>
      ) : (
        <button
          type="button"
          className="alloy-icon"
          aria-label="Schedule Post"
          title="Schedule Post"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            if (!open) setWhen(defaultScheduleDateTime());
            setOpen(value => !value);
          }}
        >
          <Clock size={20} />
        </button>
      )}
      {open && (
        <PopoverLayer anchor={box}>
          <div
            className="alloy-home-popover-backdrop"
            aria-hidden="true"
            onClick={() => setOpen(false)}
          />
          <div
            ref={sheet}
            className="alloy-home-popover alloy-home-popover-schedule"
            role="dialog"
            aria-label="Schedule Post"
          >
            <div className="alloy-home-popover-head">
              <p className="alloy-home-popover-title">Schedule Post</p>
              <button
                type="button"
                className="alloy-icon alloy-home-popover-close"
                aria-label="Close"
                onClick={() => setOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="alloy-home-schedule-form">
              <label className="alloy-home-schedule-field" htmlFor={whenId}>
                <span>Publish at</span>
                <input
                  id={whenId}
                  type="datetime-local"
                  value={when}
                  min={toLocalDateTimeInput(new Date(Date.now() + 2 * 60_000))}
                  disabled={action.pending}
                  onChange={event => setWhen(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === "Enter") event.preventDefault();
                  }}
                />
              </label>
              <label className="alloy-home-schedule-check">
                <input
                  type="checkbox"
                  checked={sendDigest}
                  disabled={action.pending}
                  onChange={event => setSendDigest(event.target.checked)}
                />
                <span>Send to Devlog Digest subscribers</span>
              </label>
              {hasNonTextAttachment && (
                <p className="alloy-home-schedule-hint">
                  Scheduled posts support text and a tag. Post now to include images, code, or embeds.
                </p>
              )}
              {!hasNonTextAttachment && !trimmed && (
                <p className="alloy-home-schedule-hint">
                  Write your post above, then pick a future time to queue it.
                </p>
              )}
              {tooLong && (
                <p className="alloy-home-schedule-hint">
                  Scheduled posts can be up to {SCHEDULE_TEXT_LIMIT.toLocaleString()} characters.
                </p>
              )}
              <ErrorNotice error={action.error} />
              <div className="alloy-home-schedule-actions">
                <button
                  type="button"
                  className="alloy-primary"
                  disabled={!canSubmit}
                  onClick={submitSchedule}
                >
                  {action.pending && !cancellingId ? "Scheduling…" : "Schedule Post"}
                </button>
              </div>
            </div>
            {queued.length > 0 && (
              <div className="alloy-home-schedule-queue">
                <p className="alloy-home-popover-title">Queued ({queued.length})</p>
                <ul className="alloy-home-schedule-list">
                  {queued.map(item => (
                    <li key={item.id}>
                      <div className="alloy-home-schedule-item-copy">
                        <small>
                          {formatScheduledTime(item.publishAt)}
                          {item.tag ? ` · ${tagLabel(item.tag)}` : ""}
                          {item.sendDevlogDigest ? " · Digest" : ""}
                        </small>
                        <p>{item.text}</p>
                      </div>
                      <button
                        type="button"
                        className="alloy-icon"
                        aria-label="Cancel scheduled post"
                        disabled={action.pending}
                        onClick={() => cancelItem(item.id)}
                      >
                        <Trash size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </PopoverLayer>
      )}
    </div>
  );
}

/** Subscribe or unsubscribe from a creator's opt-in Devlog Digest emails. Open to all verified members. */
export function DevlogDigestButton({
  creatorId,
  name,
  subscribed,
  onSubscribed
}: {
  creatorId: string;
  name: string;
  subscribed: boolean;
  onSubscribed: (on: boolean) => void;
}) {
  const toggle = useOptimisticToggle(
    subscribed,
    on => homeApi.devlogSubscribe(creatorId, on),
    onSubscribed
  );
  return (
    <div className="alloy-home-digest-wrap">
      <button
        type="button"
        className={`alloy-home-digest${subscribed ? " is-subscribed" : ""}`}
        aria-pressed={subscribed}
        aria-label={
          subscribed
            ? `Unsubscribe from ${name}'s Devlog Digest`
            : `Subscribe to ${name}'s Devlog Digest`
        }
        onClick={toggle.toggle}
      >
        {subscribed ? (
          <Check size={14} weight="bold" aria-hidden="true" />
        ) : (
          <EnvelopeSimple size={15} aria-hidden="true" />
        )}
        <span className="alloy-home-digest-state">
          {subscribed ? "Digest Subscribed" : "Devlog Digest"}
        </span>
      </button>
      {toggle.error && (
        <p className="alloy-home-follow-error" role="alert">
          {toggle.error}
        </p>
      )}
    </div>
  );
}

/** One optional tag for a post; the picked tag shows as a chip that can be taken off. */
function TagMenu({ tag, onPick }: { tag?: HomeTag; onPick: (tag?: HomeTag) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  useDismiss(box, open, () => setOpen(false), sheet);
  if (tag)
    return (
      <span className="alloy-home-tag-chip" data-tag={tag}>
        {tagLabel(tag)}
        <button
          type="button"
          aria-label={`Remove ${tagLabel(tag)} Tag`}
          onClick={() => onPick(undefined)}
        >
          <X size={12} weight="bold" />
        </button>
      </span>
    );
  return (
    <div className="alloy-home-menu-anchor" ref={box}>
      <button
        type="button"
        className="alloy-home-tag-add"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
      >
        <Plus size={14} weight="bold" aria-hidden="true" /> Tag
      </button>
      {open && (
        <PopoverLayer anchor={box}>
          <div
            className="alloy-home-popover-backdrop"
            aria-hidden="true"
            onClick={() => setOpen(false)}
          />
          <div ref={sheet} className="alloy-home-popover alloy-home-popover-tags" role="menu" aria-label="Tag">
            <div className="alloy-home-popover-head alloy-home-popover-mobile-head">
              <p className="alloy-home-popover-title">Add Tag</p>
              <button
                type="button"
                className="alloy-icon alloy-home-popover-close"
                aria-label="Close"
                onClick={() => setOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="alloy-home-popover-tag-items">
              {HOME_TAGS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  className="alloy-home-tag"
                  data-tag={item.id}
                  onClick={() => {
                    onPick(item.id);
                    setOpen(false);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </PopoverLayer>
      )}
    </div>
  );
}

type DraftBlock = PostBlock & { key: string };
const textBlock = (): DraftBlock => ({ key: crypto.randomUUID(), kind: "text", text: "" });
const PENDING = ["Queued", "Uploading", "Processing"],
  FAILED = ["Failed", "Inspection Failed", "Review Required", "Threat Detected"];

/** A text section that applies the whitespace rules as the member types or pastes. */
function TextSection({
  value,
  onChange,
  label,
  placeholder,
  disabled,
  autoFocus,
  rows = 2,
  overFrom,
  fade
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  disabled: boolean;
  autoFocus?: boolean;
  rows?: number;
  /** Where the text passes the post limit; from there it shows in red. Display only. */
  overFrom?: number;
  /** What gives way to a trailing link's card once posted (hiddenForCard, the rule posts hide
   * by); it shows faded. Display only. */
  fade?: [number, number][];
}) {
  const field = useRef<HTMLTextAreaElement>(null),
    caret = useRef<number | undefined>(undefined);
  useLayoutEffect(() => {
    if (caret.current !== undefined && field.current) {
      field.current.setSelectionRange(caret.current, caret.current);
      caret.current = undefined;
    }
  });
  const mirrored = overFrom !== undefined || !!fade?.length;
  // A copy of the text under the field shows what is over the limit in red and a link that will
  // become its card faded, while the field's own text turns transparent; the member's text itself
  // is never changed.
  const cuts = [
    ...new Set([0, value.length, overFrom ?? value.length, ...(fade ?? []).flat()])
  ].sort((a, b) => a - b);
  return (
    <div className="alloy-home-input-wrap" data-mirror={mirrored || undefined}>
      {mirrored && (
        <div className="alloy-home-input alloy-home-input-mirror" aria-hidden="true">
          {cuts.slice(0, -1).map((from, index) => {
            const part = value.slice(from, cuts[index + 1]);
            const marked = overFrom !== undefined && from >= overFrom ? <mark>{part}</mark> : part;
            return fade?.some(([start, end]) => from >= start && from < end) ? (
              <span key={from} className="alloy-home-input-faded">
                {marked}
              </span>
            ) : (
              <Fragment key={from}>{marked}</Fragment>
            );
          })}
        </div>
      )}
      <textarea
        ref={field}
        className="alloy-home-input"
        aria-label={label}
        placeholder={placeholder}
        rows={rows}
        disabled={disabled}
        autoFocus={autoFocus}
        value={value}
        onChange={event => {
          const raw = event.target.value,
            next = normalizeText(raw);
          // The caret stays after what was typed even when spaces or blank lines were removed: it
          // goes where the normalized text before it and the whole normalized text still agree.
          if (next !== raw) {
            const before = normalizeText(raw.slice(0, event.target.selectionStart));
            let at = 0;
            while (at < before.length && at < next.length && before[at] === next[at]) at++;
            caret.current = at;
          }
          onChange(next);
        }}
      />
    </div>
  );
}

const MINUS = String.fromCharCode(0x2212);
const characters = (n: number) => `${n} ${n === 1 ? "character" : "characters"}`;

/** The post and reply composer: text, code blocks, one image, Foundry/Glint embeds and optional scheduling. */
export function Composer({
  replyTo,
  onPosted,
  autoFocus = false,
  initialText,
  onCancel,
  collapsibleOnPhone = false
}: {
  replyTo?: HomePost;
  onPosted: (post: HomePost) => void;
  autoFocus?: boolean;
  /** Text the composer opens with, as from a share link; the member edits it before posting. */
  initialText?: string;
  /** Shows Cancel, which discards the draft through the caller. */
  onCancel?: () => void;
  /** Collapses the composer to a single-line trigger pill on mobile (<768px) until tapped. */
  collapsibleOnPhone?: boolean;
}) {
  const { application, data, account } = useApp(),
    profileId = data.session.profileId,
    me = usePerson();
  const phone = usePhoneViewport();
  const [expanded, setExpanded] = useState(false);
  const [openScheduleOnExpand, setOpenScheduleOnExpand] = useState(false);
  const [limits, setLimits] = useState<HomeExpressLimits>();
  const [queued, setQueued] = useState<ScheduledPulsePost[]>([]);
  const [scheduledNotice, setScheduledNotice] = useState("");
  const verifiedMember = !!profileId && account?.emailVerified !== false && !me?.moderationHidden;

  useEffect(() => {
    if (!verifiedMember || replyTo) {
      setLimits(undefined);
      setQueued([]);
      return;
    }
    const controller = new AbortController();
    let active = true;
    void homeApi
      .expressLimits(controller.signal)
      .then(result => {
        if (!active) return;
        setLimits(result);
        if (!result.scheduledPosts) {
          setQueued([]);
          return;
        }
        return homeApi.scheduled(controller.signal).then(response => {
          if (!active) return;
          setQueued(response.items.filter(item => item.status === "scheduled"));
        });
      })
      .catch(() => undefined);
    return () => {
      active = false;
      controller.abort();
    };
  }, [verifiedMember, profileId, replyTo]);

  useEffect(() => {
    if (!scheduledNotice) return;
    const timer = setTimeout(() => setScheduledNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [scheduledNotice]);

  const [blocks, setBlocks] = useState<DraftBlock[]>(() => [
    { ...textBlock(), text: initialText || "" }
  ]);
  const [clientId, setClientId] = useState(() => crypto.randomUUID());
  const draftKey = useRef("");
  const [image, setImage] = useState<MediaAttachment>(),
    [picked, setPicked] = useState<string>();
  // The picked file shows at once from a local URL, released when it is no longer shown.
  useEffect(
    () => () => {
      if (picked) URL.revokeObjectURL(picked);
    },
    [picked]
  );
  const [preview, setPreview] = useState<LinkPreview | null>(null),
    [startError, setStartError] = useState("");
  // A Foundry link in the text shows its card; work attached from Foundry takes its place.
  const [linkEmbed, setLinkEmbed] = useState<FoundryEmbed | null>(null),
    [cardFor, setCardFor] = useState<string>(),
    [attached, setAttached] = useState<FoundryEmbed>(),
    [tag, setTag] = useState<HomeTag>();
  const action = useAction();
  const fileInput = useRef<HTMLInputElement>(null);
  const composerId = useRef(crypto.randomUUID()).current,
    destination = `alloy-home:${composerId}`;
  const location = useLocation();
  useUploads();
  const dropUpload = useUploadDestination<MediaAttachment>(destination, media => setImage(media));
  const removeImage = () => {
    dropUpload();
    setImage(undefined);
    setPicked(undefined);
  };
  const upload = profileId
    ? uploadManager.forDestination(application, profileId, destination).at(-1)
    : undefined;
  const uploading = !!upload && !upload.consumed && PENDING.includes(upload.status);
  const uploadError =
    upload &&
    !upload.consumed &&
    (FAILED.includes(upload.status) || (upload.status === "Uploaded" && upload.error))
      ? upload.error || "The image could not be added. Try another."
      : undefined;

  const count = postLength(blocks),
    over = count > POST_LIMIT || postUnits(blocks) > MAX_POST_UNITS;
  // The Post button is the meter: it fills with the characters used and names what is left near
  // and over the limit, where the text past the limit also shows in red.
  const overFrom = overLimitFrom(blocks),
    verb = replyTo ? "Reply" : "Post",
    left = POST_LIMIT - count,
    fill = Math.min(count, POST_LIMIT) / POST_LIMIT,
    // Calm to 70% used, amber until 20 are left, orange from there, red only over the limit.
    stage = left < 0 ? "over" : left <= 20 ? "hot" : count > POST_LIMIT * 0.7 ? "warn" : "calm";
  const buttonLabel = left < 0 ? `${MINUS}${-left}` : left <= 20 ? `${verb} · ${left}` : verb;
  const buttonName =
    left < 0
      ? `${verb}, ${characters(-left)} over the limit`
      : left <= 20
        ? `${verb}, ${characters(left)} left`
        : verb;
  // Only three moments are announced: 20 or fewer left, none left, and going over the limit.
  const zone = left < 0 ? "over" : left === 0 ? "none" : left <= 20 ? "near" : "room";
  const [announcement, setAnnouncement] = useState("");
  const lastZone = useRef(zone);
  useEffect(() => {
    const previous = lastZone.current;
    lastZone.current = zone;
    if (zone === previous) return;
    if (zone === "near" && previous === "room") setAnnouncement(`${characters(left)} left`);
    else if (zone === "none") setAnnouncement("0 characters left");
    else if (zone === "over") setAnnouncement(`${characters(-left)} over the limit`);
  }, [zone, left]);
  // A retry of unchanged content keeps its id, so a post that already arrived is not repeated.
  const draft = JSON.stringify([
    blocks.map(({ key: _key, ...block }) => block),
    image?.id,
    tag,
    attached && `${attached.kind}:${attached.id}`
  ]);
  useEffect(() => {
    if (draftKey.current && draftKey.current !== draft) setClientId(crypto.randomUUID());
    draftKey.current = draft;
  }, [draft]);
  const link = firstLink(blocks);
  useEffect(() => {
    if (!link) {
      setPreview(null);
      setLinkEmbed(null);
      setCardFor(undefined);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      homeApi
        .preview(link, controller.signal)
        .then(result => {
          setPreview(result.preview);
          setLinkEmbed(result.embed);
          setCardFor(link);
        })
        .catch(() => {
          setPreview(null);
          setLinkEmbed(null);
          setCardFor(undefined);
        });
    }, 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [link]);

  // Members the server would refuse never get a composer; the server still checks every post.
  if (!profileId) return <SignInPrompt>Sign in to post, reply and like.</SignInPrompt>;
  if (account && !account.emailVerified)
    return (
      <div className="alloy-home-signin">
        <p>Verify your email to post on Pulse.</p>
        <Link
          className="alloy-primary"
          to={authenticationPath("/verify-email", "alloy", location.pathname + location.search)}
        >
          Verify Email
        </Link>
      </div>
    );
  if (me?.moderationHidden)
    return (
      <div className="alloy-home-signin">
        <p>Your account cannot access Pulse.</p>
      </div>
    );

  const collapsedPhone = collapsibleOnPhone && !replyTo && phone && !expanded;
  if (collapsedPhone) {
    return (
      <div className="alloy-home-composer-collapsed">
        <button
          type="button"
          className="alloy-home-composer-trigger"
          aria-expanded="false"
          onClick={() => setExpanded(true)}
        >
          <span className="alloy-home-composer-avatar" aria-hidden="true">
            <Avatar person={me} initials />
          </span>
          <span className="alloy-home-composer-prompt">What are you making?</span>
          <span className="alloy-home-composer-pill">Post</span>
        </button>
        {limits?.scheduledPosts && queued.length > 0 && (
          <button
            type="button"
            className="alloy-home-schedule-pill alloy-home-schedule-pill-inline"
            onClick={() => {
              setOpenScheduleOnExpand(true);
              setExpanded(true);
            }}
          >
            <Clock size={14} aria-hidden="true" />
            <span>Scheduled · {queued.length}</span>
          </button>
        )}
        {scheduledNotice && (
          <p className="alloy-home-schedule-status" role="status">
            {scheduledNotice}
          </p>
        )}
      </div>
    );
  }

  const resetDraft = () => {
    setBlocks([textBlock()]);
    setImage(undefined);
    setPicked(undefined);
    setPreview(null);
    setLinkEmbed(null);
    setCardFor(undefined);
    setAttached(undefined);
    setTag(undefined);
    setClientId(crypto.randomUUID());
  };

  const change = (key: string, patch: Partial<PostBlock>) =>
    setBlocks(current =>
      current.map(block => (block.key === key ? ({ ...block, ...patch } as DraftBlock) : block))
    );
  // A code block is its own text, so it is added on its own under the post's one text box.
  const addCode = () =>
    setBlocks(current =>
      current.length + 1 > MAX_BLOCKS
        ? current
        : [...current, { key: crypto.randomUUID(), kind: "code", language: "plaintext", code: "" }]
    );
  const removeBlock = (key: string) =>
    setBlocks(current => {
      const next = current.filter(block => block.key !== key);
      return next.length ? next : [textBlock()];
    });
  const publish = () =>
    void action.run(async () => {
      let ready: PostBlock[] = blocks.map(({ key: _key, ...block }) => block as PostBlock);
      // Each code block gets a last format pass in its language before it is sent.
      if (ready.some(block => block.kind === "code")) {
        const { formatCode } = await import("./homeCode");
        ready = await Promise.all(
          ready.map(async block =>
            block.kind === "code" && block.language !== "plaintext"
              ? { ...block, code: await formatCode(block.code, block.language) }
              : block
          )
        );
      }
      const sent = publishBlocks(ready);
      if (!sent.length && !image && !attached)
        throw new Error("Write something, add an image or attach your work.");
      if (postLength(sent) > POST_LIMIT) throw new Error(`Keep posts to ${POST_LIMIT} characters.`);
      if (postUnits(sent) > MAX_POST_UNITS)
        throw new Error("This post is too long to save. Shorten it and try again.");
      const post = await homeApi.create({
        clientId,
        blocks: sent,
        ...(image ? { imageMediaId: image.id } : {}),
        ...(replyTo ? { replyToId: replyTo.id } : tag ? { tag } : {}),
        ...(attached ? { embed: { kind: attached.kind, id: attached.id } } : {})
      });
      resetDraft();
      if (collapsibleOnPhone && phone) setExpanded(false);
      onPosted(post);
    });
  // As on the posted card: a trailing first link fades once its card shows here. Attached work in
  // place of the link's own Foundry card means the link has no card.
  const linkCard =
    cardFor === link &&
    (!!preview ||
      (!!linkEmbed &&
        (!attached || (attached.kind === linkEmbed.kind && attached.id === linkEmbed.id))));
  const trailing = linkCard ? trailingLink(blocks) : undefined;
  const empty =
    !blocks.some(block => (block.kind === "text" ? block.text.trim() : block.code.trim())) &&
    !image &&
    !attached;
  const plainDraftText = blocks
    .filter((block): block is DraftBlock & { kind: "text" } => block.kind === "text")
    .map(block => block.text)
    .join("\n\n");
  const hasNonTextAttachment =
    blocks.some(block => block.kind === "code") || !!(image || picked || attached);
  const dismissComposer =
    onCancel || (collapsibleOnPhone && !replyTo && phone ? () => setExpanded(false) : undefined);
  return (
    <form
      className="alloy-home-composer"
      onSubmit={event => {
        event.preventDefault();
        publish();
      }}
    >
      <div className="alloy-home-composer-avatar" aria-hidden="true">
        <Avatar person={me} initials />
      </div>
      <div className="alloy-home-composer-body">
        {blocks.map((block, index) =>
          block.kind === "text" ? (
            <TextSection
              key={block.key}
              label={replyTo ? "Reply" : "Post"}
              placeholder={replyTo ? "Write a reply" : "What are you making?"}
              value={block.text}
              rows={replyTo ? 1 : 2}
              disabled={action.pending}
              autoFocus={(autoFocus || (collapsibleOnPhone && phone && expanded)) && index === 0}
              overFrom={overFrom[index]}
              fade={
                trailing?.block === index ? hiddenForCard(block.text, trailing.from) : undefined
              }
              onChange={text => change(block.key, { text })}
            />
          ) : (
            <div key={block.key} className="alloy-home-code-draft">
              <Suspense
                fallback={
                  <textarea
                    className="alloy-home-input"
                    aria-label="Code"
                    disabled
                    value={block.code}
                    readOnly
                  />
                }
              >
                <HomeCodeEditor
                  label="Code"
                  value={block.code}
                  language={block.language}
                  disabled={action.pending}
                  overFrom={overFrom[index]}
                  onChange={code => change(block.key, { code })}
                  onLanguage={language => change(block.key, { language })}
                />
              </Suspense>
              <button
                type="button"
                className="alloy-icon"
                aria-label="Remove Code Block"
                onClick={() => removeBlock(block.key)}
              >
                <X size={16} />
              </button>
            </div>
          )
        )}
        {picked && (
          <div className="alloy-home-image-draft">
            <img className="alloy-home-image" src={picked} alt="" />
            {uploading && (
              <span className="alloy-home-image-busy" role="status" aria-label="Uploading image">
                <LoadingIcon size={16} />
              </span>
            )}
            <button
              type="button"
              className="alloy-home-image-remove"
              aria-label="Remove Image"
              onClick={removeImage}
            >
              <X size={16} weight="bold" />
            </button>
          </div>
        )}
        {attached ? (
          <FoundryEmbedCard embed={attached} onRemove={() => setAttached(undefined)} />
        ) : (
          linkEmbed && <FoundryEmbedCard embed={linkEmbed} interactive={false} />
        )}
        {preview && <LinkCard link={preview} />}
        {scheduledNotice && (
          <p className="alloy-home-schedule-status" role="status">
            {scheduledNotice}
          </p>
        )}
        <ErrorNotice error={uploadError || startError || action.error} />
      </div>
      <div className="alloy-home-composer-bar">
          <input
            ref={fileInput}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            hidden
            onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              setStartError("");
              setImage(undefined);
              setPicked(URL.createObjectURL(file));
              void services.media
                .upload(file, {
                  destination: {
                    key: destination,
                    label: replyTo ? "Pulse Reply" : "Pulse Post",
                    href: location.pathname + location.search,
                    replace: true,
                    silent: true
                  }
                })
                .catch(error => {
                  setPicked(undefined);
                  setStartError(errorText(error));
                });
            }}
          />
          <button
            type="button"
            className="alloy-icon"
            aria-label="Add Image"
            disabled={!!(image || picked) || action.pending}
            onClick={() => fileInput.current?.click()}
          >
            <ImageSquare size={20} />
          </button>
          <button
            type="button"
            className="alloy-icon"
            aria-label="Add Code Block"
            disabled={blocks.length + 1 > MAX_BLOCKS || action.pending}
            onClick={addCode}
          >
            <Code size={20} />
          </button>
          <AttachMenu onPick={setAttached} />
          {!replyTo && <TagMenu tag={tag} onPick={setTag} />}
          {!replyTo && limits?.scheduledPosts && (
            <ScheduleMenu
              draftText={plainDraftText}
              tag={tag}
              hasNonTextAttachment={hasNonTextAttachment}
              queued={queued}
              defaultOpen={openScheduleOnExpand}
              onDefaultOpenHandled={() => setOpenScheduleOnExpand(false)}
              onScheduled={item => {
                setQueued(current =>
                  [...current, item].sort((a, b) => a.publishAt.localeCompare(b.publishAt))
                );
                resetDraft();
                setScheduledNotice(`Scheduled for ${formatScheduledTime(item.publishAt)}.`);
                if (collapsibleOnPhone && phone) setExpanded(false);
              }}
              onCancelled={id => setQueued(current => current.filter(item => item.id !== id))}
            />
          )}
          <span className="sr-only" aria-live="polite">
            {announcement}
          </span>
          {dismissComposer && (
            <button
              type="button"
              className="alloy-secondary"
              disabled={action.pending}
              onClick={dismissComposer}
            >
              Cancel
            </button>
          )}
          <button
            className="alloy-home-post-button"
            data-stage={stage}
            style={{ "--meter": fill } as CSSProperties}
            aria-label={buttonName}
            disabled={action.pending || over || empty || uploading || (!!picked && !image)}
          >
            <span aria-hidden="true">{buttonLabel}</span>
            {/* The fill, with the label again on top of it in a color that reads on the fill. */}
            <span className="alloy-home-post-meter" aria-hidden="true">
              <span>{buttonLabel}</span>
            </span>
          </button>
      </div>
    </form>
  );
}
