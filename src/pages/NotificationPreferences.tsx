import { useEffect, useId, useRef, useState } from "react";
import { Check, EnvelopeSimple } from "@/components/icons";
import { useApp, usePerson } from "../app/state";
import { useExpansion } from "../app/expansion";
import { workspaceServices, type NotificationSettings } from "../services/workspace";
import { DataState } from "../components/ExpansionUI";
import { ErrorBox } from "../components/ui";
import { AccountPage } from "../app/AccountLayout";
import "./foundry-workspace.css";
import "./foundry-settings.css";

const groups = [
  {
    name: "Projects & communication",
    events: [
      {
        name: "Applications, invitations & offers",
        description: "Recruitment activity and decisions involving you.",
        app: "recruitment",
        email: "recruitmentEmail"
      },
      {
        name: "Messages",
        description: "New messages and conversation activity.",
        app: "messages",
        email: "messagesEmail"
      },
      {
        name: "Alloy Pulse Activity",
        description: "Replies and forks on your Pulse posts.",
        app: "home",
        email: "homeEmail"
      }
    ]
  },
  {
    name: "Marketplace",
    events: [
      {
        name: "Creator releases",
        description: "New releases from the stores you follow.",
        app: "creatorInApp",
        email: "creatorEmail"
      }
    ]
  }
] as const;
const events = groups.flatMap(group => [...group.events]);
const keys = ["emailEnabled", ...events.flatMap(event => [event.app, event.email])] as const;
const same = (a: NotificationSettings, b: NotificationSettings) =>
  keys.every(key => a[key] === b[key]);

export function NotificationPreferences({ embedded = false }: { embedded?: boolean }) {
  const person = usePerson()!;
  const { toast } = useApp();
  const state = useExpansion(`notification-preferences:${person.id}`, () =>
    workspaceServices.preferences()
  );
  if (state.data)
    return (
      <PreferencesForm
        key={person.id}
        initial={state.data}
        embedded={embedded}
        onSaved={next => {
          state.update(next);
          toast?.("Notification Preferences Saved");
        }}
      />
    );
  const loadingState = (
    <DataState
      loading={state.loading}
      hasData={false}
      error={state.error}
      retry={() => void state.refresh()}
    />
  );
  if (embedded) {
    return (
      <div className="unified-settings-subpage notification-preferences">
        {loadingState}
      </div>
    );
  }
  return (
    <AccountPage
      title="Notification Preferences"
      body="Choose how you hear about activity in Foundry."
      className="notification-preferences"
    >
      {loadingState}
    </AccountPage>
  );
}

function PreferenceSwitch({
  checked,
  label,
  disabled,
  matrix = false,
  onChange
}: {
  checked: boolean;
  label: string;
  disabled?: boolean;
  matrix?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={matrix ? "notification-switch notification-matrix-check" : "notification-switch"}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span>{matrix && checked ? <Check size={12} weight="bold" aria-hidden="true" /> : null}</span>
    </button>
  );
}

