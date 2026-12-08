// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ProoflineStatus } from "../services/trust";

const mocks = vi.hoisted(() => ({ ownProofline: vi.fn() }));
vi.mock("../services/trust", () => ({ trustApi: { ownProofline: mocks.ownProofline } }));
vi.mock("../app/expansion", async () => {
  const { useCallback, useEffect, useState } = await import("react");
  return {
    useExpansion: <T,>(_key: string, load: () => Promise<T>) => {
      const [data, setData] = useState<T>();
      const [error, setError] = useState<unknown>();
      const refresh = useCallback(() => load().then(setData, setError), [load]);
      useEffect(() => {
        void load().then(setData, setError);
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
      return { data, error, loading: !data && !error, refresh };
    }
  };
});
vi.mock("./ui", () => ({
  ErrorBox: ({ error }: { error: Error }) => <p role="alert">{error.message}</p>
}));
import { ProoflineProgress } from "./ProoflineProgress";

const status = (milestones: Partial<ProoflineStatus["milestones"]> = {}): ProoflineStatus => {
  const all: ProoflineStatus["milestones"] = {
    identityVerified: { met: true },
    shippedWork: { met: false, count: 0, target: 1 },
    communityTraction: { met: false, uniqueUsers: 3, target: 5, teamRoles: 0 },
    standingAndPresence: { met: false, hasAvatar: false, hasBio: true, cleanStanding: false },
    ...milestones
  };
  const completedCount = Object.values(all).filter(item => item.met).length;
  return { earned: completedCount === 4, completedCount, totalCount: 4, milestones: all };
};

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.clearAllMocks();
});
const render = () =>
  act(async () =>
    root.render(
      <MemoryRouter>
        <ProoflineProgress profileId="me" version="1" />
      </MemoryRouter>
    )
  );
const milestones = () =>
  Array.from(host.querySelectorAll("li"), item => [item.querySelector("strong")?.textContent, item.getAttribute("data-met")]);
const milestone = (title: string) =>
  [...host.querySelectorAll("li")].find(item => item.querySelector("strong")?.textContent === title)!;

it("lists the four milestones with what is still missing and where to fix it", async () => {
  mocks.ownProofline.mockResolvedValue(status());
  await render();
  expect(host.querySelector("h2")?.textContent).toBe("Proofline Progress");
  expect(host.querySelector('.proofline-mark[data-earned="false"] .proofline-icon')).not.toBeNull();
  expect(host.textContent).toContain("1 of 4 milestones complete");
  expect(host.querySelector("section")?.getAttribute("data-earned")).toBe("false");
  expect(milestones()).toEqual([
    ["Identity verified", "true"],
    ["Shipped & Package X-Ray cleared", "false"],
    ["Community traction", "false"],
    ["Complete profile & good standing", "false"]
  ]);
  // A met milestone needs no action.
  expect(milestone("Identity verified").textContent).toContain("Your identity is verified.");
  expect(milestone("Identity verified").querySelector("a")).toBeNull();
  expect(milestone("Shipped & Package X-Ray cleared").textContent).toContain("0 / 1 published product or course");
  expect(milestone("Shipped & Package X-Ray cleared").querySelector("a")?.getAttribute("href")).toBe("/workspace/store");
  expect(milestone("Community traction").textContent).toContain(
    "3 / 5 unique members across your products and courses, or 1 accepted public team role"
  );
  expect(milestone("Complete profile & good standing").textContent).toContain(
    "Add a profile photo. Your account has an active restriction."
  );
  expect(milestone("Complete profile & good standing").querySelector("a")?.getAttribute("href")).toBe(
    "/workspace/settings?tab=profile"
  );
  expect(host.querySelector('a[href="/help/foundry/security-and-trust#proofline"]')?.textContent).toBe("About Proofline");
});

it("names an accepted team role and points an unverified member to Security", async () => {
  mocks.ownProofline.mockResolvedValue(
    status({
      identityVerified: { met: false },
      communityTraction: { met: true, uniqueUsers: 0, target: 5, teamRoles: 1 },
      standingAndPresence: { met: false, hasAvatar: true, hasBio: true, cleanStanding: false }
    })
  );
  await render();
  expect(milestone("Identity verified").querySelector("a")?.getAttribute("href")).toBe("/workspace/security#identity");
  expect(milestone("Community traction").textContent).toContain("You have an accepted role on a public project team.");
  // Only a missing photo or bio is something to edit; a restriction is not.
  expect(milestone("Complete profile & good standing").textContent).toContain("Your account has an active restriction.");
  expect(milestone("Complete profile & good standing").querySelector("a")).toBeNull();
});

it("shows the approved badge without the checklist once every milestone holds", async () => {
  mocks.ownProofline.mockResolvedValue(
    status({
      shippedWork: { met: true, count: 2, target: 1 },
      communityTraction: { met: true, uniqueUsers: 7, target: 5, teamRoles: 0 },
      standingAndPresence: { met: true, hasAvatar: true, hasBio: true, cleanStanding: true }
    })
  );
  await render();
  expect(host.querySelector("h2")?.textContent).toBe("Proofline Approved");
  expect(host.querySelector('.proofline-mark[data-earned="true"] .proofline-icon')).not.toBeNull();
  expect(host.querySelector(".proofline-badge")).toBeNull();
  expect(host.querySelector("section")?.getAttribute("data-earned")).toBe("true");
  expect(host.textContent).toContain("Your Proofline badge is live on your Profile, Storefront and Package X-Ray cards.");
  expect(host.querySelectorAll("li")).toHaveLength(0);
});

it("reports a failed read with a retry", async () => {
  mocks.ownProofline.mockRejectedValue(new Error("Proofline could not load."));
  await render();
  expect(host.querySelector('[role="alert"]')?.textContent).toBe("Proofline could not load.");
  expect(host.querySelector("section")).toBeNull();
});
