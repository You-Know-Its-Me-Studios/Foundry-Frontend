import { AlloyAppearanceContext } from "./appearance";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useApp } from "../app/state";
import { alloyApi, type AlloyPreferences, type PreferencePatch } from "./api";
import {
  enableNotificationSound,
  errorText,
  readDevicePreferences,
  useAlloy,
  writeDevicePreferences,
  type DevicePreferences,
} from "./state";

export const DEFAULT_PREFERENCES: AlloyPreferences = {
  revision: 0,
  appearance: {
    textSize: "standard",
    density: "comfortable",
    reducedMotion: false,
  },
  notifications: { messages: true, mentions: true, communities: {} },
};
type State = {
  preferences: AlloyPreferences;
  ready: boolean;
  appearanceReady: boolean;
  loading: boolean;
  saving: boolean;
  error: string;
  update: (patch: PreferencePatch) => Promise<void>;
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
      typeof fields.textSize !== "string" || !["small", "standard", "large"].includes(fields.textSize) ||
      typeof fields.density !== "string" || !["comfortable", "compact"].includes(fields.density) ||
      typeof fields.reducedMotion !== "boolean"
    ) return;
    return {
      textSize: fields.textSize as Appearance["textSize"],
      density: fields.density as Appearance["density"],
      reducedMotion: fields.reducedMotion,
    };
  } catch {
    // A missing, invalid or unavailable cache uses the account's server settings.
    return;
  }
}
function cacheAppearance(profileId: string, appearance: Appearance) {
  try {
    localStorage.setItem(appearanceKey(profileId), JSON.stringify({
      textSize: appearance.textSize,
      density: appearance.density,
      reducedMotion: appearance.reducedMotion,
    }));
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
    notifications: { ...preferences.notifications, ...patch.notifications, communities },
  };
}
export function AlloyPreferencesProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { data } = useApp(),
    profileId = data.session.profileId;
  const { bootstrap, bootstrapLoading, bootstrapError, refresh } = useAlloy();
  const cachedAppearance = useMemo(
    () => profileId ? readAppearance(profileId) : undefined,
    [profileId],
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
  const [device, setDevice] = useState<DevicePreferences>({
    browserNotifications: false,
    sounds: false,
  });
  useEffect(() => {
    setSaved(undefined);
    setPending(undefined);
    setError("");
    const read = () =>
      setDevice(
        profileId
          ? readDevicePreferences(profileId)
          : { browserNotifications: false, sounds: false },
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
    setSaved((previous) =>
      previous?.profileId === profileId && previous.preferences.revision >= next.revision
        ? previous
        : { profileId, preferences: next },
    );
  }, [profileId, bootstrap?.preferences]);
  useEffect(() => {
    if (!device.sounds) return;
    const enable = () => {
      void enableNotificationSound().catch((e) => setError(errorText(e)));
    };
    window.addEventListener("pointerdown", enable, { once: true });
    window.addEventListener("keydown", enable, { once: true });
    return () => {
      window.removeEventListener("pointerdown", enable);
      window.removeEventListener("keydown", enable);
    };
  }, [device.sounds, profileId]);
  const serverPreferences = bootstrap ? (
    saved?.profileId === profileId &&
    saved.preferences.revision >= (bootstrap?.preferences?.revision ?? -1)
      ? saved.preferences
      : bootstrap.preferences
  ) : undefined;
  const persisted = serverPreferences || {
    ...DEFAULT_PREFERENCES,
    appearance: cachedAppearance || DEFAULT_PREFERENCES.appearance,
  };
  useEffect(() => {
    if (profileId && serverPreferences) cacheAppearance(profileId, serverPreferences.appearance);
  }, [profileId, serverPreferences]);
  const saving = !!pending && pending.profileId === profileId;
  const preferences = pending && pending.profileId === profileId
    ? applyPatch(persisted, pending.patch)
    : persisted;
  async function update(patch: PreferencePatch) {
    if (!profileId || currentProfile.current !== profileId || !serverPreferences || busy.current?.profileId === profileId)
      throw new Error("Wait for your settings to finish saving.");
    const actorId = profileId, token = ++requestToken.current;
    busy.current = { profileId: actorId, token };
    setPending({ profileId: actorId, patch });
    setError("");
    try {
      const next = await alloyApi.savePreferences(patch);
      if (currentProfile.current !== actorId) return;
      setSaved((previous) =>
        previous?.profileId === actorId && previous.preferences.revision > next.revision
          ? previous
          : { profileId: actorId, preferences: next },
      );
      // The save response is authoritative. Navigation reconciliation continues
      // independently and must not keep a confirmed settings save pending.
      void refresh().catch((e) => {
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
  function updateDevice(patch: Partial<DevicePreferences>) {
    if (!profileId) throw new Error("Sign in to change device settings.");
    try {
      writeDevicePreferences(profileId, patch);
      setError("");
    } catch {
      const e = new Error(
        "This browser could not save device settings. Allow site storage and retry.",
      );
      setError(e.message);
      throw e;
    }
  }
  return (
    <AlloyAppearanceContext.Provider value={preferences.appearance}>
      <Context.Provider
        value={{
          preferences,
          ready: !!serverPreferences,
          appearanceReady: !!serverPreferences || !!cachedAppearance,
          loading: !serverPreferences && bootstrapLoading,
          saving,
          error: error || bootstrapError,
          update,
          refresh,
          device,
          updateDevice,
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
