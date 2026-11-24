import { useWorkspaceSummary } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { PageHead } from "../components/ui";

export function MyStore() {
  const { workspace } = useWorkspaceSummary();
  const owned = workspace?.stores.find(store => store.owner);
  const managed = owned || workspace?.stores.find(store => !store.invitation);
  const canManageProducts = !!workspace?.managedStoreCount || !!managed;
  const productsPage = managed
    ? `/workspace/storefront?tab=products&store=${encodeURIComponent(managed.id)}`
    : "/workspace/storefront";

  return (
    <>
      <PageHead variant="operational" title="My Store" />
      <div className="workspace-project-grid">
        <article className="panel workspace-project-card">
          <h2>Products</h2>
          <p className="muted">Create and manage the games, tools, and assets you sell.</p>
          <div className="actions">
            {owned && (
              <Link
                className="button"
                to={`/workspace/marketplace/products/new?store=${encodeURIComponent(owned.id)}`}
              >
                Create Product
              </Link>
            )}
            <Link className={owned ? "button subtle" : "button"} to={productsPage}>
              {canManageProducts
                ? "Manage Products"
                : workspace?.storeInvitationsCount
                  ? "Review Storefront Invitations"
                  : "Open Storefront"}
            </Link>
          </div>
        </article>
        <article className="panel workspace-project-card">
          <h2>Courses</h2>
          <p className="muted">Create a course or manage your drafts and published courses.</p>
          <div className="actions">
            <Link className="button" to="/workspace/courses">
              Open Courses
            </Link>
          </div>
        </article>
      </div>
    </>
  );
}
