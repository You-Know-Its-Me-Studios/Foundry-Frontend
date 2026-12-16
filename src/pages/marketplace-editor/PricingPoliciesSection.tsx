import type React from "react";
import { marketLabel } from "../../components/MarketplaceUI";
import { PageNavigation } from "../../components/PageNavigation";
import {
  ReadyToSellChecklist,
  type ReadyItem,
  type useSellingReadiness
} from "../../components/ReadyToSell";
import type { useSellerFeeTerms } from "../../components/SellerNetPreview";
import { ErrorBox, Field } from "../../components/ui";
import type { MarketProductInput, PublicMarketStore } from "../../domain/marketplace";
import {
  licenseTitle,
  startingLicense,
  type LicenseTemplate,
  type MarketAccountData,
  type PolicyChoicesData,
  type RefundPolicy
} from "./helpers";
import { LicenseEditorSection } from "./LicenseEditorSection";

type PolicyPageInfo = NonNullable<NonNullable<PolicyChoicesData["policyPages"]>["licenses"]>;

interface PricingPoliciesSectionProps {
  form: MarketProductInput;
  shop?: PublicMarketStore;
  paid: boolean;
  readiness: ReturnType<typeof useSellingReadiness>;
  sellItems: ReadyItem[];
  usingStoreDefaults: boolean;
  editTerms: boolean;
  setEditTerms: React.Dispatch<React.SetStateAction<boolean>>;
  termsValid: boolean;
  termsConfirmed: boolean;
  setTermsConfirmed: (confirmed: boolean) => void;
  licenseTemplates: LicenseTemplate[];
  refundPolicies: RefundPolicy[];
  taxCodes?: MarketAccountData["taxCodes"];
  policyChoicesError: React.ComponentProps<typeof ErrorBox>["error"];
  policyChoicesLoading: boolean;
  licensePolicyPage?: PolicyPageInfo;
  refundPolicyPage?: PolicyPageInfo;
  sellerTerms: ReturnType<typeof useSellerFeeTerms>;
  onChange: (value: Partial<MarketProductInput>) => void;
  onSetPricing: (pricing: MarketProductInput["pricing"]) => void;
  onOpenSetup: () => void;
  onPolicyPage: (collection: "licenses" | "refunds", page: number) => void;
}

