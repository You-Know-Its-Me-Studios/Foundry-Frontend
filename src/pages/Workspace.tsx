import { ProfileBasics, focusProfileField } from "../components/ProfileBasics";
import {
  profileIssues,
  needsPublicationRequirements,
} from "../domain/profile-publication";
import { safeReturnPath } from "../domain/live-ux";
import {
  AccountNavigation,
  Intentions,
  ProfilePreview,
  ProfileVisibility,
} from "../components/JourneyControls";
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
  Navigate,
  useNavigate,
  useBlocker,
  useBeforeUnload,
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
  Modal,
  PageHead,
  Pending,
  PersonCard,
  ProjectCard,
  Unavailable,
  UploadField,
} from "../components/ui";
export function Dashboard() {
  const { data, workspace } = useApp(),
    person = usePerson()!;
  const projects = data.projects.filter(
    (p) =>
      p.ownerId === person.id ||
      data.memberships.some(
        (m) => m.profileId === person.id && m.projectId === p.id,
      ),
  );
  return (
    <>
      <PageHead
        title="Home"
        eyebrow={`Welcome, ${person.name.split(" ")[0]}`}
      />
      {!!workspace?.attention.length && (
        <section className="panel">
          <h2>Needs Your Attention</h2>
          <div className="journey-attention">
            {workspace.attention.map((item) => (
              <Link className="compact-row" key={item.href} to={item.href}>
                <strong>{item.label}</strong>
                <Badge>{item.count}</Badge>
                <ArrowRight size={18} />
              </Link>
            ))}
          </div>
        </section>
      )}
      <div className="journey-actions">
        {[
          [
            "Find a Project",
            "Explore openings and the work behind them.",
            "/projects",
          ],
          [
            "Start a Project",
            "Save a private draft and prepare your first opening.",
            "/projects/new",
          ],
          [
            "Find Collaborators",
            "Review skills, work samples and availability.",
            "/people",
          ],
          [
            "Learn",
            "Use a guide, join a session or request feedback.",
            "/learning",
          ],
          [
            "Browse Products",
            "Find games, tools and assets for your work.",
            "/marketplace",
          ],
          ...(workspace?.areas.includes("storefront")
            ? []
            : [
                [
                  "Start Selling",
                  "Create a storefront for products you distribute through Foundry.",
                  "/marketplace/sell",
                ],
              ]),
        ].map(([title, body, path]) => (
          <Link className="panel journey-action" key={path} to={path}>
            <h2>{title}</h2>
            <p>{body}</p>
            <ArrowRight size={20} />
          </Link>
        ))}
      </div>
      {!!projects.length && (
        <section className="mt">
          <div className="section-heading">
            <h2>Your Projects</h2>
            <Link className="text-link" to="/workspace/projects">
              View All
            </Link>
          </div>
          <div className="dashboard-projects">
            {projects.slice(0, 4).map((p) => (
              <Link
                className="dashboard-project"
                to={
                  p.ownerId === person.id && p.status === "draft"
                    ? `/projects/${p.id}/edit`
                    : `/manage/${p.id}`
                }
                key={p.id}
              >
                <span className="project-monogram">{p.name[0]}</span>
                <div>
                  <h3>{p.name}</h3>
                  <p>
                    {p.status === "draft"
                      ? "Continue Your Draft"
                      : p.nextMilestone}
                  </p>
                </div>
                <Badge>
                  {p.status === "draft" ? "Private Draft" : enumLabel(p.stage)}
                </Badge>
                <ArrowRight size={18} />
              </Link>
            ))}
          </div>
        </section>
      )}
      {!!data.conversations.length && (
        <section className="mt">
          <div className="section-heading">
            <h2>Recent Conversations</h2>
            <Link className="text-link" to="/workspace/messages">
              All Messages
            </Link>
          </div>
          {data.conversations.slice(0, 3).map((c) => (
            <Link
              className="compact-row"
              key={c.id}
              to={`/workspace/messages/${c.id}`}
            >
              <ChatCircle size={20} />
              <span>{c.subject}</span>
              <ArrowRight size={18} />
            </Link>
          ))}
        </section>
      )}
      {!person.visibilityChosenAt && person.profileSetupVersion === 2 && (
        <section className="panel mt">
          <h2>Your Profile Is Private</h2>
          <p>
            Choose whether to appear in People when you are ready to introduce
            your work.
          </p>
          <Link className="text-link" to="/onboarding">
            Choose Your Preferences
          </Link>
        </section>
      )}
    </>
  );
}
export function WorkspaceProjects() {
  const { data } = useApp();
  const person = usePerson()!;
  const [params, setParams] = useSearchParams();
  const activity = params.get("activity");
  const tab = params.get("tab") || "all";
  const projects = data.projects.filter((p) =>
    tab === "all"
      ? p.ownerId === person.id ||
        data.memberships.some(
          (m) => m.projectId === p.id && m.profileId === person.id,
        )
      : tab === "joined"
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
      {activity && (
        <section className="info-box">
          <strong>Choose a Project</strong>
          <p>
            Open the project this work belongs to. Previous work and drafts
            remain attached to it.
          </p>
        </section>
      )}
      <div className="tab-bar">
        {["all", "owned", "joined", "drafts"].map((t) => (
          <button
            className={tab === t ? "active" : ""}
            key={t}
            onClick={() =>
              setParams((p) => {
                const next = new URLSearchParams(p);
                next.set("tab", t);
                return next;
              })
            }
          >
            {t === "all" ? "All Projects" : controlLabel(t)}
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
                      : enumLabel(p.recruitment)}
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
                    activity
                      ? `/manage/${p.id}/work?tab=${encodeURIComponent(activity)}`
                      : p.status === "draft"
                        ? `/projects/${p.id}/edit`
                        : `/manage/${p.id}`
                  }
                >
                  {controlLabel(
                    activity
                      ? "Continue with This Project"
                      : p.status === "draft"
                        ? "Resume draft"
                        : "Open workspace",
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
export { SavedItems as Saved } from "./SavedItems";
export function Following() {
  return <Navigate replace to="/workspace/saved?tab=following" />;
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
              to="/workspace/notifications/preferences"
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
          body="Conversations start around applications and invitations. Find an opening or invite someone to a project you manage."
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
  const tab =
    params.get("tab") === "preferences"
      ? "privacy"
      : params.get("tab") || "profile";
  useEffect(() => {
    if (!isDemoMode && tab === "account")
      navigate("/workspace/account", { replace: true });
  }, [tab, navigate]);
  const [draft, setDraft] = useState<Profile>(person);
  const [previewProfile, setPreviewProfile] = useState(false),
    [showWindow, setShowWindow] = useState(
      !!person.workingWindow || !!person.workingHours,
    );
  const [skills, setSkills] = useState(person.skills.join(", "));
  const [tools, setTools] = useState(person.tools.join(", "));
  const [issues, setIssues] = useState<Record<string, string>>({});
  const errors = { ...issues, ...task.error?.fields };
  const publication = needsPublicationRequirements(person, draft);
  const set = (patch: Partial<Profile>) => {
    const updated = { ...draft, ...patch };
    setDraft(updated);
    task.clearError();
    if (Object.keys(errors).length)
      setIssues(
        profileIssues(updated, needsPublicationRequirements(person, updated)),
      );
  };
  const [focusTarget, setFocusTarget] = useState<{
    key: string;
    tab: string;
  }>();
  useEffect(() => {
    if (focusTarget && focusTarget.tab === tab && !previewProfile) {
      focusProfileField(focusTarget.key);
      setFocusTarget(undefined);
    }
  }, [focusTarget, tab, previewProfile]);
  const focusField = (key: string) => {
    const destination = [
      "name",
      "handle",
      "headline",
      "bio",
      "disciplines",
    ].includes(key)
      ? "profile"
      : key.startsWith("portfolio")
        ? "portfolio"
        : key.includes("visibility")
          ? "privacy"
          : tab;
    setParams((p) => {
      const next = new URLSearchParams(p);
      next.set("tab", destination);
      return next;
    });
    setFocusTarget({ key, tab: destination });
  };
  const validate = () => {
    task.clearError();
    const fields = profileIssues(draft, publication);
    setIssues(fields);
    if (Object.keys(fields).length) {
      focusField(Object.keys(fields)[0]);
      return false;
    }
    return true;
  };
  const openPreview = () => {
    if (validate()) setPreviewProfile(true);
  };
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
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    JSON.stringify({
      draft: person,
      skills: person.skills.join(", "),
      tools: person.tools.join(", "),
    }),
  );
  const profileDirty =
    JSON.stringify({ draft, skills, tools }) !== savedSnapshot;
  const profileBlocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      profileDirty && currentLocation.pathname !== nextLocation.pathname,
  );
  useBeforeUnload((e) => {
    if (profileDirty) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
  const save = () =>
    task.run(async () => {
      const { notifications: _notifications, ...profileInput } = draft;
      const saved = await services.profiles.update({
        ...profileInput,
        ...(publication ? { onboardingComplete: true } : {}),
        skills: skills
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
        tools: tools
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      });
      setDraft(saved);
      setSavedSnapshot(JSON.stringify({ draft: saved, skills, tools }));
      setPreviewProfile(false);
      return saved;
    }, "Profile saved.");
  return (
    <>
      <PageHead
        title="Your Profile"
        actions={
          <button className="button subtle" type="button" onClick={openPreview}>
            Preview Profile
          </button>
        }
      />
      <AccountNavigation />
      {profileBlocker.state === "blocked" && (
        <Modal
          title="Leave Unsaved Profile Changes?"
          onClose={() => profileBlocker.reset()}
        >
          <p>Your changes have not been saved.</p>
          <button className="button" onClick={() => profileBlocker.proceed()}>
            Leave Without Saving
          </button>
        </Modal>
      )}
      {previewProfile && (
        <ProfilePreview
          profile={draft}
          onClose={() => setPreviewProfile(false)}
          onPublish={
            draft.visibility !== "private" && person.visibility === "private"
              ? () => void save()
              : undefined
          }
          pending={task.pending}
          error={task.error}
          onCorrect={(field) => {
            setPreviewProfile(false);
            focusField(field);
          }}
        />
      )}
      <div className="tab-bar" role="navigation" aria-label="Profile Sections">
        {[
          "profile",
          "portfolio",
          "experience",
          "availability",
          "privacy",
          "account",
        ]
          .filter((t) => isDemoMode || t !== "account")
          .map((t) => (
            <button
              className={tab === t ? "active" : ""}
              key={t}
              onClick={() =>
                setParams((p) => {
                  const next = new URLSearchParams(p);
                  next.set("tab", t);
                  return next;
                })
              }
            >
              {controlLabel(
                t === "portfolio"
                  ? "Work Samples"
                  : t === "privacy"
                    ? "Privacy & Visibility"
                    : t,
              )}
            </button>
          ))}
      </div>
      <form
        className="settings-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!validate()) return;
          if (draft.visibility !== "private" && person.visibility === "private")
            setPreviewProfile(true);
          else void save();
        }}
      >
        {tab === "profile" ? (
          <>
            <Intentions
              value={draft.intentions || []}
              onChange={(intentions) => set({ intentions })}
            />
            <p className="small">
              Start with an introduction and one example of your work.
              Experience and education are optional.
            </p>
            <div className="form-row">
              <Field
                name="name"
                label="Display Name"
                required
                hint="2–80 characters."
                error={errors.name}
              >
                <input
                  value={draft.name}
                  onChange={(e) => set({ name: e.target.value })}
                  minLength={2}
                  required
                />
              </Field>
              <Field
                name="handle"
                label="Handle"
                required
                hint="3–30 lowercase letters, numbers or underscores."
                error={errors.handle}
              >
                <input
                  value={draft.handle}
                  onChange={(e) => set({ handle: e.target.value })}
                  pattern="[a-z0-9_]{3,30}"
                  required
                />
              </Field>
            </div>
            <ProfileBasics
              value={draft}
              onChange={set}
              errors={errors}
              publication={publication}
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
                  <option value="unset">Not Set</option>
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
              showWindow ? (
                <WorkingWindowFields
                  value={
                    draft.workingWindow || {
                      start: "",
                      end: "",
                      timeZone:
                        Intl.DateTimeFormat().resolvedOptions().timeZone,
                    }
                  }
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
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setShowWindow(true)}
                >
                  Add Working Hours
                </button>
              )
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
        ) : tab === "privacy" ? (
          <>
            <h2>Profile Visibility</h2>
            <ProfileVisibility
              value={draft.visibility}
              onChange={(visibility) => set({ visibility })}
            />
            {publication && (
              <p className="small">
                Before publishing, add a headline, a bio and a discipline or
                work sample. You’ll review your profile before it appears in
                People.
              </p>
            )}
            <label className="check-row">
              <input
                type="checkbox"
                checked={draft.showTimezone}
                onChange={(e) => set({ showTimezone: e.target.checked })}
              />
              <span>Show Listed Timezone</span>
            </label>
            <Link
              className="text-link"
              to="/workspace/notifications/preferences"
            >
              Notification Preferences
            </Link>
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
        {!previewProfile && (
          <ErrorBox
            error={task.error}
            hideFields={
              !!task.error?.fields &&
              Object.keys(task.error.fields).every((key) =>
                ["name", "handle", "headline", "bio", "disciplines"].includes(
                  key,
                ),
              )
            }
          />
        )}
        {Object.keys(issues).length > 0 && !task.error && (
          <p role="alert" className="field-error">
            Review the highlighted fields before continuing.
          </p>
        )}
        {tab !== "account" && (
          <div
            className={
              isDemoMode ? "form-footer" : "form-footer settings-save-bar"
            }
          >
            <button className="button" disabled={task.pending}>
              {controlLabel(
                task.pending ? (
                  <Pending />
                ) : publication ? (
                  "Preview & Publish Profile"
                ) : (
                  "Save Changes"
                ),
              )}
            </button>
            {params.get("returnTo") && (
              <Link
                className="text-link"
                to={safeReturnPath(params.get("returnTo"), "/workspace")}
              >
                {params.get("returnTo")?.includes("editor/portfolios")
                  ? "Continue to Portfolio Editor"
                  : params.get("returnTo")?.includes("publishing")
                    ? "Return to Portfolio Publishing"
                    : "Return to Workspace"}
              </Link>
            )}
            <Link className="text-link" to={`/people/${person.id}`}>
              View Profile <ArrowRight size={16} />
            </Link>
          </div>
        )}
      </form>
    </>
  );
}
