// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppContext } from "../app/state";
import { emptyPublicView } from "../app/publicSnapshot";
import type { MemberSession } from "../domain/expansion";
import { CommunityBody } from "./CommunityBodies";
let root: Root, host: HTMLDivElement;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});
async function render(overrides: Record<string, unknown> = {}) {
  const data = emptyPublicView();
  data.session.profileId = "attendee";
  data.profiles = [{ id: "attendee", name: "Attendee" } as never];
  const perform = vi.fn().mockResolvedValue(undefined),
    task = { run: (fn: () => Promise<unknown>) => fn(), pending: false };
  const record: MemberSession & {
    registrationCount: number;
    viewerRegistration: MemberSession["registrations"][number];
  } = {
    id: "session",
    ownerId: "host",
    title: "Workshop",
    summary: "",
    visibility: "public",
    state: "published",
    createdAt: "2026-11-01T10:00:00Z",
    updatedAt: "2026-11-01T10:00:00Z",
    kind: "workshop",
    startsAt: "2026-12-01T10:00:00Z",
    endsAt: "2026-12-01T11:00:00Z",
    meetingUrl: "",
    capacity: 10,
    eligibility: "",
    deliverables: "",
    prize: "",
    sponsorConfirmed: false,
    registrationCount: 2,
    registrations: [],
    submissions: [],
    price: { amount: 0, currency: "usd" },
    booking: { state: "open", availablePlaces: 8 },
    viewerRegistration: { personId: "attendee", status: "cancelled", at: "2026-11-02T10:00:00Z" },
    cancellationRefund: { status: "pending" },
    ...overrides
  };
  await act(async () =>
    root.render(
      createElement(
        AppContext.Provider,
        { value: { data, application: "foundry" } as never },
        createElement(
          MemoryRouter,
          {},
          createElement(CommunityBody, {
            kind: "sessions",
            record,
            own: false,
            administrator: false,
            open: vi.fn(),
            act: perform,
            pending: false,
            task: task as never
          })
        )
      )
    )
  );
  return perform;
}
it("keeps an earlier cancellation/refund truthful while allowing deliberate new registration when authoritative booking is open", async () => {
  const perform = await render();
  expect(host.textContent).toContain("Previous Registration Canceled");
  expect(host.textContent).toContain("refund is pending confirmation");
  const button = Array.from(host.querySelectorAll("button")).find(
    item => item.textContent === "Register Again Free"
  )!;
  expect(button).toBeTruthy();
  expect(perform).not.toHaveBeenCalled();
  await act(async () => button.click());
  expect(perform).toHaveBeenCalledWith("register", {});
});
it("does not offer re-registration for a host-cancelled event", async () => {
  await render({
    cancelledAt: "2026-11-03T10:00:00Z",
    booking: { state: "closed" }
  });
  expect(host.textContent).toContain("Bookings are closed because the host canceled");
  expect(host.textContent).not.toContain("Register Again Free");
});
it("shows full booking state rather than a false registration action", async () => {
  await render({
    booking: { state: "full", reason: "All places are reserved." }
  });
  expect(host.textContent).toContain("All places are reserved.");
  expect(host.textContent).not.toContain("Register Again Free");
});
