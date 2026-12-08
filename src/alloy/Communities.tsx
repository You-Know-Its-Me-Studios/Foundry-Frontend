import { alloyPath } from "../domain/origins";
import { useEffect, useId, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import {
  CheckCircle,
  LockSimple,
  MagnifyingGlass,
  Plus,
  SlidersHorizontal,
  Stack,
  UsersThree,
  X
} from "@/components/icons";
import { alloyApi } from "./api";
import { useAction, useAlloy, useResource } from "./state";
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
import { useAlloyBreadcrumbs } from "./PageContext";
import "./hubs.css";

const hubTypeLabel = (template?: string) =>
  template === "project" ? "Team Hub" : spaceTypeLabel(template);

export function Communities() {
  const { home, refresh } = useAlloy(),
    paging = useAction();
  const [params, setParams] = useSearchParams();
  const query = params.get("q") || "",
    scope = params.get("view") === "joined" ? "joined" : "explore";
  const [input, setInput] = useState(query),
    [filtersOpen, setFiltersOpen] = useState(false),
    searchId = useId();
  const action = useAction(refresh);
  // "Hubs / Explore" would lead back to this same page; its title names the place on its own.
  useAlloyBreadcrumbs([]);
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
    { searchOnly: true }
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
  return (
    <div className="alloy-page alloy-pane-page alloy-hub-directory">
      <PageTitle
        title={scope === "joined" ? "Your Hubs" : "Explore Hubs"}
        description="Find a Hub to join, or create your own."
      >
        <Link className="alloy-primary" to={alloyPath("/alloy/communities/new")}>
          <Plus size={16} /> Create a Hub
        </Link>
      </PageTitle>
      <div className="alloy-pane-body alloy-hub-directory-body">
        <div className="alloy-hub-directory-toolbar">
          <form
            className="alloy-hub-directory-search"
            onSubmit={event => {
              event.preventDefault();
              updateFilter("q", input.trim());
            }}
          >
            <label htmlFor={searchId}>Search Hubs</label>
            <div className="alloy-hub-directory-search-field">
              <MagnifyingGlass size={16} aria-hidden="true" />
              <input
                id={searchId}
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
                  <X size={16} />
                </button>
              )}
            </div>
          </form>
          <div className="alloy-hub-directory-scope" role="group" aria-label="Hub Collection">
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
            <SlidersHorizontal size={16} />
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
                    {template.id === "project" ? "Team Hub" : template.name}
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
          <div className="alloy-hub-list">
            {hubs.map(community => (
              <article className="alloy-hub-row" key={community.id}>
                <Link
                  className="alloy-hub-row-main"
                  to={alloyPath(`/alloy/communities/${community.id}`)}
                >
                  <div className="alloy-hub-row-artwork">
                    {community.artworkMediaId ? (
                      <CommunityArtwork mediaId={community.artworkMediaId} name={community.name} />
                    ) : (
                      <UsersThree size={20} />
                    )}
                  </div>
                  <div className="alloy-hub-row-copy">
                    <h2>{community.name}</h2>
                    <div className="alloy-hub-row-meta">
                      <span className="alloy-hub-type">{hubTypeLabel(community.template)}</span>
                      {typeof community.memberCount === "number" && (
                        <span className="alloy-hub-row-members">
                          <UsersThree size={14} aria-hidden="true" />
                          {community.memberCount}{" "}
                          {community.memberCount === 1 ? "member" : "members"}
                        </span>
                      )}
                    </div>
                    <p>
                      {community.description ||
                        spacePurposeLabel(community, home?.templates) ||
                        "No description yet."}
                    </p>
                  </div>
                </Link>
                <footer>
                  <span data-joined={!!community.joined}>
                    {community.joined ? (
                      <CheckCircle size={14} weight="fill" />
                    ) : community.visibility === "public" ? (
                      <UsersThree size={14} />
                    ) : (
                      <LockSimple size={14} />
                    )}
                    {community.joined ? "Joined" : membershipLabels[community.visibility]}
                  </span>
                  {community.joined || community.visibility === "private" ? (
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
              title={scope === "joined" ? "You Haven’t Joined a Hub Yet" : "No Hubs Yet"}
            >
              <p>
                Create a Hub for a team, community, or study group. You can add rooms and edit roles
                later.
              </p>
              <Link className="alloy-secondary" to={alloyPath("/alloy/communities/new")}>
                Create Your First Hub
              </Link>
            </Empty>
          ))
        )}
        {results.data?.next && (
          <button
            className="alloy-secondary alloy-hub-directory-more"
            disabled={paging.pending}
            onClick={() => void paging.run(moreSearch)}
          >
            More Hubs
          </button>
        )}
      </div>
    </div>
  );
}
