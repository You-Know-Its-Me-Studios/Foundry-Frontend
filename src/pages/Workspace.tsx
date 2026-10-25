import { isDemoMode } from "../services/api";
import {
  WorkingWindowFields,
  profileWorkingWindow,
} from "../components/LiveControls";
import { utcWindow } from "../domain/working-time";
import { Freshness } from "../components/CollaborationUtilities";
import { SavedSearchList } from "../components/SavedSearches";
import {
  DisciplineSelect,
  WeeklyEditor,
} from "../components/CollaborationFields";
import { weeklyOf } from "../domain/collaboration";
import { uiLabel, enumLabel } from "../domain/labels";
import { controlLabel } from "../components/ui";
import {
  categoryOptions,
  MultiSelect,
  OpennessEditor,
  ProfessionalEditor,
} from "../components/ProfileFeatures";
import { categoryLabels } from "../domain/labels";
import type { ProjectCategory } from "../domain/labels";
import { useEffect, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  ChatCircle,
  CheckCircle,
  PaperPlaneTilt,
  Plus,
} from "@phosphor-icons/react";
import { useApp, usePerson, useTask } from "../app/state";
import type { Profile } from "../domain/models";
import { COMPENSATION_KINDS, DISCIPLINES } from "../domain/validation";
import {
  Avatar,
  Badge,
  DateLabel,
  Empty,
  ErrorBox,
  Field,
  MediaLink,
  PageHead,
  Pending,
  PersonCard,
  ProjectCard,
  Unavailable,
  UploadField,
} from "../components/ui";
export function Dashboard() {
  const { data } = useApp();
  const person = usePerson()!;
  const owned = data.projects.filter((p) => p.ownerId === person.id);
  const joined = data.projects.filter(
    (p) =>
      p.ownerId !== person.id &&
      data.memberships.some(
        (m) => m.projectId === p.id && m.profileId === person.id,
      ),
  );
  const incoming = data.applications.filter(
    (a) =>
      a.applicantId !== person.id &&
      ["submitted", "shortlisted"].includes(a.status),
  );
  const outgoing = data.applications.filter(
    (a) =>
      a.applicantId === person.id &&
      !["declined", "withdrawn"].includes(a.status),
  );
  const offers = data.offers.filter(
    (o) => o.recipientId === person.id && o.status === "pending",
  );
  const invitations = data.invitations.filter(
    (i) => i.recipientId === person.id && i.status === "pending",
  );
  const notifications = data.notifications.filter((n) => !n.read).slice(0, 4);
  return (
    <>
      <PageHead
        eyebrow="YOUR WORKSPACE"
        title={`Welcome back, ${person.name.split(" ")[0]}.`}
        actions={
          <Link className="button" to="/projects/new">
            Start a Project <Plus size={17} />
          </Link>
        }
      />
      {!person.onboardingComplete && (
        <div className="info-box">
          Your profile is ready to explore.{" "}
          <Link to="/onboarding">Add a Few Collaboration Details</Link> when
          you’re ready.
        </div>
      )}
      <div className="summary-grid">
        {[
          ["Owned projects", owned.length, "/workspace/projects"],
          [
            isDemoMode ? "Introductions" : "Expressions of Interest",
            data.expressionsOfInterest.filter((e) => e.status === "submitted")
              .length,
            "/workspace/recruitment?tab=interest",
          ],
          [
            "Active applications",
            incoming.length + outgoing.length,
            "/workspace/recruitment",
          ],
          [
            "Offers to review",
            offers.length,
            "/workspace/recruitment?tab=offers",
          ],
          [
            "Invitations",
            invitations.length,
            "/workspace/recruitment?tab=invitations",
          ],
        ].map(([label, value, path]) => (
          <Link className="summary-card" key={label} to={String(path)}>
            <span>{uiLabel(String(label))}</span>
            <strong>{value}</strong>
            <ArrowRight size={18} />
          </Link>
        ))}
      </div>
      <div className="dashboard-grid">
        <section>
          <div className="section-heading">
            <h2>Your Projects</h2>
            <Link className="text-link small" to="/workspace/projects">
              View All <ArrowRight size={15} />
            </Link>
          </div>
          {[...owned, ...joined].length ? (
            <div className="dashboard-projects">
              {[...owned, ...joined].slice(0, 4).map((p) => (
                <Link
                  className="dashboard-project"
                  to={`/manage/${p.id}`}
                  key={p.id}
                >
                  <span className="project-monogram">{p.name.slice(0, 1)}</span>
                  <div>
                    <h3>{p.name}</h3>
                    <p>
                      {p.status === "draft"
                        ? "Draft · finish the publication checklist"
                        : p.nextMilestone}
                    </p>
                  </div>
                  <Badge>
                    {p.status === "draft" ? "Draft" : p.recruitment}
                  </Badge>
                  <ArrowRight size={18} />
                </Link>
              ))}
            </div>
          ) : (
            <Empty
              title="You’re not on a project yet"
              body={
                isDemoMode
                  ? "Explore open roles or start a project draft. Joining through an accepted offer will add the project here."
                  : "Explore open roles or start a project draft."
              }
              action={
                <Link className="button" to="/projects">
                  Find a Project
                </Link>
              }
            />
          )}
          <div className="section-heading mt">
            <h2>Recent Conversations</h2>
            <Link className="text-link small" to="/workspace/messages">
              Messages <ArrowRight size={15} />
            </Link>
          </div>
          {data.conversations.length ? (
            data.conversations.slice(0, 3).map((c) => (
              <Link
                className="compact-row"
                to={`/workspace/messages/${c.id}`}
                key={c.id}
              >
                <ChatCircle size={20} />
                <span>{c.subject}</span>
                <ArrowRight size={16} />
              </Link>
            ))
          ) : (
            <p className="muted">No conversations yet.</p>
          )}
        </section>
        <aside>
          <h2>Needs Your Attention</h2>
          {offers.map((o) => (
            <Link
              className="attention-card"
              key={o.id}
              to={`/workspace/offers/${o.id}`}
            >
              <Badge tone="active">Offer to review</Badge>
              <h3>{data.projects.find((p) => p.id === o.projectId)?.name}</h3>
              <p>Revision {o.revisions.length} is awaiting your decision.</p>
              <span className="text-link">
                Review terms <ArrowRight size={16} />
              </span>
            </Link>
          ))}
          {invitations.map((i) => (
            <Link
              className="attention-card"
              key={i.id}
              to={`/workspace/invitations/${i.id}`}
            >
              <Badge>Invitation</Badge>
              <h3>{data.projects.find((p) => p.id === i.projectId)?.name}</h3>
              <p>{i.message.slice(0, 120)}</p>
              <span className="text-link">
                Read invitation <ArrowRight size={16} />
              </span>
            </Link>
          ))}
          {notifications.map((n) => (
            <Link className="attention-notification" key={n.id} to={n.href}>
              <Bell size={18} />
              <div>
                <strong>{n.title}</strong>
                <p>{n.body}</p>
              </div>
            </Link>
          ))}
          {!offers.length && !invitations.length && !notifications.length && (
            <div className="panel">
              <CheckCircle size={26} />
              <h3>Nothing Waiting on You</h3>
              <p className="muted">No pending decisions.</p>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
export function WorkspaceProjects() {
  const { data } = useApp();
  const person = usePerson()!;
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") || "owned";
  const projects = data.projects.filter((p) =>
    tab === "joined"
      ? p.ownerId !== person.id &&
        data.memberships.some(
          (m) => m.projectId === p.id && m.profileId === person.id,
        )
      : tab === "drafts"
        ? p.ownerId === person.id && p.status === "draft"
        : p.ownerId === person.id && p.status !== "draft",
  );
  return (
    <>
      <PageHead
        title="Your Projects"
        actions={
          <Link className="button" to="/projects/new">
            <Plus size={17} />
            Start a Project
          </Link>
        }
      />
      <div className="tab-bar">
        {["owned", "joined", "drafts"].map((t) => (
          <button
            className={tab === t ? "active" : ""}
            key={t}
            onClick={() => setParams({ tab: t })}
          >
            {controlLabel(t)}
          </button>
        ))}
      </div>
      {projects.length ? (
        <div className="workspace-project-grid">
          {projects.map((p) => (
            <article className="panel workspace-project-card" key={p.id}>
              <div className="section-heading">
                <h2>{p.name || "Untitled project"}</h2>
                <Badge>
                  {p.status === "draft"
                    ? "Draft"
                    : p.status === "archived"
                      ? "Archived"
                      : p.recruitment}
                </Badge>
              </div>
              <p className="muted">
                {p.tagline ||
                  "Add a pitch and describe what already exists to prepare this draft for recruitment."}
              </p>
              <TagsSummary stack={p.stack} />
              <div className="actions">
                <Link
                  className="button subtle"
                  to={
                    p.status === "draft"
                      ? `/projects/${p.id}/edit`
                      : `/manage/${p.id}`
                  }
                >
                  {controlLabel(
                    p.status === "draft" ? "Resume draft" : "Open workspace",
                  )}
                  <ArrowRight size={17} />
                </Link>
                <Link className="text-link small" to={`/projects/${p.id}`}>
                  {controlLabel(
                    p.status === "draft" ? "Preview" : "Public page",
                  )}
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty
          title={
            tab === "drafts"
              ? "No saved drafts"
              : tab === "joined"
                ? "You haven’t joined a project yet"
                : "No owned projects yet"
          }
          body={
            tab === "joined"
              ? isDemoMode
                ? "An accepted offer creates a team membership and adds that project here. Explore a role that fits your skills."
                : "Explore a role that fits your skills."
              : "Start with a project name and save a draft. You can return to the evidence, scope and recruitment details later."
          }
          action={
            <Link
              className="button"
              to={tab === "joined" ? "/projects" : "/projects/new"}
            >
              {controlLabel(
                tab === "joined" ? "Explore projects" : "Start a draft",
              )}
              <ArrowRight size={17} />
            </Link>
          }
        />
      )}
    </>
  );
}
function TagsSummary({ stack }: { stack: string[] }) {
  return (
    <div className="tags">
      {stack.map((s) => (
        <span key={s}>{s}</span>
      ))}
    </div>
  );
}
export function Saved() {
  const { data } = useApp();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") || "projects";
  const projects = data.projects.filter((p) =>
    data.saved.some((s) => s.kind === "project" && s.targetId === p.id),
  );
  const people = data.profiles.filter((p) =>
    data.saved.some((s) => s.kind === "person" && s.targetId === p.id),
  );
  return (
    <>
      <PageHead
        title="Saved"
        actions={
          <Link className="button subtle" to="/workspace/compare">
            Compare Opportunities
          </Link>
        }
      />
      <div className="tab-bar">
        <button
          className={tab === "projects" ? "active" : ""}
          onClick={() => setParams({ tab: "projects" })}
        >
          Projects <span>{projects.length}</span>
        </button>
        <button
          className={tab === "people" ? "active" : ""}
          onClick={() => setParams({ tab: "people" })}
        >
          People <span>{people.length}</span>
        </button>
        <button
          className={tab === "searches" ? "active" : ""}
          onClick={() => setParams({ tab: "searches" })}
        >
          Searches <span>{data.savedSearches.length}</span>
        </button>
      </div>
      {tab === "searches" ? (
        <SavedSearchList />
      ) : (tab === "projects" ? projects : people).length ? (
        <div className={tab === "projects" ? "project-grid" : "people-grid"}>
          {tab === "projects"
            ? projects.map((p) => <ProjectCard project={p} key={p.id} />)
            : people.map((p) => <PersonCard person={p} key={p.id} />)}
        </div>
      ) : (
        <Empty
          title={`No saved ${tab} yet`}
          body={
            isDemoMode
              ? `Use Save on a ${tab === "projects" ? "project" : "person’s profile"} to keep it here for later. Private or hidden records are omitted from this view.`
              : ""
          }
          action={
            <Link
              className="button"
              to={tab === "projects" ? "/projects" : "/people"}
            >
              {isDemoMode
                ? `Explore ${tab}`
                : tab === "projects"
                  ? "Explore Projects"
                  : "Explore People"}
              <ArrowRight size={17} />
            </Link>
          }
        />
      )}
    </>
  );
}
export function Following() {
  const { data } = useApp();
  const updates = data.updates
    .filter(
      (u) =>
        u.status === "published" &&
        data.follows.some((f) => f.projectId === u.projectId),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <PageHead title="Projects You’re Following" />
      {updates.length ? (
        <div className="feed">
          {updates.map((u) => (
            <article className="panel" key={u.id}>
              <div className="section-heading">
                <Link className="accent" to={`/projects/${u.projectId}`}>
                  {data.projects.find((p) => p.id === u.projectId)?.name}
                </Link>
                <DateLabel value={u.createdAt} />
              </div>
              <h2>{u.title}</h2>
              <p>{u.body}</p>
              <Link
                className="text-link small"
                to={`/projects/${u.projectId}#updates`}
              >
                View on Project <ArrowRight size={16} />
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <Empty
          title="Choose a project to follow"
          body="Use Follow updates on a project page. Published progress will appear here, even if you haven’t applied for a role."
          action={
            <Link className="button" to="/projects">
              Explore Projects
            </Link>
          }
        />
      )}
    </>
  );
}
export function Notifications() {
  const { data, services } = useApp();
  const task = useTask();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const unreadOnly = params.get("filter") === "unread";
  const items = data.notifications
    .filter((n) => !unreadOnly || !n.read)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <PageHead
        title="Notifications"
        actions={
          <button
            className="button subtle"
            disabled={task.pending || !data.notifications.some((n) => !n.read)}
            onClick={() => {
              void task.run(
                () => services.notifications.read(),
                "All notifications marked as read.",
              );
            }}
          >
            Mark All Read
          </button>
        }
      />
      <div className="tab-bar">
        <button
          className={!unreadOnly ? "active" : ""}
          onClick={() => setParams({})}
        >
          All
        </button>
        <button
          className={unreadOnly ? "active" : ""}
          onClick={() => setParams({ filter: "unread" })}
        >
          Unread <span>{data.notifications.filter((n) => !n.read).length}</span>
        </button>
      </div>
      <ErrorBox error={task.error} />
      {items.length ? (
        <div className="notification-list">
          {items.map((n) => (
            <button
              className={`notification-row ${!n.read ? "unread" : ""}`}
              key={n.id}
              onClick={() => {
                void task.run(async () => {
                  await services.notifications.read(n.id);
                  navigate(n.href);
                });
              }}
            >
              <Bell size={21} />
              <div>
                <strong>{n.title}</strong>
                <p>{n.body}</p>
                <DateLabel value={n.createdAt} />
              </div>
              {controlLabel(!n.read && <Badge tone="active">Unread</Badge>)}
              <ArrowRight size={18} />
            </button>
          ))}
        </div>
      ) : (
        <Empty
          title={unreadOnly ? "You’re up to date" : "No notifications yet"}
          body={
            isDemoMode
              ? "Notifications will appear when there’s recruitment activity, a new message, or an update to a project you follow. Preferences affect future notifications."
              : ""
          }
          action={
            <Link
              className="text-link"
              to="/workspace/settings?tab=preferences"
            >
              Notification Preferences <ArrowRight size={16} />
            </Link>
          }
        />
      )}
    </>
  );
}
export function Messages() {
  const { conversationId } = useParams();
  const { data, services, act } = useApp();
  const person = usePerson()!;
  const task = useTask();
  const [body, setBody] = useState("");
  const [attachments, setAttachments] = useState<
    { id: string; name: string }[]
  >([]);
  const [attach, setAttach] = useState(false);
  const clientId = useRef(crypto.randomUUID());
  const bottom = useRef<HTMLDivElement>(null);
  const c = data.conversations.find((c) => c.id === conversationId);
  const messages = data.messages
    .filter((m) => m.conversationId === c?.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const unread =
    !!c &&
    messages.some(
      (m) =>
        m.senderId !== person.id && m.createdAt > (c.readAt[person.id] || ""),
    );
  useEffect(() => {
    if (c && unread)
      void act(() => services.messaging.read(c.id)).catch(() => {});
  }, [c?.id, unread, act, services]);
  useEffect(() => {
    setBody("");
    setAttachments([]);
    task.clearError();
    clientId.current = crypto.randomUUID();
  }, [conversationId]);
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);
  if (!isDemoMode && !data.conversations.length && !conversationId)
    return (
      <>
        <PageHead title="Messages" />
        <Empty
          title="No Conversations Yet"
          body=""
          action={
            <Link className="button" to="/projects">
              Explore Projects
            </Link>
          }
        />
      </>
    );
  return (
    <>
      <PageHead title="Messages" />
      <div className={`messaging ${conversationId ? "has-thread" : ""}`}>
        <aside className="conversation-list">
          <h2>
            Conversations <span>{data.conversations.length}</span>
          </h2>
          {data.conversations.length ? (
            data.conversations.map((thread) => {
              const other = data.profiles.find(
                (p) =>
                  p.id === thread.participantIds.find((id) => id !== person.id),
              );
              const last = data.messages
                .filter((m) => m.conversationId === thread.id)
                .at(-1);
              const isUnread =
                last?.senderId !== person.id &&
                (last?.createdAt || "") > (thread.readAt[person.id] || "");
              return (
                <Link
                  className={`conversation-item ${thread.id === c?.id ? "active" : ""}`}
                  to={`/workspace/messages/${thread.id}`}
                  key={thread.id}
                >
                  <Avatar person={other} size="small" />
                  <div>
                    <strong>
                      {other?.name || "Project conversation"}
                      {isUnread && <span className="status-dot" />}
                    </strong>
                    <span>{thread.subject}</span>
                    <small>{last?.body || "No messages yet"}</small>
                  </div>
                </Link>
              );
            })
          ) : (
            <p className="small muted padding">
              Apply to a role or accept an invitation to start a conversation.
            </p>
          )}
        </aside>
        <section className="message-thread">
          {c ? (
            <>
              <header className="thread-header">
                <Link
                  className="icon-button thread-back"
                  to="/workspace/messages"
                  aria-label="All Conversations"
                >
                  <ArrowLeft size={20} />
                </Link>
                <div>
                  <h2>{c.subject}</h2>
                  <Link
                    className="text-link small"
                    to={`/projects/${c.projectId}${c.roleId ? `/roles/${c.roleId}` : ""}`}
                  >
                    View Project Context <ArrowRight size={13} />
                  </Link>
                </div>
              </header>
              <div className="message-history" aria-label="Messages">
                {messages.length ? (
                  messages.map((m) => (
                    <div
                      className={`message ${m.senderId === person.id ? "mine" : ""}`}
                      key={m.id}
                    >
                      <span className="message-author">
                        {data.profiles.find((p) => p.id === m.senderId)?.name ||
                          "Private profile"}
                      </span>
                      <div className="message-bubble">
                        <p>{m.body}</p>
                        {m.mediaIds.map((id) => (
                          <MediaLink
                            key={id}
                            mediaId={id}
                            label={
                              data.media.find((m) => m.id === id)?.name ||
                              "Attachment"
                            }
                          />
                        ))}
                      </div>
                      <time dateTime={m.createdAt}>
                        {new Date(m.createdAt).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </time>
                    </div>
                  ))
                ) : (
                  <Empty title="The conversation is open" body="" />
                )}
                <div ref={bottom} />
              </div>
              <form
                className="message-composer"
                onSubmit={(e) => {
                  e.preventDefault();
                  void task.run(async () => {
                    await services.messaging.send(
                      c.id,
                      body,
                      attachments.map((a) => a.id),
                      clientId.current,
                    );
                    setBody("");
                    setAttachments([]);
                    setAttach(false);
                    clientId.current = crypto.randomUUID();
                  }, "Message stored in this conversation.");
                }}
              >
                <Field label="Message">
                  <textarea
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    rows={3}
                    maxLength={10000}
                    required
                    placeholder="Discuss the work, ask a question…"
                  />
                </Field>
                {attach && (
                  <UploadField
                    onStored={(id, name) =>
                      setAttachments((a) => [...a, { id, name }])
                    }
                  />
                )}{" "}
                {attachments.map((a) => (
                  <div className="attachment-chip" key={a.id}>
                    <span>{a.name} · stored</span>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() =>
                        setAttachments((items) =>
                          items.filter((x) => x.id !== a.id),
                        )
                      }
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <ErrorBox error={task.error} />
                <div className="actions between">
                  <button
                    type="button"
                    className="text-link small"
                    onClick={() => setAttach(!attach)}
                  >
                    {controlLabel(
                      attach ? "Hide attachment upload" : "Add attachment",
                    )}
                  </button>
                  <button
                    className="button"
                    disabled={task.pending || !body.trim()}
                  >
                    {controlLabel(
                      task.pending ? (
                        <Pending label="Sending…" />
                      ) : task.error ? (
                        "Retry send"
                      ) : (
                        "Send"
                      ),
                    )}
                    <PaperPlaneTilt size={16} />
                  </button>
                </div>
              </form>
            </>
          ) : conversationId ? (
            <Empty
              title="This conversation is unavailable"
              body="Choose a conversation you participate in."
              action={
                <Link className="button subtle" to="/workspace/messages">
                  All Conversations
                </Link>
              }
            />
          ) : (
            <Empty
              title={
                isDemoMode
                  ? "Open a project conversation"
                  : data.conversations.length
                    ? "Choose a Conversation"
                    : "No Conversations Yet"
              }
              body=""
              action={
                !isDemoMode && !data.conversations.length ? (
                  <Link className="button" to="/projects">
                    Explore Projects
                  </Link>
                ) : undefined
              }
            />
          )}
        </section>
      </div>
    </>
  );
}
export function Settings() {
  const person = usePerson()!;
  const { data, services } = useApp();
  const task = useTask();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") || "profile";
  useEffect(() => {
    if (!isDemoMode && tab === "account")
      navigate("/workspace/account", { replace: true });
  }, [tab, navigate]);
  const [draft, setDraft] = useState<Profile>(person);
  const [skills, setSkills] = useState(person.skills.join(", "));
  const [tools, setTools] = useState(person.tools.join(", "));
  const set = (p: Partial<Profile>) => setDraft((v) => ({ ...v, ...p }));
  const addPortfolio = () =>
    set({
      portfolio: [
        ...draft.portfolio,
        {
          id: `portfolio-${crypto.randomUUID()}`,
          title: "",
          description: "",
          url: "",
        },
      ],
    });
  const save = () =>
    task.run(
      () =>
        services.profiles.update({
          ...draft,
          skills: skills
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
          tools: tools
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
        }),
      "Profile and preferences saved.",
    );
  return (
    <>
      <PageHead title="Your Profile & Preferences" />
      <div className="tab-bar">
        {[
          "profile",
          "portfolio",
          "experience",
          "availability",
          "preferences",
          "account",
        ]
          .filter((t) => isDemoMode || t !== "account")
          .map((t) => (
            <button
              className={tab === t ? "active" : ""}
              key={t}
              onClick={() => setParams({ tab: t })}
            >
              {controlLabel(
                !isDemoMode && t === "portfolio" ? "Work Samples" : t,
              )}
            </button>
          ))}
      </div>
      <form
        className="settings-form"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {tab === "profile" ? (
          <>
            <div className="form-row">
              <Field label="Display Name" required>
                <input
                  value={draft.name}
                  onChange={(e) => set({ name: e.target.value })}
                  minLength={2}
                  required
                />
              </Field>
              <Field label="Handle" required>
                <input
                  value={draft.handle}
                  onChange={(e) => set({ handle: e.target.value })}
                  pattern="[a-z0-9_]{3,30}"
                  required
                />
              </Field>
            </div>
            <Field label="Headline">
              <input
                value={draft.headline}
                onChange={(e) => set({ headline: e.target.value })}
              />
            </Field>
            <Field label="Bio">
              <textarea
                value={draft.bio}
                onChange={(e) => set({ bio: e.target.value })}
                rows={5}
              />
            </Field>
            <DisciplineSelect
              value={draft.disciplines}
              onChange={(disciplines) => set({ disciplines })}
            />
            <Field label="Skills" hint="Separate skills with commas.">
              <input
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
              />
            </Field>
            <Field label="Tools" hint="Separate tools with commas.">
              <input value={tools} onChange={(e) => setTools(e.target.value)} />
            </Field>
            <Field label="AI Working Preferences">
              <textarea
                value={draft.aiWorkflow}
                onChange={(e) => set({ aiWorkflow: e.target.value })}
                rows={4}
              />
            </Field>
          </>
        ) : tab === "portfolio" || tab === "experience" ? (
          <ProfessionalEditor value={draft} onChange={set} section={tab} />
        ) : tab === "availability" ? (
          <>
            <Freshness personId={person.id} />
            <div className="form-row">
              <Field label="Availability">
                <select
                  value={draft.availability}
                  onChange={(e) =>
                    set({
                      availability: e.target.value as Profile["availability"],
                    })
                  }
                >
                  <option value="open">Open to Projects</option>
                  <option value="limited">Limited Availability</option>
                  <option value="unavailable">Unavailable</option>
                </select>
              </Field>
              <WeeklyEditor
                value={weeklyOf(draft)}
                onChange={(weeklyCommitment) =>
                  set({ weeklyCommitment, hours: weeklyCommitment.max ?? 0 })
                }
              />
            </div>
            <Field
              label={
                isDemoMode ? "Working Availability" : "Working Days & Calls"
              }
            >
              <textarea
                value={draft.workingHours}
                onChange={(e) => set({ workingHours: e.target.value })}
                rows={3}
              />
            </Field>
            {!isDemoMode ? (
              <WorkingWindowFields
                value={profileWorkingWindow(draft)}
                onChange={(workingWindow) => {
                  const patch: Partial<Profile> = {
                    workingWindow,
                    timezone: workingWindow.timeZone,
                  };
                  try {
                    [patch.overlapStart, patch.overlapEnd] =
                      utcWindow(workingWindow);
                  } catch {
                    /* Preserve input for validation. */
                  }
                  set(patch);
                }}
              />
            ) : (
              <>
                <div className="form-row">
                  <Field label="UTC Working Start">
                    <input
                      type="number"
                      min={0}
                      max={23}
                      value={draft.overlapStart}
                      onChange={(e) =>
                        set({ overlapStart: Number(e.target.value) })
                      }
                    />
                  </Field>
                  <Field label="UTC Working End">
                    <input
                      type="number"
                      min={1}
                      max={24}
                      value={draft.overlapEnd}
                      onChange={(e) =>
                        set({ overlapEnd: Number(e.target.value) })
                      }
                    />
                  </Field>
                </div>
                <Field label="Listed Timezone">
                  <input
                    value={draft.timezone}
                    onChange={(e) => set({ timezone: e.target.value })}
                  />
                </Field>
              </>
            )}
            <MultiSelect
              label="Project Interests"
              options={categoryOptions}
              value={draft.projectInterests}
              onChange={(values) =>
                set({ projectInterests: values as ProjectCategory[] })
              }
            />
            <OpennessEditor
              value={draft.openness}
              mode={draft.opennessMatch}
              onChange={(openness) => set({ openness })}
              onModeChange={(opennessMatch) => set({ opennessMatch })}
            />
          </>
        ) : tab === "preferences" ? (
          <>
            <h2>Privacy</h2>
            <Field label="Profile Visibility">
              <select
                value={draft.visibility}
                onChange={(e) =>
                  set({ visibility: e.target.value as Profile["visibility"] })
                }
              >
                <option value="public">Public</option>
                <option value="members">Signed-In Members</option>
                <option value="private">Private</option>
              </select>
            </Field>
            <label className="check-row">
              <input
                type="checkbox"
                checked={draft.showTimezone}
                onChange={(e) => set({ showTimezone: e.target.checked })}
              />
              <span>Show Listed Timezone</span>
            </label>
            <h2>Notification Preferences</h2>
            {isDemoMode && (
              <p className="muted">Applies to new notifications.</p>
            )}
            {(
              [
                ["recruitment", "Applications, invitations and offers"],
                ["messages", "New conversation messages"],
                ["updates", "Updates from followed projects"],
              ] as const
            ).map(([key, label]) => (
              <label className="check-row" key={key}>
                <input
                  type="checkbox"
                  checked={draft.notifications[key]}
                  onChange={(e) =>
                    set({
                      notifications: {
                        ...draft.notifications,
                        [key]: e.target.checked,
                      },
                    })
                  }
                />
                <span>{uiLabel(String(label))}</span>
              </label>
            ))}
            <h2>Blocked People</h2>
            {person.blockedIds.length ? (
              person.blockedIds.map((id) => (
                <div className="compact-row" key={id}>
                  <span>
                    {data.blockedPeople.find((p) => p.id === id)?.name ||
                      "Blocked Profile"}
                  </span>
                  <button
                    type="button"
                    className="button subtle small"
                    onClick={() => {
                      void task.run(
                        () => services.profiles.block(id, false),
                        "Person unblocked.",
                      );
                    }}
                  >
                    Unblock
                  </button>
                </div>
              ))
            ) : (
              <p className="muted small">None</p>
            )}
          </>
        ) : (
          <>
            <h2>{isDemoMode ? "Demo Account" : "Account"}</h2>
            <div className="team-person">
              <Avatar person={person} />
              <div>
                <strong>{person.name}</strong>
                <p>@{person.handle}</p>
              </div>
            </div>
            <div className="actions">
              <Link className="button subtle" to="/preview">
                Switch Persona or Reset Data
              </Link>
              <button
                type="button"
                className="button subtle"
                onClick={() => {
                  void task.run(async () => {
                    await services.session.leave();
                    navigate("/");
                  });
                }}
              >
                Sign Out
              </button>
            </div>
          </>
        )}
        <ErrorBox error={task.error} />
        {tab !== "account" && (
          <div
            className={
              isDemoMode ? "form-footer" : "form-footer settings-save-bar"
            }
          >
            <button className="button" disabled={task.pending}>
              {controlLabel(task.pending ? <Pending /> : "Save changes")}
            </button>
            <Link className="text-link" to={`/people/${person.id}`}>
              View Profile <ArrowRight size={16} />
            </Link>
          </div>
        )}
      </form>
    </>
  );
}
