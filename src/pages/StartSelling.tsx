import { PageFrame } from "../components/PageFrame";
import { Link } from "../components/ApplicationNavigation";
import { useApp, usePerson } from "../app/state";
import { PageHead } from "../components/ui";

export function StartSelling() {
  const person = usePerson(),
    { workspace } = useApp();
  const owned = !!workspace?.ownedStoreCount,
    managed = !!workspace?.managedStoreCount;
  return (
    <PageFrame className="seller-start">
      <PageHead
        variant="operational"
        eyebrow="Marketplace"
        title="Start Selling"
        body="Distribute your games, tools and creative assets through Foundry."
      />
      <ol className="seller-steps">
        <li><span className="seller-step-number" aria-hidden="true">1</span><div><h2>Create Your Storefront</h2><p>Choose its name and public address, and add seller and support details.</p></div></li>
        <li><span className="seller-step-number" aria-hidden="true">2</span><div><h2>Publish Free Products</h2><p>Add previews, license terms and a release that passes file checks.</p></div></li>
        <li><span className="seller-step-number" aria-hidden="true">3</span><div><h2>Sell Paid Products</h2><p>When you first publish a paid product, verify your identity, sign the Marketplace Seller Agreement and set up payments.</p></div></li>
      </ol>
      <div className="actions">
        <Link
          className="button"
          to={
            owned
              ? "/workspace/storefront"
              : person
                ? "/workspace/storefront?create=true"
                : "/sign-in?next=%2Fworkspace%2Fstorefront%3Fcreate%3Dtrue"
          }
        >
          {owned ? "Your Storefront" : "Create Your Storefront"}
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
