// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { DiditVerification } from "./DiditVerification";
const session = {
  session_id: "10000000-0000-4000-8000-000000000001",
  verification_url: "https://verify.didit.me/session/isolated"
};
let host: HTMLDivElement, root: Root;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
});
const send = async (
  frame: HTMLIFrameElement,
  type: string,
  data: object = {},
  origin = "https://verify.didit.me",
  source: MessageEventSource | null = frame.contentWindow
) => {
  await act(async () => {
    window.dispatchEvent(new MessageEvent("message", { origin, source, data: { type, data } }));
  });
};
it("keeps one frame through layout and React updates and treats events only as refresh hints", async () => {
  const update = vi.fn(),
    cancel = vi.fn();
  const view = () => <DiditVerification session={session} onUpdate={update} onCancel={cancel} />;
  await act(async () => root.render(view()));
  const frame = host.querySelector("iframe")!;
  await send(frame, "didit:ready", { sessionId: session.session_id });
  expect(host.textContent).not.toContain("Opening Verification");
  await send(frame, "didit:layout", { contentHeight: 612 });
  await act(async () => root.render(view()));
  expect(host.querySelector("iframe")).toBe(frame);
  expect(frame.style.height).toBe("612px");
  await send(
    frame,
    "didit:completed",
    { sessionId: session.session_id, status: "Approved" },
    "https://untrusted.example"
  );
  await send(frame, "didit:completed", { sessionId: "other", status: "Approved" });
  expect(update).not.toHaveBeenCalled();
  await send(frame, "didit:completed", { sessionId: session.session_id, status: "Approved" });
  expect(update).toHaveBeenCalledOnce();
  expect(host.textContent).not.toContain("Identity Verified");
  expect(cancel).not.toHaveBeenCalled();
});
it("ends loading on failure, shows one error, and retries the presentation only after server recovery succeeds", async () => {
  vi.useFakeTimers();
  const recover = vi.fn().mockResolvedValue(true);
  const view = (requestError?: Error) => (
    <DiditVerification
      session={session}
      onUpdate={() => {}}
      onCancel={() => {}}
      onRecover={recover}
      requestError={requestError}
    />
  );
  await act(async () => root.render(view()));
  const original = host.querySelector("iframe");
  await act(async () => vi.advanceTimersByTime(20001));
  expect(host.textContent).not.toContain("Opening Verification");
  expect(host.querySelectorAll('[role="alert"]')).toHaveLength(1);
  await act(async () => root.render(view(new Error("The provider could not be reached."))));
  expect(host.querySelectorAll('[role="alert"]')).toHaveLength(1);
  await act(async () => root.render(view()));
  await act(async () => host.querySelector<HTMLButtonElement>("button")!.click());
  expect(recover).toHaveBeenCalledOnce();
  expect(host.querySelector("iframe")).not.toBe(original);
});
