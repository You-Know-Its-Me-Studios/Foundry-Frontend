import { PageNavigation } from "../components/PageNavigation";
import { useState } from "react";
import { ScopedData } from "../app/data";
import { ActivityTimeline } from "../components/ActivityTimeline";
import { Link } from "../components/ApplicationNavigation";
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
  const releases = data.notifications
    .filter((n) => n.kind === "updates" && n.id.startsWith("market:"))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);
  return (
    <section className="mt operational-section">
      <div className="section-heading">
        <h2>Creator Releases</h2>
        <Link className="text-link" to="/workspace/following">
          Manage Following
        </Link>
      </div>
      {!releases.length && (
        <p className="muted">
          New releases from creators you follow appear here.
        </p>
      )}
      <ActivityTimeline
        entries={[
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
  const person = usePerson()!,
    task = useTask();
  const [creatorPage, setCreatorPage] = useState(1);
  const creators = useExpansion(`following:${person.id}:${creatorPage}`, () => market.saved({ collection: "stores", page: creatorPage, pageSize: 20 }));
  return (
    <>
      <PageHead
        variant="operational"
        title="Following Creators"
        actions={
          <Link className="text-link" to="/workspace">
            Back to Home
          </Link>
        }
      />
      <ErrorBox error={task.error} />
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
