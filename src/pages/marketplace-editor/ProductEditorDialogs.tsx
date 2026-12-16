import { PublishingOverlay } from "../../components/loading/Loaders";
import { SellingRequirements } from "../../components/SellingRequirements";
import { Confirm } from "../../components/ui";
import type { MarketProductInput, PublicMarketStore } from "../../domain/marketplace";
import type {
  ConfirmAction,
  MarketProductDetail,
  SellingOpenMode
} from "./helpers";

type ReleaseSummary = MarketProductDetail["releases"][number];

interface ProductEditorDialogsProps {
  form: MarketProductInput;
  shop?: PublicMarketStore;
  paid: boolean;
  published: boolean;
  liveRelease?: ReleaseSummary;
  draftRelease?: ReleaseSummary;
  discard: boolean;
  setDiscard: (open: boolean) => void;
  onDiscardConfirm: () => Promise<void>;
  confirm?: ConfirmAction;
  setConfirm: (action?: ConfirmAction) => void;
  deleteAssociatedFiles: boolean;
  setDeleteAssociatedFiles: (value: boolean) => void;
  onConfirmAction: () => Promise<void>;
  sellingOpen: SellingOpenMode;
  setSellingOpen: (mode: SellingOpenMode) => void;
  onSellingResume: () => Promise<void>;
  publishingProduct: boolean;
}

export function ProductEditorDialogs({
  form,
  shop,
  paid,
  published,
  liveRelease,
  draftRelease,
  discard,
  setDiscard,
  onDiscardConfirm,
  confirm,
  setConfirm,
  deleteAssociatedFiles,
  setDeleteAssociatedFiles,
  onConfirmAction,
  sellingOpen,
  setSellingOpen,
  onSellingResume,
  publishingProduct
}: ProductEditorDialogsProps) {
  return (
    <>
      {discard && (
        <Confirm
          title="Discard Product Changes?"
          body="Unsaved edits will revert to your last saved draft. Uploaded release files and saved changes won't be affected."
          confirmLabel="Discard Changes"
          onClose={() => setDiscard(false)}
          onConfirm={onDiscardConfirm}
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
          onConfirm={onConfirmAction}
        >
          {confirm === "delete" && (
            <fieldset
              className="stack-sm"
              style={{
                border: "1px solid var(--line)",
                borderRadius: 0,
                padding: "12px 14px",
                margin: "4px 0 8px"
              }}
            >
              <legend style={{ fontWeight: 600, fontSize: 14, padding: "0 4px" }}>
                Do you want to delete the associated files as well?
              </legend>
              <label
                style={{ display: "flex", alignItems: "flex-start", gap: 8, cursor: "pointer" }}
              >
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
              <label
                style={{ display: "flex", alignItems: "flex-start", gap: 8, cursor: "pointer" }}
              >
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
          resume={onSellingResume}
        />
      )}
      <PublishingOverlay
        active={publishingProduct}
        label={published ? "Publishing changes…" : "Publishing product…"}
      />
    </>
  );
}
