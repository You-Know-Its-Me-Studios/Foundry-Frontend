import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { useEffect, useRef, useState } from "react";
import { useLocation, useParams, useSearchParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ContentRatingSummary } from "../components/RatingBadge";
import { AiDisclosureSummary } from "../components/AiDisclosure";
import { IdentityGate } from "../components/IdentityGate";
import { isRestrictedRating } from "../domain/content-rating";
import {
  ArrowRight,
  ArrowSquareOut,
  BookmarkSimple,
  Check,
  FileText,
  Cube,
  LockSimple,
  Package,
  Plus,
  ShieldCheck
} from "@/components/icons";
import { PageFrame } from "../components/PageFrame";
import { ShareButton } from "../components/ShareButton";
import { Deliverables } from "../components/Deliverables";
import { BrowseReturn } from "../components/BrowseReturn";
import { DataState } from "../components/ExpansionUI";
import { InlineLoader } from "../components/loading/Loaders";
import { Badge, DateLabel, Empty, ErrorBox, Field } from "../components/ui";
import { PageNavigation } from "../components/PageNavigation";
import { RatingStars, StarRatingInput } from "../components/StarRating";
import {
  CodingBadges,
  MarketCapability,
  MarketCheckout,
  MarketRatingSummary,
  marketLabel,
  money
} from "../components/MarketplaceUI";
import { MarketFreeDownload } from "../components/MarketFreeDownload";
import { MarketDemoDownload } from "../components/MarketDemoDownload";
import { clearPendingSave, readPendingSave } from "../domain/pending-library-save";
import { useExpansion } from "../app/expansion";
import { useApp, usePerson, useTask } from "../app/state";
import { marketplaceServices as market } from "../services/marketplace";
import { authenticationPath } from "../domain/application";
import {
  CODING_ASSISTANT_CATEGORY,
  isGameMarketCategory,
  type MarketLicense,
  type MarketProduct,
  type MarketQuote
} from "../domain/marketplace";
import { profilePath } from "../domain/profile-path";
import {
  QuickStart,
  RelatedCourses,
  UsedInProjects,
  VerifiedCreatorBadge,
  usePackagePreviews,
  useProductRelated,
  useProfileProof,
  WhatsInside
} from "../components/MarketTrust";
import { TeamPurchaseChoice } from "../components/TeamLicense";
import { PackageXRay, useProductXRay } from "../components/PackageXRay";
import { PayoutSplitBar, usePublicMarketSplitTerms } from "../components/SellerNetPreview";
import { LightboxImage } from "../components/ImageLightbox";
import { PackageXRayBadge } from "../components/BrandMarks";
import { InteractiveAssetPreview } from "../components/InteractiveAssetPreview";
import { marketProductResource } from "../app/pageResources";
import { ShareToAlloyAfterPublish } from "../components/ShareToAlloyModal";

const informationTabs = [
  ["overview", "Overview"],
  ["deliverables", "Deliverables"],
  ["releases", "Releases"],
  ["reviews", "Reviews"]
] as const;

function licensePrice(product: MarketProduct, item: MarketLicense) {
  if (product.pricing === "free") return "Free";
  if (product.pricing === "pay-what-you-want")
    return item.minimum ? `${money(item.minimum)} Minimum` : "Pay What You Want";
  return money(item.price);
}

