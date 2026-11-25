import { useCallback, useEffect, useRef, useState } from "react";
import { Route, Routes, useLocation, useParams, useSearchParams } from "react-router-dom";
import { ArrowsClockwise, ChatCircle, Heart, UserPlus } from "@phosphor-icons/react";
import { Link } from "../components/ApplicationNavigation";
import { useApp } from "../app/state";
import { RootFlag } from "../app/rootFlags";
import { alloyPath } from "../domain/origins";
import { authenticationPath } from "../domain/application";
import { Avatar, ErrorNotice, Loading } from "./ui";
import { errorText, useAction } from "./state";
import {
  homeApi,
  type HomeActivity,
  type HomePage,
  type HomePost,
  type HomeProfile
} from "./homeApi";
import { Composer, PostCard, personPath, postPath, timeAgo } from "./HomePosts";
import "./home-feed.css";

/** Home, a thread and an Alloy profile are public: they open without an account or Alloy access. */
export function isHomePath(pathname: string) {
  const path = pathname.replace(/^\/alloy(?=\/|$)/, "").replace(/\/+$/, "") || "/";
  return (
    path === "/" ||
    path === "/home" ||
    /^\/posts\/[^/]+$/.test(path) ||
    /^\/people\/[^/]+$/.test(path)
  );
}

