import { marketLabel } from "../../components/MarketplaceUI";
import {
  isGameMarketCategory,
  MARKET_CATEGORIES,
  type LicenseKind,
  type MarketProductInput,
  type PublicMarketStore
} from "../../domain/marketplace";
import type { marketplaceServices as market } from "../../services/marketplace";

export type EditorStage = "product" | "releases" | "listing";
export type ConfirmAction = "publish" | "delist" | "abandon" | "delete";
export type SellingOpenMode = false | "publish" | "setup";

export type MarketProductDetail = Awaited<ReturnType<typeof market.product>>;
export type MarketAccountData = Awaited<ReturnType<typeof market.account>>;
export type PolicyChoicesData = Awaited<ReturnType<typeof market.configuration>>;
export type BundleProductsData = Awaited<ReturnType<typeof market.products>>;

export type LicenseTemplate = MarketAccountData["licenses"][number];
export type RefundPolicy = MarketAccountData["refunds"][number];

export interface PublishCheck {
  label: string;
  complete: boolean;
}

const dependencyKeys = new WeakMap<object, string>();

export function dependencyKey(dependency: object) {
  let key = dependencyKeys.get(dependency);
  if (!key) {
    key = crypto.randomUUID();
    dependencyKeys.set(dependency, key);
  }
  return key;
}

export function editedDependency<T extends object>(current: T, next: T): T {
  dependencyKeys.set(next, dependencyKey(current));
  return next;
}

export const blankProduct = (): MarketProductInput => ({
  revision: 0,
  title: "",
  summary: "",
  description: "",
  category: "tools-utilities",
  releaseState: "finished",
  pricing: "free",
  currency: "usd",
  licenses: [
    {
      id: crypto.randomUUID(),
      kind: "code-commercial",
      price: 0,
      minimum: 0,
      upstreamName: "",
      upstreamText: "",
      attribution: ""
    }
  ],
  updatePolicy: { kind: "purchased-release", majorVersion: "" },
  refundPolicyId: "before-access:1.0",
  deliverables: { summary: "", items: [{ name: "", description: "" }] },
  compatibility: "",
  platforms: [],
  previews: [],
  documentationUrl: "",
  dependencies: [],
  rightsConfirmed: false,
  ecosystem: "standalone",
  releaseDate: null,
  bundleProductIds: [],
  completeCollection: false,
  interactivePreviews: []
});

/** The license templates the server accepts for each category. The first is the standard
 * personal license a free product starts with. */
export function categoryLicenses(category: MarketProductInput["category"]): LicenseKind[] {
  if (category === "small-games") return ["game-personal"];
  if (category === "game-assets") return ["asset-personal", "asset-commercial"];
  if (category === "style-kits") return ["asset-personal", "asset-commercial", "code-commercial"];
  if (category === "audio") return ["audio-personal", "audio-commercial"];
  return ["code-commercial"];
}

/** The license a product in this category starts with: the store default when it fits. */
export function startingLicense(category: MarketProductInput["category"], shop?: PublicMarketStore) {
  const allowed = categoryLicenses(category);
  const preferred = shop?.defaultLicenseKind as LicenseKind | undefined;
  return preferred && allowed.includes(preferred) ? preferred : allowed[0];
}

/** A new product starts from the storefront's default terms. Saving still stamps the exact
 * policy versions onto the product. */
export function withStoreDefaults(product: MarketProductInput, shop?: PublicMarketStore) {
  if (!shop) return product;
  const kind = startingLicense(product.category, shop);
  return {
    ...product,
    licenses: product.licenses.map(license =>
      license.kind === "upstream" ? license : { ...license, kind, templateVersion: undefined }
    ),
    refundPolicyId: shop.defaultRefundPolicyId || product.refundPolicyId,
    updatePolicy: shop.defaultUpdatePolicy
      ? { kind: shop.defaultUpdatePolicy, majorVersion: "" }
      : product.updatePolicy
  };
}

export const TERMS_FIELDS = ["licenses", "refundPolicyId", "updatePolicy", "pricing"] as const;

/** Older stage links open the matching section of the single product form. */
export const SECTION_FOR_STAGE: Record<string, string> = {
  details: "market-section-product",
  previews: "market-section-product",
  pricing: "market-section-pricing",
  dependencies: "market-section-details"
};

export function licenseTitle(
  license: MarketProductInput["licenses"][number],
  licenseTemplates: LicenseTemplate[]
) {
  return license.kind === "upstream"
    ? license.upstreamName || "Upstream License"
    : licenseTemplates.find(template => template.id === license.kind)?.title ||
        marketLabel(license.kind);
}

