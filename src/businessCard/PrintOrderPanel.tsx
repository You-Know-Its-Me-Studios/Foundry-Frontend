import { useEffect, useState } from "react";
import { request } from "../services/api";
import { Badge, ErrorBox, Field } from "../components/ui";
import { dollars } from "../components/ExpansionUI";
import { useTask } from "../app/state";

type PrintProduct = {
  sku: "cards-matte-100" | "cards-foil-250" | "nfc-metal-1";
  name: string;
  subtitle: string;
  priceCents: number;
  quantity: number;
  finish: string;
  turnaroundDays: string;
};

type PrintOptionsPayload = {
  providerConfigured: boolean;
  providerName: string;
  products: PrintProduct[];
  orders: {
    id: string;
    productName: string;
    priceCents: number;
    status: string;
    shippingCity: string;
    createdAt: string;
  }[];
};

export function PrintOrderPanel({ cardSaved }: { cardSaved: boolean }) {
  const task = useTask();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<PrintOptionsPayload | null>(null);
  const [sku, setSku] = useState<PrintProduct["sku"]>("cards-matte-100");
  const [includeQrBack, setIncludeQrBack] = useState(true);
  const [fullName, setFullName] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [country, setCountry] = useState("US");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!open || data) return;
    request<PrintOptionsPayload>("/business-card/print-options")
      .then(setData)
      .catch(() => undefined);
  }, [open, data]);

  return (
    <section
      style={{
        marginTop: 18,
        padding: 16,
        border: "1px solid var(--line)",
        borderRadius: 12,
        background: "var(--surface-1)"
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10
        }}
      >
        <div style={{ minWidth: 0, flex: "1 1 180px" }}>
          <strong style={{ display: "block" }}>Physical &amp; NFC Cards</strong>
          <span className="muted" style={{ fontSize: 13 }}>
            100/250 matte or foil cards ($29-$49) and Metal NFC Tap Cards ($24.99).
          </span>
        </div>
        <button
          type="button"
          className="button subtle small"
          style={{ whiteSpace: "nowrap", flexShrink: 0 }}
          onClick={() => setOpen(v => !v)}
        >
          {open ? "Hide Options" : "Print & NFC"}
        </button>
      </div>

      {open && data && (
        <div style={{ marginTop: 14, display: "grid", gap: 12 }}>
          {!data.providerConfigured ? (
            <div style={{ display: "grid", gap: 10 }}>
              <div
                style={{
                  padding: "12px 14px",
                  borderRadius: 10,
                  border: "1px solid var(--line)",
                  background: "var(--surface-2)",
                  fontSize: 13,
                  lineHeight: 1.5
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <strong>Direct Print Shipping Opening Soon</strong>
                  <Badge>Preview</Badge>
                </div>
                <p className="muted" style={{ margin: 0 }}>
                  You can already export your crisp 300-DPI print-ready PNG from the Export panel
                  above and send it to any local or online print shop today. Direct 1-click printing
                  and Metal NFC Tap Cards are listed below.
                </p>
              </div>
              <div style={{ display: "grid", gap: 8 }}>
                {data.products.map(prod => (
                  <div
                    key={prod.sku}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                      padding: "10px 12px",
                      border: "1px solid var(--line)",
                      borderRadius: 8
                    }}
                  >
                    <div>
                      <strong style={{ display: "block", fontSize: 13.5 }}>{prod.name}</strong>
                      <span className="muted" style={{ fontSize: 12 }}>
                        {prod.subtitle} ({prod.turnaroundDays})
                      </span>
                    </div>
                    <strong style={{ whiteSpace: "nowrap" }}>{dollars(prod.priceCents)}</strong>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div style={{ display: "grid", gap: 8 }}>
                {data.products.map(prod => (
                  <label
                    key={prod.sku}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 10,
                      padding: "10px 12px",
                      border: `1px solid ${sku === prod.sku ? "var(--accent)" : "var(--line)"}`,
                      borderRadius: 8,
                      cursor: "pointer"
                    }}
                  >
                    <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                      <input
                        type="radio"
                        name="pod-sku"
                        checked={sku === prod.sku}
                        onChange={() => setSku(prod.sku)}
                      />
                      <div>
                        <strong style={{ display: "block", fontSize: 14 }}>{prod.name}</strong>
                        <span className="muted" style={{ fontSize: 12 }}>
                          {prod.subtitle} ({prod.turnaroundDays})
                        </span>
                      </div>
                    </div>
                    <strong style={{ whiteSpace: "nowrap" }}>{dollars(prod.priceCents)}</strong>
                  </label>
                ))}
              </div>

              <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={includeQrBack}
                  onChange={e => setIncludeQrBack(e.target.checked)}
                />
                Include live scannable QR code on the back
              </label>

              <form
                style={{ display: "grid", gap: 10 }}
                onSubmit={e => {
                  e.preventDefault();
                  setNotice("");
                  void task.run(async () => {
                    await request("/business-card/print-orders", "POST", {
                      sku,
                      includeQrBack,
                      shipping: {
                        fullName: fullName.trim(),
                        addressLine1: addressLine1.trim(),
                        addressLine2: "",
                        city: city.trim(),
                        state: state.trim(),
                        postalCode: postalCode.trim(),
                        country: country.trim().toUpperCase()
                      }
                    });
                    setNotice("Print order submitted to fulfillment!");
                    const fresh = await request<PrintOptionsPayload>("/business-card/print-options");
                    setData(fresh);
                  });
                }}
              >
                <Field label="Recipient Name">
                  <input value={fullName} onChange={e => setFullName(e.target.value)} required />
                </Field>
                <Field label="Street Address">
                  <input value={addressLine1} onChange={e => setAddressLine1(e.target.value)} required />
                </Field>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <Field label="City">
                    <input value={city} onChange={e => setCity(e.target.value)} required />
                  </Field>
                  <Field label="State / Province">
                    <input value={state} onChange={e => setState(e.target.value)} required />
                  </Field>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <Field label="Postal Code">
                    <input value={postalCode} onChange={e => setPostalCode(e.target.value)} required />
                  </Field>
                  <Field label="Country (2-letter)">
                    <input value={country} onChange={e => setCountry(e.target.value)} maxLength={2} required />
                  </Field>
                </div>
                <ErrorBox error={task.error} />
                {notice && <p className="info-box">{notice}</p>}
                <button
                  className="button small"
                  disabled={task.pending || !cardSaved || !fullName.trim() || !addressLine1.trim()}
                >
                  {cardSaved ? "Submit Print Order" : "Save Your Card First"}
                </button>
              </form>
            </>
          )}

          {data.orders.length > 0 && (
            <div style={{ borderTop: "1px solid var(--line)", paddingTop: 10 }}>
              <strong style={{ fontSize: 13 }}>Recent Print Orders</strong>
              {data.orders.map(order => (
                <div
                  key={order.id}
                  style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginTop: 6 }}
                >
                  <span>
                    {order.productName} · {order.shippingCity}
                  </span>
                  <Badge>{order.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
