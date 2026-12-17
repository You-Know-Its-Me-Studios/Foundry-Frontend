import { Check, Clock } from "@/components/icons";
import { Link } from "../../components/ApplicationNavigation";
import { AssetActionRail } from "../../components/AssetActionRail";
import { LoadingIcon } from "../../components/loading/Loaders";
import { Badge } from "../../components/ui";
import type { MarketProductInput } from "../../domain/marketplace";
import {
  formatPricingSummary,
  getCategoryLabel,
  getProductStateLabel,
  type MarketProductDetail,
  type PublishCheck
} from "./helpers";

type ReleaseSummary = MarketProductDetail["releases"][number];

interface ProductEditorRailProps {
  id: string;
  form: MarketProductInput;
  productDetail?: MarketProductDetail | null;
  published: boolean;
  paid: boolean;
  dirty: boolean;
  liveRelease?: ReleaseSummary;
  draftRelease?: ReleaseSummary;
  publishChecks: PublishCheck[];
  missing: string[];
  taskPending: boolean;
  publishingProduct: boolean;
  releasePending: boolean;
  onPublishClick: () => void;
  onSaveDraftClick: () => void;
  onDiscardClick: () => void;
  onDelistClick: () => void;
  onAbandonClick: () => void;
  onDeleteClick: () => void;
  onEditCategory?: () => void;
}

export function ProductEditorRail({
  id,
  form,
  productDetail,
  published,
  paid,
  dirty,
  liveRelease,
  draftRelease,
  publishChecks,
  missing,
  taskPending,
  publishingProduct,
  releasePending,
  onPublishClick,
  onSaveDraftClick,
  onDiscardClick,
  onDelistClick,
  onAbandonClick,
  onDeleteClick,
  onEditCategory
}: ProductEditorRailProps) {
  const categoryLabel = getCategoryLabel(form.category);
  const pricingSummary = formatPricingSummary(form);
  const productStateLabel = getProductStateLabel(productDetail?.product.state);

  return (
    <AssetActionRail
      eyebrow="Product"
      ariaLabel="Product summary and actions"
      status={<Badge tone={published ? "active" : "neutral"}>{productStateLabel}</Badge>}
      statusNote={
        <span role="status">
          {dirty ? "Unsaved changes" : id === "new" ? "Not saved yet" : "Saved"}
        </span>
      }
      summary={[
        {
          label: "Category",
          value: onEditCategory ? (
            <span className="asset-rail-value-action">
              <span>{categoryLabel}</span>
              <button
                type="button"
                className="text-link small"
                onClick={onEditCategory}
              >
                Change
              </button>
            </span>
          ) : (
            categoryLabel
          )
        },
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
            disabled={taskPending || publishingProduct || missing.length > 0 || releasePending}
            onClick={onPublishClick}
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
            disabled={taskPending || releasePending}
            onClick={onSaveDraftClick}
          >
            Save Draft
          </button>
          {id !== "new" && (
            <Link
              className="button subtle"
              to={
                published
                  ? `/marketplace/products/${id}`
                  : `/workspace/marketplace/products/${id}/preview`
              }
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
                disabled={taskPending}
                onClick={onDiscardClick}
              >
                Discard Changes
              </button>
            )}
            {published && (
              <button
                className="asset-rail-footer-link"
                type="button"
                disabled={taskPending}
                onClick={onDelistClick}
              >
                Delist Product
              </button>
            )}
            {published && productDetail?.product.releaseState === "preorder" && (
              <button
                className="asset-rail-footer-link"
                type="button"
                disabled={taskPending}
                onClick={onAbandonClick}
              >
                Abandon Preorder
              </button>
            )}
            {id !== "new" && productDetail && (
              <button
                className="asset-rail-footer-link is-danger"
                type="button"
                disabled={taskPending}
                onClick={onDeleteClick}
              >
                Delete Product
              </button>
            )}
          </>
        )
      }
    />
  );
}
