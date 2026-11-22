import { useState } from "react";
import { useExpansion } from "../app/expansion";
import { useTask } from "../app/state";
import type { AccountDeletionBlocker } from "../domain/account-deletion";
import { alloyPath } from "../domain/origins";
import { accountDeletionClient } from "../services/api";
import { Link } from "./ApplicationNavigation";
import { ErrorBox, Modal } from "./ui";

const fullDay = (at: number | string, timeZone?: string) =>
  new Intl.DateTimeFormat("en-US", { dateStyle: "full", ...(timeZone ? { timeZone } : {}) }).format(new Date(at));

function Blockers({ items }: { items: AccountDeletionBlocker[] }) {
  return (
    <ul className="danger-zone-blockers">
      {items.map(item => (
        <li key={`${item.kind}:${item.id}`}>
          <span>{item.title}</span>{" "}
          {item.kind === "hub" ? (
            <a className="text-link" href={alloyPath(`/alloy/communities/${item.id}/settings/ownership`)}>
              Transfer or delete this Hub
            </a>
          ) : item.href ? (
            <Link className="text-link" to={item.href}>
              {item.kind === "project" ? "Manage this project" : "Open"}
            </Link>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Deleting the account: plain confirmation, scheduled for 11:59 pm on the member's last day,
 * and stoppable from here until then. */
export function DangerZone() {
  const state = useExpansion("account-deletion", () => accountDeletionClient.status());
  const task = useTask();
  const [confirming, setConfirming] = useState(false);
  const [stopped, setStopped] = useState<"stopped" | "kept">();
  const data = state.data;
  const run = (work: () => Promise<unknown>) =>
    void task.run(async () => {
      await work();
      await state.refresh();
    });
  const membership = data?.membership;
  const lastDay = membership ? Date.parse(membership.paidThrough) - 1 : Date.now();
  return (
    <section className="account-form-section danger-zone" id="danger-zone" aria-labelledby="danger-zone-title">
      <h2 id="danger-zone-title">Danger Zone</h2>
      <ErrorBox error={state.error || task.error} retry={state.error ? () => void state.refresh() : undefined} />
      {!data ? null : data.scheduled ? (
        <>
          <p role="status">
            <strong>
              Your account will be deleted at 11:59 pm on{" "}
              {fullDay(data.scheduled.deleteAt, data.scheduled.timeZone)} ({data.scheduled.timeZone}).
            </strong>{" "}
            Until then, everything works as usual. You can stop the deletion here at any time before
            then. We emailed you the details.
          </p>
          {data.scheduled.membershipEndsAt && (
            <p>
              Your membership ends on {fullDay(data.scheduled.membershipEndsAt, data.scheduled.timeZone)} and
              does not renew.
            </p>
          )}
          <div className="actions">
            <button
              type="button"
              className="button"
              disabled={task.pending}
              onClick={() => run(async () => { await accountDeletionClient.stop(false); setStopped("stopped"); })}
            >
              Stop Deletion
            </button>
            {data.scheduled.canKeepMembership && (
              <button
                type="button"
                className="button subtle"
                disabled={task.pending}
                onClick={() => run(async () => { await accountDeletionClient.stop(true); setStopped("kept"); })}
              >
                Stop Deletion and Keep My Membership
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          {stopped && (
            <p role="status">
              Your account will not be deleted.{stopped === "kept" ? " Your membership will renew as usual." : ""}
            </p>
          )}
          {data.lastBlocked && (
            <div className="info-box">
              <p>Your account was not deleted, because these still needed to be settled:</p>
              <Blockers items={data.lastBlocked.blockers} />
            </div>
          )}
          <p>Delete your account, your profile and the uploads that go with it.</p>
          {data.blockers.length > 0 && (
            <>
              <p>Before you can delete your account, settle these:</p>
              <Blockers items={data.blockers} />
            </>
          )}
          <button
            type="button"
            className="button danger"
            disabled={task.pending || data.blockers.length > 0}
            onClick={() => setConfirming(true)}
          >
            Delete Account
          </button>
        </>
      )}
      {confirming && data && !data.scheduled && (
        <Modal title="Delete Your Account?" onClose={() => setConfirming(false)}>
          <div className="form-stack danger-zone-confirm">
            <p>
              <strong>Your account will be deleted at 11:59 pm on {fullDay(lastDay)}.</strong>{" "}
              {membership
                ? membership.renews
                  ? `Your membership will not renew. It ends on ${fullDay(lastDay)}, and your account is deleted at the end of that day.`
                  : `Your membership ends on ${fullDay(lastDay)}, and your account is deleted at the end of that day.`
                : "Until then, everything works as usual."}
            </p>
            <h3>Deleted</h3>
            <ul>
              <li>Your sign-in and your profile</li>
              <li>Your settings, saved items, notifications and preferences</li>
              <li>Uploads that buyers do not need</li>
              <li>Projects and Hubs you own that no one else has joined</li>
              <li>Your memberships in other projects and Hubs</li>
              <li>Things you published that no one bought</li>
            </ul>
            <h3>Kept</h3>
            <ul>
              <li>Messages and shared work in other people’s conversations and Hubs, shown as Deleted member</li>
              <li>Orders, receipts, tax records and signed agreements</li>
              <li>Access for anyone who bought from you. Your listings close to new sales.</li>
            </ul>
            <p>You can stop the deletion from this page until then. We will email you the details.</p>
            <ErrorBox error={task.error} />
            <div className="actions">
              <button
                type="button"
                className="button danger"
                disabled={task.pending}
                onClick={() =>
                  run(async () => {
                    await accountDeletionClient.request(Intl.DateTimeFormat().resolvedOptions().timeZone);
                    setStopped(undefined);
                    setConfirming(false);
                  })
                }
              >
                Delete My Account
              </button>
              <button type="button" className="button subtle" onClick={() => setConfirming(false)}>
                Cancel
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
