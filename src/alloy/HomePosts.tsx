import {
  lazy,
  Suspense,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode
} from "react";
import { useLocation } from "react-router-dom";
import {
  ArrowsClockwise,
  BookmarkSimple,
  ChatCircle,
  Code,
  DotsThree,
  ImageSquare,
  Heart,
  LinkSimple,
  Trash,
  X
} from "@phosphor-icons/react";
import { Link } from "../components/ApplicationNavigation";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { LoadingIcon } from "../components/loading/Loaders";
import { ImageLightbox } from "../components/ImageLightbox";
import { useApp, usePerson } from "../app/state";
import { alloyPath } from "../domain/origins";
import { authenticationPath } from "../domain/application";
import { services } from "../services";
import { useUploadDestination, useUploads } from "../uploads/hooks";
import { uploadManager } from "../uploads/manager";
import type { MediaAttachment } from "../domain/models";
import { Avatar, ConfirmDialog, ErrorNotice, Modal } from "./ui";
import { errorText, useAction } from "./state";
import { homeApi, type HomePost, type LinkPreview } from "./homeApi";
import { HomeCodeCaption } from "./HomeCodeCaption";
import {
  MAX_BLOCKS,
  MAX_POST_UNITS,
  POST_LIMIT,
  firstLink,
  normalizeText,
  postLength,
  postUnits,
  publishBlocks,
  textLinks,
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

export function timeAgo(value: string) {
  const elapsed = Math.max(0, Date.now() - Date.parse(value));
  const minutes = Math.floor(elapsed / 60000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
  if (minutes < 10080) return `${Math.floor(minutes / 1440)}d`;
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Text with its links made clickable. Line breaks show as typed. */
function PostText({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const link of textLinks(text)) {
    if (link.index > last) parts.push(text.slice(last, link.index));
    parts.push(
      <a key={link.index} href={link.url} target="_blank" rel="noopener noreferrer nofollow ugc">
        {link.url.replace(/^https?:\/\//, "")}
      </a>
    );
    last = link.index + link.url.length;
  }
  parts.push(text.slice(last));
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
export function PostBlocks({ blocks }: { blocks: PostBlock[] }) {
  return (
    <div className="alloy-home-body">
      {blocks.map((block, index) =>
        block.kind === "text" ? (
          <PostText key={index} text={block.text} />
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

/** One post or reply with its actions. Signed-out visitors see counts only. */
export function PostCard({
  post,
  onChange,
  onRemoved,
  focused = false,
  showThreadLink = true,
  onReply
}: {
  post: HomePost;
  onChange: (post: HomePost) => void;
  onRemoved?: (id: string) => void;
  focused?: boolean;
  showThreadLink?: boolean;
  /** In a thread, Reply opens the composer for this post instead of opening the thread. */
  onReply?: (post: HomePost) => void;
}) {
  const { data } = useApp(),
    signedIn = !!data.session.profileId;
  const action = useAction();
  const [menu, setMenu] = useState(false),
    [reporting, setReporting] = useState(false),
    [removing, setRemoving] = useState(false);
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
      <LinkSimple size={18} />
      {linkCopied && <span>Copied</span>}
    </button>
  );
  // Like, Repost and Bookmark change on the tap. Requests for each run one at a time until the
  // server matches the member's last tap; only a failure puts the last saved state back.
  const latest = useRef(post);
  latest.current = post;
  const saved = useRef({ liked: post.liked, reposted: post.reposted, bookmarked: post.bookmarked });
  const sending = useRef({ liked: false, reposted: false, bookmarked: false });
  const [toggleError, setToggleError] = useState("");
  useEffect(() => {
    for (const key of ["liked", "reposted", "bookmarked"] as const)
      if (!sending.current[key]) saved.current[key] = post[key];
  }, [post]);
  const show = (key: Toggle, on: boolean) => {
    const current = latest.current,
      count = toggleCounts[key];
    if (current[key] === on) return;
    const next = {
      ...current,
      [key]: on,
      ...(count ? { [count]: Math.max(0, current[count] + (on ? 1 : -1)) } : {})
    };
    latest.current = next;
    onChange(next);
  };
  const send = async (key: Toggle) => {
    if (sending.current[key]) return;
    sending.current[key] = true;
    try {
      while (latest.current[key] !== saved.current[key]) {
        const on = latest.current[key];
        await toggleRequests[key](post.id, on);
        saved.current[key] = on;
      }
      setToggleError("");
    } catch (cause) {
      show(key, saved.current[key]);
      setToggleError(errorText(cause));
    } finally {
      sending.current[key] = false;
    }
  };
  const toggle = (key: Toggle) => {
    show(key, !latest.current[key]);
    void send(key);
  };
  const thread = postPath(post.rootId || post.id);
  return (
    <article
      className={`alloy-home-post${focused ? " is-focused" : ""}`}
      aria-label={`Post by ${post.author.name}`}
    >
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
            <Link to={personPath(post.author.id)} className="alloy-home-name">
              <strong>{post.author.name}</strong>
              {post.author.handle && <span>@{post.author.handle}</span>}
            </Link>
            <Link to={showThreadLink ? postPath(post.id) : thread} className="alloy-home-time">
              <time dateTime={post.createdAt}>{timeAgo(post.createdAt)}</time>
            </Link>
            {signedIn && (
              <div className="alloy-home-menu">
                <button
                  type="button"
                  className="alloy-icon"
                  aria-label="Post Actions"
                  aria-expanded={menu}
                  onClick={() => setMenu(open => !open)}
                >
                  <DotsThree size={18} />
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
          <PostBlocks blocks={post.blocks} />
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
          <footer className="alloy-home-actions">
            {signedIn ? (
              <>
                {onReply ? (
                  <button type="button" aria-label="Reply" onClick={() => onReply(post)}>
                    <ChatCircle size={18} />
                    {!post.replyToId && post.replyCount > 0 && <span>{post.replyCount}</span>}
                  </button>
                ) : (
                  <Link to={thread} aria-label={`Reply, ${post.replyCount} replies`}>
                    <ChatCircle size={18} />
                    {!post.replyToId && post.replyCount > 0 && <span>{post.replyCount}</span>}
                  </Link>
                )}
                {!post.replyToId && (
                  <button
                    type="button"
                    className="alloy-home-repost"
                    aria-pressed={post.reposted}
                    aria-label={post.reposted ? "Undo Repost" : "Repost"}
                    onClick={() => toggle("reposted")}
                  >
                    <ArrowsClockwise size={18} />
                    {post.repostCount > 0 && <span>{post.repostCount}</span>}
                  </button>
                )}
                <button
                  type="button"
                  className="alloy-home-like"
                  aria-pressed={post.liked}
                  aria-label={
                    post.liked ? `Unlike, ${post.likeCount} likes` : `Like, ${post.likeCount} likes`
                  }
                  onClick={() => toggle("liked")}
                >
                  <Heart size={18} weight={post.liked ? "fill" : "regular"} />
                  {post.likeCount > 0 && <span>{post.likeCount}</span>}
                </button>
                <button
                  type="button"
                  className="alloy-home-bookmark"
                  aria-pressed={post.bookmarked}
                  aria-label={post.bookmarked ? "Remove Bookmark" : "Bookmark"}
                  onClick={() => toggle("bookmarked")}
                >
                  <BookmarkSimple size={18} weight={post.bookmarked ? "fill" : "regular"} />
                </button>
                {shareButton}
              </>
            ) : (
              <>
                <Link to={thread} aria-label={`${post.replyCount} replies`}>
                  <ChatCircle size={18} />
                  {!post.replyToId && post.replyCount > 0 && <span>{post.replyCount}</span>}
                </Link>
                {!post.replyToId && (
                  <span aria-label={`${post.repostCount} reposts`}>
                    <ArrowsClockwise size={18} />
                    {post.repostCount > 0 && <span>{post.repostCount}</span>}
                  </span>
                )}
                <span aria-label={`${post.likeCount} likes`}>
                  <Heart size={18} />
                  {post.likeCount > 0 && <span>{post.likeCount}</span>}
                </span>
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

type Toggle = "liked" | "reposted" | "bookmarked";
const toggleCounts: Partial<Record<Toggle, "likeCount" | "repostCount">> = {
  liked: "likeCount",
  reposted: "repostCount"
};
const toggleRequests: Record<Toggle, (id: string, on: boolean) => Promise<unknown>> = {
  liked: homeApi.like,
  reposted: homeApi.repost,
  bookmarked: homeApi.bookmark
};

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
  autoFocus
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  disabled: boolean;
  autoFocus?: boolean;
}) {
  const field = useRef<HTMLTextAreaElement>(null),
    caret = useRef<number | undefined>(undefined);
  useLayoutEffect(() => {
    if (caret.current !== undefined && field.current) {
      field.current.setSelectionRange(caret.current, caret.current);
      caret.current = undefined;
    }
  });
  return (
    <textarea
      ref={field}
      className="alloy-home-input"
      aria-label={label}
      placeholder={placeholder}
      rows={2}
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
  );
}

/** The post and reply composer: text, code blocks, one image and the first link's preview. */
export function Composer({
  replyTo,
  onPosted,
  autoFocus = false
}: {
  replyTo?: HomePost;
  onPosted: (post: HomePost) => void;
  autoFocus?: boolean;
}) {
  const { application, data, account } = useApp(),
    profileId = data.session.profileId,
    me = usePerson();
  const [blocks, setBlocks] = useState<DraftBlock[]>(() => [textBlock()]);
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
  // A retry of unchanged content keeps its id, so a post that already arrived is not repeated.
  const draft = JSON.stringify([blocks.map(({ key: _key, ...block }) => block), image?.id]);
  useEffect(() => {
    if (draftKey.current && draftKey.current !== draft) setClientId(crypto.randomUUID());
    draftKey.current = draft;
  }, [draft]);
  const link = firstLink(blocks);
  useEffect(() => {
    if (!link) {
      setPreview(null);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      homeApi
        .preview(link, controller.signal)
        .then(result => setPreview(result.preview))
        .catch(() => setPreview(null));
    }, 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [link]);

  if (!profileId) return <SignInPrompt>Sign in to post, reply and like.</SignInPrompt>;
  if (account && !account.emailVerified)
    return <p className="alloy-muted">Verify your email to post on Alloy Home.</p>;

  const change = (key: string, patch: Partial<PostBlock>) =>
    setBlocks(current =>
      current.map(block => (block.key === key ? ({ ...block, ...patch } as DraftBlock) : block))
    );
  const addCode = () =>
    setBlocks(current =>
      current.length + 2 > MAX_BLOCKS
        ? current
        : [
            ...current,
            { key: crypto.randomUUID(), kind: "code", language: "plaintext", code: "" },
            textBlock()
          ]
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
      if (!sent.length && !image) throw new Error("Write something or add an image.");
      if (postLength(sent) > POST_LIMIT) throw new Error(`Keep posts to ${POST_LIMIT} characters.`);
      if (postUnits(sent) > MAX_POST_UNITS)
        throw new Error("This post is too long to save. Shorten it and try again.");
      const post = await homeApi.create({
        clientId,
        blocks: sent,
        ...(image ? { imageMediaId: image.id } : {}),
        ...(replyTo ? { replyToId: replyTo.id } : {})
      });
      setBlocks([textBlock()]);
      setImage(undefined);
      setPicked(undefined);
      setPreview(null);
      setClientId(crypto.randomUUID());
      onPosted(post);
    });
  const empty =
    !blocks.some(block => (block.kind === "text" ? block.text.trim() : block.code.trim())) &&
    !image;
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
              placeholder={
                index === 0 ? (replyTo ? "Write a reply" : "What are you making?") : "Add more text"
              }
              value={block.text}
              disabled={action.pending}
              autoFocus={autoFocus && index === 0}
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
        {preview && <LinkCard link={preview} />}
        <ErrorNotice error={uploadError || startError || action.error} />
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
                    label: replyTo ? "Alloy Home Reply" : "Alloy Home Post",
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
            disabled={blocks.length + 2 > MAX_BLOCKS || action.pending}
            onClick={addCode}
          >
            <Code size={20} />
          </button>
          <span
            className={`alloy-home-count${over ? " is-over" : count >= POST_LIMIT - 20 ? " is-near" : ""}`}
            aria-live="polite"
          >
            {count} / {POST_LIMIT}
          </span>
          <button
            className="alloy-primary"
            disabled={action.pending || over || empty || uploading || (!!picked && !image)}
          >
            {replyTo ? "Reply" : "Post"}
          </button>
        </div>
      </div>
    </form>
  );
}
