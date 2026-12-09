import { alloyPath } from "../domain/origins";
import { supportContactEmail } from "../content/legal-contact";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode
} from "react";
import { Link } from "../components/ApplicationNavigation";
import { ArrowRight, CheckCircle, Stack } from "@/components/icons";
import { usePerson } from "../app/state";
import { useAlloyPreferences } from "./preferences";
import {
  enableNotificationSound,
  errorText,
  playNotificationSound,
  useAction,
  useAlloy
} from "./state";
import { Avatar, ErrorNotice, Loading, PageTitle, Select } from "./ui";
import type { AlloyPreferences, PreferencePatch } from "./api";
import "./settings.css";

export type SettingsSection = "appearance" | "notifications";
const sections: { id: SettingsSection; label: string; path: string }[] = [
  { id: "appearance", label: "Appearance & Sound", path: alloyPath("/alloy/settings") },
  {
    id: "notifications",
    label: "Notifications",
    path: alloyPath("/alloy/settings/notifications")
  }
];

function PreferenceChoices<T extends string>({
  label,
  value,
  choices,
  disabled,
  change
}: {
  label: string;
  value: T;
  choices: { value: T; label: string }[];
  disabled: boolean;
  change: (value: T) => void;
}) {
  return (
    <div className="alloy-preference-choices" role="group" aria-label={label}>
      {choices.map(choice => (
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

export function AlloySettings({ section = "appearance" }: { section?: SettingsSection }) {
  return <SettingsView key={section} section={section} />;
}

function SettingsView({ section }: { section: SettingsSection }) {
  const sectionNavigation = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const nav = sectionNavigation.current;
    if (!nav) return;
    const revealCurrent = () => {
      const current = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!current || nav.contains(document.activeElement)) return;
      const area = nav.getBoundingClientRect(),
        item = current.getBoundingClientRect();
      // Keep the selected section visible without scrolling the page vertically.
      if (item.left < area.left) nav.scrollLeft -= area.left - item.left;
      else if (item.right > area.right) nav.scrollLeft += item.right - area.right;
    };
    revealCurrent();
    const observer = new ResizeObserver(revealCurrent);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [section]);

  const settings = useAlloyPreferences(),
    {
      home,
      bootstrap,
      loading: navigationLoading,
      error: navigationError,
      loadPage,
      refresh: refreshNavigation
    } = useAlloy(),
    person = usePerson()!;
  const action = useAction(),
    [status, setStatus] = useState("");
  useEffect(() => setStatus(""), [section]);
  const disabled = !settings.ready || settings.saving || action.pending,
    error = settings.error || action.error;
  const saveState = (
    <p className="alloy-settings-status" role="status">
      {settings.saving || action.pending ? null : !error && settings.ready ? (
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
    controlDisabled = disabled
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
        disabled={controlDisabled}
        onChange={event => change(event.target.checked)}
      />
    </label>
  );

  const browserAlertsSupported = typeof Notification !== "undefined" && !!navigator.locks;
  const [permission, setPermission] = useState<NotificationPermission | undefined>(() =>
    typeof Notification !== "undefined" ? Notification.permission : undefined
  );
  const [requestingPermission, setRequestingPermission] = useState(false),
    permissionRequest = useRef(false),
    [deviceError, setDeviceError] = useState("");

  useEffect(() => {
    if (typeof Notification === "undefined") return;
    let cancelled = false,
      permStatus: PermissionStatus | undefined;
    const sync = () => {
      if (!cancelled) setPermission(Notification.permission);
    };
    try {
      void navigator.permissions?.query({ name: "notifications" }).then(
        result => {
          if (cancelled) return;
          permStatus = result;
          permStatus.addEventListener("change", sync);
        },
        () => undefined
      );
    } catch {
      // Without permission change events, the state is read again on focus.
    }
    window.addEventListener("focus", sync);
    return () => {
      cancelled = true;
      permStatus?.removeEventListener("change", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);

  function storeBrowserNotifications(enabled: boolean) {
    try {
      settings.updateDevice({ browserNotifications: enabled });
    } catch (cause) {
      setDeviceError(errorText(cause));
    }
  }

  function browserNotifications(enabled: boolean) {
    if (permissionRequest.current || typeof Notification === "undefined") return;
    setDeviceError("");
    if (!enabled) {
      storeBrowserNotifications(false);
      return;
    }
    const current = Notification.permission;
    setPermission(current);
    if (current === "granted") {
      storeBrowserNotifications(true);
      return;
    }
    if (current === "denied") return;
    permissionRequest.current = true;
    setRequestingPermission(true);
    let decision: Promise<NotificationPermission>;
    try {
      decision = Promise.resolve(Notification.requestPermission());
    } catch {
      decision = Promise.resolve(Notification.permission);
    }
    void decision
      .then(
        result => result || Notification.permission,
        () => Notification.permission
      )
      .then(result => {
        setPermission(result);
        if (result === "granted") storeBrowserNotifications(true);
      })
      .finally(() => {
        permissionRequest.current = false;
        setRequestingPermission(false);
      });
  }

  const soundControls =
    typeof AudioContext !== "undefined" && !!navigator.locks ? (
      <div className="alloy-sound-setting">
        {toggle("Notification Sounds", settings.device.sounds, enabled => {
          setStatus("");
          void action.run(async () => {
            if (enabled) await enableNotificationSound();
            settings.updateDevice({ sounds: enabled });
            if (enabled) playNotificationSound();
            setStatus(
              enabled
                ? "Notification sounds enabled on this device."
                : "Notification sounds disabled on this device."
            );
          });
        })}
        <button
          type="button"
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
      <p className="alloy-muted">Notification sounds are unavailable in this browser.</p>
    );

  return (
    <div className={`alloy-page alloy-pane-page alloy-settings alloy-settings-${section}`}>
      <PageTitle title="Alloy Settings" />
      <div className="alloy-pane-body">
        <nav
          ref={sectionNavigation}
          className="alloy-settings-nav"
          aria-label="Settings Sections"
        >
          {sections.map(item => (
            <Link
              key={item.id}
              to={item.path}
              aria-current={section === item.id ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
          <Link to="/workspace/settings">
            Foundry Account, Security &amp; MCP <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </nav>
        <ErrorNotice error={error} retry={() => void settings.refresh()} />
        {!settings.ready ? (
          !settings.error && <Loading page label="Loading Your Alloy Settings…" />
        ) : (
          <>
            {section === "appearance" && (
              <div className="alloy-appearance-layout">
                <section className="alloy-settings-section" aria-labelledby="appearance-heading">
                  <header className="alloy-settings-section-heading">
                    <div>
                      <h2 id="appearance-heading" className="sr-only">
                        Appearance &amp; Sound
                      </h2>
                      <p>Display preferences sync across devices. Sound applies on this browser.</p>
                    </div>
                  </header>
                  <div className="alloy-appearance-controls">
                    <div className="alloy-setting-row">
                      <span>Text Size</span>
                      <PreferenceChoices
                        label="Text Size"
                        value={settings.preferences.appearance.textSize}
                        choices={[
                          { value: "small", label: "Small" },
                          { value: "standard", label: "Standard" },
                          { value: "large", label: "Large" }
                        ]}
                        disabled={!settings.ready}
                        change={textSize => settings.updateAppearance({ textSize })}
                      />
                    </div>
                    <div className="alloy-setting-row">
                      <span>Layout Density</span>
                      <PreferenceChoices
                        label="Layout Density"
                        value={settings.preferences.appearance.density}
                        choices={[
                          { value: "comfortable", label: "Comfortable" },
                          { value: "compact", label: "Compact" }
                        ]}
                        disabled={!settings.ready}
                        change={density => settings.updateAppearance({ density })}
                      />
                    </div>
                  </div>
                  {settings.appearanceError && (
                    <p className="alloy-settings-inline-error" role="alert">
                      {settings.appearanceError}
                    </p>
                  )}
                  <div className="alloy-settings-group">
                    <h3>Sound</h3>
                    {soundControls}
                  </div>
                  <div className="alloy-settings-group">
                    <h3>Account, Security &amp; MCP</h3>
                    <p className="alloy-muted">
                      Your profile, password, two-step verification, passkeys, blocked people, and
                      MCP agent keys live in one place on Foundry.
                    </p>
                    <p className="alloy-settings-footnote">
                      <Link to="/workspace/settings">
                        Foundry Settings <ArrowRight size={16} aria-hidden="true" />
                      </Link>{" "}
                      <Link to="/workspace/security">
                        Password &amp; Security <ArrowRight size={16} aria-hidden="true" />
                      </Link>{" "}
                      <Link to="/workspace/agents">
                        AI Agents &amp; MCP <ArrowRight size={16} aria-hidden="true" />
                      </Link>{" "}
                      <a href={`mailto:${supportContactEmail}?subject=Alloy%20Account%20Assistance`}>
                        Contact Support
                      </a>
                    </p>
                  </div>
                </section>
                <aside
                  className="alloy-appearance-preview"
                  aria-labelledby="appearance-preview-heading"
                >
                  <h2 id="appearance-preview-heading">Preview</h2>
                  <div className="alloy-preview-conversation">
                    <div className="alloy-preview-message">
                      <Avatar person={person} initials />
                      <div>
                        <strong>{person.name}</strong>
                        <p>Here&apos;s the latest build. Fixed the menu shifting when it opens.</p>
                      </div>
                    </div>
                    <div className="alloy-preview-message">
                      <Avatar person={person} initials />
                      <div>
                        <strong>{person.name}</strong>
                        <p>Thanks. I&apos;ll review it this afternoon.</p>
                      </div>
                    </div>
                    <div className="alloy-preview-controls" aria-hidden="true">
                      <span className="alloy-preview-input">Message</span>
                      <span className="alloy-preview-button">Send</span>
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
                  <h2 id="notifications-heading" className="sr-only">
                    Notifications
                  </h2>
                  {saveState}
                </header>
                {bootstrap?.messageNotificationsEnabled === false && (
                  <div className="alloy-notice">
                    <p>Message alerts are turned off in your shared Foundry preferences.</p>
                  </div>
                )}
                <div className="alloy-settings-group">
                  <h3>Messages and Mentions</h3>
                  {toggle("Messages", settings.preferences.notifications.messages, messages =>
                    save({ notifications: { messages } })
                  )}
                  {toggle("Mentions", settings.preferences.notifications.mentions, mentions =>
                    save({ notifications: { mentions } })
                  )}
                </div>
                <div className="alloy-settings-group">
                  <h3>Hubs</h3>
                  {!home && navigationLoading && <Loading label="Loading Your Hubs…" />}
                  <ErrorNotice error={navigationError} retry={() => void refreshNavigation()} />
                  {home?.communities
                    .filter(community => community.joined)
                    .map(community => (
                      <label
                        className="alloy-setting-row alloy-hub-notification-row"
                        key={community.id}
                      >
                        <span>
                          <Stack size={20} />
                          {community.name}
                        </span>
                        <Select
                          aria-label={`${community.name} notifications`}
                          value={
                            settings.preferences.notifications.communities[community.id] ||
                            "default"
                          }
                          disabled={disabled}
                          onChange={event =>
                            save({
                              notifications: {
                                communities: {
                                  [community.id]:
                                    event.target.value === "default"
                                      ? null
                                      : (event.target
                                          .value as AlloyPreferences["notifications"]["communities"][string])
                                }
                              }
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
                      type="button"
                      className="alloy-text-action"
                      disabled={action.pending}
                      onClick={() =>
                        void action.run(() => loadPage("hubs", undefined, home.pages?.hubs))
                      }
                    >
                      More Hubs
                    </button>
                  )}
                  {home && !home.communities.some(community => community.joined) && (
                    <p>Join a Hub to choose its alerts.</p>
                  )}
                  {bootstrap?.departedOverrideIds?.length ? (
                    <button
                      type="button"
                      className="alloy-secondary"
                      disabled={disabled}
                      onClick={() =>
                        save({
                          notifications: {
                            communities: Object.fromEntries(
                              bootstrap.departedOverrideIds!.map(id => [id, null])
                            )
                          }
                        })
                      }
                    >
                      Clear Preferences for Hubs You&apos;ve Left
                    </button>
                  ) : null}
                </div>
                <div className="alloy-settings-group">
                  <h3>This Browser</h3>
                  {browserAlertsSupported ? (
                    toggle(
                      "Browser Notifications",
                      settings.device.browserNotifications && permission === "granted",
                      browserNotifications,
                      "Applies on this device",
                      requestingPermission
                    )
                  ) : (
                    <p>Browser notifications are unavailable in this browser.</p>
                  )}
                  {deviceError && (
                    <p className="alloy-settings-inline-error" role="alert">
                      {deviceError}
                    </p>
                  )}
                  {soundControls}
                </div>
                <p className="alloy-settings-footnote">
                  Manage email alerts, account security, and blocked people in{" "}
                  <Link to="/workspace/settings">
                    Foundry Settings <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </p>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
