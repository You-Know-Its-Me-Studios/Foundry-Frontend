import { useId } from "react";
import { useApp, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { Link } from "./ApplicationNavigation";
import { openAlloyConversation } from "../alloy/navigation";
import { DataState } from "./ExpansionUI";
import { DateLabel, ErrorBox, Field } from "./ui";
import {
  DEFAULT_TRIAL_RIGHTS,
  isFixedTrialPay,
  trialPayLabel,
  trialsApi,
  type RoleTrial,
  type ScopedTrial
} from "../services/trials";
import styles from "./ScopedTrial.module.css";

const OPEN = ["offered", "active"];
const blankTrial = (): RoleTrial => ({
  deliverable: "",
  hours: 4,
  windowDays: 7,
  compensation: { kinds: ["unpaid"], negotiable: false, currency: "USD", unpaidCredit: "" },
  rights: DEFAULT_TRIAL_RIGHTS
});

/** Role editor: an optional, bounded first milestone offered before a full offer. */
export function RoleTrialEditor({
  value,
  onChange
}: {
  value?: RoleTrial;
  onChange: (trial: RoleTrial | undefined) => void;
}) {
  const payName = useId();
  const fixed = !!value && isFixedTrialPay(value.compensation);
  const set = (patch: Partial<RoleTrial>) => value && onChange({ ...value, ...patch });
  return (
    <div className={styles.editor}>
      <label className="check-label">
        <input
          type="checkbox"
          checked={!!value}
          onChange={event => onChange(event.target.checked ? blankTrial() : undefined)}
        />
        Offer a Scoped Trial before a full offer
      </label>
      {value && (
        <>
          <p className="small muted">
            A short, paid or credited first milestone. Accepting it opens a shared conversation and
            Workbench for the trial window. If you accept the result, you can send the full offer in
            one step.
          </p>
          <Field label="Trial Deliverable" required hint="10 to 1,000 characters.">
            <textarea
              rows={3}
              maxLength={1000}
              value={value.deliverable}
              placeholder="Controller-ready pause menu with keyboard and gamepad navigation"
              onChange={event => set({ deliverable: event.target.value })}
            />
          </Field>
          <div className={styles.row}>
            <Field label="Expected Hours" required>
              <input
                type="number"
                min={1}
                max={200}
                step={1}
                value={value.hours}
                onChange={event => set({ hours: Number(event.target.value) })}
              />
            </Field>
            <Field label="Window (Days)" required hint="1 to 30 days after acceptance.">
              <input
                type="number"
                min={1}
                max={30}
                step={1}
                value={value.windowDays}
                onChange={event => set({ windowDays: Number(event.target.value) })}
              />
            </Field>
          </div>
          <fieldset className={styles.pay}>
            <legend className="field-label">Trial Compensation</legend>
            <label className="check-label">
              <input
                type="radio"
                name={payName}
                checked={fixed}
                onChange={() =>
                  set({
                    compensation: {
                      kinds: ["cash"],
                      negotiable: false,
                      currency: "USD",
                      cashMin: 150,
                      cashMax: 150,
                      cashBasis: "fixed fee",
                      paymentSchedule: "Within 14 days of the accepted result"
                    }
                  })
                }
              />
              Fixed Amount
            </label>
            <label className="check-label">
              <input
                type="radio"
                name={payName}
                checked={!fixed}
                onChange={() => set({ compensation: blankTrial().compensation })}
              />
              Portfolio Credit
            </label>
          </fieldset>
          {fixed ? (
            <div className={styles.row}>
              <Field label="Amount (USD)" required>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={value.compensation.cashMin ?? ""}
                  onChange={event => {
                    const amount = Number(event.target.value);
                    set({
                      compensation: { ...value.compensation, cashMin: amount, cashMax: amount }
                    });
                  }}
                />
              </Field>
              <Field label="Payment Timing" required>
                <input
                  value={value.compensation.paymentSchedule || ""}
                  onChange={event =>
                    set({
                      compensation: { ...value.compensation, paymentSchedule: event.target.value }
                    })
                  }
                />
              </Field>
            </div>
          ) : (
            <Field label="Credit Given" required>
              <input
                value={value.compensation.unpaidCredit || ""}
                placeholder="Credited as UI Programmer in the game and its store page"
                onChange={event =>
                  set({ compensation: { ...value.compensation, unpaidCredit: event.target.value } })
                }
              />
            </Field>
          )}
          <Field label="Rights to the Trial Work" required hint="20 to 2,000 characters.">
            <textarea
              rows={3}
              maxLength={2000}
              value={value.rights}
              onChange={event => set({ rights: event.target.value })}
            />
          </Field>
        </>
      )}
    </div>
  );
}

function TrialTerms({ trial }: { trial: RoleTrial }) {
  return (
    <dl className={styles.terms}>
      <div>
        <dt>Deliverable</dt>
        <dd className="preserve-lines">{trial.deliverable}</dd>
      </div>
      <div>
        <dt>Expected Hours</dt>
        <dd>{trial.hours}</dd>
      </div>
      <div>
        <dt>Window</dt>
        <dd>
          {trial.windowDays} {trial.windowDays === 1 ? "day" : "days"} after acceptance
        </dd>
      </div>
      <div>
        <dt>Compensation</dt>
        <dd>{trialPayLabel(trial.compensation)}</dd>
      </div>
      <div>
        <dt>Rights</dt>
        <dd>{trial.rights}</dd>
      </div>
    </dl>
  );
}

/** The role's Scoped Trial on its public page. */
export function RoleTrialSummary({ trial }: { trial?: RoleTrial }) {
  if (!trial) return null;
  return (
    <section className="detail-section" aria-labelledby="scoped-trial-heading">
      <h2 id="scoped-trial-heading">Scoped Trial</h2>
      <p className="small muted">
        After reviewing your application, the owner may offer this trial first. Accepting it opens a
        shared conversation and Workbench for the trial window.
      </p>
      <TrialTerms trial={trial} />
    </section>
  );
}

const closedCopy: Record<string, string> = {
  declined: "The trial offer was declined.",
  ended: "The owner ended the trial.",
  withdrawn: "The contributor withdrew from the trial.",
  expired: "The trial expired before it was completed."
};

/**
 * The trial for one application or invitation, for both of its parties. The server decides every
 * transition; this shows the current state and the next action available to this viewer.
 */
export function TrialPanel({
  source,
  owner,
  roleTrial,
  canOffer
}: {
  source: { applicationId: string } | { invitationId: string };
  owner: boolean;
  roleTrial?: RoleTrial;
  canOffer: boolean;
}) {
  const { refresh } = useApp(),
    task = useTask();
  const key = "applicationId" in source ? source.applicationId : source.invitationId;
  const state = useExpansion(`scoped-trials:${key}`, () => trialsApi.list(source));
  const trial: ScopedTrial | undefined = state.data?.items[0];
  const act = (action: () => Promise<unknown>, message: string, reloadApp = false) =>
    void task.run(async () => {
      await action();
      await state.refresh();
      if (reloadApp) await refresh();
    }, message);
  if (!trial && !(owner && roleTrial)) return null;
  const offerAgain =
    owner && roleTrial && canOffer && (!trial || !OPEN.includes(trial.status)) && !trial?.upgrade;
  const workspace = trial && ["active", "result accepted"].includes(trial.status) && (
    <button
      type="button"
      className="button subtle full"
      disabled={task.pending}
      onClick={() =>
        void task.run(() => openAlloyConversation(async () => ({ id: trial.conversationId })))
      }
    >
      Open Trial Workspace
    </button>
  );
  return (
    <section className="panel" aria-labelledby={`trial-${key}`}>
      <h2 id={`trial-${key}`}>Scoped Trial</h2>
      <DataState
        loading={state.loading}
        hasData={!!state.data}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {trial ? (
          <div className="form-stack">
            {trial.status === "offered" && (
              <p>
                {owner
                  ? `Waiting for ${trial.counterpart.name} to respond by `
                  : "Respond to this trial offer by "}
                <DateLabel value={trial.respondBy} />.
              </p>
            )}
            {trial.status === "active" && trial.endsAt && (
              <p>
                The trial window ends <DateLabel value={trial.endsAt} />.{" "}
                {owner
                  ? "Accept the result once the contributor shares it on the Workbench."
                  : "Share your result on the Workbench in the trial workspace."}
              </p>
            )}
            {trial.status === "result accepted" && (
              <p>
                {owner ? "You accepted the trial result." : "The owner accepted your trial result."}
              </p>
            )}
            {closedCopy[trial.status] && <p>{closedCopy[trial.status]}</p>}
            <TrialTerms trial={trial.terms} />
            {trial.status === "active" && (
              <div>
                <h3>Shared Work</h3>
                {trial.shared?.length ? (
                  <ul className={styles.work}>
                    {trial.shared.map(item => (
                      <li key={item.versionId}>
                        {item.title} <span className="muted">Iteration {item.version}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="small muted">Nothing shared on the Workbench yet.</p>
                )}
              </div>
            )}
            {trial.result && (
              <div>
                <h3>Accepted Work</h3>
                <ul className={styles.work}>
                  {trial.result.contributions.map(item => (
                    <li key={item.versionId}>
                      {item.title} <span className="muted">Iteration {item.version}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {workspace}
            {trial.status === "offered" && !owner && (
              <div className="actions wrap">
                <button
                  type="button"
                  className="button"
                  disabled={task.pending}
                  onClick={() =>
                    act(() => trialsApi.respond(trial.id, true), "Scoped Trial accepted.")
                  }
                >
                  Accept Trial
                </button>
                <button
                  type="button"
                  className="button subtle"
                  disabled={task.pending}
                  onClick={() =>
                    act(() => trialsApi.respond(trial.id, false), "Scoped Trial declined.")
                  }
                >
                  Decline
                </button>
              </div>
            )}
            {trial.status === "active" && owner && (
              <button
                type="button"
                className="button full"
                disabled={task.pending || !trial.shared?.length}
                onClick={() =>
                  act(() => trialsApi.acceptResult(trial.id), "Trial result accepted.")
                }
              >
                Accept Result
              </button>
            )}
            {OPEN.includes(trial.status) && owner && (
              <button
                type="button"
                className="text-link"
                disabled={task.pending}
                onClick={() =>
                  act(
                    () => trialsApi.end(trial.id),
                    trial.status === "offered" ? "Trial offer withdrawn." : "Scoped Trial ended."
                  )
                }
              >
                {trial.status === "offered" ? "Withdraw Trial Offer" : "End Trial"}
              </button>
            )}
            {trial.status === "active" && !owner && (
              <button
                type="button"
                className="text-link"
                disabled={task.pending}
                onClick={() =>
                  act(() => trialsApi.withdraw(trial.id), "You withdrew from the trial.")
                }
              >
                Withdraw From Trial
              </button>
            )}
            {trial.status === "result accepted" && owner && !trial.upgrade && (
              <button
                type="button"
                className="button full"
                disabled={task.pending}
                onClick={() => act(() => trialsApi.upgrade(trial.id), "Full offer sent.", true)}
              >
                Send Full Offer
              </button>
            )}
            {trial.upgrade && (
              <div className="form-stack">
                {trial.upgrade.joined ? (
                  <p>
                    {owner ? `${trial.counterpart.name} joined the team.` : "You joined the team."}
                  </p>
                ) : owner ? (
                  <p>
                    Full offer sent. It expires <DateLabel value={trial.upgrade.expiresAt} />.
                  </p>
                ) : trial.upgrade.status === "pending" ? (
                  <button
                    type="button"
                    className="button full"
                    disabled={task.pending}
                    onClick={() =>
                      act(
                        () => trialsApi.acceptOffer(trial.id, trial.upgrade!.revision),
                        "Offer accepted. You joined the team.",
                        true
                      )
                    }
                  >
                    Accept Full Offer and Join
                  </button>
                ) : (
                  <p>The full offer is {trial.upgrade.status}.</p>
                )}
                <Link
                  className="text-link"
                  to={`/workspace/offers/${encodeURIComponent(trial.upgrade.offerId)}`}
                >
                  Review the Full Offer
                </Link>
              </div>
            )}
          </div>
        ) : (
          roleTrial && <TrialTerms trial={roleTrial} />
        )}
        {offerAgain && (
          <button
            type="button"
            className="button subtle full"
            disabled={task.pending}
            onClick={() => act(() => trialsApi.offer(source), "Scoped Trial offered.")}
          >
            {trial ? "Offer the Scoped Trial Again" : "Offer Scoped Trial"}
          </button>
        )}
        <ErrorBox error={task.error} />
      </DataState>
    </section>
  );
}
