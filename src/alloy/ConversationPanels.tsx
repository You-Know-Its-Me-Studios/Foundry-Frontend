import { ContributionTarget } from "./ContributionTarget";
import { ReportPanel } from "./ConversationMessages";
import { alloyPath } from "../domain/origins";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ArrowUpRight, BellSlash, File, Flag } from "@/components/icons";
import { usePerson } from "../app/state";
import { request } from "../services/api";
import {
  alloyApi,
  assignableRole,
  ROOM_PURPOSE_MAX_LENGTH,
  type Conversation,
  type Detail,
  type Person,
  type WorkRequest
} from "./api";
import { useAction, useAlloy, useResource, useTaskScope } from "./state";
import { Avatar, ConfirmDialog, ErrorNotice, Field, Loading, Select, TaskPage } from "./ui";
import { RoomAccessFields, validateRoomAccess } from "./RoomAccess";
import { ActionPopover } from "./ActionPopover";
import { AnchorList } from "./RoomSidebar";
import { useAlloyBreadcrumbs } from "./PageContext";
import { RoomGitHubSetting } from "./GitHubConnection";
import { isDirectConversation } from "./conversations";

export function ConversationMenu({
  conversation,
  close,
  done
}: {
  conversation: Conversation;
  close: () => void;
  done: () => Promise<void>;
}) {
  const [subject, setSubject] = useState<string>(),
    [purpose, setPurpose] = useState<string>(),
    [report, setReport] = useState(false),
    [acl, setAcl] = useState(false),
    [remove, setRemove] = useState(false),
    action = useAction(done),
    navigate = useNavigate(),
    global = useAlloy();
  const isCurrentTask = useTaskScope(`${conversation.id}:${report}:${acl}:${remove}`);
  const canManage =
    conversation.kind === "room"
      ? conversation.permissions.manageRooms || conversation.permissions.owner
      : conversation.permissions.owner;
  const room = conversation.kind === "room";
  const canReport = !room;
  // Either person in a plain direct message can delete it; the server applies the same rule.
  const canDelete =
    canManage ||
    (conversation.kind === "dm" && isDirectConversation(conversation) && !conversation.service);
  const canLeaveGroup = conversation.kind === "group" && !conversation.permissions.owner;
  const hasSafetySection = (room && canManage) || canReport || canLeaveGroup || canDelete;
  if (report && canReport)
    return (
      <ReportPanel
        conversationId={conversation.id}
        title="Report Conversation"
        close={close}
      />
    );
  if (acl) return <RoomPermissions conversation={conversation} close={close} done={done} />;
  return (
    <TaskPage
      title={room ? "Room Settings" : "Conversation Settings"}
      close={close}
      backLabel={room ? "Back to Room" : "Back to Conversation"}
      className={room ? "alloy-room-settings-page" : ""}
    >
      <div className="alloy-room-settings">
        <ErrorNotice error={action.error} />
        <section
          className="alloy-settings-group"
          aria-labelledby={`settings-general-${conversation.id}`}
        >
          <h3 id={`settings-general-${conversation.id}`}>General</h3>
          {conversation.projectId && (
            <Link
              className="alloy-secondary"
              to={`/projects/${conversation.projectId}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              View Foundry Project <ArrowUpRight size={16} />
            </Link>
          )}
          <button
            className="alloy-secondary"
            disabled={action.pending}
            onClick={() =>
              void action.run(() =>
                alloyApi.conversationAction(conversation.id, "mute", {
                  muted: !conversation.muted
                })
              )
            }
          >
            <BellSlash size={18} />
            {conversation.muted
              ? room
                ? "Unmute Room"
                : "Unmute Conversation"
              : room
                ? "Mute Room"
                : "Mute Conversation"}
          </button>
          {canManage && (
            <form
              className="alloy-stack"
              onSubmit={e => {
                e.preventDefault();
                void action
                  .run(async () => {
                    await alloyApi.conversationAction(conversation.id, "rename", {
                      subject: subject ?? conversation.subject,
                      ...(room && purpose !== undefined ? { purpose: purpose.trim() } : {})
                    });
                    return true;
                  })
                  .then(saved => {
                    if (saved && isCurrentTask()) {
                      setSubject(undefined);
                      setPurpose(undefined);
                    }
                  });
              }}
            >
              <Field label={room ? "Room Name" : "Conversation Name"}>
                <input
                  value={subject ?? conversation.subject}
                  required
                  maxLength={100}
                  disabled={action.pending}
                  onChange={e => setSubject(e.target.value)}
                />
              </Field>
              {room && (
                <Field
                  label="Room Purpose"
                  hint="Shown under the room name at the top of the conversation."
                >
                  <textarea
                    name="purpose"
                    rows={2}
                    maxLength={ROOM_PURPOSE_MAX_LENGTH}
                    value={purpose ?? conversation.purpose ?? ""}
                    disabled={action.pending}
                    onChange={event => setPurpose(event.target.value)}
                  />
                </Field>
              )}
              <button className="alloy-secondary" disabled={action.pending}>
                {room ? "Save Room Details" : "Save Name"}
              </button>
            </form>
          )}
        </section>
        {room && conversation.permissions.owner && (
          <section
            className="alloy-settings-group"
            aria-labelledby={`settings-amity-${conversation.id}`}
          >
            <h3 id={`settings-amity-${conversation.id}`}>Amity AI</h3>
            <RoomAmitySetting conversation={conversation} done={done} />
          </section>
        )}
        {room && conversation.permissions.owner && (
          <RoomGitHubSetting conversationId={conversation.id} />
        )}
        {hasSafetySection && (
          <section
            className="alloy-settings-group"
            aria-labelledby={`settings-danger-${conversation.id}`}
          >
            <h3 id={`settings-danger-${conversation.id}`}>
              {room && canManage ? "Permissions & Danger Zone" : "Safety"}
            </h3>
            {conversation.kind === "room" && canManage && (
              <button className="alloy-secondary" onClick={() => setAcl(true)}>
                Room Permissions
              </button>
            )}
            {canReport && (
              <button className="alloy-text-action" onClick={() => setReport(true)}>
                <Flag size={18} /> Report Conversation
              </button>
            )}
            {canLeaveGroup && (
              <button
                className="alloy-secondary"
                disabled={action.pending}
                onClick={() =>
                  void action.run(async () => {
                    await alloyApi.conversationAction(conversation.id, "leave");
                    await global.refresh();
                    if (!isCurrentTask()) return;
                    close();
                    navigate(alloyPath("/alloy/messages"));
                  })
                }
              >
                Leave Group
              </button>
            )}
            {canDelete && (
              <button className="alloy-danger-text" onClick={() => setRemove(true)}>
                {room ? "Delete Room" : "Delete Conversation"}
              </button>
            )}
            {remove && (
              <div className="alloy-confirm">
                <p>
                  {room
                    ? "Delete this Room and remove access for its members?"
                    : "Delete this conversation and remove access for its participants?"}
                </p>
                <div className="alloy-actions">
                  <button className="alloy-secondary" onClick={() => setRemove(false)}>
                    Cancel
                  </button>
                  <button
                    className="alloy-danger"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(async () => {
                        await alloyApi.conversationAction(conversation.id, "delete");
                        await global.refresh();
                        if (!isCurrentTask()) return;
                        close();
                        navigate(alloyPath("/alloy/messages"));
                      })
                    }
                  >
                    {room ? "Delete Room" : "Delete Conversation"}
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </TaskPage>
  );
}
function RoomAmitySetting({
  conversation,
  done
}: {
  conversation: Conversation;
  done: () => Promise<void>;
}) {
  const [saved, setSaved] = useState(conversation.amityEnabled === true);
  const action = useAction();
  const global = useAlloy();
  useEffect(() => {
    setSaved(conversation.amityEnabled === true);
  }, [conversation.id, conversation.amityEnabled]);
  return (
    <div className="alloy-stack">
      <label className="alloy-check alloy-toggle">
        <input
          type="checkbox"
          role="switch"
          checked={saved}
          disabled={action.pending}
          onChange={event => {
            const next = event.target.checked;
            void action.run(async () => {
              await alloyApi.conversationAction(conversation.id, "amity", {
                amityEnabled: next
              });
              setSaved(next);
              await Promise.all([done(), global.refresh()]);
            });
          }}
        />
        Enable Amity AI{action.pending && <small role="status">Saving…</small>}
      </label>
      <ErrorNotice error={action.error} />
    </div>
  );
}
function RoomPermissions({
  conversation,
  close,
  done
}: {
  conversation: Conversation;
  close: () => void;
  done: () => Promise<void>;
}) {
  const isCurrentTask = useTaskScope(conversation.id);
  const state = useResource(
    signal => alloyApi.community(conversation.communityId!, signal, true),
    `community:${conversation.communityId}:permissions`,
    { hubId: conversation.communityId }
  );
  const [acl, setAcl] = useState(conversation.roomPermissions || {}),
    [denied, setDenied] = useState(conversation.deniedRoleIds || []);
  const action = useAction();
  return (
    <TaskPage title="Room Permissions" close={close} backLabel="Back to Room">
      <ErrorNotice error={state.error || action.error} retry={() => void state.refresh()} />
      {state.loading ? (
        <Loading label="Loading Room Permissions…" />
      ) : (
        state.data && (
          <form
            className="alloy-stack"
            onSubmit={event => {
              event.preventDefault();
              void action.run(async () => {
                validateRoomAccess(acl);
                await alloyApi.conversationAction(conversation.id, "permissions", {
                  permissions: acl,
                  deniedRoleIds: denied
                });
                if (!isCurrentTask()) return;
                await done();
                if (isCurrentTask()) close();
              });
            }}
          >
            <fieldset className="alloy-stack alloy-form-fields" disabled={action.pending}>
              <RoomAccessFields roles={state.data.community.roles} value={acl} onChange={setAcl} />
              <fieldset>
                <legend>Deny Access Entirely</legend>
                {state.data.community.roles.filter(assignableRole).map(role => (
                  <label className="alloy-check" key={role.id}>
                    <input
                      type="checkbox"
                      checked={denied.includes(role.id)}
                      onChange={event =>
                        setDenied(
                          event.target.checked
                            ? [...denied, role.id]
                            : denied.filter(id => id !== role.id)
                        )
                      }
                    />
                    {role.name}
                  </label>
                ))}
              </fieldset>
              <button className="alloy-primary" disabled={action.pending}>
                Save Room Permissions
              </button>
            </fieldset>
          </form>
        )
      )}
    </TaskPage>
  );
}
export function ConversationMembers({
  detail,
  close,
  done
}: {
  detail: Detail;
  close: () => void;
  done: () => Promise<void>;
}) {
  const person = usePerson()!,
    action = useAction(done),
    [query, setQuery] = useState(""),
    [submittedQuery, setSubmittedQuery] = useState<string>(),
    [transfer, setTransfer] = useState(""),
    [confirming, setConfirming] = useState<{ action: "block" | "remove"; member: Person }>();
  const search = useResource(
    () => alloyApi.people(submittedQuery!),
    `alloy-people:${submittedQuery || ""}`,
    { enabled: !!submittedQuery }
  );
  const results = search.data?.people || [];
  return (
    <TaskPage title="People in This Conversation" close={close} fullWidth>
      <ErrorNotice error={action.error || search.error} retry={() => void search.refresh()} />
      <div className="alloy-stack">
        <div className="alloy-conversation-member-list">
          {detail.members.map(member => (
            <div className="alloy-member" key={member.id}>
              <div className="alloy-list-row">
                <div className="alloy-person">
                  <Avatar person={member} />
                  <div>
                    <strong>{member.name}</strong>
                    <p>@{member.handle}</p>
                  </div>
                </div>
                {member.id !== person.id && (
                  <button
                    className="alloy-secondary"
                    disabled={action.pending}
                    onClick={() => setConfirming({ action: "block", member })}
                  >
                    Block
                  </button>
                )}
              </div>
              {detail.conversation.kind === "group" &&
                detail.conversation.permissions.owner &&
                member.id !== person.id && (
                  <div className="alloy-actions">
                    <button
                      className="alloy-secondary"
                      disabled={action.pending}
                      onClick={() => setConfirming({ action: "remove", member })}
                    >
                      Remove
                    </button>
                    <button className="alloy-secondary" onClick={() => setTransfer(member.id)}>
                      Transfer Ownership
                    </button>
                  </div>
                )}
            </div>
          ))}
        </div>
        {confirming && (
          <ConfirmDialog
            title={confirming.action === "block" ? "Block Person" : "Remove Person"}
            confirmLabel={confirming.action === "block" ? "Block" : "Remove"}
            pending={action.pending}
            error={action.error}
            close={() => setConfirming(undefined)}
            confirm={() =>
              void action.run(async () => {
                if (confirming.action === "block")
                  await request(
                    `/alloy/people/${encodeURIComponent(confirming.member.id)}/block`,
                    "POST",
                    { blocked: true }
                  );
                else
                  await alloyApi.conversationAction(detail.conversation.id, "remove-member", {
                    profileId: confirming.member.id
                  });
                setConfirming(undefined);
              })
            }
          >
            <p>
              {confirming.action === "block"
                ? `Block ${confirming.member.name}? They won’t be able to start new direct conversations with you. You can unblock them in Settings.`
                : `Remove ${confirming.member.name} from this conversation?`}
            </p>
          </ConfirmDialog>
        )}
        {transfer && (
          <div className="alloy-confirm">
            <p>
              Give {detail.members.find(p => p.id === transfer)?.name} ownership of this
              conversation?
            </p>
            <div className="alloy-actions">
              <button className="alloy-secondary" onClick={() => setTransfer("")}>
                Cancel
              </button>
              <button
                className="alloy-primary"
                disabled={action.pending}
                onClick={() =>
                  void action.run(async () => {
                    await alloyApi.conversationAction(detail.conversation.id, "transfer", {
                      profileId: transfer
                    });
                    setTransfer("");
                  })
                }
              >
                Transfer Ownership
              </button>
            </div>
          </div>
        )}
        {detail.conversation.permissions.owner && detail.conversation.kind === "group" && (
          <form
            className="alloy-stack"
            onSubmit={e => {
              e.preventDefault();
              setSubmittedQuery(query.trim());
            }}
          >
            <Field label="Add a Person">
              <input
                value={query}
                minLength={2}
                required
                onChange={e => setQuery(e.target.value)}
              />
            </Field>
            <button className="alloy-secondary" disabled={action.pending}>
              Find Person
            </button>
            {results
              .filter(p => !detail.members.some(m => m.id === p.id))
              .map(p => (
                <div className="alloy-list-row" key={p.id}>
                  <span>{p.name}</span>
                  <button
                    type="button"
                    className="alloy-secondary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() =>
                        alloyApi.conversationAction(detail.conversation.id, "add-member", {
                          profileId: p.id
                        })
                      )
                    }
                  >
                    Add
                  </button>
                </div>
              ))}
          </form>
        )}
      </div>
    </TaskPage>
  );
}
export function WorkRequestPage({
  id,
  conversation,
  members,
  close
}: {
  id: string;
  conversation: Conversation;
  members: Person[];
  close: () => void;
}) {
  const person = usePerson()!;
  useConversationPageBreadcrumbs(conversation, "Work Request");
  const state = useResource(() => alloyApi.workRequest(id), `work-request:${id}`);
  return (
    <TaskPage
      title={state.data?.title || "Work Request"}
      close={close}
      fullWidth
      backLabel={conversation.kind === "room" ? "Back to Room" : "Back to Conversation"}
      className="alloy-work-request-page"
    >
      <ErrorNotice error={state.error} retry={() => void state.refresh()} />
      {state.loading ? (
        <Loading label="Opening Work Request…" />
      ) : state.data?.conversationId === conversation.id ? (
        <RequestCard
          item={state.data}
          refresh={state.refresh}
          members={members}
          standalone
          canManage={conversation.permissions.owner || state.data.authorId === person.id}
        />
      ) : (
        <p>This request is unavailable here.</p>
      )}
    </TaskPage>
  );
}
export function RequestCard({
  item,
  refresh,
  canManage,
  standalone = false,
  members = []
}: {
  item: WorkRequest;
  refresh: () => Promise<void>;
  canManage: boolean;
  standalone?: boolean;
  members?: Person[];
}) {
  const person = usePerson()!,
    action = useAction(refresh),
    volunteered = item.volunteerIds.includes(person.id);
  const [repairTarget, setRepairTarget] = useState("");
  const related = useResource(
    signal => alloyApi.artifact(item.artifactId!, signal, { versionId: item.versionId }),
    `work-request-artifact:${item.id}:${item.artifactId || ""}:${item.versionId || ""}`,
    { enabled: standalone && !!item.artifactId, roomId: item.conversationId }
  );
  const artifact = related.data?.artifact,
    author = members.find(member => member.id === item.authorId);
  return (
    <div className={standalone ? "alloy-work-request-detail" : "alloy-panel"}>
      <div className="alloy-work-request-status">
        <span className="alloy-status">
          {item.kind === "review" ? "Review Request" : "Help Wanted"}
        </span>
        <span className="alloy-status" data-status={item.state}>
          {item.state === "open" ? "Open" : "Closed"}
        </span>
      </div>
      {!standalone && (
        <h3>
          <Link
            to={alloyPath(
              `/alloy/messages/${item.conversationId}?panel=request&request=${encodeURIComponent(item.id)}`
            )}
          >
            {item.title}
          </Link>
        </h3>
      )}
      {standalone && (
        <div className="alloy-work-request-author">
          <Avatar person={author} />
          <span>
            {author?.name || "Hub Member"}
            {item.createdAt && (
              <>
                {" "}
                ·{" "}
                <time dateTime={item.createdAt}>
                  {new Date(item.createdAt).toLocaleString(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short"
                  })}
                </time>
              </>
            )}
          </span>
        </div>
      )}
      <p className="alloy-work-request-body">{item.body}</p>
      {standalone && item.artifactId && (
        <section className="alloy-request-contribution">
          <h2>Related Contribution</h2>
          <ErrorNotice error={related.error} retry={() => void related.refresh()} />
          {related.loading && !artifact && <Loading label="Loading Related Contribution…" />}
          {artifact && (
            <>
              <div className="alloy-request-contribution-card">
                <File size={36} />
                <div>
                  <h3>{artifact.title}</h3>
                  <p>
                    Iteration{" "}
                    {related.data?.versions.find(version => version.id === item.versionId)
                      ?.version || artifact.latestVersion}
                  </p>
                </div>
                <Link
                  className="alloy-primary"
                  to={alloyPath(
                    `/alloy/messages/${encodeURIComponent(artifact.conversationId)}?artifact=${encodeURIComponent(artifact.id)}${item.versionId ? `&iteration=${encodeURIComponent(item.versionId)}` : ""}&returnTo=${encodeURIComponent(`/alloy/messages/${item.conversationId}?panel=request&request=${item.id}`)}`
                  )}
                >
                  Open Contribution <ArrowUpRight size={18} />
                </Link>
              </div>
              <p className="alloy-muted">
                Open the contribution to review its iterations and add observations.
              </p>
            </>
          )}
        </section>
      )}
      {standalone && item.kind === "review" && (!item.artifactId || related.error) && (
        <section className="alloy-panel">
          <h2>Review Target Unavailable</h2>
          <p>
            {item.artifactId
              ? "The linked contribution or iteration was removed, withdrawn, or isn't accessible to your account."
              : "This older review request has no linked contribution."}
          </p>
          <Link
            className="alloy-secondary"
            to={alloyPath(`/alloy/messages/${encodeURIComponent(item.conversationId)}?workbench=1`)}
          >
            Open This Room's Workbench
          </Link>
          {canManage ? (
            <form
              className="alloy-stack"
              onSubmit={event => {
                event.preventDefault();
                void action.run(() => alloyApi.linkRequestTarget(item.id, repairTarget));
              }}
            >
              <ContributionTarget
                conversationId={item.conversationId}
                value={repairTarget}
                choose={setRepairTarget}
                required
              />
              <button className="alloy-primary" disabled={action.pending || !repairTarget}>
                Link Review Target
              </button>
            </form>
          ) : (
            <p>Ask the request author to link an available contribution.</p>
          )}
        </section>
      )}
      {standalone && <h2>People Helping</h2>}
      <ErrorNotice error={action.error} />
      <div className="alloy-actions alloy-request-volunteers">
        {standalone && (
          <div className="alloy-request-volunteer-avatars">
            {item.volunteerIds.slice(0, 5).map(id => (
              <Avatar key={id} person={members.find(member => member.id === id)} small />
            ))}
          </div>
        )}
        <span>
          {item.volunteerIds.length}{" "}
          {item.volunteerIds.length === 1 ? "person helping" : "people helping"}
        </span>
        {item.state === "open" && (
          <button
            className="alloy-secondary"
            disabled={action.pending}
            onClick={() =>
              void action.run(() =>
                alloyApi.requestAction(item.id, volunteered ? "withdraw" : "volunteer")
              )
            }
          >
            {volunteered ? "Stop Helping" : "Offer to Help"}
          </button>
        )}
        {canManage && (
          <button
            className="alloy-text-action"
            disabled={action.pending}
            onClick={() =>
              void action.run(() =>
                alloyApi.requestAction(item.id, item.state === "resolved" ? "reopen" : "resolve")
              )
            }
          >
            {item.state === "resolved" ? "Reopen Request" : "Close Request"}
          </button>
        )}
      </div>
    </div>
  );
}
export function RequestCreator({
  conversationId,
  anchor,
  close,
  done
}: {
  conversationId: string;
  artifacts: Detail["artifacts"];
  anchor: HTMLButtonElement | null;
  close: () => void;
  done: (request: Detail["requests"][number]) => void;
}) {
  const isCurrentTask = useTaskScope(conversationId);
  const [kind, setKind] = useState("help"),
    [title, setTitle] = useState(""),
    [body, setBody] = useState(""),
    [artifactId, setArtifactId] = useState(""),
    action = useAction();
  return (
    <ActionPopover title="Ask for Help" anchor={anchor} close={close}>
      <form
        className="alloy-stack"
        onSubmit={e => {
          e.preventDefault();
          void action.run(async () => {
            const request = await alloyApi.requestWork(conversationId, {
              kind,
              title,
              body,
              artifactId: artifactId || undefined
            });
            if (!isCurrentTask()) return;
            setKind("help");
            setTitle("");
            setBody("");
            setArtifactId("");
            done(request);
          });
        }}
      >
        <fieldset className="alloy-stack alloy-page-fields" disabled={action.pending}>
          <ErrorNotice error={action.error} />
          <Field label="What Do You Need?">
            <Select value={kind} onChange={e => setKind(e.target.value)}>
              <option value="help">Ask for Help</option>
              <option value="review">Ask for a Review</option>
            </Select>
          </Field>
          <Field label="Title">
            <input
              value={title}
              required
              maxLength={100}
              onChange={e => setTitle(e.target.value)}
            />
          </Field>
          <Field label="Give People the Context">
            <textarea
              rows={4}
              value={body}
              required
              maxLength={4000}
              onChange={e => setBody(e.target.value)}
            />
          </Field>
          <ContributionTarget
            conversationId={conversationId}
            value={artifactId}
            choose={setArtifactId}
            required={kind === "review"}
          />
        </fieldset>
        <div className="alloy-popover-actions">
          <button type="button" className="alloy-secondary" onClick={close}>
            Cancel
          </button>
          <button
            className="alloy-primary"
            disabled={action.pending || (kind === "review" && !artifactId)}
          >
            {action.pending ? "Posting…" : "Post Request"}
          </button>
        </div>
      </form>
    </ActionPopover>
  );
}
export function PinsPanel({ detail, close }: { detail: Detail; close: () => void }) {
  useConversationPageBreadcrumbs(detail.conversation, "Anchors");
  return (
    <TaskPage
      title="Anchors"
      close={close}
      fullWidth
      className="alloy-anchors-page"
      backLabel="Back to Conversation"
    >
      <AnchorList conversation={detail.conversation} members={detail.members} />
    </TaskPage>
  );
}
function useConversationPageBreadcrumbs(conversation: Conversation, label: string) {
  const { home, routeContext } = useAlloy();
  const hub =
    home?.communities.find(hub => hub.id === conversation.communityId) ||
    (routeContext?.community && routeContext.community.id === conversation.communityId
      ? routeContext.community
      : undefined);
  useAlloyBreadcrumbs(
    hub
      ? [
          { label: "Hubs", to: alloyPath("/alloy/communities") },
          { label: hub.name, to: alloyPath(`/alloy/communities/${hub.id}`) },
          {
            label: `#${conversation.subject}`,
            to: alloyPath(`/alloy/messages/${conversation.id}`)
          },
          { label }
        ]
      : [
          { label: "Direct Messages", to: alloyPath("/alloy/messages") },
          { label: conversation.subject, to: alloyPath(`/alloy/messages/${conversation.id}`) },
          { label }
        ]
  );
}