export function MarketplaceProduct({ preview = false }: { preview?: boolean }) {
  const { id = "" } = useParams(),
    person = usePerson(),
    navigate = useNavigate(),
    location = useLocation(),
    task = useTask(),
    { account } = useApp();
  useProductRelated(id, { enabled: !!id && !preview });
  usePackagePreviews(id, { enabled: !!id && !preview });
  const xray = useProductXRay(id, { enabled: !!id && !preview });
  const [params, setParams] = useSearchParams(),
    page = Math.max(1, Number(params.get("page")) || 1),
    collection = params.get("collection") || undefined;
  const requestedTab =
    params.get("tab") || (location.hash.startsWith("#review-") ? "reviews" : collection);
  const tab = informationTabs.some(([key]) => key === requestedTab) ? requestedTab : "overview";
  const productResource = marketProductResource(id, person?.id, preview, collection, page);
  const state = useExpansion(productResource.key, productResource.load);
  const d = state.data,
    p = d?.product;
  const ownerProof = useProfileProof(p?.ownerId || "", { enabled: !!p?.ownerId });
  const [teamProject, setTeamProject] = useState<string | null>(null);
  const [licenseChoice, setLicenseChoice] = useState<string>();
  const [amount, setAmount] = useState(""),
    [rating, setRating] = useState(0),
    [review, setReview] = useState("");
  const [selectedPreview, setSelectedPreview] = useState(0),
    [failedPreview, setFailedPreview] = useState(false),
    [previewAttempt, setPreviewAttempt] = useState(0);
  const [quote, setQuote] = useState<MarketQuote>();
  const [authPrompt, setAuthPrompt] = useState<string | null>(null);
  const initializedProduct = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (p && initializedProduct.current !== p.id) {
      initializedProduct.current = p.id;
      setLicenseChoice(undefined);
      setTeamProject(null);
      setAmount(String((p.licenses[0]?.price || 0) / 100));
      setSelectedPreview(0);
      setFailedPreview(false);
    }
  }, [p]);
  useEffect(() => {
    setQuote(undefined);
  }, [person?.id, id]);
  // Someone who downloaded without an account and then signed up gets the product added to their
  // library through the normal free claim, once their account is eligible (verified email).
  const savingFor = useRef<string | undefined>(undefined),
    [saved, setSaved] = useState(false);
  const pendingSave = person && p ? readPendingSave(p.id) : null;
  useEffect(() => {
    if (!person || !p || !d || !pendingSave || savingFor.current === p.id) return;
    // Only the account created after the download may claim it; any other account clears it.
    if (pendingSave.profileId !== person.id || d.acquired) return clearPendingSave();
    if (account?.emailVerified !== true || p.pricing !== "free" || p.state !== "published") return;
    savingFor.current = p.id;
    void task.run(async () => {
      const next = await market.quote({
        storefrontId: d.store.id,
        kind: "purchase",
        lines: [{ productId: p.id, licenseId: pendingSave.licenseId }]
      });
      // Only the exact statement the person ticked is recorded for them; otherwise they review the claim.
      if (next.total !== 0 || next.acceptanceText !== pendingSave.acceptanceText) {
        clearPendingSave();
        setQuote(next);
        return;
      }
      await market.checkout({
        quoteId: next.id,
        requestId: crypto.randomUUID(),
        accepted: true,
        immediateDelivery: false,
        withdrawalAcknowledged: false,
        preorderConsent: ""
      });
      clearPendingSave();
      setSaved(true);
      await state.refresh();
    });
  }, [person, p, d, pendingSave, account?.emailVerified, task, state]);
  useEffect(() => {
    setRating(d?.ownReview?.rating ?? 0);
    setReview(d?.ownReview?.text ?? "");
  }, [id, person?.id, d?.ownReview?.id, d?.ownReview?.rating, d?.ownReview?.text]);
  // A product with several license options lets the buyer choose; otherwise its one license applies.
  const option = p?.licenses.find(item => item.id === licenseChoice) || p?.licenses[0],
    licenseId = option?.id || "",
    media = p?.previews[Math.min(selectedPreview, Math.max(0, p.previews.length - 1))],
    imagePreviews = p?.previews.filter(item => item.kind === "image") || [];
  const terms = (item?: MarketLicense) =>
    item?.kind === "upstream"
      ? { title: item.upstreamName, text: item.upstreamText }
      : d?.licenses.find(
          template =>
            template.id === item?.kind &&
            (!item?.templateVersion || template.version === item.templateVersion)
        );
  const license = terms(option);
  const chooseLicense = (item: MarketLicense) => {
    setLicenseChoice(item.id);
    setTeamProject(null);
    setAmount(String(item.price / 100));
  };
  // Each included product's title loads on its own; one that cannot be read keeps a plain link.
  const bundle = useExpansion(
    `market-bundle-parts:${preview}:${p?.bundleProductIds.join(",")}`,
    () =>
      Promise.allSettled(
        (p?.bundleProductIds || []).map(part => market.product(part, preview))
      ).then(results =>
        (p?.bundleProductIds || []).map((part, index) => {
          const result = results[index];
          return { id: part, title: result.status === "fulfilled" ? result.value.product.title : "" };
        })
      ),
    { enabled: tab === "deliverables" && !!p?.bundleProductIds.length }
  );
  const returnTo = location.pathname + location.search + location.hash;
  const signInHref = authenticationPath("/sign-in", "foundry", returnTo);
  const registerHref = authenticationPath("/register", "foundry", returnTo);
  const signedAction = (operation: () => Promise<unknown>, actionLabel = "continue") =>
    person ? void task.run(operation) : setAuthPrompt(actionLabel);
  const chooseTab = (value: string) => {
    const next = new URLSearchParams(params);
    next.set("tab", value);
    next.delete("collection");
    next.delete("page");
    setParams(next, { state: location.state, preventScrollReset: true });
  };
  // The purchase card's Package X-Ray badge opens Deliverables, then scrolls to the summary once
  // that tab has rendered it. Each click counts, so a second click scrolls again.
  const [xrayJump, setXRayJump] = useState(0);
  const openPackageXRay = () => {
    chooseTab("deliverables");
    setXRayJump(value => value + 1);
  };
  useEffect(() => {
    if (!xrayJump || tab !== "deliverables") return;
    let frame = 0,
      tries = 0;
    const reach = () => {
      const heading = document.getElementById("package-xray-heading");
      if (heading) {
        const smooth = !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        heading.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
        return;
      }
      if (++tries < 30) frame = requestAnimationFrame(reach);
    };
    frame = requestAnimationFrame(reach);
    return () => cancelAnimationFrame(frame);
  }, [xrayJump, tab]);
  const selectPage = (key: string, value: number) => {
    const next = new URLSearchParams(params);
    next.set("tab", key);
    next.set("collection", key);
    value > 1 ? next.set("page", String(value)) : next.delete("page");
    setParams(next, { state: location.state, preventScrollReset: true });
  };
  const choosePreview = (value: number) => {
    setSelectedPreview(value);
    setFailedPreview(false);
  };
  const free = p?.pricing === "free";
  const effectivePriceCents =
    free || !p
      ? 0
      : p.pricing === "pay-what-you-want"
        ? Math.max(0, Math.round(Number(amount || 0) * 100))
        : (teamProject !== null && option?.team?.price) || option?.price || 0;
  const splitTerms = usePublicMarketSplitTerms(!free && effectivePriceCents > 0);
  // Adult (18+): getting, buying and downloading need a verified adult identity (not for the store's own preview).
  const isGameProduct = !!p && isGameMarketCategory(p.category);
  const ageGated = isGameProduct && isRestrictedRating(p.contentRating) && !account?.identityVerified && !preview && (d?.store.permission ?? "visitor") === "visitor";
  const requiresPayment =
    !free &&
    (p?.pricing === "pay-what-you-want" ? Number(amount) > 0 : (option?.price || 0) > 0);
  const unavailable =
    preview ||
    p?.state !== "published" ||
    task.pending ||
    !option ||
    (requiresPayment && !d?.paidAvailable);
  const selectedLine = () => {
    if (p?.pricing === "pay-what-you-want" && !amount.trim())
      throw new Error("Enter your price, including zero if you want the free option.");
    const cents = p?.pricing === "pay-what-you-want" ? Math.round(Number(amount) * 100) : undefined;
    if (cents !== undefined && (!Number.isFinite(cents) || cents < (option?.minimum || 0)))
      throw new Error(
        option?.minimum
          ? `Enter at least ${money(option.minimum)}.`
          : "Enter a valid amount, including zero."
      );
    return {
      productId: id,
      licenseId,
      ...(cents !== undefined ? { amount: cents } : {})
    };
  };
  return (
    <PageFrame className="market-page market-product-page">
      {!preview && <ShareToAlloyAfterPublish />}
      <nav className="commerce-breadcrumb detail-breadcrumb" aria-label="Breadcrumb">
        <BrowseReturn
          paths={["/marketplace"]}
          fallback="/marketplace"
          label="Marketplace"
          className="text-link"
        />
        {p && (
          <>
            <span aria-hidden="true">/</span>
            <Link className="text-link" to={`/marketplace?categories=${encodeURIComponent(p.category)}`}>
              {marketLabel(p.category)}
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{p.title}</span>
          </>
        )}
      </nav>
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {p && d && (
          <>
            <header className="commerce-product-heading">
              <div className="commerce-product-identity">
                <div className="commerce-product-labels">
                  {p.demo && <Badge>Sample</Badge>}
                  <span className="badge">{marketLabel(p.category)}</span>
                  <span className="badge">{marketLabel(p.releaseState)}</span>
                  {isGameProduct && <ContentRatingSummary value={p.contentRating} />}
                  {/* As on the product's card: a preorder has no files to inspect yet. */}
                  {p.releaseState !== "preorder" && (
                    <PackageXRayBadge size="large" iconSize={32} />
                  )}
                </div>
                <div className="commerce-product-title-row detail-title-row">
                  <h1>{p.title}</h1>
                  {!preview && p.state === "published" && (
                    <ShareButton
                      path={`/marketplace/products/${encodeURIComponent(p.id)}`}
                      title={p.title}
                    />
                  )}
                </div>
                <p className="commerce-product-byline inline-badges">
                  <span>
                    by <Link to={profilePath(d.owner || { id: p.ownerId })}>{d.owner?.name || d.store.name}</Link>
                  </span>
                  <VerifiedCreatorBadge
                    verified={ownerProof.data?.identityVerified}
                    prooflineEarned={ownerProof.data?.proofline?.earned}
                  />
                </p>
                <p className="commerce-product-summary">{p.summary}</p>
                <MarketRatingSummary rating={p.rating} />
                <CodingBadges product={p} />
              </div>
              <div className="commerce-product-header-actions">
                <button
                  type="button"
                  className="commerce-quiet-button"
                  aria-pressed={d.wishlisted}
                  disabled={task.pending}
                  onClick={() =>
                    signedAction(async () => {
                      await market.wishlist(id, !d.wishlisted);
                      await state.refresh();
                    }, "save this product to your wishlist")
                  }
                >
                  <BookmarkSimple size={18} weight={d.wishlisted ? "fill" : "regular"} />
                  {d.wishlisted ? "Remove from Wishlist" : "Save to Wishlist"}
                </button>
                {/* Signed-out visitors see both Sign In and Create Account with returnTo preserved; a creator cannot follow their own store. */}
                {person?.id !== d.store.ownerId && (
                  <button
                    type="button"
                    className="commerce-quiet-button"
                    aria-pressed={!!d.following}
                    disabled={task.pending}
                    onClick={() =>
                      signedAction(async () => {
                        await market.follow(d.store.id, !d.following);
                        await state.refresh();
                      }, "follow this creator")
                    }
                  >
                    {d.following ? <Check size={18} /> : <Plus size={18} />}
                    {d.following ? "Unfollow Creator" : "Follow Creator"}
                  </button>
                )}
                <Link className="text-link" to={`/stores/${d.store.id}`}>
                  View Storefront
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </header>
            {!person && authPrompt && (
              <div className="info-box" role="status" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px 16px" }}>
                <span>Sign in or create a free account to {authPrompt}.</span>
                <div className="actions">
                  <Link className="button small" to={registerHref}>
                    Create Account
                  </Link>
                  <Link className="button subtle small" to={signInHref}>
                    Sign In
                  </Link>
                </div>
              </div>
            )}
            {preview && (
              <p className="info-box">
                Product Preview · {marketLabel(p.state)}{" "}
                <Link className="text-link" to={`/workspace/marketplace/products/${id}`}>
                  Return to Editor
                </Link>
              </p>
            )}
            <div className="market-product-layout detail-layout">
              <aside className="market-purchase commerce-purchase-panel detail-aside detail-panel">
                <h2 className="detail-price">
                  {p.pricing === "pay-what-you-want"
                    ? "Pay What You Want"
                    : p.pricing === "free"
                      ? "Free"
                      : money((teamProject !== null && option?.team?.price) || option?.price || 0)}
                </h2>
                {p.licenses.length > 1 && (
                  <fieldset className="market-license-choice">
                    <legend className="field-label">License</legend>
                    <div className="market-pricing-cards">
                      {p.licenses.map(item => (
                        <label
                          key={item.id}
                          className="market-pricing-card"
                          data-selected={item.id === option?.id}
                        >
                          <input
                            type="radio"
                            name="market-product-license"
                            checked={item.id === option?.id}
                            onChange={() => chooseLicense(item)}
                          />
                          <strong>{terms(item)?.title || "License"}</strong>
                          <span>{licensePrice(p, item)}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
                {ageGated && <IdentityGate rating={p.contentRating!} action="buy" />}
                {!ageGated && !person && !preview && d.freeDownload && (
                  <div className="commerce-purchase-actions">
                    <MarketFreeDownload detail={d} licenseId={licenseId} />
                    <div className="market-purchase-secondary">
                      <span className="small muted">Save to Library for future updates:</span>
                      <div className="actions">
                        <Link className="text-link small" to={registerHref}>
                          Create Account
                        </Link>
                        <Link className="text-link small" to={signInHref}>
                          Sign In
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
                {!ageGated && !preview && d.demoDownload && <MarketDemoDownload detail={d} />}
                {option?.team && p.pricing === "fixed" && p.releaseState !== "preorder" && !preview && (
                  <TeamPurchaseChoice
                    tier={option.team}
                    singlePrice={option.price}
                    projectId={teamProject}
                    onChange={setTeamProject}
                  />
                )}
                {p.pricing === "pay-what-you-want" && (
                  <Field
                    label="Your Price (USD)"
                    hint={
                      option?.minimum
                        ? `Minimum price: ${money(option.minimum)}.`
                        : "Choose the amount you want to pay, including zero."
                    }
                    required
                  >
                    <input
                      inputMode="decimal"
                      type="number"
                      min={(option?.minimum || 0) / 100}
                      step="0.01"
                      value={amount}
                      onChange={event => setAmount(event.target.value)}
                    />
                  </Field>
                )}
                {p.pricing !== "free" &&
                  !(p.pricing === "pay-what-you-want" && Number(amount) === 0) && (
                    <MarketCapability
                      kind="payment"
                      available={d.paidAvailable}
                      reason={d.paymentReason}
                    />
                  )}
                {p.completeCollection && p.bundleProductIds.length > 0 && teamProject === null && (
                  (() => {
                    const cc = d.completeCollectionPreview;
                    const licPreview = option ? cc?.byLicense[option.id] : undefined;
                    if (cc?.allOwned) {
                      return (
                        <p className="info-box" role="status">
                          Complete-the-Collection: You already own all {cc.totalCount} products in
                          this bundle.
                        </p>
                      );
                    }
                    if (cc && licPreview && cc.ownedProducts.length > 0) {
                      return (
                        <p className="info-box" role="status">
                          <strong>Complete Your Collection:</strong> You already own{" "}
                          {cc.ownedProducts.length} of {cc.totalCount} items (
                          {cc.ownedProducts.map(item => item.title).join(", ")}). Your price:{" "}
                          <strong>{money(licPreview.remainingAmount)}</strong>
                          {licPreview.ownedCredit > 0
                            ? ` (saves ${money(licPreview.ownedCredit)} off ${money(licPreview.originalAmount)})`
                            : ""}
                          .
                          {licPreview.remainingAmount > 0 && licPreview.remainingAmount < 50
                            ? " Below the $0.50 Stripe checkout minimum unless combined with another item in your cart."
                            : ""}
                        </p>
                      );
                    }
                    return (
                      <p className="small muted">
                        Complete-the-Collection enabled: any bundle products you already own are
                        automatically deducted at checkout.
                      </p>
                    );
                  })()
                )}
                {/* A free product already in the library or using guest free download needs no second primary claim box. */}
                {!(free && d.acquired) &&
                  !(!person && !preview && d.freeDownload) &&
                  !(d.completeCollectionPreview?.allOwned && teamProject === null) &&
                  !ageGated && (
                    <div className="commerce-purchase-actions">
                      {!person && !preview ? (
                        <>
                          <Link className="button" to={registerHref}>
                            {p.releaseState === "preorder"
                              ? "Create Account to Preorder"
                              : free
                                ? "Create Account to Save to Library"
                                : "Create Account to Buy"}
                          </Link>
                          <Link className="button subtle" to={signInHref}>
                            Sign In
                          </Link>
                        </>
                      ) : (
                        <>
                          {!free && (
                            <button
                              className="button"
                              disabled={unavailable || teamProject !== null}
                              onClick={() =>
                                signedAction(async () => {
                                  await market.addCart(selectedLine());
                                  navigate("/marketplace/cart");
                                })
                              }
                            >
                              {p.releaseState === "preorder" ? "Add Preorder to Cart" : "Add to Cart"}
                            </button>
                          )}
                          <button
                            className={free ? "button" : "button subtle"}
                            disabled={unavailable || teamProject === ""}
                            onClick={() =>
                              signedAction(async () => {
                                const next = await market.quote({
                                  storefrontId: d.store.id,
                                  kind: p.releaseState === "preorder" ? "preorder" : "purchase",
                                  lines: [
                                    {
                                      ...selectedLine(),
                                      ...(teamProject ? { team: { projectId: teamProject } } : {})
                                    }
                                  ]
                                });
                                if (free && p.releaseState !== "preorder" && next.total === 0) {
                                  await market.checkout({
                                    quoteId: next.id,
                                    requestId: crypto.randomUUID(),
                                    accepted: true,
                                    immediateDelivery: false,
                                    withdrawalAcknowledged: false,
                                    preorderConsent: ""
                                  });
                                  setSaved(true);
                                  await state.refresh();
                                  return;
                                }
                                setQuote(next);
                              })
                            }
                          >
                            {p.releaseState === "preorder"
                              ? "Review Preorder"
                              : free
                                ? task.pending
                                  ? "Saving to Library…"
                                  : "Save to Library"
                                : "Buy Now"}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                {!free && splitTerms && effectivePriceCents > 0 && (
                  <div className="commerce-purchase-split">
                    <div className="commerce-purchase-split-head">
                      <span>Creator Payout Split</span>
                      <Link className="text-link small" to="/pricing">
                        Fee schedule
                      </Link>
                    </div>
                    <PayoutSplitBar
                      price={effectivePriceCents}
                      terms={splitTerms}
                      creatorLabel="Creator"
                      compact
                    />
                  </div>
                )}
                <div className="commerce-purchase-facts">
                  <dl className="commerce-purchase-metadata detail-specs">
                    <div>
                      <dt>
                        <Cube size={16} aria-hidden="true" />
                        Release
                      </dt>
                      <dd>
                        {marketLabel(p.releaseState)}
                        {d.releases[0]?.version && <> · v{d.releases[0].version}</>}
                      </dd>
                    </div>
                    <div>
                      <dt>
                        <FileText size={16} aria-hidden="true" />
                        Delivery
                      </dt>
                      <dd>Digital Product</dd>
                    </div>
                    <div>
                      <dt>Updated</dt>
                      <dd>
                        <DateLabel value={p.updatedAt} />
                      </dd>
                    </div>
                  </dl>
                  <details className="commerce-license-terms">
                    <summary>View License</summary>
                    <p className="preserve-lines">{license?.text}</p>
                    {option?.attribution && <p>Required Attribution: {option.attribution}</p>}
                    <p>{marketLabel(p.updatePolicy.kind)}</p>
                  </details>
                  {/* A free download has nothing to refund; the stored policy stays for its record. */}
                  {p.pricing !== "free" && (
                    <details>
                      <summary>
                        {d.refunds.find(policy => policy.id === p.refundPolicyId)?.title ||
                          "Refund Policy"}
                      </summary>
                      <p>{d.refunds.find(policy => policy.id === p.refundPolicyId)?.text}</p>
                    </details>
                  )}
                </div>
                {p.releaseState === "preorder" && (
                  <p className="info-box">
                    Not Charged Yet · Announced <DateLabel value={p.releaseDate!} />
                    <br />
                    You won't be charged until the product releases.
                  </p>
                )}
                {pendingSave?.profileId === person?.id && !d.acquired && account?.emailVerified !== true && (
                  <p className="info-box">Verify your email and this product will be added to your library.</p>
                )}
                {saved && d.acquired && <p className="info-box" role="status">Saved to Your Library</p>}
                {d.acquired && (
                  <Link className="button subtle" to="/workspace/library">
                    Open Your Library
                  </Link>
                )}
                <ErrorBox error={task.error} />
                <ul className="market-trust-list" aria-label="Safety and Delivery">
                  {/* Package X-Ray is Foundry's automated file inspection; with a summary, the line opens it. */}
                  <li>
                    {!preview && !!xray.data?.files.length ? (
                      <button
                        type="button"
                        className="market-xray-trigger"
                        aria-label="Package X-Ray inspected: view the inspection summary"
                        title="Package X-Ray: View inspection summary"
                        onClick={openPackageXRay}
                      >
                        <PackageXRayBadge size="large" iconSize={18} title="Package X-Ray: View inspection summary" />
                      </button>
                    ) : (
                      <PackageXRayBadge size="large" iconSize={18} />
                    )}
                  </li>
                  {!free && (
                    <li>
                      <LockSimple size={18} aria-hidden="true" />
                      <span>Direct Stripe checkout</span>
                    </li>
                  )}
                  <li>
                    <ShieldCheck size={18} aria-hidden="true" />
                    <Link className="text-link" to="/help/foundry/security-and-trust" target="_blank" rel="noopener noreferrer">
                      How Foundry protects downloads &amp; payments
                    </Link>
                  </li>
                </ul>
                <div className="market-purchase-secondary">
                  {/* One way in: the support page's Request Type covers rights reports too. */}
                  <Link className="text-link" to={`/workspace/marketplace-support?product=${id}`}>
                    Product Support / Report a Problem
                  </Link>
                  {person?.id === p.ownerId && (
                    <Link className="text-link" to={`/workspace/marketplace/products/${id}`}>
                      Manage Product
                    </Link>
                  )}
                </div>
              </aside>
              <div className="commerce-product-main detail-main">
                <div className="commerce-product-gallery detail-media">
                  <div
                    className={`commerce-product-preview${!media || failedPreview ? " commerce-product-preview-message" : ""}`}
                  >
                    {!media ? (
                      <Empty
                        icon="products"
                        title="No Preview Available"
                        body="The creator hasn't added preview images or videos yet."
                      />
                    ) : media.kind === "image" ? (
                      failedPreview ? (
                        <div className="commerce-preview-error" role="status">
                          <p>This preview could not load.</p>
                          <button
                            className="button subtle"
                            onClick={() => {
                              setFailedPreview(false);
                              setPreviewAttempt(value => value + 1);
                            }}
                          >
                            Retry Preview
                          </button>
                        </div>
                      ) : (
                        // The viewer pages through the image previews only; videos keep their own links.
                        <LightboxImage
                          items={imagePreviews.map(item => ({ mediaId: item.mediaId, media: item.media, src: item.url, alt: item.alt || p.title }))}
                          index={Math.max(0, imagePreviews.indexOf(media))}
                        >
                          {() => (
                            <ResponsiveMedia
                              key={`${media.mediaId || media.url}:${previewAttempt}`}
                              mediaId={media.mediaId}
                              media={media.media}
                              imageWidth={1280}
                              sizes="(max-width: 760px) calc(100vw - 48px), 900px"
                              src={media.url}
                              alt={media.alt || p.title}
                              loading="eager"
                              fetchPriority="high"
                              onError={() => setFailedPreview(true)}
                            />
                          )}
                        </LightboxImage>
                      )
                    ) : (
                      <a
                        className="button subtle"
                        href={media.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Watch Product Preview <ArrowSquareOut size={20} />
                      </a>
                    )}
                  </div>
                  {p.previews.length > 1 && (
                    <div className="commerce-preview-thumbnails" aria-label="Product Previews">
                      {p.previews.map((item, index) => (
                        <button
                          key={`${item.url}:${index}`}
                          type="button"
                          aria-label={`Show Product Preview ${index + 1}`}
                          aria-pressed={selectedPreview === index}
                          onClick={() => choosePreview(index)}
                        >
                          {item.kind === "image" ? (
                            <ResponsiveMedia
                              mediaId={item.mediaId}
                              media={item.media}
                              src={item.url}
                              alt=""
                              imageWidth={256}
                              sizes="80px"
                              retryable={false}
                            />
                          ) : (
                            <>
                              <ArrowSquareOut size={22} />
                              <span>Video {index + 1}</span>
                            </>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {!ageGated && p.interactivePreviews && p.interactivePreviews.length > 0 && (
                  <InteractiveAssetPreview items={p.interactivePreviews} />
                )}
                <nav className="tab-bar commerce-product-tabs" aria-label="Product Information">
                  {informationTabs.map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={tab === key ? "active" : ""}
                      aria-pressed={tab === key}
                      onClick={() => chooseTab(key)}
                    >
                      {label}
                    </button>
                  ))}
                </nav>
                {tab === "overview" && (
                  <>
                    <div className="commerce-product-overview">
                      <section className="commerce-product-receive">
                        <h2>What You Receive</h2>
                        <p className="preserve-lines">{p.description}</p>
                      </section>
                      <section>
                        <h2>Compatibility</h2>
                        <p className="preserve-lines">{p.compatibility}</p>
                        <div className="chips">
                          {p.platforms.map(platform => (
                            <Badge key={platform}>{platform}</Badge>
                          ))}
                        </div>
                      </section>
                    </div>
                    <AiDisclosureSummary
                      value={p.aiDisclosure}
                      aiTagged={Boolean(
                        isGameProduct &&
                          (p.contentRating?.tags?.includes("ai-generated") ||
                            p.contentRating?.moderated?.tags?.includes("ai-generated"))
                      )}
                    />
                    {(!!p.dependencies.length || !!p.documentationUrl || !!p.portfolioId) && (
                      <details className="commerce-product-notices">
                        <summary>Dependencies & Attribution</summary>
                        {!!p.dependencies.length && (
                          <ul>
                            {p.dependencies.map((dependency, index) => (
                              <li key={index}>
                                {dependency.url ? (
                                  <a
                                    className="text-link"
                                    href={dependency.url}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    {dependency.name}
                                  </a>
                                ) : (
                                  dependency.name
                                )}{" "}
                                · {dependency.license}
                              </li>
                            ))}
                          </ul>
                        )}
                        {p.documentationUrl && (
                          <a
                            className="text-link"
                            href={p.documentationUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Documentation
                          </a>
                        )}
                        {p.portfolioId && (
                          <Link className="text-link" to={`${profilePath(d.owner || { id: p.ownerId })}#portfolio`}>
                            Creator’s Work
                          </Link>
                        )}
                      </details>
                    )}
                  </>
                )}
                {tab === "overview" && !preview && <RelatedCourses productId={p.id} />}
                {tab === "overview" && !preview && <UsedInProjects productId={p.id} />}
                {tab === "deliverables" && (
                  <section className="commerce-product-section commerce-product-deliverables">
                    <div className="commerce-deliverables-summary">
                      <div className="commerce-deliverables-titlebar">
                        <div className="commerce-deliverables-title">
                          <Package size={18} aria-hidden="true" />
                          <h2 className="commerce-deliverables-heading">Included in Your Download</h2>
                        </div>
                        {p.documentationUrl && (
                          <a
                            className="text-link commerce-deliverables-doc-link"
                            href={p.documentationUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Documentation <ArrowSquareOut size={15} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                      <Deliverables
                        value={p.deliverables}
                        className="commerce-deliverables-note"
                        keepLines
                      />
                      <dl className="commerce-deliverables-facts">
                        <div>
                          <dt>Delivery</dt>
                          <dd>{p.releaseState === "preorder" ? "Preorder Release" : "Digital Download"}</dd>
                        </div>
                        <div>
                          <dt>Latest Release</dt>
                          <dd>
                            {d.releases[0]?.version
                              ? `Version ${d.releases[0].version}`
                              : marketLabel(p.releaseState)}
                          </dd>
                        </div>
                        {p.platforms.length > 0 && (
                          <div>
                            <dt>Platforms</dt>
                            <dd>{p.platforms.join(", ")}</dd>
                          </div>
                        )}
                        <div>
                          <dt>Updates</dt>
                          <dd>
                            {p.updatePolicy.kind === "major-version" && p.updatePolicy.majorVersion
                              ? `Major Version ${p.updatePolicy.majorVersion}`
                              : marketLabel(p.updatePolicy.kind)}
                          </dd>
                        </div>
                      </dl>
                    </div>
                    {p.category === CODING_ASSISTANT_CATEGORY && <QuickStart product={p} packages={!preview} />}
                    {!preview && <WhatsInside productId={p.id} />}
                    {!preview && (
                      <PackageXRay
                        productId={p.id}
                        creator={{ name: d.owner?.name || d.store.name, href: profilePath(d.owner || { id: p.ownerId }) }}
                      />
                    )}
                    {p.bundleProductIds.length > 0 && (
                      <section className="commerce-included-products" aria-labelledby="included-products-heading">
                        <h3 id="included-products-heading">Included Products</h3>
                        {bundle.loading && !bundle.data ? (
                          <InlineLoader status label="Loading included products…" />
                        ) : (
                          <ul>
                            {(
                              bundle.data ||
                              p.bundleProductIds.map(part => ({ id: part, title: "" }))
                            ).map(part => (
                              <li key={part.id}>
                                <Link className="text-link" to={`/marketplace/products/${part.id}`}>
                                  {part.title || "View Included Product"} <ArrowRight size={16} />
                                </Link>
                              </li>
                            ))}
                          </ul>
                        )}
                      </section>
                    )}
                  </section>
                )}
                {tab === "releases" && (
                  <section className="commerce-product-section">
                    <h2>Releases</h2>
                    {d.releases.length ? (
                      d.releases.map(release => (
                        <details key={release.id}>
                          <summary>
                            Version {release.version}
                            {release.publishedAt && (
                              <>
                                {" "}
                                · <DateLabel value={release.publishedAt} />
                              </>
                            )}
                          </summary>
                          <p className="preserve-lines">{release.changelog}</p>
                        </details>
                      ))
                    ) : (
                      <p>No full release is available yet.</p>
                    )}
                    {d.pages?.releases && (
                      <PageNavigation
                        {...d.pages.releases}
                        pending={state.loading}
                        onPage={value => selectPage("releases", value)}
                        label="Release Pages"
                      />
                    )}
                  </section>
                )}
                {tab === "reviews" && (
                  <section className="commerce-product-section">
                    <h2>Ratings & Reviews</h2>
                    {d.reviews.length ? (
                      d.reviews.map(item => (
                        <article className="market-review" id={`review-${item.id}`} key={item.id}>
                          <div className="section-heading">
                            <Link className="text-link" to={`/people/${item.buyerId}`}>
                              {item.authorName}
                            </Link>
                            <RatingStars value={item.rating} />
                          </div>
                          <p>{item.text}</p>
                          <span className="small muted">
                            {item.acquisition}
                            {item.refunded ? " · Refunded" : ""}
                          </span>
                          <Link
                            className="text-link small"
                            to={`/workspace/marketplace-support?product=${id}&kind=safety&review=${item.id}`}
                          >
                            Report Review
                          </Link>
                        </article>
                      ))
                    ) : (
                      <p>No reviews yet.</p>
                    )}
                    {d.pages?.reviews && (
                      <PageNavigation
                        {...d.pages.reviews}
                        pending={state.loading}
                        onPage={value => selectPage("reviews", value)}
                        label="Review Pages"
                      />
                    )}
                    {person && d.acquired && (
                      <form
                        className="form-stack"
                        onSubmit={event => {
                          event.preventDefault();
                          void task.run(async () => {
                            await market.review(id, rating, review);
                            setReview("");
                            await state.refresh();
                          });
                        }}
                      >
                        <h3>Review Your Purchase</h3>
                        <StarRatingInput value={rating} onChange={setRating} disabled={task.pending} />
                        <Field label="Your Review" required>
                          <textarea
                            value={review}
                            minLength={10}
                            maxLength={5000}
                            required
                            onChange={event => setReview(event.target.value)}
                          />
                        </Field>
                        <button className="button subtle" disabled={task.pending}>
                          Save Review
                        </button>
                      </form>
                    )}
                  </section>
                )}
              </div>
            </div>
          </>
        )}
      </DataState>
      {quote && (
        <MarketCheckout
          quote={quote}
          paidAvailable={d?.paidAvailable}
          paymentReason={d?.paymentReason}
          onClose={() => setQuote(undefined)}
          onComplete={async () => {
            setQuote(undefined);
            await state.refresh();
          }}
        />
      )}
    </PageFrame>
  );
}
