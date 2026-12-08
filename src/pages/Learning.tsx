import {
  BrowseChoices as MultiSelect,
  BrowseDisciplines as DisciplineSelect
} from "../components/browse/BrowseFilters";
import {
  BrowseHeader,
  BrowseLayout,
  BrowseToolbar,
  BrowseFilterToggle
} from "../components/browse/BrowseLayout";
import { ActiveFilters } from "../components/LiveControls";
import { PageFrame } from "../components/PageFrame";
import { RelatedData } from "../app/data";
import { BeginnerPaths } from "./BeginLearning";
import { LearningEmpty } from "../courses/LearningEmpty";
import { LearningNavigation } from "../courses/LearningNavigation";
import { ResourcesDirectory, SessionsDirectory } from "../components/LearningDirectory";
import { PageNavigation } from "../components/PageNavigation";
import { DIRECTORY_PAGE_SIZE } from "../app/pageResources";
import { useEffect, useState } from "react";
import { SponsoredSlot } from "../components/SponsoredSlot";
import { useLocation, useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { ArrowUpRight, MagnifyingGlass, Plus } from "@/components/icons";
import { useExpansion, expansionServices } from "../app/expansion";
import { useApp, usePerson } from "../app/state";
import {
  LEARNING_TABS,
  RESOURCE_TYPES,
  SESSION_TYPES,
  directoryCountLabel
} from "../domain/learning";
import type {
  CommunityKind,
  CommunityFilters,
  LearningResource,
  LearningSession,
  Money,
  RecordBase
} from "../domain/expansion";
type DirectoryRecord = RecordBase & {
  kind?: string;
  status?: string;
  price?: Money;
  tool?: string;
  startsAt?: string;
};
import { authenticationPath } from "../domain/application";
import { categoryOptions } from "../components/ProfileFeatures";
import { Empty, Field, PageHead, DateLabel } from "../components/ui";
import { DataState, label, recordPath, dollars } from "../components/ExpansionUI";
export function Learning({
  kind = "resources",
  challenges = false
}: {
  kind?: CommunityKind;
  challenges?: boolean;
}) {
  const [params, setParams] = useSearchParams(),
    person = usePerson(),
    location = useLocation();
  const app = useApp();
  const publicBrowse = kind === "resources" || kind === "sessions";
  const Header = publicBrowse ? BrowseHeader : PageHead;
  const [browseFiltersOpen, setBrowseFiltersOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(
    () => app.publicPresentation || typeof window === "undefined" || window.matchMedia("(min-width:901px)").matches
  );
  useEffect(() => {
    const media = window.matchMedia("(min-width:901px)"),
      change = () => setFiltersOpen(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  const get = (key: string) => params.get(key)?.split(",").filter(Boolean) || [];
  const set = (key: string, value: string | string[]) => {
    const next = new URLSearchParams(params);
    const v = Array.isArray(value) ? value.join(",") : value;
    if (v) next.set(key, v);
    else next.delete(key);
    next.delete("page");
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const f: CommunityFilters = {
    scope: "directory",
    ...(kind === "sessions"
      ? {
          sessionGroup: challenges ? ("challenges" as const) : ("sessions" as const)
        }
      : {}),
    ...(kind === "sessions" && !challenges ? { upcoming: true } : {}),
    q: params.get("q")?.trim() || undefined,
    kind: challenges ? "challenge" : params.get("kind") || undefined,
    discipline: get("disciplines"),
    categories: get("categories"),
    access: get("access"),
    difficulty: get("difficulty"),
    tools: get("tools"),
    page: Number(params.get("page") || 1),
    pageSize: DIRECTORY_PAGE_SIZE,
    sort: params.get("sort") === "title" ? "title" : "recent"
  };
  const state = useExpansion(
    `learning:${kind}:${challenges}:${params}`,
    () => expansionServices.community.list(kind, f),
    { searchOnly: publicBrowse }
  );
  const filtered = ["q", "kind", "disciplines", "categories", "access", "difficulty", "tools"].some(
    key => get(key).some(value => value.trim())
  );
  const canHost = !!person && !!app.account?.emailVerified && !app.appLoading;
  const directory = LEARNING_TABS[kind as keyof typeof LEARNING_TABS];
  const heading =
    kind === "sessions" ? (challenges ? "Challenges" : "Sessions") : directory?.title || "Learning";
  const canCreate = kind !== "partners";
  const createLabel =
    kind === "resources"
      ? "Create Resource"
      : kind === "partners"
          ? "Add Tool"
          : challenges
            ? "Create a Challenge"
            : "Host a Session";
  const entry = (challenge = false) => {
    const path = `/workspace/editor/${kind}/new?returnTo=${encodeURIComponent(location.pathname + location.search)}${kind === "sessions" ? `&sessionType=${challenge ? "challenge" : "demonstration"}` : ""}`;
    return person ? path : `/register?next=${encodeURIComponent(path)}`;
  };
  const sorting = (
    <label className="browse-sort">
      Sort By{" "}
      <select aria-label="Sort By" value={f.sort} onChange={e => set("sort", e.target.value)}>
        <option value="recent">Recently Updated</option>
        <option value="title">Title</option>
      </select>
    </label>
  );
  const resultCount = state.data && (
    <p className="browse-result-count" role="status">
      {state.data.total}{" "}
      {kind === "sessions"
        ? challenges
          ? state.data.total === 1
            ? "Challenge"
            : "Challenges"
          : state.data.total === 1
            ? "Session"
            : "Sessions"
        : directoryCountLabel(kind, state.data.total)}
    </p>
  );
  const filters = (
    <>
      {kind === "resources" && (
        <>
          <Field label="Resource Type">
            <select value={f.kind || ""} onChange={e => set("kind", e.target.value)}>
              <option value="">All Types</option>
              {RESOURCE_TYPES.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
          <DisciplineSelect value={f.discipline || []} onChange={v => set("disciplines", v)} />
          <MultiSelect
            label="Project Categories"
            options={categoryOptions}
            value={f.categories || []}
            onChange={v => set("categories", v)}
            searchable
          />
          <MultiSelect
            label="Access"
            options={["free", "paid", "plus"].map(value => ({
              value,
              label: label(value)
            }))}
            value={f.access || []}
            onChange={v => set("access", v)}
          />
          <MultiSelect
            label="Difficulty"
            sort={false}
            options={["introductory", "intermediate", "advanced"].map(value => ({
              value,
              label: label(value)
            }))}
            value={f.difficulty || []}
            onChange={v => set("difficulty", v)}
          />
          <Field label="Tools">
            <input
              value={params.get("tools") || ""}
              onChange={e => set("tools", e.target.value)}
              placeholder="TypeScript, Blender"
            />
          </Field>
        </>
      )}
      {kind === "sessions" && challenges && (
        <MultiSelect
          label="Access"
          options={[
            { value: "free", label: "Free" },
            { value: "paid", label: "Paid" }
          ]}
          value={f.access || []}
          onChange={value => set("access", value)}
        />
      )}
      {kind === "sessions" && !challenges && (
        <Field label="Session Type">
          <select value={f.kind || ""} onChange={event => set("kind", event.target.value)}>
            <option value="">All Types</option>
            {SESSION_TYPES.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
      )}
      <button className="text-link" onClick={() => setParams({}, { preventScrollReset: true })}>
        Reset Filters
      </button>
    </>
  );
  const results = (
    <section>
      {publicBrowse && (
        <ActiveFilters
          parameterLabels={{
            q: "Search",
            kind: "Type",
            access: "Access",
            difficulty: "Difficulty",
            tools: "Tool"
          }}
        />
      )}
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        retainContent={publicBrowse}
        error={state.error}
        retry={() => void state.refresh()}
        loadingLabel={`Loading ${heading}…`}
      >
        {state.data && !publicBrowse && (
          <div className="results-toolbar">
            <p role="status">
              {state.data.total} {directoryCountLabel(kind, state.data.total)}
            </p>
            <label>
              Sort By{" "}
              <select aria-label="Sort By" value={f.sort} onChange={e => set("sort", e.target.value)}>
                <option value="recent">Recently Updated</option>
                <option value="title">Title</option>
              </select>
            </label>
          </div>
        )}
        {state.data &&
          (!state.data.items.length ? (
            !filtered && !state.data.total && (kind === "resources" || kind === "sessions") ? (
              <div className="learning-empty">
                <Empty
                  icon="learning"
                  title={
                    kind === "sessions"
                      ? challenges
                        ? "No challenges available yet."
                        : "No upcoming sessions"
                      : directory?.empty || "No resources available yet."
                  }
                  body={
                    kind === "sessions"
                      ? challenges
                        ? "Self-paced practice prompts and build exercises from community creators appear here once published."
                        : "Live workshops, build critiques, and office hours hosted by Foundry builders appear here once scheduled."
                      : "Start with the beginner guides below while community tutorials, templates, and walkthroughs arrive, or publish your own guide."
                  }
                  action={
                    !person ? (
                      <Link className="button" to={authenticationPath("/register", "foundry")}>
                        Create Free Account
                      </Link>
                    ) : kind === "sessions" && !challenges ? (
                      canHost && !state.loading && !state.error && f.page === 1 ? (
                        <Link className="button subtle" to={entry()}>
                          Host a Session
                        </Link>
                      ) : undefined
                    ) : (
                      <Link className="button subtle" to={entry(challenges)}>
                        {createLabel}
                      </Link>
                    )
                  }
                />
              </div>
            ) : (
              <LearningEmpty
                title={
                  kind === "sessions"
                    ? challenges
                      ? "No challenges available yet."
                      : "No upcoming sessions"
                    : directory?.empty || "No Hubs available yet."
                }
                matching={
                  kind === "sessions"
                    ? challenges
                      ? "No matching challenges"
                      : "No matching sessions"
                    : kind === "resources"
                      ? "No matching resources"
                      : "No matching results"
                }
                filtered={filtered}
                pageEmpty={state.data.total > 0}
                startSessionTo={
                  kind === "sessions" &&
                  !challenges &&
                  canHost &&
                  !state.loading &&
                  !state.error &&
                  state.data.total === 0 &&
                  f.page === 1
                    ? entry()
                    : undefined
                }
              />
            )
          ) : (
            <>
              {kind === "resources" ? (
                <ResourcesDirectory resources={state.data.items as LearningResource[]} />
              ) : kind === "sessions" ? (
                <SessionsDirectory
                  sessions={state.data.items as LearningSession[]}
                  challenges={challenges}
                />
              ) : (
                <div className="directory-list">
                  {state.data.items.map((r: DirectoryRecord) => (
                    <article key={r.id} className="record-row">
                      <div>
                        <div className="tags">
                          {r.demo && <span>Sample</span>}
                          <span>{label(r.kind || r.status || "published")}</span>
                          {r.price && (
                            <span>{r.price.amount ? dollars(r.price.amount) : "Free"}</span>
                          )}
                        </div>
                        <h2>
                          <Link to={recordPath(kind, r.id)}>{r.title}</Link>
                        </h2>
                        {kind === "partners" && r.tool && r.tool !== r.title && (
                          <p className="small muted">{r.tool}</p>
                        )}
                        <p>{r.summary}</p>
                        {r.startsAt && <DateLabel value={r.startsAt} />}
                      </div>
                      <ArrowUpRight size={20} />
                    </article>
                  ))}
                </div>
              )}
              <PageNavigation
                page={state.data.page}
                pageSize={state.data.pageSize}
                total={state.data.total}
                pending={state.loading}
                label="Results Pagination"
                onPage={value => {
                  const next = new URLSearchParams(params);
                  if (value > 1) next.set("page", String(value));
                  else next.delete("page");
                  setParams(next);
                }}
              />
            </>
          ))}
      </DataState>
    </section>
  );
  const Container = publicBrowse ? PageFrame : "div";
  return (
    <RelatedData related={state.data?.related}>
      <Container
        className={
          publicBrowse
            ? "browse-page browse-learning-page"
            : "container section expansion-page learning-page"
        }
      >
        <LearningNavigation
          active={kind === "partners" ? "tools" : kind === "sessions" ? (challenges ? "challenges" : "sessions") : "resources"}
        />
        <Header
          {...(!publicBrowse ? { eyebrow: "Community" } : {})}
          title={heading}
          body={
            kind === "sessions"
              ? challenges
                ? "Learning materials for practicing at your own pace."
                : "Live, interactive sessions."
              : directory?.intro
          }
          actions={
            canCreate ? (
              <>
                <Link className="button subtle browse-mobile-hide-create" to={entry(challenges)}>
                  {createLabel}
                  <Plus size={17} />
                </Link>
              </>
            ) : undefined
          }
        />
        {!!state.data?.items.length && (
          <SponsoredSlot
            placement="learning"
            categories={params.get("categories")?.split(",") || []}
            disciplines={params.get("disciplines")?.split(",") || []}
          />
        )}

        {publicBrowse ? (
          <BrowseLayout
            open={browseFiltersOpen}
            onClose={() => setBrowseFiltersOpen(false)}
            filters={filters}
          >
            <BrowseToolbar>
              <label className="browse-search">
                <MagnifyingGlass size={17} />
                <span className="sr-only">Search {heading}</span>{" "}
                <input
                  value={params.get("q") || ""}
                  onChange={e => set("q", e.target.value)}
                  placeholder={
                    kind === "sessions"
                      ? challenges
                        ? "Search Challenges"
                        : "Search Sessions"
                      : directory?.search || "Search Hubs"
                  }
                />
              </label>
              <BrowseFilterToggle
                open={browseFiltersOpen}
                onClick={() => setBrowseFiltersOpen(true)}
                count={[...params]
                  .filter(([key]) => !["q", "sort", "page"].includes(key))
                  .reduce((count, [, value]) => count + value.split(",").filter(Boolean).length, 0)}
              />
              {sorting}
              {resultCount}
            </BrowseToolbar>
            {results}
          </BrowseLayout>
        ) : (
          <>
            <div className="directory-search">
              {" "}
              <Field label="Search">
                <div className="search-input">
                  <MagnifyingGlass size={18} />
                  <input
                    value={params.get("q") || ""}
                    onChange={e => set("q", e.target.value)}
                    placeholder={directory?.search || "Search Hubs"}
                  />
                </div>
              </Field>
            </div>
            <div className="learning-layout">
              <details
                className="learning-filters"
                open={filtersOpen}
                onToggle={event => setFiltersOpen(event.currentTarget.open)}
              >
                <summary>Filters</summary>
                {filters}
              </details>
              {results}
            </div>
          </>
        )}

        {kind === "resources" && !params.size && <BeginnerPaths />}
      </Container>
    </RelatedData>
  );
}
