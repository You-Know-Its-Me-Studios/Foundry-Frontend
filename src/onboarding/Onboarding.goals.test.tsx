// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ServiceError } from "../domain/models";
import type { SetupSave, SetupState } from "./state";

const mocks = vi.hoisted(() => ({
  application: "alloy" as "alloy" | "foundry",
  save: vi.fn(),
  setup: { data: undefined as unknown, error: undefined, update: vi.fn(), refresh: vi.fn() }
}));
vi.mock("../services/application", async importOriginal => ({
  ...(await importOriginal<typeof import("../services/application")>()),
  currentApplication: () => mocks.application
}));
vi.mock("../app/state", () => ({
  useApp: () => ({
    appLoading: false,
    application: mocks.application,
    account: { onboardingRequired: true },
    data: { session: { profileId: "member" } },
    refreshAccount: vi.fn(),
    refresh: vi.fn()
  }),
  usePerson: () => ({ id: "member", name: "Member", handle: "member" })
}));
vi.mock("./state", () => ({
  setupServices: { save: mocks.save, state: vi.fn() },
  useOnboarding: () => mocks.setup
}));
vi.mock("../app/expansion", () => ({
  useExpansion: () => ({ data: undefined, loading: false, refresh: vi.fn() }),
  expansionServices: {}
}));
vi.mock("../components/PolicyNotices", () => ({ PolicyNotices: () => null }));
vi.mock("../components/AccountIdentity", () => ({ AccountIdentity: () => null }));
vi.mock("../components/ProfilePhotoField", () => ({ ProfilePhotoField: () => null }));
vi.mock("../pages/SellerSetup", () => ({ SellerIdentity: () => null, StorefrontForm: () => null }));
vi.mock("../services/marketplace", () => ({ marketplaceServices: {} }));
vi.mock("../services/api", () => ({
  authClient: {},
  isDemoMode: false,
  isLocalMockMode: false,
  request: vi.fn()
}));
import { RequiredOnboarding } from "./Onboarding";

const options = [
  {
    id: "collaborate",
    label: "Work With Others",
    description: "Message people and share work.",
    href: "/alloy"
  },
  {
    id: "learn",
    label: "Join a Community",
    description: "Take part in Hubs.",
    href: "/alloy/communities"
  }
] as SetupState["options"];
const profile = {
  name: "Member",
  handle: "member",
  headline: "",
  bio: "",
  disciplines: [],
  visibility: "private"
} as SetupState["input"]["profile"];
const state = (goals: string[], saved = false, revision = saved ? 1 : 0): SetupState => ({
  application: "alloy",
  profileId: "member",
  revision,
  required: true,
  complete: false,
  options,
  history: {},
  input: { goals: goals as SetupState["input"]["goals"], profile },
  activeStep: saved ? "profile" : "goals",
  steps: [
    { id: "email", label: "Verify Email", complete: true, available: true },
    { id: "goals", label: "Why Are You Here?", complete: saved, available: true },
    { id: "profile", label: "Set Up Your Profile", complete: false, available: saved },
    { id: "finish", label: "Ready to Begin", complete: false, available: false }
  ]
});
let root: Root, host: HTMLDivElement;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.useFakeTimers();
  mocks.application = "alloy";
  mocks.save.mockReset();
  mocks.setup.update.mockReset();
  mocks.setup.data = state([]);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
});
const render = () =>
  act(async () =>
    root.render(
      createElement(
        MemoryRouter,
        { initialEntries: ["/alloy/onboarding"] },
        createElement(RequiredOnboarding)
      )
    )
  );
const goal = (id: string) =>
  host.querySelector<HTMLInputElement>(
    `.setup-goals input[value="${id}"], .setup-goals input[name="${id}"]`
  ) ||
  Array.from(host.querySelectorAll<HTMLInputElement>(".setup-goals input[type=checkbox]"))[
    options.findIndex(option => option.id === id)
  ];
const button = (text: string) =>
  Array.from(host.querySelectorAll<HTMLButtonElement>("button")).find(
    item => item.textContent?.trim() === text
  );
const continueButton = () =>
  host.querySelector<HTMLButtonElement>(".setup-save-footer .actions .button:not(.subtle)")!;
const status = () => host.querySelector(".setup-feedback")?.textContent;

