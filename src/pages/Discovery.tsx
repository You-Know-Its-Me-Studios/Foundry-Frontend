import { SaveSearchButton } from "../components/SavedSearches";
import {SponsoredSlot} from "../components/SponsoredSlot";
import {Link} from "react-router-dom";
import { DisciplineSelect } from "../components/CollaborationFields";
import {
  COMMITMENT_OPTIONS,
  STAGE_OPTIONS,
  RECRUITMENT_OPTIONS,
  APPLICATION_ACCESS,
  RECRUITMENT_TYPES,
} from "../domain/collaboration";
import { controlLabel } from "../components/ui";
import { categoryOptions, MultiSelect } from "../components/ProfileFeatures";
import {
  uiLabel,
  enumLabel,
  OPENNESS_OPTIONS,
  PROFICIENCIES,
} from "../domain/labels";
import type {
  ProjectCategory,
  OpennessKind,
  Proficiency,
} from "../domain/labels";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MagnifyingGlass, SlidersHorizontal, X } from "@phosphor-icons/react";
import { useApp } from "../app/state";
import type { Page, Profile, Project } from "../domain/models";
import { COMPENSATION_KINDS, DISCIPLINES } from "../domain/validation";
import {
  Empty,
  ErrorBox,
  Field,
  Loading,
  PageHead,
  PersonCard,
  ProjectCard,
} from "../components/ui";
const pendingCatalog = new Map<string, Promise<Page<Project | Profile>>>();
export function Discovery({ people = false }: { people?: boolean }) {
  const { services, data } = useApp();
  const [params, setParams] = useSearchParams();
  const [result, setResult] = useState<Page<Project | Profile>>();
  const [pending, setPending] = useState(true);
  const [error, setError] = useState<Error>();
  const [retry, setRetry] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [filterReset, setFilterReset] = useState(0);
  const resetFilters = () => {
    setParams({});
    setFilterReset((n) => n + 1);
  };
  const key = params.toString();
  useEffect(() => {
    let active = true;
    setPending(true);
    setError(undefined);
    const filters = Object.fromEntries(new URLSearchParams(key));
    const query = {
      ...filters,
      disciplines: (filters.disciplines || filters.discipline)
        ?.split(",")
        .filter(Boolean),
      commitments: filters.commitments?.split(",").filter(Boolean),
      recruitments: filters.recruitments?.split(",").filter(Boolean),
      stages: filters.stages?.split(",").filter(Boolean),
      categories: filters.categories?.split(",").filter(Boolean) as
        ProjectCategory[] | undefined,
      openness: filters.openness?.split(",").filter(Boolean) as
        OpennessKind[] | undefined,
      opennessMode: filters.opennessMode as "any" | "all" | undefined,
      proficiency: filters.proficiency as Proficiency | undefined,
      page: Math.max(1, Number(filters.page) || 1),
    };
    const requestKey = `${people}:${key}:${data.revision}:${data.session.profileId}:${retry}`;
    let request = pendingCatalog.get(requestKey);
    if (!request) {
      request = people
        ? services.catalog.people(query)
        : services.catalog.projects(query);
      pendingCatalog.set(requestKey, request);
    }
    void request
      .then((r) => {
        if (active) setResult(r);
      })
      .catch((e) => {
        if (active) setError(e);
      })
      .finally(() => {
        if (active) setPending(false);
        if (pendingCatalog.get(requestKey) === request)
          pendingCatalog.delete(requestKey);
      });
    return () => {
      active = false;
    };
  }, [key, people, services, data.revision, retry]);
  const set = (name: string, value: string) => {
    setParams(
      (previous) => {
        // Keep rapid edits to different filters on the same URL snapshot.
        const next = previous;
        value ? next.set(name, value) : next.delete(name);
        if (name !== "page") next.delete("page");
        return new URLSearchParams(next);
      },
      { flushSync: true },
    );
  };
  const select = (
    name: string,
    label: string,
    options: string[] | { value: string; label: string }[],
  ) => (
    <Field label={label}>
      <select
        value={params.get(name) || ""}
        onChange={(e) => set(name, e.target.value)}
      >
        <option value="">Any {enumLabel(uiLabel(label))}</option>
        {options.map((x) =>
          typeof x === "string" ? (
            <option key={x} value={x}>
              {enumLabel(x)}
            </option>
          ) : (
            <option key={x.value} value={x.value}>
              {enumLabel(uiLabel(x.label))}
            </option>
          ),
        )}
      </select>
    </Field>
  );
  const filterCount = Array.from(params.keys()).filter(
    (k) => !["search", "sort", "page"].includes(k),
  ).length;
  return (
    <div className="container discovery section">
      <PageHead
        eyebrow={people ? "FIND A COLLABORATOR" : "FIND YOUR NEXT CONTRIBUTION"}
        title={people ? "People" : "Projects"}
        actions={
          <SaveSearchButton
            kind={people ? "people" : "projects"}
            query={params.toString()}
          />
        }
      />
      <SponsoredSlot placement={people?"people":"project-discovery"} categories={params.get("categories")?.split(",")||[]} disciplines={params.get("disciplines")?.split(",")||[]}/>
      {data.session.profileId&&<p className="discovery-alert-link"><Link className="text-link" to={`/workspace/editor/alerts/new?kind=${people?"people":"projects"}&query=${encodeURIComponent(params.toString())}`}>Create a Matching Alert</Link></p>}
      <div className="discovery-toolbar">
        <label className="search-input">
          <MagnifyingGlass size={21} />
          <span className="sr-only">
            {people ? "Search People" : "Search Projects"}
          </span>
          <input
            aria-label={people ? "Search People" : "Search Projects"}
            value={params.get("search") || ""}
            onChange={(e) => set("search", e.target.value)}
            placeholder={
              people
                ? "Search names, skills, or disciplines"
                : "Search projects, roles, or skills"
            }
          />
          {params.get("search") && (
            <button
              className="icon-button"
              aria-label="Clear Search"
              onClick={() => set("search", "")}
            >
              <X size={17} />
            </button>
          )}
        </label>
        <button
          className="button subtle filter-toggle"
          aria-expanded={showFilters}
          aria-controls="discovery-filters"
          onClick={() => setShowFilters(!showFilters)}
        >
          <SlidersHorizontal size={19} />
          Filters {controlLabel(filterCount > 0 && `(${filterCount})`)}
        </button>
        <label className="sort-control">
          <span>Sort By</span>
          <select
            aria-label="Sort Results"
            value={params.get("sort") || ""}
            onChange={(e) => set("sort", e.target.value)}
          >
            {people ? (
              <>
                <option value="">Name</option>
                <option value="hours">Weekly Availability</option>
              </>
            ) : (
              <>
                <option value="">Recently Updated</option>
                <option value="name">Project Name</option>
                <option value="roles">Open Roles</option>
              </>
            )}
          </select>
        </label>
      </div>
      <div className="discovery-body">
        <aside
          className={`filters ${showFilters ? "show" : ""}`}
          id="discovery-filters"
        >
          <div className="filters-title">
            <h2>Filters {filterCount > 0 && <span>{filterCount}</span>}</h2>
            <button className="text-link small" onClick={resetFilters}>
              Reset All
            </button>
          </div>
          {people ? (
            <>
              {select("availability", "Availability", [
                { value: "open", label: "Open to projects" },
                { value: "limited", label: "Limited availability" },
                { value: "unavailable", label: "Unavailable" },
              ])}
              <MultiSelect
                label="Weekly Commitment"
                options={COMMITMENT_OPTIONS}
                value={(params.get("commitments") || "")
                  .split(",")
                  .filter(Boolean)}
                onChange={(values) => {
                  params.delete("hours");
                  set("commitments", values.join(","));
                }}
              />
              <MultiSelect
                label="Project Interests"
                options={categoryOptions}
                value={(params.get("categories") || "")
                  .split(",")
                  .filter(Boolean)}
                onChange={(values) => set("categories", values.join(","))}
              />
              <DisciplineSelect
                resetKey={filterReset}
                includeLegacy={
                  data.profiles.some((p) =>
                    p.disciplines.includes("AI workflows"),
                  ) || data.roles.some((r) => r.discipline === "AI workflows")
                }
                value={(
                  params.get("disciplines") ||
                  params.get("discipline") ||
                  ""
                )
                  .split(",")
                  .filter(Boolean)}
                onChange={(values) => {
                  params.delete("discipline");
                  set("disciplines", values.join(","));
                }}
              />
              <Field label="AI Tool or Technology">
                <input
                  value={params.get("technology") || ""}
                  onChange={(e) => set("technology", e.target.value)}
                  placeholder="e.g. Claude, React"
                />
              </Field>
              {select(
                "proficiency",
                "Self-Assessed Proficiency",
                PROFICIENCIES.map(([value, label]) => ({ value, label })),
              )}
              <MultiSelect
                label="What I’m Open To"
                options={OPENNESS_OPTIONS.map(([value, label]) => ({
                  value,
                  label,
                }))}
                value={(params.get("openness") || "")
                  .split(",")
                  .filter(Boolean)}
                onChange={(values) => set("openness", values.join(","))}
              />
              {select("opennessMode", "Preference Matching", [
                { value: "any", label: "Match Any" },
                { value: "all", label: "Match All" },
              ])}
              <Field label="Skills or Tools">
                <input
                  value={params.get("skill") || ""}
                  onChange={(e) => set("skill", e.target.value)}
                  placeholder="e.g. Figma, Godot"
                />
              </Field>
              {select("compensation", "Compensation", [...COMPENSATION_KINDS])}
              {select("overlap", "Working overlap", [
                { value: "2", label: "2+ hours with 14–18 UTC" },
                { value: "4", label: "4 hours with 14–18 UTC" },
              ])}
            </>
          ) : (
            <>
              <MultiSelect
                label="Project Categories"
                options={categoryOptions}
                value={(params.get("categories") || "")
                  .split(",")
                  .filter(Boolean)}
                onChange={(values) => set("categories", values.join(","))}
              />
              <DisciplineSelect
                resetKey={filterReset}
                includeLegacy={
                  data.profiles.some((p) =>
                    p.disciplines.includes("AI workflows"),
                  ) || data.roles.some((r) => r.discipline === "AI workflows")
                }
                value={(
                  params.get("disciplines") ||
                  params.get("discipline") ||
                  ""
                )
                  .split(",")
                  .filter(Boolean)}
                onChange={(values) => {
                  params.delete("discipline");
                  set("disciplines", values.join(","));
                }}
              />
              <Field label="Engine or Stack">
                <input
                  value={params.get("stack") || ""}
                  onChange={(e) => set("stack", e.target.value)}
                  placeholder="e.g. Unreal Engine"
                />
              </Field>
              <MultiSelect
                label="Development Stage"
                options={[
                  ...STAGE_OPTIONS,
                  ["beta", "Beta"],
                  ["released / maintenance", "Released / Maintenance"],
                ].map(([value, label]) => ({ value, label }))}
                value={(params.get("stages") || params.get("stage") || "")
                  .split(",")
                  .filter(Boolean)}
                onChange={(values) => {
                  params.delete("stage");
                  set("stages", values.join(","));
                }}
              />
              {select("earlyAccess", "Release Label", [
                { value: "true", label: "Early Access" },
              ])}
              {select("compensation", "Compensation", [...COMPENSATION_KINDS])}
              <MultiSelect
                label="Weekly Commitment"
                options={COMMITMENT_OPTIONS}
                value={(params.get("commitments") || "")
                  .split(",")
                  .filter(Boolean)}
                onChange={(values) => {
                  params.delete("hours");
                  set("commitments", values.join(","));
                }}
              />
              <MultiSelect
                label="Recruitment Status"
                options={RECRUITMENT_OPTIONS.map(([value, label]) => ({
                  value,
                  label,
                }))}
                value={(
                  params.get("recruitments") ||
                  params.get("recruitment") ||
                  ""
                )
                  .split(",")
                  .filter(Boolean)}
                onChange={(values) => {
                  params.delete("recruitment");
                  set("recruitments", values.join(","));
                }}
              />
              {select(
                "applicationAccess",
                "Application Access",
                APPLICATION_ACCESS.map(([value, label]) => ({ value, label })),
              )}
              {select(
                "recruitmentType",
                "Recruitment Type",
                RECRUITMENT_TYPES.map(([value, label]) => ({ value, label })),
              )}
            </>
          )}
          <button
            className="button mobile-filter-done"
            onClick={() => setShowFilters(false)}
          >
            Show Results
          </button>
        </aside>
        <div className="discovery-results">
          <div className="results-summary">
            <span>
              {pending
                ? "Finding matches…"
                : `${result?.total || 0} ${people ? "people" : "projects"}`}
            </span>
            <span className="small muted">
              {people
                ? "Fictional contributor profiles"
                : "Sample projects · Local preview"}
            </span>
          </div>
          {pending ? (
            <Loading />
          ) : error ? (
            <>
              <ErrorBox error={error} />
              <button className="button" onClick={() => setRetry((x) => x + 1)}>
                Retry Search
              </button>
            </>
          ) : !result?.items.length ? (
            <Empty
              title={
                people
                  ? "No people match these filters"
                  : "No projects match these filters"
              }
              body={
                people
                  ? "Try another skill or a wider weekly commitment."
                  : "Try fewer filters or a broader search."
              }
              action={
                <button className="button" onClick={resetFilters}>
                  Reset Search and Filters
                </button>
              }
            />
          ) : (
            <>
              <div className={people ? "people-grid" : "project-grid"}>
                {result.items.map((item) =>
                  people ? (
                    <PersonCard key={item.id} person={item as Profile} />
                  ) : (
                    <ProjectCard key={item.id} project={item as Project} />
                  ),
                )}
              </div>
              {result.total > result.pageSize && (
                <nav className="pagination" aria-label="Results Pages">
                  <button
                    className="button subtle"
                    disabled={result.page === 1}
                    onClick={() => set("page", String(result.page - 1))}
                  >
                    Previous
                  </button>
                  <span>
                    Page {result.page} of{" "}
                    {Math.ceil(result.total / result.pageSize)}
                  </span>
                  <button
                    className="button subtle"
                    disabled={result.page * result.pageSize >= result.total}
                    onClick={() => set("page", String(result.page + 1))}
                  >
                    Next
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
