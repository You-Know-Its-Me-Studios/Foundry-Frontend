import { useEffect, useState } from "react";
import { useApp, useTask } from "../../app/state";
import { Badge, Field } from "../../components/ui";
import { request } from "../../services/api";

export function B2BInvoiceSettings() {
  const { toast } = useApp();
  const task = useTask();
  const [companyName, setCompanyName] = useState("");
  const [taxId, setTaxId] = useState("");
  const [billingAddressLine1, setBillingAddressLine1] = useState("");
  const [billingAddressLine2, setBillingAddressLine2] = useState("");
  const [billingCity, setBillingCity] = useState("");
  const [billingState, setBillingState] = useState("");
  const [billingPostalCode, setBillingPostalCode] = useState("");
  const [billingCountry, setBillingCountry] = useState("");
  const [defaultPoNumber, setDefaultPoNumber] = useState("");
  const [billingEmail, setBillingEmail] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    request<{
      profile?: {
        companyName?: string;
        taxId?: string;
        billingAddress?: string;
        billingAddressLine1?: string;
        billingAddressLine2?: string;
        billingCity?: string;
        billingState?: string;
        billingPostalCode?: string;
        billingCountry?: string;
        defaultPoNumber?: string;
        billingEmail?: string;
      };
    }>("/member-tools/billing-profile")
      .then(res => {
        if (res.profile) {
          setCompanyName(res.profile.companyName || "");
          setTaxId(res.profile.taxId || "");
          setBillingAddressLine1(
            res.profile.billingAddressLine1 || res.profile.billingAddress || ""
          );
          setBillingAddressLine2(res.profile.billingAddressLine2 || "");
          setBillingCity(res.profile.billingCity || "");
          setBillingState(res.profile.billingState || "");
          setBillingPostalCode(res.profile.billingPostalCode || "");
          setBillingCountry(res.profile.billingCountry || "");
          setDefaultPoNumber(res.profile.defaultPoNumber || "");
          setBillingEmail(res.profile.billingEmail || "");
        }
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  if (!loaded) return null;

  return (
    <section className="settings-band billing-b2b-band" aria-labelledby="b2b-invoice-heading">
      <div className="settings-band-meta">
        <h3 id="b2b-invoice-heading">Business &amp; Tax Invoice Details</h3>
        <p className="settings-band-desc">
          Free for all accounts. Included on Foundry, Marketplace, Course, and Glint tax invoices.
        </p>
      </div>
      <div className="settings-band-body settings-card form-stack">
        <div className="form-grid">
          <Field label="Company / Legal Studio Name">
            <input
              value={companyName}
              maxLength={160}
              placeholder="Your Studio LLC"
              onChange={e => setCompanyName(e.target.value)}
            />
          </Field>
          <Field label="VAT / GST / Tax ID">
            <input
              value={taxId}
              maxLength={80}
              placeholder="EU123456789 / EIN"
              onChange={e => setTaxId(e.target.value)}
            />
          </Field>
          <Field label="Default Purchase Order (PO #)">
            <input
              value={defaultPoNumber}
              maxLength={80}
              placeholder="PO-2026-041"
              onChange={e => setDefaultPoNumber(e.target.value)}
            />
          </Field>
          <Field label="Accounting Email (optional)">
            <input
              type="email"
              value={billingEmail}
              maxLength={160}
              placeholder="ap@yourstudio.com"
              onChange={e => setBillingEmail(e.target.value)}
            />
          </Field>
        </div>
        <div className="form-grid">
          <Field label="Street Address">
            <input
              value={billingAddressLine1}
              maxLength={200}
              autoComplete="address-line1"
              placeholder="100 Indie Way"
              onChange={e => setBillingAddressLine1(e.target.value)}
            />
          </Field>
          <Field label="Apt / Suite (optional)">
            <input
              value={billingAddressLine2}
              maxLength={200}
              autoComplete="address-line2"
              placeholder="Suite 200"
              onChange={e => setBillingAddressLine2(e.target.value)}
            />
          </Field>
          <Field label="City">
            <input
              value={billingCity}
              maxLength={120}
              autoComplete="address-level2"
              placeholder="Austin"
              onChange={e => setBillingCity(e.target.value)}
            />
          </Field>
          <Field label="State / Province">
            <input
              value={billingState}
              maxLength={120}
              autoComplete="address-level1"
              placeholder="TX"
              onChange={e => setBillingState(e.target.value)}
            />
          </Field>
          <Field label="Postal / ZIP Code">
            <input
              value={billingPostalCode}
              maxLength={40}
              autoComplete="postal-code"
              placeholder="78701"
              onChange={e => setBillingPostalCode(e.target.value)}
            />
          </Field>
          <Field label="Country / Region">
            <input
              value={billingCountry}
              maxLength={80}
              autoComplete="country-name"
              placeholder="United States"
              onChange={e => setBillingCountry(e.target.value)}
            />
          </Field>
        </div>
        <div className="actions">
          <button
            type="button"
            className="button subtle small"
            disabled={task.pending}
            onClick={() =>
              void task.run(async () => {
                await request("/member-tools/billing-profile", "PUT", {
                  companyName,
                  taxId,
                  billingAddressLine1,
                  billingAddressLine2,
                  billingCity,
                  billingState,
                  billingPostalCode,
                  billingCountry,
                  defaultPoNumber,
                  billingEmail
                });
                toast?.("Business tax invoice details saved.");
              })
            }
          >
            Save Invoice Details
          </button>
        </div>
      </div>
    </section>
  );
}

export function FoundryChargesTable({
  pricing
}: {
  pricing?: {
    memberships?: Partial<
      Record<"free" | "complete", { productCommissionBps?: number; storageBytes?: number }>
    >;
  };
}) {
  const freeTier = pricing?.memberships?.free;
  const completeTier = pricing?.memberships?.complete;
  const formatPct = (bps: number | undefined, fallback: string) =>
    typeof bps === "number" ? `${bps / 100}%` : fallback;
  const formatStorage = (bytes: number | undefined, fallback: string) => {
    if (typeof bytes !== "number" || bytes <= 0) return fallback;
    const gb = Math.round(bytes / 1e9);
    return gb >= 1000 ? `${(gb / 1000).toFixed(gb % 1000 === 0 ? 0 : 1)} TB` : `${gb} GB`;
  };
  return (
    <section
      className="settings-band billing-charges-band"
      aria-labelledby="billing-charges-heading"
    >
      <div className="settings-band-meta">
        <h2 id="billing-charges-heading">What Foundry charges</h2>
        <p className="settings-band-desc">
          Transparent platform fees across every room with zero per-sale surcharges.
        </p>
      </div>
      <div className="settings-band-body settings-card">
        <div className="settings-table-wrap">
          <table className="settings-table billing-fee-table" aria-label="Foundry platform fee schedule">
            <thead>
              <tr>
                <th scope="col">Surface</th>
                <th scope="col" className="is-num">
                  Free
                </th>
                <th scope="col" className="is-num">
                  Suite ($15/mo)
                </th>
                <th scope="col" className="is-num">
                  Complete ($39/mo)
                </th>
                <th scope="col">Terms</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="fee-col-surface">
                  <div className="billing-fee-surface">
                    <strong>UX Testing</strong>
                    <Badge tone="active">No Foundry cut</Badge>
                  </div>
                </td>
                <td className="fee-col-rate fee-col-free is-num settings-tabular">
                  <span className="fee-tier-label">Free</span>
                  <strong>0%</strong>
                </td>
                <td className="fee-col-rate fee-col-suite is-num settings-tabular">
                  <span className="fee-tier-label">Suite</span>
                  <strong>0%</strong>
                </td>
                <td className="fee-col-rate fee-col-complete is-num settings-tabular">
                  <span className="fee-tier-label">Complete</span>
                  <strong>0%</strong>
                </td>
                <td className="fee-col-terms muted">
                  Direct Stripe payouts to human playtesters; no Foundry cut
                </td>
              </tr>
              <tr>
                <td className="fee-col-surface">
                  <strong>Marketplace, Courses &amp; Glint Sales</strong>
                </td>
                <td className="fee-col-rate fee-col-free is-num settings-tabular">
                  <span className="fee-tier-label">Free</span>
                  <span>{formatPct(freeTier?.productCommissionBps, "10%")}</span>
                </td>
                <td className="fee-col-rate fee-col-suite is-num settings-tabular">
                  <span className="fee-tier-label">Suite</span>
                  <span>5% (Creator Suite)</span>
                </td>
                <td className="fee-col-rate fee-col-complete is-num settings-tabular">
                  <span className="fee-tier-label">Complete</span>
                  <span>{formatPct(completeTier?.productCommissionBps, "3%")}</span>
                </td>
                <td className="fee-col-terms muted">
                  No per-sale surcharge; Stripe card processing is separate
                </td>
              </tr>
              <tr>
                <td className="fee-col-surface">
                  <strong>Live Monetization</strong>
                </td>
                <td className="fee-col-rate fee-col-free is-num settings-tabular">
                  <span className="fee-tier-label">Free</span>
                  <span>10%</span>
                </td>
                <td className="fee-col-rate fee-col-suite is-num settings-tabular">
                  <span className="fee-tier-label">Suite</span>
                  <span>5% (Live Suite)</span>
                </td>
                <td className="fee-col-rate fee-col-complete is-num settings-tabular">
                  <span className="fee-tier-label">Complete</span>
                  <span>3%</span>
                </td>
                <td className="fee-col-terms muted">
                  Tips, memberships, gifted subs, pitch boosts, Showdowns, tickets, and Micro-Sprints
                </td>
              </tr>
              <tr>
                <td className="fee-col-surface">
                  <strong>Collaborator Seats</strong>
                </td>
                <td className="fee-col-rate fee-col-free is-num settings-tabular">
                  <span className="fee-tier-label">Free</span>
                  <span>$0</span>
                </td>
                <td className="fee-col-rate fee-col-suite is-num settings-tabular">
                  <span className="fee-tier-label">Suite</span>
                  <span>$0</span>
                </td>
                <td className="fee-col-rate fee-col-complete is-num settings-tabular">
                  <span className="fee-tier-label">Complete</span>
                  <span>$0</span>
                </td>
                <td className="fee-col-terms muted">
                  Unlimited collaborators in Projects and Alloy Hubs
                </td>
              </tr>
              <tr>
                <td className="fee-col-surface">
                  <strong>Shared Cloud Storage</strong>
                </td>
                <td className="fee-col-rate fee-col-free is-num settings-tabular">
                  <span className="fee-tier-label">Free</span>
                  <span>{formatStorage(freeTier?.storageBytes, "5 GB")}</span>
                </td>
                <td className="fee-col-rate fee-col-suite is-num settings-tabular">
                  <span className="fee-tier-label">Suite</span>
                  <span>+100 GB (Creator / Alloy)</span>
                </td>
                <td className="fee-col-rate fee-col-complete is-num settings-tabular">
                  <span className="fee-tier-label">Complete</span>
                  <span>{formatStorage(completeTier?.storageBytes, "250 GB")}</span>
                </td>
                <td className="fee-col-terms muted">
                  Stackable +250 GB R2 packs available anytime
                </td>
              </tr>
              <tr>
                <td className="fee-col-surface">
                  <strong>Stored Video &amp; Replays</strong>
                </td>
                <td className="fee-col-rate fee-col-free is-num settings-tabular">
                  <span className="fee-tier-label">Free</span>
                  <span>120 min (14d)</span>
                </td>
                <td className="fee-col-rate fee-col-suite is-num settings-tabular">
                  <span className="fee-tier-label">Suite</span>
                  <span>1,200 min (90d, Live)</span>
                </td>
                <td className="fee-col-rate fee-col-complete is-num settings-tabular">
                  <span className="fee-tier-label">Complete</span>
                  <span>3,600 min (permanent)</span>
                </td>
                <td className="fee-col-terms muted">
                  Max upload 20m / 120m / 240m; live session cap 3h / 8h / 12h
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
