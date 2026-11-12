// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PolicyNotices } from "./PolicyNotices";

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  refresh: vi.fn(),
  notices: [
    {
      id: "notice-1",
      policyId: "policy-1",
      policyKind: "terms",
      digest: "digest",
      title: "Terms",
      version: "2",
      url: "/terms",
      kind: "material" as const,
      effectiveAt: "2026-01-01T00:00:00.000Z",
      delivered: false
    }
  ]
}));

vi.mock("../app/state", () => ({
  useApp: () => ({ data: { session: { profileId: "member-1" } }, account: null }),
  useTask: () => ({ pending: false, error: undefined, run: vi.fn() })
}));
vi.mock("../app/expansion", () => ({
  useExpansion: () => ({ data: mocks.notices, error: undefined, refresh: mocks.refresh })
}));
vi.mock("../services/api", () => ({
  isDemoMode: false,
  request: mocks.request
}));
vi.mock("./ApplicationNavigation", () => ({ Link: "a" }));
vi.mock("./ui", () => ({
  DateLabel: ({ value }: { value: string }) => <time>{value}</time>,
  ErrorBox: () => null
}));

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  mocks.request.mockResolvedValue(undefined);
  mocks.refresh.mockResolvedValue(undefined);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.clearAllMocks();
});

it("marks an unseen notice once when unrelated renders occur", async () => {
  await act(async () => root.render(<PolicyNotices />));
  expect(mocks.request).toHaveBeenCalledWith("/auth/policy-notices/seen", "POST", {
    id: "notice-1"
  });
  expect(mocks.request).toHaveBeenCalledTimes(1);
  expect(mocks.refresh).toHaveBeenCalledWith({ background: true });

  await act(async () => root.render(<PolicyNotices />));
  expect(mocks.request).toHaveBeenCalledTimes(1);
});
