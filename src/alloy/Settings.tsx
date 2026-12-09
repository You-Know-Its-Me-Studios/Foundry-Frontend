import { alloyPath } from "../domain/origins";
import { supportContactEmail } from "../content/legal-contact";
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode
} from "react";
import { useLocation } from "react-router-dom";
import { Link, Navigate } from "../components/ApplicationNavigation";
import { ArrowRight, CheckCircle, Stack } from "@/components/icons";
import { useApp, usePerson } from "../app/state";
import { ServiceError } from "../domain/models";
import { ProfilePhotoField } from "../components/ProfilePhotoField";
import { request } from "../services/api";
import { readData } from "../services/data";
import { useAlloyPreferences } from "./preferences";
import {
  enableNotificationSound,
  errorText,
  playNotificationSound,
  useAction,
  useAlloy,
  useResource
} from "./state";
import { Avatar, ErrorNotice, Loading, PageTitle, Select } from "./ui";
import { alloyApi, type AlloyPreferences, type PreferencePatch } from "./api";
import "./settings.css";

/** Two-step verification and passkeys are edited here too: the same account settings as on Foundry and Glint. */
const SecurityControls = lazy(() => import("../pages/Security").then(module => ({ default: module.SecurityControls })));
import { AgentAccessSettings } from "./AgentAccess";

export type SettingsSection = "appearance" | "notifications" | "communication" | "profile" | "agents";
const sections: { id: SettingsSection; label: string; path: string }[] = [
  { id: "appearance", label: "Appearance", path: alloyPath("/alloy/settings") },
  {
    id: "notifications",
    label: "Notifications",
    path: alloyPath("/alloy/settings/notifications")
  },
  {
    id: "communication",
    label: "Communication",
    path: alloyPath("/alloy/settings/communication")
  },
  { id: "profile", label: "Profile", path: alloyPath("/alloy/settings/profile") },
  { id: "agents", label: "AI Agents", path: alloyPath("/alloy/settings/agents") }
];
/** The two profile details people see in conversation. They belong to the one
 * profile shared with Foundry, which keeps every other account setting. */
