import { useEffect, useState } from "react";
import { ArrowUpRight, FileText } from "@/components/icons";
import { request } from "../services/api";
import { Badge, ErrorBox } from "../components/ui";
import { useTask } from "../app/state";

type PeechoOffering = {
  offeringId: string;
  name: string;
  finish: string;
  priceDisplay: string | null;
  currency: string | null;
};

type PrintOrderSummary = {
  id: string;
  offeringId: string;
  offeringName: string;
  publicationId: string;
  peechoOrderId: string | null;
  checkoutUrl: string;
  status: string;
  trackingCode: string | null;
  trackingUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

type PrintOptionsPayload = {
  providerConfigured: boolean;
  providerName: string;
  environment: "test" | "live";
  offerings: PeechoOffering[];
  orders: PrintOrderSummary[];
};

function formatStatusLabel(status: string): string {
  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function PrintOrderPanel({
  cardSaved,
  onEnsureSaved,
  onBuildPrintPdf,
  onDownloadPdf
}: {
  cardSaved: boolean;
  onEnsureSaved: () => Promise<boolean>;
  onBuildPrintPdf: (includeBack: boolean) => Promise<Blob>;
  onDownloadPdf: () => Promise<void>;
}) {
  const task = useTask();
  const [data, setData] = useState<PrintOptionsPayload | null>(null);
  const [selectedOfferingId, setSelectedOfferingId] = useState<string>("");
  const [includeBack, setIncludeBack] = useState(true);
  const [checkoutLink, setCheckoutLink] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    request<PrintOptionsPayload>("/business-card/print-options")
      .then((payload) => {
        if (cancelled) return;
        setData(payload);
        if (payload.offerings.length > 0) {
          setSelectedOfferingId((prev) => prev || payload.offerings[0].offeringId);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedOffering = data?.offerings.find((item) => item.offeringId === selectedOfferingId) ?? data?.offerings[0];

  const handleCheckout = () => {
    if (!selectedOffering) return;
    setCheckoutLink(null);
    void task.run(async () => {
      if (!cardSaved) {
        const ok = await onEnsureSaved();
        if (!ok) return;
      }
      const pdfBlob = await onBuildPrintPdf(includeBack);
      const formData = new FormData();
      formData.append("pdf", pdfBlob, "business-card-print.pdf");
      formData.append("offeringId", selectedOffering.offeringId);
      formData.append("offeringName", selectedOffering.name);
      formData.append("includeBack", String(includeBack));

      const created = await request<PrintOrderSummary>("/business-card/print-orders", "POST", formData);
      setCheckoutLink(created.checkoutUrl);
      const opened = window.open(created.checkoutUrl, "_blank", "noopener,noreferrer");
      if (opened) opened.opener = null;

      const fresh = await request<PrintOptionsPayload>("/business-card/print-options");
      setData(fresh);
    });
  };

  return (
    <section
      style={{
        padding: 16,
        border: "1px solid var(--line)",
        borderRadius: 12,
        background: "var(--surface-1)",
        display: "grid",
        gap: 12
      }}
      aria-label="Order Printed Business Cards"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
        <div>
          <strong style={{ display: "block", fontSize: 15 }}>Order Printed Business Cards</strong>
          <span className="muted" style={{ fontSize: 13 }}>
            Sent directly to Peecho for printing and worldwide shipping. Peecho handles payment, tax, and delivery.
          </span>
        </div>
        {data?.providerConfigured && data.environment === "test" && <Badge>Sandbox</Badge>}
      </div>

      {!data ? (
        <p className="muted small" style={{ margin: 0 }}>
          Loading print options…
        </p>
      ) : !data.providerConfigured ? (
        <div
          style={{
            padding: "12px 14px",
            borderRadius: 10,
            border: "1px solid var(--line)",
            background: "var(--surface-2)",
            display: "grid",
            gap: 8,
            fontSize: 13,
            lineHeight: 1.5
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <strong>Direct Print Checkout Not Connected Yet</strong>
            <Badge>Setup Pending</Badge>
          </div>
          <p className="muted" style={{ margin: 0 }}>
            Download your 300-DPI press-ready PDF (with 0.125&quot; bleed) right now to print anywhere, or connect Peecho
            credentials on the server to enable direct checkout.
          </p>
          <div>
            <button type="button" className="button subtle small" onClick={() => void onDownloadPdf()}>
              <FileText size={15} aria-hidden="true" />
              Download 300-DPI Print PDF
            </button>
          </div>
        </div>
      ) : data.offerings.length === 0 ? (
        <div
          style={{
            padding: "12px 14px",
            borderRadius: 10,
            border: "1px solid var(--line)",
            background: "var(--surface-2)",
            fontSize: 13
          }}
        >
          Peecho is connected, but no business card offerings are active yet. Enable Business Cards in your Peecho
          dashboard or set <code>PEECHO_OFFERING_IDS</code>.
        </div>
      ) : (
        <>
          <div style={{ display: "grid", gap: 8 }}>
            {data.offerings.map((item) => (
              <label
                key={item.offeringId}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 12px",
                  border: `1px solid ${selectedOffering?.offeringId === item.offeringId ? "var(--accent)" : "var(--line)"}`,
                  borderRadius: 8,
                  cursor: "pointer"
                }}
              >
                <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <input
                    type="radio"
                    name="peecho-offering"
                    checked={selectedOffering?.offeringId === item.offeringId}
                    onChange={() => setSelectedOfferingId(item.offeringId)}
                  />
                  <div>
                    <strong style={{ display: "block", fontSize: 13.5 }}>{item.name}</strong>
                    <span className="muted" style={{ fontSize: 12 }}>
                      {item.finish}
                    </span>
                  </div>
                </div>
                {item.priceDisplay && <strong style={{ whiteSpace: "nowrap" }}>From {item.priceDisplay}</strong>}
              </label>
            ))}
          </div>

          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
            <input type="checkbox" checked={includeBack} onChange={(e) => setIncludeBack(e.target.checked)} />
            Include Back Side (2-sided print with QR code)
          </label>

          <ErrorBox error={task.error} />

          {checkoutLink && (
            <div className="info-box" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span>Your print PDF is ready at Peecho. Complete shipping &amp; payment in checkout:</span>
              <a className="button small" href={checkoutLink} target="_blank" rel="noopener noreferrer">
                Open Peecho Checkout
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </div>
          )}

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="button small" disabled={task.pending} onClick={handleCheckout}>
              {task.pending ? "Preparing Print PDF…" : "Order Printed Cards via Peecho"}
              <ArrowUpRight size={15} aria-hidden="true" />
            </button>
            <button type="button" className="button subtle small" disabled={task.pending} onClick={() => void onDownloadPdf()}>
              <FileText size={15} aria-hidden="true" />
              Download Print PDF
            </button>
          </div>
          <p className="muted small" style={{ margin: 0 }}>
            Quantity, shipping speed, tax, and payment are finalized directly on Peecho&apos;s secure checkout.
          </p>
        </>
      )}

      {data && data.orders.length > 0 && (
        <div style={{ borderTop: "1px solid var(--line)", paddingTop: 10, display: "grid", gap: 8 }}>
          <strong style={{ fontSize: 13 }}>Recent Print Orders</strong>
          {data.orders.map((order) => (
            <div
              key={order.id}
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 13, flexWrap: "wrap" }}
            >
              <span>{order.offeringName}</span>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Badge>{formatStatusLabel(order.status)}</Badge>
                {order.trackingUrl ? (
                  <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer" className="small">
                    Track <ArrowUpRight size={13} aria-hidden="true" />
                  </a>
                ) : order.status === "checkout_opened" ? (
                  <a href={order.checkoutUrl} target="_blank" rel="noopener noreferrer" className="small">
                    Resume Checkout <ArrowUpRight size={13} aria-hidden="true" />
                  </a>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
