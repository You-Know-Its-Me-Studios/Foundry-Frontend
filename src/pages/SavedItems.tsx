import { Link, useSearchParams } from "react-router-dom";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { workspaceServices } from "../services/workspace";
import { marketplaceServices as market } from "../services/marketplace";
import { SavedSearchList } from "../components/SavedSearches";
import { WorkHub } from "./WorkHub";
import { MarketCard } from "../components/MarketplaceUI";
import { DataState } from "../components/ExpansionUI";
import {
  PageHead,
  Empty,
  PersonCard,
  ProjectCard,
  DateLabel,
} from "../components/ui";
export function SavedItems() {
  const { data } = useApp(),
    person = usePerson()!,
    task = useTask(),
    [params, setParams] = useSearchParams(),
    tab = params.get("tab") || "projects";
  const resources = useExpansion(`saved-resources:${person.id}`, () =>
      workspaceServices.resources(),
    ),
    products = useExpansion(`market-saved:${person.id}`, () => market.saved());
  const projects = data.projects.filter((p) =>
      data.saved.some((s) => s.kind === "project" && s.targetId === p.id),
    ),
    people = data.profiles.filter((p) =>
      data.saved.some((s) => s.kind === "person" && s.targetId === p.id),
    );
  const followed = data.projects.filter((p) =>
    data.follows.some((f) => f.projectId === p.id),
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
    <>
      <PageHead
        title="Saved"
        actions={
          projects.length > 0 && (
            <Link className="button subtle" to="/workspace/compare">
              Compare Opportunities
            </Link>
          )
        }
      />
      <nav className="tab-bar wrapped-tabs" aria-label="Saved Items">
        {[
          ["projects", "Projects"],
          ["people", "People"],
          ["resources", "Resources"],
          ["products", "Product Wishlist"],
          ["searches", "Searches & Alerts"],
          ["following", "Following"],
        ].map(([id, label]) => (
          <button
            key={id}
            className={tab === id ? "active" : ""}
            onClick={() => setParams({ tab: id })}
          >
            {label}
          </button>
        ))}
      </nav>
      {tab === "projects" ? (
        projects.length ? (
          <div className="project-grid">
            {projects.map((p) => (
              <ProjectCard key={p.id} project={p} />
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
          <div className="people-grid">
            {people.map((p) => (
              <PersonCard key={p.id} person={p} />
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
      ) : tab === "resources" ? (
        <DataState
          loading={resources.loading}
          error={resources.error}
          retry={() => void resources.refresh()}
        >
          {resources.data?.length ? (
            <div className="feed">
              {resources.data.map((r) => (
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
                    Remove from Saved
                  </button>
                </article>
              ))}
            </div>
          ) : (
            empty("No Saved Resources Yet", "/learning", "Explore Resources")
          )}
        </DataState>
      ) : tab === "products" ? (
        <DataState
          loading={products.loading}
          error={products.error}
          retry={() => void products.refresh()}
        >
          {products.data?.products.length ? (
            <div className="market-grid">
              {products.data.products.map((p) => (
                <MarketCard key={p.id} product={p} />
              ))}
            </div>
          ) : (
            empty("Your Wishlist Is Empty", "/marketplace", "Browse Products")
          )}
        </DataState>
      ) : tab === "searches" ? (
        <>
          <SavedSearchList />
          <section className="mt">
            <WorkHub section="alerts" />
          </section>
        </>
      ) : (
        <>
          <section>
            <h2>Projects You Follow</h2>
            {followed.length ? (
              followed.map((p) => (
                <div className="setting-row" key={p.id}>
                  <Link to={`/projects/${p.id}`}>{p.name}</Link>
                  <button
                    className="text-link"
                    disabled={task.pending}
                    onClick={() => void task.run(() => servicesFollow(p.id))}
                  >
                    Unfollow
                  </button>
                </div>
              ))
            ) : (
              <p>No Followed Projects</p>
            )}
          </section>
          <section className="mt">
            <h2>Creators You Follow</h2>
            <DataState
              loading={products.loading}
              error={products.error}
              retry={() => void products.refresh()}
            >
              {products.data?.stores.length ? (
                products.data.stores.map((s) => (
                  <div className="setting-row" key={s.id}>
                    <Link to={`/stores/${s.id}`}>{s.name}</Link>
                    <button
                      className="text-link"
                      disabled={task.pending}
                      onClick={() =>
                        void task.run(async () => {
                          await market.follow(s.id, false);
                          await products.refresh();
                        })
                      }
                    >
                      Unfollow
                    </button>
                  </div>
                ))
              ) : (
                <p>No Followed Creators</p>
              )}
            </DataState>
          </section>
          <section className="mt">
            <h2>Project Updates</h2>
            {data.updates
              .filter(
                (u) =>
                  u.status === "published" &&
                  followed.some((p) => p.id === u.projectId),
              )
              .map((u) => (
                <article className="panel" key={u.id}>
                  <Link
                    className="text-link"
                    to={`/projects/${u.projectId}#updates`}
                  >
                    {u.title}
                  </Link>
                  <p>{u.body}</p>
                  <DateLabel value={u.createdAt} />
                </article>
              ))}
          </section>
          <Link className="text-link" to="/workspace/notifications/preferences">
            Manage Update Notifications
          </Link>
        </>
      )}
    </>
  );
}
async function servicesFollow(id: string) {
  const { services } = await import("../services");
  return services.library.follow(id, false);
}
