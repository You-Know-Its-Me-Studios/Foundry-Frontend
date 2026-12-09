import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Route,
  Routes,
  useLocation,
  useNavigationType,
  useParams,
  useSearchParams
} from "react-router-dom";
import {
  ArrowLeft,
  ArrowsClockwise,
  ChatCircle,
  Heart,
  MagnifyingGlass,
  UserPlus,
  X
} from "@/components/icons";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ProoflineBadge } from "../components/BrandMarks";
import { LoadingIcon } from "../components/loading/Loaders";
import { useApp } from "../app/state";
import { RootFlag } from "../app/rootFlags";
import { usePageScroll } from "../app/usePageScroll";
import { alloyPath } from "../domain/origins";
import { authenticationPath } from "../domain/application";
import { Avatar, ErrorNotice, Loading } from "./ui";
import { FamilyBar } from "../components/FamilyBar";
import { errorText, useAction } from "./state";
import {
  HOME_TAGS,
  homeApi,
  isHomeTag,
  tagLabel,
  type FeedFilter,
  type HomeActivity,
  type HomePage,
  type HomePost,
  type HomeProfile,
  type HomeTag
} from "./homeApi";
import { Composer, DevlogDigestButton, PostCard, feedPath, personPath, postPath, timeAgo } from "./HomePosts";
import { FollowButton, HomeRightRail, HomeSearch } from "./HomeRightRail";
import { shareDraft, shareValues } from "./homeShare";
import { countPostSeen } from "../app/impressions";
import { useAlloyBreadcrumbs } from "./PageContext";
import "./home-feed.css";

/** Lists already shown in this tab, so Back returns to a list exactly as it was. */
const shownLists = new Map<string, { items: unknown[]; next?: string; pages: number }>();
function remember(key: string, items: unknown[], next: string | undefined, pages: number) {
  shownLists.delete(key);
  shownLists.set(key, { items, next, pages });
  if (shownLists.size > 12) shownLists.delete(shownLists.keys().next().value as string);
}
/** A post changed or deleted in its thread changes in the lists Back returns to. */
function rememberPost(post: HomePost) {
  for (const [key, list] of shownLists)
    shownLists.set(key, {
      ...list,
      items: (list.items as HomePost[]).map(item =>
        item.id === post.id
          ? { ...item, ...post, entryId: item.entryId, repostedBy: item.repostedBy }
          : item
      )
    });
}
function forgetPost(id: string) {
  for (const [key, list] of shownLists)
    shownLists.set(key, {
      ...list,
      items: (list.items as HomePost[]).filter(item => item.id !== id)
    });
}

const entryKey = (item: { id: string; entryId?: string }) => item.entryId || item.id;

/**
 * A cursor-paged list. Coming back to it (Back or Forward) shows it as it was, every page
 * loaded, with the page's scroll position restored by the shell. A list showing only its first
 * page refreshes when the window regains focus; a longer one stays put so the reader keeps their
 * place. Anything else loads it fresh.
 */
