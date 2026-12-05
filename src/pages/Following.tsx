import { PageNavigation } from "../components/PageNavigation";
import { useState } from "react";
import { Link } from "../components/ApplicationNavigation";
import { usePerson, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { marketplaceServices as market } from "../services/marketplace";
import { storeInitials } from "../domain/marketplace";
import { DataState } from "../components/ExpansionUI";
import { ErrorBox } from "../components/ui";
import "./foundry-workspace.css";
import "./foundry-bookmarks.css";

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
      <section className="following-creators" aria-labelledby="following-creators-title">
        <h2 id="following-creators-title">Creators</h2>
        <DataState
          loading={creators.loading}
          hasData={creators.data !== undefined}
          error={creators.error}
          retry={() => void creators.refresh()}
        >
          {creators.data?.stores.length ? (
            <div className="following-list">
              {creators.data.stores.map(s => (
                <div className="following-row" key={s.id}>
                  <span className="following-initials" aria-hidden="true">
                    {storeInitials(s.name)}
                  </span>
                  <div className="following-copy">
                    <Link to={`/stores/${s.id}`}>{s.name}</Link>
                    {s.description && <p>{s.description}</p>}
                  </div>
                  <button
                    className="button subtle small"
                    aria-label={`Unfollow ${s.name}`}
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
              ))}
            </div>
          ) : (
            <p className="following-empty">No Followed Creators</p>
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
      <Link className="text-link quiet-link" to="/workspace/notifications/preferences">
        Notification Preferences
      </Link>
    </>
  );
}