export function PreferencesForm({
  initial,
  embedded = false,
  onSaved
}: {
  initial: NotificationSettings;
  embedded?: boolean;
  onSaved: (value: NotificationSettings) => void;
}) {
  const formId = useId();
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const baseline = useRef(initial);
  const [pending, setPending] = useState(false);
  const saving = useRef(false);
  const alive = useRef(true);
  const [error, setError] = useState<Error>();
  const [confirmed, setConfirmed] = useState(false);
  const dirty = !same(value, saved);
  const enabled = events.reduce(
    (count, event) =>
      count +
      Number(Boolean(value[event.app])) +
      Number(Boolean(value.emailEnabled && value[event.email])),
    0
  );
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (saving.current) return;
    const previous = baseline.current;
    setValue(current => (same(current, previous) ? initial : current));
    baseline.current = initial;
    setSaved(initial);
  }, [initial]);
  const edit = (key: keyof NotificationSettings, checked: boolean) => {
    setValue(current => ({ ...current, [key]: checked }));
    setConfirmed(false);
  };
  const setGroup = (group: (typeof groups)[number], checked: boolean) => {
    setValue(current => {
      const next = { ...current };
      group.events.forEach(event => {
        next[event.app] = checked;
        next[event.email] = checked;
      });
      return next;
    });
    setConfirmed(false);
  };
  const footer = (
    <div className="account-save-footer" data-dirty={dirty || undefined}>
      <span className="muted small notification-save-status" role="status" aria-live="polite">
        {pending ? (
          "Saving preferences…"
        ) : dirty ? (
          "Unsaved changes"
        ) : confirmed ? (
          <>
            <Check size={16} aria-hidden="true" /> Preferences saved
          </>
        ) : (
          "No unsaved changes"
        )}
      </span>
      <div className="actions">
        <button
          type="button"
          className="button subtle"
          disabled={pending || !dirty}
          onClick={() => {
            setValue(saved);
            setError(undefined);
            setConfirmed(false);
          }}
        >
          Reset
        </button>
        <button type="submit" form={formId} className="button" disabled={pending || !dirty}>
          Save preferences
        </button>
      </div>
    </div>
  );
  const formBody = (
      <form
        id={formId}
        className="notification-preferences-panel"
        onSubmit={async event => {
          event.preventDefault();
          if (saving.current || !dirty) return;
          saving.current = true;
          setPending(true);
          setError(undefined);
          setConfirmed(false);
          try {
            const next = await workspaceServices.savePreferences({ ...value });
            if (!alive.current) return;
            baseline.current = next;
            setSaved(next);
            setValue(next);
            onSaved(next);
            setConfirmed(true);
          } catch (cause) {
            if (alive.current)
              setError(
                cause instanceof Error
                  ? cause
                  : new Error(
                      "Preferences could not be saved. Your changes are still here; try saving again."
                    )
              );
          } finally {
            saving.current = false;
            if (alive.current) setPending(false);
          }
        }}
      >
        <div className="settings-stack">
          <section className="settings-band" aria-labelledby="notifications-delivery-heading">
            <div className="settings-band-meta">
              <h2 id="notifications-delivery-heading">Delivery Channels</h2>
              <p className="settings-band-desc">
                Pause all optional email digests in one click. Required security and billing emails
                stay on.
              </p>
            </div>
            <div className="settings-band-body">
              <div className="notification-preferences-summary settings-card">
                <div>
                  <strong className="settings-tabular">
                    {enabled} of {events.length * 2} optional notifications enabled
                  </strong>
                </div>
                <div className="notification-email-control">
                  <EnvelopeSimple size={18} aria-hidden="true" />
                  <span>Optional email</span>
                  <PreferenceSwitch
                    checked={value.emailEnabled}
                    label="Enable optional email notifications"
                    disabled={pending}
                    onChange={checked => edit("emailEnabled", checked)}
                  />
                </div>
              </div>
            </div>
          </section>

          <section className="settings-band" aria-labelledby="notifications-matrix-heading">
            <div className="settings-band-meta">
              <h2 id="notifications-matrix-heading">Activity Matrix</h2>
              <p className="settings-band-desc">
                Choose which Foundry, Alloy, and Marketplace events deliver in-app or by email.
              </p>
            </div>
            <div className="settings-band-body settings-card">
              <div className="notification-preference-groups">
                {groups.map(group => (
                  <table
                    className="notification-preferences-table"
                    key={group.name}
                    aria-label={`${group.name} notification preferences`}
                  >
                    <thead>
                      <tr className="notification-preference-group">
                        <th scope="col">
                          <strong>{group.name}</strong>
                          <div className="notification-mobile-group-actions">
                            {[true, false].map(checked => (
                              <button
                                key={String(checked)}
                                type="button"
                                className="notification-group-action"
                                aria-label={`${checked ? "Enable" : "Disable"} all ${group.name.toLowerCase()} notifications`}
                                disabled={pending}
                                onClick={() => setGroup(group, checked)}
                              >
                                {checked ? "All" : "None"}
                              </button>
                            ))}
                          </div>
                        </th>
                        {(["app", "email"] as const).map(channel => (
                          <th scope="col" key={channel}>
                            <span className="notification-group-channel">
                              {channel === "app" ? "In-app" : "Email"}
                            </span>
                            <div className="notification-group-actions">
                              {[true, false].map(checked => (
                                <button
                                  key={String(checked)}
                                  type="button"
                                  className="notification-group-action"
                                  aria-label={`${checked ? "Enable" : "Disable"} all ${group.name.toLowerCase()} ${channel === "app" ? "in-app" : "email"} notifications`}
                                  disabled={pending || (channel === "email" && !value.emailEnabled)}
                                  onClick={() => {
                                    setValue(current => {
                                      const next = { ...current };
                                      group.events.forEach(event => {
                                        next[event[channel]] = checked;
                                      });
                                      return next;
                                    });
                                    setConfirmed(false);
                                  }}
                                >
                                  {checked ? "All" : "None"}
                                </button>
                              ))}
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {group.events.map(event => (
                        <tr key={event.app}>
                          <th scope="row">
                            <span>{event.name}</span>
                            <p>{event.description}</p>
                          </th>
                          <td>
                            <span className="notification-channel-label">In-app</span>
                            <PreferenceSwitch
                              matrix
                              checked={value[event.app]}
                              label={`${event.name}: in-app`}
                              disabled={pending}
                              onChange={checked => edit(event.app, checked)}
                            />
                          </td>
                          <td>
                            <span className="notification-channel-label">Email</span>
                            <PreferenceSwitch
                              matrix
                              checked={value[event.email]}
                              label={`${event.name}: email`}
                              disabled={pending || !value.emailEnabled}
                              onChange={checked => edit(event.email, checked)}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ))}
              </div>
              {embedded && <div className="unified-inline-save-bar">{footer}</div>}
            </div>
          </section>
        </div>
        {error && (
          <div className="notification-save-error">
            <ErrorBox error={error} />
            <p>
              Your changes are still here. Try saving again, or reset to your saved preferences.
            </p>
          </div>
        )}
      </form>
  );
  if (embedded) {
    return (
      <div className="unified-settings-subpage notification-preferences">
        {formBody}
      </div>
    );
  }
  return (
    <AccountPage
      title="Notification Preferences"
      body="Choose how you hear about activity in Foundry."
      className="notification-preferences"
      footer={footer}
    >
      {formBody}
    </AccountPage>
  );
}
