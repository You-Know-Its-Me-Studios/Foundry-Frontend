import { useEffect, useState } from "react";
import { useNavigate } from "./ApplicationNavigation";
import { Link } from "./ApplicationNavigation";
import { useApp } from "../app/state";
import { request } from "../services/api";
import { contentRatingApi } from "../services/content-rating";
import {
  rateAnswers,
  type ContentRatingView,
  type RatingQuestionnaire
} from "../domain/content-rating";
import { RatingBadge } from "./RatingBadge";
import { ErrorBox, Field, Modal } from "./ui";
import { LoadingIcon, PublishingOverlay, SectionLoader } from "./loading/Loaders";
import {
  CODING_AGENTS,
  CODING_ASSISTANT_CATEGORY,
  MARKET_CATEGORIES,
  WINDOWS_VERSIONS,
  type CodingAgent,
  type WindowsVersion
} from "../domain/marketplace";
import { RESOURCE_TYPES, resourceFormats } from "../domain/learning";
import { PROJECT_CATEGORIES } from "../domain/labels";

export type MigratableKind = "resource" | "product" | "course";

type MigrationPreview = {
  source: {
    kind: MigratableKind;
    id: string;
    title: string;
    summary: string;
    state: string;
    isPublished?: boolean;
    priceCents: number;
    isPaid: boolean;
    imageCount: number;
    fileCount: number;
    storefrontId?: string;
  };
  canDeleteSource: boolean;
  sourceDeleteBlockedReason?: string;
  storefronts: { id: string; name: string; handle: string; visibility: string }[];
  suggested: {
    product: {
      title: string;
      summary: string;
      description?: string;
      compatibility?: string;
      platforms?: string[];
      storefrontId: string;
      marketCategory: string;
      releaseState: "finished" | "early-access" | "preorder";
      pricing: "free" | "fixed" | "pay-what-you-want";
      priceCents: number;
      minimumCents: number;
      licenseKind: string;
      existingContentRating?: ContentRatingView | null;
      hardPublishBlockers?: string[];
    };
    resource: {
      title: string;
      summary: string;
      resourceKind: string;
      resourceFormat: string;
      resourceDifficulty: "introductory" | "intermediate" | "advanced";
      resourceAccess: "free" | "paid";
      priceCents: number;
      hardPublishBlockers?: string[];
    };
    course: {
      title: string;
      summary: string;
      description?: string;
      categories?: string[];
      courseDifficulty: "beginner" | "intermediate" | "advanced";
      coursePricingMode: "free" | "paid";
      priceCents: number;
      hardPublishBlockers?: string[];
    };
  };
};

export type MigrationResult = {
  sourceKind: MigratableKind;
  sourceId: string;
  sourceDisposition: "deleted" | "withdrawn" | "delisted" | "unpublished" | "kept";
  targetKind: MigratableKind;
  targetId: string;
  targetPath: string;
  published?: boolean;
  transferredImages: number;
  transferredFiles: number;
  warnings: string[];
};

const DESTINATIONS: { value: MigratableKind; label: string; description: string }[] = [
  {
    value: "product",
    label: "Marketplace Product",
    description: "Sell or distribute downloads, tools, templates, or assets in your storefront."
  },
  {
    value: "resource",
    label: "Learning Resource",
    description: "Guides, starter kits, templates, examples, and reference material in Learning."
  },
  {
    value: "course",
    label: "Course",
    description: "Structured multi-lesson self-paced course with exercises and progress tracking."
  }
];

const LICENSE_OPTIONS = [
  { value: "asset-commercial", label: "Assets (Commercial)" },
  { value: "asset-personal", label: "Assets (Personal)" },
  { value: "audio-commercial", label: "Audio (Commercial)" },
  { value: "audio-personal", label: "Audio (Personal)" },
  { value: "code-commercial", label: "Code / Software (Commercial)" },
  { value: "game-personal", label: "Game (Personal)" }
];

const allowedLicensesForCategory = (category: string): string[] => {
  if (category === "small-games") return ["game-personal"];
  if (category === "game-assets") return ["asset-commercial", "asset-personal"];
  if (category === "audio") return ["audio-commercial", "audio-personal"];
  return ["code-commercial"];
};

