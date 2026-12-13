import { useSearchParams } from "react-router-dom";
import { useRouteData } from "../app/data";
import { useExpansion } from "../app/expansion";
import { useApp, usePerson, useTask } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { DataState, recordPath } from "../components/ExpansionUI";
import { MarketCard } from "../components/MarketplaceUI";
import { BookmarkSimple, File, GameController, GraduationCap, ShoppingBag } from "@/components/icons";
import { SurfaceHubBar } from "../components/SurfaceHubBar";
import { PageNavigation } from "../components/PageNavigation";
import { SavedSearchList } from "../components/SavedSearches";
import { Empty, PageHead, PersonCard, ProjectCard } from "../components/ui";
import { CourseBookmarkGallery } from "../courses/CourseCatalog";
import { LearningEmpty } from "../courses/LearningEmpty";
import { OpportunityOrganizer } from "../member-tools/Organizer";
import { marketplaceServices as market } from "../services/marketplace";
import { workspaceServices } from "../services/workspace";
import { FollowingCreators } from "./Following";
import "./foundry-workspace.css";
import "./foundry-bookmarks.css";
export function SavedItems() {
  const { data } = useApp(),
    person = usePerson()!,
    task = useTask(),
    [params, setParams] = useSearchParams(),
    tab = params.get("tab") || "projects";
  const { pages } = useRouteData();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const selectPage = (value: number) => {
    const next = new URLSearchParams(params);
    value > 1 ? next.set("page", String(value)) : next.delete("page");
    setParams(next);
  };
  const resources = useExpansion(
      `saved-resources:${person.id}:${page}`,
      () => workspaceServices.resources(page),
      { enabled: tab === "resources" }
    ),
    products = useExpansion(
      `market-saved:${person.id}:${page}`,
      () => market.saved({ collection: "products", page, pageSize: 20 }),
      { enabled: tab === "products" }
    );
  const projects = data.projects.filter(p =>
      data.saved.some(s => s.kind === "project" && s.targetId === p.id)
    ),
    people = data.profiles.filter(p =>
      data.saved.some(s => s.kind === "person" && s.targetId === p.id)
    );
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
    <div className="bookmarks-page">
      <PageHead
        title="Bookmarks"
        body="Return to the people, projects and resources you’ve saved."
        variant="operational"
        actions={
          projects.length > 0 && (
            <Link className="button subtle small" to="/workspace/compare">
              Compare Opportunities
            </Link>
          )
        }
      />
      <SurfaceHubBar
        label="Library"
        ariaLabel="Library surfaces"
        items={[
          { label: "Products", to: "/workspace/library", Icon: ShoppingBag },
          { label: "Courses", to: "/workspace/learning?tab=courses", Icon: GraduationCap },
          { label: "Glint Games", to: "/workspace/library?collection=glint", Icon: GameController },
          { label: "Bookmarks", to: "/workspace/saved", active: true, Icon: BookmarkSimple },
          { label: "My Files", to: "/workspace/files", Icon: File }
        ]}
      />
      <nav className="sub-filter-pills" aria-label="Bookmarks">
        {[
          ["projects", "Projects"],
          ["organizer", "Opportunity Organizer"],
          ["people", "Creators"],
          ["resources", "Resources"],
          ["courses", "Courses"],
          ["products", "Product Wishlist"],
          ["searches", "Saved Searches"],
          ["following", "Following"]
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={tab === id ? "active" : ""}
            aria-pressed={tab === id}
            onClick={() => setParams({ tab: id }, { preventScrollReset: true })}
          >
            {label}
          </button>
        ))}
      </nav>
      {/* With nothing saved on this tab, the empty state says so; no "0 Saved" heading. */}
      {!["courses", "organizer", "searches", "following"].includes(tab) &&
        (tab === "projects"
          ? pages.projects?.total ?? projects.length
          : tab === "people"
            ? pages.people?.total ?? people.length
            : tab === "resources"
              ? resources.data?.total
              : tab === "products"
                ? products.data?.pages?.products?.total
                : undefined) !== 0 && (
        <h2 className="bookmarks-count">
          {tab === "projects"
            ? `${pages.projects?.total ?? projects.length} Saved Projects`
            : tab === "people"
              ? `${pages.people?.total ?? people.length} Saved Creators`
              : tab === "resources"
                ? resources.data
                  ? `${resources.data.total} Saved Resources`
                  : "Saved Resources"
                : tab === "products"
                  ? products.data?.pages?.products
                    ? `${products.data.pages.products.total} Products in Your Wishlist`
                    : "Product Wishlist"
                  : "Bookmarks"}
        </h2>
      )}
      {tab === "organizer" ? (
        <OpportunityOrganizer />
      ) : tab === "searches" ? (
        <SavedSearchList />
      ) : tab === "following" ? (
        <FollowingCreators />
      ) : tab === "projects" ? (
        projects.length ? (
          <div className="browse-grid saved-gallery">
            {projects.map(p => (
              <ProjectCard key={p.id} project={p} variant="gallery" />
            ))}
          </div>
        ) : (
          empty(
            data.saved.some(s => s.kind === "project")
              ? "Saved Projects Are Unavailable"
              : "No Saved Projects Yet",
            "/projects",
            "Find a Project"
          )
        )
      ) : tab === "people" ? (
        people.length ? (
          <div className="browse-grid saved-gallery">
            {people.map(p => (
              <PersonCard key={p.id} person={p} variant="gallery" />
            ))}
          </div>
        ) : (
          empty(
            data.saved.some(s => s.kind === "person")
              ? "Saved Profiles Are Unavailable"
              : "No Saved Creators Yet",
            "/people",
            "Find Creators"
          )
        )
      ) : tab === "courses" ? (
        <CourseBookmarkGallery />
      ) : tab === "resources" ? (
        <DataState
          loading={resources.loading}
          hasData={resources.data !== undefined}
          error={resources.error}
          retry={() => void resources.refresh()}
        >
          {resources.data?.items.length ? (
            <div className="feed">
              {resources.data.items.map(r => (
                <article className="panel" key={r.id}>
                  <h2>{r.available ? <Link to={recordPath("resources", r.id)}>{r.title}</Link> : r.title}</h2>
                  <p>{r.summary}</p>
                  <button
                    className="text-link quiet-link"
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
          {resources.data && (
            <PageNavigation {...resources.data} pending={resources.loading} onPage={selectPage} />
          )}
        </DataState>
      ) : tab === "products" ? (
        <DataState
          loading={products.loading}
          hasData={products.data !== undefined}
          error={products.error}
          retry={() => void products.refresh()}
        >
          {products.data?.products.length ? (
            <div className="browse-grid saved-gallery">
              {products.data.products.map(p => (
                <MarketCard key={p.id} product={p} variant="gallery" />
              ))}
            </div>
          ) : (
            empty("Your Wishlist Is Empty", "/marketplace", "Browse Products")
          )}
          {products.data?.pages?.products && (
            <PageNavigation
              {...products.data.pages.products}
              pending={products.loading}
              onPage={selectPage}
            />
          )}
        </DataState>
      ) : null}
    </div>
  );
}