/** A cursor-paged list that refreshes its first page when the window regains focus. */
function usePaged<T>(
  load: (after?: string, signal?: AbortSignal) => Promise<HomePage<T>>,
  key: string,
  enabled = true
) {
  const [items, setItems] = useState<T[]>([]),
    [next, setNext] = useState<string>(),
    [loading, setLoading] = useState(enabled),
    [error, setError] = useState("");
  const latest = useRef(load);
  latest.current = load;
  const refresh = useCallback(async (signal?: AbortSignal) => {
    setError("");
    try {
      const page = await latest.current(undefined, signal);
      setItems(page.items);
      setNext(page.next);
    } catch (cause) {
      if (!signal?.aborted) setError(errorText(cause));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    setLoading(true);
    void refresh(controller.signal);
    const focus = () => void refresh();
    window.addEventListener("focus", focus);
    return () => {
      controller.abort();
      window.removeEventListener("focus", focus);
    };
  }, [key, enabled, refresh]);
  const more = useAction();
  return {
    items,
    setItems,
    next,
    loading,
    error: error || more.error,
    refresh: () => refresh(),
    loadMore: () =>
      void more.run(async () => {
        if (!next) return;
        const page = await latest.current(next);
        const id = (item: T) => {
          const row = item as { entryId?: string; id?: string };
          return row.entryId || row.id;
        };
        setItems(current => {
          const shown = new Set(current.map(id));
          return [...current, ...page.items.filter(item => !shown.has(id(item)))];
        });
        setNext(page.next);
      }),
    loadingMore: more.pending
  };
}

function PostList({
  list,
  empty,
  keyOf = post => post.entryId || post.id
}: {
  list: ReturnType<typeof usePaged<HomePost>>;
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
      <ErrorNotice error={list.error} retry={() => void list.refresh()} />
      {list.loading && !list.items.length && <Loading label="Loading Posts…" />}
      {!list.loading && !list.error && !list.items.length && (
        <p className="alloy-muted alloy-home-empty">{empty}</p>
      )}
      <div className="alloy-home-list">
        {list.items.map(post => (
          <PostCard key={keyOf(post)} post={post} onChange={update} onRemoved={removed} />
        ))}
      </div>
      {list.next && (
        <button
          type="button"
          className="alloy-secondary alloy-home-more"
          disabled={list.loadingMore}
          onClick={list.loadMore}
        >
          Load More
        </button>
      )}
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
  const list = usePaged((after, signal) => homeApi.activity(after, signal), "activity");
  const marked = useRef(false);
  useEffect(() => {
    if (list.loading || list.error || marked.current) return;
    marked.current = true;
    void homeApi.seen().then(onSeen, () => undefined);
  }, [list.loading, list.error, onSeen]);
  return (
    <>
      <ErrorNotice error={list.error} retry={() => void list.refresh()} />
      {list.loading && !list.items.length && <Loading label="Loading Activity…" />}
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
      {list.next && (
        <button
          type="button"
          className="alloy-secondary alloy-home-more"
          disabled={list.loadingMore}
          onClick={list.loadMore}
        >
          Load More
        </button>
      )}
    </>
  );
}

/** Alloy Home: the feed, plus Activity and Bookmarks tabs for signed-in members. */
export function HomeFeedPage() {
  const { data } = useApp(),
    signedIn = !!data.session.profileId;
  const [params, setParams] = useSearchParams();
  const tab =
    signedIn && ["activity", "bookmarks"].includes(params.get("tab") || "")
      ? params.get("tab")!
      : "feed";
  const feed = usePaged(
    (after, signal) => homeApi.feed(after, signal),
    `feed:${data.session.profileId || ""}`,
    tab === "feed"
  );
  const bookmarks = usePaged(
    (after, signal) => homeApi.bookmarks(after, signal),
    "bookmarks",
    tab === "bookmarks"
  );
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    const read = () =>
      void homeApi
        .unread(controller.signal)
        .then(result => setUnread(result.unread))
        .catch(() => undefined);
    read();
    window.addEventListener("focus", read);
    return () => {
      controller.abort();
      window.removeEventListener("focus", read);
    };
  }, [signedIn]);
  const seen = useCallback(() => setUnread(0), []);
  const tabs = [
    { id: "feed", label: "Feed" },
    { id: "activity", label: "Activity" },
    { id: "bookmarks", label: "Bookmarks" }
  ];
  return (
    <div className="alloy-page alloy-home-feed">
      <div className="alloy-home-top">
        <header className="alloy-home-feed-head">
          <h1>Home</h1>
        </header>
        {signedIn && (
          <div className="alloy-home-tabs" role="tablist" aria-label="Home">
            {tabs.map(item => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() =>
                  setParams(item.id === "feed" ? {} : { tab: item.id }, { replace: true })
                }
              >
                {item.label}
                {item.id === "activity" && unread > 0 && (
                  <span className="alloy-count" aria-label={`${unread} new`}>
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
      {tab === "feed" && (
        <>
          <Composer onPosted={post => feed.setItems(current => [post, ...current])} />
          <PostList list={feed} empty="No posts yet. Be the first to share what you are making." />
        </>
      )}
      {tab === "activity" && <ActivityList onSeen={seen} />}
      {tab === "bookmarks" && (
        <PostList list={bookmarks} empty="Posts you bookmark show here. Only you can see them." />
      )}
    </div>
  );
}

/** A post and its flat thread. Every reply shows in time order under the first post. */
export function HomeThreadPage() {
  const { postId = "" } = useParams();
  return <HomeThread key={postId} postId={postId} />;
}
function HomeThread({ postId }: { postId: string }) {
  const [thread, setThread] = useState<Awaited<ReturnType<typeof homeApi.thread>>>();
  const [error, setError] = useState(""),
    [replyTo, setReplyTo] = useState<HomePost>();
  const more = useAction();
  const load = useCallback(
    async (signal?: AbortSignal) => {
      setError("");
      try {
        setThread(await homeApi.thread(postId, undefined, signal));
      } catch (cause) {
        if (!signal?.aborted) setError(errorText(cause));
      }
    },
    [postId]
  );
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    const focus = () => void load();
    window.addEventListener("focus", focus);
    return () => {
      controller.abort();
      window.removeEventListener("focus", focus);
    };
  }, [load]);
  const focusId = thread?.focusId,
    rootId = thread?.post.id;
  useEffect(() => {
    if (focusId && focusId !== rootId)
      document.getElementById(`post-${focusId}`)?.scrollIntoView({ block: "center" });
  }, [focusId, rootId]);
  useEffect(() => {
    if (replyTo)
      document.querySelector<HTMLTextAreaElement>(".alloy-home-reply-composer textarea")?.focus();
  }, [replyTo]);
  const root = thread && !("deleted" in thread.post) ? thread.post : undefined;
  const update = (post: HomePost) =>
    setThread(
      current =>
        current && {
          ...current,
          post: current.post.id === post.id ? post : current.post,
          replies: current.replies.map(item => (item.id === post.id ? post : item))
        }
    );
  const removed = (id: string) =>
    setThread(
      current =>
        current &&
        (current.post.id === id
          ? { ...current, post: { id, deleted: true } }
          : { ...current, replies: current.replies.filter(item => item.id !== id) })
    );
  return (
    <div className="alloy-page alloy-home-feed">
      <header className="alloy-home-feed-head">
        <Link to={alloyPath("/alloy")}>Home</Link>
        <h1>{thread?.post && "replyToId" in thread.post ? "Reply" : "Post"}</h1>
      </header>
      <ErrorNotice error={error} retry={() => void load()} />
      {!thread && !error && <Loading label="Loading Post…" />}
      {thread && (
        <>
          {root ? (
            <div id={`post-${root.id}`} className="alloy-home-list">
              <PostCard
                post={root}
                focused={thread.focusId === root.id}
                showThreadLink={false}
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
                  setThread(
                    current =>
                      current && {
                        ...current,
                        post:
                          "deleted" in current.post
                            ? current.post
                            : { ...current.post, replyCount: current.post.replyCount + 1 },
                        replies: [...current.replies, post]
                      }
                  );
                }}
              />
            </div>
          )}
          <h2 className="alloy-home-replies-title">Replies</h2>
          {!thread.replies.length && (
            <p className="alloy-muted alloy-home-empty">No replies yet.</p>
          )}
          <div className="alloy-home-list alloy-home-thread">
            {thread.replies.map(reply => (
              <div key={reply.id} id={`post-${reply.id}`}>
                <PostCard
                  post={reply}
                  focused={thread.focusId === reply.id}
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
              className="alloy-secondary alloy-home-more"
              disabled={more.pending}
              onClick={() =>
                void more.run(async () => {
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
              Load More Replies
            </button>
          )}
          <ErrorNotice error={more.error} />
        </>
      )}
    </div>
  );
}

/** A member's Alloy profile: follow counts, Follow, and their posts and reposts. */
export function HomeProfilePage() {
  const { personId = "" } = useParams();
  const { data } = useApp(),
    signedIn = !!data.session.profileId;
  const location = useLocation();
  const [profile, setProfile] = useState<HomeProfile>(),
    [error, setError] = useState("");
  const follow = useAction();
  const posts = usePaged(
    (after, signal) => homeApi.personPosts(personId, after, signal),
    `person:${personId}`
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
  return (
    <div className="alloy-page alloy-home-feed">
      <ErrorNotice error={error} />
      {!profile && !error && <Loading label="Loading Profile…" />}
      {profile && (
        <header className="alloy-home-profile">
          <Avatar person={profile.person} />
          <div className="alloy-home-profile-copy">
            <h1>{profile.person.name}</h1>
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
            <Link
              className="alloy-text-action"
              to={`/people/${encodeURIComponent(profile.person.id)}`}
            >
              Foundry Profile
            </Link>
          </div>
          {!profile.self &&
            (signedIn ? (
              <button
                type="button"
                className={profile.viewerFollows ? "alloy-secondary" : "alloy-primary"}
                disabled={follow.pending}
                onClick={() =>
                  void follow.run(async () => {
                    const on = !profile.viewerFollows;
                    await homeApi.follow(profile.person.id, on);
                    setProfile({
                      ...profile,
                      viewerFollows: on,
                      followers: profile.followers + (on ? 1 : -1)
                    });
                  })
                }
              >
                {profile.viewerFollows ? "Following" : "Follow"}
              </button>
            ) : (
              <Link
                className="alloy-primary"
                to={authenticationPath("/sign-in", "alloy", location.pathname)}
              >
                Sign In to Follow
              </Link>
            ))}
        </header>
      )}
      <ErrorNotice error={follow.error} />
      {profile && (
        <>
          <h2 className="alloy-home-replies-title">Posts</h2>
          <PostList list={posts} empty="No posts yet." />
        </>
      )}
    </div>
  );
}

/** The public Home routes, shared by the full Alloy shell and the public frame. */
export function HomeRoutes() {
  return (
    <Routes>
      <Route index element={<HomeFeedPage />} />
      <Route path="home" element={<HomeFeedPage />} />
      <Route path="posts/:postId" element={<HomeThreadPage />} />
      <Route path="people/:personId" element={<HomeProfilePage />} />
    </Routes>
  );
}

/** Home for signed-out visitors and for members without Alloy access, in Alloy's look. */
export function AlloyPublicHome({ signedIn }: { signedIn: boolean }) {
  const location = useLocation();
  return (
    <div className="alloy-app alloy-public-home">
      <RootFlag name="alloySurface" />
      <header className="alloy-public-head">
        <Link className="alloy-wordmark" to={alloyPath("/alloy")}>
          <img src="/media/alloy-mark.svg?v=copper" alt="" width={28} height={28} />
          Alloy<span>by Foundry</span>
        </Link>
        {signedIn ? (
          <Link className="alloy-secondary" to={alloyPath("/alloy/dashboard")}>
            Dashboard
          </Link>
        ) : (
          <Link
            className="alloy-primary"
            to={authenticationPath("/sign-in", "alloy", location.pathname + location.search)}
          >
            Sign In
          </Link>
        )}
      </header>
      <main id="alloy-main" className="alloy-main alloy-public-main" tabIndex={-1}>
        <HomeRoutes />
      </main>
    </div>
  );
}