const SORTED_MARKET_CATEGORIES = [...MARKET_CATEGORIES].sort((a, b) =>
  a.label.localeCompare(b.label, undefined, { sensitivity: "base" })
);
const SORTED_RESOURCE_TYPES = [...RESOURCE_TYPES].sort((a, b) =>
  a.label.localeCompare(b.label, undefined, { sensitivity: "base" })
);
const SORTED_RESOURCE_FORMATS = [...resourceFormats()].sort((a, b) =>
  a.label.localeCompare(b.label, undefined, { sensitivity: "base" })
);
const SORTED_PROJECT_CATEGORIES = [...PROJECT_CATEGORIES].sort((a, b) =>
  a[1].localeCompare(b[1], undefined, { sensitivity: "base" })
);

const kindLabel = (kind: MigratableKind) =>
  kind === "product" ? "Marketplace Product" : kind === "course" ? "Course" : "Learning Resource";

const dollarsFromCents = (cents: number) => (cents > 0 ? (cents / 100).toFixed(2) : "");
const centsFromDollars = (raw: string) => {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0;
};

export function ListingMigrationModal({
  sourceKind,
  sourceId,
  sourceTitle,
  onClose,
  onMigrated
}: {
  sourceKind: MigratableKind;
  sourceId: string;
  sourceTitle?: string;
  onClose: () => void;
  onMigrated?: (result: MigrationResult) => void;
}) {
  const navigate = useNavigate();
  const { toast } = useApp();
  const availableTargets = DESTINATIONS.filter(d => d.value !== sourceKind);
  const defaultTarget: MigratableKind = sourceKind === "resource" ? "product" : "resource";

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<Error>();
  const [preview, setPreview] = useState<MigrationPreview>();
  const [targetKind, setTargetKind] = useState<MigratableKind>(defaultTarget);
  const [sourceAction, setSourceAction] = useState<"move" | "copy">("move");
  const [publishNow, setPublishNow] = useState(true);

  const [title, setTitle] = useState(sourceTitle || "");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  // Product fields
  const [storefrontId, setStorefrontId] = useState("");
  const [marketCategory, setMarketCategory] = useState("templates-starters");
  const [releaseState, setReleaseState] = useState<"finished" | "early-access" | "preorder">("finished");
  const [pricing, setPricing] = useState<"free" | "fixed" | "pay-what-you-want">("free");
  const [priceDollars, setPriceDollars] = useState("");
  const [minDollars, setMinDollars] = useState("");
  const [licenseKind, setLicenseKind] = useState("code-commercial");
  const [compatibility, setCompatibility] = useState("");
  const [platformsText, setPlatformsText] = useState("");
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [codingAgent, setCodingAgent] = useState<CodingAgent>("claude-code");
  const [codingWindows, setCodingWindows] = useState<WindowsVersion[]>(["windows-11"]);
  const [questionnaire, setQuestionnaire] = useState<RatingQuestionnaire | null>(null);
  const [ratingAnswers, setRatingAnswers] = useState<Record<string, string>>({});
  // Resource fields
  const [resourceKind, setResourceKind] = useState("template");
  const [resourceFormat, setResourceFormat] = useState("files");
  const [resourceDifficulty, setResourceDifficulty] = useState<"introductory" | "intermediate" | "advanced">("introductory");
  const [resourceAccess, setResourceAccess] = useState<"free" | "paid">("free");
  // Course fields
  const [courseDifficulty, setCourseDifficulty] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [coursePricingMode, setCoursePricingMode] = useState<"free" | "paid">("free");
  const [courseCategory, setCourseCategory] = useState("developer-tools");
  const [rightsAttested, setRightsAttested] = useState(false);
  const [testedAttested, setTestedAttested] = useState(false);
  const [outcomeCompleteAttested, setOutcomeCompleteAttested] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<Error>();

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(undefined);
    Promise.all([
      request<MigrationPreview>(
        `/workspace/migrate/preview?sourceKind=${encodeURIComponent(sourceKind)}&sourceId=${encodeURIComponent(sourceId)}`
      ),
      contentRatingApi.questions().catch(() => null)
    ])
      .then(([data, q]) => {
        if (!active) return;
        setPreview(data);
        setQuestionnaire(q);
        setTitle(data.source.title);
        setSummary(data.source.summary);
        setDescription(data.suggested.product.description || data.suggested.course.description || "");
        setStorefrontId(data.suggested.product.storefrontId);
        setMarketCategory(data.suggested.product.marketCategory);
        setReleaseState(data.suggested.product.releaseState);
        setPricing(data.suggested.product.pricing);
        setPriceDollars(dollarsFromCents(data.source.priceCents));
        setMinDollars(dollarsFromCents(data.suggested.product.minimumCents));
        setLicenseKind(data.suggested.product.licenseKind);
        setCompatibility(data.suggested.product.compatibility || "");
        setPlatformsText((data.suggested.product.platforms || []).join(", "));
        if (
          q &&
          data.suggested.product.existingContentRating?.questionnaire === q.version &&
          data.suggested.product.existingContentRating.answers
        ) {
          setRatingAnswers(data.suggested.product.existingContentRating.answers);
        }
        setResourceKind(data.suggested.resource.resourceKind);
        setResourceFormat(data.suggested.resource.resourceFormat);
        setResourceDifficulty(data.suggested.resource.resourceDifficulty);
        setResourceAccess(data.suggested.resource.resourceAccess);
        setCourseDifficulty(data.suggested.course.courseDifficulty);
        setCoursePricingMode(data.suggested.course.coursePricingMode);
        if (data.suggested.course.categories?.length) {
          setCourseCategory(data.suggested.course.categories[0]);
        }
        setPublishNow(Boolean(data.source.isPublished ?? data.source.state === "published"));
      })
      .catch(err => {
        if (active) setLoadError(err instanceof Error ? err : new Error("Could not load migration details."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sourceKind, sourceId]);

  const titleMax = targetKind === "product" ? 120 : targetKind === "course" ? 160 : 180;
  const summaryMax = targetKind === "product" ? 280 : 2000;
  const selectedStore = preview?.storefronts.find(s => s.id === storefrontId);
  const needsStorefront = targetKind === "product" && (!preview?.storefronts.length || !storefrontId);

  const hardBlockers: string[] = (() => {
    if (!preview) return [];
    if (targetKind === "product") {
      const list = [...(preview.suggested.product.hardPublishBlockers || [])];
      if (selectedStore?.visibility === "private") {
        list.push("Publish your storefront in Store Settings before publishing a product.");
      }
      if (releaseState === "preorder") {
        list.push("Preorders require a future release date; save as draft or choose Finished / Early Access.");
      }
      return list;
    }
    if (targetKind === "resource") {
      return [...(preview.suggested.resource.hardPublishBlockers || [])];
    }
    const list = [...(preview.suggested.course.hardPublishBlockers || [])];
    if (coursePricingMode === "paid") {
      list.push("Paid courses need at least 2 lessons before publishing; save as draft or switch to Free.");
    }
    return list;
  })();

  const canPublishNow = hardBlockers.length === 0 && !needsStorefront;
  const effectivePublishNow = publishNow && canPublishNow;

  const platformsList = platformsText
    .split(",")
    .map(p => p.trim())
    .filter(Boolean)
    .slice(0, 20);
  const ratingQuestions = questionnaire?.questions || [];
  const ratingComplete =
    ratingQuestions.length > 0 && ratingQuestions.every(q => !!ratingAnswers[q.id]);
  const computedRating =
    ratingComplete && questionnaire ? rateAnswers(questionnaire, ratingAnswers) : null;

  const missingPublishItems: string[] = (() => {
    if (!effectivePublishNow) return [];
    const items: string[] = [];
    if (targetKind === "product") {
      if (description.trim().length < 120) items.push("Description (120+ characters)");
      if (compatibility.trim().length < 10) items.push("Compatibility (10+ characters)");
      if (!platformsList.length) items.push("At least one platform");
      if (!ratingComplete) items.push("Content rating questions");
      if (!rightsConfirmed) items.push("Rights confirmation checkbox");
    } else if (targetKind === "resource") {
      if (title.trim().length < 4) items.push("Title (4+ characters)");
      if (summary.trim().length < 30) items.push("Summary (30+ characters)");
    } else {
      if (!summary.trim()) items.push("Summary");
      if (!description.trim()) items.push("Description");
      if (!rightsAttested || !testedAttested || !outcomeCompleteAttested) {
        items.push("All 3 course publication confirmations");
      }
    }
    return items;
  })();

  const setAllRatingNone = () => {
    if (!questionnaire) return;
    setRatingAnswers(
      Object.fromEntries(questionnaire.questions.map(q => [q.id, q.options[0].id]))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || needsStorefront || missingPublishItems.length > 0) return;
    setSubmitting(true);
    setSubmitError(undefined);
    let navigatingAway = false;
    try {
      const payload: Record<string, unknown> = {
        sourceKind,
        sourceId,
        targetKind,
        sourceAction,
        publishNow: effectivePublishNow,
        title: title.trim().slice(0, titleMax),
        summary: summary.trim().slice(0, summaryMax)
      };
      if (targetKind === "product") {
        payload.storefrontId = storefrontId;
        payload.marketCategory = marketCategory;
        payload.releaseState = releaseState;
        payload.pricing = pricing;
        payload.priceCents = pricing === "free" ? 0 : centsFromDollars(priceDollars);
        if (pricing === "pay-what-you-want") {
          payload.minimumCents = centsFromDollars(minDollars);
        }
        payload.licenseKind = licenseKind;
        if (effectivePublishNow) {
          payload.description = description.trim().slice(0, 15000);
          payload.compatibility = compatibility.trim().slice(0, 4000);
          payload.platforms = platformsList;
          payload.rightsConfirmed = rightsConfirmed;
          if (questionnaire && ratingComplete) {
            payload.contentRating = {
              questionnaire: questionnaire.version,
              answers: ratingAnswers
            };
          }
          if (marketCategory === CODING_ASSISTANT_CATEGORY) {
            payload.codingAgent = codingAgent;
            payload.codingWindows = codingWindows;
          }
        }
      } else if (targetKind === "resource") {
        payload.resourceKind = resourceKind;
        payload.resourceFormat = resourceFormat;
        payload.resourceDifficulty = resourceDifficulty;
        payload.resourceAccess = resourceAccess;
        payload.priceCents = resourceAccess === "paid" ? centsFromDollars(priceDollars) : 0;
      } else {
        payload.courseDifficulty = courseDifficulty;
        payload.coursePricingMode = coursePricingMode;
        payload.priceCents = coursePricingMode === "paid" ? centsFromDollars(priceDollars) : 0;
        if (effectivePublishNow) {
          payload.description = description.trim().slice(0, 40000);
          payload.courseCategories = preview?.suggested.course.categories?.length
            ? preview.suggested.course.categories
            : [courseCategory];
          payload.rightsAttested = rightsAttested;
          payload.testedAttested = testedAttested;
          payload.outcomeCompleteAttested = outcomeCompleteAttested;
        }
      }
      const result = await request<MigrationResult>("/workspace/migrate", "POST", payload);
      const verb = sourceAction === "move" ? "Moved" : "Copied";
      const message = result.published
        ? `${verb} and published live in ${targetKind === "product" ? "Marketplace" : kindLabel(targetKind) + "s"}.`
        : targetKind === "product"
          ? `${verb} to Your Storefront as a draft. Complete the remaining items and publish to list in Marketplace.`
          : `${verb} to ${kindLabel(targetKind)}s as a draft. Review and publish when ready.`;
      toast?.(result.warnings.length ? `${message} ${result.warnings[0]}` : message);
      onMigrated?.(result);
      navigatingAway = true;
      onClose();
      navigate(result.targetPath);
    } catch (err) {
      setSubmitError(err instanceof Error ? err : new Error("Migration failed. Please retry."));
    } finally {
      if (!navigatingAway) setSubmitting(false);
    }
  };

  const actionVerb = sourceAction === "move" ? "Move" : "Copy";
  const submitLabel = effectivePublishNow
    ? `${actionVerb} & Publish to ${targetKind === "product" ? "Marketplace" : kindLabel(targetKind) + "s"}`
    : `${actionVerb} as Draft to ${kindLabel(targetKind)}`;

  return (
    <>
      <Modal
        title={`Move ${kindLabel(sourceKind)}`}
        onClose={onClose}
        dismissible={!submitting}
        wide
      >
        {loading ? (
          <SectionLoader label="Loading migration options…" />
        ) : loadError ? (
          <div className="form-stack">
            <ErrorBox error={loadError} />
            <div className="actions end">
              <button type="button" className="button subtle" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        ) : preview ? (
          <form className="form-stack" style={{ gap: 12 }} onSubmit={e => void handleSubmit(e)}>
            <p className="muted small" style={{ margin: 0 }}>
              Move <strong>{preview.source.title}</strong> into another section of your store. Your
              text
              {preview.source.imageCount > 0
                ? `, ${preview.source.imageCount} ${preview.source.imageCount === 1 ? "image" : "images"}`
                : ""}
              {preview.source.fileCount > 0
                ? `, and ${preview.source.fileCount} ${preview.source.fileCount === 1 ? "file" : "files"}`
                : ""}{" "}
              will transfer automatically.
            </p>

            <div className="form-row">
              <Field
                label="Move To"
                required
                hint={availableTargets.find(d => d.value === targetKind)?.description}
              >
                <select
                  value={targetKind}
                  disabled={submitting}
                  onChange={e => setTargetKind(e.target.value as MigratableKind)}
                >
                  {availableTargets.map(dest => (
                    <option key={dest.value} value={dest.value}>
                      {dest.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="Original Listing"
                hint={
                  sourceAction === "move" && !preview.canDeleteSource
                    ? preview.sourceDeleteBlockedReason
                    : undefined
                }
              >
                <select
                  value={sourceAction}
                  disabled={submitting}
                  onChange={e => setSourceAction(e.target.value as "move" | "copy")}
                >
                  <option value="move">
                    {preview.canDeleteSource
                      ? `Move (remove from ${kindLabel(sourceKind)}s)`
                      : `Move (unpublish original)`}
                  </option>
                  <option value="copy">Copy (keep original as well)</option>
                </select>
              </Field>
              <Field label="Status After Move">
                <select
                  value={effectivePublishNow ? "publish" : "draft"}
                  disabled={submitting || !canPublishNow}
                  onChange={e => setPublishNow(e.target.value === "publish")}
                >
                  {canPublishNow && <option value="publish">Publish live right away</option>}
                  <option value="draft">Save as draft in My Store</option>
                </select>
              </Field>
            </div>

            {hardBlockers.length > 0 && (
              <div className="info-box" role="note">
                <p style={{ margin: 0 }}>
                  <strong>Will save as a draft:</strong> {hardBlockers.join(" ")}
                </p>
              </div>
            )}

            <Field
              label="Title"
              required
              hint={`Up to ${titleMax} characters (${title.trim().length} / ${titleMax}).`}
            >
              <input
                value={title}
                maxLength={titleMax}
                required
                disabled={submitting}
                onChange={e => setTitle(e.target.value)}
              />
            </Field>

            <Field
              label="Summary"
              hint={
                targetKind === "resource" && effectivePublishNow
                  ? `30 to ${summaryMax.toLocaleString("en-US")} characters (${summary.trim().length} / ${summaryMax.toLocaleString("en-US")}).`
                  : `Up to ${summaryMax.toLocaleString("en-US")} characters (${summary.trim().length} / ${summaryMax.toLocaleString("en-US")}).`
              }
            >
              <textarea
                rows={2}
                value={summary}
                maxLength={summaryMax}
                disabled={submitting}
                onChange={e => setSummary(e.target.value)}
              />
            </Field>

            {targetKind === "product" && (
              <>
                {!preview.storefronts.length ? (
                  <div className="info-box" role="note">
                    <p style={{ margin: "0 0 8px" }}>
                      You need a storefront before moving a listing into Marketplace.
                    </p>
                    <Link className="text-link" to="/marketplace/sell" onClick={onClose}>
                      Create a Storefront
                    </Link>
                  </div>
                ) : (
                  <div className="form-row">
                    <Field label="Storefront" required>
                      <select
                        value={storefrontId}
                        disabled={submitting}
                        onChange={e => setStorefrontId(e.target.value)}
                      >
                        {preview.storefronts.map(store => (
                          <option key={store.id} value={store.id}>
                            {store.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Marketplace Category" required>
                      <select
                        value={marketCategory}
                        disabled={submitting}
                        onChange={e => {
                          const nextCategory = e.target.value;
                          setMarketCategory(nextCategory);
                          const allowed = allowedLicensesForCategory(nextCategory);
                          if (!allowed.includes(licenseKind)) setLicenseKind(allowed[0]);
                        }}
                      >
                        {SORTED_MARKET_CATEGORIES.map(c => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                )}

                <div className="form-row">
                  <Field label="Release State" required>
                    <select
                      value={releaseState}
                      disabled={submitting}
                      onChange={e => setReleaseState(e.target.value as typeof releaseState)}
                    >
                      <option value="finished">Finished</option>
                      <option value="early-access">Early Access</option>
                      <option value="preorder">Preorder</option>
                    </select>
                  </Field>
                  <Field label="License" required>
                    <select
                      value={licenseKind}
                      disabled={submitting}
                      onChange={e => setLicenseKind(e.target.value)}
                    >
                      {LICENSE_OPTIONS.filter(l =>
                        allowedLicensesForCategory(marketCategory).includes(l.value)
                      ).map(l => (
                        <option key={l.value} value={l.value}>
                          {l.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <div className="form-row">
                  <Field label="Pricing" required>
                    <select
                      value={pricing}
                      disabled={submitting}
                      onChange={e => setPricing(e.target.value as typeof pricing)}
                    >
                      <option value="free">Free</option>
                      <option value="fixed">Fixed Price</option>
                      <option value="pay-what-you-want">Pay What You Want</option>
                    </select>
                  </Field>
                  {pricing !== "free" && (
                    <Field
                      label={pricing === "pay-what-you-want" ? "Suggested Price (USD)" : "Price (USD)"}
                    >
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        placeholder="9.99"
                        value={priceDollars}
                        disabled={submitting}
                        onChange={e => setPriceDollars(e.target.value)}
                      />
                    </Field>
                  )}
                  {pricing === "pay-what-you-want" && (
                    <Field label="Minimum Price (USD)">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        placeholder="0.00"
                        value={minDollars}
                        disabled={submitting}
                        onChange={e => setMinDollars(e.target.value)}
                      />
                    </Field>
                  )}
                </div>

                {effectivePublishNow && (
                  <div
                    className="form-stack"
                    style={{
                      gap: 12,
                      padding: 14,
                      borderRadius: 10,
                      border: "1px solid var(--line)",
                      background: "var(--surface-2, rgba(255,255,255,0.02))"
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        flexWrap: "wrap"
                      }}
                    >
                      <strong>Required to Publish Live on Marketplace</strong>
                      {computedRating && (
                        <RatingBadge
                          rating={computedRating.rating}
                          tags={computedRating.tags}
                          size="small"
                        />
                      )}
                    </div>

                    {(preview.suggested.product.description?.trim().length || 0) < 120 && (
                      <Field
                        label="Product Description"
                        required
                        hint={`At least 120 characters required (${description.trim().length} / 120).`}
                      >
                        <textarea
                          rows={3}
                          value={description}
                          disabled={submitting}
                          onChange={e => setDescription(e.target.value)}
                        />
                      </Field>
                    )}

                    <div className="form-row">
                      <Field
                        label="Compatibility"
                        required
                        hint={`At least 10 characters (${compatibility.trim().length} / 10 min).`}
                      >
                        <input
                          value={compatibility}
                          placeholder="e.g. Node.js 22+, Windows / macOS / Linux"
                          disabled={submitting}
                          onChange={e => setCompatibility(e.target.value)}
                        />
                      </Field>
                      <Field label="Platforms" required hint="Comma-separated (e.g. Windows, macOS, Web).">
                        <input
                          value={platformsText}
                          placeholder="Windows, macOS, Linux"
                          disabled={submitting}
                          onChange={e => setPlatformsText(e.target.value)}
                        />
                      </Field>
                    </div>

                    {marketCategory === CODING_ASSISTANT_CATEGORY && (
                      <div className="form-row">
                        <Field label="Coding Agent" required>
                          <select
                            value={codingAgent}
                            disabled={submitting}
                            onChange={e => setCodingAgent(e.target.value as CodingAgent)}
                          >
                            {CODING_AGENTS.map(a => (
                              <option key={a.value} value={a.value}>
                                {a.label}
                              </option>
                            ))}
                          </select>
                        </Field>
                        <Field label="Windows Compatibility">
                          <div style={{ display: "flex", gap: 14, paddingTop: 6 }}>
                            {WINDOWS_VERSIONS.map(win => (
                              <label key={win.value} className="checkbox-label">
                                <input
                                  type="checkbox"
                                  checked={codingWindows.includes(win.value)}
                                  disabled={submitting}
                                  onChange={e =>
                                    setCodingWindows(curr =>
                                      e.target.checked
                                        ? [...new Set([...curr, win.value])]
                                        : curr.filter(v => v !== win.value)
                                    )
                                  }
                                />
                                <span>{win.label}</span>
                              </label>
                            ))}
                          </div>
                        </Field>
                      </div>
                    )}

                    {questionnaire && (
                      <div className="form-stack" style={{ gap: 8 }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 8,
                            flexWrap: "wrap"
                          }}
                        >
                          <span className="small">
                            <strong>Content Rating Questions</strong>{" "}
                            <span className="muted">
                              ({Object.keys(ratingAnswers).length} / {ratingQuestions.length} answered)
                            </span>
                          </span>
                          <button
                            type="button"
                            className="button subtle"
                            style={{ padding: "4px 10px", fontSize: "0.82rem" }}
                            disabled={submitting}
                            onClick={setAllRatingNone}
                          >
                            Set All to No / None
                          </button>
                        </div>
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                            gap: 8
                          }}
                        >
                          {ratingQuestions.map(q => (
                            <label
                              key={q.id}
                              style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.85rem" }}
                            >
                              <span className="muted">{q.prompt}</span>
                              <select
                                value={ratingAnswers[q.id] || ""}
                                disabled={submitting}
                                onChange={e =>
                                  setRatingAnswers(curr => ({ ...curr, [q.id]: e.target.value }))
                                }
                              >
                                <option value="">Select…</option>
                                {q.options.map(opt => (
                                  <option key={opt.id} value={opt.id}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}

                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={rightsConfirmed}
                        disabled={submitting}
                        onChange={e => setRightsConfirmed(e.target.checked)}
                      />
                      <span>
                        <strong>Rights Confirmed *:</strong> I have the distribution rights and have
                        included required upstream licenses and notices.
                      </span>
                    </label>
                  </div>
                )}
              </>
            )}

            {targetKind === "resource" && (
              <>
                <div className="form-row">
                  <Field label="Resource Type" required>
                    <select
                      value={resourceKind}
                      disabled={submitting}
                      onChange={e => setResourceKind(e.target.value)}
                    >
                      {SORTED_RESOURCE_TYPES.map(t => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Format" required>
                    <select
                      value={resourceFormat}
                      disabled={submitting}
                      onChange={e => setResourceFormat(e.target.value)}
                    >
                      {SORTED_RESOURCE_FORMATS.map(f => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <div className="form-row">
                  <Field label="Difficulty" required>
                    <select
                      value={resourceDifficulty}
                      disabled={submitting}
                      onChange={e =>
                        setResourceDifficulty(e.target.value as typeof resourceDifficulty)
                      }
                    >
                      <option value="introductory">Introductory</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  </Field>
                  <Field label="Access" required>
                    <select
                      value={resourceAccess}
                      disabled={submitting}
                      onChange={e => setResourceAccess(e.target.value as typeof resourceAccess)}
                    >
                      <option value="free">Free</option>
                      <option value="paid">Paid</option>
                    </select>
                  </Field>
                  {resourceAccess === "paid" && (
                    <Field label="Price (USD)">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        placeholder="9.99"
                        value={priceDollars}
                        disabled={submitting}
                        onChange={e => setPriceDollars(e.target.value)}
                      />
                    </Field>
                  )}
                </div>
              </>
            )}

            {targetKind === "course" && (
              <>
                <div className="form-row">
                  <Field label="Difficulty" required>
                    <select
                      value={courseDifficulty}
                      disabled={submitting}
                      onChange={e => setCourseDifficulty(e.target.value as typeof courseDifficulty)}
                    >
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  </Field>
                  <Field label="Pricing" required>
                    <select
                      value={coursePricingMode}
                      disabled={submitting}
                      onChange={e =>
                        setCoursePricingMode(e.target.value as typeof coursePricingMode)
                      }
                    >
                      <option value="free">Free</option>
                      <option value="paid">Paid</option>
                    </select>
                  </Field>
                  {coursePricingMode === "paid" && (
                    <Field label="Price (USD)">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        placeholder="19.99"
                        value={priceDollars}
                        disabled={submitting}
                        onChange={e => setPriceDollars(e.target.value)}
                      />
                    </Field>
                  )}
                </div>

                {effectivePublishNow && (
                  <div
                    className="form-stack"
                    style={{
                      gap: 10,
                      padding: 14,
                      borderRadius: 10,
                      border: "1px solid var(--line)"
                    }}
                  >
                    <strong>Required to Publish Course Live</strong>
                    {!preview.suggested.course.categories?.length && (
                      <Field label="Course Category" required>
                        <select
                          value={courseCategory}
                          disabled={submitting}
                          onChange={e => setCourseCategory(e.target.value)}
                        >
                          {SORTED_PROJECT_CATEGORIES.map(([value, labelText]) => (
                            <option key={value} value={value}>
                              {labelText}
                            </option>
                          ))}
                        </select>
                      </Field>
                    )}
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={rightsAttested}
                        disabled={submitting}
                        onChange={e => setRightsAttested(e.target.checked)}
                      />
                      <span>I confirm rights to all included course content.</span>
                    </label>
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={testedAttested}
                        disabled={submitting}
                        onChange={e => setTestedAttested(e.target.checked)}
                      />
                      <span>I followed and tested these instructions with the supplied materials.</span>
                    </label>
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={outcomeCompleteAttested}
                        disabled={submitting}
                        onChange={e => setOutcomeCompleteAttested(e.target.checked)}
                      />
                      <span>All promised instruction and outcomes are complete.</span>
                    </label>
                  </div>
                )}
              </>
            )}

            {missingPublishItems.length > 0 && (
              <p className="muted small" style={{ margin: 0 }}>
                Complete to publish immediately: {missingPublishItems.join(", ")}.
              </p>
            )}

            <ErrorBox error={submitError} />

            <div className="actions end">
              <button
                type="button"
                className="button subtle"
                disabled={submitting}
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="button"
                disabled={
                  submitting || !title.trim() || needsStorefront || missingPublishItems.length > 0
                }
              >
                {submitting && <LoadingIcon size={16} />}
                {submitting
                  ? effectivePublishNow
                    ? `${sourceAction === "move" ? "Moving" : "Copying"} & Publishing…`
                    : sourceAction === "move"
                      ? "Moving…"
                      : "Copying…"
                  : submitLabel}
              </button>
            </div>
          </form>
        ) : null}
      </Modal>
      <PublishingOverlay
        active={submitting}
        label={
          effectivePublishNow
            ? `${sourceAction === "move" ? "Moving" : "Copying"} & publishing to ${targetKind === "product" ? "Marketplace" : kindLabel(targetKind) + "s"}…`
            : `${sourceAction === "move" ? "Moving" : "Copying"} to ${kindLabel(targetKind)}…`
        }
      />
    </>
  );
}
