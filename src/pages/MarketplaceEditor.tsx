import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useExpansion } from "../app/expansion";
import { trackWorkflow } from "../app/siteActivity";
import { useApp, usePerson, useTask } from "../app/state";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { DataState } from "../components/ExpansionUI";
import { MarketplacePreviewEditor } from "../components/MarketplacePreviewEditor";
import { marketLabel } from "../components/MarketplaceUI";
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
import { Confirm, Empty, ErrorBox, Field, PageHead } from "../components/ui";
import {
  MARKET_CATEGORIES,
  type LicenseKind,
  type MarketProductInput,
  type PublicMarketStore
} from "../domain/marketplace";
import { marketplaceServices as market } from "../services/marketplace";
import { ReleaseManager } from "./MarketplaceReleaseManager";
import { TeamTierEditor } from "../components/TeamLicense";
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
  deliverables: "",
  compatibility: "",
  platforms: [],
  previews: [],
  documentationUrl: "",
  dependencies: [],
  aiDisclosure: "",
  rightsConfirmed: false,
  ecosystem: "standalone",
  releaseDate: null,
  bundleProductIds: [],
  freePlay: "members",
  demoPlay: "anonymous"
});
/** The license templates the server accepts for each category. The first is the standard
 * personal license a free product starts with. */
