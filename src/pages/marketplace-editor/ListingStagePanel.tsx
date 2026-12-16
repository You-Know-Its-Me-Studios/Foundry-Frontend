import { Field } from "../../components/ui";
import type { MarketProductInput } from "../../domain/marketplace";
import { MarketplaceProductTools } from "../MarketplaceProductTools";
import type { EditorStage, MarketProductDetail } from "./helpers";

interface ListingStagePanelProps {
  id: string;
  editorStage: EditorStage;
  published: boolean;
  form: MarketProductInput;
  productDetail?: MarketProductDetail | null;
  date: string;
  setDate: (value: string) => void;
  reason: string;
  setReason: (value: string) => void;
  taskPending: boolean;
  onAnnounceDelay: () => void;
}

export function ListingStagePanel({
  id,
  editorStage,
  published,
  form,
  productDetail,
  date,
  setDate,
  reason,
  setReason,
  taskPending,
  onAnnounceDelay
}: ListingStagePanelProps) {
  return (
    <>
      {editorStage === "listing" &&
        productDetail?.product.state === "published" &&
        productDetail.product.releaseState === "preorder" && (
          <section className="panel">
            <form
              className="form-stack"
              onSubmit={e => {
                e.preventDefault();
                onAnnounceDelay();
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
              <button className="button subtle" disabled={taskPending}>
                Notify Preorder Buyers
              </button>
            </form>
          </section>
        )}
      {id !== "new" && productDetail && (editorStage === "listing" || !published) && (
        <MarketplaceProductTools
          productId={id}
          productTitle={form.title || productDetail.product.title}
          category={form.category}
        />
      )}
    </>
  );
}
