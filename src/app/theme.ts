import { useSyncExternalStore } from "react";

export type ThemeSnapshot = Readonly<{ auto: boolean; value: number }>;

type ThemeStore = {
  getSnapshot(): ThemeSnapshot;
  subscribe(listener: () => void): () => void;
  start(): void;
  setAuto(auto: boolean): void;
  setManual(value: number, persist?: boolean): void;
  setProfileTimezone(zone?: string): void;
};

declare global {
  interface Window {
    foundryTheme?: ThemeStore;
  }
}

const initialTheme: ThemeSnapshot = { auto: true, value: 0 };
const getInitialTheme = () => initialTheme;
const store = () => (typeof window === "undefined" ? undefined : window.foundryTheme);
const subscribe = (listener: () => void) => store()?.subscribe(listener) ?? (() => {});

// application-branding.js creates the store before styles and before React hydrates.
export const startTheme = () => store()?.start();
export const setAutomaticTheme = (auto: boolean) => store()?.setAuto(auto);
export const setManualTheme = (value: number, persist = true) => store()?.setManual(value, persist);
export const setProfileThemeTimezone = (zone?: string) => store()?.setProfileTimezone(zone);

export function useTheme() {
  return useSyncExternalStore(subscribe, () => store()?.getSnapshot() ?? initialTheme, getInitialTheme);
}
