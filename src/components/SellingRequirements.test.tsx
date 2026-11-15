// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ServiceError } from "../domain/models";

const mocks = vi.hoisted(() => ({
  requirements: undefined as any,
  refresh: vi.fn(async () => {}),
  resume: vi.fn(async () => {})
}));
vi.mock("../app/state", async () => {
  const { useState, createContext } = await import("react");
  return {
    AppContext: createContext(null),
    useApp: () => ({ data: { session: { profileId: "seller" } }, application: "foundry" }),
    useTask: () => {
      const [pending, setPending] = useState(false),
        [error, setError] = useState<Error>();
      return {
        pending,
        error,
        clearError: () => setError(undefined),
        run: async (task: () => Promise<unknown>) => {
          setPending(true);
          try {
            return await task();
          } catch (cause) {
            setError(cause as Error);
          } finally {
            setPending(false);
          }
          return undefined;
        }
      };
    }
  };
});
vi.mock("../app/expansion", () => ({
  useExpansion: (key: string) =>
    key.startsWith("selling-requirements:")
      ? { data: mocks.requirements, loading: false, refresh: mocks.refresh }
      : {
          data: key.startsWith("market-account:") ? { agreement: {}, stores: [] } : undefined,
          loading: false,
          refresh: vi.fn()
        },
  expansionServices: { commerce: { seller: vi.fn() } }
}));
vi.mock("./AccountIdentity", () => ({
  AccountIdentity: () => <section data-testid="identity">Identity Verification</section>
}));
vi.mock("../pages/SellerSetup", () => ({
  SellerIdentity: () => <section>Seller Agreement Acceptance</section>,
  SellerPaymentSetup: () => <section>Marketplace Payment Setup</section>
}));
vi.mock("../services/stripe-window", () => ({ openStripeWindow: vi.fn() }));
import {
  SellingRequirements,
  SellingRequirementsPrompt,
  sellingRequirementsOf
} from "./SellingRequirements";

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  HTMLDialogElement.prototype.showModal ||= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ||= function (this: HTMLDialogElement) {
    this.open = false;
  };
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  mocks.resume.mockClear();
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  document.body.replaceChildren();
});
const requirement = (missing: string[]) => ({
  scope: "marketplace",
  ready: !missing.length,
  missing,
  requirements: ["account", "agreement", "identity", "payments"].map(id => ({
    id,
    complete: !missing.includes(id)
  }))
});
const render = (node: ReactNode) =>
  act(async () => root.render(<MemoryRouter>{node}</MemoryRouter>));
const text = () => document.body.textContent || "";
const button = (label: string) =>
  [...document.querySelectorAll<HTMLButtonElement>("button")].find(
    item => item.textContent === label
  )!;

it("recognizes only a paid-publishing rejection that lists missing requirements", () => {
  expect(
    sellingRequirementsOf(
      new ServiceError("PERMISSION", "Complete the selling requirements.", {
        sellingRequirements: "identity payments",
        sellingScope: "learning"
      })
    )
  ).toEqual({ scope: "learning", missing: ["identity", "payments"] });
  expect(
    sellingRequirementsOf(new ServiceError("PERMISSION", "Moderator access is required."))
  ).toBeUndefined();
  expect(sellingRequirementsOf(new Error("Network"))).toBeUndefined();
});

it("presents seller acceptance before identity and blocks continuing until all requirements are complete", async () => {
  mocks.requirements = requirement(["identity", "agreement", "payments"]);
  await render(<SellingRequirements scope="marketplace" close={() => {}} resume={mocks.resume} />);
  expect(text()).toContain("Drafts and genuinely free products do not require paid-selling setup.");
  expect(document.querySelector('[data-testid="identity"]')).not.toBeNull();
  expect(text()).toContain("Seller Agreement Acceptance");
  expect(document.querySelector('a[href*="/workspace/security"]')).toBeNull();
  expect(button("Continue Original Action").disabled).toBe(true);
  mocks.requirements = requirement(["agreement", "payments"]);
  await render(<SellingRequirements scope="marketplace" close={() => {}} resume={mocks.resume} />);
  expect(text()).toContain("Seller Agreement Acceptance");
  mocks.requirements = requirement(["payments"]);
  await render(<SellingRequirements scope="marketplace" close={() => {}} resume={mocks.resume} />);
  expect(text()).toContain("Marketplace Payment Setup");
});

it("returns to the original publish action once every requirement is complete", async () => {
  mocks.requirements = requirement([]);
  const close = vi.fn();
  await render(<SellingRequirements scope="marketplace" close={close} resume={mocks.resume} />);
  expect(text()).toContain("All requested capability requirements are complete.");
  await act(async () => button("Continue Original Action").click());
  expect(mocks.resume).toHaveBeenCalledTimes(1);
  expect(close).toHaveBeenCalled();
});

it("offers the workflow beside a publish error only when requirements are missing", async () => {
  mocks.requirements = requirement(["identity"]);
  await render(
    <SellingRequirementsPrompt
      error={new ServiceError("VALIDATION", "Add a title.")}
      retry={mocks.resume}
    />
  );
  expect(button("Complete Selling Requirements")).toBeUndefined();
  await render(
    <SellingRequirementsPrompt
      error={
        new ServiceError("PERMISSION", "Complete the selling requirements.", {
          sellingRequirements: "identity",
          sellingScope: "marketplace"
        })
      }
      retry={mocks.resume}
    />
  );
  await act(async () => button("Complete Selling Requirements").click());
  expect(text()).toContain("Selling Requirements");
  expect(document.querySelector('[data-testid="identity"]')).not.toBeNull();
});
