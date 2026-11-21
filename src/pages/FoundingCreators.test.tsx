// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  program: undefined as unknown,
  account: null as { email: string; emailVerified: boolean } | null,
  person: null as { id: string; name: string } | null
}));
const request = vi.hoisted(() => vi.fn());
vi.mock("../services/api", () => ({ request }));
vi.mock("../app/expansion", () => {
  const plan = (
    paidProducts: number | null,
    storageBytes: number,
    productCommissionBps: number
  ) => ({
    paidProducts,
    storageBytes,
    productCommissionBps
  });
  const pricing = {
    pricing: {
      memberships: {
        free: plan(5, 5e9, 500),
        plus: plan(25, 50e9, 300),
        pro: plan(null, 200e9, 100)
      }
    }
  };
  return {
    expansionServices: { commerce: { pricing: vi.fn() } },
    useExpansion: (key: string) => ({
      data: key === "pricing" ? pricing : state.program,
      loading: false,
      refresh: vi.fn()
    })
  };
});
vi.mock("../app/state", async () => {
  const { useState } = await import("react");
  return {
    useApp: () => ({ account: state.account }),
    usePerson: () => state.person,
    useTask: () => {
      const [pending, setPending] = useState(false),
        [error, setError] = useState<unknown>();
      return {
        pending,
        error,
        run: async (task: () => Promise<unknown>) => {
          setPending(true);
          setError(undefined);
          try {
            return await task();
          } catch (cause) {
            setError(cause);
            return undefined;
          } finally {
            setPending(false);
          }
        }
      };
    }
  };
});
vi.mock("../components/ExpansionUI", () => ({
  DataState: ({ children }: { children: unknown }) => children
}));

import { FoundingCreators } from "./FoundingCreators";

const open = {
  applicationsOpen: true,
  rolloutControlled: false,
  promotionDays: 90,
  promotionAmityCredits: 1000
};
let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  state.program = open;
  state.account = null;
  state.person = null;
  request.mockReset();
  request.mockResolvedValue({ status: "submitted" });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});
const render = () =>
  act(async () => root.render(createElement(MemoryRouter, null, createElement(FoundingCreators))));
const field = (label: string) =>
  [...host.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea")].find(
    control => control.getAttribute("aria-label")?.toLowerCase().startsWith(label.toLowerCase())
  );
