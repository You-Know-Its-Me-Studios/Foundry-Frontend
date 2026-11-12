// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AccountIdentity } from "./AccountIdentity";

const mocks = vi.hoisted(() => ({
  verified: false,
  refresh: vi.fn(async () => undefined)
}));
vi.mock("../app/state", () => ({
  useApp: () => ({
    data: { session: { profileId: "member-1" } },
    account: { identityRevision: 1, identityVerified: false }
  }),
  useTask: () => ({ pending: false, error: undefined, run: vi.fn() })
}));
vi.mock("../app/expansion", () => ({
  useExpansion: () => ({
    data: {
      available: true,
      verified: mocks.verified,
      identityRevision: 1,
      canResume: false,
      verification: "",
      disclosure: {
        version: "1",
        text: "Review verification disclosure",
        privacyUrl: "/privacy",
        providerPrivacyUrl: "https://example.invalid/privacy"
      }
    },
    error: undefined,
    refresh: mocks.refresh
  })
}));
vi.mock("../app/identity", () => ({
  useIdentitySync: () => ({ error: undefined, retry: vi.fn() })
}));
vi.mock("../services/api", () => ({ request: vi.fn() }));
vi.mock("./ApplicationNavigation", () => ({ Link: "a" }));
vi.mock("./DiditVerification", () => ({ DiditVerification: () => null }));
vi.mock("./ui", () => ({ ErrorBox: () => null, Pending: () => null }));

let root: Root;
let container: HTMLDivElement;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mocks.verified = false;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.clearAllMocks();
});

it("notifies the latest callback when identity verification becomes current", async () => {
  const first = vi.fn();
  const latest = vi.fn();
  const render = (onVerified: () => void) =>
    root.render(
      <MemoryRouter>
        <AccountIdentity onVerified={onVerified} />
      </MemoryRouter>
    );
  await act(() => render(first));
  await act(() => render(latest));
  mocks.verified = true;
  await act(() => render(latest));
  expect(first).not.toHaveBeenCalled();
  expect(latest).toHaveBeenCalledTimes(1);
});
