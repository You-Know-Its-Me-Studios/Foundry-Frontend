// @vitest-environment jsdom
import { act, useContext } from "react";
import { createPortal } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  app: { data: { session: { profileId: "alice" } } },
  state: {} as any,
  save: vi.fn()
}));
vi.mock("../app/state", () => ({ useApp: () => mocks.app }));
vi.mock("./api", () => ({ alloyApi: { savePreferences: mocks.save } }));
vi.mock("./state", () => ({
  useAlloy: () => mocks.state,
  errorText: (e: Error) => e.message,
  readDevicePreferences: () => ({ browserNotifications: false, sounds: false }),
  writeDevicePreferences: vi.fn(),
  enableNotificationSound: vi.fn()
}));
import { AlloyAppearanceContext } from "./appearance";
import { AlloyPreferencesProvider, DEFAULT_PREFERENCES, useAlloyPreferences } from "./preferences";

let root: Root,
  container: HTMLDivElement,
  portal: HTMLDivElement,
  current: ReturnType<typeof useAlloyPreferences>;
function Appearance({ name }: { name: string }) {
  const appearance = useContext(AlloyAppearanceContext);
  return <output data-name={name}>{JSON.stringify(appearance)}</output>;
}
function Consumer() {
  current = useAlloyPreferences();
  return (
    <>
      <Appearance name="inline" />
      {createPortal(<Appearance name="portal" />, portal)}
    </>
  );
}
const render = () =>
  root.render(
    <AlloyPreferencesProvider>
      <Consumer />
    </AlloyPreferencesProvider>
  );
const value = () => JSON.parse(portal.querySelector("output")!.textContent!);
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  mocks.app.data.session.profileId = "alice";
  mocks.state = {
    bootstrap: { profileId: "alice", preferences: structuredClone(DEFAULT_PREFERENCES) },
    bootstrapLoading: false,
    bootstrapError: "",
    refresh: vi.fn(async () => {})
  };
  mocks.save.mockReset();
  container = document.createElement("div");
  portal = document.createElement("div");
  document.body.append(container, portal);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  portal.remove();
  localStorage.clear();
});

it("publishes optimistic appearance identically to inline and portaled consumers and rolls both back on failure", async () => {
  let reject!: (error: Error) => void;
  mocks.save.mockReturnValue(
    new Promise((_resolve, fail) => {
      reject = fail;
    })
  );
  await act(async () => render());
  let pending!: Promise<void>;
  await act(async () => {
    pending = current.update({ appearance: { textSize: "large", density: "comfortable" } });
  });
  expect(value()).toEqual({ textSize: "large", density: "comfortable" });
  expect(container.querySelector("output")!.textContent).toBe(
    portal.querySelector("output")!.textContent
  );
  await act(async () => {
    reject(new Error("Rejected save"));
    await expect(pending).rejects.toThrow("Rejected save");
  });
  expect(value()).toEqual(DEFAULT_PREFERENCES.appearance);
  expect(current.error).toBe("Rejected save");
  expect(JSON.parse(localStorage.getItem("foundry:alloy:appearance:alice")!)).toEqual(
    DEFAULT_PREFERENCES.appearance
  );
});

it("uses only the current account cache before bootstrap and reconciles to authoritative server preferences", async () => {
  localStorage.setItem(
    "foundry:alloy:appearance:alice",
    JSON.stringify({ textSize: "large", density: "comfortable" })
  );
  mocks.state.bootstrap = undefined;
  mocks.state.bootstrapLoading = true;
  await act(async () => render());
  expect(value().textSize).toBe("large");
  expect(current.appearanceReady).toBe(true);
  expect(current.ready).toBe(false);
  mocks.app.data.session.profileId = "bob";
  await act(async () => render());
  expect(value()).toEqual(DEFAULT_PREFERENCES.appearance);
  expect(current.appearanceReady).toBe(false);
  mocks.state.bootstrap = {
    profileId: "bob",
    preferences: {
      ...DEFAULT_PREFERENCES,
      revision: 2,
      appearance: { textSize: "small", density: "comfortable" }
    }
  };
  await act(async () => render());
  expect(value().textSize).toBe("small");
  expect(current.ready).toBe(true);
  expect(JSON.parse(localStorage.getItem("foundry:alloy:appearance:bob")!).textSize).toBe("small");
  expect(JSON.parse(localStorage.getItem("foundry:alloy:appearance:alice")!).textSize).toBe(
    "large"
  );
});
