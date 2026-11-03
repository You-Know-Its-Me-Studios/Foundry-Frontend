import {
  useParams,
  useSearchParams,
  Link,
  useNavigate,
} from "react-router-dom";
import { useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { marketplaceServices as market } from "../services/marketplace";
import { DataState } from "../components/ExpansionUI";
import { PageHead, ErrorBox, Pending } from "../components/ui";
import { money, marketLabel } from "../components/MarketplaceUI";
import type { MarketAccount, MarketOrder } from "../domain/marketplace";
export function MarketplaceDemo() {
  const { id } = useParams(),
    [params] = useSearchParams(),
    onboard = params.get("onboard") === "1",
    task = useTask(),
    navigate = useNavigate();
  const data = useExpansion<MarketAccount | MarketOrder>(
    `market-demo:${id}:${onboard}`,
    () => (onboard ? market.account() : market.order(id!)),
  );
  return (
    <div className="container narrow section">
      <PageHead
        eyebrow="Demo Only"
        title={onboard ? "Demo Seller Onboarding" : "Demo Marketplace Checkout"}
      />
      <p className="demo-note">
        This simulation collects no money or payment details.
      </p>
      <DataState
        loading={data.loading} hasData={data.data !== undefined}
        error={data.error}
        retry={() => void data.refresh()}
      >
        {data.data && (
          <section className="panel">
            {!onboard && "kind" in data.data && (
              <>
                <h2>{marketLabel(data.data.kind)}</h2>
                {data.data.lines.map((line) => (
                  <div className="setting-row" key={line.id}>
                    <span>{line.title}</span>
                    <strong>{money(line.productAmount)}</strong>
                  </div>
                ))}
                <p>
                  {data.data.kind === "preorder"
                    ? "Save a demo payment method. No product charge is made now."
                    : `Demo Total: ${money(data.data.total)}`}
                </p>
              </>
            )}
            <ErrorBox error={task.error} />
            <div className="actions market-demo-actions">
              <button
                className="button"
                disabled={task.pending}
                onClick={() =>
                  void task.run(async () => {
                    if (onboard) await market.demoOnboard(id!);
                    else await market.demoCheckout(id!);
                    navigate(
                      onboard
                        ? "/workspace/storefront?tab=billing"
                        : data.data &&
                            "kind" in data.data &&
                            ["seller-plan", "extra-slots"].includes(
                              data.data.kind,
                            )
                          ? `/workspace/storefront?tab=billing&order=${id}`
                          : `/workspace/library?order=${id}`,
                    );
                  })
                }
              >
                {task.pending ? (
                  <Pending />
                ) : onboard ? (
                  "Complete Demo Onboarding"
                ) : (
                  "Confirm Demo Checkout"
                )}
              </button>
              {!onboard && (
                <button
                  className="button subtle"
                  disabled={task.pending}
                  onClick={() =>
                    void task.run(async () => {
                      await market.demoCheckout(id!, true);
                      navigate(`/workspace/library?order=${id}`);
                    })
                  }
                >
                  Simulate Cancellation
                </button>
              )}
              <Link
                className="text-link"
                to={onboard ? "/workspace/storefront" : "/marketplace/cart"}
              >
                Return to Foundry
              </Link>
            </div>
          </section>
        )}
      </DataState>
    </div>
  );
}
