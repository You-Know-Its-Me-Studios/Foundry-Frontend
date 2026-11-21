import { useState } from "react";
import { Link, useNavigate } from "./ApplicationNavigation";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { projectMembership, type OwnershipTransfer } from "../services/projectMembership";
import type { Project } from "../domain/models";
import { Badge, Confirm, DateLabel, ErrorBox, Field, Modal } from "./ui";
import { PersonSelect } from "./PersonSelect";
import { PageNavigation } from "./PageNavigation";
import { SectionLoader } from "./loading/Loaders";
import { SellingRequirements } from "./SellingRequirements";
import { ServiceError } from "../domain/models";

const preserved =
  "Contributions, credits, accepted agreements and membership history are preserved. This does not cancel paid commitments or erase obligations.";

export function ProjectTeamLifecycle({ project }: { project: Project }) {
  const person = usePerson()!,
    task = useTask(),
    navigate = useNavigate();
  const [dialog, setDialog] = useState<{
      action: "leave" | "transfer";
      requestId: string;
    }>(),
    [target, setTarget] = useState("");
  const owner = project.ownerId === person.id;
  return (
    <div className="form-stack">
      <p className="small muted">{preserved}</p>
      <div className="actions">
        <button
          className={owner ? "button subtle" : "button danger"}
          onClick={() => {
            setTarget("");
            setDialog({
              action: owner ? "transfer" : "leave",
              requestId: crypto.randomUUID()
            });
          }}
        >
          {owner ? "Propose Ownership Transfer" : "Leave Project"}
        </button>
        {owner && (
          <Link className="text-link" to="/workspace">
            Review Ownership Proposals in Your Workspace
          </Link>
        )}
      </div>
      {dialog?.action === "leave" && (
        <Confirm
          title="Leave This Project?"
          body={`You will leave the current team and may lose workspace access. ${preserved}`}
          confirmLabel="Leave Project"
          onClose={() => setDialog(undefined)}
          onConfirm={async () => {
            await projectMembership.leave(project.id, dialog.requestId);
            navigate("/workspace/projects?tab=joined");
          }}
        />
      )}
      {dialog?.action === "transfer" && (
        <Modal title="Propose Ownership Transfer" onClose={() => setDialog(undefined)}>
          <form
            className="form-stack"
            onSubmit={event => {
              event.preventDefault();
              void task.run(async () => {
                await projectMembership.propose(project.id, target, dialog.requestId);
                setDialog(undefined);
              }, "Ownership transfer proposed. The recipient must accept before ownership changes.");
            }}
          >
            <p>
              Ownership stays with you until the selected person accepts the current proposal.
              Proposing a transfer does not grant project access.
            </p>
            <p className="small muted">{preserved}</p>
            <Field label="Proposed New Owner" required>
              <PersonSelect
                value={target}
                exclude={person.id}
                onChange={setTarget}
                required
                disabled={task.pending}
              />
            </Field>
            <ErrorBox error={task.error} />
            <button className="button" disabled={task.pending || !target}>
              {"Send Ownership Proposal"}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

export function RemoveProjectMember({
  projectId,
  membershipId
}: {
  projectId: string;
  membershipId: string;
}) {
  const [confirmation, setConfirmation] = useState<string>();
  return (
    <>
      <button className="button danger small" onClick={() => setConfirmation(crypto.randomUUID())}>
        Remove Member
      </button>
      {confirmation && (
        <Confirm
          title="Remove This Project Member?"
          body={`Their current project membership will end. ${preserved}`}
          confirmLabel="Remove Member"
          onClose={() => setConfirmation(undefined)}
          onConfirm={() => projectMembership.remove(projectId, membershipId, confirmation)}
        />
      )}
    </>
  );
}

export function OwnershipTransfers() {
  const person = usePerson()!,
    { refresh } = useApp();
  const [page, setPage] = useState(1),
    [confirmation, setConfirmation] = useState<{
      transfer: OwnershipTransfer;
      requestId: string;
      action: "accept" | "withdraw";
    }>(),
    // A paid project's new owner signs the Commercial Access Agreement here, then the same acceptance resumes.
    [signing, setSigning] = useState<{ transfer: OwnershipTransfer; requestId: string }>();
  const state = useExpansion(`project-ownership-transfers:${person.id}:${page}`, () =>
    projectMembership.transfers(page)
  );
  if (!state.loading && !state.error && !state.data?.items.length) return null;
  return (
    <section className="panel form-stack project-membership-panel">
      <h2>Project Ownership Proposals</h2>
      <ErrorBox error={state.error} retry={() => void state.refresh()} />
      {state.loading && !state.data && <SectionLoader label="Loading Ownership Proposals…" />}
      {state.data?.items.map(item => (
        <article className="record-row" key={item.id}>
          <div>
            <h3>{item.projectName}</h3>
            <p>
              {item.targetProfileId === person.id ? "Proposed to You" : "Your Proposal"} ·{" "}
              <DateLabel value={item.createdAt} />
            </p>
            <Badge>
              {item.status === "pending"
                ? "Awaiting Acceptance"
                : item.status === "accepted"
                  ? "Accepted"
                  : item.status === "withdrawn"
                    ? "Withdrawn"
                    : "Superseded"}
            </Badge>
          </div>
          {item.status === "pending" && item.targetProfileId === person.id && (
            <button
              className="button"
              onClick={() =>
                setConfirmation({
                  transfer: item,
                  requestId: crypto.randomUUID(),
                  action: "accept"
                })
              }
            >
              Review Ownership Acceptance
            </button>
          )}
          {item.status === "pending" && item.fromProfileId === person.id && (
            <button
              className="button subtle"
              onClick={() =>
                setConfirmation({
                  transfer: item,
                  requestId: crypto.randomUUID(),
                  action: "withdraw"
                })
              }
            >
              Withdraw Ownership Proposal
            </button>
          )}
          {item.status === "accepted" && (
            <Link className="text-link" to={`/manage/${item.projectId}/team`}>
              Open Project Team
            </Link>
          )}
        </article>
      ))}
      {state.data && (
        <PageNavigation
          {...state.data}
          pending={state.loading}
          onPage={setPage}
          label="Ownership Proposal Pages"
        />
      )}
      {confirmation && (
        <Confirm
          title={
            confirmation.action === "withdraw"
              ? `Withdraw the Ownership Proposal for ${confirmation.transfer.projectName}?`
              : `Accept Ownership of ${confirmation.transfer.projectName}?`
          }
          body={
            confirmation.action === "withdraw"
              ? `This withdraws only the unaccepted proposal. It does not reverse an accepted transfer. ${preserved}`
              : `This transfers ownership only if the proposal and current owner's authority are still valid. ${preserved}`
          }
          intent={confirmation.action === "withdraw" ? "neutral" : "primary"}
          confirmLabel={
            confirmation.action === "withdraw" ? "Withdraw Proposal" : "Accept Project Ownership"
          }
          onClose={() => setConfirmation(undefined)}
          onConfirm={async () => {
            try {
              await projectMembership[confirmation.action](
                confirmation.transfer.id,
                confirmation.requestId
              );
            } catch (error) {
              if (confirmation.action === "accept" && error instanceof ServiceError && error.fields.commercialAccess) {
                setSigning({ transfer: confirmation.transfer, requestId: crypto.randomUUID() });
                setConfirmation(undefined);
                return;
              }
              throw error;
            }
            await refresh();
            await state.refresh();
          }}
        />
      )}
      {signing && (
        <SellingRequirements
          commercial
          close={() => setSigning(undefined)}
          resume={async () => {
            await projectMembership.accept(signing.transfer.id, signing.requestId);
            await refresh();
            await state.refresh();
          }}
        />
      )}
    </section>
  );
}

export function ProjectMembershipHistory({ projectId }: { projectId?: string }) {
  const person = usePerson()!,
    [page, setPage] = useState(1);
  const state = useExpansion(
    `project-membership-history:${person.id}:${projectId || "own"}:${page}`,
    () => projectMembership.history(projectId, page)
  );
  if (!state.loading && !state.error && !state.data?.items.length) return null;
  const labels = {
    leave: "Left Project",
    remove: "Membership Ended by Owner",
    "ownership-proposed": "Ownership Proposed",
    "ownership-transferred": "Ownership Transferred",
    "ownership-withdrawn": "Ownership Proposal Withdrawn"
  };
  return (
    <section className="panel form-stack project-membership-panel">
      <h2>{projectId ? "Membership & Ownership History" : "Previous Project Memberships"}</h2>
      <p className="small muted">
        This records previous participation. It does not restore unavailable project access or
        change accepted commitments.
      </p>
      <ErrorBox error={state.error} retry={() => void state.refresh()} />
      {state.loading && !state.data && <SectionLoader label="Loading Membership History…" />}
      {state.data?.items.map(item => (
        <article className="record-row" key={item.id}>
          <div>
            <h3>{item.projectName || labels[item.kind]}</h3>
            <p>
              {labels[item.kind]} · <DateLabel value={item.at} />
            </p>
            {item.membership && (
              <p>
                {item.membership.title} · Joined <DateLabel value={item.membership.joinedAt} />
              </p>
            )}
            {item.membership?.offerId && (
              <Link className="text-link" to={`/workspace/offers/${item.membership.offerId}`}>
                Accepted Agreement · R{item.membership.acceptedRevision}
              </Link>
            )}
          </div>
          <Link className="text-link" to={`/projects/${item.projectId}`}>
            Current Project Page
          </Link>
        </article>
      ))}
      {state.data && (
        <PageNavigation
          {...state.data}
          pending={state.loading}
          onPage={setPage}
          label="Membership History Pages"
        />
      )}
    </section>
  );
}
