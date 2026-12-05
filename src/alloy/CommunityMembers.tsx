import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CaretDown,
  DotsThree,
  LockSimple,
  MagnifyingGlass,
  UsersThree,
  X
} from "@/components/icons";
import { alloyPath } from "../domain/origins";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { usePerson } from "../app/state";
import {
  alloyApi,
  assignableRole,
  type Community,
  type Member,
  type Person,
  type Role
} from "./api";
import { useAction } from "./state";
import { Avatar, ConfirmDialog, Empty, ErrorNotice, Field, Select } from "./ui";
import { useActivePage } from "./communityShared";
import { ActionPopover } from "./ActionPopover";

export function TransferOwnership({
  community,
  members,
  profiles,
  done
}: {
  community: Community;
  members: Member[];
  profiles: Person[];
  done: () => Promise<void>;
}) {
  const person = usePerson()!,
    navigate = useNavigate(),
    action = useAction(),
    active = useActivePage();
  const [recipientId, setRecipientId] = useState("");
  const [review, setReview] = useState(false);
  const eligible = members
    .filter(member => member.state === "active" && member.profileId !== community.ownerId)
    .flatMap(member => {
      const profile = profiles.find(profile => profile.id === member.profileId);
      return profile ? [profile] : [];
    });
  const recipient = eligible.find(profile => profile.id === recipientId);
  if (person.id !== community.ownerId)
    return <ErrorNotice error="Only the current hub owner can transfer ownership." />;
  return (
    <section className="alloy-stack alloy-hub-transfer" aria-label="Transfer Ownership">
      <ErrorNotice error={action.error} />
      {!eligible.length ? (
        <>
          <p>Add another member to transfer ownership.</p>
          <div className="alloy-actions">
            <Link
              className="alloy-secondary"
              to={alloyPath(`/alloy/communities/${community.id}/settings/invitations`)}
            >
              Invite Member
            </Link>
          </div>
        </>
      ) : (
        <form
          className="alloy-stack"
          onSubmit={event => {
            event.preventDefault();
            if (!recipient || action.pending) return;
            if (!review) {
              setReview(true);
              return;
            }
            void action.run(async () => {
              await alloyApi.communityAction(community.id, "transfer", { profileId: recipient.id });
              if (active.current)
                navigate(alloyPath(`/alloy/communities/${community.id}/settings/members`), {
                  replace: true
                });
              await done();
            });
          }}
        >
          <Field label="New Owner">
            {review && recipient ? (
              <div className="alloy-hub-transfer-recipient">
                <Avatar person={recipient} />
                <span>
                  {recipient.name}
                  {recipient.handle && ` (@${recipient.handle})`}
                </span>
                <LockSimple size={20} />
              </div>
            ) : (
              <Select
                value={recipientId}
                disabled={action.pending}
                onChange={event => {
                  setRecipientId(event.target.value);
                  setReview(false);
                }}
              >
                <option value="" disabled>
                  Select a Member
                </option>
                {eligible.map(profile => (
                  <option key={profile.id} value={profile.id}>
                    {profile.name}
                    {profile.handle ? ` (@${profile.handle})` : ""}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {review && recipient && (
            <div
              className="alloy-stack alloy-hub-transfer-review"
              role="region"
              aria-label="Confirm Ownership Transfer"
            >
              <h2>Confirm Transfer</h2>
              <div className="alloy-hub-transfer-people">
                <div>
                  <Avatar person={person} />
                  <span>Current Owner · {person.name}</span>
                </div>
                <ArrowRight size={26} />
                <div>
                  <Avatar person={recipient} />
                  <span>New Owner · {recipient.name}</span>
                </div>
              </div>
              <p>
                {recipient.name} will become the owner of {community.name}. You will no longer have
                owner permissions.
              </p>
              <button
                type="button"
                className="alloy-secondary"
                disabled={action.pending}
                onClick={() => setReview(false)}
              >
                Change Member
              </button>
            </div>
          )}
          <div className="alloy-actions">
            <button className="alloy-primary" disabled={!recipient || action.pending}>
              {action.pending ? "Transferring…" : review ? (
                "Transfer Ownership"
              ) : (
                "Review Transfer"
              )}
            </button>
            <Link
              className="alloy-secondary"
              aria-disabled={action.pending || undefined}
              onClick={event => {
                if (action.pending) event.preventDefault();
              }}
              to={alloyPath(`/alloy/communities/${community.id}/settings`)}
            >
              Cancel
            </Link>
          </div>
        </form>
      )}
    </section>
  );
}

export function MembersPanel({
  community,
  members,
  profiles,
  canManage,
  query,
  search,
  done
}: {
  community: Community;
  members: Member[];
  profiles: Person[];
  canManage: boolean;
  query: string;
  search: (value: string) => void;
  done: () => Promise<void>;
}) {
  const person = usePerson()!,
    action = useAction(done);
  const [input, setInput] = useState(query);
  useEffect(() => setInput(query), [query]);
  const [editing, setEditing] = useState<string | null>(null),
    [roles, setRoles] = useState<string[]>([]),
    [removing, setRemoving] = useState<{ profileId: string; name: string }>();
  const matching = members.filter(member => member.state !== "removed");
  const requests = matching.filter(member => member.state === "requested"),
    current = matching.filter(member => member.state === "active");
  function identity(member: Member) {
    const profile = profiles.find(profile => profile.id === member.profileId);
    return (
      <div className="alloy-person">
        <Avatar person={profile} />
        <div>
          <strong>{profile?.name || "Hub member"}</strong>
          {profile?.handle && <p>@{profile.handle}</p>}
        </div>
      </div>
    );
  }
  return (
    <section aria-label="Hub Members" className="alloy-hub-members">
      <div className="alloy-section-title">
        <p className="alloy-muted">Roles control what members can do in this Hub.</p>
        {community.permissions?.manageInvites && (
          <Link
            className="alloy-primary"
            to={alloyPath(
              `/alloy/communities/${community.id}/settings/invitations?create=invitation`
            )}
          >
            Invite Member
          </Link>
        )}
      </div>
      <form
        className="alloy-hub-search"
        onSubmit={event => {
          event.preventDefault();
          search(input.trim());
        }}
      >
        <MagnifyingGlass size={20} />
        <input
          type="search"
          aria-label="Search Members"
          placeholder="Search members…"
          maxLength={200}
          value={input}
          onChange={event => setInput(event.target.value)}
        />
        {input && (
          <button
            type="button"
            className="alloy-icon"
            aria-label="Clear Member Search"
            onClick={() => {
              setInput("");
              search("");
            }}
          >
            <X size={18} />
          </button>
        )}
      </form>
      <ErrorNotice error={action.error} />
      {!!requests.length && (
        <details open className="alloy-hub-member-requests">
          <summary>
            <CaretDown size={20} />
            Membership Requests · {requests.length}
          </summary>
          {requests.map(member => (
            <div className="alloy-hub-member-row" key={member.profileId}>
              {identity(member)}
              <span className="alloy-hub-type">Requested membership</span>
              {canManage && (
                <div className="alloy-actions">
                  <button
                    className="alloy-primary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() =>
                        alloyApi.communityAction(community.id, "approve-member", {
                          profileId: member.profileId
                        })
                      )
                    }
                  >
                    Approve
                  </button>
                  <button
                    className="alloy-secondary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() =>
                        alloyApi.communityAction(community.id, "remove-member", {
                          profileId: member.profileId
                        })
                      )
                    }
                  >
                    Decline
                  </button>
                </div>
              )}
            </div>
          ))}
        </details>
      )}
      <h3>Members · {current.length}</h3>
      <div className="alloy-hub-member-list">
        {current.map(member => {
          const profile = profiles.find(profile => profile.id === member.profileId),
            isOwner = member.profileId === community.ownerId;
          return (
            <div
              className="alloy-hub-member-row"
              data-editing={editing === member.profileId}
              key={member.profileId}
            >
              {identity(member)}
              {editing === member.profileId ? (
                <div className="alloy-hub-member-role-editor">
                  <div className="alloy-role-options">
                    {community.roles.filter(assignableRole).map(role => (
                      <label className="alloy-check" key={role.id}>
                        <input
                          type="checkbox"
                          disabled={action.pending}
                          checked={roles.includes(role.id)}
                          onChange={event =>
                            setRoles(previous =>
                              event.target.checked
                                ? [...previous, role.id]
                                : previous.filter(id => id !== role.id)
                            )
                          }
                        />
                        {role.name}
                      </label>
                    ))}
                  </div>
                  <button
                    className="alloy-primary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(async () => {
                        await alloyApi.communityAction(community.id, "set-roles", {
                          profileId: member.profileId,
                          roleIds: roles
                        });
                        setEditing(null);
                      })
                    }
                  >
                    {"Save Roles"}
                  </button>
                  <button
                    className="alloy-secondary"
                    disabled={action.pending}
                    onClick={() => setEditing(null)}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <>
                  <div className="alloy-hub-member-role-chips">
                    {isOwner ? (
                      <span className="alloy-hub-type">Owner</span>
                    ) : (
                      member.roleIds
                        .map(id => community.roles.find(role => role.id === id))
                        .filter((role): role is Role => !!role)
                        .map(role => (
                          <span className="alloy-hub-type" key={role.id}>
                            {role.name}
                          </span>
                        ))
                    )}
                  </div>
                  {
                    <MemberMenu
                      profileId={member.profileId}
                      name={profile?.name || "Member"}
                      pending={action.pending}
                      edit={
                        person.id === community.ownerId && !isOwner
                          ? () => {
                              setEditing(member.profileId);
                              setRoles(
                                member.roleIds.filter(id =>
                                  community.roles.some(
                                    role => role.id === id && assignableRole(role)
                                  )
                                )
                              );
                            }
                          : undefined
                      }
                      remove={
                        canManage && !isOwner && person.id !== member.profileId
                          ? () =>
                              setRemoving({
                                profileId: member.profileId,
                                name: profile?.name || "this member"
                              })
                          : undefined
                      }
                    />
                  }
                </>
              )}
            </div>
          );
        })}
      </div>
      {!matching.length && (
        <Empty
          icon={query ? MagnifyingGlass : UsersThree}
          title={query ? "No Members Match This Search" : "No Members to Display"}
        />
      )}
      {removing && (
        <ConfirmDialog
          title="Remove Member"
          confirmLabel="Remove Member"
          pending={action.pending}
          error={action.error}
          close={() => setRemoving(undefined)}
          confirm={() =>
            void action.run(async () => {
              await alloyApi.communityAction(community.id, "remove-member", {
                profileId: removing.profileId
              });
              setRemoving(undefined);
            })
          }
        >
          <p>Remove {removing.name} from {community.name}? They will no longer have access to it.</p>
        </ConfirmDialog>
      )}
    </section>
  );
}
function MemberMenu({
  profileId,
  name,
  pending,
  edit,
  remove
}: {
  profileId: string;
  name: string;
  pending: boolean;
  edit?: () => void;
  remove?: () => void;
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  return (
    <>
      <button
        type="button"
        className="alloy-icon"
        aria-label={`Member Actions: ${name}`}
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        onClick={event => setAnchor(event.currentTarget)}
      >
        <DotsThree size={22} weight="bold" />
      </button>
      <ActionPopover
        anchor={anchor}
        title="Member Actions"
        close={() => setAnchor(null)}
        menu
        topLayer
      >
        <Link
          role="menuitem"
          tabIndex={-1}
          to={`/people/${encodeURIComponent(profileId)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          View Profile <ArrowUpRight size={16} />
        </Link>
        {edit && (
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={pending}
            onClick={() => {
              setAnchor(null);
              edit();
            }}
          >
            Edit Roles
          </button>
        )}
        {remove && (
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            className="alloy-danger"
            disabled={pending}
            onClick={() => {
              setAnchor(null);
              remove();
            }}
          >
            Remove Member
          </button>
        )}
      </ActionPopover>
    </>
  );
}
