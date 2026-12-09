// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  libraryCalls: [] as Array<Record<string, unknown>>,
  licenses: [
    {
      id: "lic-1",
      key: "FNDRY-ABCD-1234-EFGH",
      productId: "prod-shader",
      productTitle: "Stylized Water Shaders",
      orderId: "ord-1",
      channel: "stable",
      status: "active" as const,
      activations: [{ machineId: "dev-rig-1", activatedAt: "2026-12-01T00:00:00Z" }],
      maxActivations: 3,
      createdAt: "2026-12-01T00:00:00Z"
    }
  ]
}));

vi.mock("../app/state", () => ({
  usePerson: () => ({ id: "buyer-1", name: "Ada Builder" }),
  useTask: () => ({ pending: false, error: undefined, run: vi.fn() })
}));
vi.mock("../services/api", () => ({
  request: vi.fn(async (path: string) => {
    if (path === "/marketplace/licenses/mine") return { items: mocks.licenses };
    return {};
  })
}));
vi.mock("../services/marketplace", () => ({
  marketplaceServices: {
    library: vi.fn(async (params: Record<string, unknown>) => {
      mocks.libraryCalls.push(params);
      return {
        items: [
          {
            entitlement: {
              id: "ent-1",
              orderId: "ord-1",
              state: "active",
              license: { title: "Commercial License", text: "Standard commercial rights." },
              updatePolicy: { kind: "all-versions" }
            },
            available: true,
            product: {
              id: "prod-shader",
              title: "Stylized Water Shaders",
              previews: []
            },
            release: { id: "rel-1", version: "1.2.0" },
            files: [],
            store: { id: "store-1", name: "Forge Tools" },
            canReview: false
          }
        ],
        orders: [],
        legacyOrders: []
      };
    }),
    configuration: vi.fn(async () => ({ deliveryAvailable: true })),
    reconcile: vi.fn(async () => ({})),
    cancelPreorder: vi.fn(async () => ({})),
    certificateUrl: (id: string) => `/api/marketplace/entitlements/${id}/certificate`
  }
}));
vi.mock("../glint/api", () => ({
  glintApi: { library: vi.fn(async () => ({ items: [] })) },
  priceLabel: () => "Free"
}));
vi.mock("../app/expansion", () => ({
  useExpansion: (key: string, loader: () => Promise<unknown>, opts?: { enabled?: boolean }) => {
    if (opts?.enabled === false) {
      return { data: undefined, loading: false, error: undefined, refresh: vi.fn() };
    }
    if (key.startsWith("market-buyer-licenses:")) {
      return { data: { items: mocks.licenses }, loading: false, error: undefined, refresh: vi.fn() };
    }
    if (key.startsWith("market-library-config")) {
      return { data: { deliveryAvailable: true }, loading: false, error: undefined, refresh: vi.fn() };
    }
    if (key.startsWith("market-library:")) {
      void loader();
      return {
        data: {
          items: [
            {
              entitlement: {
                id: "ent-1",
                orderId: "ord-1",
                state: "active",
                license: { title: "Commercial License", text: "Standard commercial rights." },
                updatePolicy: { kind: "all-versions" }
              },
              available: true,
              product: {
                id: "prod-shader",
                title: "Stylized Water Shaders",
                previews: []
              },
              release: { id: "rel-1", version: "1.2.0" },
              files: [],
              store: { id: "store-1", name: "Forge Tools" },
              canReview: false
            }
          ],
          orders: [],
          legacyOrders: []
        },
        loading: false,
        error: undefined,
        refresh: vi.fn()
      };
    }
    return { data: undefined, loading: false, error: undefined, refresh: vi.fn() };
  }
}));

import { MarketplaceLibrary } from "./MarketplaceLibrary";

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  mocks.libraryCalls = [];
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

const renderAt = (initialEntry: string, node: ReactNode) =>
  act(async () => root.render(<MemoryRouter initialEntries={[initialEntry]}>{node}</MemoryRouter>));

describe("MarketplaceLibrary buyer license keys", () => {
  it("renders Buyer License Keys in the dedicated License Keys tab without calling market.library", async () => {
    await renderAt("/workspace/library?collection=licenses", <MarketplaceLibrary />);
    const text = host.textContent || "";
    expect(text).toContain("License Keys (1)");
    expect(text).toContain("Stylized Water Shaders");
    expect(text).toContain("FNDRY-ABCD-1234-EFGH");
    expect(text).toContain("1/3 device activations");
    expect(text).toContain("Copy License Key");
    expect(mocks.libraryCalls).toHaveLength(0);
  });

  it("displays matching license keys inline on owned product cards", async () => {
    await renderAt("/workspace/library", <MarketplaceLibrary />);
    const text = host.textContent || "";
    expect(text).toContain("Stylized Water Shaders");
    expect(text).toContain("FNDRY-ABCD-1234-EFGH");
    expect(text).toContain("Copy Key");
  });
});
