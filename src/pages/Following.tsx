import { PageNavigation } from "../components/PageNavigation";
import { useState } from "react";
import { Link } from "../components/ApplicationNavigation";
import { usePerson, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { marketplaceServices as market } from "../services/marketplace";
import { DataState } from "../components/ExpansionUI";
import { ErrorBox } from "../components/ui";

export function FollowingCreators() {
  const person = usePerson()!,
    task = useTask();
  const [creatorPage, setCreatorPage] = useState(1);
  const creators = useExpansion(`following:${person.id}:${creatorPage}`, () =>
    market.saved({ collection: "stores", page: creatorPage, pageSize: 20 })
  );
  return (
    <>
      <ErrorBox error={task.error} />
      <section className="operational-section">
        <h2>Creators</h2>
        <DataState
          loading={creators.loading}
          hasData={creators.data !== undefined}
          error={creators.error}
          retry={() => void creators.refresh()}
        >
          {creators.data?.stores.length ? (
            creators.data.stores.map(s => (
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
          {creators.data?.pages?.stores && (
            <PageNavigation
              {...creators.data.pages.stores}
              pending={creators.loading}
              onPage={setCreatorPage}
            />
          )}
        </DataState>
      </section>
      <Link className="text-link" to="/workspace/notifications/preferences">
        Notification Preferences
      </Link>
    </>
  );
}
