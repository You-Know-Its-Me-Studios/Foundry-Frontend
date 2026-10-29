import { useState } from "react";
import { Link } from "react-router-dom";
import { useApp, usePerson } from "../app/state";
import { workspaceServices } from "../services/workspace";
import { authClient } from "../services/api";
import { useAlloyPreferences } from "./preferences";
import {
  enableNotificationSound,
  playNotificationSound,
  useAction,
  useAlloy,
  useResource,
} from "./state";
import { ErrorNotice, Loading, PageTitle, Select } from "./ui";
import type { AlloyPreferences, PreferencePatch } from "./api";

export type SettingsSection = "appearance" | "notifications" | "communication" | "account";
const sections: { id: SettingsSection; label: string; path: string }[] = [
  { id: "appearance", label: "Appearance", path: "/alloy/settings" },
  { id: "notifications", label: "Notifications", path: "/alloy/settings/notifications" },
  { id: "communication", label: "Communication", path: "/alloy/settings/communication" },
  { id: "account", label: "Account", path: "/alloy/settings/account" },
];
export function AlloySettings({ section = "appearance" }: { section?: SettingsSection }) {
  return <SettingsView key={section} section={section} />;
}
function SettingsView({ section }: { section: SettingsSection }) {
  const settings = useAlloyPreferences(),
    { home } = useAlloy(),
    person = usePerson()!;
  const { data, account, services, act, refresh } = useApp();
  const shared = useResource(
    () => section === "notifications" ? workspaceServices.preferences() : Promise.resolve(null),
    `alloy-shared-notifications:${person.id}`,
  );
  const action = useAction(),
    [status, setStatus] = useState("");
  const disabled = settings.loading || settings.saving || action.pending;
  function save(patch: PreferencePatch) {
    setStatus("");
    void action.run(async () => {
      await settings.update(patch);
      setStatus("Settings saved.");
    });
  }
  const toggle = (
    label: string,
    checked: boolean,
    change: (checked: boolean) => void,
    extraDisabled = false,
  ) => (
    <label className="alloy-setting-row alloy-toggle">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled || extraDisabled}
        onChange={(e) => change(e.target.checked)}
      />
    </label>
  );
  async function browserNotifications(enabled: boolean) {
    if (enabled) {
      if (typeof Notification === "undefined" || !navigator.locks)
        throw new Error(
          "Browser notifications are unavailable in this browser.",
        );
      const permission = await Notification.requestPermission();
      if (permission !== "granted")
        throw new Error(
          "Allow notifications in your browser’s site settings, then try again.",
        );
    }
    settings.updateDevice({ browserNotifications: enabled });
    setStatus(
      enabled
        ? "Browser notifications enabled on this device."
        : "Browser notifications disabled on this device.",
    );
  }
  if (settings.loading) return <Loading label="Loading your Alloy settings…" />;
  if (!home)
    return (
      <div className="alloy-settings">
        <PageTitle title="Settings" />
        <ErrorNotice
          error={settings.error || "Your settings could not be loaded."}
          retry={() => void settings.refresh()}
        />
      </div>
    );
  const appearance = settings.preferences.appearance,
    notifications = settings.preferences.notifications;
  const departedOverrides = Object.keys(notifications.communities).filter(
    (id) =>
      !home?.communities.some(
        (community) => community.id === id && community.joined,
      ),
  );
  return (
    <div className="alloy-settings">
      <PageTitle title="Settings" />
      <nav className="alloy-settings-nav" aria-label="Settings sections">
        {sections.map(
          (item) => (
            <Link key={item.id} to={item.path} aria-current={section === item.id ? "page" : undefined}>
              {item.label}
            </Link>
          ),
        )}
      </nav>
      <ErrorNotice
        error={settings.error || action.error || shared.error}
        retry={() => {
          void settings.refresh();
          void shared.refresh();
        }}
      />
      <p className="alloy-settings-status" role="status">
        {settings.saving || action.pending ? "Saving…" : status}
      </p>
      {section === "appearance" && <section
        className="alloy-settings-section"
        aria-labelledby="appearance-heading"
      >
        <h2 id="appearance-heading">Appearance</h2>
        <p>Saved to your account across devices.</p>
        <label className="alloy-setting-row">
          <span>Text size</span>
          <Select
            aria-label="Text size"
            value={appearance.textSize}
            disabled={disabled}
            onChange={(e) =>
              save({
                appearance: {
                  textSize: e.target.value as typeof appearance.textSize,
                },
              })
            }
          >
            <option value="small">Small</option>
            <option value="standard">Standard</option>
            <option value="large">Large</option>
          </Select>
        </label>
        <label className="alloy-setting-row">
          <span>Spacing</span>
          <Select
            aria-label="Spacing"
            value={appearance.density}
            disabled={disabled}
            onChange={(e) =>
              save({
                appearance: {
                  density: e.target.value as typeof appearance.density,
                },
              })
            }
          >
            <option value="comfortable">Comfortable</option>
            <option value="compact">Compact</option>
          </Select>
        </label>
        {toggle("Reduce motion", appearance.reducedMotion, (reducedMotion) =>
          save({ appearance: { reducedMotion } }),
        )}
      </section>}
      {section === "notifications" && <section
        className="alloy-settings-section"
        aria-labelledby="notifications-heading"
      >
        <h2 id="notifications-heading">Notifications</h2>
        <p>
          Choose which messages create alerts. Unread counts remain available.
        </p>
        {shared.data?.messages === false && (
          <div className="alloy-notice">
            <p>
              Message alerts are turned off in your shared Foundry preferences.
            </p>
            <button
              className="alloy-secondary"
              disabled={disabled}
              onClick={() =>
                void action.run(async () => {
                  await workspaceServices.savePreferences({
                    ...shared.data!,
                    messages: true,
                  });
                  await shared.refresh();
                  await refresh();
                  await settings.refresh();
                  setStatus("Shared message alerts enabled.");
                })
              }
            >
              Enable message alerts
            </button>
          </div>
        )}
        {toggle("Messages", notifications.messages, (messages) =>
          save({ notifications: { messages } }),
        )}
        {toggle("Mentions", notifications.mentions, (mentions) =>
          save({ notifications: { mentions } }),
        )}
        <h3>Communities</h3>
        <p>
          Community alerts default to mentions. Muted conversations stay muted.
        </p>
        {home?.communities
          .filter((c) => c.joined)
          .map((community) => (
            <label className="alloy-setting-row" key={community.id}>
              <span>{community.name}</span>
              <Select
                aria-label={`${community.name} notifications`}
                value={notifications.communities[community.id] || "default"}
                disabled={disabled}
                onChange={(e) =>
                  save({
                    notifications: {
                      communities: {
                        [community.id]:
                          e.target.value === "default"
                            ? null
                            : (e.target
                                .value as AlloyPreferences["notifications"]["communities"][string]),
                      },
                    },
                  })
                }
              >
                <option value="default">Default (mentions only)</option>
                <option value="all">Messages and mentions</option>
                <option value="mentions">Mentions only</option>
                <option value="off">Off</option>
              </Select>
            </label>
          ))}
        {!home?.communities.some((c) => c.joined) && (
          <p>Join a community to choose its alerts.</p>
        )}
        {home && departedOverrides.length > 0 && (
          <button
            className="alloy-secondary"
            disabled={disabled}
            onClick={() =>
              save({
                notifications: {
                  communities: Object.fromEntries(
                    departedOverrides.map((id) => [id, null]),
                  ),
                },
              })
            }
          >
            Clear preferences for communities you’ve left
          </button>
        )}
        <h3>This browser</h3>
        <p>
          Browser alerts and sounds apply on this device while Foundry is open
          in a background tab. Sounds require interaction with the tab after
          opening it.
        </p>
        {typeof Notification !== "undefined" && !!navigator.locks ? (
          toggle(
            "Browser notifications",
            settings.device.browserNotifications &&
              Notification.permission === "granted",
            (enabled) => {
              setStatus("");
              void action.run(() => browserNotifications(enabled));
            },
          )
        ) : (
          <p>Browser notifications are unavailable in this browser.</p>
        )}
        {typeof AudioContext !== "undefined" && !!navigator.locks ? (
          <>
            {toggle(
              "Notification sounds",
              settings.device.sounds,
              (enabled) => {
                setStatus("");
                void action.run(async () => {
                  if (enabled) await enableNotificationSound();
                  settings.updateDevice({ sounds: enabled });
                  if (enabled) playNotificationSound();
                  setStatus(
                    enabled
                      ? "Notification sounds enabled on this device."
                      : "Notification sounds disabled on this device.",
                  );
                });
              },
            )}
            <button
              className="alloy-secondary"
              disabled={disabled || !settings.device.sounds}
              onClick={() =>
                void action.run(async () => {
                  await enableNotificationSound();
                  playNotificationSound();
                  setStatus("Sound played.");
                })
              }
            >
              Play notification sound
            </button>
          </>
        ) : (
          <p>Notification sounds are unavailable in this browser.</p>
        )}
        <p>
          Voice and video calls are not available yet. Support cases and
          required service notices are sent separately.
        </p>
      </section>}
      {section === "communication" && <section
        className="alloy-settings-section"
        aria-labelledby="communication-heading"
      >
        <h2 id="communication-heading">Communication and privacy</h2>
        <p>
          New direct conversations use Foundry’s introduction and acceptance
          rules. You can accept or decline requests in{" "}
          <Link to="/alloy/messages">Messages</Link>.
        </p>
        <label className="alloy-setting-row">
          <span>Profile visibility</span>
          <Select
            aria-label="Profile visibility"
            value={person.visibility}
            disabled={disabled}
            onChange={(e) => {
              setStatus("");
              void action.run(async () => {
                await act(() =>
                  services.profiles.update({
                    visibility: e.target.value as typeof person.visibility,
                  }),
                );
                setStatus("Profile visibility saved.");
              });
            }}
          >
            <option value="public">Public</option>
            <option value="members">Foundry members</option>
            <option value="private">Private</option>
          </Select>
        </label>
        <p>
          This changes your shared Foundry profile visibility. It does not
          remove existing conversations.
        </p>
        <h3>Blocked people</h3>
        {person.blockedIds.length ? (
          person.blockedIds.map((id) => (
            <div className="alloy-setting-row" key={id}>
              <span>
                {data.blockedPeople.find((p) => p.id === id)?.name ||
                  "Blocked profile"}
              </span>
              <button
                className="alloy-secondary"
                disabled={disabled}
                onClick={() =>
                  void action.run(async () => {
                    await act(() => services.profiles.block(id, false));
                    await settings.refresh();
                    setStatus("Person unblocked.");
                  })
                }
              >
                Unblock
              </button>
            </div>
          ))
        ) : (
          <p>You haven’t blocked anyone.</p>
        )}
        <p>Block or report someone from their conversation.</p>
      </section>}
      {section === "account" && <section
        className="alloy-settings-section"
        aria-labelledby="account-heading"
      >
        <h2 id="account-heading">Account</h2>
        <dl className="alloy-account-details">
          <div className="alloy-account-row">
            <dt>Name</dt>
            <dd>{person.name}</dd>
          </div>
          <div className="alloy-account-row">
            <dt>Handle</dt>
            <dd>@{person.handle}</dd>
          </div>
          {account?.email && (
            <div className="alloy-account-row">
              <dt>Email</dt>
              <dd>{account.email}</dd>
            </div>
          )}
        </dl>
        <p>Alloy uses your Foundry account.</p>
        <div className="alloy-actions">
          <Link
            className="alloy-secondary"
            to="/workspace/account"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Manage Foundry account (opens in a new tab)"
          >
            Manage account ↗
          </Link>
          <Link
            className="alloy-secondary"
            to="/workspace/security"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Foundry account security and two-step verification (opens in a new tab)"
          >
            Account security and two-step verification ↗
          </Link>
          <button
            className="alloy-secondary"
            disabled={disabled}
            onClick={() =>
              void action.run(async () => {
                await authClient.logout();
                await refresh();
              })
            }
          >
            Sign out
          </button>
        </div>
      </section>}
    </div>
  );
}
