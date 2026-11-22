// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("../services/api", () => ({ request: mocks.request }));
vi.mock("./AgentAccess", () => ({
  CopyButton: ({ label }: { label: string }) => <button type="button">{label}</button>
}));
vi.mock("./ui", () => ({
  ErrorNotice: ({ error }: { error?: string }) => (error ? <p role="alert">{error}</p> : null),
  Loading: () => null
}));
vi.mock("./state", async () => {
  const { useCallback, useEffect, useState } = await import("react");
  return {
    useResource: <T,>(load: (signal: AbortSignal) => Promise<T>) => {
      const [data, setData] = useState<T>();
      const refresh = useCallback(() => load(new AbortController().signal).then(setData), [load]);
      useEffect(() => {
        void refresh();
        // The fixture loads once per mount.
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
      return { data, error: "", refresh };
    },
    useAction: (after?: () => Promise<unknown>) => ({
      pending: false,
      error: "",
      run: async (task: () => Promise<unknown>) => {
        await task();
        await after?.();
      }
    })
  };
});
import { RoomGitHubSetting } from "./GitHubConnection";

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.clearAllMocks();
});
const button = (label: string) =>
  [...host.querySelectorAll("button")].find(item => item.textContent === label);

it("connects a Room and shows the webhook setup steps", async () => {
  const connected = {
    connected: true,
    id: "github-1",
    url: "https://api.example.test/api/webhooks/github/github-1",
    secret: "derived",
    createdAt: "2026-11-22T00:00:00.000Z"
  };
  mocks.request.mockImplementation(async (_path: string, method = "GET") =>
    method === "POST"
      ? connected
      : mocks.request.mock.calls.length > 2
        ? connected
        : { connected: false }
  );
  await act(async () => root.render(<RoomGitHubSetting conversationId="room-1" />));
  await act(async () => button("Connect GitHub")!.click());
  expect(mocks.request).toHaveBeenCalledWith("/integrations/github/rooms/room-1", "POST");
  expect(host.textContent).toContain("Waiting for GitHub's first delivery.");
  expect(host.textContent).toContain(connected.url);
  expect(host.textContent).toContain("Content type: application/json.");
  expect(button("Rotate Secret")).toBeDefined();
});
