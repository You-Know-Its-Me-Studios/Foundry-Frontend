import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useExpansion } from "../../app/expansion";
import { trackWorkflow } from "../../app/siteActivity";
import { useApp, usePerson, useTask } from "../../app/state";
import { useNavigate } from "../../components/ApplicationNavigation";
import { useMembership, useUpgradeDraft } from "../../components/MembershipTools";
import { readyToSell, useSellingReadiness, type ReadyItem } from "../../components/ReadyToSell";
import { useSellerFeeTerms } from "../../components/SellerNetPreview";
import { sellingRequirementsOf } from "../../components/SellingRequirements";
import { shareState } from "../../components/ShareToAlloyModal";
import { fileReady } from "../../domain/file-inspection";
import type { MarketProductInput } from "../../domain/marketplace";
import { contentRatingApi } from "../../services/content-rating";
import { marketplaceServices as market } from "../../services/marketplace";
import {
  blankProduct,
  computePublishChecks,
  productToFormInput,
  SECTION_FOR_STAGE,
  TERMS_FIELDS,
  withStoreDefaults,
  type ConfirmAction,
  type EditorStage,
  type SellingOpenMode
} from "./helpers";

export function useMarketplaceEditor() {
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
    [confirm, setConfirm] = useState<ConfirmAction>(),
    [deleteAssociatedFiles, setDeleteAssociatedFiles] = useState(true),
    [publishingProduct, setPublishingProduct] = useState(false),
    // "publish" retries the publish after setup; "setup" only refreshes the checklist.
    [sellingOpen, setSellingOpen] = useState<SellingOpenMode>(false),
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
      setForm(productToFormInput(state.data.product));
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
  const editorStage: EditorStage =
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

  const selectStage = (stage: EditorStage) => {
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
  const { minDescriptionLength, publishChecks, missing } = computePublishChecks({
    form,
    paid,
    contentRatingAnswered: !!state.data?.product.contentRating?.answeredAt,
    packageReady,
    sellReady
  });
  const setPricing = (pricing: MarketProductInput["pricing"]) =>
    change({
      pricing,
      ...(pricing === "free"
        ? { licenses: form.licenses.map(l => ({ ...l, price: 0, minimum: 0 })) }
        : {})
    });
  // The store's fee comes with its allowance, which only the store's owner is given.
  const sellerTerms = useSellerFeeTerms(paid && !!shop?.allowance, shop?.allowance?.commissionBps);
  const editorReady = account.data !== undefined && (id === "new" || state.data !== undefined);
  const portfolioItems =
    core.profiles.find(p => p.id === (shop?.ownerId || person.id))?.portfolio || [];

  const handleSaveDraftClick = () => {
    if (editorStage === "product" && formElement.current && !formElement.current.reportValidity())
      return;
    void task.run(saveDraft, "Product Saved");
  };

  const handleDiscardConfirm = async () => {
    if (id === "new") setForm(withStoreDefaults(blankProduct(), shop));
    setDirty(false);
    setFormReset(value => value + 1);
    setDiscard(false);
  };

  const handleConfirmAction = async () => {
    if (!confirm) return;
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
  };

  const handleSellingResume = async () => {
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
  };

  const handleAnnounceDelay = () => {
    void task.run(async () => {
      await market.productAction(id, "delay", {
        date: new Date(date + "T23:59:59Z").toISOString(),
        reason
      });
      await state.refresh();
    });
  };

  const handleRateGame = async (input: Parameters<typeof contentRatingApi.rateProduct>[1]) => {
    await contentRatingApi.rateProduct(state.data!.product.id, input);
    await state.refresh();
  };

  return {
    id,
    state,
    account,
    shop,
    all,
    setBundlePage,
    policyChoices,
    setPolicyCollection,
    setPolicyPage,
    licenseTemplates,
    refundPolicies,
    promotionMembership,
    task,
    form,
    dirty,
    discard,
    setDiscard,
    releasePending,
    setReleasePending,
    confirm,
    setConfirm,
    deleteAssociatedFiles,
    setDeleteAssociatedFiles,
    publishingProduct,
    sellingOpen,
    setSellingOpen,
    termsConfirmed,
    setTermsConfirmed,
    editTerms,
    setEditTerms,
    date,
    setDate,
    reason,
    setReason,
    saveNotice,
    galleryUploadKey: galleryUpload.current.key,
    formElement,
    paid,
    readiness,
    termsValid,
    sellItems,
    sellReady,
    usingStoreDefaults,
    published,
    editorStage,
    liveRelease,
    draftRelease,
    hasReleaseFiles,
    minDescriptionLength,
    publishChecks,
    missing,
    sellerTerms,
    editorReady,
    portfolioItems,
    selectStage,
    showSection,
    change,
    setPricing,
    saveDraft,
    ensureSaved,
    refreshLatestState: () => latestState.current.refresh(),
    handleSaveDraftClick,
    handleDiscardConfirm,
    handleConfirmAction,
    handleSellingResume,
    handleAnnounceDelay,
    handleRateGame
  };
}