function ProfileSettings() {
  const person = usePerson()!,
    { refresh } = useApp(),
    { refresh: refreshWorkspace } = useAlloy();
  const [name, setName] = useState(person.name),
    [nameError, setNameError] = useState(""),
    [saved, setSaved] = useState("");
  const [uploading, setUploading] = useState(false);
  const save = useAction(),
    photo = useAction();
  useEffect(() => {
    setName(person.name);
    setNameError("");
    setSaved("");
  }, [person.id, person.name]);
  const next = name.trim(),
    busy = save.pending || photo.pending || uploading;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy || next === person.name) return;
    setNameError("");
    setSaved("");
    void save.run(async () => {
      try {
        const updated = await alloyApi.updateProfile({ name: next });
        setName(updated.name);
        await refresh();
        await refreshWorkspace();
        setSaved("Display name saved.");
      } catch (cause) {
        if (cause instanceof ServiceError && cause.fields.name) setNameError(cause.fields.name);
        throw cause;
      }
    });
  };
  return (
    <section
      className="alloy-settings-section alloy-profile-settings"
      aria-labelledby="profile-heading"
    >
      <header className="alloy-settings-section-heading">
        <div>
          <h2 id="profile-heading" className="sr-only">Profile</h2>
          <p>Your name and photo in Alloy and on Foundry.</p>
        </div>
        <p className="alloy-settings-status" role="status">
          {busy ? null : (
            saved && (
              <>
                <CheckCircle size={19} weight="fill" />
                {saved}
              </>
            )
          )}
        </p>
      </header>
      <ProfilePhotoField
        profile={person}
        actionLabel="Change Photo"
        removeLabel="Remove"
        disabled={save.pending || photo.pending}
        onUploading={setUploading}
        onChange={id => {
          setSaved("");
          void photo.run(async () => {
            await alloyApi.updateProfile({ avatarMediaId: id || "" });
            await refresh();
            setSaved(id ? "Profile photo saved." : "Profile photo removed.");
          });
        }}
      />
      <ErrorNotice error={photo.error} />
      <form className="alloy-profile-name" onSubmit={submit} noValidate>
        <label htmlFor="alloy-profile-name">Display Name</label>
        <input
          id="alloy-profile-name"
          value={name}
          required
          minLength={2}
          maxLength={80}
          autoComplete="name"
          disabled={save.pending}
          aria-invalid={!!nameError}
          aria-describedby={nameError ? "alloy-profile-name-error" : undefined}
          onChange={event => {
            setName(event.target.value);
            setNameError("");
            setSaved("");
          }}
        />
        <button
          className="alloy-primary"
          disabled={busy || next.length < 2 || next === person.name}
          aria-busy={save.pending || undefined}
        >
          {"Save Display Name"}
        </button>
        {nameError && (
          <p id="alloy-profile-name-error" className="alloy-field-error" role="alert">
            {nameError}
          </p>
        )}
      </form>
      {!nameError && <ErrorNotice error={save.error} />}
      <p className="alloy-settings-footnote">
        Your handle, email, sign-in and privacy are managed in Foundry.{" "}
        <Link to="/workspace/settings">
          Profile &amp; Privacy <ArrowRight size={16} />
        </Link>{" "}
        <Link to="/workspace/account">
          Account &amp; Sign-In <ArrowRight size={16} />
        </Link>
        {" "}<a href={`mailto:${supportContactEmail}?subject=Alloy%20Account%20Assistance`}>Contact Support</a>
      </p>
      <section className="alloy-settings-security" aria-label="Sign-in security">
        <Suspense fallback={<Loading label="Loading security settings…" />}>
          <SecurityControls reauthReturnPath="/alloy/settings/profile" />
        </Suspense>
      </section>
    </section>
  );
}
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
  const location = useLocation();
  if (section === "appearance" && new URLSearchParams(location.search).has("reauth")) {
    return <Navigate replace to={`${alloyPath("/alloy/settings/profile")}${location.search}`} />;
  }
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
  const { act } = useApp();
  const [blockedPage, setBlockedPage] = useState(1);
  const privacy = useResource(
    signal =>
      readData(
        "profile-edit",
        { collection: "blockedPeople", page: blockedPage, pageSize: 20 },
        signal
      ),
    `data:profile-edit:${person.id}:blockedPeople:${blockedPage}`,
    { enabled: section === "communication" }
  );
  const blocked = privacy.data?.blockedPeople || [],
    blockedPaging = privacy.data?.pages?.blockedPeople;
  const action = useAction(),
    [status, setStatus] = useState("");
  // The screen stays mounted between sections, so one section's confirmation never shows in another.
  useEffect(() => setStatus(""), [section]);
  const disabled = !settings.ready || settings.saving || action.pending,
    error = settings.error || action.error || privacy.error;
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
  // Browser notifications follow the browser's own permission. This device
  // setting only records whether Alloy uses that permission.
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
      status: PermissionStatus | undefined;
    const sync = () => {
      if (!cancelled) setPermission(Notification.permission);
    };
    try {
      void navigator.permissions?.query({ name: "notifications" }).then(
        result => {
          if (cancelled) return;
          status = result;
          status.addEventListener("change", sync);
        },
        () => undefined
      );
    } catch {
      // Without permission change events, the state is read again on focus.
    }
    window.addEventListener("focus", sync);
    return () => {
      cancelled = true;
      status?.removeEventListener("change", sync);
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
    // A decision the person already made in the browser is respected.
    if (current === "denied") return;
    permissionRequest.current = true;
    setRequestingPermission(true);
    let decision: Promise<NotificationPermission>;
    try {
      // Requested directly from the click so the browser can ask.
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
  return (
    <div className={`alloy-page alloy-pane-page alloy-settings alloy-settings-${section}`}>
      <PageTitle title="Settings" />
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
        </nav>
        <ErrorNotice
          error={error}
          retry={() => {
            void settings.refresh();
            if (section === "communication") void privacy.refresh();
          }}
        />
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
                        Appearance
                      </h2>
                      <p>Saved to your account across devices.</p>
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
                </section>
                <aside
                  className="alloy-appearance-preview"
                  aria-labelledby="appearance-preview-heading"
                >
                  <h2 id="appearance-preview-heading">Preview</h2>
                  {/* Built from the same size and spacing tokens as a real conversation. */}
                  <div className="alloy-preview-conversation">
                    <div className="alloy-preview-message">
                      <Avatar person={person} initials />
                      <div>
                        <strong>{person.name}</strong>
                        <p>Here’s the latest build. Fixed the menu shifting when it opens.</p>
                      </div>
                    </div>
                    <div className="alloy-preview-message">
                      <Avatar person={person} initials />
                      <div>
                        <strong>{person.name}</strong>
                        <p>Thanks. I’ll review it this afternoon.</p>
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
                      Clear Preferences for Hubs You’ve Left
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
                  {typeof AudioContext !== "undefined" && !!navigator.locks ? (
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
                </div>
              </section>
            )}
            {section === "communication" && (
              <section
                className="alloy-settings-section alloy-communication-settings"
                aria-labelledby="communication-heading"
              >
                <h2 id="communication-heading" className="sr-only">
                  Communication
                </h2>
                <div className="alloy-settings-group">
                  <h3>Blocked People</h3>
                  <p>
                    People you’ve blocked won’t be able to start new direct conversations with you.
                  </p>
                  {privacy.loading && !privacy.data && (
                    <Loading label="Loading Blocked People…" />
                  )}
                  {blocked.map(profile => (
                    <div className="alloy-setting-row alloy-blocked-person" key={profile.id}>
                      <Avatar person={profile} initials />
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
                                { blocked: false }
                              )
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
                    <p className="alloy-settings-footnote">You haven’t blocked anyone.</p>
                  )}
                  {blockedPaging && blockedPaging.total > blockedPaging.pageSize && (
                    <nav className="alloy-actions" aria-label="Blocked People Pages">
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
                          blockedPage * blockedPaging.pageSize >= blockedPaging.total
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
                {/* Nothing here is edited in place, so the status shows only after an unblock or an error. */}
                {(!!error || !!status) && saveState}
              </section>
            )}
            {section === "profile" && <ProfileSettings />}
            {section === "agents" && <AgentAccessSettings />}
          </>
        )}
      </div>
    </div>
  );
}
