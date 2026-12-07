// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PrintOrderPanel } from "./PrintOrderPanel";

const mockRequest = vi.fn();

vi.mock("../services/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../services/api")>();
  return {
    ...actual,
    request: (...args: unknown[]) => mockRequest(...args)
  };
});

vi.mock("../app/state", () => ({
  useTask: () => ({
    pending: false,
    error: null,
    clearError: vi.fn(),
    run: async (fn: () => Promise<unknown>) => fn()
  })
}));

afterEach(() => {
  vi.restoreAllMocks();
  mockRequest.mockReset();
  document.body.innerHTML = "";
});

describe("PrintOrderPanel (Peecho Hosted Checkout)", () => {
  it("shows truthful setup-pending notice and free PDF download when Peecho is unconfigured, with zero NFC mentions", async () => {
    mockRequest.mockResolvedValueOnce({
      providerConfigured: false,
      providerName: "Peecho",
      environment: "test",
      offerings: [],
      orders: []
    });
    const onDownloadPdf = vi.fn(async () => undefined);

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(
        <PrintOrderPanel
          cardSaved
          onEnsureSaved={async () => true}
          onBuildPrintPdf={async () => new Blob(["%PDF-1.7"], { type: "application/pdf" })}
          onDownloadPdf={onDownloadPdf}
        />
      );
      await new Promise((r) => setTimeout(r, 15));
    });

    expect(host.textContent).toContain("Direct Print Checkout Not Connected Yet");
    expect(host.textContent).toContain("Download 300-DPI Print PDF");
    expect(host.textContent).not.toMatch(/nfc/i);

    const dlBtn = Array.from(host.querySelectorAll("button")).find((b) => b.textContent?.includes("Download 300-DPI Print PDF"));
    expect(dlBtn).toBeTruthy();
    await act(async () => {
      dlBtn!.click();
    });
    expect(onDownloadPdf).toHaveBeenCalledTimes(1);

    act(() => root.unmount());
  });

  it("uploads the 2-page PDF to /business-card/print-orders and opens Peecho Hosted Checkout", async () => {
    const checkoutUrl = "https://test.www.peecho.com/checkout/uplift/mk_123#/?publicationId=pub_55&orderReference=pod-1";
    mockRequest
      .mockResolvedValueOnce({
        providerConfigured: true,
        providerName: "Peecho",
        environment: "test",
        offerings: [
          { offeringId: "1001", name: "350gsm Silk Cards", finish: "Matte Silk", priceDisplay: "$14.50", currency: "USD" }
        ],
        orders: []
      })
      .mockResolvedValueOnce({
        id: "pod-1",
        offeringId: "1001",
        offeringName: "350gsm Silk Cards",
        publicationId: "pub_55",
        peechoOrderId: null,
        checkoutUrl,
        status: "checkout_opened",
        trackingCode: null,
        trackingUrl: null,
        createdAt: "2026-12-07T00:00:00Z",
        updatedAt: "2026-12-07T00:00:00Z"
      })
      .mockResolvedValueOnce({
        providerConfigured: true,
        providerName: "Peecho",
        environment: "test",
        offerings: [
          { offeringId: "1001", name: "350gsm Silk Cards", finish: "Matte Silk", priceDisplay: "$14.50", currency: "USD" }
        ],
        orders: [
          {
            id: "pod-1",
            offeringId: "1001",
            offeringName: "350gsm Silk Cards",
            publicationId: "pub_55",
            peechoOrderId: null,
            checkoutUrl,
            status: "checkout_opened",
            trackingCode: null,
            trackingUrl: null,
            createdAt: "2026-12-07T00:00:00Z",
            updatedAt: "2026-12-07T00:00:00Z"
          }
        ]
      });

    const openSpy = vi.spyOn(window, "open").mockReturnValue(null);
    const buildPdfSpy = vi.fn(async () => new Blob(["%PDF-1.7\nbody"], { type: "application/pdf" }));

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(
        <PrintOrderPanel
          cardSaved
          onEnsureSaved={async () => true}
          onBuildPrintPdf={buildPdfSpy}
          onDownloadPdf={async () => undefined}
        />
      );
      await new Promise((r) => setTimeout(r, 15));
    });

    expect(host.textContent).toContain("350gsm Silk Cards");
    expect(host.textContent).toContain("From $14.50");
    expect(host.textContent).not.toMatch(/nfc/i);

    const orderBtn = Array.from(host.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Order Printed Cards via Peecho")
    );
    expect(orderBtn).toBeTruthy();

    await act(async () => {
      orderBtn!.click();
      await new Promise((r) => setTimeout(r, 25));
    });

    expect(buildPdfSpy).toHaveBeenCalledWith(true);
    expect(mockRequest).toHaveBeenCalledWith("/business-card/print-orders", "POST", expect.any(FormData));
    expect(openSpy).toHaveBeenCalledWith(checkoutUrl, "_blank", "noopener,noreferrer");
    expect(host.querySelector(`a[href="${checkoutUrl}"]`)).toBeTruthy();

    act(() => root.unmount());
  });
});
