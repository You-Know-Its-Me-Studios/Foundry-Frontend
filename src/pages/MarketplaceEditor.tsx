import { SellerNetPreview, useSellerFeeTerms } from "../components/SellerNetPreview";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Clock } from "@/components/icons";
import "./foundry-creator.css";
import { useParams, useSearchParams } from "react-router-dom";
import { useExpansion } from "../app/expansion";
import { trackWorkflow } from "../app/siteActivity";
import { useApp, usePerson, useTask } from "../app/state";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { shareState } from "../components/ShareToAlloyModal";
import { DataState } from "../components/ExpansionUI";
import { MarketplacePreviewEditor } from "../components/MarketplacePreviewEditor";
import { InteractivePreviewEditor } from "../components/InteractivePreviewEditor";
import { marketLabel } from "../components/MarketplaceUI";
import { RatingQuestions } from "../components/RatingQuestions";
import { AiDisclosureEditor, DEFAULT_AI_DISCLOSURE } from "../components/AiDisclosure";
import { contentRatingApi } from "../services/content-rating";
import {
  UpgradeLink,
  UsageWarnings,
  useMembership,
  useUpgradeDraft
} from "../components/MembershipTools";
import { PageNavigation } from "../components/PageNavigation";
import { SellingRequirements, sellingRequirementsOf } from "../components/SellingRequirements";
import {
  ReadyToSellChecklist,
  readyToSell,
  useSellingReadiness,
  type ReadyItem
} from "../components/ReadyToSell";
import { Confirm, ErrorBox, Field, PageHead, Badge } from "../components/ui";
import { AssetActionRail, AssetEditorShell } from "../components/AssetActionRail";
import { LoadingIcon, PublishingOverlay } from "../components/loading/Loaders";
import {
  CODING_AGENTS,
  CODING_ASSISTANT_CATEGORY,
  isGameMarketCategory,
  MARKET_CATEGORIES,
  WINDOWS_VERSIONS,
  type CodingAgent,
  type LicenseKind,
  type MarketProductInput,
  type PublicMarketStore,
  type WindowsVersion
} from "../domain/marketplace";
import { UploadDropZone } from "../components/ui/upload-drop-zone";
import { marketplaceServices as market } from "../services/marketplace";
import { RELEASE_FILE_TYPES, ReleaseManager } from "./MarketplaceReleaseManager";
import { fileInspectionLabel, fileReady } from "../domain/file-inspection";
import { isZipPackage } from "../components/PackageExplorer";
import { PackagePreviewToggle, RelatedCoursesEditor } from "../components/MarketTrust";
import { marketFileSize } from "../components/MarketplaceUI";
import { selectUploadFiles, uploadFiles, useUploadPicker } from "../uploads/hooks";
import { TeamTierEditor } from "../components/TeamLicense";
import { DeliverablesEditor } from "../components/DeliverablesEditor";
import { MarketplaceProductTools } from "./MarketplaceProductTools";
const dependencyKeys = new WeakMap<object, string>();
function dependencyKey(dependency: object) {
  let key = dependencyKeys.get(dependency);
  if (!key) {
    key = crypto.randomUUID();
    dependencyKeys.set(dependency, key);
  }
  return key;
}
function editedDependency<T extends object>(current: T, next: T): T {
  dependencyKeys.set(next, dependencyKey(current));
  return next;
}
const blankProduct = (): MarketProductInput => ({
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
function categoryLicenses(category: MarketProductInput["category"]): LicenseKind[] {
  if (category === "small-games") return ["game-personal"];
  if (category === "game-assets") return ["asset-personal", "asset-commercial"];
  if (category === "style-kits") return ["asset-personal", "asset-commercial", "code-commercial"];
  if (category === "audio") return ["audio-personal", "audio-commercial"];
  return ["code-commercial"];
}
/** The license a product in this category starts with: the store default when it fits. */
function startingLicense(category: MarketProductInput["category"], shop?: PublicMarketStore) {
  const allowed = categoryLicenses(category);
  const preferred = shop?.defaultLicenseKind as LicenseKind | undefined;
  return preferred && allowed.includes(preferred) ? preferred : allowed[0];
}
/** A new product starts from the storefront's default terms. Saving still stamps the exact
 * policy versions onto the product. */
function withStoreDefaults(product: MarketProductInput, shop?: PublicMarketStore) {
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
const TERMS_FIELDS = ["licenses", "refundPolicyId", "updatePolicy", "pricing"] as const;
/** Older stage links open the matching section of the single product form. */
const SECTION_FOR_STAGE: Record<string, string> = {
  details: "market-section-product",
  previews: "market-section-product",
  pricing: "market-section-pricing",
  dependencies: "market-section-details"
};

export function MarketplaceEditor() {
  const [discard, setDiscard] = useState(false),
    [formReset, setFormReset] = useState(0),
    [releasePending, setReleasePending] = useState(false);
  const { data: core, toast } = useApp();
  const { id = "new" } = useParams(),
    [params, setParams] = useSearchParams(),
    person = usePerson()!,
    state = useExpansion(`market-editor:${id}`, () =>
      id === "new" ? Promise.resolve(null) : market.product(id, true)
    ),
    account = useExpansion(
      `market-editor-account:${person.id}:${state.data?.product.storefrontId || params.get("store") || ""}`,
      () =>
        market.account({
          targetId: state.data?.product.storefrontId || params.get("store") || undefined
        })
    ),
    navigate = useNavigate(),
    task = useTask(),
    [form, setForm] = useState<MarketProductInput>(blankProduct),
    [dirty, setDirty] = useState(false),
    [confirm, setConfirm] = useState<"publish" | "delist" | "abandon" | "delete">(),
    [deleteAssociatedFiles, setDeleteAssociatedFiles] = useState(true),
    [publishingProduct, setPublishingProduct] = useState(false),
    // "publish" retries the publish after setup; "setup" only refreshes the checklist.
    [sellingOpen, setSellingOpen] = useState<false | "publish" | "setup">(false),
    [termsConfirmed, setTermsConfirmed] = useState(false),
    [editTerms, setEditTerms] = useState(false),
    [date, setDate] = useState(""),
    [reason, setReason] = useState("");
  const promotionMembership = useMembership();
  const editRevision = useRef(0);
  const acknowledgedRevision = useRef<{ id: string; revision: number } | undefined>(undefined);
  const [saveNotice, setSaveNotice] = useState("");
  const galleryUpload = useRef({
    record: id,
    savedId: "",
    key: `marketplace-images:${crypto.randomUUID()}`
  });
  if (galleryUpload.current.record !== id) {
    if (galleryUpload.current.savedId !== id)
      galleryUpload.current.key = `marketplace-images:${crypto.randomUUID()}`;
    galleryUpload.current.record = id;
  }
  const shop =
      account.data?.selectedStore ||
      state.data?.store ||
      account.data?.stores.find(
        s => s.id === (state.data?.product.storefrontId || params.get("store"))
      ) ||
      account.data?.stores.find(s => s.permission === "owner"),
    [bundlePage, setBundlePage] = useState(1),
    all = useExpansion(
      `market-bundle-products:${shop?.id}:${bundlePage}`,
      () =>
        shop
          ? market.products(shop.id, { page: bundlePage, pageSize: 20 })
          : Promise.resolve(undefined),
      { enabled: !!shop }
    );
  const [policyCollection, setPolicyCollection] = useState<"licenses" | "refunds">("licenses"),
    [policyPage, setPolicyPage] = useState(1);
  const policyChoices = useExpansion(
    `market-policy-choices:${policyCollection}:${policyPage}`,
    () =>
      market.configuration({
        collection: policyCollection,
        page: policyPage,
        pageSize: 20
      }),
    { enabled: policyPage > 1 }
  );
  const licenseTemplates = [
    ...new Map(
      [
        ...(state.data?.selectedPolicies?.licenses || []),
        ...(policyChoices.data?.licenses || account.data?.licenses || [])
      ].map(policy => [`${policy.id}@${policy.version}`, policy])
    ).values()
  ];
  const refundPolicies = [
    ...new Map(
      [
        ...(state.data?.selectedPolicies?.refunds || []),
        ...(policyChoices.data?.refunds || account.data?.refunds || [])
      ].map(policy => [policy.id, policy])
    ).values()
  ];
  // Fixed Price and Pay What You Want listings pass the Ready to Sell checklist; free ones skip it.
  const paid = form.pricing !== "free";
  const readiness = useSellingReadiness("marketplace", paid);
  const termsValid =
    !!form.refundPolicyId &&
    (form.updatePolicy.kind !== "major-version" || !!form.updatePolicy.majorVersion.trim()) &&
    form.licenses.every(
      license =>
        license.kind !== "upstream" || (!!license.upstreamName.trim() && !!license.upstreamText.trim())
    );
  const sellItems: ReadyItem[] = [
    {
      id: "terms",
      label: "License, Refund Policy and Update Policy Confirmed",
      complete: termsValid && termsConfirmed
    },
    {
      id: "rights",
      label: "Rights Confirmed",
      complete: form.rightsConfirmed
    }
  ];
  const sellReady = !paid || readyToSell(readiness, sellItems);
  const storeDefaults =
    !!shop && !!(shop.defaultRefundPolicyId || shop.defaultUpdatePolicy || shop.defaultLicenseKind);
  const usingStoreDefaults =
    storeDefaults &&
    (!shop.defaultRefundPolicyId || form.refundPolicyId === shop.defaultRefundPolicyId) &&
    (!shop.defaultUpdatePolicy || form.updatePolicy.kind === shop.defaultUpdatePolicy) &&
    (!shop.defaultLicenseKind || form.licenses.every(license => license.kind === shop.defaultLicenseKind));
  const defaultsApplied = useRef(false);
  useEffect(() => {
    if (id !== "new" || !shop || dirty || defaultsApplied.current) return;
    defaultsApplied.current = true;
    setForm(current => withStoreDefaults(current, shop));
  }, [id, shop, dirty]);
  useEffect(() => {
    if (
      state.data &&
      !dirty &&
      !(
        acknowledgedRevision.current?.id === state.data.product.id &&
        state.data.product.revision < acknowledgedRevision.current.revision
      )
    ) {
      const p = state.data.product;
      setForm({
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
      });
    }
  }, [state.data, dirty, formReset]);
  useUpgradeDraft(
    `market-product:${id}:${state.data?.product.revision || 0}`,
    form,
    value => {
      setForm(value);
      setDirty(true);
    },
    id === "new" || !!state.data
  );
  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);
  // A published product has Product, Releases and Listing views. Unpublished drafts handle
  // their initial v1.0.0 deliverable directly on the Product form.
  const published = state.data?.product.state === "published";
  const editorStage =
    published && params.get("stage") === "releases"
      ? "releases"
      : published && params.get("stage") === "listing"
        ? "listing"
        : "product";
  const observedEditorStage = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (observedEditorStage.current === editorStage) return;
    const isInitial = observedEditorStage.current === undefined;
    const step = editorStage === "product" ? (isInitial ? "editor-open" : "details") : editorStage;
    trackWorkflow("marketplace-publish", step, isInitial ? "enter" : "step");
    observedEditorStage.current = editorStage;
  }, [editorStage]);
  const sectionTarget = SECTION_FOR_STAGE[params.get("stage") || ""];
  useEffect(() => {
    if (!sectionTarget || state.loading) return;
    requestAnimationFrame(() =>
      document.getElementById(sectionTarget)?.scrollIntoView({ block: "start" })
    );
  }, [sectionTarget, state.loading]);
  const selectStage = (stage: "product" | "releases" | "listing") => {
    const next = new URLSearchParams(params);
    if (stage === "product") next.delete("stage");
    else next.set("stage", stage);
    setParams(next);
  };
  const showSection = (section: string) =>
    document.getElementById(section)?.scrollIntoView({ block: "start", behavior: "smooth" });
  const change = (value: Partial<MarketProductInput>) => {
    editRevision.current++;
    setSaveNotice("");
    // Changed terms need a fresh confirmation before a paid listing can publish.
    if (TERMS_FIELDS.some(key => key in value)) setTermsConfirmed(false);
    setForm(current => ({ ...current, ...value }));
    setDirty(true);
  };
  // A release published by an earlier attempt is not published again when the seller retries.
  const releasedFirst = useRef<string | undefined>(undefined);
  const latestState = useRef(state);
  latestState.current = state;
  const releases = state.data?.releases || [];
  const liveRelease = releases.find(release => release.state === "published");
  const hasReleaseFiles = releases.some(
    release =>
      (release.state === "published" || release.state === "scheduled") &&
      (release.files?.length || 0) > 0
  );
  /** Saves the draft and returns its id; a new product auto-creates a default storefront if needed. */
  const saveDraft = async () => {
    const submittedRevision = editRevision.current;
    const nextPayload: MarketProductInput = {
      ...form,
      interactivePreviews: (form.interactivePreviews || []).map(
        ({ media: _media, ...preview }) => preview
      ),
      completeCollection:
        form.bundleProductIds.length > 0 &&
        form.pricing === "fixed" &&
        form.releaseState !== "preorder" &&
        !hasReleaseFiles &&
        Boolean(form.completeCollection)
    };
    const p = await market.saveProduct(
      shop?.id || "default",
      nextPayload,
      id === "new" ? undefined : id
    );
    acknowledgedRevision.current = { id: p.id, revision: p.revision };
    const changedDuringSave = editRevision.current !== submittedRevision;
    setDirty(changedDuringSave);
    setForm(current => ({ ...current, revision: p.revision }));
    setSaveNotice(changedDuringSave ? "Draft saved. New changes are ready to save." : "Saved.");
    galleryUpload.current.savedId = p.id;
    if (!shop) void account.refresh();
    if (id === "new") navigate(`/workspace/marketplace/products/${p.id}`, { replace: true });
    else if (!changedDuringSave) await state.refresh();
    return p.id;
  };
  const formElement = useRef<HTMLFormElement>(null);
  /** The package uploader saves a new or edited draft before it attaches a file. */
  const ensureSaved = async () => {
    if (id !== "new" && !dirty) return id;
    if (!formElement.current?.reportValidity())
      throw new Error("Add the required product details before uploading the package.");
    return saveDraft();
  };
  // A listing's first publish, in a store people can see, offers a post on Alloy Home from its page.
  const shareOnLaunch = (productId: string) =>
    !published && shop?.visibility !== "private"
      ? { state: shareState({ kind: "product", id: productId, title: form.title.trim() }) }
      : undefined;
  const draftRelease = releases.find(release => release.state === "draft");
  const draftFiles = (state.data?.files || []).filter(
    file => file.releaseId === draftRelease?.id && file.purpose === "full"
  );
  const packageReady =
    !!liveRelease ||
    draftFiles.some(file => fileReady(file)) ||
    form.bundleProductIds.length > 0 ||
    form.releaseState === "preorder";
  // Mirrors the server's publication checks so the checklist can say what is left. Free ($0)
  // listings keep publishing fast while paid listings keep every commercial & payout gate.
  const minDescriptionLength = paid ? 120 : 20;
  const previewsValid = !form.previews.some(
    preview => !((preview.kind === "image" && preview.mediaId) || preview.url) || !preview.alt
  );
  const previewRequired = paid || form.category === "small-games";
  const publishChecks: { label: string; complete: boolean }[] = [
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
            complete: !!state.data?.product.contentRating?.answeredAt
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
  const licenseTitle = (license: MarketProductInput["licenses"][number]) =>
    license.kind === "upstream"
      ? license.upstreamName || "Upstream License"
      : licenseTemplates.find(template => template.id === license.kind)?.title ||
        marketLabel(license.kind);
  const setPricing = (pricing: MarketProductInput["pricing"]) =>
    change({
      pricing,
      ...(pricing === "free"
        ? { licenses: form.licenses.map(l => ({ ...l, price: 0, minimum: 0 })) }
        : {})
    });
  // The store's fee comes with its allowance, which only the store's owner is given.
  const sellerTerms = useSellerFeeTerms(paid && !!shop?.allowance, shop?.allowance?.commissionBps);
  const licenseEditor = (l: MarketProductInput["licenses"][number], i: number) => (
    <section className="market-license-editor" key={l.id}>
      <div className="form-grid">
        {editTerms && (
          <Field label="License Template">
            <select
              value={l.kind === "upstream" ? "upstream" : `${l.kind}@${l.templateVersion || "1.0"}`}
              onChange={e =>
                change({
                  licenses: form.licenses.map((v, n) =>
                    n === i
                      ? {
                          ...v,
                          kind: e.target.value.split("@")[0] as typeof v.kind,
                          templateVersion: e.target.value.split("@")[1]
                        }
                      : v
                  )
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
              form.licenses.length > 1
                ? `${licenseTitle(l)} · ${form.pricing === "fixed" ? "Price (USD)" : "Suggested Price (USD)"}`
                : form.pricing === "fixed"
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
              onChange={e =>
                change({
                  licenses: form.licenses.map((v, n) =>
                    n === i ? { ...v, price: Math.round(Number(e.target.value) * 100) } : v
                  )
                })
              }
            />
          </Field>
        )}
        {form.pricing === "pay-what-you-want" && (
          <Field label="Minimum Price (USD)">
            <input
              type="number"
              min={0}
              step="0.01"
              value={l.minimum / 100}
              onChange={e =>
                change({
                  licenses: form.licenses.map((v, n) =>
                    n === i ? { ...v, minimum: Math.round(Number(e.target.value) * 100) } : v
                  )
                })
              }
            />
          </Field>
        )}
      </div>
      {paid && (
        <SellerNetPreview
          priceLabel={form.pricing === "fixed" ? "Price" : "Suggested price"}
          price={l.price}
          terms={sellerTerms}
        />
      )}
      {editTerms && l.kind === "upstream" && (
        <>
          <Field label="Upstream License Name">
            <input
              value={l.upstreamName}
              onChange={e =>
                change({
                  licenses: form.licenses.map((v, n) =>
                    n === i ? { ...v, upstreamName: e.target.value } : v
                  )
                })
              }
            />
          </Field>
          <Field label="Exact Upstream License">
            <textarea
              value={l.upstreamText}
              rows={5}
              onChange={e =>
                change({
                  licenses: form.licenses.map((v, n) =>
                    n === i ? { ...v, upstreamText: e.target.value } : v
                  )
                })
              }
            />
          </Field>
        </>
      )}
      {editTerms && (
        <Field label="Required Attribution">
          <textarea
            value={l.attribution}
            onChange={e =>
              change({
                licenses: form.licenses.map((v, n) =>
                  n === i ? { ...v, attribution: e.target.value } : v
                )
              })
            }
          />
        </Field>
      )}
      {paid && form.licenses.length > 1 && (
        <button
          className="text-link"
          type="button"
          onClick={() => change({ licenses: form.licenses.filter((_, n) => n !== i) })}
        >
          Remove License Option
        </button>
      )}
      {form.pricing === "fixed" && (
        <TeamTierEditor
          price={l.price}
          value={l.team}
          onChange={team =>
            change({
              licenses: form.licenses.map((v, n) => (n === i ? { ...v, team } : v))
            })
          }
        />
      )}
      {form.pricing === "fixed" && l.team && (
        <SellerNetPreview priceLabel="Team price" price={l.team.price} terms={sellerTerms} />
      )}
    </section>
  );
  const editorReady = account.data !== undefined && (id === "new" || state.data !== undefined);
  const categoryLabel =
    MARKET_CATEGORIES.find(c => c.value === form.category)?.label || marketLabel(form.category);
  const basePriceCents = form.licenses[0]?.price ?? 0;
  const pricingSummary =
    form.pricing === "free"
      ? "Free"
      : form.pricing === "pay-what-you-want"
        ? basePriceCents > 0
          ? `PWYW · $${(basePriceCents / 100).toFixed(2)}+`
          : "Pay What You Want"
        : `$${(basePriceCents / 100).toFixed(2)}`;
  const productStateLabel =
    state.data?.product.state === "published"
      ? "Published"
      : state.data?.product.state === "delisted"
        ? "Delisted"
        : "Draft";
  const productRail = (
    <AssetActionRail
      eyebrow="Product"
      ariaLabel="Product summary and actions"
      status={
        <Badge tone={published ? "active" : "neutral"}>{productStateLabel}</Badge>
      }
      statusNote={
        <span role="status">
          {dirty ? "Unsaved changes" : id === "new" ? "Not saved yet" : "Saved"}
        </span>
      }
      summary={[
        { label: "Category", value: categoryLabel },
        { label: "Pricing", value: pricingSummary },
        {
          label: "Release",
          value: liveRelease
            ? `v${liveRelease.version} (live)`
            : draftRelease
              ? `v${draftRelease.version} (draft)`
              : "None uploaded",
          mono: Boolean(liveRelease || draftRelease)
        },
        {
          label: "Stage",
          value:
            form.releaseState === "early-access"
              ? "Early Access"
              : form.releaseState === "preorder"
                ? "Preorder"
                : "Finished"
        }
      ]}
      readiness={
        <div>
          <p className="asset-rail-readiness-title" data-ready={!missing.length}>
            {missing.length ? (
              <Clock size={14} weight="bold" aria-hidden="true" />
            ) : (
              <Check size={14} weight="bold" aria-hidden="true" />
            )}
            {missing.length
              ? `${missing.length} Required ${missing.length === 1 ? "Item" : "Items"} Left`
              : "Ready to Publish"}
          </p>
          <ul className="asset-rail-checklist">
            {publishChecks.map(check => (
              <li key={check.label} data-complete={check.complete}>
                {check.complete ? (
                  <Check size={14} weight="bold" aria-hidden="true" />
                ) : (
                  <Clock size={14} weight="bold" aria-hidden="true" />
                )}
                <span>{check.label}</span>
                <span className="sr-only">
                  {check.complete ? ", complete" : ", not complete"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      }
      actions={
        <>
          <button
            className="button"
            type="button"
            disabled={task.pending || publishingProduct || missing.length > 0 || releasePending}
            onClick={() => setConfirm("publish")}
          >
            {publishingProduct ? (
              <>
                <LoadingIcon size={16} />
                Publishing…
              </>
            ) : published ? (
              "Publish Changes"
            ) : paid ? (
              "Publish Paid Product"
            ) : (
              "Publish Free Product"
            )}
          </button>
          <button
            className="button subtle"
            type="button"
            disabled={task.pending || releasePending}
            onClick={() => {
              if (editorStage === "product" && formElement.current && !formElement.current.reportValidity())
                return;
              void task.run(saveDraft, "Product Saved");
            }}
          >
            Save Draft
          </button>
          {id !== "new" && (
            <Link
              className="button subtle"
              to={published ? `/marketplace/products/${id}` : `/workspace/marketplace/products/${id}/preview`}
            >
              {published ? "View Live Product" : "Preview"}
            </Link>
          )}
          {published && (
            <Link
              className="button subtle"
              to={`/workspace/editor/campaigns/new?targetKind=product&targetId=${id}&returnTo=${encodeURIComponent(`/workspace/marketplace/products/${id}`)}`}
            >
              Promote Product
            </Link>
          )}
        </>
      }
      footerActions={
        (dirty || published || id !== "new") && (
          <>
            {dirty && (
              <button
                className="asset-rail-footer-link"
                type="button"
                disabled={task.pending}
                onClick={() => setDiscard(true)}
              >
                Discard Changes
              </button>
            )}
            {published && (
              <button
                className="asset-rail-footer-link"
                type="button"
                disabled={task.pending}
                onClick={() => setConfirm("delist")}
              >
                Delist Product
              </button>
            )}
            {published && state.data?.product.releaseState === "preorder" && (
              <button
                className="asset-rail-footer-link"
                type="button"
                disabled={task.pending}
                onClick={() => setConfirm("abandon")}
              >
                Abandon Preorder
              </button>
            )}
            {id !== "new" && state.data && (
              <button
                className="asset-rail-footer-link is-danger"
                type="button"
                disabled={task.pending}
                onClick={() => {
                  setDeleteAssociatedFiles(true);
                  setConfirm("delete");
                }}
              >
                Delete Product
              </button>
            )}
          </>
        )
      }
    />
  );
  return (
    <div className="commerce-product-editor">
      <Link className="back-link" to="/workspace/store">
        <ArrowLeft size={16} aria-hidden="true" />
        My Store
      </Link>
      <PageHead
        variant="operational"
        title={id === "new" ? "New Product" : state.data?.product.title || "Edit Product"}
        body={id === "new" ? "Draft listing for your storefront." : undefined}
      />
      <DataState
        loading={state.loading || account.loading}
        hasData={editorReady}
        error={state.error || account.error}
        retry={() => {
          void state.refresh();
          void account.refresh();
        }}
      >
        <AssetEditorShell rail={productRail}>
            {!shop && (
              <p className="info-box">
                A default storefront will be created automatically under your profile handle when you save or publish your first product.
              </p>
            )}
            {published && (
              <nav className="tab-bar" aria-label="Product Editor">
                {(
                  [
                    ["product", "Product"],
                    ["releases", "Releases"],
                    ["listing", "Listing"]
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={editorStage === key ? "active" : ""}
                    aria-current={editorStage === key ? "page" : undefined}
                    onClick={() => selectStage(key)}
                  >
                    {label}
                  </button>
                ))}
              </nav>
            )}
            <form
              ref={formElement}
              className="market-form market-product-sections"
              id="market-product-form"
              hidden={editorStage !== "product"}
              onSubmit={e => {
                e.preventDefault();
                void task.run(saveDraft, "Product Saved");
              }}
            >
              <section className="market-product-section" id="market-section-product">
                <h2>
                  <span className="market-section-number">1</span> Product & Files
                </h2>
                <Field label="Title" required>
                  <input
                    value={form.title}
                    required
                    maxLength={120}
                    onChange={e => change({ title: e.target.value })}
                  />
                </Field>
                <div className="form-grid">
                  <Field label="Category" required>
                    <select
                      value={form.category}
                      onChange={e => {
                        const category = e.target.value as MarketProductInput["category"];
                        const allowed = categoryLicenses(category);
                        // Licenses that do not fit the new category switch to its standard one.
                        change({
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
                        change({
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
                        change({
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
                    onChange={e => change({ summary: e.target.value })}
                  />
                </Field>
                <div className="market-product-media">
                  <div>
                    <h3>Cover & Screenshots</h3>
                    <MarketplacePreviewEditor
                      value={form.previews}
                      onChange={previews => change({ previews })}
                      destinationKey={galleryUpload.current.key}
                    />
                    <InteractivePreviewEditor
                      value={form.interactivePreviews || []}
                      onChange={interactivePreviews => change({ interactivePreviews })}
                      destinationKey={galleryUpload.current.key}
                      enabled={
                        shop?.permission === "manager"
                          ? true
                          : Boolean(promotionMembership.data?.features["interactive-previews"])
                      }
                    />
                  </div>
                  <FirstPackage
                    detail={state.data || undefined}
                    category={form.category}
                    platform={form.platforms[0] || "Windows"}
                    productState={form.releaseState === "early-access" ? "early-access" : "finished"}
                    ensureSaved={ensureSaved}
                    onChanged={() => latestState.current.refresh()}
                    openReleases={() => selectStage("releases")}
                  />
                </div>
              </section>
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
                        onChange={() => setPricing(value)}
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
                      <span className="small muted"> · {licenseTitle(form.licenses[0])}</span>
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
                    onSetup={() => setSellingOpen("setup")}
                  />
                )}
                {paid && !editTerms && (
                  <p className="market-terms-summary">
                    <span>
                      {usingStoreDefaults && <span className="muted">Store defaults: </span>}
                      {form.licenses.map(licenseTitle).join(" + ")} ·{" "}
                      {refundPolicies.find(r => r.id === form.refundPolicyId)?.title ||
                        "Refund Policy"}{" "}
                      · {marketLabel(form.updatePolicy.kind)}
                    </span>
                    <button className="text-link" type="button" onClick={() => setEditTerms(true)}>
                      Edit
                    </button>
                  </p>
                )}
                <ErrorBox error={policyChoices.error} />
                {editTerms &&
                  (policyChoices.data?.policyPages?.licenses ||
                    account.data?.policyPages?.licenses) && (
                    <PageNavigation
                      {...(policyChoices.data?.policyPages?.licenses ||
                        account.data!.policyPages!.licenses)}
                      pending={policyChoices.loading}
                      onPage={value => {
                        setPolicyCollection("licenses");
                        setPolicyPage(value);
                      }}
                      label="License Template Choices"
                    />
                  )}
                {(paid || editTerms) && form.licenses.map(licenseEditor)}
                {paid && (
                  <button
                    className="button subtle"
                    type="button"
                    onClick={() =>
                      change({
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
                            change({
                              updatePolicy: {
                                ...form.updatePolicy,
                                kind: e.target.value as MarketProductInput["updatePolicy"]["kind"]
                              }
                            })
                          }
                        >
                          {["purchased-release", "one-year", "all-updates", "major-version"].map(
                            v => (
                              <option value={v} key={v}>
                                {marketLabel(v)}
                              </option>
                            )
                          )}
                        </select>
                      </Field>
                      {form.updatePolicy.kind === "major-version" && (
                        <Field label="Covered Major Version">
                          <input
                            value={form.updatePolicy.majorVersion}
                            onChange={e =>
                              change({
                                updatePolicy: { ...form.updatePolicy, majorVersion: e.target.value }
                              })
                            }
                          />
                        </Field>
                      )}
                      <Field label="Refund Policy">
                        <select
                          value={form.refundPolicyId}
                          onChange={e => change({ refundPolicyId: e.target.value })}
                        >
                          {refundPolicies.map(r => (
                            <option value={r.id} key={r.id}>
                              {r.title}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>
                    {(policyChoices.data?.policyPages?.refunds ||
                      account.data?.policyPages?.refunds) && (
                      <PageNavigation
                        {...(policyChoices.data?.policyPages?.refunds ||
                          account.data!.policyPages!.refunds)}
                        pending={policyChoices.loading}
                        onPage={value => {
                          setPolicyCollection("refunds");
                          setPolicyPage(value);
                        }}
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
                      onChange={e => change({ taxCode: e.target.value })}
                    >
                      <option value="">Not Selected</option>
                      {account.data?.taxCodes.map(t => (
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
                    onChange={e => change({ description: e.target.value })}
                  />
                </Field>
                <DeliverablesEditor
                  value={form.deliverables}
                  onChange={deliverables => change({ deliverables })}
                />
                <div className="form-grid">
                  <Field label="Compatibility & Requirements" required={paid}>
                    <textarea
                      value={form.compatibility}
                      maxLength={4000}
                      onChange={e => change({ compatibility: e.target.value })}
                    />
                  </Field>
                  <Field label="Platforms" required={paid}>
                    <input
                      value={form.platforms.join(", ")}
                      placeholder="Windows, macOS, Linux"
                      onChange={e =>
                        change({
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
                    onChange={aiDisclosure => change({ aiDisclosure })}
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
                        onChange={e => change({ documentationUrl: e.target.value })}
                      />
                    </Field>
                    <Field label="Ecosystem">
                      <select
                        value={form.ecosystem}
                        onChange={e =>
                          change({ ecosystem: e.target.value as MarketProductInput["ecosystem"] })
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
                        onChange={e => change({ portfolioId: e.target.value || undefined })}
                      >
                        <option value="">No Portfolio Entry Linked</option>
                        {core.profiles
                          .find(p => p.id === (shop?.ownerId || person.id))
                          ?.portfolio.map(w => (
                            <option value={w.id} key={w.id}>
                              {w.title}
                            </option>
                          ))}
                      </select>
                    </Field>
                  </div>
                  <RelatedCoursesEditor
                    value={form.relatedCourseIds || []}
                    onChange={relatedCourseIds => change({ relatedCourseIds })}
                  />
                  <h3>Dependencies & Notices</h3>
                  {form.dependencies.map((dep, i) => (
                    <div className="market-editor-row" key={dependencyKey(dep)}>
                      <Field label="Dependency">
                        <input
                          value={dep.name}
                          onChange={e =>
                            change({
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
                            change({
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
                            change({
                              dependencies: form.dependencies.map((v, n) =>
                                n === i
                                  ? editedDependency(v, { ...v, license: e.target.value })
                                  : v
                              )
                            })
                          }
                        />
                      </Field>
                      <button
                        type="button"
                        className="text-link"
                        onClick={() =>
                          change({ dependencies: form.dependencies.filter((_, n) => n !== i) })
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
                      change({
                        dependencies: [...form.dependencies, { name: "", url: "", license: "" }]
                      })
                    }
                  >
                    Add Dependency
                  </button>
                  <fieldset>
                    <legend>Same-Storefront Bundle</legend>
                    <UsageWarnings metric="products" />
                    {!promotionMembership.data?.features["storefront-promotions"] && (
                      <p>
                        Upgrade to Creator or Studio to create and edit product bundles. Existing published
                        bundles and buyer access stay intact.{" "}
                        <UpgradeLink feature="storefront-promotions" />
                      </p>
                    )}
                    {all.data?.items
                      .filter(
                        p => p.id !== id && p.state === "published" && !p.bundleProductIds.length
                      )
                      .map(p => (
                        <label className="checkbox-label market-consent" key={p.id}>
                          <input
                            type="checkbox"
                            disabled={!promotionMembership.data?.features["storefront-promotions"]}
                            checked={form.bundleProductIds.includes(p.id)}
                            onChange={e => {
                              const nextIds = e.target.checked
                                ? [...form.bundleProductIds, p.id]
                                : form.bundleProductIds.filter(v => v !== p.id);
                              change({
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
                              !promotionMembership.data?.features["storefront-promotions"] ||
                              form.pricing !== "fixed" ||
                              form.releaseState === "preorder" ||
                              hasReleaseFiles
                            }
                            checked={Boolean(form.completeCollection)}
                            onChange={e => change({ completeCollection: e.target.checked })}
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
                    <ErrorBox error={all.error} />
                    {all.data && (
                      <PageNavigation
                        {...all.data}
                        pending={all.loading}
                        onPage={setBundlePage}
                        label="Bundle Product Choices"
                      />
                    )}
                  </fieldset>
                  </div>
                </section>
                {isGameMarketCategory(form.category) &&
                  (id !== "new" && state.data?.product ? (
                    <RatingQuestions
                      title="Rate your game"
                      value={state.data.product.contentRating}
                      onApply={async input => {
                        await contentRatingApi.rateProduct(state.data!.product.id, input);
                        await state.refresh();
                      }}
                    />
                  ) : (
                    <p className="small muted">Save the draft, then rate your game here. A content rating is required before publishing games.</p>
                  ))}
                <label className="checkbox-label market-consent">
                  <input
                    type="checkbox"
                    checked={form.rightsConfirmed}
                    onChange={e => change({ rightsConfirmed: e.target.checked })}
                  />
                  <span>
                    Rights Confirmed <span aria-hidden="true">*</span>: I Have the Distribution
                    Rights and Have Included Required Upstream Licenses and Notices
                  </span>
                </label>
              </section>
              {saveNotice && <p role="status">{saveNotice}</p>}
              <ErrorBox error={task.error} />
              {paid && !sellReady && (
                <p className="small muted">
                  Complete the{" "}
                  <button
                    className="text-link"
                    type="button"
                    onClick={() => showSection("market-section-pricing")}
                  >
                    Ready to Sell checklist
                  </button>{" "}
                  to publish this paid product.
                </p>
              )}
            </form>
            {state.data && (
              <div hidden={editorStage !== "releases"}>
                <ReleaseManager
                  product={state.data.product}
                  detail={state.data}
                  onPendingChange={setReleasePending}
                  onSaved={() => state.refresh()}
                />
              </div>
            )}
            {editorStage === "listing" &&
              state.data?.product.state === "published" &&
              state.data.product.releaseState === "preorder" && (
                <section className="panel">
                  <form
                    className="form-stack"
                    onSubmit={e => {
                      e.preventDefault();
                      void task.run(async () => {
                        await market.productAction(id, "delay", {
                          date: new Date(date + "T23:59:59Z").toISOString(),
                          reason
                        });
                        await state.refresh();
                      });
                    }}
                  >
                    <h2>Announce a Release Delay</h2>
                    <Field label="New Release Date" required>
                      <input
                        type="date"
                        value={date}
                        required
                        onChange={e => setDate(e.target.value)}
                      />
                    </Field>
                    <Field label="Reason" required>
                      <textarea
                        value={reason}
                        required
                        minLength={10}
                        onChange={e => setReason(e.target.value)}
                      />
                    </Field>
                    <button className="button subtle" disabled={task.pending}>
                      Notify Preorder Buyers
                    </button>
                  </form>
                </section>
              )}
            {id !== "new" && state.data && (editorStage === "listing" || !published) && (
              <MarketplaceProductTools
                productId={id}
                productTitle={form.title || state.data.product.title}
                category={form.category}
              />
            )}
        </AssetEditorShell>
      </DataState>
      {discard && (
        <Confirm
          title="Discard Product Changes?"
          body="Unsaved edits will revert to your last saved draft. Uploaded release files and saved changes won't be affected."
          confirmLabel="Discard Changes"
          onClose={() => setDiscard(false)}
          onConfirm={async () => {
            if (id === "new") setForm(withStoreDefaults(blankProduct(), shop));
            setDirty(false);
            setFormReset(value => value + 1);
            setDiscard(false);
          }}
        />
      )}
      {confirm && (
        <Confirm
          title={
            confirm === "publish"
              ? "Publish Product?"
              : confirm === "abandon"
                ? "Abandon This Preorder?"
                : confirm === "delete"
                  ? "Delete Product?"
                  : "Delist Product?"
          }
          body={
            confirm === "publish"
              ? `${!liveRelease && draftRelease && form.releaseState !== "preorder" ? `Release v${draftRelease.version} is published with it. ` : ""}${
                  !paid
                    ? "Automated checks must pass. Free products need no payout setup."
                    : shop?.allowance?.fullAccess
                      ? "Automated checks must pass. Your full access includes paid releases."
                      : "Automated checks must pass. Paid releases use the applicable annual allowance."
                }`
              : confirm === "delete"
                ? "This removes the product and its releases for good. This can't be undone."
                : "New purchases and free claims will stop. Existing buyers keep their access, and uncharged preorders will be canceled."
          }
          confirmLabel={
            confirm === "publish"
              ? "Publish Product"
              : confirm === "abandon"
                ? "Abandon Preorder"
                : confirm === "delete"
                  ? deleteAssociatedFiles
                    ? "Delete Product & Files"
                    : "Delete Product (Keep Files)"
                  : "Delist Product"
          }
          onClose={() => setConfirm(undefined)}
          onConfirm={async () => {
            let navigated = false;
            if (confirm === "publish") setPublishingProduct(true);
            try {
              if (confirm === "delete") {
                await market.productAction(id, "delete", { deleteFiles: deleteAssociatedFiles });
                toast?.(
                  deleteAssociatedFiles
                    ? "Product and associated files deleted."
                    : "Product deleted. Files kept in My Files."
                );
                setConfirm(undefined);
                navigated = true;
                navigate("/workspace/store", { replace: true });
                return;
              }
              let targetId = id;
              if (confirm === "publish" && (id === "new" || dirty)) {
                targetId = await ensureSaved();
              }
              // The first package publishes as its release, then the product goes live.
              if (
                confirm === "publish" &&
                !liveRelease &&
                draftRelease?.state === "draft" &&
                releasedFirst.current !== draftRelease.id &&
                form.releaseState !== "preorder" &&
                draftFiles.some(file => fileReady(file))
              ) {
                await market.publishRelease(draftRelease.id, false, draftRelease.revision ?? 0);
                releasedFirst.current = draftRelease.id;
                // The release is live now, even if the product publish below fails.
                await latestState.current.refresh();
              }
              await market.productAction(targetId, confirm);
              if (confirm === "publish") {
                toast?.(published ? "Product Changes Published" : "Product Published");
                setConfirm(undefined);
                navigated = true;
                navigate(`/marketplace/products/${targetId}`, shareOnLaunch(targetId));
                return;
              }
              toast?.(confirm === "abandon" ? "Preorder Abandoned." : "Product Delisted.");
            } catch (cause) {
              // Paid products open Selling Requirements; the product stays as saved.
              if (confirm === "publish" && sellingRequirementsOf(cause)) {
                setConfirm(undefined);
                setSellingOpen("publish");
                return;
              }
              throw cause;
            } finally {
              if (confirm === "publish" && !navigated) setPublishingProduct(false);
              if (!navigated) await latestState.current.refresh();
            }
          }}
        >
          {confirm === "delete" && (
            <fieldset className="stack-sm" style={{ border: "1px solid var(--line)", borderRadius: 0, padding: "12px 14px", margin: "4px 0 8px" }}>
              <legend style={{ fontWeight: 600, fontSize: 14, padding: "0 4px" }}>
                Do you want to delete the associated files as well?
              </legend>
              <label style={{ display: "flex", alignItems: "flex-start", gap: 8, cursor: "pointer" }}>
                <input
                  type="radio"
                  name="delete-product-files"
                  checked={deleteAssociatedFiles}
                  onChange={() => setDeleteAssociatedFiles(true)}
                />
                <span>
                  <strong>Yes:</strong> Permanently delete uploaded files too.
                </span>
              </label>
              <label style={{ display: "flex", alignItems: "flex-start", gap: 8, cursor: "pointer" }}>
                <input
                  type="radio"
                  name="delete-product-files"
                  checked={!deleteAssociatedFiles}
                  onChange={() => setDeleteAssociatedFiles(false)}
                />
                <span>
                  <strong>No:</strong> Keep uploaded files in My Files.
                </span>
              </label>
            </fieldset>
          )}
        </Confirm>
      )}
      {sellingOpen && (
        <SellingRequirements
          scope="marketplace"
          close={() => setSellingOpen(false)}
          resume={async () => {
            if (sellingOpen === "setup") {
              await readiness.refresh();
              return;
            }
            setPublishingProduct(true);
            let navigated = false;
            try {
              const targetId = id === "new" || dirty ? await ensureSaved() : id;
              await market.productAction(targetId, "publish");
              toast?.(published ? "Product Changes Published" : "Product Published");
              navigated = true;
              navigate(`/marketplace/products/${targetId}`, shareOnLaunch(targetId));
            } finally {
              if (!navigated) setPublishingProduct(false);
            }
          }}
        />
      )}
      <PublishingOverlay
        active={publishingProduct}
        label={published ? "Publishing changes…" : "Publishing product…"}
      />
    </div>
  );
}
/** The first deliverable, uploaded from the product form. It saves the draft first when
 * needed, then attaches the file to a v1.0.0 draft release that publishes with the product.
 * Later versions are managed in Releases. */
function FirstPackage({
  detail,
  category,
  platform,
  productState,
  ensureSaved,
  onChanged,
  openReleases
}: {
  detail?: Awaited<ReturnType<typeof market.product>>;
  category: MarketProductInput["category"];
  platform: string;
  productState: "finished" | "early-access";
  ensureSaved: () => Promise<string>;
  onChanged: () => Promise<unknown>;
  openReleases: () => void;
}) {
  const openPicker = useUploadPicker(),
    task = useTask();
  const [agent, setAgent] = useState<CodingAgent | "">(""),
    [windows, setWindows] = useState<WindowsVersion[]>([]);
  const releases = detail?.releases || [];
  const live = releases.find(release => release.state === "published");
  const draft = releases.find(release => release.state === "draft");
  const files = (detail?.files || []).filter(
    file => file.releaseId === draft?.id && file.purpose === "full"
  );
  const coding = category === CODING_ASSISTANT_CATEGORY;
  const uploadDisabled =
    task.pending || detail?.uploadAvailable === false || (coding && !agent);
  const pickerConfig = () => ({
    destination: "Deliverable Package · v1.0.0",
    accept: RELEASE_FILE_TYPES,
    hint: "Attached to version 1.0.0, which publishes with the product.",
    choose: (selectedFiles: File[]) =>
      selectUploadFiles(task.run, async () => {
        const productId = await ensureSaved();
        const release =
          draft ||
          (await market.saveRelease(productId, {
            version: "1.0.0",
            revision: 0,
            productState,
            majorVersion: "1",
            changelog: "Initial release.",
            availableAt: null,
            files: [],
            demoFiles: []
          }));
        await uploadFiles(selectedFiles, file =>
          market.upload(
            productId,
            release.id,
            file,
            platform,
            "full",
            undefined,
            coding ? { ...(agent ? { agent } : {}), windows } : undefined
          )
        );
        await onChanged();
      })
  });
  return (
    <div className="market-first-package">
      <h3>Deliverable Package {live ? `(v${live.version})` : "(v1.0.0)"}</h3>
      {live ? (
        <p className="small muted">
          v{live.version} is live.{" "}
          <button className="text-link" type="button" onClick={openReleases}>
            Upload a new version in Releases
          </button>
        </p>
      ) : (
        <>
          <p className="small muted">
            {coding
              ? "Choose the coding agent for each file, then drag and drop or upload your package. Up to 5 GB per release."
              : "The ZIP or download buyers receive. Up to 5 GB per release."}
          </p>
          {coding && (
            <>
              <Field label="Coding Agent" required>
                <select
                  value={agent}
                  onChange={e => setAgent(e.target.value as CodingAgent | "")}
                >
                  <option value="">Choose an Agent</option>
                  {CODING_AGENTS.map(item => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </Field>
              <fieldset className="commerce-windows-choice">
                <legend>Supported Windows Versions</legend>
                {WINDOWS_VERSIONS.map(item => (
                  <label className="checkbox-label" key={item.value}>
                    <input
                      type="checkbox"
                      checked={windows.includes(item.value)}
                      onChange={e =>
                        setWindows(current =>
                          e.target.checked
                            ? [...current, item.value]
                            : current.filter(value => value !== item.value)
                        )
                      }
                    />
                    {item.label}
                  </label>
                ))}
              </fieldset>
            </>
          )}
          <UploadDropZone
            disabled={uploadDisabled}
            label="Upload Package"
            dropLabel="Drag & drop package files here, or"
            onBrowse={() => openPicker(pickerConfig())}
            onDropFiles={droppedFiles =>
              openPicker({ ...pickerConfig(), initialFiles: droppedFiles })
            }
          />
          {coding && !agent && (
            <p className="small muted">Choose a coding agent above before uploading a package.</p>
          )}
          {detail?.uploadAvailable === false && (
            <p className="small muted">Uploads are unavailable right now. Try again shortly.</p>
          )}
          {files.map(file => (
            <div className="market-first-package-file" key={file.id}>
              <div className="market-first-package-file-row">
                <span>
                  {file.name} · {marketFileSize(file.size)} ·{" "}
                  {file.agent && <>{marketLabel(file.agent)} · </>}
                  {file.windows?.map(version => (
                    <span key={version}>{marketLabel(version)} · </span>
                  ))}
                  {fileInspectionLabel(file)}
                </span>
                {draft && detail?.product && (
                  <button
                    type="button"
                    className="text-link"
                    disabled={task.pending}
                    onClick={() =>
                      void task.run(async () => {
                        await market.saveRelease(
                          detail.product.id,
                          {
                            version: draft.version,
                            revision: draft.revision ?? 0,
                            majorVersion: draft.majorVersion,
                            changelog: draft.changelog,
                            availableAt: draft.availableAt,
                            files: draft.files.filter(fileId => fileId !== file.id),
                            demoFiles: draft.demoFiles.filter(fileId => fileId !== file.id)
                          },
                          draft.id
                        );
                        await market.removeFile(file.id);
                        await onChanged();
                      })
                    }
                  >
                    Remove
                  </button>
                )}
              </div>
              {fileReady(file) && isZipPackage(file) && (
                <PackagePreviewToggle
                  fileId={file.id}
                  enabled={file.packagePreview === true}
                  label="Show files & README in Package X-Ray before download"
                  onChanged={() => void onChanged()}
                />
              )}
            </div>
          ))}
          <ErrorBox error={task.error} />
        </>
      )}
    </div>
  );
}
