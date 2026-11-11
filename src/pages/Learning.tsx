import {
  BrowseChoices as MultiSelect,
  BrowseDisciplines as DisciplineSelect,
} from "../components/browse/BrowseFilters";
import {
  BrowseHeader,
  BrowseLayout,
  BrowseToolbar,
  BrowseFilterToggle,
} from "../components/browse/BrowseLayout";
import { FoundryHubCard } from "../components/FoundryHubCard";
import { ActiveFilters } from "../components/LiveControls";
import { PageFrame } from "../components/PageFrame";
import { RelatedData } from "../app/data";
import { BeginnerPaths } from "./BeginLearning";
import { LearningEmpty } from "../courses/LearningEmpty";
import { LearningNavigation } from "../courses/LearningNavigation";
import { SessionCard } from "../components/SessionCard";
import { useEffect, useState } from "react";
import { SponsoredSlot } from "../components/SponsoredSlot";
import { useLocation, useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import {
  ArrowRight,
  ArrowUpRight,
  MagnifyingGlass,
  Plus,
} from "@phosphor-icons/react";
import { useExpansion, expansionServices } from "../app/expansion";
import { useApp, usePerson } from "../app/state";
import {
  LEARNING_TABS,
  RESOURCE_TYPES,
  SESSION_TYPES,
  directoryCountLabel,
} from "../domain/learning";
import type {
  CommunityKind,
  CommunityFilters,
  LearningResource,
} from "../domain/expansion";
import { categoryOptions } from "../components/ProfileFeatures";
import { Field, PageHead, DateLabel } from "../components/ui";
import {
  DataState,
  ResourceCard,
  label,
  recordPath,
  dollars,
} from "../components/ExpansionUI";
export function Learning({
  kind = "resources",
  challenges = false,
}: {
  kind?: CommunityKind;
  challenges?: boolean;
}) {
  const [params, setParams] = useSearchParams(),
    person = usePerson(), location = useLocation();
  const app = useApp();
  const publicBrowse = kind === "resources" || kind === "sessions" || kind === "crews";
  const Header = publicBrowse ? BrowseHeader : PageHead;
  const [browseFiltersOpen, setBrowseFiltersOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(
    () => typeof window === "undefined" || window.matchMedia("(min-width:901px)").matches,
  );
  useEffect(() => {
    const media = window.matchMedia("(min-width:901px)"),
      change = () => setFiltersOpen(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  const get = (key: string) =>
    params.get(key)?.split(",").filter(Boolean) || [];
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
          sessionGroup: challenges
            ? ("challenges" as const)
            : ("sessions" as const),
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
    pageSize: 9,
    sort: params.get("sort") === "title" ? "title" : "recent",
  };
  const state = useExpansion(`learning:${kind}:${challenges}:${params}`, () =>
    expansionServices.community.list(kind, f),
    { searchOnly: publicBrowse },
  );
  const account = useExpansion(`learning-account:${person?.id}`, async () =>
    person ? expansionServices.commerce.account() : undefined,
  );
  const filtered = ["q", "kind", "disciplines", "categories", "access", "difficulty", "tools"].some(key => get(key).some(value => value.trim()));
  const canHost = !!person && !!app.account?.emailVerified && !app.account.onboardingRequired && !app.appLoading;
  const directory = LEARNING_TABS[kind as keyof typeof LEARNING_TABS];
  const heading =
    kind === "sessions"
      ? challenges
        ? "Challenges"
        : "Sessions"
      : kind === "reviews"
        ? "Previous Feedback Requests"
        : directory?.title || "Hubs";
  const canCreate = kind !== "partners" || !!account.data?.administrator;
  const createLabel =
    kind === "resources"
      ? "Create Resource"
      : kind === "reviews"
        ? "Request Feedback in Alloy"
        : kind === "crews"
          ? "Create a Hub"
          : kind === "partners"
            ? "Add Tool"
            : challenges
              ? "Create a Challenge"
              : "Host a Session";
  const entry = (challenge = false) => {
    if (kind === "reviews") return "/alloy/messages";
    const path = `/workspace/editor/${kind}/new?returnTo=${encodeURIComponent(location.pathname + location.search)}${kind === "sessions" ? `&sessionType=${challenge ? "challenge" : "demonstration"}` : ""}`;
    return person ? path : `/sign-in?next=${encodeURIComponent(path)}`;
  };
  const sorting = (
    <label className="browse-sort">
      Sort By{" "}
      <select
        aria-label="Sort By"
        value={f.sort}
        onChange={(e) => set("sort", e.target.value)}
      >
        <option value="recent">Recently Updated</option>
        <option value="title">Title</option>
      </select>
    </label>
  );
  const filters = (
    <>
      {kind === "resources" && (
        <>
          <Field label="Resource Type">
            <select
              value={f.kind || ""}
              onChange={(e) => set("kind", e.target.value)}
            >
              <option value="">All Types</option>
              {RESOURCE_TYPES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
          <DisciplineSelect
            value={f.discipline || []}
            onChange={(v) => set("disciplines", v)}
          />
          <MultiSelect
            label="Project Categories"
            options={categoryOptions}
            value={f.categories || []}
            onChange={(v) => set("categories", v)}
            searchable
          />
          <MultiSelect
            label="Access"
            options={["free", "paid", "plus"].map((value) => ({
              value,
              label: label(value),
            }))}
            value={f.access || []}
            onChange={(v) => set("access", v)}
          />
          <MultiSelect
            label="Difficulty"
            options={["introductory", "intermediate", "advanced"].map(
              (value) => ({ value, label: label(value) }),
            )}
            value={f.difficulty || []}
            onChange={(v) => set("difficulty", v)}
          />
          <Field label="Tools">
            <input
              value={params.get("tools") || ""}
              onChange={(e) => set("tools", e.target.value)}
              placeholder="TypeScript, Blender"
            />
          </Field>
        </>
      )}
      {kind === "sessions" && challenges && <MultiSelect label="Access" options={[{ value: "free", label: "Free" }, { value: "paid", label: "Paid" }]} value={f.access || []} onChange={value => set("access", value)} />}
      {kind === "sessions" && !challenges && (
        <Field label="Session Type">
          <select
            value={f.kind || ""}
            onChange={(event) => set("kind", event.target.value)}
          >
            <option value="">All Types</option>
            {SESSION_TYPES.map(
              (option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ),
            )}
          </select>
        </Field>
      )}
      <button className="text-link" onClick={() => setParams({}, { preventScrollReset: true })}>
        Reset Filters
      </button>
    </>
  );
  const results = (
    <section aria-live="polite">
      {kind === "reviews" && (
        <p className="learning-context">
          Other members can respond to community requests. You can mark your
          request resolved. Request Feedback in Alloy opens Alloy Direct Messages in a new tab. Sign in to Alloy if needed; this Foundry page stays open. No request is sent automatically.
        </p>
      )}
      <div className={publicBrowse ? "browse-toolbar" : "results-toolbar"}>
        <p className={publicBrowse ? "browse-result-count" : undefined}>
          {state.data?.total ?? (state.loading ? "Loading…" : "")}{" "}
          {kind === "sessions"
            ? challenges
              ? state.data?.total === 1
                ? "Challenge"
                : "Challenges"
              : state.data?.total === 1
                ? "Session"
                : "Sessions"
            : directoryCountLabel(kind, state.data?.total || 0)}
        </p>
        {!publicBrowse && (
          <label>
            Sort By{" "}
            <select
              aria-label="Sort By"
              value={f.sort}
              onChange={(e) => set("sort", e.target.value)}
            >
              <option value="recent">Recently Updated</option>
              <option value="title">Title</option>
            </select>
          </label>
        )}
      </div>
      {publicBrowse && (
        <ActiveFilters
          parameterLabels={{
            q: "Search",
            kind: "Type",
            access: "Access",
            difficulty: "Difficulty",
            tools: "Tool",
          }}
        />
      )}
      <DataState
        loading={state.loading} hasData={state.data !== undefined}
        retainContent={publicBrowse}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data &&
          (!state.data.items.length ? (
            <LearningEmpty
              title={kind === "sessions" ? challenges ? "No challenges available yet." : "No upcoming sessions" : directory?.empty || "No Hubs available yet."}
              matching={kind === "sessions" ? challenges ? "No matching challenges" : "No matching sessions" : kind === "resources" ? "No matching resources" : kind === "reviews" ? "No matching feedback requests" : "No matching results"}
              filtered={filtered}
              pageEmpty={state.data.total > 0}
              startSessionTo={kind === "sessions" && !challenges && canHost && !state.loading && !state.error && state.data.total === 0 && f.page === 1 ? entry() : undefined}
            />
          ) : (
            <>
              <div className={kind === "crews" ? "hub-directory-list" : publicBrowse ? "browse-grid learning-catalog-grid" : "directory-list"}>
                {state.data.items.map((r: any) =>
                  kind === "crews" ? <FoundryHubCard key={r.id} hub={r} /> : kind === "resources" ? (
                    <ResourceCard
                      browse
                      key={r.id}
                      resource={r as LearningResource}
                    />
                  ) : kind === "sessions" ? (
                    <SessionCard browse session={r} key={r.id} />
                  ) : (
                    <article key={r.id} className="record-row">
                      <div>
                        <div className="tags">
                          {r.demo && <span>Demo</span>}
                          <span>
                            {label(r.kind || r.status || "published")}
                          </span>
                          {kind === "reviews" && (
                            <>
                              <span>{label(r.targetKind)}</span>
                              <span>{label(r.reviewMode)}</span>
                            </>
                          )}
                          {r.price && (
                            <span>
                              {r.price.amount
                                ? dollars(r.price.amount)
                                : "Free"}
                            </span>
                          )}
                        </div>
                        <h2>
                          <Link to={recordPath(kind, r.id)}>{r.title}</Link>
                        </h2>
                        {kind === "partners" &&
                          r.tool &&
                          r.tool !== r.title && (
                            <p className="small muted">{r.tool}</p>
                          )}
                        <p>{r.summary}</p>
                        {r.startsAt && <DateLabel value={r.startsAt} />}
                      </div>
                      <ArrowUpRight size={20} />
                    </article>
                  ),
                )}
              </div>
              {state.data.total > state.data.pageSize && (
                <nav className="pagination" aria-label="Results Pagination">
                  <button
                    className="button subtle"
                    disabled={f.page === 1 || state.loading}
                    onClick={() => {
                      const n = new URLSearchParams(params);
                      n.set("page", String((f.page || 1) - 1));
                      setParams(n);
                    }}
                  >
                    Previous
                  </button>
                  <span>
                    Page {state.data.page} of{" "}
                    {Math.ceil(state.data.total / state.data.pageSize)}
                  </span>
                  <button
                    className="button subtle"
                    disabled={
                      state.data.page * state.data.pageSize >=
                        state.data.total || state.loading
                    }
                    onClick={() => {
                      const n = new URLSearchParams(params);
                      n.set("page", String((f.page || 1) + 1));
                      setParams(n);
                    }}
                  >
                    Next
                    <ArrowRight size={16} />
                  </button>
                </nav>
              )}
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
            ? "browse-page"
            : "container section expansion-page learning-page"
        }
      >
        <Header
          {...(!publicBrowse ? { eyebrow: "Community" } : {})}
          title={heading}
          body={
            kind === "sessions"
              ? challenges
                ? "Learning materials for practicing at your own pace."
                : "Hosted, participatory learning."
              : kind === "reviews"
                ? undefined
                : directory?.intro
          }
          actions={
            canCreate ? (
              <>
                <Link className="button subtle" to={entry(challenges)} target={kind === "reviews" ? "_blank" : undefined} rel={kind === "reviews" ? "noopener noreferrer" : undefined}>
                  {createLabel}
                  <Plus size={17} />
                </Link>
              </>
            ) : undefined
          }
        />
        {!!state.data?.items.length && <SponsoredSlot
          placement="learning"
          categories={params.get("categories")?.split(",") || []}
          disciplines={params.get("disciplines")?.split(",") || []}
        />}
        {!publicBrowse && (
          <LearningNavigation
            active={kind === "reviews" ? "reviews" : "resources"}
          />
        )}

        {publicBrowse ? (
          <BrowseLayout
            open={browseFiltersOpen}
            onClose={() => setBrowseFiltersOpen(false)}
            filters={
              <>
                {kind !== "crews" && <LearningNavigation
                  active={
                    kind === "sessions"
                      ? challenges
                        ? "challenges"
                        : "sessions"
                      : "resources"
                  }
                />}
                {filters}
              </>
            }
          >
            <BrowseToolbar>
              <label className="browse-search">
                <MagnifyingGlass size={17} />
                <span className="sr-only">Search {heading}</span>{" "}
                <input
                  value={params.get("q") || ""}
                  onChange={(e) => set("q", e.target.value)}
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
                  .reduce(
                    (count, [, value]) =>
                      count + value.split(",").filter(Boolean).length,
                    0,
                  )}
              />
              {sorting}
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
                    onChange={(e) => set("q", e.target.value)}
                    placeholder={directory?.search || "Search Hubs"}
                  />
                </div>
              </Field>
            </div>
            <div
              className={`learning-layout ${kind === "reviews" ? "without-filters" : ""}`}
            >
              {kind !== "reviews" && (
                <details
                  className="learning-filters"
                  open={filtersOpen}
                  onToggle={(event) => setFiltersOpen(event.currentTarget.open)}
                >
                  <summary>Filters</summary>
                  {filters}
                </details>
              )}
              {results}
            </div>
          </>
        )}

        {kind === "resources" && !params.size && !!state.data?.items.length && <BeginnerPaths />}
      </Container>
    </RelatedData>
  );
}
