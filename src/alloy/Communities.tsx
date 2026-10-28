import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  GearSix,
  Plus,
  UsersThree,
  X,
} from "@phosphor-icons/react";
import { useApp, usePerson } from "../app/state";
import {
  alloyApi,
  type Community,
  type Member,
  type Person,
  type Role,
} from "./api";
import { useAction, useAlloy, useResource, humanDate } from "./state";
import {
  Avatar,
  CommunityArtwork,
  ConversationCard,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  Modal,
  PageTitle,
} from "./ui";

export function Communities() {
  const { home, loading } = useAlloy();
  const [create, setCreate] = useState(false);
  if (loading) return <Loading />;
  return (
    <div className="alloy-page">
      <PageTitle eyebrow="COMMUNITIES" title="A place for your people.">
        <button className="alloy-primary" onClick={() => setCreate(true)}>
          <Plus size={18} /> Create community
        </button>
      </PageTitle>
      <p className="alloy-lede">
        Keep the conversation and the work together, with room for everyone
        involved.
      </p>
      {home?.communities.length ? (
        <div className="alloy-card-grid">
          {home.communities.map((c) => (
            <Link
              key={c.id}
              className="alloy-panel alloy-community-card"
              to={`/alloy/communities/${c.id}`}
              style={c.accent ? { borderTopColor: c.accent } : undefined}
            >
              {c.artworkMediaId ? (
                <CommunityArtwork mediaId={c.artworkMediaId} name={c.name} />
              ) : (
                <UsersThree size={32} weight="light" />
              )}
              <h2>{c.name}</h2>
              <p>
                {c.description ||
                  "Open the community to see its rooms and members."}
              </p>
              <span>
                {c.visibility} <ArrowUpRight size={16} />
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <Empty title="Your next community starts here">
          <p>
            Choose a template or start with a blank community. You can shape its
            rooms and roles as you go.
          </p>
          <button className="alloy-secondary" onClick={() => setCreate(true)}>
            Create your first community
          </button>
        </Empty>
      )}
      {create && <CommunityEditor close={() => setCreate(false)} />}
    </div>
  );
}
function CommunityEditor({
  community,
  close,
  done,
}: {
  community?: Community;
  close: () => void;
  done?: () => Promise<void>;
}) {
  const { home, refresh } = useAlloy(),
    { services } = useApp(),
    navigate = useNavigate();
  const [name, setName] = useState(community?.name || ""),
    [description, setDescription] = useState(community?.description || ""),
    [visibility, setVisibility] = useState(community?.visibility || "private"),
    [template, setTemplate] = useState("community"),
    [accent, setAccent] = useState(community?.accent || "#f4d66c"),
    [artworkMediaId, setArtwork] = useState(community?.artworkMediaId),
    [artworkName, setArtworkName] = useState("");
  const action = useAction(),
    upload = useAction();
  async function submit(e: FormEvent) {
    e.preventDefault();
    await action.run(async () => {
      const result = await alloyApi.saveCommunity(
        {
          name,
          description,
          visibility,
          ...(community ? {} : { template }),
          accent,
          artworkMediaId,
        },
        community?.id,
      );
      await refresh();
      await done?.();
      close();
      if (!community) navigate(`/alloy/communities/${result.id}`);
    });
  }
  return (
    <Modal
      title={community ? "Edit community" : "Create a community"}
      close={close}
    >
      <form className="alloy-stack" onSubmit={submit}>
        <ErrorNotice error={action.error || upload.error} />
        <Field label="Name">
          <input
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </Field>
        <Field label="What brings you together?">
          <textarea
            rows={3}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        {!community && (
          <Field label="Start with">
            <select
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
            >
              {(home?.templates || []).map((t) => (
                <option value={t.id} key={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Membership">
          <select
            value={visibility}
            onChange={(e) =>
              setVisibility(e.target.value as Community["visibility"])
            }
          >
            <option value="private">Private, invitation only</option>
            <option value="restricted">
              Membership requests need approval
            </option>
            <option value="public">Open to signed-in Foundry members</option>
          </select>
        </Field>
        <div className="alloy-form-row">
          <Field label="Accent color">
            <input
              type="color"
              value={accent}
              onChange={(e) => setAccent(e.target.value)}
            />
          </Field>
          <Field label="Community artwork">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              disabled={upload.pending}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file)
                  void upload.run(async () => {
                    const media = await services.media.upload(file);
                    setArtwork(media.id);
                    setArtworkName(media.name);
                  });
              }}
            />
          </Field>
        </div>
        {artworkName && <p className="alloy-muted">{artworkName} uploaded</p>}
        <button
          className="alloy-primary"
          disabled={action.pending || upload.pending}
        >
          {action.pending
            ? "Saving…"
            : community
              ? "Save changes"
              : "Create community"}
        </button>
      </form>
    </Modal>
  );
}
export function CommunityScreen() {
  const { communityId = "" } = useParams(),
    navigate = useNavigate(),
    person = usePerson()!,
    global = useAlloy();
  const state = useResource(
    (signal) => alloyApi.community(communityId, signal),
    communityId,
    15000,
  );
  const [panel, setPanel] = useState<
    "edit" | "room" | "invite" | "members" | "roles" | "delete" | null
  >(null);
  const [confirmName, setConfirmName] = useState("");
  const action = useAction(async () => {
    await state.refresh();
    await global.refresh();
  });
  if (state.loading) return <Loading />;
  if (!state.data)
    return (
      <div className="alloy-page">
        <ErrorNotice error={state.error} retry={() => void state.refresh()} />
        <Link to="/alloy/communities">Back to communities</Link>
      </div>
    );
  const { community, rooms, members, invites, permissions } = state.data;
  const member = members.find(
    (m) => m.profileId === person.id && m.state === "active",
  );
  return (
    <div className="alloy-page">
      <Link className="alloy-back" to="/alloy/communities">
        <ArrowLeft size={17} /> Communities
      </Link>
      <PageTitle
        eyebrow={community.visibility.toUpperCase()}
        title={community.name}
      >
        <div className="alloy-actions">
          {permissions.manageInvites && (
            <button
              className="alloy-secondary"
              onClick={() => setPanel("invite")}
            >
              <Plus size={18} /> Invite
            </button>
          )}
          {permissions.owner && (
            <button
              className="alloy-icon"
              aria-label="Edit community"
              onClick={() => setPanel("edit")}
            >
              <GearSix size={21} />
            </button>
          )}
        </div>
      </PageTitle>
      <p className="alloy-lede">{community.description}</p>
      <CommunityArtwork
        mediaId={community.artworkMediaId}
        name={community.name}
      />
      <ErrorNotice error={state.error || action.error} />
      {!member && (
        <button
          className="alloy-primary"
          disabled={
            action.pending ||
            !!state.data.requested ||
            members.some(
              (m) => m.profileId === person.id && m.state === "requested",
            )
          }
          onClick={() =>
            void action.run(() => alloyApi.communityAction(communityId, "join"))
          }
        >
          {state.data.requested ||
          members.some(
            (m) => m.profileId === person.id && m.state === "requested",
          )
            ? "Membership requested"
            : community.visibility === "restricted"
              ? "Request to join"
              : "Join community"}
        </button>
      )}
      <div className="alloy-community-meta">
        <button onClick={() => setPanel("members")}>
          <UsersThree size={18} />{" "}
          {members.filter((m) => m.state === "active").length} members
        </button>
        {permissions.owner && (
          <button onClick={() => setPanel("roles")}>Manage roles</button>
        )}
        {member && !permissions.owner && (
          <button
            disabled={action.pending}
            onClick={() =>
              void action.run(async () => {
                await alloyApi.communityAction(communityId, "leave");
                navigate("/alloy/communities");
              })
            }
          >
            Leave community
          </button>
        )}
      </div>
      <section className="alloy-section">
        <div className="alloy-section-title">
          <h2>Rooms</h2>
          {permissions.manageRooms && (
            <button onClick={() => setPanel("room")}>
              <Plus size={17} /> Create room
            </button>
          )}
        </div>
        {rooms.length ? (
          <div className="alloy-card-grid">
            {rooms.map((room) => (
              <ConversationCard conversation={room} key={room.id} />
            ))}
          </div>
        ) : (
          <Empty
            title={
              member
                ? "There’s room to begin"
                : "Join to open this community’s rooms"
            }
          >
            {permissions.manageRooms && (
              <button
                className="alloy-secondary"
                onClick={() => setPanel("room")}
              >
                Create a room
              </button>
            )}
          </Empty>
        )}
      </section>
      {permissions.manageInvites && invites.length > 0 && (
        <section className="alloy-section">
          <div className="alloy-section-title">
            <h2>Invitations</h2>
          </div>
          <div className="alloy-panel alloy-stack">
            {invites.map((invite) => (
              <div className="alloy-list-row" key={invite.id}>
                <div>
                  <strong>Invitation</strong>
                  <p>Expires {humanDate(invite.expiresAt)}</p>
                </div>
                <button
                  className="alloy-secondary"
                  disabled={action.pending || !!invite.revokedAt}
                  onClick={() =>
                    void action.run(() =>
                      alloyApi.revokeInvite(communityId, invite.id),
                    )
                  }
                >
                  {!!invite.revokedAt ? "Revoked" : "Revoke"}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
      {permissions.owner && (
        <div className="alloy-danger-zone">
          <button onClick={() => setPanel("delete")}>Delete community</button>
        </div>
      )}
      {panel === "edit" && (
        <CommunityEditor
          community={community}
          done={state.refresh}
          close={() => setPanel(null)}
        />
      )}
      {panel === "room" && (
        <RoomEditor
          community={community}
          close={() => setPanel(null)}
          done={state.refresh}
        />
      )}
      {panel === "invite" && (
        <InviteCreator
          community={community}
          close={() => setPanel(null)}
          done={state.refresh}
        />
      )}
      {panel === "members" && (
        <MembersPanel
          community={community}
          members={members}
          profiles={
            (state.data as typeof state.data & { profiles?: Person[] })
              .profiles ||
            global.home?.profiles ||
            []
          }
          canManage={permissions.manageMembers}
          close={() => setPanel(null)}
          done={state.refresh}
        />
      )}
      {panel === "roles" && (
        <RolesPanel
          community={community}
          close={() => setPanel(null)}
          done={state.refresh}
        />
      )}
      {panel === "delete" && (
        <Modal title="Delete community" close={() => setPanel(null)}>
          <form
            className="alloy-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void action.run(async () => {
                await alloyApi.communityAction(communityId, "delete");
                navigate("/alloy/communities");
              });
            }}
          >
            <p>
              This removes the community and access to its rooms. Type{" "}
              <strong>{community.name}</strong> to confirm.
            </p>
            <Field label="Community name">
              <input
                value={confirmName}
                onChange={(e) => setConfirmName(e.target.value)}
              />
            </Field>
            <ErrorNotice error={action.error} />
            <button
              className="alloy-danger"
              disabled={confirmName !== community.name || action.pending}
            >
              Delete community
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
function RoomEditor({
  community,
  close,
  done,
}: {
  community: Community;
  close: () => void;
  done: () => Promise<void>;
}) {
  const [subject, setSubject] = useState(""),
    [restrictions, setRestrictions] = useState<Record<string, string[]>>({});
  const action = useAction();
  return (
    <Modal title="Create a room" close={close}>
      <form
        className="alloy-stack"
        onSubmit={(e) => {
          e.preventDefault();
          void action.run(async () => {
            await alloyApi.createRoom(community.id, {
              subject,
              permissions: Object.fromEntries(
                Object.entries(restrictions).filter(([, ids]) => ids.length),
              ),
            });
            await done();
            close();
          });
        }}
      >
        <ErrorNotice error={action.error} />
        <Field label="Room name">
          <input
            autoFocus
            required
            maxLength={100}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />
        </Field>
        <p className="alloy-muted">
          All members can use the room unless you select specific roles below.
        </p>
        {(["read", "send"] as const).map((permission) => (
          <fieldset key={permission}>
            <legend>
              {permission === "read"
                ? "Who can read?"
                : "Who can send messages?"}
            </legend>
            {community.roles.map((role) => (
              <label className="alloy-check" key={role.id}>
                <input
                  type="checkbox"
                  checked={restrictions[permission]?.includes(role.id) || false}
                  onChange={(e) =>
                    setRestrictions((current) => ({
                      ...current,
                      [permission]: e.target.checked
                        ? [...(current[permission] || []), role.id]
                        : (current[permission] || []).filter(
                            (id) => id !== role.id,
                          ),
                    }))
                  }
                />
                {role.name}
              </label>
            ))}
          </fieldset>
        ))}
        <button className="alloy-primary" disabled={action.pending}>
          {action.pending ? "Creating…" : "Create room"}
        </button>
      </form>
    </Modal>
  );
}
function InviteCreator({
  community,
  close,
  done,
}: {
  community: Community;
  close: () => void;
  done: () => Promise<void>;
}) {
  const [hours, setHours] = useState(24),
    [uses, setUses] = useState(1),
    [roles, setRoles] = useState<string[]>(
      community.roles.some((role) => role.id === "member") ? ["member"] : [],
    ),
    [url, setUrl] = useState(""),
    [copied, setCopied] = useState(false);
  const action = useAction();
  return (
    <Modal title={`Invite to ${community.name}`} close={close}>
      <form
        className="alloy-stack"
        onSubmit={(e) => {
          e.preventDefault();
          void action.run(async () => {
            const result = await alloyApi.invite(community.id, {
              expiresInHours: hours,
              maxUses: uses,
              roleIds: roles,
            });
            setUrl(
              `${window.location.origin}/alloy/invites/${encodeURIComponent(result.token)}`,
            );
            await done();
          });
        }}
      >
        <ErrorNotice error={action.error} />
        {url ? (
          <>
            <Field label="Invitation link">
              <input readOnly value={url} onFocus={(e) => e.target.select()} />
            </Field>
            <button
              type="button"
              className="alloy-primary"
              onClick={() =>
                void action.run(async () => {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                })
              }
            >
              {copied ? <Check size={18} /> : <Copy size={18} />}
              {copied ? "Copied" : "Copy invitation"}
            </button>
            <p className="alloy-muted">
              The link expires in {hours} hours and can be used {uses}{" "}
              {uses === 1 ? "time" : "times"}. Anyone you share it with can
              accept it.
            </p>
          </>
        ) : (
          <>
            <div className="alloy-form-row">
              <Field label="Expires after">
                <select
                  value={hours}
                  onChange={(e) => setHours(Number(e.target.value))}
                >
                  <option value={1}>1 hour</option>
                  <option value={24}>24 hours</option>
                  <option value={168}>7 days</option>
                </select>
              </Field>
              <Field label="Maximum uses">
                <input
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={uses}
                  onChange={(e) => setUses(Number(e.target.value))}
                />
              </Field>
            </div>
            <fieldset>
              <legend>Roles on joining</legend>
              {community.roles.map((role) => (
                <label key={role.id} className="alloy-check">
                  <input
                    type="checkbox"
                    checked={roles.includes(role.id)}
                    onChange={(e) =>
                      setRoles(
                        e.target.checked
                          ? [...roles, role.id]
                          : roles.filter((id) => id !== role.id),
                      )
                    }
                  />
                  {role.name}
                </label>
              ))}
            </fieldset>
            <button className="alloy-primary" disabled={action.pending}>
              Create invitation
            </button>
          </>
        )}
      </form>
    </Modal>
  );
}
function MembersPanel({
  community,
  members,
  profiles,
  canManage,
  close,
  done,
}: {
  community: Community;
  members: Member[];
  profiles: Person[];
  canManage: boolean;
  close: () => void;
  done: () => Promise<void>;
}) {
  const person = usePerson()!,
    action = useAction(done),
    [transfer, setTransfer] = useState("");
  return (
    <Modal title="Community members" close={close}>
      <ErrorNotice error={action.error} />
      <div className="alloy-stack">
        {members
          .filter((m) => m.state !== "removed")
          .map((member) => {
            const profile = profiles.find((p) => p.id === member.profileId);
            return (
              <div className="alloy-member" key={member.profileId}>
                <div className="alloy-list-row">
                  <div className="alloy-person">
                    <Avatar person={profile} />
                    <div>
                      <strong>{profile?.name || "Community member"}</strong>
                      <p>
                        {member.profileId === community.ownerId
                          ? "Owner"
                          : member.state === "requested"
                            ? "Requested membership"
                            : member.roleIds
                                .map(
                                  (id) =>
                                    community.roles.find((r) => r.id === id)
                                      ?.name,
                                )
                                .filter(Boolean)
                                .join(", ") || "Member"}
                      </p>
                    </div>
                  </div>
                  {canManage &&
                    member.profileId !== community.ownerId &&
                    member.profileId !== person.id && (
                      <button
                        aria-label={`Remove ${profile?.name || "member"}`}
                        className="alloy-icon"
                        disabled={action.pending}
                        onClick={() =>
                          void action.run(() =>
                            alloyApi.communityAction(
                              community.id,
                              "remove-member",
                              { profileId: member.profileId },
                            ),
                          )
                        }
                      >
                        <X size={19} />
                      </button>
                    )}
                </div>
                {canManage && member.state === "requested" && (
                  <button
                    className="alloy-secondary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() =>
                        alloyApi.communityAction(
                          community.id,
                          "approve-member",
                          { profileId: member.profileId },
                        ),
                      )
                    }
                  >
                    Approve membership
                  </button>
                )}
                {person.id === community.ownerId &&
                  member.state === "active" &&
                  member.profileId !== community.ownerId && (
                    <div className="alloy-role-options">
                      {community.roles.map((role) => (
                        <label className="alloy-check" key={role.id}>
                          <input
                            type="checkbox"
                            disabled={action.pending}
                            checked={member.roleIds.includes(role.id)}
                            onChange={(e) =>
                              void action.run(() =>
                                alloyApi.communityAction(
                                  community.id,
                                  "set-roles",
                                  {
                                    profileId: member.profileId,
                                    roleIds: e.target.checked
                                      ? [...member.roleIds, role.id]
                                      : member.roleIds.filter(
                                          (id) => id !== role.id,
                                        ),
                                  },
                                ),
                              )
                            }
                          />
                          {role.name}
                        </label>
                      ))}
                    </div>
                  )}
                {person.id === community.ownerId &&
                  member.state === "active" &&
                  member.profileId !== person.id && (
                    <button onClick={() => setTransfer(member.profileId)}>
                      Transfer ownership to {profile?.name || "this member"}
                    </button>
                  )}
              </div>
            );
          })}
        {transfer && (
          <div className="alloy-confirm">
            <p>
              Transfer ownership to{" "}
              {profiles.find((p) => p.id === transfer)?.name || "this member"}?
              They will control the community, roles, and deletion.
            </p>
            <div className="alloy-actions">
              <button
                className="alloy-primary"
                disabled={action.pending}
                onClick={() =>
                  void action.run(async () => {
                    await alloyApi.communityAction(community.id, "transfer", {
                      profileId: transfer,
                    });
                    setTransfer("");
                  })
                }
              >
                Transfer ownership
              </button>
              <button onClick={() => setTransfer("")}>Cancel</button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
function RolesPanel({
  community,
  close,
  done,
}: {
  community: Community;
  close: () => void;
  done: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<Role>({
    id: "",
    name: "",
    permissions: ["read", "send"],
  });
  const action = useAction(done);
  return (
    <Modal title="Community roles" close={close}>
      <div className="alloy-stack">
        <div className="alloy-actions">
          {community.roles.map((role) => (
            <button
              className="alloy-secondary"
              key={role.id}
              onClick={() => setEditing({ ...role })}
            >
              {role.name}
            </button>
          ))}
          <button
            onClick={() =>
              setEditing({ id: "", name: "", permissions: ["read", "send"] })
            }
          >
            <Plus size={16} /> New role
          </button>
        </div>
        <form
          className="alloy-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void action.run(async () => {
              await alloyApi.saveRole(community.id, {
                ...editing,
                id: editing.id || undefined,
              });
              setEditing({ id: "", name: "", permissions: ["read", "send"] });
            });
          }}
        >
          <ErrorNotice error={action.error} />
          <Field label="Role name">
            <input
              required
              maxLength={60}
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            />
          </Field>
          <fieldset>
            <legend>Permissions</legend>
            {[
              { id: "read", label: "Read rooms" },
              { id: "send", label: "Send messages" },
              { id: "manageRooms", label: "Manage rooms" },
              { id: "manageMembers", label: "Manage members" },
              { id: "manageInvites", label: "Manage invitations" },
              { id: "manageMessages", label: "Moderate messages" },
            ].map((p) => (
              <label className="alloy-check" key={p.id}>
                <input
                  type="checkbox"
                  checked={editing.permissions.includes(p.id)}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      permissions: e.target.checked
                        ? [...editing.permissions, p.id]
                        : editing.permissions.filter((id) => id !== p.id),
                    })
                  }
                />
                {p.label}
              </label>
            ))}
          </fieldset>
          <button className="alloy-primary" disabled={action.pending}>
            {editing.id ? "Update role" : "Create role"}
          </button>
        </form>
      </div>
    </Modal>
  );
}
export function InviteScreen() {
  const { inviteId = "" } = useParams(),
    navigate = useNavigate(),
    global = useAlloy();
  const state = useResource(() => alloyApi.inviteInfo(inviteId), inviteId),
    action = useAction();
  if (state.loading) return <Loading label="Opening invitation…" />;
  return (
    <div className="alloy-page alloy-narrow">
      <ErrorNotice
        error={state.error || action.error}
        retry={() => void state.refresh()}
      />
      {state.data && (
        <div className="alloy-panel alloy-stack">
          <span className="alloy-eyebrow">YOU’RE INVITED</span>
          <h1>{state.data.community.name}</h1>
          <p>{state.data.community.description}</p>
          <p className="alloy-muted">
            Expires {humanDate(state.data.invite.expiresAt)}
          </p>
          <button
            className="alloy-primary"
            disabled={
              action.pending ||
              Date.parse(state.data.invite.expiresAt) < Date.now()
            }
            onClick={() =>
              void action.run(async () => {
                const result = await alloyApi.acceptInvite(inviteId);
                await global.refresh();
                navigate(
                  `/alloy/communities/${result.communityId || state.data!.community.id}`,
                );
              })
            }
          >
            {Date.parse(state.data.invite.expiresAt) < Date.now()
              ? "Invitation expired"
              : action.pending
                ? "Joining…"
                : "Accept invitation"}
          </button>
          <Link to="/alloy">Back to your space</Link>
        </div>
      )}
    </div>
  );
}
