import { useEffect, useState } from "react";
import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  ArrowUpRight,
  CaretDown,
  ChatCircle,
  House,
  MagnifyingGlass,
  Plus,
  UsersThree,
  Waveform,
  UserCircle,
  Bell,
  SignOut,
} from "@phosphor-icons/react";
import { useApp, usePerson } from "../app/state";
import { authClient } from "../services/api";
import {
  useAction,
  useAlloy,
  useAlloyUnread,
  notificationPreferenceKey,
} from "./state";
import {
  Avatar,
  Empty,
  ErrorNotice,
  Loading,
  Modal,
  PageTitle,
  ConversationCard,
} from "./ui";
import {
  Conversations,
  ConversationScreen,
  NewConversation,
} from "./Conversation";
import { Communities, CommunityScreen, InviteScreen } from "./Communities";
import { SearchScreen } from "./Search";
import { alloyApi } from "./api";
import "./alloy.css";

export { useAlloyUnread, AlloyUnreadBridge } from "./state";
export function AlloyApp() {
  const { appLoading, loadError, refresh, mfaChallenge } = useApp();
  const person = usePerson(),
    location = useLocation();
  if (appLoading)
    return (
      <div className="alloy-app alloy-gate">
        <ErrorNotice error={loadError} retry={() => void refresh()} />
        <Loading label="Opening Alloy…" />
      </div>
    );
  if (!person || mfaChallenge)
    return (
      <div className="alloy-app alloy-gate">
        <Link className="alloy-wordmark" to="/alloy">
          Alloy<span>by Foundry</span>
        </Link>
        <Empty
          title={
            mfaChallenge
              ? "Complete your sign-in"
              : "A place to make things together"
          }
        >
          <p>Use your Foundry account to open Alloy.</p>
          <Link
            className="alloy-primary"
            to={
              mfaChallenge
                ? "/sign-in/mfa"
                : `/sign-in?next=${encodeURIComponent(location.pathname + location.search)}`
            }
          >
            Continue to Foundry sign-in <ArrowUpRight size={18} />
          </Link>
        </Empty>
      </div>
    );
  return <Shell key={person.id} />;
}
function Shell() {
  const { home, error, refresh } = useAlloy(),
    person = usePerson()!,
    unread = useAlloyUnread();
  const [newConversation, setNewConversation] = useState(false),
    [account, setAccount] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate(),
    location = useLocation();
  const current = home?.conversations.find(
    (c) => location.pathname === `/alloy/messages/${c.id}`,
  );
  useEffect(() => {
    document.title = current ? `${current.subject} · Alloy` : "Alloy · Foundry";
  }, [current?.subject, location.pathname]);
  const community = home?.communities.find(
    (c) =>
      location.pathname === `/alloy/communities/${c.id}` ||
      current?.communityId === c.id,
  );
  return (
    <div className="alloy-app">
      <a className="alloy-skip" href="#alloy-main">
        Skip to content
      </a>
      <header className="alloy-header">
        <Link className="alloy-wordmark" to="/alloy">
          <img src="/media/foundry-mark.webp" alt="" />
          Alloy
        </Link>
        <label className="alloy-context">
          <span className="alloy-sr">Switch space</span>
          <select
            value={
              current
                ? `conversation:${current.id}`
                : community
                  ? `community:${community.id}`
                  : "home"
            }
            onChange={(e) => {
              const [kind, id] = e.target.value.split(":");
              navigate(
                kind === "conversation"
                  ? `/alloy/messages/${id}`
                  : kind === "community"
                    ? `/alloy/communities/${id}`
                    : "/alloy",
              );
            }}
          >
            <option value="home">Your space</option>
            {home?.communities
              .filter((c) => c.joined !== false)
              .map((c) => (
                <option key={c.id} value={`community:${c.id}`}>
                  {c.name}
                </option>
              ))}
            {home?.conversations.map((c) => (
              <option key={c.id} value={`conversation:${c.id}`}>
                {c.subject}
              </option>
            ))}
          </select>
          <CaretDown size={17} />
        </label>
        <form
          className="alloy-header-search"
          onSubmit={(e) => {
            e.preventDefault();
            if (query.trim())
              navigate(`/alloy/search?q=${encodeURIComponent(query.trim())}`);
          }}
        >
          <MagnifyingGlass size={20} />
          <input
            aria-label="Search Alloy"
            placeholder="Search conversations, work, people…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </form>
        <div className="alloy-header-people">
          {current?.participantIds.slice(0, 3).map((id) => (
            <Avatar
              small
              key={id}
              person={home?.profiles?.find((p) => p.id === id)}
            />
          ))}
          <button
            className="alloy-icon"
            onClick={() => setNewConversation(true)}
            aria-label="Start a conversation"
          >
            <Plus size={21} />
          </button>
        </div>
        <Link
          className="alloy-foundry-link"
          to="/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Foundry <ArrowUpRight size={15} />
        </Link>
      </header>
      <ErrorNotice error={error} retry={() => void refresh()} />
      <main id="alloy-main" className="alloy-main">
        <Routes>
          <Route index element={<HomeScreen />} />
          <Route path="messages" element={<Conversations />} />
          <Route
            path="messages/:conversationId"
            element={<ConversationScreen />}
          />
          <Route path="communities" element={<Communities />} />
          <Route
            path="communities/:communityId"
            element={<CommunityScreen />}
          />
          <Route path="invites/:inviteId" element={<InviteScreen />} />
          <Route path="live" element={<LiveScreen />} />
          <Route path="search" element={<SearchScreen />} />
          <Route
            path="*"
            element={
              <Empty title="This space could not be found">
                <Link to="/alloy">Back to your space</Link>
              </Empty>
            }
          />
        </Routes>
      </main>
      <nav className="alloy-dock" aria-label="Alloy">
        <NavLink to="/alloy" end>
          <House size={24} />
          <span>Home</span>
        </NavLink>
        <NavLink to="/alloy/messages">
          <ChatCircle size={24} />
          {unread > 0 && (
            <b className="alloy-dock-badge">{unread > 99 ? "99+" : unread}</b>
          )}
          <span>Messages</span>
        </NavLink>
        <NavLink to="/alloy/communities">
          <UsersThree size={24} />
          <span>Communities</span>
        </NavLink>
        {home?.capabilities?.calls && (
          <NavLink to="/alloy/live">
            <Waveform size={24} />
            <span>Live</span>
          </NavLink>
        )}
        <NavLink to="/alloy/search">
          <MagnifyingGlass size={24} />
          <span>Search</span>
        </NavLink>
        <button
          onClick={() => setAccount(true)}
          aria-label="Your Alloy account"
        >
          <Avatar small person={person} />
        </button>
      </nav>
      {newConversation && (
        <NewConversation close={() => setNewConversation(false)} />
      )}
      {account && <AccountPanel close={() => setAccount(false)} />}
    </div>
  );
}
function HomeScreen() {
  const { home, loading, refresh } = useAlloy();
  const person = usePerson()!;
  const action = useAction(refresh);
  const communities =
    home?.communities.filter((community) => community.joined !== false) || [];
  if (loading) return <Loading />;
  return (
    <div className="alloy-page">
      <PageTitle
        eyebrow="YOUR SPACE"
        title={`Good to see you, ${person.name.split(" ")[0]}.`}
      >
        <Link className="alloy-primary" to="/alloy/messages">
          <ChatCircle size={18} /> Open messages
        </Link>
      </PageTitle>
      <p className="alloy-lede">
        Your people, your conversations, and the work you’re making together.
      </p>
      <ErrorNotice error={action.error} />
      <section className="alloy-section">
        <div className="alloy-section-title">
          <h2>Needs your attention</h2>
          <span>
            {(home?.requests.length || 0) +
              (home?.invites?.length || 0) +
              (home?.conversationRequests?.length || 0)}{" "}
            items
          </span>
        </div>
        {!home?.requests.length &&
        !home?.invites?.length &&
        !home?.conversationRequests?.length &&
        !home?.conversations.some((c) => c.requestState === "pending") ? (
          <div className="alloy-quiet">
            <Bell size={23} />
            <div>
              <h3>You’re all caught up</h3>
              <p>
                Conversation requests, invitations, and reviews appear here.
              </p>
            </div>
          </div>
        ) : (
          <div className="alloy-card-grid">
            {home?.conversationRequests?.map((item) => (
              <div className="alloy-panel" key={item.id}>
                <span className="alloy-eyebrow">GROUP INVITATION</span>
                <h3>{item.subject}</h3>
                <div className="alloy-actions">
                  <button
                    className="alloy-primary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() =>
                        alloyApi.conversationAction(item.id, "accept"),
                      )
                    }
                  >
                    Accept
                  </button>
                  <button
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() =>
                        alloyApi.conversationAction(item.id, "decline"),
                      )
                    }
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
            {home?.conversations
              .filter(
                (c) =>
                  c.requestState === "pending" && c.requestBy !== person.id,
              )
              .map((c) => (
                <ConversationCard key={c.id} conversation={c} />
              ))}
            {home?.invites?.map((invite) => (
              <Link
                key={invite.id}
                className="alloy-panel"
                to={`/alloy/invites/${invite.id}`}
              >
                <span className="alloy-eyebrow">INVITATION</span>
                <h3>{invite.communityName || "Community invitation"}</h3>
                <span>
                  Review invitation <ArrowUpRight size={15} />
                </span>
              </Link>
            ))}
            {home?.requests.map((item) => (
              <Link
                className="alloy-panel"
                key={item.id}
                to={`/alloy/messages/${item.conversationId}`}
              >
                <span className="alloy-eyebrow">
                  {item.kind === "review" ? "REVIEW REQUEST" : "HELP WANTED"}
                </span>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
                <span>{item.state}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
      <section className="alloy-section">
        <div className="alloy-section-title">
          <h2>Pick up the conversation</h2>
          <Link to="/alloy/messages">
            All messages <ArrowUpRight size={15} />
          </Link>
        </div>
        {home?.conversations.length ? (
          <div className="alloy-card-grid">
            {home.conversations.slice(0, 6).map((c) => (
              <ConversationCard key={c.id} conversation={c} />
            ))}
          </div>
        ) : (
          <Empty title="Start with a conversation">
            <p>
              Talk one to one, bring a group together, or create a community for
              your work.
            </p>
            <Link className="alloy-secondary" to="/alloy/messages">
              Start a conversation
            </Link>
          </Empty>
        )}
      </section>
      <section className="alloy-section">
        <div className="alloy-section-title">
          <h2>Your communities</h2>
          <Link to="/alloy/communities">
            Explore your spaces <ArrowUpRight size={15} />
          </Link>
        </div>
        {communities.length ? (
          <div className="alloy-card-grid">
            {communities.map((c) => (
              <Link
                className="alloy-panel"
                to={`/alloy/communities/${c.id}`}
                key={c.id}
              >
                <UsersThree size={26} />
                <h3>{c.name}</h3>
                <p>{c.description}</p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="alloy-quiet">
            <UsersThree size={26} />
            <div>
              <h3>Give your people a place to gather</h3>
              <p>
                Create a community for a team, project, studio, or shared
                interest.
              </p>
              <Link to="/alloy/communities">
                Create a community <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
function LiveScreen() {
  const { home, loading } = useAlloy();
  if (loading) return <Loading />;
  return (
    <div className="alloy-page">
      <PageTitle eyebrow="LIVE" title="Make room for a conversation." />
      <p className="alloy-lede">
        Voice, video, and screen sharing are not available yet. Your
        conversations and shared work are ready to use.
      </p>
      {home?.conversations.length ? (
        <div className="alloy-card-grid">
          {home.conversations.map((c) => (
            <ConversationCard key={c.id} conversation={c} />
          ))}
        </div>
      ) : (
        <Empty title="Your rooms will appear here">
          <Link to="/alloy/messages">Start a conversation</Link>
        </Empty>
      )}
    </div>
  );
}
function AccountPanel({ close }: { close: () => void }) {
  const person = usePerson()!,
    { refresh } = useAlloy(),
    navigate = useNavigate();
  const action = useAction();
  const [enabled, setEnabled] = useState(() => {
    try {
      return (
        localStorage.getItem(notificationPreferenceKey(person.id)) === "enabled"
      );
    } catch {
      return false;
    }
  });
  const [permission, setPermission] = useState(
    typeof Notification === "undefined" || !navigator.locks
      ? "unsupported"
      : Notification.permission,
  );
  return (
    <Modal title="Your Alloy account" close={close}>
      <div className="alloy-account">
        <Avatar person={person} />
        <div>
          <h3>{person.name}</h3>
          <p>@{person.handle}</p>
        </div>
      </div>
      <ErrorNotice error={action.error} />
      <div className="alloy-stack">
        <Link
          className="alloy-secondary"
          to="/workspace/settings"
          onClick={close}
        >
          <UserCircle size={18} /> Foundry profile and settings
        </Link>
        {permission !== "unsupported" &&
          permission !== "denied" &&
          !enabled && (
            <button
              className="alloy-secondary"
              onClick={() =>
                void action.run(async () => {
                  const result = await Notification.requestPermission();
                  setPermission(result);
                  if (result === "granted") {
                    localStorage.setItem(
                      notificationPreferenceKey(person.id),
                      "enabled",
                    );
                    setEnabled(true);
                  }
                })
              }
            >
              <Bell size={18} /> Enable browser notifications
            </button>
          )}
        {permission === "denied" && (
          <p className="alloy-muted">
            Browser notifications are blocked. Change your browser’s site
            permission to enable them.
          </p>
        )}
        {permission === "granted" && enabled && (
          <button
            className="alloy-secondary"
            onClick={() =>
              void action.run(async () => {
                localStorage.removeItem(notificationPreferenceKey(person.id));
                setEnabled(false);
              })
            }
          >
            <Bell size={18} /> Disable browser notifications
          </button>
        )}
        <button
          className="alloy-secondary"
          onClick={() =>
            void action.run(async () => {
              await authClient.logout();
              await refresh();
              close();
              navigate("/alloy");
            })
          }
          disabled={action.pending}
        >
          <SignOut size={18} /> Sign out
        </button>
      </div>
    </Modal>
  );
}
