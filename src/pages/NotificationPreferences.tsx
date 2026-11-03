import { useEffect, useRef, useState } from "react";
import { Bell, Check, EnvelopeSimple } from "@phosphor-icons/react";
import { usePerson } from "../app/state";
import { useExpansion } from "../app/expansion";
import {
  workspaceServices,
  type NotificationSettings,
} from "../services/workspace";
import { DataState } from "../components/ExpansionUI";
import { ErrorBox } from "../components/ui";

const groups = [
  {
    name: "Projects & communication",
    events: [
      {
        name: "Applications, invitations & offers",
        description: "Recruitment activity and decisions involving you.",
        app: "recruitment",
        email: "recruitmentEmail",
      },
      {
        name: "Messages",
        description: "New messages and conversation activity.",
        app: "messages",
        email: "messagesEmail",
      },
      {
        name: "Followed project updates",
        description: "Updates from projects you follow.",
        app: "updates",
        email: "updatesEmail",
      },
    ],
  },
  {
    name: "Marketplace",
    events: [
      {
        name: "Creator releases",
        description: "New releases from the stores you follow.",
        app: "creatorInApp",
        email: "creatorEmail",
      },
    ],
  },
] as const;
const events = groups.flatMap((group) => [...group.events]);
const keys = [
  "emailEnabled",
  ...events.flatMap((event) => [event.app, event.email]),
] as const;
const same = (a: NotificationSettings, b: NotificationSettings) =>
  keys.every((key) => a[key] === b[key]);

export function NotificationPreferences() {
  const person = usePerson()!;
  const state = useExpansion(`notification-preferences:${person.id}`, () =>
    workspaceServices.preferences(),
  );
  return (
    <section
      className="notification-preferences"
      aria-labelledby="notification-preferences-title"
    >
      <header className="notification-preferences-heading">
        <h1 id="notification-preferences-title">Notification preferences</h1>
      </header>
      <DataState
        loading={state.loading} hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && (
          <PreferencesForm
            key={person.id}
            initial={state.data}
            onSaved={state.update}
          />
        )}
      </DataState>
    </section>
  );
}

function PreferenceSwitch({
  checked,
  label,
  disabled,
  onChange,
}: {
  checked: boolean;
  label: string;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="notification-switch"
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

export function PreferencesForm({
  initial,
  onSaved,
}: {
  initial: NotificationSettings;
  onSaved: (value: NotificationSettings) => void;
}) {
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
      Number(value[event.app]) +
      Number(value.emailEnabled && value[event.email]),
    0,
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
    setValue((current) => (same(current, previous) ? initial : current));
    baseline.current = initial;
    setSaved(initial);
  }, [initial]);
  const edit = (key: keyof NotificationSettings, checked: boolean) => {
    setValue((current) => ({ ...current, [key]: checked }));
    setConfirmed(false);
  };
  return (
    <form
      className="notification-preferences-panel"
      onSubmit={async (event) => {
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
                    "Preferences could not be saved. Your changes are still here; try saving again.",
                  ),
            );
        } finally {
          saving.current = false;
          if (alive.current) setPending(false);
        }
      }}
    >
      <div className="notification-preferences-summary">
        <div>
          <strong>
            {enabled} of {events.length * 2} optional deliveries enabled
          </strong>
        </div>
        <div className="notification-email-control">
          <EnvelopeSimple size={18} aria-hidden="true" />
          <span>Optional email</span>
          <PreferenceSwitch
            checked={value.emailEnabled}
            label="Enable optional email notifications"
            disabled={pending}
            onChange={(checked) => edit("emailEnabled", checked)}
          />
        </div>
      </div>
      <div className="notification-preferences-columns" aria-hidden="true">
        <span>Event</span>
        <span>
          <Bell size={12} /> In-app
        </span>
        <span>
          <EnvelopeSimple size={12} /> Email
        </span>
      </div>
      <div className="notification-preference-groups">
        {groups.map((group) => (
          <table
            className="notification-preferences-table"
            key={group.name}
            aria-label={`${group.name} notification preferences`}
          >
            <thead>
              <tr className="notification-preference-group">
                <th scope="col">
                  <strong>{group.name}</strong>
                </th>
                {(["app", "email"] as const).map((channel) => {
                  const selected = group.events.every(
                    (event) => value[event[channel]],
                  );
                  const mixed =
                    !selected &&
                    group.events.some((event) => value[event[channel]]);
                  return (
                    <th scope="col" key={channel}>
                      <span className="sr-only">
                        {channel === "app" ? "In-app" : "Email"}
                      </span>
                      <button
                        type="button"
                        className="notification-group-action"
                        aria-label={`${selected ? "Disable" : "Enable"} all ${group.name.toLowerCase()} ${channel === "app" ? "in-app" : "email"} notifications${mixed ? ", some enabled" : ""}`}
                        disabled={
                          pending ||
                          (channel === "email" && !value.emailEnabled)
                        }
                        onClick={() => {
                          setValue((current) => {
                            const next = { ...current };
                            group.events.forEach((event) => {
                              next[event[channel]] = !selected;
                            });
                            return next;
                          });
                          setConfirmed(false);
                        }}
                      >
                        {selected ? "None" : "All"}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {group.events.map((event) => (
                <tr key={event.app}>
                  <th scope="row">
                    <span>{event.name}</span>
                    <p>{event.description}</p>
                  </th>
                  <td>
                    <PreferenceSwitch
                      checked={value[event.app]}
                      label={`${event.name}: in-app`}
                      disabled={pending}
                      onChange={(checked) => edit(event.app, checked)}
                    />
                  </td>
                  <td>
                    <PreferenceSwitch
                      checked={value[event.email]}
                      label={`${event.name}: email`}
                      disabled={pending || !value.emailEnabled}
                      onChange={(checked) => edit(event.email, checked)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
      <p className="notification-essential-note">
        Account security, orders and required service notices are sent
        separately. These choices affect future optional notifications.
      </p>
      <p className="notification-channel-note">
        In-app and optional email preferences are supported. Push and SMS are
        not available.{" "}
        {value.emailEnabled
          ? "Email delivery remains subject to availability."
          : "Optional email is paused; your event choices are kept."}
      </p>
      {error && (
        <div className="notification-save-error">
          <ErrorBox error={error} />
          <p>
            Your changes are kept. Try Save preferences again, or Reset to the
            last saved values.
          </p>
        </div>
      )}
      <footer className="notification-preferences-footer">
        <p role="status" aria-live="polite">
          {pending ? (
            "Saving preferences…"
          ) : dirty ? (
            "Unsaved changes"
          ) : confirmed ? (
            <>
              <Check size={15} aria-hidden="true" /> Preferences saved
            </>
          ) : (
            "No unsaved changes"
          )}
        </p>
        <div>
          <button
            type="button"
            className="notification-action"
            disabled={pending || !dirty}
            onClick={() => {
              setValue(saved);
              setError(undefined);
              setConfirmed(false);
            }}
          >
            Reset
          </button>
          <button
            type="submit"
            className="notification-save-button"
            disabled={pending || !dirty}
          >
            {pending ? "Saving…" : "Save preferences"}
          </button>
        </div>
      </footer>
    </form>
  );
}
