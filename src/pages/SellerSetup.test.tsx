// @vitest-environment jsdom
import { act, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ServiceError } from "../domain/models";
const fixture = vi.hoisted(() => ({
  ready: false,
  countries: undefined as string[] | undefined,
  countryError: undefined as Error | undefined,
  save: vi.fn(),
  account: vi.fn(),
  refresh: vi.fn()
}));
vi.mock("react-router-dom", () => ({
  useBeforeUnload: () => {},
  useBlocker: () => ({ state: "unblocked" })
}));
vi.mock("../app/state", () => ({
  useApp: () => ({ data: { session: { profileId: "seller" } }, application: "foundry" }),
  usePerson: () => ({ id: "seller" }),
  useTask: () => {
    const [pending, setPending] = useState(false),
      [error, setError] = useState<ServiceError>();
    const lock = useRef(false);
    return {
      pending,
      error,
      clearError: () => setError(undefined),
      run: async (fn: () => Promise<unknown>) => {
        if (lock.current) return undefined;
        lock.current = true;
        setPending(true);
        setError(undefined);
        try {
          return await fn();
        } catch (e) {
          setError(e instanceof ServiceError ? e : new ServiceError("STORAGE", String(e)));
        } finally {
          lock.current = false;
          setPending(false);
        }
        return undefined;
      }
    };
  }
}));
vi.mock("../app/expansion", () => ({
  useExpansion: (key: string) =>
    key === "market-seller-countries"
      ? {
          data: fixture.countries,
          loading: !fixture.countries && !fixture.countryError,
          error: fixture.countryError,
          refresh: fixture.refresh
        }
      : {
          data: {
            ready: fixture.ready,
            identityReady: true,
            agreementReady: true,
            available: true,
            country: "",
            paymentStatus: "not-started"
          },
          loading: false,
          refresh: fixture.refresh
        }
}));
vi.mock("../services/marketplace", () => ({
  marketplaceServices: {
    saveStore: (...args: unknown[]) => fixture.save(...args),
    account: () => fixture.account()
  }
}));
import { StorefrontForm } from "./SellerSetup";
let host: HTMLDivElement, root: Root;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  fixture.ready = false;
  fixture.countries = undefined;
  fixture.countryError = undefined;
  vi.clearAllMocks();
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});
const input = { name: "Saved Store", handle: "saved-store" };
const render = async (props: Partial<Parameters<typeof StorefrontForm>[0]> = {}) => {
  await act(async () =>
    root.render(
      <StorefrontForm
        onboarding
        canCreate
        onSaved={async () => {}}
        initialDraft={input}
        {...props}
      />
    )
  );
};
it("creates a storefront for free products without identity, agreement or payment setup", async () => {
  fixture.save.mockResolvedValueOnce({ id: "new-store", ...input, revision: 1 });
  const saved: string[] = [];
  await render({
    onboarding: false,
    onSaved: async id => {
      saved.push(id);
    }
  });
  expect(host.querySelector("select")).toBeNull();
  expect(host.textContent).not.toMatch(/Verify Identity|Seller Agreement|Payment Setup/);
  const create = [...host.querySelectorAll<HTMLButtonElement>("button")].find(
    button => button.textContent === "Create Storefront"
  )!;
  expect(create.disabled).toBe(false);
  await act(async () => {
    host
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  expect(fixture.save).toHaveBeenCalledTimes(1);
  expect(saved).toEqual(["new-store"]);
});
it("focuses the invalid storefront field, preserves values, and waits for completion on retry", async () => {
  fixture.ready = true;
  const order: string[] = [];
  fixture.save
    .mockRejectedValueOnce(
      new ServiceError("VALIDATION", "Choose another handle.", {
        handle: "That storefront handle is already in use."
      })
    )
    .mockImplementationOnce(async () => {
      order.push("store");
      return { ...input, id: "store", revision: 1 };
    });
  await render({
    beforeSave: async () => {
      order.push("draft");
    },
    onSaved: async () => {
      order.push("finish");
    }
  });
  await act(async () => {
    host
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  const handle = host.querySelector<HTMLInputElement>('[data-field="handle"] input')!;
  expect(document.activeElement).toBe(handle);
  expect(handle.value).toBe(input.handle);
  expect(host.textContent).toContain("already in use");
  expect(fixture.account).not.toHaveBeenCalled();
  await act(async () => {
    host
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  expect(order).toEqual(["draft", "draft", "store", "finish"]);
  expect(host.textContent).not.toContain("already in use");
});