function usePaged<T extends { id: string; entryId?: string }>(
  load: (after?: string, signal?: AbortSignal) => Promise<HomePage<T>>,
  key: string,
  enabled = true
) {
  const returning = useNavigationType() === "POP";
  const [list, setList] = useState<{ key: string; items: T[]; next?: string; pages: number }>(
    () => {
      // Only a list on screen comes back; a hidden tab loads fresh when it is opened.
      const kept = returning && enabled ? shownLists.get(key) : undefined;
      return kept
        ? { key, items: kept.items as T[], next: kept.next, pages: kept.pages }
        : { key: "", items: [], pages: 0 };
    }
  );
  const restored = useRef(list.key),
    current = useRef(key),
    latest = useRef(load),
    loadingMore = useRef(false),
    pages = useRef(0);
  current.current = key;
  latest.current = load;
  const loaded = list.key === key;
  pages.current = loaded ? list.pages : 0;
  const [error, setError] = useState("");
  const refresh = useCallback(async (signal?: AbortSignal) => {
    const forKey = current.current;
    setError("");
    try {
      const page = await latest.current(undefined, signal);
      if (forKey === current.current)
        setList({ key: forKey, items: page.items, next: page.next, pages: 1 });
    } catch (cause) {
      if (!signal?.aborted && forKey === current.current) setError(errorText(cause));
    }
  }, []);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    if (restored.current !== key) {
      restored.current = "";
      void refresh(controller.signal);
    }
    let lastFocusAt = 0;
    const focus = () => {
      if (Date.now() - lastFocusAt < 15_000) return;
      lastFocusAt = Date.now();
      if (pages.current <= 1) void refresh();
    };
    window.addEventListener("focus", focus);
    return () => {
      controller.abort();
      window.removeEventListener("focus", focus);
    };
  }, [key, enabled, refresh]);
  useEffect(() => {
    if (enabled && loaded) remember(key, list.items, list.next, list.pages);
  }, [enabled, loaded, key, list]);
  const more = useAction();
  return {
    items: loaded ? list.items : [],
    next: loaded ? list.next : undefined,
    loading: enabled && !loaded && !error,
    error: error || more.error,
    setItems: (change: (items: T[]) => T[]) =>
      setList(state => ({ ...state, items: change(state.items) })),
    refresh: () => refresh(),
    loadMore: () => {
      if (!loaded || !list.next || loadingMore.current) return;
      const forKey = key,
        after = list.next;
      loadingMore.current = true;
      void more.run(async () => {
        try {
          const page = await latest.current(after);
          setList(state => {
            if (state.key !== forKey) return state;
            const shown = new Set(state.items.map(entryKey));
            return {
              ...state,
              items: [...state.items, ...page.items.filter(item => !shown.has(entryKey(item)))],
              next: page.next,
              pages: state.pages + 1
            };
          });
        } finally {
          loadingMore.current = false;
        }
      });
    },
    loadingMore: more.pending
  };
}
type Paged<T extends { id: string; entryId?: string }> = ReturnType<typeof usePaged<T>>;

/** Loads the next page as the reader nears the end of a list, as social feeds do. */
function MoreOnScroll<T extends { id: string; entryId?: string }>({ list }: { list: Paged<T> }) {
  const sentinel = useRef<HTMLDivElement>(null),
    loadMore = useRef(list.loadMore);
  loadMore.current = list.loadMore;
  const { next } = list,
    count = list.items.length;
  useEffect(() => {
    const element = sentinel.current;
    if (!element || !next) return;
    // Observing again after each page also catches a list still too short to scroll.
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) loadMore.current();
      },
      { rootMargin: "0px 0px 800px 0px" }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [next, count]);
  if (!next && !list.loadingMore) return null;
  return (
    <div ref={sentinel} className="alloy-home-more">
      {list.loadingMore && <LoadingIcon size={20} />}
    </div>
  );
}

function PostList({
  list,
  empty,
  keyOf = entryKey
}: {
  list: Paged<HomePost>;
  empty: string;
  keyOf?: (post: HomePost) => string;
}) {
  const update = (post: HomePost) =>
    list.setItems(current =>
      current.map(item =>
        item.id === post.id
          ? { ...item, ...post, entryId: item.entryId, repostedBy: item.repostedBy }
          : item
      )
    );
  const removed = (id: string) => list.setItems(current => current.filter(item => item.id !== id));
  return (
    <>
      <ErrorNotice
        error={list.error}
        retry={() => (list.items.length ? list.loadMore() : void list.refresh())}
      />
      {list.loading && <Loading label="Loading Posts…" />}
      {!list.loading && !list.error && !list.items.length && (
        <p className="alloy-muted alloy-home-empty">{empty}</p>
      )}
      <div className="alloy-home-list">
        {list.items.map(post => (
          <PostCard key={keyOf(post)} post={post} onChange={update} onRemoved={removed} />
        ))}
      </div>
      <MoreOnScroll list={list} />
    </>
  );
}

const activityText = (item: HomeActivity) =>
  item.kind === "follow"
    ? "followed you"
    : item.kind === "reply"
      ? "replied to your post"
      : item.kind === "repost"
        ? "reposted your post"
        : "liked your post";
const ActivityIcon = ({ kind }: { kind: HomeActivity["kind"] }) =>
  kind === "follow" ? (
    <UserPlus size={18} />
  ) : kind === "reply" ? (
    <ChatCircle size={18} />
  ) : kind === "repost" ? (
    <ArrowsClockwise size={18} />
  ) : (
    <Heart size={18} />
  );

