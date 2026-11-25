import { useState } from "react";
import { Check, Copy, DotsThree, Plus } from "@phosphor-icons/react";
import { alloyApi, assignableRole, type Community } from "./api";
import { useAction, humanDate } from "./state";
import { ConfirmDialog, ErrorNotice, Field, Select } from "./ui";
import { useActivePage, useCommunityDraft, invitationDate } from "./communityShared";
import { permissionLabels } from "./CommunityRoles";
import { ActionPopover } from "./ActionPopover";

export function Invitations({
  community,
  invites,
  done,
  create
}: {
  community: Community;
  invites: Awaited<ReturnType<typeof alloyApi.community>>["invites"];
  done: () => Promise<void>;
  create: () => void;
}) {
  const action = useAction(done);
  const [revoking, setRevoking] = useState<string>();
  return (
    <div className="alloy-hub-invitations">
      <section>
        <div className="alloy-section-title">
          <h2>Invitations</h2>
          <button type="button" className="alloy-primary" onClick={create}>
            <Plus size={20} />
            Create Invitation
          </button>
        </div>
        <ErrorNotice error={action.error} />
        {invites.length ? (
          <div className="alloy-hub-invitation-table" role="table" aria-label="Invitations">
            <div role="row" className="alloy-hub-invitation-heading">
              <span role="columnheader">Invitation</span>
              <span role="columnheader">Expiry</span>
              <span role="columnheader">Uses</span>
              <span role="columnheader">Status</span>
              <span role="columnheader" aria-label="Actions" />
            </div>
            {invites.map(invite => {
              const status = invite.revokedAt
                ? "Revoked"
                : Date.parse(invite.expiresAt) <= Date.now()
                  ? "Expired"
                  : invite.maxUses !== undefined && (invite.uses || 0) >= invite.maxUses
                    ? "Fully Used"
                    : "Active";
              return (
                <div role="row" key={invite.id}>
                  <strong role="cell">
                    {invite.token ? `Code ${invite.token.slice(0, 8)}…` : "Invitation Link"}
                  </strong>
                  <span role="cell">
                    <time dateTime={invite.expiresAt} title={humanDate(invite.expiresAt)}>
                      {invitationDate(invite.expiresAt)}
                    </time>
                  </span>
                  <span role="cell">
                    {invite.maxUses !== undefined
                      ? `${invite.uses || 0} of ${invite.maxUses}`
                      : "—"}
                  </span>
                  <span role="cell">
                    <span className="alloy-hub-invite-status" data-state={status.toLowerCase()}>
                      {status}
                    </span>
                  </span>
                  <span role="cell">
                    {status === "Active" && (
                      <InvitationMenu
                        revoke={() => setRevoking(invite.id)}
                        pending={action.pending}
                      />
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="alloy-muted">No invitations have been created.</p>
        )}
      </section>
      {revoking && (
        <ConfirmDialog
          title="Revoke Invitation"
          confirmLabel="Revoke Invitation"
          pending={action.pending}
          error={action.error}
          close={() => setRevoking(undefined)}
          confirm={() =>
            void action.run(async () => {
              await alloyApi.revokeInvite(community.id, revoking);
              setRevoking(undefined);
            })
          }
        >
          <p>Revoke this invitation? Anyone who has the link will no longer be able to join with it.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

function InvitationMenu({ revoke, pending }: { revoke: () => void; pending: boolean }) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  return (
    <>
      <button
        type="button"
        className="alloy-icon"
        aria-label="Invitation Actions"
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        onClick={event => setAnchor(event.currentTarget)}
      >
        <DotsThree size={22} weight="bold" />
      </button>
      <ActionPopover
        anchor={anchor}
        title="Invitation Actions"
        close={() => setAnchor(null)}
        menu
        topLayer
      >
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          className="alloy-danger"
          disabled={pending}
          onClick={() => {
            setAnchor(null);
            revoke();
          }}
        >
          Revoke Invitation
        </button>
      </ActionPopover>
    </>
  );
}

export function InviteCreator({
  community,
  done,
  close
}: {
  community: Community;
  done: () => Promise<void>;
  close: () => void;
}) {
  const draft = useCommunityDraft(`${community.id}/settings/invitations`, {
    hours: 24,
    uses: 1,
    roles: community.roles.some(role => role.id === "member") ? ["member"] : ([] as string[])
  });
  const { hours, uses } = draft.value;
  const roles = draft.value.roles.filter(id => id !== "owner");
  const [url, setUrl] = useState(""),
    [copied, setCopied] = useState(false);
  const action = useAction();
  const active = useActivePage();
  return (
    <form
      className="alloy-hub-drawer-form alloy-hub-invitation-form"
      aria-label="Create Invitation"
      aria-busy={action.pending}
      onSubmit={event => {
        event.preventDefault();
        if (url) return;
        void action.run(async () => {
          const result = await alloyApi.invite(community.id, {
            expiresInHours: hours,
            maxUses: uses,
            roleIds: roles
          });
          if (active.current)
            setUrl(`${window.location.origin}/alloy/invites/${encodeURIComponent(result.token)}`);
          draft.clear();
          if (active.current) await done();
        });
      }}
    >
      <ErrorNotice error={action.error || draft.error} />
      {url ? (
        <>
          <Field label="Invitation Link">
            <input readOnly value={url} onFocus={event => event.target.select()} />
          </Field>
          <div className="alloy-actions">
            <button
              type="button"
              className="alloy-primary"
              disabled={action.pending}
              onClick={() =>
                void action.run(async () => {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                })
              }
            >
              {copied ? <Check size={18} /> : <Copy size={18} />}
              {copied ? "Copied" : "Copy Invitation"}
            </button>
            <button
              type="button"
              className="alloy-secondary"
              onClick={() => {
                setUrl("");
                setCopied(false);
              }}
            >
              Create Another Invitation
            </button>
          </div>
          <p className="alloy-muted">
            The link expires in {hours} hours and can be used {uses} {uses === 1 ? "time" : "times"}
            . Anyone you share it with can accept it.
          </p>
        </>
      ) : (
        <fieldset className="alloy-stack alloy-form-fields" disabled={action.pending}>
          <div className="alloy-stack">
            <Field label="Expires After">
              <Select
                value={String(hours)}
                onChange={event =>
                  draft.update(current => ({
                    ...current,
                    hours: Number(event.target.value)
                  }))
                }
              >
                <option value={1}>1 Hour</option>
                <option value={24}>24 Hours</option>
                <option value={168}>7 Days</option>
              </Select>
            </Field>
            <Field label="Maximum Uses">
              <input
                type="number"
                min={1}
                max={100}
                required
                value={uses}
                onChange={event =>
                  draft.update(current => ({
                    ...current,
                    uses: Number(event.target.value)
                  }))
                }
              />
            </Field>
          </div>
          <fieldset className="alloy-invitation-roles">
            <legend>Roles on Joining</legend>
            <div className="alloy-invitation-role-options">
              {community.roles.filter(assignableRole).map(role => (
                <label key={role.id} className="alloy-invitation-role-option">
                  <input
                    type="checkbox"
                    checked={roles.includes(role.id)}
                    onChange={event =>
                      draft.update(current => ({
                        ...current,
                        roles: event.target.checked
                          ? [...current.roles, role.id]
                          : current.roles.filter(id => id !== role.id)
                      }))
                    }
                  />
                  <span>
                    {role.name}
                    <small>
                      {role.permissions
                        .filter(permission => permission !== "call")
                        .map(permission => permissionLabels[permission] || permission)
                        .join(", ") || "No permissions"}
                    </small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="alloy-hub-role-explanation">
            People accepting this link receive these roles and their permissions.
          </p>
        </fieldset>
      )}
      <footer className="alloy-hub-drawer-footer">
        <button type="button" className="alloy-secondary" disabled={action.pending} onClick={close}>
          {url ? "Done" : "Cancel"}
        </button>
        {!url && (
          <button className="alloy-primary" disabled={action.pending}>
            {action.pending ? "Creating…" : "Create Invitation"}
          </button>
        )}
      </footer>
    </form>
  );
}
