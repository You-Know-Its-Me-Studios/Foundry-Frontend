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
      : key.startsWith("market-editor-account:")
        ? {
            data: { licenses: [], refunds: [] },
            loading: false,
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
vi.mock("../components/ui/upload-field", () => ({
  UploadField: ({
    actionLabel,
    destinationKey
  }: {
    actionLabel?: string;
    destinationKey: string;
  }) => (
    <div className="upload-field" data-destination={destinationKey}>
      <button type="button" className="button">
        {actionLabel || "Upload"}
      </button>
    </div>
  )
}));
vi.mock("../components/ui/media", async importOriginal => {
  const actual = await importOriginal<typeof import("../components/ui/media")>();
  return {
    ...actual,
    MediaImage: ({ mediaId, alt }: { mediaId: string; alt: string }) => (
      <img src={`https://cdn.example/${mediaId}`} alt={alt} />
    )
  };
});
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
it("renders opaque media action controls over uploaded banner and logo images and opens their uploaders", async () => {
  await render({
    onboarding: false,
    section: "branding",
    store: {
      id: "store-1",
      handle: "you-know-its-me-studios",
      name: "You Know Its Me Studios",
      description: "Games, tools, content and more for indie builders.",
      logoMediaId: "media-logo-1",
      bannerMediaId: "media-banner-1",
      website: "",
      supportEmail: "support@example.com",
      supportText: "Email us anytime for help.",
      sellerDisclosure: "Independent studio based in the US.",
      ownerId: "seller",
      state: "active",
      revision: 3,
      createdAt: "2026-11-01T00:00:00Z",
      updatedAt: "2026-11-24T00:00:00Z",
      permission: "owner"
    }
  });
  const bannerBtn = host.querySelector<HTMLButtonElement>(".store-header-banner-change")!;
  const logoBtn = host.querySelector<HTMLButtonElement>(".store-header-logo-change")!;
  expect(bannerBtn).not.toBeNull();
  expect(logoBtn).not.toBeNull();
  expect(bannerBtn.classList.contains("store-header-media-action")).toBe(true);
  expect(logoBtn.classList.contains("store-header-media-action")).toBe(true);
  expect(bannerBtn.classList.contains("subtle")).toBe(false);
  expect(logoBtn.classList.contains("subtle")).toBe(false);
  expect(logoBtn.getAttribute("aria-label")).toBe("Edit Store Logo");

  const clicked: string[] = [];
  host
    .querySelector('[data-destination="storefront-banner:store-1"] .button')!
    .addEventListener("click", () => clicked.push("banner"));
  host
    .querySelector('[data-destination="storefront-logo:store-1"] .button')!
    .addEventListener("click", () => clicked.push("logo"));

  await act(async () => {
    bannerBtn.click();
    logoBtn.click();
  });
  expect(clicked).toEqual(["banner", "logo"]);
});