async function type(label: string, value: string) {
  const control = field(label)!;
  const prototype =
    control instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(control, value);
    control.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const submit = () =>
  act(async () => {
    host
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
const pitch = "Offline-first field tools for small research teams.";

it("states the promotion from the server's figures and takes a visitor's application with their sign-up email", async () => {
  await render();
  const text = host.textContent!;
  expect(text).toContain(
    "A full Pro membership for 90 days from the day you accept, with no payment"
  );
  expect(text).toContain("1,000 Amity AI credits a month");
  expect(text).toContain("Unlimited paid products");
  expect(text).toContain("200 GB of storage");
  expect(text).toContain("You pay Pro’s seller fee on your paid sales, which is 1%.");
  expect(text).toContain("5 on Free, 25 on Plus and unlimited on Pro");
  expect(text).toContain("You do not need an account yet.");
  // Partnership terms are not final, so nothing here promises a share of revenue.
  expect(text).not.toMatch(/royalt|revenue shar|partnership/i);
  expect(request).not.toHaveBeenCalled();

  const email = field("Email Address")!;
  expect(email.type).toBe("email");
  expect(
    document.getElementById(email.getAttribute("aria-describedby")!.split(" ")[0]!)?.textContent
  ).toBe(
    "Use the address you will sign up with. We send your invitation to it, and only an account with this address can accept."
  );
  await type("Name", "  Nina Newcomer ");
  await type("Email Address", " nina@example.test ");
  await type("What Do You Plan", ` ${pitch} `);
  await type("Portfolio Links", "https://example.test/nina\n\n http://example.test/work ");
  await type("Categories", "Tools, Templates ,");
  await submit();
  expect(request).toHaveBeenCalledExactlyOnceWith("/creator-program/applications", "POST", {
    name: "Nina Newcomer",
    email: "nina@example.test",
    pitch,
    links: ["https://example.test/nina", "http://example.test/work"],
    categories: ["Tools", "Templates"]
  });
  const sent = host.querySelector('[role="status"]')!;
  expect(sent.textContent).toContain("Your application was sent.");
  expect(sent.textContent).toContain("nina@example.test");
  expect(sent.textContent).toContain("Sign up with that address to accept.");
  expect(host.querySelector("form")).toBeNull();
});

it("asks for a web address before sending and shows the server's reason when it refuses", async () => {
  await render();
  await type("Name", "Nina Newcomer");
  await type("Email Address", "nina@example.test");
  await type("What Do You Plan", pitch);
  await type("Portfolio Links", "example.test/nina");
  await submit();
  expect(request).not.toHaveBeenCalled();
  expect(host.textContent).toContain("Start each link with https:// and put one on each line.");
  expect(field("Portfolio Links")!.getAttribute("aria-invalid")).toBe("true");

  await type("Portfolio Links", "https://example.test/nina");
  request.mockRejectedValueOnce(
    Object.assign(new Error("Founding Creators applications are closed right now."), {
      code: "CONFLICT"
    })
  );
  await submit();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain(
    "Founding Creators applications are closed right now."
  );
  expect(host.querySelector("form")).not.toBeNull();
});

it("applies as the signed-in account without asking for an email address", async () => {
  state.account = { email: "marcus@example.test", emailVerified: true };
  state.person = { id: "person-1", name: "Marcus Member" };
  request.mockImplementation(async (path: string) =>
    path === "/creator-program/me" ? { application: null, creator: null } : { status: "submitted" }
  );
  await render();
  expect(request).toHaveBeenCalledWith("/creator-program/me");
  expect(field("Email Address")).toBeUndefined();
  expect(host.textContent).toContain("You are applying as marcus@example.test.");
  expect(field("Name")!.value).toBe("Marcus Member");
  await type("What Do You Plan", pitch);
  await submit();
  expect(request).toHaveBeenLastCalledWith("/creator-program/applications", "POST", {
    name: "Marcus Member",
    pitch,
    links: [],
    categories: []
  });
  expect(host.querySelector('[role="status"]')?.textContent).toContain("marcus@example.test");
});

it("shows a member where they stand instead of the form", async () => {
  state.account = { email: "marcus@example.test", emailVerified: true };
  state.person = { id: "person-1", name: "Marcus Member" };
  request.mockResolvedValue({ application: { status: "invited" }, creator: null });
  await render();
  expect(host.querySelector("form")).toBeNull();
  expect(host.textContent).toContain("Your application is invited.");

  request.mockResolvedValue({
    application: { status: "invited" },
    creator: { status: "active", promotion: { endsAt: "2027-02-19T12:00:00.000Z" } }
  });
  state.account = { email: "olivia@example.test", emailVerified: true };
  await render();
  expect(host.textContent).toContain(
    "You are a Founding Creator. Your Pro membership runs through"
  );
  expect(host.querySelector("form")).toBeNull();
});

it("says so when applications are closed, an email is unverified or publishing needs creator access", async () => {
  state.program = { ...open, applicationsOpen: false, rolloutControlled: true };
  await render();
  expect(host.querySelector("form")).toBeNull();
  expect(host.textContent).toContain("Founding Creators applications are closed right now.");
  expect(host.textContent).toContain(
    "For now, publishing Marketplace products requires Founding Creator access."
  );
  expect(host.textContent).not.toContain("You do not need to be a Founding Creator");

  state.program = open;
  state.account = { email: "new@example.test", emailVerified: false };
  request.mockResolvedValue({ application: null, creator: null });
  await render();
  expect(host.querySelector("form")).toBeNull();
  expect(host.textContent).toContain("Verify your email address before applying.");
});
