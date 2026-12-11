import { AlloyAppearanceContext } from "./appearance";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode
} from "react";
import { useApp } from "../app/state";
import {
  getClientPreviewOverrides,
  subscribeClientPreviewOverrides,
  type ClientPreviewOverrides
} from "../debug/bridge";
import { alloyApi, type AlloyPreferences, type PreferencePatch } from "./api";
import {
  enableNotificationSound,
  errorText,
  readDevicePreferences,
  useAlloy,
  writeDevicePreferences,
  type DevicePreferences
} from "./state";

export const DEFAULT_PREFERENCES: AlloyPreferences = {
  revision: 0,
  appearance: {
    textSize: "standard",
    density: "comfortable"
  },
  notifications: { messages: true, mentions: true, communities: {} }
};
type State = {
  preferences: AlloyPreferences;
  ready: boolean;
  appearanceReady: boolean;
  loading: boolean;
  saving: boolean;
  error: string;
  update: (patch: PreferencePatch) => Promise<void>;
  /** Applies an appearance choice at once and saves it to the account in the background. */
  updateAppearance: (patch: Partial<AlloyPreferences["appearance"]>) => void;
  appearanceError: string;
  refresh: () => Promise<void>;
  device: DevicePreferences;
  updateDevice: (patch: Partial<DevicePreferences>) => void;
};
const Context = createContext<State | null>(null);
type Appearance = AlloyPreferences["appearance"];
const appearanceKey = (profileId: string) => `foundry:alloy:appearance:${profileId}`;
function readAppearance(profileId: string): Appearance | undefined {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(appearanceKey(profileId)) || "null");
    if (!value || typeof value !== "object") return;
    const fields = value as Record<string, unknown>;
    if (
      typeof fields.textSize !== "string" ||
      !["small", "standard", "large"].includes(fields.textSize) ||
      typeof fields.density !== "string" ||
      !["comfortable", "compact"].includes(fields.density)
    )
      return;
    return {
      textSize: fields.textSize as Appearance["textSize"],
      density: fields.density as Appearance["density"]
    };
  } catch {
    // A missing, invalid or unavailable cache uses the account's server settings.
    return;
  }
}
function cacheAppearance(profileId: string, appearance: Appearance) {
  try {
    localStorage.setItem(
      appearanceKey(profileId),
      JSON.stringify({
        textSize: appearance.textSize,
        density: appearance.density
      })
    );
  } catch {
    // Account persistence remains authoritative when this browser cannot cache it.
    return;
  }
}
function applyPatch(preferences: AlloyPreferences, patch: PreferencePatch): AlloyPreferences {
  const communities = { ...preferences.notifications.communities };
  for (const [id, mode] of Object.entries(patch.notifications?.communities || {})) {
    if (mode === null) delete communities[id];
    else communities[id] = mode;
  }
  return {
    revision: preferences.revision,
    appearance: { ...preferences.appearance, ...patch.appearance },
    notifications: { ...preferences.notifications, ...patch.notifications, communities }
  };
}
type AppearanceSync = {
  profileId: string;
  desired: Partial<Appearance>;
  sequence: number;
  saving: boolean;
};
const EMPTY_CLIENT_PREVIEW: Readonly<ClientPreviewOverrides> = Object.freeze({});