export function productToFormInput(p: MarketProductDetail["product"]): MarketProductInput {
  return {
    revision: p.revision,
    title: p.title,
    summary: p.summary,
    description: p.description,
    category: p.category,
    releaseState: p.releaseState,
    pricing: p.pricing,
    currency: "usd",
    licenses: p.licenses,
    updatePolicy: p.updatePolicy,
    refundPolicyId: p.refundPolicyId,
    // Free text left on an unconverted product cannot become items without guessing.
    deliverables:
      typeof p.deliverables === "string" || !p.deliverables.items.length
        ? {
            summary: typeof p.deliverables === "string" ? "" : p.deliverables.summary,
            items: [{ name: "", description: "" }]
          }
        : p.deliverables,
    compatibility: p.compatibility,
    platforms: p.platforms,
    previews: p.previews.map(({ media: _media, ...preview }) => preview),
    interactivePreviews: (p.interactivePreviews || []).map(
      ({ media: _media, ...preview }) => preview
    ),
    documentationUrl: p.documentationUrl,
    dependencies: p.dependencies,
    rightsConfirmed: p.rightsConfirmed,
    ecosystem: p.ecosystem,
    taxCode: p.taxCode || "",
    releaseDate: p.releaseDate,
    bundleProductIds: p.bundleProductIds,
    completeCollection: Boolean(p.completeCollection),
    relatedCourseIds: p.relatedCourseIds,
    portfolioId: p.portfolioId
  };
}

export function computePublishChecks({
  form,
  paid,
  contentRatingAnswered,
  packageReady,
  sellReady
}: {
  form: MarketProductInput;
  paid: boolean;
  contentRatingAnswered: boolean;
  packageReady: boolean;
  sellReady: boolean;
}) {
  // Mirrors the server's publication checks so the checklist can say what is left. Free ($0)
  // listings keep publishing fast while paid listings keep every commercial & payout gate.
  const minDescriptionLength = paid ? 120 : 20;
  const previewsValid = !form.previews.some(
    preview => !((preview.kind === "image" && preview.mediaId) || preview.url) || !preview.alt
  );
  const previewRequired = paid || form.category === "small-games";
  const publishChecks: PublishCheck[] = [
    { label: "Title", complete: !!form.title.trim() },
    { label: "Summary", complete: !!form.summary.trim() },
    {
      label: `Description of at least ${minDescriptionLength} characters`,
      complete: form.description.trim().length >= minDescriptionLength
    },
    ...(paid
      ? [
          {
            label: "An included item with a name and a description",
            complete: form.deliverables.items.some(
              item => item.name.trim() && item.description.trim()
            )
          },
          {
            label: "Compatibility and a platform",
            complete: form.compatibility.trim().length >= 10 && !!form.platforms.length
          }
        ]
      : []),
    ...(previewRequired || form.previews.length > 0
      ? [
          {
            label: "A preview with alt text",
            complete: (previewRequired ? !!form.previews.length : true) && previewsValid
          }
        ]
      : []),
    ...((form.interactivePreviews || []).length
      ? [
          {
            label: "A label for every interactive preview",
            complete: !(form.interactivePreviews || []).some(item => !item.title.trim())
          }
        ]
      : []),
    { label: "Rights confirmed", complete: !!form.rightsConfirmed },
    ...(isGameMarketCategory(form.category)
      ? [
          {
            label: "Rate your game",
            complete: contentRatingAnswered
          }
        ]
      : []),
    { label: "A deliverable package", complete: packageReady },
    ...(form.releaseState === "preorder"
      ? [{ label: "A release date", complete: !!form.releaseDate }]
      : []),
    ...(paid ? [{ label: "The Ready to Sell checklist", complete: sellReady }] : [])
  ];
  const missing = publishChecks.filter(check => !check.complete).map(check => check.label);
  return { minDescriptionLength, publishChecks, missing };
}

export function getCategoryLabel(category: MarketProductInput["category"]) {
  return MARKET_CATEGORIES.find(c => c.value === category)?.label || marketLabel(category);
}

export function formatPricingSummary(form: MarketProductInput) {
  const basePriceCents = form.licenses[0]?.price ?? 0;
  return form.pricing === "free"
    ? "Free"
    : form.pricing === "pay-what-you-want"
      ? basePriceCents > 0
        ? `PWYW · $${(basePriceCents / 100).toFixed(2)}+`
        : "Pay What You Want"
      : `$${(basePriceCents / 100).toFixed(2)}`;
}

export function getProductStateLabel(state?: string) {
  return state === "published" ? "Published" : state === "delisted" ? "Delisted" : "Draft";
}