function ActivityList({ onSeen }: { onSeen: () => void }) {
  const { data } = useApp();
  const list = usePaged(
    (after, signal) => homeApi.activity(after, signal),
    `activity:${data.session.profileId || ""}`
  );
  const marked = useRef(false);
  useEffect(() => {
    if (list.loading || list.error || marked.current) return;
    marked.current = true;
    void homeApi.seen().then(onSeen, () => undefined);
  }, [list.loading, list.error, onSeen]);
  return (
    <>
      <ErrorNotice
        error={list.error}
        retry={() => (list.items.length ? list.loadMore() : void list.refresh())}
      />
      {list.loading && <Loading label="Loading Activity…" />}
      {!list.loading && !list.error && !list.items.length && (
        <p className="alloy-muted alloy-home-empty">
          New followers, replies, reposts and likes show here.
        </p>
      )}
      <ul className="alloy-home-activity">
        {list.items.map(item => (
          <li key={item.id} className={item.unread ? "is-new" : undefined}>
            <ActivityIcon kind={item.kind} />
            <Link to={personPath(item.actor.id)} aria-hidden="true" tabIndex={-1}>
              <Avatar person={item.actor} small />
            </Link>
            <div>
              <p>
                <Link to={personPath(item.actor.id)}>{item.actor.name}</Link> {activityText(item)}
                {item.unread && <span className="alloy-home-new">New</span>}
              </p>
              {item.post && (
                <Link className="alloy-home-activity-post" to={postPath(item.post.rootId)}>
                  {item.post.text || "View post"}
                </Link>
              )}
            </div>
            <time dateTime={item.createdAt}>{timeAgo(item.createdAt)}</time>
          </li>
        ))}
      </ul>
      <MoreOnScroll list={list} />
    </>
  );
}

/** The feed, posts and profiles share one layout: the stream, with the rail beside it when there
 * is room. `top` spans both, as the feed's view tabs do. */
function HomeShell({
  top,
  className = "",
  children
}: {
  top?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`alloy-page alloy-home-shell${className ? ` ${className}` : ""}`}>
      {top}
      <div className="alloy-home-layout">
        <div className="alloy-home-stream">{children}</div>
        <HomeRightRail />
      </div>
    </div>
  );
}

/** Back to wherever the member came from, the feed as it was; a page opened directly goes to the
 * feed. */
function HomeBackBar() {
  const navigate = useNavigate(),
    location = useLocation();
  return (
    <div className="alloy-home-top alloy-home-backbar">
      <button
        type="button"
        className="alloy-home-back"
        onClick={() => (location.key !== "default" ? navigate(-1) : navigate(feedPath()))}
      >
        <ArrowLeft size={18} weight="bold" aria-hidden="true" /> Back
      </button>
    </div>
  );
}

const VIEWS = [
  { id: "for-you", label: "For You" },
  { id: "following", label: "Following" },
  { id: "activity", label: "Activity" },
  { id: "bookmarks", label: "Bookmarks" }
] as const;
type View = (typeof VIEWS)[number]["id"];
const MEMBER_VIEWS: string[] = ["following", "activity", "bookmarks"];

/** Pulse: For You and Following with tag filters and search, plus Activity and Bookmarks for
 * signed-in members. As the share screen (`share`), its composer opens with the share link's text
 * and url; Cancel or Post returns to the feed. */