it("keeps goal selections local: no autosave, no Save Progress and no saved confirmation", async () => {
  await render();
  expect(host.querySelector("#setup-step-heading")?.textContent).toBe("Why Are You Here?");
  await act(async () => goal("collaborate").click());
  await act(async () => goal("learn").click());
  await act(async () => goal("learn").click());
  // Well past the draft-save delay that longer forms use.
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5000);
  });
  expect(mocks.save).not.toHaveBeenCalled();
  expect(button("Save Progress")).toBeUndefined();
  expect(host.textContent).not.toContain("Progress saved");
  expect(status()).toBe("");
  expect(goal("collaborate").checked).toBe(true);
  expect(goal("learn").checked).toBe(false);
});

it("saves once on Continue with an inline pending indicator and advances only after success", async () => {
  let finish!: (value: SetupState) => void;
  mocks.save.mockImplementation(
    () =>
      new Promise<SetupState>(resolve => {
        finish = resolve;
      })
  );
  await render();
  expect(continueButton().disabled).toBe(true);
  await act(async () => goal("learn").click());
  await act(async () => goal("collaborate").click());
  await act(async () => continueButton().click());
  expect(mocks.save).toHaveBeenCalledTimes(1);
  const request = mocks.save.mock.calls[0][0] as SetupSave;
  expect(request).toMatchObject({
    action: "continue",
    step: "goals",
    goals: ["collaborate", "learn"],
    revision: 0
  });
  // Pending is shown on the button itself, and the step has not changed yet.
  expect(continueButton().querySelector(".pending")).not.toBeNull();
  expect(continueButton().getAttribute("aria-busy")).toBe("true");
  expect(continueButton().disabled).toBe(true);
  expect(status()).toBe("");
  expect(host.querySelector("#setup-step-heading")?.textContent).toBe("Why Are You Here?");
  await act(async () => {
    finish(state(["collaborate", "learn"], true));
  });
  expect(mocks.save).toHaveBeenCalledTimes(1);
  expect(host.querySelector("#setup-step-heading")?.textContent).toBe("Set Up Your Profile");
  expect(host.textContent).not.toContain("Progress saved");
});

it("preserves the selections and stays on the step when the save fails, then succeeds on retry", async () => {
  mocks.save.mockRejectedValueOnce(
    new ServiceError("STORAGE", "Setup could not be saved. Try again.")
  );
  await render();
  await act(async () => goal("collaborate").click());
  await act(async () => continueButton().click());
  expect(host.querySelector("#setup-step-heading")?.textContent).toBe("Why Are You Here?");
  expect(host.textContent).toContain("Setup could not be saved. Try again.");
  expect(goal("collaborate").checked).toBe(true);
  expect(continueButton().disabled).toBe(false);
  expect(continueButton().querySelector(".pending")).toBeNull();
  mocks.save.mockResolvedValueOnce(state(["collaborate"], true));
  await act(async () => continueButton().click());
  expect(mocks.save).toHaveBeenCalledTimes(2);
  // The retry reuses the original request identity so a lost acknowledgement is not applied twice.
  expect((mocks.save.mock.calls[1][0] as SetupSave).requestId).toBe(
    (mocks.save.mock.calls[0][0] as SetupSave).requestId
  );
  expect(host.querySelector("#setup-step-heading")?.textContent).toBe("Set Up Your Profile");
});

it("still draft-saves the longer profile form", async () => {
  mocks.setup.data = state(["collaborate"], true);
  mocks.save.mockImplementation(async (request: SetupSave) => ({
    ...state(["collaborate"], true, request.revision + 1),
    input: { goals: ["collaborate"], profile: request.profile! }
  }));
  await render();
  expect(host.querySelector("#setup-step-heading")?.textContent).toBe("Set Up Your Profile");
  const headline = host.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    '[name="headline"], #setup-headline, .setup-stage textarea, .setup-stage input[type="text"]'
  )!;
  expect(headline).not.toBeNull();
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(headline), "value")!.set!;
  await act(async () => {
    setter.call(headline, "Sound designer");
    headline.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(button("Save Progress")).toBeDefined();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(mocks.save).toHaveBeenCalledTimes(1);
  expect((mocks.save.mock.calls[0][0] as SetupSave).action).toBe("draft");
  expect(status()).toBe("Progress saved.");
});
