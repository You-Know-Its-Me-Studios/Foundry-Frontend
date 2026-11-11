import { OpportunityOrganizer } from "../member-tools/Organizer";
import { LearningEmpty } from "../courses/LearningEmpty";
import { useRouteData } from "../app/data";
import { CourseBookmarkGallery } from "../courses/CourseCatalog";
import { PageNavigation } from "../components/PageNavigation";
import { useSearchParams } from "react-router-dom";
import { Link, Navigate } from "../components/ApplicationNavigation";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { workspaceServices } from "../services/workspace";
import { marketplaceServices as market } from "../services/marketplace";
import { MarketCard } from "../components/MarketplaceUI";
import { DataState } from "../components/ExpansionUI";
import "./foundry-bookmarks.css";
import { PageHead, Empty, PersonCard, ProjectCard } from "../components/ui";
export function SavedItems() {
  const { data } = useApp(),
    person = usePerson()!,
    task = useTask(),
    [params, setParams] = useSearchParams(),
    tab = params.get("tab") || "projects";
  const { pages } = useRouteData();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const selectPage = (value: number) => { const next = new URLSearchParams(params); value > 1 ? next.set("page", String(value)) : next.delete("page"); setParams(next); };
  const resources = useExpansion(`saved-resources:${person.id}:${page}`, () =>
      workspaceServices.resources(page),
      { enabled: tab === "resources" },
    ),
    products = useExpansion(`market-saved:${person.id}:${page}`, () => market.saved({ collection: "products", page, pageSize: 20 }), { enabled: tab === "products" });
  const projects = data.projects.filter((p) =>
      data.saved.some((s) => s.kind === "project" && s.targetId === p.id),
    ),
    people = data.profiles.filter((p) =>
      data.saved.some((s) => s.kind === "person" && s.targetId === p.id),
    );
  if (tab === "searches") return <Navigate replace to="/workspace/searches" />;
  if (tab === "following")
    return <Navigate replace to="/workspace/following" />;
  const empty = (title: string, to: string, action: string) => (
    <Empty
      title={title}
      body=""
      action={
        <Link className="button" to={to}>
          {action}
        </Link>
      }
    />
  );
  return (
    <>
      <PageHead
        title="Bookmarks"
        body="Return to the people, projects and resources you’ve saved."
        variant="operational"
        actions={
          projects.length > 0 && (
            <Link className="button subtle" to="/workspace/compare">
              Compare Opportunities
            </Link>
          )
        }
      />
      <p className="bookmarks-availability">Bookmarks keep links to items; availability can change.</p>
      <nav className="tab-bar wrapped-tabs bookmarks-navigation" aria-label="Bookmarks">
        {[
          ["projects", "Projects"],
          ["organizer", "Opportunity Organizer"],
          ["people", "People"],
          ["resources", "Resources"],
          ["courses", "Courses"],
          ["products", "Product Wishlist"],
        ].map(([id, label]) => (
          <button
            key={id}
            className={tab === id ? "active" : ""}
            aria-pressed={tab === id}
            onClick={() => setParams({ tab: id }, { preventScrollReset: true })}
          >
            {label}
          </button>
        ))}
        <span className="bookmarks-related-links"><Link to="/workspace/searches">Saved Searches</Link><Link to="/workspace/following">Following</Link></span>
      </nav>
      {!["courses", "organizer"].includes(tab) && <h2 className="bookmarks-count">{tab === "projects" ? `${pages.projects?.total ?? projects.length} Saved Projects` : tab === "people" ? `${pages.people?.total ?? people.length} Saved People` : tab === "resources" ? resources.data ? `${resources.data.total} Saved Resources` : "Saved Resources" : tab === "products" ? products.data?.pages?.products ? `${products.data.pages.products.total} Products in Your Wishlist` : "Product Wishlist" : "Bookmarks"}</h2>}
      {tab === "organizer" ? <OpportunityOrganizer /> : tab === "projects" ? (
        projects.length ? (
          <div className="browse-grid saved-gallery">
            {projects.map((p) => (
              <ProjectCard key={p.id} project={p} variant="gallery" />
            ))}
          </div>
        ) : (
          empty(
            data.saved.some((s) => s.kind === "project")
              ? "Saved Projects Are Unavailable"
              : "No Saved Projects Yet",
            "/projects",
            "Find a Project",
          )
        )
      ) : tab === "people" ? (
        people.length ? (
          <div className="browse-grid saved-gallery">
            {people.map((p) => (
              <PersonCard key={p.id} person={p} variant="gallery" />
            ))}
          </div>
        ) : (
          empty(
            data.saved.some((s) => s.kind === "person")
              ? "Saved Profiles Are Unavailable"
              : "No Saved People Yet",
            "/people",
            "Find Collaborators",
          )
        )
      ) : tab === "courses" ? <CourseBookmarkGallery /> : tab === "resources" ? (
        <DataState
          loading={resources.loading} hasData={resources.data !== undefined}
          error={resources.error}
          retry={() => void resources.refresh()}
        >
          {resources.data?.items.length ? (
            <div className="feed">
              {resources.data.items.map((r) => (
                <article className="panel" key={r.id}>
                  <h2>
                    {r.available ? (
                      <Link to={`/learning/${r.id}`}>{r.title}</Link>
                    ) : (
                      r.title
                    )}
                  </h2>
                  <p>{r.summary}</p>
                  <button
                    className="text-link"
                    disabled={task.pending}
                    onClick={() =>
                      void task.run(async () => {
                        await workspaceServices.saveResource(r.id, false);
                        await resources.refresh();
                      })
                    }
                  >
                    Remove Bookmark
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <LearningEmpty title="No bookmarked resources yet." />
          )}
          {resources.data && <PageNavigation {...resources.data} pending={resources.loading} onPage={selectPage} />}
        </DataState>
      ) : tab === "products" ? (
        <DataState
          loading={products.loading} hasData={products.data !== undefined}
          error={products.error}
          retry={() => void products.refresh()}
        >
          {products.data?.products.length ? (
            <div className="browse-grid saved-gallery">
              {products.data.products.map((p) => (
                <MarketCard key={p.id} product={p} variant="gallery" />
              ))}
            </div>
          ) : (
            empty("Your Wishlist Is Empty", "/marketplace", "Browse Products")
          )}
          {products.data?.pages?.products && <PageNavigation {...products.data.pages.products} pending={products.loading} onPage={selectPage} />}
        </DataState>
      ) : null}
    </>
  );
}
