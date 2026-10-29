import {
  createContext,
  useContext,
  useEffect,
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
    theme: "plum",
    accent: "coral",
    textSize: "standard",
    density: "comfortable",
    reducedMotion: false,
  },
  notifications: { messages: true, mentions: true, communities: {} },
};
type State = {
  preferences: AlloyPreferences;
  resolvedTheme: "plum" | "graphite" | "light";
  loading: boolean;
  saving: boolean;
  error: string;
  update: (patch: PreferencePatch) => Promise<void>;
  refresh: () => Promise<void>;
  device: DevicePreferences;
  updateDevice: (patch: Partial<DevicePreferences>) => void;
};
const Context = createContext<State | null>(null);
export function AlloyPreferencesProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { data } = useApp(),
    profileId = data.session.profileId;
  const { home, loading, error: loadError, refresh } = useAlloy();
  const [saved, setSaved] = useState<{
    profileId: string;
    preferences: AlloyPreferences;
  }>();
  const [error, setError] = useState(""),
    [saving, setSaving] = useState(false);
  const busy = useRef(false),
    currentProfile = useRef(profileId);
  currentProfile.current = profileId;
  const [device, setDevice] = useState<DevicePreferences>({
    browserNotifications: false,
    sounds: false,
  });
  const [systemLight, setSystemLight] = useState(
    () =>
      typeof matchMedia !== "undefined" &&
      matchMedia("(prefers-color-scheme: light)").matches,
  );
  useEffect(() => {
    setSaved(undefined);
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
    if (typeof matchMedia === "undefined") return;
    const query = matchMedia("(prefers-color-scheme: light)"),
      change = () => setSystemLight(query.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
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
  const preferences =
    saved?.profileId === profileId &&
    saved.preferences.revision > (home?.preferences?.revision ?? -1)
      ? saved.preferences
      : home?.preferences || DEFAULT_PREFERENCES;
  async function update(patch: PreferencePatch) {
    if (!profileId || busy.current)
      throw new Error("Wait for your settings to finish saving.");
    const actorId = profileId;
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      const next = await alloyApi.savePreferences(patch);
      if (currentProfile.current !== actorId) return;
      setSaved({ profileId: actorId, preferences: next });
      await refresh();
    } catch (e) {
      if (currentProfile.current === actorId) setError(errorText(e));
      throw e;
    } finally {
      busy.current = false;
      setSaving(false);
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
    <Context.Provider
      value={{
        preferences,
        resolvedTheme:
          preferences.appearance.theme === "system"
            ? systemLight
              ? "light"
              : "plum"
            : preferences.appearance.theme,
        loading: loading && !home,
        saving,
        error: error || loadError,
        update,
        refresh,
        device,
        updateDevice,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useAlloyPreferences() {
  const state = useContext(Context);
  if (!state) throw new Error("AlloyPreferencesProvider is missing");
  return state;
}
