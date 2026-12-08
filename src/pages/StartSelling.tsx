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
            <h2>Create Your Storefront</h2>
            <p>Choose its name and public address, and add seller and support details.</p>
          </div>
        </li>
        <li>
          <span className="seller-step-number" aria-hidden="true">
            2
          </span>
          <div>
            <h2>Publish Free Products</h2>
            <p>Add previews, license terms and a release that passes file checks.</p>
          </div>
        </li>
        <li>
          <span className="seller-step-number" aria-hidden="true">
            3
          </span>
          <div>
            <h2>Sell Paid Products</h2>
            <p>
              Before publishing a paid product, accept the Marketplace Seller Agreement, verify your
              identity if needed, and set up payouts. Drafts and free products don't need any of
              these steps.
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
                ? "/workspace/storefront?create=true"
                : "/register?next=%2Fworkspace%2Fstorefront%3Fcreate%3Dtrue"
          }
        >
          {owned ? "Your Storefront" : "Create Your Storefront"}
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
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
