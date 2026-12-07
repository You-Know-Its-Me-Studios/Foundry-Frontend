import { useEffect, useState } from "react";
import { useNavigate } from "./ApplicationNavigation";
import { Link } from "./ApplicationNavigation";
import { useApp } from "../app/state";
import { request } from "../services/api";
import { ErrorBox, Field, Modal } from "./ui";
import { LoadingIcon, PublishingOverlay, SectionLoader } from "./loading/Loaders";
import { MARKET_CATEGORIES } from "../domain/marketplace";
import { RESOURCE_TYPES, resourceFormats } from "../domain/learning";

export type MigratableKind = "resource" | "product" | "course";

type MigrationPreview = {
  source: {
    kind: MigratableKind;
    id: string;
    title: string;
    summary: string;
    state: string;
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
      storefrontId: string;
      marketCategory: string;
      releaseState: "finished" | "early-access" | "preorder";
      pricing: "free" | "fixed" | "pay-what-you-want";
      priceCents: number;
      minimumCents: number;
      licenseKind: string;
    };
    resource: {
      title: string;
      summary: string;
      resourceKind: string;
      resourceFormat: string;
      resourceDifficulty: "introductory" | "intermediate" | "advanced";
      resourceAccess: "free" | "paid";
      priceCents: number;
    };
    course: {
      title: string;
      summary: string;
      courseDifficulty: "beginner" | "intermediate" | "advanced";
      coursePricingMode: "free" | "paid";
      priceCents: number;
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
  transferredImages: number;
  transferredFiles: number;
  warnings: string[];
};

const DESTINATIONS: { value: MigratableKind; label: string; description: string }[] = [
  { value: "product", label: "Marketplace Product", description: "Sell or distribute downloads, tools, templates, or assets in your storefront." },
  { value: "resource", label: "Learning Resource", description: "Guides, starter kits, templates, examples, and reference material in Learning." },
  { value: "course", label: "Course", description: "Structured multi-lesson self-paced course with exercises and progress tracking." }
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

  const [title, setTitle] = useState(sourceTitle || "");
  const [summary, setSummary] = useState("");
  // Product fields
  const [storefrontId, setStorefrontId] = useState("");
  const [marketCategory, setMarketCategory] = useState("templates-starters");
  const [releaseState, setReleaseState] = useState<"finished" | "early-access" | "preorder">("finished");
  const [pricing, setPricing] = useState<"free" | "fixed" | "pay-what-you-want">("free");
  const [priceDollars, setPriceDollars] = useState("");
  const [minDollars, setMinDollars] = useState("");
  const [licenseKind, setLicenseKind] = useState("code-commercial");
  // Resource fields
  const [resourceKind, setResourceKind] = useState("template");
  const [resourceFormat, setResourceFormat] = useState("files");
  const [resourceDifficulty, setResourceDifficulty] = useState<"introductory" | "intermediate" | "advanced">("introductory");
  const [resourceAccess, setResourceAccess] = useState<"free" | "paid">("free");
  // Course fields
  const [courseDifficulty, setCourseDifficulty] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [coursePricingMode, setCoursePricingMode] = useState<"free" | "paid">("free");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<Error>();

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(undefined);
    request<MigrationPreview>(
      `/workspace/migrate/preview?sourceKind=${encodeURIComponent(sourceKind)}&sourceId=${encodeURIComponent(sourceId)}`
    )
      .then(data => {
        if (!active) return;
        setPreview(data);
        setTitle(data.source.title);
        setSummary(data.source.summary);
        setStorefrontId(data.suggested.product.storefrontId);
        setMarketCategory(data.suggested.product.marketCategory);
        setReleaseState(data.suggested.product.releaseState);
        setPricing(data.suggested.product.pricing);
        setPriceDollars(dollarsFromCents(data.source.priceCents));
        setMinDollars(dollarsFromCents(data.suggested.product.minimumCents));
        setLicenseKind(data.suggested.product.licenseKind);
        setResourceKind(data.suggested.resource.resourceKind);
        setResourceFormat(data.suggested.resource.resourceFormat);
        setResourceDifficulty(data.suggested.resource.resourceDifficulty);
        setResourceAccess(data.suggested.resource.resourceAccess);
        setCourseDifficulty(data.suggested.course.courseDifficulty);
        setCoursePricingMode(data.suggested.course.coursePricingMode);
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
  const needsStorefront = targetKind === "product" && (!preview?.storefronts.length || !storefrontId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || needsStorefront) return;
    setSubmitting(true);
    setSubmitError(undefined);
    let navigatingAway = false;
    try {
      const payload: Record<string, unknown> = {
        sourceKind,
        sourceId,
        targetKind,
        sourceAction,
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
      }
      const result = await request<MigrationResult>("/workspace/migrate", "POST", payload);
      const verb = sourceAction === "move" ? "Moved" : "Copied";
      const draftNote =
        targetKind === "product"
          ? `${verb} to Your Storefront as a draft. Complete the publish checklist and publish it to appear in Marketplace.`
          : `${verb} to ${kindLabel(targetKind)}s as a draft. Review and publish it when ready.`;
      toast?.(
        result.warnings.length
          ? `${draftNote} ${result.warnings[0]}`
          : draftNote
      );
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
              will transfer into a new draft ready to review and publish.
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
            </div>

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
              hint={`Up to ${summaryMax.toLocaleString("en-US")} characters (${summary.trim().length} / ${summaryMax.toLocaleString("en-US")}).`}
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
                    <Field label={pricing === "pay-what-you-want" ? "Suggested Price (USD)" : "Price (USD)"}>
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
                      onChange={e => setResourceDifficulty(e.target.value as typeof resourceDifficulty)}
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
                    onChange={e => setCoursePricingMode(e.target.value as typeof coursePricingMode)}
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
                disabled={submitting || !title.trim() || needsStorefront}
              >
                {submitting && <LoadingIcon size={16} />}
                {submitting
                  ? sourceAction === "move"
                    ? "Moving…"
                    : "Copying…"
                  : sourceAction === "move"
                    ? `Move to ${kindLabel(targetKind)}`
                    : `Copy to ${kindLabel(targetKind)}`}
              </button>
            </div>
          </form>
        ) : null}
      </Modal>
      <PublishingOverlay
        active={submitting}
        label={sourceAction === "move" ? `Moving to ${kindLabel(targetKind)}…` : `Copying to ${kindLabel(targetKind)}…`}
      />
    </>
  );
}
