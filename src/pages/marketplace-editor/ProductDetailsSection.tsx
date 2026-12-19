import type React from "react";
import { AiDisclosureEditor, DEFAULT_AI_DISCLOSURE } from "../../components/AiDisclosure";
import { DeliverablesEditor } from "../../components/DeliverablesEditor";
import { RelatedCoursesEditor } from "../../components/MarketTrust";
import { UpgradeLink, UsageWarnings } from "../../components/MembershipTools";
import { PageNavigation } from "../../components/PageNavigation";
import { RatingQuestions } from "../../components/RatingQuestions";
import { ErrorBox, Field } from "../../components/ui";
import { isGameMarketCategory, type MarketProductInput } from "../../domain/marketplace";
import type { contentRatingApi } from "../../services/content-rating";
import {
  dependencyKey,
  editedDependency,
  type BundleProductsData,
  type MarketProductDetail
} from "./helpers";

interface ProductDetailsSectionProps {
  id: string;
  form: MarketProductInput;
  paid: boolean;
  minDescriptionLength: number;
  hasReleaseFiles: boolean;
  canPromoteStorefront: boolean;
  portfolioItems: { id: string; title: string }[];
  bundleProducts?: BundleProductsData;
  bundleLoading: boolean;
  bundleError: React.ComponentProps<typeof ErrorBox>["error"];
  onBundlePage: (page: number) => void;
  productDetail?: MarketProductDetail | null;
  onRateGame: (input: Parameters<typeof contentRatingApi.rateProduct>[1]) => Promise<void>;
  onChange: (value: Partial<MarketProductInput>) => void;
}

