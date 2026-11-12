import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { LockSimple, Plus, UsersThree } from "@phosphor-icons/react";
import { alloyPath } from "../domain/origins";
import { Link } from "../components/ApplicationNavigation";
import { InlineLoader } from "../components/loading/Loaders";
import { alloyApi, assignableRole, type Community, type Role } from "./api";
import { useAction } from "./state";
import { ErrorNotice, Field } from "./ui";
import { useActivePage, useCommunityDraft } from "./communityShared";

export const permissionLabels: Record<string, string> = {
  read: "Read Rooms",
  send: "Send Messages",
  call: "Calls (Unavailable)",
  manageRooms: "Manage Rooms",
  manageMembers: "Manage Members",
  manageInvites: "Manage Invitations",
  manageMessages: "Moderate Messages"
};

export function RolesPanel({
  community,
  done
}: {
  community: Community;
  done: () => Promise<void>;
}) {
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<Role | null>(
    () =>
      community.roles.find(role => role.id === params.get("role")) ||
      community.roles.find(role => !assignableRole(role)) ||
      community.roles[0] ||
      null
  );
  const [creating, setCreating] = useState(params.get("role") === "new");
  const [pending, setPending] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const selectedRoleId = params.get("role");
  const currentRoles = useRef(community.roles);
  currentRoles.current = community.roles;
  const role = community.roles.find(role => role.id === selected?.id) || selected;
  const editableRole = creating ? undefined : role || undefined;
  const roles = [...community.roles].sort(
    (a, b) => Number(assignableRole(a)) - Number(assignableRole(b))
  );
  useEffect(() => {
    if (creating) nameInput.current?.focus();
  }, [creating]);
  useEffect(() => {
    const id = selectedRoleId;
    setCreating(id === "new");
    if (id !== "new") {
      const current =
        currentRoles.current.find(item => item.id === id) ||
        (!id
          ? currentRoles.current.find(item => !assignableRole(item)) || currentRoles.current[0]
          : undefined);
      if (current) setSelected(current);
    }
  }, [selectedRoleId]);
  function selectRole(id: string) {
    setParams(
      current => {
        const next = new URLSearchParams(current);
        next.set("role", id);
        return next;
      },
      { replace: true }
    );
  }
  return (
    <section aria-label="Hub Roles" className="alloy-hub-roles">
      <div className="alloy-section-title">
        <div>
          <h2>Roles</h2>
          <p className="alloy-muted">Choose what each role can do within this Hub.</p>
        </div>
        <button
          type="button"
          className="alloy-primary"
          disabled={pending}
          onClick={() => {
            if (creating) nameInput.current?.focus();
            else {
              setCreating(true);
              selectRole("new");
            }
          }}
        >
          <Plus size={20} /> New Role
        </button>
      </div>
      <div className="alloy-hub-role-layout">
        <div>
          <div className="alloy-hub-role-list" aria-label="Hub Roles">
            {roles.map(item => (
              <button
                key={item.id}
                className="alloy-hub-role-option"
                aria-pressed={!creating && role?.id === item.id}
                disabled={pending}
                onClick={() => {
                  setSelected(item);
                  setCreating(false);
                  selectRole(item.id);
                }}
              >
                {assignableRole(item) ? <UsersThree size={22} /> : <LockSimple size={22} />}
                <strong>{item.name}</strong>
                {!assignableRole(item) && <small>Read-only</small>}
              </button>
            ))}
          </div>
          <p className="alloy-hub-owner-note">
            <LockSimple size={22} />
            Owner permissions are managed through ownership.
          </p>
        </div>
        <div className="alloy-hub-role-editor">
          {!creating && role && !assignableRole(role) ? (
            <section className="alloy-stack">
              <h3>Owner · Read-only</h3>
              <Link to={alloyPath(`/alloy/communities/${community.id}/settings/ownership`)}>
                Transfer Ownership
              </Link>
              <fieldset disabled>
                <legend>Permissions (Read-Only)</legend>
                {Object.entries(permissionLabels).map(([id, label]) => (
                  <label key={id} className="alloy-check">
                    <input type="checkbox" checked={role.permissions.includes(id)} readOnly />
                    {label}
                  </label>
                ))}
              </fieldset>
            </section>
          ) : (
            (creating || role) && (
              <RoleEditor
                key={editableRole?.id || "new"}
                communityId={community.id}
                role={editableRole}
                nameInput={nameInput}
                pending={pending}
                setPending={setPending}
                cancel={() => {
                  setCreating(false);
                  if (role) selectRole(role.id);
                }}
                saved={async result => {
                  setSelected(result);
                  setCreating(false);
                  selectRole(result.id);
                  await done();
                }}
              />
            )
          )}
        </div>
      </div>
    </section>
  );
}
function RoleEditor({
  communityId,
  role,
  nameInput,
  pending,
  setPending,
  cancel,
  saved
}: {
  communityId: string;
  role?: Role;
  nameInput: React.RefObject<HTMLInputElement | null>;
  pending: boolean;
  setPending: (pending: boolean) => void;
  cancel: () => void;
  saved: (role: Role) => Promise<void>;
}) {
  // IDs come exclusively from the selected saved role, never from a restored form draft.
  const draft = useCommunityDraft(`${communityId}/settings/roles/${role?.id || "new"}`, {
    name: role?.name || "",
    permissions: role?.permissions || ["read", "send"]
  });
  const action = useAction();
  const active = useActivePage();
  return (
    <form
      className="alloy-stack"
      onSubmit={event => {
        event.preventDefault();
        void action.run(async () => {
          if (!draft.value.name.trim()) throw new Error("Enter a role name.");
          setPending(true);
          try {
            const result = await alloyApi.saveRole(communityId, {
              ...(role ? { id: role.id } : {}),
              name: draft.value.name.trim(),
              permissions: draft.value.permissions
            });
            draft.clear();
            if (active.current) await saved(result);
          } finally {
            setPending(false);
          }
        });
      }}
    >
      <h3>{role ? "Edit Role" : "New Role"}</h3>
      <ErrorNotice error={action.error || draft.error} />
      <Field label="Role Name">
        <input
          ref={nameInput}
          required
          maxLength={100}
          disabled={pending}
          value={draft.value.name}
          onChange={event =>
            draft.update(current => ({
              ...current,
              name: event.target.value
            }))
          }
        />
      </Field>
      {(
        [
          ["Participation", ["read", "send"]],
          ["Management", ["manageRooms", "manageMembers", "manageInvites", "manageMessages"]]
        ] as const
      ).map(([group, ids]) => (
        <fieldset key={group} disabled={pending}>
          <legend>{group}</legend>
          {Object.entries(permissionLabels)
            .filter(([id]) => (ids as readonly string[]).includes(id))
            .map(([id, label]) => (
              <label className="alloy-check" key={id}>
                <input
                  type="checkbox"
                  checked={draft.value.permissions.includes(id)}
                  onChange={event =>
                    draft.update(current => ({
                      ...current,
                      permissions: event.target.checked
                        ? [...current.permissions, id]
                        : current.permissions.filter(value => value !== id)
                    }))
                  }
                />
                {label}
              </label>
            ))}
        </fieldset>
      ))}
      <div className="alloy-actions">
        <button className="alloy-primary" disabled={pending || action.pending}>
          {pending ? <InlineLoader label="Saving…" /> : role ? "Save Role" : "Create Role"}
        </button>
        {
          <button
            type="button"
            className="alloy-secondary"
            disabled={pending}
            onClick={() => {
              draft.update({
                name: role?.name || "",
                permissions: role?.permissions || ["read", "send"]
              });
              draft.clear();
              action.clearError();
              cancel();
            }}
          >
            Cancel
          </button>
        }
      </div>
    </form>
  );
}
