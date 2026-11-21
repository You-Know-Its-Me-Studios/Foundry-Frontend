// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppContext } from "../app/state";
import { PageResourceCache } from "../app/resources";
import { emptyPublicView } from "../app/publicSnapshot";
import { ServiceError } from "../domain/models";
import { projectMembership, type OwnershipTransfer } from "../services/projectMembership";
import { OwnershipTransfers, ProjectMembershipHistory } from "./ProjectMembership";

// The signing workflow has its own tests; here it stands in as a modal that signs and resumes.
vi.mock("./SellingRequirements", async () => {
  const { createElement: h } = await import("react");
  return {
    SellingRequirements: ({ commercial, resume }: { commercial?: boolean; resume: () => Promise<unknown> }) =>
      h("div", { role: "dialog", "data-commercial": String(!!commercial) },
        h("button", { onClick: () => void resume() }, "Continue Original Action"))
  };
});

let root: Root, host: HTMLDivElement;
const incoming: OwnershipTransfer = {
  id: "proposal",
  projectId: "project",
  projectName: "Visible Proposal Name",
  fromProfileId: "owner",
  targetProfileId: "recipient",
  status: "pending",
  createdAt: "2026-11-01T12:00:00Z"
};
const button = (text: string) =>
  Array.from(host.querySelectorAll("button")).find(item => item.textContent === text)!;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
    close(this: HTMLDialogElement) {
      this.removeAttribute("open");
    }
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});
async function render(element: ReturnType<typeof createElement>, actor = "recipient") {
  const data = emptyPublicView();
  data.session.profileId = actor;
  data.profiles = [{ id: actor, name: "Current Actor" } as never];
  const app = {
    data,
    application: "foundry",
    appLoading: false,
    resources: new PageResourceCache(),
    refresh: vi.fn().mockResolvedValue(undefined),
    act: async (task: () => Promise<unknown>) => task()
  };
  await act(async () =>
    root.render(
      createElement(
        AppContext.Provider,
        { value: app as never },
        createElement(MemoryRouter, {}, element)
      )
    )
  );
  return app;
}

it("requires deliberate acceptance and preserves the same attempt after a failed authoritative transition", async () => {
  let accepted = false;
  vi.spyOn(projectMembership, "transfers").mockImplementation(async () => ({
    items: [{ ...incoming, status: accepted ? "accepted" : "pending" }],
    page: 1,
    pageSize: 20,
    total: 1
  }));
  const accept = vi
    .spyOn(projectMembership, "accept")
    .mockRejectedValueOnce(new ServiceError("CONFLICT", "The current proposal changed."))
    .mockImplementation(async () => {
      accepted = true;
      return {
        id: "receipt",
        projectId: "project",
        kind: "ownership-transferred",
        status: "completed",
        at: incoming.createdAt
      };
    });
  const app = await render(createElement(OwnershipTransfers));
  expect(accept).not.toHaveBeenCalled();
  await act(async () => button("Review Ownership Acceptance").click());
  expect(host.querySelector("dialog")?.textContent).toContain("does not cancel paid commitments");
  await act(async () => button("Accept Project Ownership").click());
  expect(host.textContent).toContain("The current proposal changed.");
  expect(host.textContent).toContain("Awaiting Acceptance");
  expect(app.data.projects).toEqual([]);
  const first = accept.mock.calls[0];
  await act(async () => button("Accept Project Ownership").click());
  expect(accept.mock.calls[1]).toEqual(first);
  expect(host.textContent).toContain("Accepted");
  expect(host.querySelector('a[href="/manage/project/team"]')).not.toBeNull();
});

it("shows the Commercial Access Agreement inline for a paid project, then completes the transfer", async () => {
  let accepted = false;
  vi.spyOn(projectMembership, "transfers").mockImplementation(async () => ({
    items: [{ ...incoming, status: accepted ? "accepted" : "pending" }],
    page: 1,
    pageSize: 20,
    total: 1
  }));
  const accept = vi
    .spyOn(projectMembership, "accept")
    .mockRejectedValueOnce(
      new ServiceError("PERMISSION", "Sign the Commercial Access Agreement to take over a project with paid roles.", { commercialAccess: "required" })
    )
    .mockImplementation(async () => {
      accepted = true;
      return { id: "receipt", projectId: "project", kind: "ownership-transferred", status: "completed", at: incoming.createdAt };
    });
  await render(createElement(OwnershipTransfers));
  await act(async () => button("Review Ownership Acceptance").click());
  await act(async () => button("Accept Project Ownership").click());
  // The confirmation closes and the agreement opens in its place, with no error shown.
  expect(host.querySelector('[data-commercial="true"]')).not.toBeNull();
  expect(host.textContent).not.toContain("Sign the Commercial Access Agreement to take over");
  await act(async () => button("Continue Original Action").click());
  expect(accept).toHaveBeenCalledTimes(2);
  expect(host.textContent).toContain("Accepted");
});

it("offers withdrawal only for the actor's pending outgoing proposal and never acceptance on their own proposal", async () => {
  vi.spyOn(projectMembership, "transfers").mockResolvedValue({
    items: [
      { ...incoming, status: "pending" },
      { ...incoming, id: "accepted", status: "accepted" }
    ],
    page: 1,
    pageSize: 20,
    total: 2
  });
  await render(createElement(OwnershipTransfers), "owner");
  expect(button("Review Ownership Acceptance")).toBeUndefined();
  expect(
    Array.from(host.querySelectorAll("button")).filter(
      item => item.textContent === "Withdraw Ownership Proposal"
    )
  ).toHaveLength(1);
  await act(async () => button("Withdraw Ownership Proposal").click());
  expect(host.querySelector("dialog")?.textContent).toContain(
    "does not reverse an accepted transfer"
  );
});

it("keeps departed membership evidence visible without treating it as access to a project or paid content", async () => {
  vi.spyOn(projectMembership, "history").mockResolvedValue({
    items: [
      {
        id: "history",
        projectId: "private-project",
        projectName: "Historical Project Name",
        kind: "leave",
        actorId: "recipient",
        profileId: "recipient",
        at: incoming.createdAt,
        membership: {
          id: "member",
          projectId: "private-project",
          profileId: "recipient",
          permission: "member",
          title: "Contributor",
          joinedAt: incoming.createdAt,
          offerId: "accepted-offer",
          acceptedRevision: 2
        }
      }
    ],
    page: 1,
    pageSize: 20,
    total: 1
  });
  await render(createElement(ProjectMembershipHistory));
  expect(host.textContent).toContain("does not restore unavailable project access");
  expect(host.textContent).toContain("Historical Project Name");
  expect(host.querySelector('a[href="/workspace/offers/accepted-offer"]')).not.toBeNull();
  expect(host.querySelector('a[href^="/manage/"]')).toBeNull();
});
