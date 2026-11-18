import { useSyncExternalStore } from "react";

export type ThemeSnapshot = Readonly<{ auto: boolean; value: number; minute: number }>;

type ThemeStore = {
  getSnapshot(): ThemeSnapshot;
  subscribe(listener: () => void): () => void;
  start(): void;
  setAuto(auto: boolean): void;
  setManualTime(minute: number, persist?: boolean): void;
  setProfileTimezone(zone?: string): void;
};

declare global {
  interface Window {
    foundryTheme?: ThemeStore;
  }
}

const initialTheme: ThemeSnapshot = { auto: true, value: 0, minute: 12 * 60 };
const getInitialTheme = () => initialTheme;
const store = () => (typeof window === "undefined" ? undefined : window.foundryTheme);
const subscribe = (listener: () => void) => store()?.subscribe(listener) ?? (() => {});
const getTheme = () => store()?.getSnapshot() ?? initialTheme;

// application-branding.js creates the store before styles and before React hydrates.
export const startTheme = () => store()?.start();
export const setAutomaticTheme = (auto: boolean) => store()?.setAuto(auto);
export const setManualThemeTime = (minute: number, persist = true) =>
  store()?.setManualTime(minute, persist);
export const setProfileThemeTimezone = (zone?: string) => store()?.setProfileTimezone(zone);

export function useTheme() {
  return useSyncExternalStore(subscribe, getTheme, getInitialTheme);
}

export function useThemeValue() {
  return useSyncExternalStore(subscribe, () => getTheme().value, () => initialTheme.value);
}