export function AlloyPreferencesProvider({ children }: { children: ReactNode }) {
  const { data } = useApp(),
    profileId = data.session.profileId;
  const { bootstrap, bootstrapLoading, bootstrapError, refresh } = useAlloy();
  const clientPreview = useSyncExternalStore(
    subscribeClientPreviewOverrides,
    getClientPreviewOverrides,
    () => EMPTY_CLIENT_PREVIEW
  );
  const cachedAppearance = useMemo(
    () => (profileId ? readAppearance(profileId) : undefined),
    [profileId]
  );
  const [saved, setSaved] = useState<{
    profileId: string;
    preferences: AlloyPreferences;
  }>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState<{ profileId: string; patch: PreferencePatch }>();
  const busy = useRef<{ profileId: string; token: number } | undefined>(undefined),
    requestToken = useRef(0),
    currentProfile = useRef(profileId);
  currentProfile.current = profileId;
  // Appearance choices apply immediately. Saves run one at a time and always send
  // the latest choice, so an older response never replaces a newer selection.
  const [appearanceDraft, setAppearanceDraft] = useState<{
    profileId: string;
    appearance: Partial<Appearance>;
  }>();
  const [appearanceError, setAppearanceError] = useState("");
  const appearanceSync = useRef<AppearanceSync | undefined>(undefined);
  const [device, setDevice] = useState<DevicePreferences>({
    browserNotifications: false,
    sounds: false
  });
  useEffect(() => {
    setSaved(undefined);
    setPending(undefined);
    setError("");
    setAppearanceDraft(undefined);
    setAppearanceError("");
    appearanceSync.current = undefined;
    const read = () =>
      setDevice(
        profileId
          ? readDevicePreferences(profileId)
          : { browserNotifications: false, sounds: false }
      );
    read();
    window.addEventListener("storage", read);
    window.addEventListener("alloy-device-preferences", read);
    return () => {
      window.removeEventListener("storage", read);
      window.removeEventListener("alloy-device-preferences", read);
    };
  }, [profileId]);
  useEffect(() => {
    if (!profileId || !bootstrap?.preferences) return;
    const next = bootstrap.preferences;
    setSaved(previous =>
      previous?.profileId === profileId && previous.preferences.revision >= next.revision
        ? previous
        : { profileId, preferences: next }
    );
  }, [profileId, bootstrap?.preferences]);
  useEffect(() => {
    if (!device.sounds) return;
    const enable = () => {
      void enableNotificationSound().catch(e => setError(errorText(e)));
    };
    window.addEventListener("pointerdown", enable, { once: true });
    window.addEventListener("keydown", enable, { once: true });
    return () => {
      window.removeEventListener("pointerdown", enable);
      window.removeEventListener("keydown", enable);
    };
  }, [device.sounds, profileId]);
  // Once this account's settings are known they stay available while Alloy
  // reconciles its navigation, so the settings screen never empties or remounts.
  const serverPreferences = bootstrapError
    ? undefined
    : bootstrap
      ? saved?.profileId === profileId &&
        saved.preferences.revision >= (bootstrap?.preferences?.revision ?? -1)
        ? saved.preferences
        : bootstrap.preferences
      : saved?.profileId === profileId
        ? saved.preferences
        : undefined;
  const persisted = useMemo(
    () =>
      serverPreferences || {
        ...DEFAULT_PREFERENCES,
        appearance: cachedAppearance || DEFAULT_PREFERENCES.appearance
      },
    [serverPreferences, cachedAppearance]
  );
  const saving = !!pending && pending.profileId === profileId;
  const confirmed = useMemo(
    () =>
      pending && pending.profileId === profileId ? applyPatch(persisted, pending.patch) : persisted,
    [pending, profileId, persisted]
  );
  const draft = appearanceDraft?.profileId === profileId ? appearanceDraft.appearance : undefined;
  const preferences = useMemo(
    () => (draft ? { ...confirmed, appearance: { ...confirmed.appearance, ...draft } } : confirmed),
    [confirmed, draft]
  );
  const { textSize, density } = preferences.appearance;
  const known = !!serverPreferences;
  useEffect(() => {
    if (profileId && known) cacheAppearance(profileId, { textSize, density });
  }, [profileId, known, textSize, density]);
  const effectiveTextSize =
    clientPreview.alloyTextSize && clientPreview.alloyTextSize !== "real"
      ? clientPreview.alloyTextSize
      : textSize;
  const effectiveDensity =
    clientPreview.alloyDensity && clientPreview.alloyDensity !== "real"
      ? clientPreview.alloyDensity
      : density;
  const appearance = useMemo(
    () => ({ textSize: effectiveTextSize, density: effectiveDensity }),
    [effectiveTextSize, effectiveDensity]
  );
  const effectivePreferences = useMemo(
    () =>
      effectiveTextSize === textSize && effectiveDensity === density
        ? preferences
        : {
            ...preferences,
            appearance: { textSize: effectiveTextSize, density: effectiveDensity }
          },
    [preferences, textSize, density, effectiveTextSize, effectiveDensity]
  );
  async function update(patch: PreferencePatch) {
    if (
      !profileId ||
      currentProfile.current !== profileId ||
      !serverPreferences ||
      busy.current?.profileId === profileId
    )
      throw new Error("Wait for your settings to finish saving.");
    const actorId = profileId,
      token = ++requestToken.current;
    busy.current = { profileId: actorId, token };
    setPending({ profileId: actorId, patch });
    setError("");
    try {
      const next = await alloyApi.savePreferences(patch);
      if (currentProfile.current !== actorId) return;
      setSaved(previous =>
        previous?.profileId === actorId && previous.preferences.revision > next.revision
          ? previous
          : { profileId: actorId, preferences: next }
      );
      // The save response is authoritative. Navigation reconciliation continues
      // independently and must not keep a confirmed settings save pending.
      void refresh().catch(e => {
        if (currentProfile.current === actorId) setError(errorText(e));
      });
    } catch (e) {
      if (currentProfile.current === actorId) setError(errorText(e));
      throw e;
    } finally {
      if (busy.current?.token === token) {
        busy.current = undefined;
        setPending(undefined);
      }
    }
  }
  function updateAppearance(patch: Partial<Appearance>) {
    if (!profileId) return;
    const sync =
      appearanceSync.current?.profileId === profileId
        ? appearanceSync.current
        : (appearanceSync.current = { profileId, desired: {}, sequence: 0, saving: false });
    sync.desired = { ...sync.desired, ...patch };
    sync.sequence++;
    setAppearanceDraft({ profileId, appearance: sync.desired });
    setAppearanceError("");
    if (!sync.saving) void persistAppearance(sync);
  }
  async function persistAppearance(sync: AppearanceSync) {
    const current = () =>
      appearanceSync.current === sync && currentProfile.current === sync.profileId;
    sync.saving = true;
    try {
      while (current()) {
        const sequence = sync.sequence;
        try {
          const next = await alloyApi.savePreferences({ appearance: sync.desired });
          if (!current()) return;
          setSaved(previous =>
            previous?.profileId === sync.profileId && previous.preferences.revision > next.revision
              ? previous
              : { profileId: sync.profileId, preferences: next }
          );
          if (sync.sequence === sequence) {
            sync.desired = {};
            setAppearanceDraft(undefined);
            return;
          }
        } catch (e) {
          if (!current()) return;
          // A newer choice is sent next; only the latest choice reports a failure.
          if (sync.sequence === sequence) {
            setAppearanceError(errorText(e));
            return;
          }
        }
      }
    } finally {
      sync.saving = false;
    }
  }
  function updateDevice(patch: Partial<DevicePreferences>) {
    if (!profileId) throw new Error("Sign in to change device settings.");
    try {
      writeDevicePreferences(profileId, patch);
    } catch {
      throw new Error("This browser could not save device settings. Allow site storage and retry.");
    }
  }
  return (
    <AlloyAppearanceContext.Provider value={appearance}>
      <Context.Provider
        value={{
          preferences: effectivePreferences,
          ready: !!serverPreferences,
          appearanceReady: !!serverPreferences || !!cachedAppearance,
          loading: !serverPreferences && bootstrapLoading,
          saving,
          error: error || bootstrapError,
          update,
          updateAppearance,
          appearanceError,
          refresh,
          device,
          updateDevice
        }}
      >
        {children}
      </Context.Provider>
    </AlloyAppearanceContext.Provider>
  );
}
export function useAlloyPreferences() {
  const state = useContext(Context);
  if (!state) throw new Error("AlloyPreferencesProvider is missing");
  return state;
}
