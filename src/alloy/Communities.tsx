import { alloyPath, legacyAlloyPath } from "../domain/origins";
import { useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import {
  CheckCircle,
  LockSimple,
  MagnifyingGlass,
  Plus,
  SlidersHorizontal,
  Stack,
  UsersThree,
  X
} from "@phosphor-icons/react";
import { usePerson } from "../app/state";
import { alloyApi } from "./api";
import { useAction, useAlloy, useResource, errorText } from "./state";
import { useAlloyPreferences } from "./preferences";
import {
  CommunityArtwork,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  PageTitle,
  Select,
  spaceTypeLabel,
  spacePurposeLabel,
  membershipLabels
} from "./ui";

import { discoveryJoiningLabels } from "./communityShared";
import "./hubs.css";

function useHubsEntry() {
  const location = useLocation(),
    navigate = useNavigate(),
    person = usePerson(),
    { refresh } = useAlloy();
  const personId = person?.id;
  const { preferences } = useAlloyPreferences();
  const initial = useRef({
    profileId: personId,
    completed: preferences.hubsEntryCompleted === true
  });
  if (initial.current.profileId !== personId)
    initial.current = { profileId: personId, completed: preferences.hubsEntryCompleted === true };
  const generic =
    /^\/alloy\/communities\/?$/.test(legacyAlloyPath(location.pathname)) &&
    !location.search &&
    !location.hash;
  const needed = generic && !initial.current.completed && !!personId;
  const [attempt, setAttempt] = useState(0),
    [state, setState] = useState({ loading: needed, error: "" });
  const pending = useRef<{
    profileId: string;
    attempt: number;
    promise: ReturnType<typeof alloyApi.enterHubs>;
  } | null>(null);
  useEffect(() => {
    if (!needed || !personId) return;
    let current = true;
    setState({ loading: true, error: "" });
    // Reuse only this mounted visit's request through Strict Mode effect replay.
    // Server-side membership and the account marker remain authoritative.
    if (
      !pending.current ||
      pending.current.profileId !== personId ||
      pending.current.attempt !== attempt
    )
      pending.current = { profileId: personId, attempt, promise: alloyApi.enterHubs() };
    const operation = pending.current;
    void operation.promise.then(
      result => {
        if (initial.current.profileId === operation.profileId && result.entryCompleted)
          initial.current.completed = true;
        if (pending.current === operation) pending.current = null;
        if (!current || initial.current.profileId !== operation.profileId) return;
        setState({ loading: false, error: "" });
        if (result.redirectCommunityId) {
          navigate(
            alloyPath(`/alloy/communities/${encodeURIComponent(result.redirectCommunityId)}`),
            { replace: true }
          );
          void refresh();
        }
      },
      error => {
        if (current) setState({ loading: false, error: errorText(error) });
      }
    );
    return () => {
      current = false;
    };
  }, [needed, personId, attempt, navigate, refresh]);
  return {
    loading: needed && state.loading,
    error: generic ? state.error : "",
    retry: () => {
      setState({ loading: true, error: "" });
      setAttempt(value => value + 1);
    }
  };
}

export function Communities() {
  const { home, refresh } = useAlloy(),
    paging = useAction();
  const entry = useHubsEntry();
  const [params, setParams] = useSearchParams();
  const query = params.get("q") || "",
    scope = params.get("view") === "joined" ? "joined" : "explore";
  const [input, setInput] = useState(query),
    [filtersOpen, setFiltersOpen] = useState(false);
  const action = useAction(refresh);
  const joining =
    scope === "explore" && Object.hasOwn(discoveryJoiningLabels, params.get("joining") || "")
      ? (params.get("joining") as keyof typeof discoveryJoiningLabels)
      : undefined;
  const filters = {
    q: query.trim() || undefined,
    template: params.get("type") || undefined,
    visibility: joining
  };
  const collection = scope === "joined" ? "hubs" : "discover";
  const results = useResource(
    signal => alloyApi.navigation(collection, filters, signal),
    `alloy-search:hubs:${scope}:${query}:${filters.template || ""}:${filters.visibility || ""}`,
    { searchOnly: true, enabled: !entry.loading }
  );
  useEffect(() => setInput(query), [query]);
  function updateFilter(key: string, value: string) {
    const next = new URLSearchParams(params);
    value ? next.set(key, value) : next.delete(key);
    setParams(next, { preventScrollReset: true });
  }
  async function moreSearch() {
    if (!results.data?.next) return;
    await results.loadMore(
      signal => alloyApi.navigation(collection, { ...filters, after: results.data?.next }, signal),
      (previous, page) =>
        previous
          ? {
              ...page,
              communities: [
                ...new Map(
                  [...previous.communities, ...page.communities].map(hub => [hub.id, hub])
                ).values()
              ]
            }
          : page
    );
  }
  const hubs = results.data?.communities || [];
  if (entry.loading)
    return (
      <div className="alloy-page alloy-hub-directory">
        <PageTitle title="Hubs" />
        <Loading page label="Opening Hubs…" />
      </div>
    );
  return (
    <div className="alloy-page alloy-hub-directory">
      <PageTitle
        title={scope === "joined" ? "Your Hubs" : "Explore Hubs"}
        description="Find the people and spaces you want to build with."
      >
        <Link className="alloy-primary" to={alloyPath("/alloy/communities/new")}>
          <Plus size={18} /> Create a Hub
        </Link>
      </PageTitle>
      <ErrorNotice error={entry.error} retry={entry.retry} />
      <div className="alloy-hub-directory-toolbar">
        <form
          className="alloy-hub-search"
          onSubmit={event => {
            event.preventDefault();
            updateFilter("q", input.trim());
          }}
        >
          <MagnifyingGlass size={21} />
          <input
            aria-label="Search Hubs"
            placeholder="Search Hubs"
            maxLength={200}
            value={input}
            onChange={event => setInput(event.target.value)}
          />
          {input && (
            <button
              type="button"
              className="alloy-icon"
              aria-label="Clear Hub Search"
              onClick={() => {
                setInput("");
                updateFilter("q", "");
              }}
            >
              <X size={18} />
            </button>
          )}
        </form>
        <div className="alloy-hub-directory-scope" aria-label="Hub Collection">
          {(
            [
              ["explore", "Explore"],
              ["joined", "Your Hubs"]
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={scope === value}
              onClick={() => {
                const next = new URLSearchParams(params);
                if (value === "joined") {
                  next.set("view", value);
                  next.delete("joining");
                } else next.delete("view");
                setParams(next, { preventScrollReset: true });
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="alloy-secondary"
          aria-expanded={filtersOpen}
          aria-controls="alloy-hub-filters"
          onClick={() => setFiltersOpen(value => !value)}
        >
          <SlidersHorizontal size={20} />
          Filters
        </button>
      </div>
      {filtersOpen && (
        <div id="alloy-hub-filters" className="alloy-hub-directory-filters">
          <Field label="Hub Type">
            <Select
              value={params.get("type") || ""}
              onChange={event => updateFilter("type", event.target.value)}
            >
              <option value="">All Types</option>
              {(home?.templates || []).map(template => (
                <option key={template.id} value={template.id}>
                  {template.name}
                </option>
              ))}
            </Select>
          </Field>
          {scope === "explore" && (
            <Field label="Joining">
              <Select
                value={joining || ""}
                onChange={event => updateFilter("joining", event.target.value)}
              >
                <option value="">All Joining Options</option>
                {Object.entries(discoveryJoiningLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>
      )}
      <ErrorNotice
        error={paging.error || results.error || action.error}
        retry={() => void results.refresh()}
      />
      {results.loading && !results.data ? (
        <Loading label={query ? "Searching Hubs…" : "Loading Hubs…"} />
      ) : hubs.length ? (
        <div className="alloy-hub-cards">
          {hubs.map(community => (
            <article className="alloy-hub-card" key={community.id}>
              <Link
                className="alloy-hub-card-main"
                to={alloyPath(`/alloy/communities/${community.id}`)}
              >
                <div className="alloy-hub-card-artwork">
                  {community.artworkMediaId ? (
                    <CommunityArtwork mediaId={community.artworkMediaId} name={community.name} />
                  ) : (
                    <UsersThree size={42} weight="light" />
                  )}
                </div>
                <div>
                  <h2>{community.name}</h2>
                  <span className="alloy-hub-type">{spaceTypeLabel(community.template)}</span>
                  <p>
                    {community.description ||
                      spacePurposeLabel(community, home?.templates) ||
                      "A place to share the conversation and the work."}
                  </p>
                </div>
              </Link>
              <footer>
                <span data-joined={!!community.joined}>
                  {community.joined ? (
                    <CheckCircle size={21} weight="fill" />
                  ) : community.visibility === "public" ? (
                    <UsersThree size={21} />
                  ) : (
                    <LockSimple size={21} />
                  )}
                  {community.joined ? "Joined" : membershipLabels[community.visibility]}
                </span>
                {/* A joined Hub opens from the card itself. */}
                {community.joined ? null : community.visibility === "private" ? (
                  <Link
                    className="alloy-secondary"
                    to={alloyPath(`/alloy/communities/${community.id}`)}
                  >
                    Open Hub
                  </Link>
                ) : (
                  <button
                    className="alloy-primary"
                    disabled={action.pending || community.requested}
                    onClick={() =>
                      void action.run(async () => {
                        await alloyApi.communityAction(community.id, "join");
                        await results.refresh();
                      })
                    }
                  >
                    {community.requested
                      ? "Requested"
                      : community.visibility === "restricted"
                        ? "Request to Join"
                        : "Join Hub"}
                  </button>
                )}
              </footer>
            </article>
          ))}
        </div>
      ) : (
        !results.error &&
        (query || params.has("type") || joining ? (
          <Empty icon={MagnifyingGlass} title="No Hubs Match These Filters">
            <p>Try different words or clear the filters to see more Hubs.</p>
            <button
              type="button"
              className="alloy-secondary"
              onClick={() => {
                const next = new URLSearchParams(params);
                next.delete("q");
                next.delete("type");
                next.delete("joining");
                setInput("");
                setParams(next, { preventScrollReset: true });
              }}
            >
              Clear Search and Filters
            </button>
          </Empty>
        ) : (
          <Empty
            icon={Stack}
            title={scope === "joined" ? "You Haven’t Joined a Hub Yet" : "Your Next Hub Starts Here"}
          >
            <p>
              Create a team, community, or study group. You can shape its rooms and roles as you go.
            </p>
            <Link className="alloy-secondary" to={alloyPath("/alloy/communities/new")}>
              Create Your First Hub
            </Link>
          </Empty>
        ))
      )}
      {results.data?.next && (
        <button
          className="alloy-secondary"
          disabled={paging.pending}
          onClick={() => void paging.run(moreSearch)}
        >
          More Hubs
        </button>
      )}
    </div>
  );
}
