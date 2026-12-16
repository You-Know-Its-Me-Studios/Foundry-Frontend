import { SellerNetPreview, type useSellerFeeTerms } from "../../components/SellerNetPreview";
import { TeamTierEditor } from "../../components/TeamLicense";
import { Field } from "../../components/ui";
import type { MarketProductInput } from "../../domain/marketplace";
import { licenseTitle, type LicenseTemplate } from "./helpers";

type LicenseOption = MarketProductInput["licenses"][number];

interface LicenseEditorSectionProps {
  license: LicenseOption;
  totalLicenses: number;
  pricing: MarketProductInput["pricing"];
  paid: boolean;
  editTerms: boolean;
  licenseTemplates: LicenseTemplate[];
  sellerTerms: ReturnType<typeof useSellerFeeTerms>;
  onUpdate: (next: LicenseOption) => void;
  onRemove: () => void;
}

export function LicenseEditorSection({
  license: l,
  totalLicenses,
  pricing,
  paid,
  editTerms,
  licenseTemplates,
  sellerTerms,
  onUpdate,
  onRemove
}: LicenseEditorSectionProps) {
  return (
    <section className="market-license-editor">
      <div className="form-grid">
        {editTerms && (
          <Field label="License Template">
            <select
              value={l.kind === "upstream" ? "upstream" : `${l.kind}@${l.templateVersion || "1.0"}`}
              onChange={e =>
                onUpdate({
                  ...l,
                  kind: e.target.value.split("@")[0] as LicenseOption["kind"],
                  templateVersion: e.target.value.split("@")[1]
                })
              }
            >
              {licenseTemplates.map(t => (
                <option value={`${t.id}@${t.version}`} key={`${t.id}@${t.version}`}>
                  {t.title} · {t.version}
                </option>
              ))}
              <option value="upstream">Upstream License</option>
            </select>
          </Field>
        )}
        {paid && (
          <Field
            label={
              totalLicenses > 1
                ? `${licenseTitle(l, licenseTemplates)} · ${pricing === "fixed" ? "Price (USD)" : "Suggested Price (USD)"}`
                : pricing === "fixed"
                  ? "Price (USD)"
                  : "Suggested Price (USD)"
            }
            required
          >
            <input
              type="number"
              min={0}
              step="0.01"
              value={l.price / 100}
              onChange={e => onUpdate({ ...l, price: Math.round(Number(e.target.value) * 100) })}
            />
          </Field>
        )}
        {pricing === "pay-what-you-want" && (
          <Field label="Minimum Price (USD)">
            <input
              type="number"
              min={0}
              step="0.01"
              value={l.minimum / 100}
              onChange={e => onUpdate({ ...l, minimum: Math.round(Number(e.target.value) * 100) })}
            />
          </Field>
        )}
      </div>
      {paid && (
        <SellerNetPreview
          priceLabel={pricing === "fixed" ? "Price" : "Suggested price"}
          price={l.price}
          terms={sellerTerms}
        />
      )}
      {editTerms && l.kind === "upstream" && (
        <>
          <Field label="Upstream License Name">
            <input
              value={l.upstreamName}
              onChange={e => onUpdate({ ...l, upstreamName: e.target.value })}
            />
          </Field>
          <Field label="Exact Upstream License">
            <textarea
              value={l.upstreamText}
              rows={5}
              onChange={e => onUpdate({ ...l, upstreamText: e.target.value })}
            />
          </Field>
        </>
      )}
      {editTerms && (
        <Field label="Required Attribution">
          <textarea
            value={l.attribution}
            onChange={e => onUpdate({ ...l, attribution: e.target.value })}
          />
        </Field>
      )}
      {paid && totalLicenses > 1 && (
        <button className="text-link" type="button" onClick={onRemove}>
          Remove License Option
        </button>
      )}
      {pricing === "fixed" && (
        <TeamTierEditor
          price={l.price}
          value={l.team}
          onChange={team => onUpdate({ ...l, team })}
        />
      )}
      {pricing === "fixed" && l.team && (
        <SellerNetPreview priceLabel="Team price" price={l.team.price} terms={sellerTerms} />
      )}
    </section>
  );
}