export function ProductDetailsSection({
  id,
  form,
  paid,
  minDescriptionLength,
  hasReleaseFiles,
  canPromoteStorefront,
  portfolioItems,
  bundleProducts,
  bundleLoading,
  bundleError,
  onBundlePage,
  productDetail,
  onRateGame,
  onChange
}: ProductDetailsSectionProps) {
  return (
    <section className="market-product-section" id="market-section-details">
      <h2>
        <span className="market-section-number">3</span> Details & Rights
      </h2>
      <Field
        label="Description"
        required
        hint={`At least ${minDescriptionLength} characters about what it does and who it is for.`}
      >
        <textarea
          value={form.description}
          rows={6}
          maxLength={15000}
          onChange={e => onChange({ description: e.target.value })}
        />
      </Field>
      <DeliverablesEditor
        value={form.deliverables}
        onChange={deliverables => onChange({ deliverables })}
      />
      <div className="form-grid">
        <Field label="Compatibility & Requirements" required={paid}>
          <textarea
            value={form.compatibility}
            maxLength={4000}
            onChange={e => onChange({ compatibility: e.target.value })}
          />
        </Field>
        <Field label="Platforms" required={paid}>
          <input
            value={form.platforms.join(", ")}
            placeholder="Windows, macOS, Linux"
            onChange={e =>
              onChange({
                platforms: e.target.value
                  .split(",")
                  .map(s => s.trim())
                  .filter(Boolean)
              })
            }
          />
        </Field>
      </div>
      <Field label="AI Authorship Disclosure">
        <AiDisclosureEditor
          value={form.aiDisclosure || DEFAULT_AI_DISCLOSURE}
          onChange={aiDisclosure => onChange({ aiDisclosure })}
        />
      </Field>
      <section className="market-more-details">
        <h3>More Details (Optional)</h3>
        <div className="market-more-details-body">
          <div className="form-grid">
            <Field label="Documentation URL">
              <input
                type="url"
                value={form.documentationUrl}
                onChange={e => onChange({ documentationUrl: e.target.value })}
              />
            </Field>
            <Field label="Ecosystem">
              <select
                value={form.ecosystem}
                onChange={e =>
                  onChange({ ecosystem: e.target.value as MarketProductInput["ecosystem"] })
                }
              >
                <option value="standalone">Standalone Product</option>
                <option value="independent">Independent Ecosystem</option>
                <option value="open-source">Open-Source Ecosystem</option>
                <option value="corporate">Major Corporate Plugin Ecosystem</option>
              </select>
            </Field>
            <Field label="Related Portfolio Work">
              <select
                value={form.portfolioId || ""}
                onChange={e => onChange({ portfolioId: e.target.value || undefined })}
              >
                <option value="">No Portfolio Entry Linked</option>
                {portfolioItems.map(w => (
                  <option value={w.id} key={w.id}>
                    {w.title}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <RelatedCoursesEditor
            value={form.relatedCourseIds || []}
            onChange={relatedCourseIds => onChange({ relatedCourseIds })}
          />
          <h3>Dependencies & Notices</h3>
          {form.dependencies.map((dep, i) => (
            <div className="market-editor-row" key={dependencyKey(dep)}>
              <Field label="Dependency">
                <input
                  value={dep.name}
                  onChange={e =>
                    onChange({
                      dependencies: form.dependencies.map((v, n) =>
                        n === i ? editedDependency(v, { ...v, name: e.target.value }) : v
                      )
                    })
                  }
                />
              </Field>
              <Field label="Documentation Link">
                <input
                  type="url"
                  value={dep.url}
                  onChange={e =>
                    onChange({
                      dependencies: form.dependencies.map((v, n) =>
                        n === i ? editedDependency(v, { ...v, url: e.target.value }) : v
                      )
                    })
                  }
                />
              </Field>
              <Field label="License / Notice">
                <textarea
                  value={dep.license}
                  onChange={e =>
                    onChange({
                      dependencies: form.dependencies.map((v, n) =>
                        n === i ? editedDependency(v, { ...v, license: e.target.value }) : v
                      )
                    })
                  }
                />
              </Field>
              <button
                type="button"
                className="text-link"
                onClick={() =>
                  onChange({ dependencies: form.dependencies.filter((_, n) => n !== i) })
                }
              >
                Remove Dependency
              </button>
            </div>
          ))}
          <button
            type="button"
            className="button subtle"
            onClick={() =>
              onChange({
                dependencies: [...form.dependencies, { name: "", url: "", license: "" }]
              })
            }
          >
            Add Dependency
          </button>
          <fieldset>
            <legend>Same-Storefront Bundle</legend>
            <UsageWarnings metric="products" />
            {!canPromoteStorefront && (
              <p>
                Upgrade to Creator Suite or Foundry Complete to create and edit product bundles. Existing published
                bundles and buyer access stay intact.{" "}
                <UpgradeLink feature="storefront-promotions" />
              </p>
            )}
            {bundleProducts?.items
              .filter(p => p.id !== id && p.state === "published" && !p.bundleProductIds.length)
              .map(p => (
                <label className="checkbox-label market-consent" key={p.id}>
                  <input
                    type="checkbox"
                    disabled={!canPromoteStorefront}
                    checked={form.bundleProductIds.includes(p.id)}
                    onChange={e => {
                      const nextIds = e.target.checked
                        ? [...form.bundleProductIds, p.id]
                        : form.bundleProductIds.filter(v => v !== p.id);
                      onChange({
                        bundleProductIds: nextIds,
                        ...(!nextIds.length ? { completeCollection: false } : {})
                      });
                    }}
                  />
                  {p.title}
                </label>
              ))}
            {form.bundleProductIds.length > 0 && (
              <div className="field">
                <label className="checkbox-label market-consent">
                  <input
                    type="checkbox"
                    disabled={
                      !canPromoteStorefront ||
                      form.pricing !== "fixed" ||
                      form.releaseState === "preorder" ||
                      hasReleaseFiles
                    }
                    checked={Boolean(form.completeCollection)}
                    onChange={e => onChange({ completeCollection: e.target.checked })}
                  />
                  Complete-the-Collection: automatically credit items a buyer already owns at
                  checkout
                </label>
                <p className="small muted">
                  {form.pricing !== "fixed"
                    ? "Switch pricing to Fixed Price to enable Complete-the-Collection."
                    : form.releaseState === "preorder"
                      ? "Available once the bundle is released (not on preorders)."
                      : hasReleaseFiles
                        ? "Available for collection bundles without separate release files."
                        : "Buyers who already hold an active personal license for included products skip those items and pay only the proportional bundle share for what remains."}
                </p>
              </div>
            )}
            <ErrorBox error={bundleError} />
            {bundleProducts && (
              <PageNavigation
                {...bundleProducts}
                pending={bundleLoading}
                onPage={onBundlePage}
                label="Bundle Product Choices"
              />
            )}
          </fieldset>
        </div>
      </section>
      {isGameMarketCategory(form.category) &&
        (id !== "new" && productDetail?.product ? (
          <RatingQuestions
            title="Rate your game"
            value={productDetail.product.contentRating}
            onApply={onRateGame}
          />
        ) : (
          <p className="small muted">
            Save the draft, then rate your game here. A content rating is required before publishing
            games.
          </p>
        ))}
      <label className="checkbox-label market-consent">
        <input
          type="checkbox"
          checked={form.rightsConfirmed}
          onChange={e => onChange({ rightsConfirmed: e.target.checked })}
        />
        <span>
          Rights Confirmed <span aria-hidden="true">*</span>: I Have the Distribution Rights and
          Have Included Required Upstream Licenses and Notices
        </span>
      </label>
    </section>
  );
}
