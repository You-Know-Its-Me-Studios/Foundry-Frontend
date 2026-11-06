import { AppearanceChoice } from "../components/AppearanceChoice";
import { AlloyAccountEditor, ProfileVisibility } from "./Account";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CheckCircle, Stack } from "@phosphor-icons/react";
import { useApp, usePerson } from "../app/state";
import { authClient, request } from "../services/api";
import { readData } from "../services/data";
import { useAlloyPreferences } from "./preferences";
import {
  enableNotificationSound,
  playNotificationSound,
  useAction,
  useAlloy,
  useResource,
} from "./state";
import { Avatar, ErrorNotice, Loading, PageTitle, Select } from "./ui";
import type { AlloyPreferences, PreferencePatch } from "./api";
import "./settings.css";

export type SettingsSection =
  "appearance" | "notifications" | "communication" | "account";
const sections: { id: SettingsSection; label: string; path: string }[] = [
  { id: "appearance", label: "Appearance", path: "/alloy/settings" },
  {
    id: "notifications",
    label: "Notifications",
    path: "/alloy/settings/notifications",
  },
  {
    id: "communication",
    label: "Communication",
    path: "/alloy/settings/communication",
  },
  { id: "account", label: "Account", path: "/alloy/settings/account" },
];
function PreferenceChoices<T extends string>({
  label,
  value,
  choices,
  disabled,
  change,
}: {
  label: string;
  value: T;
  choices: { value: T; label: string }[];
  disabled: boolean;
  change: (value: T) => void;
}) {
  return (
    <div className="alloy-preference-choices" role="group" aria-label={label}>
      {choices.map((choice) => (
        <button
          type="button"
          key={choice.value}
          aria-pressed={value === choice.value}
          disabled={disabled}
          onClick={() => change(choice.value)}
        >
          {choice.label}
        </button>
      ))}
    </div>
  );
}
export function AlloySettings({
  section = "appearance",
}: {
  section?: SettingsSection;
}) {
  return <SettingsView key={section} section={section} />;
}
function SettingsView({ section }: { section: SettingsSection }) {
  const settings = useAlloyPreferences(),
    {
      home,
      bootstrap,
      loading: navigationLoading,
      error: navigationError,
      loadPage,
      refresh: refreshNavigation,
    } = useAlloy(),
    person = usePerson()!;
  const { act, refresh } = useApp();
  const [blockedPage, setBlockedPage] = useState(1);
  const privacy = useResource(
    (signal) =>
      readData(
        "profile-edit",
        { collection: "blockedPeople", page: blockedPage, pageSize: 20 },
        signal,
      ),
    `data:profile-edit:${person.id}:blockedPeople:${blockedPage}`,
    { enabled: section === "communication" },
  );
  const blocked = privacy.data?.blockedPeople || [],
    blockedPaging = privacy.data?.pages?.blockedPeople;
  const action = useAction(),
    [status, setStatus] = useState(""),
    [profileState, setProfileState] = useState<"saving" | "saved" | "failed">(
      "saved",
    );
  const disabled = !settings.ready || settings.saving || action.pending,
    error = settings.error || action.error || privacy.error;
  const saveState = (
    <p className="alloy-settings-status" role="status">
      {settings.saving || action.pending || profileState === "saving" ? (
        "Saving…"
      ) : profileState === "failed" ? (
        "Changes could not be saved."
      ) : !error && settings.ready ? (
        <>
          <CheckCircle size={19} weight="fill" />
          {status || "All changes saved"}
        </>
      ) : (
        status
      )}
    </p>
  );
  function save(patch: PreferencePatch) {
    setStatus("");
    void action.run(async () => {
      await settings.update(patch);
      setStatus("All changes saved");
    });
  }
  const toggle = (
    label: string,
    checked: boolean,
    change: (checked: boolean) => void,
    description?: ReactNode,
  ) => (
    <label className="alloy-setting-row alloy-toggle">
      <span>
        {label}
        {description && <small>{description}</small>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => change(event.target.checked)}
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
  return (
    <div className={`alloy-settings alloy-settings-${section}`}>
      <PageTitle title="Settings" />
      <nav className="alloy-settings-nav" aria-label="Settings Sections">
        {sections.map((item) => (
          <Link
            key={item.id}
            to={item.path}
            aria-current={section === item.id ? "page" : undefined}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <ErrorNotice
        error={error}
        retry={() => {
          void settings.refresh();
          if (section === "communication") void privacy.refresh();
        }}
      />
      {!settings.ready ? (
        !settings.error && <Loading label="Loading Your Alloy Settings…" />
      ) : (
        <>
          {section === "appearance" && (
            <div className="alloy-appearance-layout">
              <section
                className="alloy-settings-section"
                aria-labelledby="appearance-heading"
              >
                <header className="alloy-settings-section-heading">
                  <div>
                    <h2 id="appearance-heading">Appearance</h2>
                    <p>Saved to your account across devices.</p>
                  </div>
                  {saveState}
                </header>
                <div className="alloy-appearance-controls">
                  <AppearanceChoice />
                  <div className="alloy-setting-row">
                    <span>Text Size</span>
                    <PreferenceChoices
                      label="Text Size"
                      value={settings.preferences.appearance.textSize}
                      choices={[
                        { value: "small", label: "Small" },
                        { value: "standard", label: "Standard" },
                        { value: "large", label: "Large" },
                      ]}
                      disabled={disabled}
                      change={(textSize) => save({ appearance: { textSize } })}
                    />
                  </div>
                  <div className="alloy-setting-row">
                    <span>Spacing</span>
                    <PreferenceChoices
                      label="Spacing"
                      value={settings.preferences.appearance.density}
                      choices={[
                        { value: "comfortable", label: "Comfortable" },
                        { value: "compact", label: "Compact" },
                      ]}
                      disabled={disabled}
                      change={(density) => save({ appearance: { density } })}
                    />
                  </div>
                  {toggle(
                    "Reduce Motion",
                    settings.preferences.appearance.reducedMotion,
                    (reducedMotion) => save({ appearance: { reducedMotion } }),
                    "Use simpler transitions and animations.",
                  )}
                </div>
                <p className="alloy-settings-footnote">
                  Applies throughout Alloy.
                </p>
              </section>
              <aside
                className="alloy-appearance-preview"
                aria-labelledby="appearance-preview-heading"
              >
                <h3 id="appearance-preview-heading">Preview</h3>
                <div className="alloy-preview-message">
                  <Avatar person={person} />
                  <div>
                    <strong>{person.name}</strong>
                    <p>This is how messages will appear in Alloy.</p>
                  </div>
                </div>
              </aside>
            </div>
          )}
          {section === "notifications" && (
            <section
              className="alloy-settings-section alloy-notification-settings"
              aria-labelledby="notifications-heading"
            >
              <header className="alloy-settings-section-heading">
                <h2 id="notifications-heading">Notifications</h2>
                {saveState}
              </header>
              {bootstrap?.messageNotificationsEnabled === false && (
                <div className="alloy-notice">
                  <p>
                    Message alerts are turned off in your shared Foundry
                    preferences.
                  </p>
                  <Link
                    className="alloy-secondary"
                    to="/workspace/notifications/preferences"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Manage Shared Preferences <ArrowUpRight size={16} />
                  </Link>
                </div>
              )}
              <div className="alloy-settings-group">
                <h3>Messages and Mentions</h3>
                {toggle(
                  "Messages",
                  settings.preferences.notifications.messages,
                  (messages) => save({ notifications: { messages } }),
                )}
                {toggle(
                  "Mentions",
                  settings.preferences.notifications.mentions,
                  (mentions) => save({ notifications: { mentions } }),
                )}
              </div>
              <div className="alloy-settings-group">
                <h3>Hubs</h3>
                <p>
                  Hub alerts default to mentions. Muted conversations stay
                  muted.
                </p>
                {!home && navigationLoading && (
                  <Loading label="Loading Your Hubs…" />
                )}
                <ErrorNotice
                  error={navigationError}
                  retry={() => void refreshNavigation()}
                />
                {home?.communities
                  .filter((community) => community.joined)
                  .map((community) => (
                    <label
                      className="alloy-setting-row alloy-hub-notification-row"
                      key={community.id}
                    >
                      <span>
                        <Stack size={23} />
                        {community.name}
                      </span>
                      <Select
                        aria-label={`${community.name} notifications`}
                        value={
                          settings.preferences.notifications.communities[
                            community.id
                          ] || "default"
                        }
                        disabled={disabled}
                        onChange={(event) =>
                          save({
                            notifications: {
                              communities: {
                                [community.id]:
                                  event.target.value === "default"
                                    ? null
                                    : (event.target
                                        .value as AlloyPreferences["notifications"]["communities"][string]),
                              },
                            },
                          })
                        }
                      >
                        <option value="default">Default (Mentions Only)</option>
                        <option value="all">Messages and Mentions</option>
                        <option value="mentions">Mentions Only</option>
                        <option value="off">Off</option>
                      </Select>
                    </label>
                  ))}
                {home?.pages?.hubs && (
                  <button
                    className="alloy-text-action"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() =>
                        loadPage("hubs", undefined, home.pages?.hubs),
                      )
                    }
                  >
                    More Hubs
                  </button>
                )}
                {home &&
                  !home.communities.some((community) => community.joined) && (
                    <p>Join a Hub to choose its alerts.</p>
                  )}
                {bootstrap?.departedOverrideIds?.length ? (
                  <button
                    className="alloy-secondary"
                    disabled={disabled}
                    onClick={() =>
                      save({
                        notifications: {
                          communities: Object.fromEntries(
                            bootstrap.departedOverrideIds!.map((id) => [
                              id,
                              null,
                            ]),
                          ),
                        },
                      })
                    }
                  >
                    Clear Preferences for Hubs You’ve Left
                  </button>
                ) : null}
              </div>
              <div className="alloy-settings-group">
                <h3>This Browser</h3>
                {typeof Notification !== "undefined" && !!navigator.locks ? (
                  toggle(
                    "Browser Notifications",
                    settings.device.browserNotifications &&
                      Notification.permission === "granted",
                    (enabled) => {
                      setStatus("");
                      void action.run(() => browserNotifications(enabled));
                    },
                    "Applies on this device",
                  )
                ) : (
                  <p>Browser notifications are unavailable in this browser.</p>
                )}
                {typeof AudioContext !== "undefined" && !!navigator.locks ? (
                  <div className="alloy-sound-setting">
                    {toggle(
                      "Notification Sounds",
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
                      Play Notification Sound
                    </button>
                  </div>
                ) : (
                  <p>Notification sounds are unavailable in this browser.</p>
                )}
                <p className="alloy-settings-footnote">
                  Alerts apply in background tabs; sounds need an interaction
                  after opening Alloy.
                </p>
              </div>
              <p className="alloy-settings-footnote">
                Shared Foundry message preferences also apply.{" "}
                <Link
                  to="/workspace/notifications/preferences"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Manage Shared Preferences <ArrowUpRight size={16} />
                </Link>
              </p>
            </section>
          )}
          {section === "communication" && (
            <section
              className="alloy-settings-section alloy-communication-settings"
              aria-labelledby="communication-heading"
            >
              <h2 id="communication-heading">Communication and Privacy</h2>
              <p>
                New direct conversations follow Foundry’s introduction and
                acceptance rules.
              </p>
              <Link
                className="alloy-settings-request-link"
                to="/alloy/messages?tab=requests"
              >
                Review Message Requests <ArrowUpRight size={17} />
              </Link>
              <ProfileVisibility onStateChange={setProfileState} />
              <div className="alloy-settings-group">
                <h3>Blocked People</h3>
                <p>
                  People you’ve blocked won’t be able to start new direct
                  conversations with you.
                </p>
                {privacy.loading && !privacy.data && (
                  <Loading label="Loading Blocked People…" />
                )}
                {blocked.map((profile) => (
                  <div
                    className="alloy-setting-row alloy-blocked-person"
                    key={profile.id}
                  >
                    <Avatar person={profile} />
                    <span>{profile.name}</span>
                    <button
                      className="alloy-secondary"
                      disabled={disabled}
                      onClick={() =>
                        void action.run(async () => {
                          await act(() =>
                            request(
                              `/alloy/people/${encodeURIComponent(profile.id)}/block`,
                              "POST",
                              { blocked: false },
                            ),
                          );
                          await privacy.refresh();
                          if (blocked.length === 1 && blockedPage > 1)
                            setBlockedPage(blockedPage - 1);
                          setStatus("Person unblocked.");
                        })
                      }
                    >
                      Unblock
                    </button>
                  </div>
                ))}
                {privacy.data && !privacy.error && !blocked.length && (
                  <p className="alloy-settings-footnote">
                    You haven’t blocked anyone.
                  </p>
                )}
                {blockedPaging &&
                  blockedPaging.total > blockedPaging.pageSize && (
                    <nav
                      className="alloy-actions"
                      aria-label="Blocked People Pages"
                    >
                      <button
                        type="button"
                        className="alloy-secondary"
                        disabled={privacy.loading || blockedPage <= 1}
                        onClick={() => setBlockedPage(blockedPage - 1)}
                      >
                        Previous
                      </button>
                      <span>Page {blockedPage}</span>
                      <button
                        type="button"
                        className="alloy-secondary"
                        disabled={
                          privacy.loading ||
                          blockedPage * blockedPaging.pageSize >=
                            blockedPaging.total
                        }
                        onClick={() => setBlockedPage(blockedPage + 1)}
                      >
                        Next
                      </button>
                    </nav>
                  )}
                <p className="alloy-settings-footnote">
                  Block or report someone from their conversation.
                </p>
              </div>
              {saveState}
            </section>
          )}
          {section === "account" && (
            <section
              className="alloy-settings-section alloy-account-settings"
              aria-labelledby="account-heading"
            >
              <h2 id="account-heading">Account</h2>
              <p>Alloy uses your Foundry account.</p>
              <AlloyAccountEditor key={person.id} />
              <section className="alloy-account-security">
                <div>
                  <h3>Security</h3>
                  <p>Managed through your Foundry account.</p>
                </div>
                <Link
                  className="alloy-secondary"
                  to="/workspace/security"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Foundry Account Security and Two-step Verification (Opens in a New Tab)"
                >
                  Account Security and Two-step Verification{" "}
                  <ArrowUpRight size={17} />
                </Link>
              </section>
              <button
                className="alloy-secondary alloy-settings-signout"
                disabled={disabled}
                onClick={() =>
                  void action.run(async () => {
                    await authClient.logout();
                    await refresh();
                  })
                }
              >
                {action.pending ? "Signing Out…" : "Sign Out"}
              </button>
            </section>
          )}
        </>
      )}
    </div>
  );
}