export function HomeFeedPage({ share = false }: { share?: boolean }) {
  const { data } = useApp(),
    signedIn = !!data.session.profileId;
  // The page's own title names Pulse, so the shell's context bar does not repeat it.
  useAlloyBreadcrumbs([]);
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const shared = share ? shareDraft(shareValues(params)) : undefined;
  const leaveShare = () => navigate(feedPath(), { replace: true });
  const requested = params.get("tab") || "";
  const view = (signedIn && MEMBER_VIEWS.includes(requested) ? requested : "for-you") as View;
  const stream = view === "for-you" || view === "following";
  const tagParam = params.get("tag");
  const tag: HomeTag | undefined = isHomeTag(tagParam) ? tagParam : undefined;
  const q = params.get("q")?.trim().slice(0, 100) || undefined;
  const sortMode: "ranked" | "recent" = params.get("sort") === "recent" ? "recent" : "ranked";
  const noSlop = params.get("noSlop") === "1";
  const filter: FeedFilter = {
    tab: view === "following" ? "following" : "for-you",
    ...(sortMode === "recent" ? { sort: "recent" } : {}),
    ...(noSlop ? { noSlop: true } : {}),
    ...(tag ? { tag } : {}),
    ...(q ? { q } : {})
  };
  const viewer = data.session.profileId || "";
  const feed = usePaged(
    (after, signal) => homeApi.feed(filter, after, signal),
    `feed:${viewer}:${filter.tab}:${sortMode}:${noSlop ? "1" : "0"}:${tag || ""}:${q || ""}`,
    stream
  );
  const bookmarks = usePaged(
    (after, signal) => homeApi.bookmarks(after, signal),
    `bookmarks:${viewer}`,
    view === "bookmarks"
  );
  const [unread, setUnread] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    let lastReadAt = 0;
    const read = (force = false) => {
      if (!force && Date.now() - lastReadAt < 15_000) return;
      lastReadAt = Date.now();
      void homeApi
        .unread(controller.signal)
        .then(result => setUnread(result.unread))
        .catch(() => undefined);
    };
    const onFocus = () => read(false);
    read(true);
    window.addEventListener("focus", onFocus);
    return () => {
      controller.abort();
      window.removeEventListener("focus", onFocus);
    };
  }, [signedIn]);
  const seen = useCallback(() => setUnread(0), []);
  const change = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(patch))
      if (value) next.set(name, value);
      else next.delete(name);
    setParams(next, { replace: true });
  };
  const open = (id: View) =>
    change(
      id === "for-you"
        ? { tab: undefined }
        : id === "following"
          ? { tab: id }
          : { tab: id, tag: undefined, q: undefined }
    );
  // A new post joins the list it would appear in.
  const fits = (post: HomePost) =>
    !q &&
    (!tag ||
      post.tag === tag ||
      (tag === "code" && post.blocks.some(block => block.kind === "code")));
  const empty = q
    ? `No posts match "${q}".`
    : tag
      ? `No ${tagLabel(tag)} posts yet.`
      : view === "following"
        ? "Posts from people you follow show here."
        : "No devlogs yet. Post what you shipped today.";
  return (
    <HomeShell
      top={
        <>
          <header className="alloy-page-title alloy-home-head">
            <h1>Pulse</h1>
            {stream && (
              <div className={`alloy-home-head-tools${searchOpen || q ? " is-open" : ""}`}>
                {searchOpen || q ? (
                  <HomeSearch
                    className="alloy-home-head-search"
                    autoFocus={searchOpen && !q}
                    onDone={() => setSearchOpen(false)}
                  />
                ) : (
                  <button
                    type="button"
                    className="alloy-home-search-toggle"
                    aria-label="Search Pulse"
                    aria-expanded={false}
                    onClick={() => setSearchOpen(true)}
                  >
                    <MagnifyingGlass size={16} aria-hidden="true" />
                    <span>Search Pulse</span>
                  </button>
                )}
              </div>
            )}
          </header>
          {signedIn && (
            <div className="alloy-home-top alloy-home-tabs" role="tablist" aria-label="Pulse">
              {VIEWS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={view === item.id}
                  onClick={() => open(item.id)}
                >
                  {item.label}
                  {item.id === "activity" && unread > 0 && (
                    <>
                      <span className="alloy-home-dot" aria-hidden="true" />
                      <span className="sr-only">{unread > 99 ? "99+" : unread} new</span>
                    </>
                  )}
                </button>
              ))}
            </div>
          )}
        </>
      }
    >
      {stream && (
        <>
          {q && (
            <p className="alloy-home-searching">
              <span>
                Searching: <strong>{q}</strong>
              </span>
              <button
                type="button"
                aria-label="Clear Search"
                onClick={() => {
                  setSearchOpen(false);
                  change({ q: undefined });
                }}
              >
                <X size={14} weight="bold" />
              </button>
            </p>
          )}
          <Composer
            // Leaving the share screen for the feed starts a fresh, empty composer.
            key={share ? "share" : "home"}
            initialText={shared}
            autoFocus={share}
            collapsibleOnPhone={!share}
            onCancel={share ? leaveShare : undefined}
            onPosted={post => {
              if (fits(post)) feed.setItems(current => [post, ...current]);
              if (share) leaveShare();
            }}
          />
          <div className="alloy-home-filterbar">
            <div className="alloy-home-pills alloy-home-tag-pills" role="group" aria-label="Filter by tag">
              <button type="button" aria-pressed={!tag} onClick={() => change({ tag: undefined })}>
                All
              </button>
              {HOME_TAGS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  data-tag={item.id}
                  aria-pressed={tag === item.id}
                  onClick={() => change({ tag: tag === item.id ? undefined : item.id })}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="alloy-home-pills alloy-home-view-options" role="group" aria-label="Feed view options">
              {view === "for-you" && (
                <button
                  type="button"
                  aria-pressed={sortMode === "recent"}
                  onClick={() => change({ sort: sortMode === "recent" ? undefined : "recent" })}
                >
                  Latest
                </button>
              )}
              <button
                type="button"
                aria-pressed={noSlop}
                onClick={() => change({ noSlop: noSlop ? undefined : "1" })}
              >
                No AI Drops
              </button>
            </div>
          </div>
          <PostList list={feed} empty={empty} />
        </>
      )}
      {view === "activity" && <ActivityList onSeen={seen} />}
      {view === "bookmarks" && (
        <PostList list={bookmarks} empty="Posts you bookmark show here. Only you can see them." />
      )}
    </HomeShell>
  );
}

