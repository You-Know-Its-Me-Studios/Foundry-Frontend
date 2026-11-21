// @vitest-environment jsdom
// The viewer here is far from UTC, so a time formatted in the viewer's zone during hydration cannot match the server's.
process.env.TZ = "Pacific/Kiritimati";
import { act, createElement } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import type { MemberSession } from "../domain/expansion";

vi.mock("../app/state", () => ({ useApp: () => ({ data: { profiles: [] } }) }));

import { SessionCard } from "./SessionCard";

const session = {
  id: "s1", kind: "workshop", title: "Shader Clinic", summary: "Bring a shader.", ownerId: "host",
  startsAt: "2026-12-01T02:30:00.000Z", endsAt: "2026-12-01T03:30:00.000Z", price: { amount: 0 }
} as unknown as MemberSession;

for (const browse of [true, false])
  it(`keeps the server's ${browse ? "listing" : "compact"} session card for a viewer outside UTC, then shows their own time`, async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    expect(new Date(session.startsAt).getHours()).not.toBe(2);
    const card = () => createElement(MemoryRouter, null, createElement(SessionCard, { session, browse }));
    const host = document.createElement("div");
    document.body.append(host);
    host.innerHTML = renderToString(card());
    expect(host.textContent).toContain("2:30 AM UTC");
    const discarded: unknown[] = [];
    let root: Root;
    await act(async () => {
      root = hydrateRoot(host, card(), { onRecoverableError: error => discarded.push(error) });
    });
    expect(discarded).toEqual([]);
    expect(host.textContent).toContain("4:30 PM");
    expect(host.textContent).not.toContain("UTC");
    await act(async () => root.unmount());
    host.remove();
  });
