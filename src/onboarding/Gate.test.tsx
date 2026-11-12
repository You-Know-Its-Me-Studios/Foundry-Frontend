// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({
  account: null as null | { onboardingRequired?: boolean },
  application: "foundry" as "foundry" | "alloy",
  appLoading: false
}));
vi.mock("../app/state", () => ({ useApp: () => ({ ...state, refresh: vi.fn() }) }));
vi.mock("../services/api", async importOriginal => ({
  ...(await importOriginal<typeof import("../services/api")>()),
  isLocalMockMode: false,
  authClient: { logout: vi.fn(), logoutAll: vi.fn() }
}));
import { OnboardingGate } from "./Gate";
let element: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  state.account = null;
  state.application = "foundry";
  state.appLoading = false;
  element = document.createElement("div");
  document.body.append(element);
  root = createRoot(element);
});
afterEach(async () => {
  await act(async () => root.unmount());
  element.remove();
});
async function render(path: string) {
  const router = createMemoryRouter(
    [
      {
        path: "*",
        element: (
          <OnboardingGate>
            <p>Application Content</p>
          </OnboardingGate>
        )
      }
    ],
    { initialEntries: [path] }
  );
  await act(async () => root.render(<RouterProvider router={router} />));
  return router;
}
it("redirects pending direct links in either application to the dedicated flow", async () => {
  state.account = { onboardingRequired: true };
  state.application = "alloy";
  const router = await render("/alloy/conversations/private?thread=message-1");
  expect(router.state.location.pathname).toBe("/alloy/onboarding");
  expect(new URLSearchParams(router.state.location.search).get("next")).toBe(
    "/alloy/conversations/private?thread=message-1"
  );
  state.application = "foundry";
  await act(async () => router.navigate("/workspace"));
  expect(router.state.location.pathname).toBe("/onboarding");
});
it("retains verification, recovery, sign-in and required policy access", async () => {
  state.account = { onboardingRequired: true };
  const router = await render("/verify-email?token=synthetic");
  for (const path of [
    "/verify-email",
    "/sign-in/mfa",
    "/forgot-password",
    "/reset-password",
    "/terms",
    "/privacy"
  ]) {
    await act(async () => router.navigate(path));
    expect(router.state.location.pathname).toBe(path);
  }
});
it("leaves anonymous browsing and pre-existing accounts outside the gate", async () => {
  const router = await render("/learning");
  expect(router.state.location.pathname).toBe("/learning");
  state.account = {};
  await act(async () => router.navigate("/alloy"));
  expect(router.state.location.pathname).toBe("/alloy");
  expect(element.textContent).toContain("Application Content");
});
it("does not briefly render application content before initial account resolution", async () => {
  state.appLoading = true;
  await render("/alloy");
  expect(element.textContent).not.toContain("Application Content");
  expect(element.textContent).toContain("Loading Account");
});
