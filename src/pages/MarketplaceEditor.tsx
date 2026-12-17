import { ArrowLeft } from "@/components/icons";
import "./foundry-creator.css";
import { Link } from "../components/ApplicationNavigation";
import { AssetEditorShell } from "../components/AssetActionRail";
import { DataState } from "../components/ExpansionUI";
import { ErrorBox, PageHead } from "../components/ui";
import { ReleaseManager } from "./MarketplaceReleaseManager";
import { ListingStagePanel } from "./marketplace-editor/ListingStagePanel";
import { PricingPoliciesSection } from "./marketplace-editor/PricingPoliciesSection";
import { ProductBasicsSection } from "./marketplace-editor/ProductBasicsSection";
import { ProductDetailsSection } from "./marketplace-editor/ProductDetailsSection";
import { ProductEditorDialogs } from "./marketplace-editor/ProductEditorDialogs";
import { ProductEditorRail } from "./marketplace-editor/ProductEditorRail";
import { useMarketplaceEditor } from "./marketplace-editor/useMarketplaceEditor";

export function MarketplaceEditor() {
  const editor = useMarketplaceEditor();
  const { id, state, account, shop, form, published, editorStage } = editor;

  const productRail = (
    <ProductEditorRail
      id={id}
      form={form}
      productDetail={state.data}
      published={published}
      paid={editor.paid}
      dirty={editor.dirty}
      liveRelease={editor.liveRelease}
      draftRelease={editor.draftRelease}
      publishChecks={editor.publishChecks}
      missing={editor.missing}
      taskPending={editor.task.pending}
      publishingProduct={editor.publishingProduct}
      releasePending={editor.releasePending}
      onPublishClick={() => editor.setConfirm("publish")}
      onSaveDraftClick={editor.handleSaveDraftClick}
      onDiscardClick={() => editor.setDiscard(true)}
      onDelistClick={() => editor.setConfirm("delist")}
      onAbandonClick={() => editor.setConfirm("abandon")}
      onDeleteClick={() => {
        editor.setDeleteAssociatedFiles(true);
        editor.setConfirm("delete");
      }}
      onEditCategory={() => {
        if (editorStage !== "product") editor.selectStage("product");
        requestAnimationFrame(() => {
          const select = document.getElementById("market-product-category");
          if (select instanceof HTMLElement) {
            select.scrollIntoView({ block: "center", behavior: "smooth" });
            select.focus();
          }
        });
      }}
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
        hasData={editor.editorReady}
        error={state.error || account.error}
        retry={() => {
          void state.refresh();
          void account.refresh();
        }}
      >
        <AssetEditorShell rail={productRail}>
          {!shop && (
            <p className="info-box">
              A default storefront will be created automatically under your profile handle when you
              save or publish your first product.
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
                  onClick={() => editor.selectStage(key)}
                >
                  {label}
                </button>
              ))}
            </nav>
          )}
          <form
            ref={editor.formElement}
            className="market-form market-product-sections"
            id="market-product-form"
            hidden={editorStage !== "product"}
            onSubmit={e => {
              e.preventDefault();
              void editor.task.run(editor.saveDraft, "Product Saved");
            }}
          >
            <ProductBasicsSection
              form={form}
              shop={shop}
              detail={state.data}
              galleryUploadKey={editor.galleryUploadKey}
              interactivePreviewsEnabled={
                shop?.permission === "manager"
                  ? true
                  : Boolean(editor.promotionMembership.data?.features["interactive-previews"])
              }
              onChange={editor.change}
              ensureSaved={editor.ensureSaved}
              onPackageChanged={editor.refreshLatestState}
              openReleases={() => editor.selectStage("releases")}
            />
            <PricingPoliciesSection
              form={form}
              shop={shop}
              paid={editor.paid}
              readiness={editor.readiness}
              sellItems={editor.sellItems}
              usingStoreDefaults={editor.usingStoreDefaults}
              editTerms={editor.editTerms}
              setEditTerms={editor.setEditTerms}
              termsValid={editor.termsValid}
              termsConfirmed={editor.termsConfirmed}
              setTermsConfirmed={editor.setTermsConfirmed}
              licenseTemplates={editor.licenseTemplates}
              refundPolicies={editor.refundPolicies}
              taxCodes={account.data?.taxCodes}
              policyChoicesError={editor.policyChoices.error}
              policyChoicesLoading={editor.policyChoices.loading}
              licensePolicyPage={
                editor.policyChoices.data?.policyPages?.licenses ||
                account.data?.policyPages?.licenses
              }
              refundPolicyPage={
                editor.policyChoices.data?.policyPages?.refunds ||
                account.data?.policyPages?.refunds
              }
              sellerTerms={editor.sellerTerms}
              onChange={editor.change}
              onSetPricing={editor.setPricing}
              onOpenSetup={() => editor.setSellingOpen("setup")}
              onPolicyPage={(collection, page) => {
                editor.setPolicyCollection(collection);
                editor.setPolicyPage(page);
              }}
            />
            <ProductDetailsSection
              id={id}
              form={form}
              paid={editor.paid}
              minDescriptionLength={editor.minDescriptionLength}
              hasReleaseFiles={editor.hasReleaseFiles}
              canPromoteStorefront={Boolean(
                editor.promotionMembership.data?.features["storefront-promotions"]
              )}
              portfolioItems={editor.portfolioItems}
              bundleProducts={editor.all.data}
              bundleLoading={editor.all.loading}
              bundleError={editor.all.error}
              onBundlePage={editor.setBundlePage}
              productDetail={state.data}
              onRateGame={editor.handleRateGame}
              onChange={editor.change}
            />
            {editor.saveNotice && <p role="status">{editor.saveNotice}</p>}
            <ErrorBox error={editor.task.error} />
            {editor.paid && !editor.sellReady && (
              <p className="small muted">
                Complete the{" "}
                <button
                  className="text-link"
                  type="button"
                  onClick={() => editor.showSection("market-section-pricing")}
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
                onPendingChange={editor.setReleasePending}
                onSaved={() => state.refresh()}
              />
            </div>
          )}
          <ListingStagePanel
            id={id}
            editorStage={editorStage}
            published={published}
            form={form}
            productDetail={state.data}
            date={editor.date}
            setDate={editor.setDate}
            reason={editor.reason}
            setReason={editor.setReason}
            taskPending={editor.task.pending}
            onAnnounceDelay={editor.handleAnnounceDelay}
          />
        </AssetEditorShell>
      </DataState>
      <ProductEditorDialogs
        form={form}
        shop={shop}
        paid={editor.paid}
        published={published}
        liveRelease={editor.liveRelease}
        draftRelease={editor.draftRelease}
        discard={editor.discard}
        setDiscard={editor.setDiscard}
        onDiscardConfirm={editor.handleDiscardConfirm}
        confirm={editor.confirm}
        setConfirm={editor.setConfirm}
        deleteAssociatedFiles={editor.deleteAssociatedFiles}
        setDeleteAssociatedFiles={editor.setDeleteAssociatedFiles}
        onConfirmAction={editor.handleConfirmAction}
        sellingOpen={editor.sellingOpen}
        setSellingOpen={editor.setSellingOpen}
        onSellingResume={editor.handleSellingResume}
        publishingProduct={editor.publishingProduct}
      />
    </div>
  );
}
