import { useState } from "react";
import { usePerson, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import {
  workspaceServices,
  type NotificationSettings,
} from "../services/workspace";
import { AccountNavigation } from "../components/JourneyControls";
import { DataState } from "../components/ExpansionUI";
import { PageHead, ErrorBox, Pending } from "../components/ui";
export function NotificationPreferences() {
  const person = usePerson()!,
    state = useExpansion(`notification-preferences:${person.id}`, () =>
      workspaceServices.preferences(),
    );
  return (
    <>
      <PageHead title="Notification Preferences" />
      <AccountNavigation />
      <DataState
        loading={state.loading}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && <PreferencesForm key={person.id} initial={state.data} />}
      </DataState>
    </>
  );
}
function PreferencesForm({ initial }: { initial: NotificationSettings }) {
  const [value, setValue] = useState(initial),
    task = useTask();
  const control = (
    key: keyof NotificationSettings,
    label: string,
    disabled = false,
  ) => (
    <input
      type="checkbox"
      aria-label={label}
      checked={value[key]}
      disabled={disabled}
      onChange={(e) => setValue({ ...value, [key]: e.target.checked })}
    />
  );
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault();
        void task.run(
          () => workspaceServices.savePreferences(value),
          "Notification preferences saved.",
        );
      }}
    >
      <label className="check-row">
        {control("emailEnabled", "Optional Email Notifications")}
        <span>Optional Email Notifications</span>
      </label>
      <div
        className="preference-table"
        role="group"
        aria-label="Notification Types"
      >
        <div className="preference-row">
          <strong>Activity</strong>
          <strong>In Foundry</strong>
          <strong>Email</strong>
        </div>
        {(
          [
            [
              "Applications, Invitations & Offers",
              "recruitment",
              "recruitmentEmail",
            ],
            ["Messages", "messages", "messagesEmail"],
            ["Followed Project Updates", "updates", "updatesEmail"],
            ["Creator Releases", "creatorInApp", "creatorEmail"],
          ] as const
        ).map(([label, app, email]) => (
          <div className="preference-row" key={app}>
            <span>{label}</span>
            <label>{control(app, `${label} in Foundry`)}</label>
            <label>
              {control(email, `${label} by Email`, !value.emailEnabled)}
            </label>
          </div>
        ))}
      </div>
      <p className="small muted">
        Account security, orders and required service notices are sent
        separately.
      </p>
      <ErrorBox error={task.error} />
      <button className="button" disabled={task.pending}>
        {task.pending ? <Pending /> : "Save Preferences"}
      </button>
    </form>
  );
}
