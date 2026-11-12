// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { CreatorInvitation } from "./CreatorInvitation";
import { request } from "../services/api";

vi.mock("../app/state", () => ({ useApp: () => ({ account: { emailVerified: true } }) }));
vi.mock("../services/api", () => ({
  request: vi.fn(async () => ({
    status: "active",
    promotion: { endsAt: "2026-12-11T00:00:00.000Z" }
  }))
}));

let host: HTMLDivElement | null = null;
afterEach(() => {
  host?.remove();
  host = null;
  vi.mocked(request).mockClear();
});

it("accepts the emailed token only after the member confirms", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const token = "single-use-invitation-token-123456";
  host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={[`/creators/invitation?token=${token}`]}>
        <CreatorInvitation />
      </MemoryRouter>
    )
  );
  expect(request).not.toHaveBeenCalled();
  const button = host.querySelector("button");
  expect(button?.textContent).toContain("Accept Invitation");
  await act(async () => button?.click());
  expect(request).toHaveBeenCalledWith("/creator-program/invitations/accept", "POST", { token });
  expect(host.textContent).toContain("Your invitation is accepted");
  await act(async () => root.unmount());
});
