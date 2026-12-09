import { ArrowRight } from "@/components/icons";
import { PageFrame } from "../components/PageFrame";
import { Link } from "../components/ApplicationNavigation";
import { usePerson, useWorkspaceSummary } from "../app/state";
import { PageHead } from "../components/ui";
import "../foundry-commerce.css";

export function StartSelling() {
  const person = usePerson(),
    { workspace } = useWorkspaceSummary();
  const owned = !!workspace?.ownedStoreCount,
    managed = !!workspace?.managedStoreCount;
  return (
    <PageFrame className="seller-start">
      <PageHead
        variant="operational"
        eyebrow="Marketplace"
        title="Start Selling"
        body="Sell or give away your games, tools and assets on the Foundry Marketplace."
      />
      <ol className="seller-steps">
        <li>
          <span className="seller-step-number" aria-hidden="true">
            1
          </span>
          <div>
            <h2>Publish Your First Product</h2>
            <p>
              Upload files for automated Package X-Ray inspection, set license terms, and publish.
              A default storefront is created automatically under your handle.
            </p>
          </div>
        </li>
        <li>
          <span className="seller-step-number" aria-hidden="true">
            2
          </span>
          <div>
            <h2>Customize Your Storefront (Optional)</h2>
            <p>Add branding, support email, and custom defaults whenever you are ready.</p>
          </div>
        </li>
        <li>
          <span className="seller-step-number" aria-hidden="true">
            3
          </span>
          <div>
            <h2>Connect Unified Stripe Payouts for Paid Releases</h2>
            <p>
              Accept the Creator Payout Agreement, verify your identity with Didit for free, and
              connect one Stripe Connect account for Marketplace, Courses, Glint, and Testing.
              Drafts and free listings skip this step.
            </p>
          </div>
        </li>
      </ol>
      <div className="actions">
        <Link
          className="button"
          to={
            owned
              ? "/workspace/storefront"
              : person
                ? "/workspace/marketplace/products/new"
                : "/register?next=%2Fworkspace%2Fmarketplace%2Fproducts%2Fnew"
          }
        >
          {owned ? "Open Your Storefront" : "Publish Your First Product"}
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
        {person && !owned && (
          <Link className="button subtle" to="/workspace/storefront?create=true">
            Customize Storefront First
          </Link>
        )}
        {managed && !owned && (
          <Link className="text-link" to="/workspace/storefront">
            Manage Another Storefront
          </Link>
        )}
        <Link className="text-link" to="/pricing#marketplace-plans">
          Memberships & Fees
        </Link>
      </div>
    </PageFrame>
  );
}