function categoryLicenses(category: MarketProductInput["category"]): LicenseKind[] {
  if (category === "small-games") return ["game-personal"];
  if (category === "game-assets") return ["asset-personal", "asset-commercial"];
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
const AI_DISCLOSURES = [
  ["No AI Used", "No AI tools were used to create this product."],
  [
    "AI-Assisted",
    "AI tools assisted with parts of this product. I reviewed, edited and tested everything included."
  ],
  [
    "AI-Generated",
    "Significant parts of this product were generated with AI tools. I reviewed and tested the generated work before including it."
  ]
] as const;
const TERMS_FIELDS = ["licenses", "refundPolicyId", "updatePolicy", "pricing"] as const;

export function MarketplaceEditor() {
  const [discard, setDiscard] = useState(false),
    [formReset, setFormReset] = useState(0),
    [releasePending, setReleasePending] = useState(false);
  const { data: core } = useApp();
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
    [confirm, setConfirm] = useState<"publish" | "delist" | "abandon">(),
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
      label: "Rights and AI Disclosure Confirmed",
      complete: form.rightsConfirmed && !!form.aiDisclosure.trim()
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
        deliverables: p.deliverables,
        compatibility: p.compatibility,
        platforms: p.platforms,
        previews: p.previews.map(({ media: _media, ...preview }) => preview),
        documentationUrl: p.documentationUrl,
        dependencies: p.dependencies,
        aiDisclosure: p.aiDisclosure,
        rightsConfirmed: p.rightsConfirmed,
        ecosystem: p.ecosystem,
        taxCode: p.taxCode || "",
        freePlay: p.freePlay,
        demoPlay: p.demoPlay,
        releaseDate: p.releaseDate,
        bundleProductIds: p.bundleProductIds,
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
  const productStages = [
    ["details", "Product Details"],
    ["previews", "Previews"],
    ["dependencies", "Dependencies"],
    ["pricing", "Price & Licenses"],
    ["listing", "Listing Status"],
    ["releases", "Releases & Files"]
  ] as const;
  const editorStage = productStages.some(([key]) => key === params.get("stage"))
    ? params.get("stage")!
    : "details";
  const observedEditorStage = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (observedEditorStage.current === editorStage) return;
    trackWorkflow(
      "marketplace-publish",
      editorStage,
      observedEditorStage.current === undefined ? "enter" : "step"
    );
    observedEditorStage.current = editorStage;
  }, [editorStage]);
  const selectStage = (stage: string) => {
    const next = new URLSearchParams(params);
    next.set("stage", stage);
    setParams(next);
  };
  const change = (value: Partial<MarketProductInput>) => {
    editRevision.current++;
    setSaveNotice("");
    // Changed terms need a fresh confirmation before a paid listing can publish.
    if (TERMS_FIELDS.some(key => key in value)) setTermsConfirmed(false);
    setForm(current => ({ ...current, ...value }));
    setDirty(true);
  };
  return (
    <div className="commerce-product-editor">
      <PageHead
        variant="operational"
        title={id === "new" ? "Create Product" : "Edit Product"}
        body={state.data?.product.title}
        actions={
          <>
            {id !== "new" && (
              <Link className="button subtle" to={`/workspace/marketplace/products/${id}/preview`}>
                Preview Listing
              </Link>
            )}
            {/* The releases stage has its own Save Draft Release action. */}
            {editorStage !== "releases" && (
              <button
                className="button"
                type="submit"
                form="market-product-form"
                disabled={task.pending || releasePending || !shop}
              >
                {"Save Changes"}
              </button>
            )}
          </>
        }
      />
      <DataState
        loading={state.loading || account.loading}
        hasData={account.data !== undefined && (id === "new" || state.data !== undefined)}
        error={state.error || account.error}
        retry={() => {
          void state.refresh();
          void account.refresh();
        }}
      >
        {!shop ? (
          <Empty
            title="Create a Storefront First"
            body="A storefront holds your catalog, collaborators and support details."
            action={
              <Link className="button" to="/marketplace/sell">
                Start Selling
              </Link>
            }
          />
        ) : (
          <div className="commerce-editor-layout">
            <aside>
              <nav className="commerce-editor-navigation" aria-label="Product Editor Steps">
                {productStages.map(([key, label], index) => (
                  <button
                    key={key}
                    type="button"
                    aria-current={editorStage === key ? "step" : undefined}
                    onClick={() => selectStage(key)}
                  >
                    <span>{index + 1}</span>
                    {label}
                  </button>
                ))}
              </nav>
            </aside>
            <div className="commerce-editor-main">
              <form
                className="market-form"
                id="market-product-form"
                hidden={editorStage === "releases"}
                onSubmit={e => {
                  e.preventDefault();
                  void task.run(async () => {
                    const submittedRevision = editRevision.current;
                    const p = await market.saveProduct(
                      shop.id,
                      form,
                      id === "new" ? undefined : id
                    );
                    acknowledgedRevision.current = { id: p.id, revision: p.revision };
                    const changedDuringSave = editRevision.current !== submittedRevision;
                    setDirty(changedDuringSave);
                    setForm(current => ({ ...current, revision: p.revision }));
                    setSaveNotice(
                      changedDuringSave ? "Draft saved. New changes are ready to save." : "Saved."
                    );
                    galleryUpload.current.savedId = p.id;
                    if (id === "new")
                      navigate(`/workspace/marketplace/products/${p.id}`, {
                        replace: true
                      });
                    else if (!changedDuringSave) await state.refresh();
                  });
                }}
              >
                {editorStage === productStages[0][0] && (
                  <>
                    <h2>Product Details</h2>
                    <div className="form-grid">
                      <Field label="Category">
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
                    <Field label="Product Title" required>
                      <input
                        value={form.title}
                        required
                        maxLength={120}
                        onChange={e => change({ title: e.target.value })}
                      />
                    </Field>
                    <Field label="Short Description">
                      <input
                        value={form.summary}
                        maxLength={280}
                        onChange={e => change({ summary: e.target.value })}
                      />
                    </Field>
                    <Field label="Description">
                      <textarea
                        value={form.description}
                        rows={6}
                        maxLength={15000}
                        onChange={e => change({ description: e.target.value })}
                      />
                    </Field>
                    <Field label="Deliverables">
                      <textarea
                        value={form.deliverables}
                        maxLength={5000}
                        onChange={e => change({ deliverables: e.target.value })}
                      />
                    </Field>
                    <Field label="Compatibility & Requirements">
                      <textarea
                        value={form.compatibility}
                        maxLength={4000}
                        onChange={e => change({ compatibility: e.target.value })}
                      />
                    </Field>
                    <div className="form-grid">
                      <Field label="Related Portfolio Work">
                        <select
                          value={form.portfolioId || ""}
                          onChange={e => change({ portfolioId: e.target.value || undefined })}
                        >
                          <option value="">No Portfolio Entry Linked</option>
                          {core.profiles
                            .find(p => p.id === shop.ownerId)
                            ?.portfolio.map(w => (
                              <option value={w.id} key={w.id}>
                                {w.title}
                              </option>
                            ))}
                        </select>
                      </Field>
                    </div>
                    <Field label="Platforms">
                      <input
                        value={form.platforms.join(", ")}
                        placeholder="Windows, macOS, Linux, Browser"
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
                    {form.releaseState === "preorder" && (
                      <Field label="Announced Release Date">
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
                    {/* Rights and AI disclosure sit with the details so a free product needs
                        only Details, Previews and Releases before it publishes. */}
                    <Field label="AI Involvement">
                      <div className="market-ai-presets" role="group" aria-label="AI Involvement Presets">
                        {AI_DISCLOSURES.map(([label, text]) => (
                          <button
                            key={label}
                            type="button"
                            className="button subtle small"
                            aria-pressed={form.aiDisclosure === text}
                            onClick={() => change({ aiDisclosure: text })}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <textarea
                        value={form.aiDisclosure}
                        maxLength={4000}
                        aria-label="AI Involvement Details"
                        placeholder="What AI contributed and what you reviewed, changed or created yourself. State if none was used."
                        onChange={e => change({ aiDisclosure: e.target.value })}
                      />
                    </Field>
                    <label className="checkbox-label market-consent">
                      <input
                        type="checkbox"
                        checked={form.rightsConfirmed}
                        onChange={e => change({ rightsConfirmed: e.target.checked })}
                      />
                      I Have the Distribution Rights and Have Included Required Upstream Licenses
                      and Notices
                    </label>
                  </>
                )}
                {editorStage === productStages[1][0] && (
                  <>
                    <h3>Product Previews</h3>
                    <MarketplacePreviewEditor
                      value={form.previews}
                      onChange={previews => change({ previews })}
                      destinationKey={galleryUpload.current.key}
                    />
                  </>
                )}
                {editorStage === productStages[2][0] && (
                  <>
                    <div className="form-grid">
                      <Field label="Ecosystem">
                        <select
                          value={form.ecosystem}
                          onChange={e =>
                            change({
                              ecosystem: e.target.value as MarketProductInput["ecosystem"]
                            })
                          }
                        >
                          <option value="standalone">Standalone Product</option>
                          <option value="independent">Independent Ecosystem</option>
                          <option value="open-source">Open-Source Ecosystem</option>
                          <option value="corporate">
                            Major Corporate Plugin Ecosystem · Outside Launch Scope
                          </option>
                        </select>
                      </Field>
                      <Field label="Documentation URL">
                        <input
                          type="url"
                          value={form.documentationUrl}
                          onChange={e => change({ documentationUrl: e.target.value })}
                        />
                      </Field>
                    </div>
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
                            change({
                              dependencies: form.dependencies.filter((_, n) => n !== i)
                            })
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
                  </>
                )}
                {editorStage === productStages[3][0] && (
                  <>
                    <h3>Price & Licenses</h3>
                    {paid && (
                      <ReadyToSellChecklist
                        scope="marketplace"
                        readiness={readiness}
                        items={sellItems}
                        onSetup={() => setSellingOpen("setup")}
                      />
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
                    <Field label="Pricing">
                      <select
                        value={form.pricing}
                        onChange={e => {
                          const pricing = e.target.value as MarketProductInput["pricing"];
                          change({
                            pricing,
                            ...(pricing === "free"
                              ? {
                                  licenses: form.licenses.map(l => ({
                                    ...l,
                                    price: 0,
                                    minimum: 0
                                  }))
                                }
                              : {})
                          });
                        }}
                      >
                        <option value="free">Free</option>
                        <option value="fixed">Fixed Price</option>
                        <option value="pay-what-you-want">Pay What You Want</option>
                      </select>
                    </Field>
                    {!paid && (
                      <p className="small muted">
                        Free products need no payout setup, refund policy or update terms. To
                        sell, choose Fixed Price or Pay What You Want and complete the Ready to
                        Sell checklist.
                      </p>
                    )}
                    <ErrorBox error={policyChoices.error} />
                    {(policyChoices.data?.policyPages?.licenses ||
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
                    {form.licenses.map((l, i) => (
                      <section className="market-license-editor" key={l.id}>
                        <div className="form-grid">
                          <Field label="License Template">
                            <select
                              value={
                                l.kind === "upstream"
                                  ? "upstream"
                                  : `${l.kind}@${l.templateVersion || "1.0"}`
                              }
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
                          {form.pricing !== "free" && (
                            <Field
                              label={
                                form.pricing === "fixed" ? "Price (USD)" : "Suggested Price (USD)"
                              }
                            >
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                value={l.price / 100}
                                onChange={e =>
                                  change({
                                    licenses: form.licenses.map((v, n) =>
                                      n === i
                                        ? {
                                            ...v,
                                            price: Math.round(Number(e.target.value) * 100)
                                          }
                                        : v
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
                                      n === i
                                        ? {
                                            ...v,
                                            minimum: Math.round(Number(e.target.value) * 100)
                                          }
                                        : v
                                    )
                                  })
                                }
                              />
                            </Field>
                          )}
                        </div>
                        {l.kind === "upstream" && (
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
                        {form.licenses.length > 1 && (
                          <button
                            className="text-link"
                            type="button"
                            onClick={() =>
                              change({
                                licenses: form.licenses.filter((_, n) => n !== i)
                              })
                            }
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
                      </section>
                    ))}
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
                    {paid && usingStoreDefaults && !editTerms && (
                      <p className="market-store-defaults">
                        <span>
                          Using your store defaults:{" "}
                          {refundPolicies.find(r => r.id === form.refundPolicyId)?.title ||
                            "Refund Policy"}{" "}
                          · {marketLabel(form.updatePolicy.kind)}
                        </span>
                        <button className="text-link" type="button" onClick={() => setEditTerms(true)}>
                          Change
                        </button>
                      </p>
                    )}
                    {paid && (!usingStoreDefaults || editTerms) && (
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
                                updatePolicy: {
                                  ...form.updatePolicy,
                                  majorVersion: e.target.value
                                }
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
                    <details>
                      <summary>Selected Refund Policy</summary>
                      <p>{refundPolicies.find(r => r.id === form.refundPolicyId)?.text}</p>
                    </details>
                      </>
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
                  </>
                )}
                {editorStage === productStages[4][0] && (
                  <>
                    <fieldset>
                      <legend>Same-Storefront Bundle</legend>
                      <UsageWarnings metric="products" />
                      {!promotionMembership.data?.features["storefront-promotions"] && (
                        <p>
                          Create and edit product bundles with Pro. Published bundles and buyer
                          rights are preserved. <UpgradeLink feature="storefront-promotions" />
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
                              disabled={
                                !promotionMembership.data?.features["storefront-promotions"]
                              }
                              checked={form.bundleProductIds.includes(p.id)}
                              onChange={e =>
                                change({
                                  bundleProductIds: e.target.checked
                                    ? [...form.bundleProductIds, p.id]
                                    : form.bundleProductIds.filter(v => v !== p.id)
                                })
                              }
                            />
                            {p.title}
                          </label>
                        ))}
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
                    <div className="form-grid">
                      <Field label="Free Browser Play">
                        <select
                          value={form.freePlay}
                          onChange={e =>
                            change({
                              freePlay: e.target.value as "anonymous" | "members"
                            })
                          }
                        >
                          <option value="members">Sign-In Required</option>
                          <option value="anonymous">Anyone Can Play</option>
                        </select>
                      </Field>
                      <Field label="Playable Demo Access">
                        <select
                          value={form.demoPlay}
                          onChange={e =>
                            change({
                              demoPlay: e.target.value as "anonymous" | "members"
                            })
                          }
                        >
                          <option value="anonymous">Anyone Can Play</option>
                          <option value="members">Sign-In Required</option>
                        </select>
                      </Field>
                    </div>
                  </>
                )}
                {saveNotice && <p role="status">{saveNotice}</p>}
                <ErrorBox error={task.error} />
                <div className="commerce-editor-footer">
                  <span className="small muted" role="status">
                    {dirty
                      ? "Unsaved Changes"
                      : id === "new"
                        ? "Product Draft Not Saved"
                        : "Saved Product Details"}
                  </span>
                  <button
                    className="button subtle"
                    type="button"
                    disabled={!dirty || task.pending}
                    onClick={() => setDiscard(true)}
                  >
                    Discard Changes
                  </button>
                  <button className="button" disabled={task.pending}>
                    {id === "new" ? (
                      "Create Product Draft"
                    ) : (
                      "Save Changes"
                    )}
                  </button>
                  {id !== "new" && (
                    <button
                      className="button subtle"
                      type="button"
                      disabled={task.pending || dirty || !sellReady}
                      onClick={() => setConfirm("publish")}
                    >
                      Publish Product
                    </button>
                  )}
                </div>
                {id !== "new" && !sellReady && (
                  <p className="small muted">
                    Complete the Ready to Sell checklist in{" "}
                    <button className="text-link" type="button" onClick={() => selectStage("pricing")}>
                      Price & Licenses
                    </button>{" "}
                    to publish this paid product.
                  </p>
                )}
              </form>
              {editorStage === "releases" && !state.data && (
                <Empty
                  icon="products"
                  title="Save Your Product First"
                  body="Create the product draft before adding release files."
                  action={
                    <button className="button" onClick={() => selectStage("details")}>
                      Product Details
                    </button>
                  }
                />
              )}
              {state.data && (
                <div hidden={editorStage !== "releases"}>
                  <ReleaseManager
                    product={state.data.product}
                    detail={state.data}
                    onPendingChange={setReleasePending}
                    onSaved={() => state.refresh()}
                  />
                </div>
              )}{" "}
              {editorStage === "listing" && state.data?.product.state === "published" && (
                <section className="panel">
                  <h2>Listing Status</h2>
                  <Link
                    className="text-link"
                    to={`/workspace/editor/campaigns/new?targetKind=product&targetId=${id}&returnTo=${encodeURIComponent(`/workspace/marketplace/products/${id}`)}`}
                  >
                    Promote Product
                  </Link>
                  <div className="actions">
                    <button className="button subtle" onClick={() => setConfirm("delist")}>
                      Delist Product
                    </button>
                    {state.data.product.releaseState === "preorder" && (
                      <button className="text-link" onClick={() => setConfirm("abandon")}>
                        Abandon Preorder
                      </button>
                    )}
                  </div>
                  {state.data.product.releaseState === "preorder" && (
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
                      <h3>Announce a Release Delay</h3>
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
                  )}
                </section>
              )}
            </div>
          </div>
        )}
      </DataState>
      {discard && (
        <Confirm
          title="Discard Product Changes?"
          body="Unsaved product details will return to the current saved revision. Uploaded release files and saved changes remain."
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
                : "Delist Product?"
          }
          body={
            confirm === "publish"
              ? shop?.allowance?.fullAccess
                ? "Automated checks must pass. Your full access includes paid releases. A usable full build is required for finished and early-access products."
                : "Automated checks must pass. Paid releases use the applicable annual allowance. A usable full build is required for finished and early-access products."
              : "New acquisitions stop. Existing acquired rights remain; uncharged preorder commitments are canceled."
          }
          confirmLabel={
            confirm === "publish"
              ? "Publish Product"
              : confirm === "abandon"
                ? "Abandon Preorder"
                : "Delist Product"
          }
          onClose={() => setConfirm(undefined)}
          onConfirm={async () => {
            try {
              await market.productAction(id, confirm);
            } catch (cause) {
              // Paid products open Selling Requirements; the product stays as saved.
              if (confirm === "publish" && sellingRequirementsOf(cause)) {
                setConfirm(undefined);
                setSellingOpen("publish");
                return;
              }
              throw cause;
            }
            await state.refresh();
          }}
        />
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
            await market.productAction(id, "publish");
            await state.refresh();
          }}
        />
      )}
    </div>
  );
}