/** A post and its flat thread. Every reply shows in time order under the first post. */
export function HomeThreadPage() {
  const { postId = "" } = useParams();
  return <HomeThread key={postId} postId={postId} />;
}
type ThreadPage = Awaited<ReturnType<typeof homeApi.thread>>;
/** The thread's first page as it is now, followed by any replies the reader had already loaded
 * past it, so a refresh never takes back "Load More Replies". Replies run oldest first. */
function withLoadedReplies(current: ThreadPage | undefined, fresh: ThreadPage): ThreadPage {
  if (!current || !fresh.next) return fresh;
  const last = fresh.replies.at(-1);
  const later = current.replies.filter(
    reply =>
      !last ||
      reply.createdAt > last.createdAt ||
      (reply.createdAt === last.createdAt && reply.id > last.id)
  );
  return later.length
    ? { ...fresh, replies: [...fresh.replies, ...later], next: current.next }
    : fresh;
}
function HomeThread({ postId }: { postId: string }) {
  // Back sits at the top of the thread column, so omit the redundant Pulse context toolbar above it.
  useAlloyBreadcrumbs([]);
  const [thread, setThread] = useState<ThreadPage>();
  const [error, setError] = useState(""),
    [replyTo, setReplyTo] = useState<HomePost>();
  const more = useAction();
  const load = useCallback(
    async (signal?: AbortSignal) => {
      setError("");
      try {
        const fresh = await homeApi.thread(postId, undefined, signal);
        setThread(current => withLoadedReplies(current, fresh));
      } catch (cause) {
        if (!signal?.aborted) setError(errorText(cause));
      }
    },
    [postId]
  );
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    let lastFocusAt = 0;
    const focus = () => {
      if (Date.now() - lastFocusAt < 15_000) return;
      lastFocusAt = Date.now();
      void load();
    };
    window.addEventListener("focus", focus);
    return () => {
      controller.abort();
      window.removeEventListener("focus", focus);
    };
  }, [load]);
  const focusId = thread?.focusId,
    rootId = thread?.post.id;
  // Opening a thread counts its post as seen.
  useEffect(() => {
    if (rootId) countPostSeen(rootId);
  }, [rootId]);
  useEffect(() => {
    if (focusId && focusId !== rootId)
      document.getElementById(`post-${focusId}`)?.scrollIntoView({ block: "center" });
  }, [focusId, rootId]);
  useEffect(() => {
    if (replyTo)
      document.querySelector<HTMLTextAreaElement>(".alloy-home-reply-composer textarea")?.focus();
  }, [replyTo]);
  const root = thread && !("deleted" in thread.post) ? thread.post : undefined;
  const update = (post: HomePost) => {
    rememberPost(post);
    setThread(
      current =>
        current && {
          ...current,
          post: current.post.id === post.id ? post : current.post,
          replies: current.replies.map(item => (item.id === post.id ? post : item))
        }
    );
  };
  const removed = (id: string) => {
    forgetPost(id);
    setThread(
      current =>
        current &&
        (current.post.id === id
          ? { ...current, post: { id, deleted: true } }
          : { ...current, replies: current.replies.filter(item => item.id !== id) })
    );
  };
  return (
    <HomeShell className="alloy-home-shell-thread">
      <HomeBackBar />
      <ErrorNotice error={error} retry={() => void load()} />
      {!thread && !error && <Loading label="Loading Post…" />}
      {thread && (
        <>
          {root ? (
            <div id={`post-${root.id}`} className="alloy-home-list alloy-home-thread-root">
              <PostCard
                post={root}
                focused={thread.focusId === root.id}
                showThreadLink={false}
                openOnClick={false}
                onChange={update}
                onRemoved={removed}
                onReply={setReplyTo}
              />
            </div>
          ) : (
            <p className="alloy-home-deleted">This post was deleted.</p>
          )}
          {(root || replyTo) && (
            <div className="alloy-home-reply-composer">
              {replyTo && replyTo.id !== root?.id && (
                <p className="alloy-home-context">
                  Replying to @{replyTo.author.handle || replyTo.author.name}
                  {root && (
                    <button
                      type="button"
                      className="alloy-text-action"
                      onClick={() => setReplyTo(undefined)}
                    >
                      Reply to the post instead
                    </button>
                  )}
                </p>
              )}
              <Composer
                replyTo={(replyTo || root)!}
                onPosted={post => {
                  setReplyTo(undefined);
                  setThread(current => {
                    if (!current) return current;
                    const next = {
                      ...current,
                      post:
                        "deleted" in current.post
                          ? current.post
                          : { ...current.post, replyCount: current.post.replyCount + 1 },
                      replies: [...current.replies, post]
                    };
                    if (!("deleted" in next.post)) rememberPost(next.post);
                    return next;
                  });
                }}
              />
            </div>
          )}
          <h2 className="sr-only">Replies</h2>
          {!thread.replies.length && (
            <p className="alloy-muted alloy-home-empty">No replies yet.</p>
          )}
          <div className="alloy-home-list alloy-home-thread">
            {thread.replies.map(reply => (
              <div key={reply.id} id={`post-${reply.id}`}>
                <PostCard
                  post={reply}
                  focused={thread.focusId === reply.id}
                  openOnClick={false}
                  onChange={update}
                  onRemoved={removed}
                  onReply={setReplyTo}
                />
              </div>
            ))}
          </div>
          {thread.next && (
            <button
              type="button"
              className="alloy-secondary alloy-home-more-replies"
              aria-busy={more.pending}
              onClick={() =>
                more.pending
                  ? undefined
                  : void more.run(async () => {
                      const page = await homeApi.thread(postId, thread.next);
                      setThread(
                        current =>
                          current && {
                            ...current,
                            replies: [...current.replies, ...page.replies],
                            next: page.next
                          }
                      );
                    })
              }
            >
              {more.pending ? <LoadingIcon size={16} /> : "Load More Replies"}
            </button>
          )}
          <ErrorNotice error={more.error} />
        </>
      )}
    </HomeShell>
  );
}

