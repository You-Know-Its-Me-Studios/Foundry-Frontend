import { useSyncExternalStore } from "react";

export type ThemePreference = "system" | "light" | "dark";
/** `value` is 0 for the light palette and 1 for the dark one. */
export type ThemeSnapshot = Readonly<{ preference: ThemePreference; value: 0 | 1 }>;

type ThemeStore = {
  getSnapshot(): ThemeSnapshot;
  subscribe(listener: () => void): () => void;
  start(): void;
  setPreference(preference: ThemePreference): void;
};

declare global {
  interface Window {
    foundryTheme?: ThemeStore;
  }
}

const initialTheme: ThemeSnapshot = { preference: "system", value: 0 };
const getInitialTheme = () => initialTheme;
const store = () => (typeof window === "undefined" ? undefined : window.foundryTheme);
const subscribe = (listener: () => void) => store()?.subscribe(listener) ?? (() => {});
const getTheme = () => store()?.getSnapshot() ?? initialTheme;

// application-branding.js creates the store before styles and before React hydrates.
export const startTheme = () => store()?.start();
export const setThemePreference = (preference: ThemePreference) =>
  store()?.setPreference(preference);

export function useTheme() {
  return useSyncExternalStore(subscribe, getTheme, getInitialTheme);
}

export function useThemeValue() {
  return useSyncExternalStore(subscribe, () => getTheme().value, () => initialTheme.value);
}
