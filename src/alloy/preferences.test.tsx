// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  app: { data: { session: { profileId: "alice" as string | null } } },
  state: {} as any,
  save: vi.fn(),
  listeners: [] as (() => void)[],
}));
vi.mock("../app/state", () => ({ useApp: () => mocks.app }));
vi.mock("./api", () => ({ alloyApi: { savePreferences: mocks.save } }));
vi.mock("./state", () => ({
  useAlloy: () => mocks.state,
  errorText: (e: Error) => e.message,
  readDevicePreferences: () => ({ browserNotifications: false, sounds: false }),
  writeDevicePreferences: vi.fn(),
  enableNotificationSound: vi.fn(),
}));
import {
  AlloyPreferencesProvider,
  DEFAULT_PREFERENCES,
  useAlloyPreferences,
} from "./preferences";
let root: Root,
  container: HTMLDivElement,
  current: ReturnType<typeof useAlloyPreferences>;
function Consumer() {
  current = useAlloyPreferences();
  return createElement(
    "p",
    null,
    `${current.resolvedTheme}:${current.preferences.appearance.textSize}`,
  );
}
function render() {
  root.render(
    createElement(AlloyPreferencesProvider, {
      children: createElement(Consumer),
    }),
  );
}
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.app.data.session.profileId = "alice";
  mocks.state = {
    home: {
      profileId: "alice",
      preferences: structuredClone(DEFAULT_PREFERENCES),
    },
    refresh: vi.fn(async () => {}),
    loading: false,
    error: "",
  };
  mocks.save.mockReset();
  mocks.listeners.length = 0;
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: true,
      addEventListener: (_: string, fn: () => void) => mocks.listeners.push(fn),
      removeEventListener: vi.fn(),
    })),
  );
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
it("uses authenticated server preferences and keeps a successful save over an older in-flight home snapshot", async () => {
  await act(async () => render());
  expect(current.resolvedTheme).toBe("graphite");
  const saved = {
    ...structuredClone(DEFAULT_PREFERENCES),
    revision: 1,
    appearance: {
      ...DEFAULT_PREFERENCES.appearance,
      theme: "system",
      textSize: "large",
    },
  };
  mocks.save.mockResolvedValue(saved);
  await act(async () =>
    current.update({ appearance: { theme: "system", textSize: "large" } }),
  );
  expect(mocks.save).toHaveBeenCalledWith({
    appearance: { theme: "system", textSize: "large" },
  });
  expect(current.resolvedTheme).toBe("light");
  expect(current.preferences.appearance.textSize).toBe("large");
  expect(mocks.state.refresh).toHaveBeenCalledOnce();
  mocks.state.home.preferences = {
    ...saved,
    revision: 2,
    appearance: { ...saved.appearance, theme: "graphite" },
  };
  await act(async () => render());
  expect(current.resolvedTheme).toBe("graphite");
});
it("does not apply a late account A response to account B", async () => {
  let resolve!: (value: unknown) => void;
  mocks.save.mockReturnValue(
    new Promise((r) => {
      resolve = r;
    }),
  );
  await act(async () => render());
  let pending!: Promise<void>;
  await act(async () => {
    pending = current.update({ appearance: { theme: "light" } });
  });
  mocks.app.data.session.profileId = "bob";
  mocks.state.home = {
    profileId: "bob",
    preferences: structuredClone(DEFAULT_PREFERENCES),
  };
  await act(async () => render());
  await act(async () => {
    resolve({
      ...DEFAULT_PREFERENCES,
      revision: 1,
      appearance: { ...DEFAULT_PREFERENCES.appearance, theme: "light" },
    });
    await pending;
  });
  expect(current.resolvedTheme).toBe("graphite");
  expect(mocks.state.refresh).not.toHaveBeenCalled();
});
it("retains the saved value and exposes a failed mutation instead of claiming success", async () => {
  await act(async () => render());
  mocks.save.mockRejectedValue(new Error("Saving is temporarily unavailable"));
  await act(async () => {
    await expect(
      current.update({ appearance: { density: "compact" } }),
    ).rejects.toThrow("temporarily unavailable");
  });
  expect(current.preferences.appearance.density).toBe("comfortable");
  expect(current.error).toContain("temporarily unavailable");
  expect(current.saving).toBe(false);
});