/** A member's Alloy profile: follow counts, Follow, their Foundry profile, and their posts and
 * reposts. */
export function HomeProfilePage() {
  useAlloyBreadcrumbs([]);
  const { personId = "" } = useParams();
  const { data, account } = useApp(),
    signedIn = !!data.session.profileId;
  const location = useLocation();
  const [profile, setProfile] = useState<HomeProfile>(),
    [error, setError] = useState("");
  const posts = usePaged(
    (after, signal) => homeApi.personPosts(personId, after, signal),
    `person:${data.session.profileId || ""}:${personId}`
  );
  useEffect(() => {
    const controller = new AbortController();
    setProfile(undefined);
    setError("");
    homeApi
      .person(personId, controller.signal)
      .then(setProfile)
      .catch(cause => {
        if (!controller.signal.aborted) setError(errorText(cause));
      });
    return () => controller.abort();
  }, [personId]);
  // The follower count moves with the Follow button.
  const followed = (on: boolean) =>
    setProfile(current =>
      current && current.viewerFollows !== on
        ? {
            ...current,
            viewerFollows: on,
            followers: Math.max(0, current.followers + (on ? 1 : -1))
          }
        : current
    );
  const digestSubscribed = (on: boolean) =>
    setProfile(current =>
      current && !!current.viewerDevlogSubscribed !== on
        ? { ...current, viewerDevlogSubscribed: on }
        : current
    );
  return (
    <HomeShell>
      <HomeBackBar />
      <ErrorNotice error={error} />
      {!profile && !error && <Loading label="Loading Profile…" />}
      {profile && (
        <header className="alloy-home-profile">
          <Avatar person={profile.person} initials />
          <div className="alloy-home-profile-copy">
            <h1>
              <span>{profile.person.name}</span>
              {profile.person.prooflineEarned && (
                <ProoflineBadge size="small" iconSize={20} />
              )}
            </h1>
            {profile.person.handle && <p className="alloy-muted">@{profile.person.handle}</p>}
            {profile.person.headline && <p>{profile.person.headline}</p>}
            <p className="alloy-home-counts">
              <span>
                <strong>{profile.followers.toLocaleString()}</strong>{" "}
                {profile.followers === 1 ? "Follower" : "Followers"}
              </span>
              <span>
                <strong>{profile.following.toLocaleString()}</strong> Following
              </span>
            </p>
          </div>
          <div className="alloy-home-profile-actions">
            <Link
              className="alloy-secondary alloy-home-profile-link"
              to={`/people/${encodeURIComponent(profile.person.id)}`}
            >
              Foundry Profile
            </Link>
            {!profile.self &&
              (signedIn ? (
                <>
                  {account?.emailVerified !== false && (
                    <DevlogDigestButton
                      creatorId={profile.person.id}
                      name={profile.person.name}
                      subscribed={!!profile.viewerDevlogSubscribed}
                      onSubscribed={digestSubscribed}
                    />
                  )}
                  <FollowButton
                    personId={profile.person.id}
                    name={profile.person.name}
                    following={profile.viewerFollows}
                    onFollow={followed}
                  />
                </>
              ) : (
                <Link
                  className="alloy-home-follow"
                  to={authenticationPath("/sign-in", "alloy", location.pathname)}
                >
                  Sign In to Follow
                </Link>
              ))}
          </div>
        </header>
      )}
      {profile && (
        <>
          <h2 className="sr-only">Posts</h2>
          <PostList list={posts} empty="No posts yet." />
        </>
      )}
    </HomeShell>
  );
}

