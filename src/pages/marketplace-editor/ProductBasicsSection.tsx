import { InteractivePreviewEditor } from "../../components/InteractivePreviewEditor";
import { MarketplacePreviewEditor } from "../../components/MarketplacePreviewEditor";
import { Field } from "../../components/ui";
import {
  MARKET_CATEGORIES,
  type MarketProductInput,
  type PublicMarketStore
} from "../../domain/marketplace";
import { FirstPackage } from "./FirstPackage";
import { categoryLicenses, startingLicense, type MarketProductDetail } from "./helpers";

interface ProductBasicsSectionProps {
  form: MarketProductInput;
  shop?: PublicMarketStore;
  detail?: MarketProductDetail | null;
  galleryUploadKey: string;
  interactivePreviewsEnabled: boolean;
  onChange: (value: Partial<MarketProductInput>) => void;
  ensureSaved: () => Promise<string>;
  onPackageChanged: () => Promise<unknown>;
  openReleases: () => void;
}

export function ProductBasicsSection({
  form,
  shop,
  detail,
  galleryUploadKey,
  interactivePreviewsEnabled,
  onChange,
  ensureSaved,
  onPackageChanged,
  openReleases
}: ProductBasicsSectionProps) {
  return (
    <section className="market-product-section" id="market-section-product">
      <h2>
        <span className="market-section-number">1</span> Product & Files
      </h2>
      <Field label="Title" required>
        <input
          value={form.title}
          required
          maxLength={120}
          onChange={e => onChange({ title: e.target.value })}
        />
      </Field>
      <div className="form-grid">
        <Field
          label="Category"
          required
          hint="Shown as the category label on Discover and Marketplace cards."
        >
          <select
            id="market-product-category"
            value={form.category}
            onChange={e => {
              const category = e.target.value as MarketProductInput["category"];
              const allowed = categoryLicenses(category);
              // Licenses that do not fit the new category switch to its standard one.
              onChange({
                category,
                licenses: form.licenses.map(license =>
                  license.kind === "upstream" || allowed.includes(license.kind)
                    ? license
                    : {
                        ...license,
                        kind: startingLicense(category, shop),
                        templateVersion: undefined
                      }
                )
              });
            }}
          >
            {MARKET_CATEGORIES.map(c => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Release State">
          <select
            value={form.releaseState}
            onChange={e =>
              onChange({
                releaseState: e.target.value as MarketProductInput["releaseState"]
              })
            }
          >
            <option value="finished">Finished</option>
            <option value="early-access">Early Access · Usable Build</option>
            <option value="preorder">Preorder · Not Available Yet</option>
          </select>
        </Field>
      </div>
      {form.releaseState === "preorder" && (
        <Field label="Announced Release Date" required>
          <input
            type="date"
            value={form.releaseDate?.slice(0, 10) || ""}
            onChange={e =>
              onChange({
                releaseDate: e.target.value
                  ? new Date(e.target.value + "T23:59:59Z").toISOString()
                  : null
              })
            }
          />
        </Field>
      )}
      <Field label="Summary" required hint="One line that tells buyers what this is.">
        <input
          value={form.summary}
          required
          maxLength={280}
          onChange={e => onChange({ summary: e.target.value })}
        />
      </Field>
      <div className="market-product-media">
        <div>
          <h3>Cover & Screenshots</h3>
          <MarketplacePreviewEditor
            value={form.previews}
            onChange={previews => onChange({ previews })}
            destinationKey={galleryUploadKey}
          />
          <InteractivePreviewEditor
            value={form.interactivePreviews || []}
            onChange={interactivePreviews => onChange({ interactivePreviews })}
            destinationKey={galleryUploadKey}
            enabled={interactivePreviewsEnabled}
          />
        </div>
        <FirstPackage
          detail={detail || undefined}
          category={form.category}
          platform={form.platforms[0] || "Windows"}
          productState={form.releaseState === "early-access" ? "early-access" : "finished"}
          ensureSaved={ensureSaved}
          onChanged={onPackageChanged}
          openReleases={openReleases}
        />
      </div>
    </section>
  );
}
