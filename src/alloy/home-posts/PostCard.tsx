import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import {
  BookmarkSimple,
  ChatCircle,
  Check,
  Code,
  DotsThree,
  Eye,
  GitFork,
  LinkSimple,
  Notebook,
  Package,
  Trash,
  Users,
  type Icon
} from "@/components/icons";
import { useApp } from "../../app/state";
import { Link, useNavigate } from "../../components/ApplicationNavigation";
import { ProoflineBadge } from "../../components/BrandMarks";
import { ImageLightbox } from "../../components/ImageLightbox";
import { ResponsiveMedia } from "../../components/ResponsiveMedia";
import { enumLabel } from "../../domain/labels";
import { homeApi, tagLabel, type HomePost, type HomeTag } from "../homeApi";
import { FoundryEmbedCard } from "../HomeEmbedCard";
import { trailingLink } from "../homeText";
import { useOptimisticToggle } from "../homeToggle";
import { useAction } from "../state";
import { Avatar, ConfirmDialog, ErrorNotice, Modal } from "../ui";
import { Composer } from "./Composer";
import {
  ForkedPostCard,
  LinkCard,
  personPath,
  PostBlocks,
  postPath,
  tagPath,
  timeAgo,
  useDismiss
} from "./primitives";
import { ReportDialog } from "./ReportDialog";

/** Clicks on these open what they are, not the post. The post's own dialogs render inside it. */
const OWN_CLICKS =
  "a, button, input, textarea, select, label, summary, pre, code, dialog, [role='menu']";

/** Compact reply count shown only when a post has replies (never an empty placeholder slot). */
const compact = new Intl.NumberFormat("en-US", { notation: "compact" });
function ReplyCount({ value }: { value: number }) {
  if (value <= 0) return null;
  return (
    <span className="alloy-home-count" aria-hidden="true">
      {compact.format(value)}
    </span>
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
  onForked,
  focused = false,
  showThreadLink = true,
  openOnClick = true,
  onReply
}: {
  post: HomePost;
  onChange: (post: HomePost) => void;
  onRemoved?: (id: string) => void;
  onForked?: (post: HomePost) => void;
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
    [removing, setRemoving] = useState(false),
    [forking, setForking] = useState(false);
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
      className={`alloy-home-share${linkCopied ? " is-copied" : ""}`}
      title={linkCopied ? "Link copied" : "Copy Link"}
      aria-label={linkCopied ? "Link copied" : "Copy Link"}
      onClick={copyLink}
    >
      {linkCopied ? <Check size={16} aria-hidden="true" /> : <LinkSimple size={16} aria-hidden="true" />}
      {linkCopied && (
        <span className="alloy-home-share-tip" role="status">
          Copied
        </span>
      )}
    </button>
  );
  // Bookmark changes on the tap and saves in the background (homeToggle.ts).
  const current = useRef(post);
  current.current = post;
  const apply = (patch: Partial<HomePost>) => {
    const next = { ...current.current, ...patch };
    current.current = next;
    onChange(next);
  };
  const bookmark = useOptimisticToggle(
    post.bookmarked,
    on => homeApi.bookmark(post.id, on),
    on => apply({ bookmarked: on })
  );
  const toggleError = bookmark.error;
  const thread = postPath(post.rootId || post.id);
  const TagIcon = post.tag && TAG_ICONS[post.tag];
  const disciplines = (post.author.disciplines || []).slice(0, 2).map(enumLabel);
  return (
    <article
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
      {post.forkOf && (
        <p className="alloy-home-context">
          <GitFork size={14} aria-hidden="true" />
          {"unavailable" in post.forkOf ? (
            "Forked a post"
          ) : (
            <>
              Forked from{" "}
              <Link to={personPath(post.forkOf.author.id)}>
                @{post.forkOf.author.handle || post.forkOf.author.name}
              </Link>
            </>
          )}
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
          {post.forkOf && <ForkedPostCard forkOf={post.forkOf} />}
          <footer className="alloy-home-actions">
            {signedIn ? (
              <>
                {onReply ? (
                  <button
                    type="button"
                    className="alloy-home-reply"
                    aria-label={
                      post.replyToId
                        ? "Reply"
                        : `Reply, ${post.replyCount} ${post.replyCount === 1 ? "reply" : "replies"}`
                    }
                    onClick={() => onReply(post)}
                  >
                    <ChatCircle size={16} aria-hidden="true" />
                    <span>Reply</span>
                    <ReplyCount value={post.replyToId ? 0 : post.replyCount} />
                  </button>
                ) : (
                  <Link
                    to={thread}
                    className="alloy-home-reply"
                    aria-label={`Reply, ${post.replyCount} ${post.replyCount === 1 ? "reply" : "replies"}`}
                  >
                    <ChatCircle size={16} aria-hidden="true" />
                    <span>Reply</span>
                    <ReplyCount value={post.replyToId ? 0 : post.replyCount} />
                  </Link>
                )}
                {!post.replyToId && (
                  <button
                    type="button"
                    className="alloy-home-fork"
                    aria-label="Fork post with your own take"
                    onClick={() => setForking(true)}
                  >
                    <GitFork size={16} aria-hidden="true" />
                    <span>Fork</span>
                  </button>
                )}
                <button
                  type="button"
                  className="alloy-home-bookmark"
                  title={post.bookmarked ? "Remove Bookmark" : "Bookmark"}
                  aria-pressed={post.bookmarked}
                  aria-label={post.bookmarked ? "Remove Bookmark" : "Bookmark"}
                  onClick={bookmark.toggle}
                >
                  <BookmarkSimple size={16} weight={post.bookmarked ? "fill" : "regular"} aria-hidden="true" />
                </button>
                {shareButton}
              </>
            ) : (
              <>
                <Link
                  to={thread}
                  className="alloy-home-reply"
                  aria-label={`${post.replyCount} ${post.replyCount === 1 ? "reply" : "replies"}`}
                >
                  <ChatCircle size={16} aria-hidden="true" />
                  <span>{post.replyCount > 0 ? "Replies" : "Reply"}</span>
                  <ReplyCount value={post.replyToId ? 0 : post.replyCount} />
                </Link>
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
      {forking && (
        <Modal title="Fork Post" close={() => setForking(false)}>
          <div className="alloy-home-fork-modal">
            <Composer
              forkOf={post}
              autoFocus
              onCancel={() => setForking(false)}
              onPosted={created => {
                setForking(false);
                if (onForked) onForked(created);
                else navigate(postPath(created.id));
              }}
            />
          </div>
        </Modal>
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