/** The public Home routes, shared by the full Alloy shell and the public frame. */
export function HomeRoutes() {
  return (
    <Routes>
      <Route index element={<HomeFeedPage />} />
      <Route path="pulse" element={<HomeFeedPage />} />
      <Route path="home" element={<HomeFeedPage />} />
      <Route path="share" element={<HomeFeedPage share />} />
      <Route path="posts/:postId" element={<HomeThreadPage />} />
      <Route path="people/:personId" element={<HomeProfilePage />} />
    </Routes>
  );
}

/** Home for signed-out visitors and for members without Alloy access, in Alloy's look. */
export function AlloyPublicHome({
  signedIn,
  verifyRequired = false
}: {
  signedIn: boolean;
  verifyRequired?: boolean;
}) {
  const location = useLocation();
  // This frame stands in for the Alloy shell, whose scroll restore it would otherwise miss. The
  // page itself scrolls here, so Back returns to the reader's place on the window.
  usePageScroll();
  return (
    <div className="alloy-app alloy-public-home" data-surface="alloy">
      <RootFlag name="alloySurface" />
      <FamilyBar
        app="alloy"
        home={alloyPath("/alloy")}
        className="alloy-public-head"
        actions={
          verifyRequired ? (
            <Link
              className="family-bar-signup"
              to={authenticationPath("/verify-email", "alloy", location.pathname + location.search)}
            >
              Verify Email
            </Link>
          ) : signedIn ? (
            <Link className="family-bar-signin" to={alloyPath("/alloy/dashboard")}>
              Dashboard
            </Link>
          ) : (
            <>
              <Link
                className="family-bar-signin"
                to={authenticationPath("/sign-in", "alloy", location.pathname + location.search)}
              >
                Sign In
              </Link>
              <Link
                className="family-bar-signup"
                to={authenticationPath("/register", "alloy", location.pathname + location.search)}
              >
                Sign Up
              </Link>
            </>
          )
        }
      />
      <main id="alloy-main" className="alloy-main alloy-public-main" tabIndex={-1}>
        <HomeRoutes />
      </main>
    </div>
  );
}