export function PricingPoliciesSection({
  form,
  shop,
  paid,
  readiness,
  sellItems,
  usingStoreDefaults,
  editTerms,
  setEditTerms,
  termsValid,
  termsConfirmed,
  setTermsConfirmed,
  licenseTemplates,
  refundPolicies,
  taxCodes,
  policyChoicesError,
  policyChoicesLoading,
  licensePolicyPage,
  refundPolicyPage,
  sellerTerms,
  onChange,
  onSetPricing,
  onOpenSetup,
  onPolicyPage
}: PricingPoliciesSectionProps) {
  return (
    <section className="market-product-section" id="market-section-pricing">
      <h2>
        <span className="market-section-number">2</span> Pricing & Licensing
      </h2>
      <div className="market-pricing-cards" role="radiogroup" aria-label="Pricing">
        {(
          [
            ["free", "Free", "Anyone can get it. No payout setup."],
            ["fixed", "Fixed Price", "Set a price for each license."],
            ["pay-what-you-want", "Pay What You Want", "Buyers choose, above your minimum."]
          ] as const
        ).map(([value, label, hint]) => (
          <label
            key={value}
            className="market-pricing-card"
            data-selected={form.pricing === value}
          >
            <input
              type="radio"
              name="pricing"
              checked={form.pricing === value}
              onChange={() => onSetPricing(value)}
            />
            <strong>{label}</strong>
            <span>{hint}</span>
          </label>
        ))}
      </div>
      {!paid && (
        <p className="market-terms-summary">
          <span>
            Standard Free License · No payout or refund setup required
            <span className="small muted"> · {licenseTitle(form.licenses[0], licenseTemplates)}</span>
          </span>
          <button
            className="text-link"
            type="button"
            onClick={() => setEditTerms(open => !open)}
          >
            {editTerms ? "Done" : "Change License"}
          </button>
        </p>
      )}
      {paid && (
        <ReadyToSellChecklist
          scope="marketplace"
          readiness={readiness}
          items={sellItems}
          onSetup={onOpenSetup}
        />
      )}
      {paid && !editTerms && (
        <p className="market-terms-summary">
          <span>
            {usingStoreDefaults && <span className="muted">Store defaults: </span>}
            {form.licenses.map(l => licenseTitle(l, licenseTemplates)).join(" + ")} ·{" "}
            {refundPolicies.find(r => r.id === form.refundPolicyId)?.title || "Refund Policy"} ·{" "}
            {marketLabel(form.updatePolicy.kind)}
          </span>
          <button className="text-link" type="button" onClick={() => setEditTerms(true)}>
            Edit
          </button>
        </p>
      )}
      <ErrorBox error={policyChoicesError} />
      {editTerms && licensePolicyPage && (
        <PageNavigation
          {...licensePolicyPage}
          pending={policyChoicesLoading}
          onPage={value => onPolicyPage("licenses", value)}
          label="License Template Choices"
        />
      )}
      {(paid || editTerms) &&
        form.licenses.map((license, index) => (
          <LicenseEditorSection
            key={license.id}
            license={license}
            totalLicenses={form.licenses.length}
            pricing={form.pricing}
            paid={paid}
            editTerms={editTerms}
            licenseTemplates={licenseTemplates}
            sellerTerms={sellerTerms}
            onUpdate={next =>
              onChange({
                licenses: form.licenses.map((v, n) => (n === index ? next : v))
              })
            }
            onRemove={() =>
              onChange({
                licenses: form.licenses.filter((_, n) => n !== index)
              })
            }
          />
        ))}
      {paid && (
        <button
          className="button subtle"
          type="button"
          onClick={() =>
            onChange({
              licenses: [
                ...form.licenses,
                {
                  id: crypto.randomUUID(),
                  kind: startingLicense(form.category, shop),
                  price: 0,
                  minimum: 0,
                  upstreamName: "",
                  upstreamText: "",
                  attribution: ""
                }
              ]
            })
          }
        >
          Add License Option
        </button>
      )}
      {paid && editTerms && (
        <>
          <div className="form-grid">
            <Field label="Update Entitlement">
              <select
                value={form.updatePolicy.kind}
                onChange={e =>
                  onChange({
                    updatePolicy: {
                      ...form.updatePolicy,
                      kind: e.target.value as MarketProductInput["updatePolicy"]["kind"]
                    }
                  })
                }
              >
                {["purchased-release", "one-year", "all-updates", "major-version"].map(v => (
                  <option value={v} key={v}>
                    {marketLabel(v)}
                  </option>
                ))}
              </select>
            </Field>
            {form.updatePolicy.kind === "major-version" && (
              <Field label="Covered Major Version">
                <input
                  value={form.updatePolicy.majorVersion}
                  onChange={e =>
                    onChange({
                      updatePolicy: { ...form.updatePolicy, majorVersion: e.target.value }
                    })
                  }
                />
              </Field>
            )}
            <Field label="Refund Policy">
              <select
                value={form.refundPolicyId}
                onChange={e => onChange({ refundPolicyId: e.target.value })}
              >
                {refundPolicies.map(r => (
                  <option value={r.id} key={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {refundPolicyPage && (
            <PageNavigation
              {...refundPolicyPage}
              pending={policyChoicesLoading}
              onPage={value => onPolicyPage("refunds", value)}
              label="Refund Policy Choices"
            />
          )}
          <section className="market-selected-policy">
            <h3>Selected Refund Policy</h3>
            <p>{refundPolicies.find(r => r.id === form.refundPolicyId)?.text}</p>
          </section>
          <button className="text-link" type="button" onClick={() => setEditTerms(false)}>
            Done Editing Terms
          </button>
        </>
      )}
      {paid && (
        <Field
          label="Product Tax Classification"
          hint="Required before paid checkout. Select the actual product and delivery type."
        >
          <select
            value={form.taxCode || ""}
            onChange={e => onChange({ taxCode: e.target.value })}
          >
            <option value="">Not Selected</option>
            {taxCodes?.map(t => (
              <option value={t.id} key={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>
      )}
      {paid && (
        <label className="checkbox-label market-consent">
          <input
            type="checkbox"
            checked={termsConfirmed}
            disabled={!termsValid}
            onChange={e => setTermsConfirmed(e.target.checked)}
          />
          I Confirm This Product's License, Refund Policy and Update Entitlement
        </label>
      )}
    </section>
  );
}
