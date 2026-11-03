import { PageNavigation } from "../components/PageNavigation";
import { useState } from "react";
import { ScopedData } from "../app/data";
import { ActivityTimeline } from "../components/ActivityTimeline";
import { Link } from "react-router-dom";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { marketplaceServices as market } from "../services/marketplace";
import { DataState } from "../components/ExpansionUI";
import { ErrorBox, PageHead } from "../components/ui";

export function FollowingActivity() {
  return <ScopedData scope="library" query={{ collection: "activity", pageSize: 5 }}><FollowingActivityBody /></ScopedData>;
}
function FollowingActivityBody() {
  const { data } = useApp();
  const updates = data.updates
    .filter(
      (u) =>
        u.status === "published" &&
        data.follows.some((f) => f.projectId === u.projectId),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);
  const releases = data.notifications
    .filter((n) => n.kind === "updates" && n.href.startsWith("/marketplace/"))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);
  return (
    <section className="mt operational-section">
      <div className="section-heading">
        <h2>Following</h2>
        <Link className="text-link" to="/workspace/following">
          Manage Following
        </Link>
      </div>
      {!updates.length && !releases.length && (
        <p className="muted">
          Updates from projects and creators you follow appear here.
        </p>
      )}
      <ActivityTimeline
        entries={[
          ...updates.map((u) => ({
            id: `update:${u.id}`,
            at: u.createdAt,
            title: u.title,
            body: u.body,
            label: "Project Update",
            href: `/projects/${u.projectId}#updates`,
          })),
          ...releases.map((n) => ({
            id: `release:${n.id}`,
            at: n.createdAt,
            title: n.title,
            body: n.body,
            label: "Release",
            href: n.href,
          })),
        ]}
      />
    </section>
  );
}

export function ManageFollowing() {
  const { data, services } = useApp(),
    person = usePerson()!,
    task = useTask();
  const [creatorPage, setCreatorPage] = useState(1);
  const creators = useExpansion(`following:${person.id}:${creatorPage}`, () => market.saved({ collection: "stores", page: creatorPage, pageSize: 20 }));
  const projects = data.projects.filter((p) =>
    data.follows.some((f) => f.projectId === p.id),
  );
  return (
    <>
      <PageHead
        variant="operational"
        title="Following"
        actions={
          <Link className="text-link" to="/workspace">
            Back to Home
          </Link>
        }
      />
      <ErrorBox error={task.error} />
      <section className="operational-section">
        <h2>Projects</h2>
        {projects.length ? (
          projects.map((p) => (
            <div className="setting-row" key={p.id}>
              <Link to={`/projects/${p.id}`}>{p.name}</Link>
              <button
                className="text-link"
                disabled={task.pending}
                onClick={() =>
                  void task.run(() => services.library.follow(p.id, false))
                }
              >
                Unfollow
              </button>
            </div>
          ))
        ) : (
          <p>No Followed Projects</p>
        )}
      </section>
      <section className="mt operational-section">
        <h2>Creators</h2>
        <DataState
          loading={creators.loading} hasData={creators.data !== undefined}
          error={creators.error}
          retry={() => void creators.refresh()}
        >
          {creators.data?.stores.length ? (
            creators.data.stores.map((s) => (
              <div className="setting-row" key={s.id}>
                <Link to={`/stores/${s.id}`}>{s.name}</Link>
                <button
                  className="text-link"
                  disabled={task.pending}
                  onClick={() =>
                    void task.run(async () => {
                      await market.follow(s.id, false);
                      await creators.refresh();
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
          {creators.data?.pages?.stores && <PageNavigation {...creators.data.pages.stores} pending={creators.loading} onPage={setCreatorPage} />}
        </DataState>
      </section>
      <Link className="text-link" to="/workspace/notifications/preferences">
        Notification Preferences
      </Link>
    </>
  );
}
