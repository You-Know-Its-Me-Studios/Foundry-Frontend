// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  app: { data: { session: { profileId: "alice" as string | null } } },
  state: {} as any,
  save: vi.fn(),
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
    `${current.preferences.appearance.textSize}:${current.preferences.appearance.density}`,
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
  const bootstrap = {
    profileId: "alice",
    preferences: structuredClone(DEFAULT_PREFERENCES),
  };
  mocks.state = {
    home: bootstrap,
    bootstrap,
    bootstrapLoading: false,
    bootstrapError: "",
    refresh: vi.fn(async () => {}),
    loading: false,
    error: "",
  };
  mocks.save.mockReset();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});
it("uses authenticated server preferences and keeps a successful save over an older in-flight home snapshot", async () => {
  await act(async () => render());
  expect(current.preferences.appearance.textSize).toBe("standard");
  const saved = {
    ...structuredClone(DEFAULT_PREFERENCES),
    revision: 1,
    appearance: {
      ...DEFAULT_PREFERENCES.appearance,
      textSize: "large",
      density: "comfortable",
    },
  };
  mocks.save.mockResolvedValue(saved);
  await act(async () =>
    current.update({ appearance: { textSize: "large", density: "comfortable" } }),
  );
  expect(mocks.save).toHaveBeenCalledWith({
    appearance: { textSize: "large", density: "comfortable" },
  });
  expect(current.preferences.appearance.density).toBe("comfortable");
  expect(current.preferences.appearance.textSize).toBe("large");
  expect(mocks.state.refresh).toHaveBeenCalledOnce();
  mocks.state.home.preferences = {
    ...saved,
    revision: 2,
    appearance: { ...saved.appearance, textSize: "small" },
  };
  await act(async () => render());
  expect(current.preferences.appearance.textSize).toBe("small");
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
    pending = current.update({ appearance: { textSize: "large" } });
  });
  mocks.app.data.session.profileId = "bob";
  mocks.state.home = {
    profileId: "bob",
    preferences: structuredClone(DEFAULT_PREFERENCES),
  };
  mocks.state.bootstrap = mocks.state.home;
  await act(async () => render());
  await act(async () => {
    resolve({
      ...DEFAULT_PREFERENCES,
      revision: 1,
      appearance: { ...DEFAULT_PREFERENCES.appearance, textSize: "large" },
    });
    await pending;
  });
  expect(current.preferences.appearance.textSize).toBe("standard");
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
