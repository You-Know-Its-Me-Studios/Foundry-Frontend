import type { Application } from "../domain/application";

export type PreviewHeaderValue = {
  previewHeader: string | null;
  screenMode?: string | null;
  clientMode?: string | null;
};
export type PreviewHeaderProvider = () => PreviewHeaderValue;

export type ClientPreviewOverrides = {
  mfaPending?: boolean;
  screenMode?: "real" | "desktop" | "tablet" | "mobile" | "mobile_app";
  touchEmulation?: "real" | "coarse" | "fine";
  kidsSession?: "real" | "null" | "active" | "paused";
  policyNotice?: "real" | "none" | "material" | "express";
  analyticsConsent?: "real" | "undecided";
  theme?: "real" | "system" | "light" | "dark";
  alloyTextSize?: "real" | "small" | "standard" | "large";
  alloyDensity?: "real" | "comfortable" | "compact";
  reducedMotion?: "real" | "reduce" | "no-preference";
};

const EMPTY_CLIENT_PREVIEW: Readonly<ClientPreviewOverrides> = Object.freeze({});
let realDebugCapable = false;
const debugCapableListeners = new Set<() => void>();
let previewHeaderProvider: PreviewHeaderProvider | null = null;
let clientPreviewOverrides: Readonly<ClientPreviewOverrides> = EMPTY_CLIENT_PREVIEW;
const clientPreviewListeners = new Set<() => void>();
let sessionResetter: ((application?: Application) => void) | null = null;

export function setRealDebugCapable(next: boolean): void {
  if (realDebugCapable === next) return;
  realDebugCapable = next;
  debugCapableListeners.forEach(listener => listener());
}

export function isRealDebugCapable(): boolean {
  return realDebugCapable;
}

export function subscribeDebugCapable(listener: () => void): () => void {
  debugCapableListeners.add(listener);
  return () => {
    debugCapableListeners.delete(listener);
  };
}

export function setPreviewHeaderProvider(provider: PreviewHeaderProvider | null): void {
  previewHeaderProvider = provider;
}

export function isPreviewModeActive(): boolean {
  if (!previewHeaderProvider) return false;
  try {
    return previewHeaderProvider().previewHeader !== null;
  } catch {
    return false;
  }
}

export function getPreviewHeaders(): Record<string, string> {
  if (!previewHeaderProvider) return {};
  let provided: PreviewHeaderValue;
  try {
    provided = previewHeaderProvider();
  } catch {
    return {};
  }
  const headers: Record<string, string> = {};
  if (provided.previewHeader) {
    headers["X-Foundry-Preview"] = provided.previewHeader;
  }
  if (provided.screenMode === "mobile_app") {
    headers["X-Foundry-Screen"] = "mobile";
    headers["X-Foundry-Client"] = "mobile";
  } else if (
    provided.screenMode === "desktop" ||
    provided.screenMode === "tablet" ||
    provided.screenMode === "mobile"
  ) {
    headers["X-Foundry-Screen"] = provided.screenMode;
    if (provided.clientMode) headers["X-Foundry-Client"] = provided.clientMode;
  } else if (provided.clientMode) {
    headers["X-Foundry-Client"] = provided.clientMode;
  }
  return headers;
}

export function getClientPreviewOverrides(): Readonly<ClientPreviewOverrides> {
  return clientPreviewOverrides;
}

export function setClientPreviewOverrides(next: ClientPreviewOverrides | null): void {
  const normalized: Readonly<ClientPreviewOverrides> =
    next && Object.keys(next).length > 0 ? Object.freeze({ ...next }) : EMPTY_CLIENT_PREVIEW;
  if (normalized === clientPreviewOverrides) return;
  clientPreviewOverrides = normalized;
  clientPreviewListeners.forEach(listener => listener());
}

export function subscribeClientPreviewOverrides(listener: () => void): () => void {
  clientPreviewListeners.add(listener);
  return () => {
    clientPreviewListeners.delete(listener);
  };
}

export function registerSessionResetter(resetter: (application?: Application) => void): void {
  sessionResetter = resetter;
}

export function resetCachedSession(application?: Application): void {
  sessionResetter?.(application);
}
