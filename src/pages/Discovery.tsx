import { PageNavigation } from "../components/PageNavigation";

import { PageFrame } from "../components/PageFrame";
import { RelatedData } from "../app/data";
import { SaveSearchButton, SavedSearchAccess } from "../components/SavedSearches";
import { SponsoredSlot } from "../components/SponsoredSlot";
import { Link } from "../components/ApplicationNavigation";
import {
  BrowseChoices as MultiSelect,
  BrowseDisciplines as DisciplineSelect,
  BrowseFilterSection
} from "../components/browse/BrowseFilters";
import {
  BrowseCreatorPrompt,
  BrowseHeader,
  BrowseLayout,
  BrowseToolbar,
  BrowseFilterToggle,
  FEW_RESULTS
} from "../components/browse/BrowseLayout";
import {
  COMMITMENT_OPTIONS,
  STAGE_OPTIONS,
  RECRUITMENT_OPTIONS,
  APPLICATION_ACCESS,
  RECRUITMENT_TYPES
} from "../domain/collaboration";
import { categoryOptions } from "../components/ProfileFeatures";
import { uiLabel, enumLabel, OPENNESS_OPTIONS, PROFICIENCIES } from "../domain/labels";
import { useEffect, useRef, useState } from "react";

import {
  ActiveFilters,
  WorkingWindowFields,
  searchSummary,
  profileWorkingWindow
} from "../components/LiveControls";
import { utcWindow } from "../domain/working-time";
import { useSearchParams } from "react-router-dom";
import { Flask, MagnifyingGlass, SlidersHorizontal, X } from "@/components/icons";
import { useApp } from "../app/state";
import { useExpansion } from "../app/expansion";
import { request } from "../services/api";
import { usePublicApiBase } from "../app/publicPresentation";
import type { Page, Profile, Project } from "../domain/models";
import { authenticationPath } from "../domain/application";
import { COMPENSATION_KINDS } from "../domain/validation";
import { Empty, ErrorBox, Field, Loading } from "../components/ui";
import { PeopleDirectory } from "../components/PeopleDirectory";
import { ProjectsDirectory } from "../components/ProjectsDirectory";
import { catalogResource } from "../app/pageResources";
import "../home.css";

export function Discovery({ people = false }: { people?: boolean }) {
  const { services, data } = useApp();
  const publicPresentation = !!usePublicApiBase();
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    if (params.has("opennessMode") || params.has("stack")) {
      const next = new URLSearchParams(params);
      next.delete("opennessMode");
      next.delete("stack");
      setParams(next, { replace: true });
    }
  }, [params, setParams]);
  const [showFilters, setShowFilters] = useState(false);
  const [filterReset, setFilterReset] = useState(0);
  const closeFilters = () => {
    setShowFilters(false);
  };
  const viewer = data.profiles.find(p => p.id === data.session.profileId);
  const preferredWindow =
    params.has("overlap") && !params.has("workingStart")
      ? { start: "14:00", end: "18:00", timeZone: "UTC" }
      : viewer
        ? profileWorkingWindow(viewer)
        : {
            start: "09:00",
            end: "17:00",
            timeZone: publicPresentation ? "UTC" : Intl.DateTimeFormat().resolvedOptions().timeZone
          };
  const defaultStart = params.get("workingStart") || preferredWindow.start;
  const defaultEnd = params.get("workingEnd") || preferredWindow.end;
  const defaultTimeZone = params.get("workingTimezone") || preferredWindow.timeZone;
  const defaultWindow = { start: defaultStart, end: defaultEnd, timeZone: defaultTimeZone };
  const [windowDraft, setWindowDraft] = useState(defaultWindow);
  useEffect(() => {
    setWindowDraft({ start: defaultStart, end: defaultEnd, timeZone: defaultTimeZone });
  }, [defaultStart, defaultEnd, defaultTimeZone]);
  const setOverlap = (hours: string, window = windowDraft) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    if (!hours)
      ["overlap", "workingStart", "workingEnd", "workingTimezone"].forEach(k => next.delete(k));
    else {
      utcWindow(window);
      next.set("overlap", hours);
      next.set("workingStart", window.start);
      next.set("workingEnd", window.end);
      next.set("workingTimezone", window.timeZone);
    }
    setParams(next, { preventScrollReset: true });
  };
  const resetFilters = () => {
    setParams({}, { preventScrollReset: true });
    setFilterReset(n => n + 1);
  };
  const key = params.toString();
  const previousQuery = useRef(key),
    changedQuery = useRef(false);
  if (previousQuery.current !== key) {
    changedQuery.current = true;
    previousQuery.current = key;
  }
  const [typingSearch, setTypingSearch] = useState(false);
  const catalog = catalogResource(people, key, services);
  const {
    data: result,
    loading: pending,
    refreshing,
    error,
    refresh: retrySearch
  } = useExpansion<Page<Project | Profile>>(
    catalog.key,
    catalog.load,
    catalog.options
  );
  const set = (name: string, value: string) => {
    setParams(
      previous => {
        // Keep rapid edits to different filters on the same URL snapshot.
        const next = previous;
        value ? next.set(name, value) : next.delete(name);
        if (name !== "page") next.delete("page");
        return new URLSearchParams(next);
      },
      { flushSync: true, preventScrollReset: name !== "page" }
    );
  };
  const select = (
    name: string,
    label: string,
    options: string[] | { value: string; label: string }[],
    anyLabel = `Any ${enumLabel(uiLabel(label))}`
  ) => (
    <Field label={label}>
      <select value={params.get(name) || ""} onChange={e => set(name, e.target.value)}>
        <option value="">{anyLabel}</option>
        {options.map(x =>
          typeof x === "string" ? (
            <option key={x} value={x}>
              {enumLabel(x)}
            </option>
          ) : (
            <option key={x.value} value={x.value}>
              {enumLabel(uiLabel(x.label))}
            </option>
          )
        )}
      </select>
    </Field>
  );
  const filterCount = searchSummary(params.toString()).filter(f => f.key !== "search").length;
  const matchMode = !people && params.get("mode") === "match";
  const matchDiscipline = params.get("discipline") || params.get("disciplines")?.split(",")[0] || "";
  const matchCompensation = params.get("compensation") || "";
  const matchMaxHoursRaw = params.get("hours") || "";
  const matchMaxHours = /^\d+$/.test(matchMaxHoursRaw) ? Number(matchMaxHoursRaw) : undefined;
  const roleMatchQuery = useExpansion(
    `role-matches:${matchDiscipline}:${matchCompensation}:${matchMaxHours || ""}`,
    () => {
      const sp = new URLSearchParams();
      if (matchDiscipline) sp.set("discipline", matchDiscipline);
      if (matchCompensation) sp.set("compensation", matchCompensation);
      if (matchMaxHours) sp.set("maxHours", String(matchMaxHours));
      return request<{
        items: {
          roleId: string;
          roleTitle: string;
          discipline: string;
          projectId: string;
          projectName: string;
          projectTagline: string;
          stage: string;
          reasons: string[];
          href: string;
        }[];
        counterfactuals: {
          totalOpenRoles: number;
          ifBroadenedHours: number;
          ifAnyCompensation: number;
          ifAnyDiscipline: number;
        };
      }>(`/discovery/role-matches${sp.toString() ? `?${sp.toString()}` : ""}`);
    },
    { enabled: !people && (matchMode || (!pending && !!result && result.items.length === 0)) }
  );
  const counterfactualHint = (() => {
    const cf = roleMatchQuery.data?.counterfactuals;
    if (!cf) return null;
    const hints: string[] = [];
    if (matchMaxHours && cf.ifBroadenedHours > 0) {
      hints.push(`Widening weekly hours shows ${cf.ifBroadenedHours} open ${cf.ifBroadenedHours === 1 ? "role" : "roles"}.`);
    }
    if (matchCompensation && cf.ifAnyCompensation > 0) {
      hints.push(`Including all compensation types shows ${cf.ifAnyCompensation} open ${cf.ifAnyCompensation === 1 ? "role" : "roles"}.`);
    }
    if (matchDiscipline && cf.ifAnyDiscipline > 0) {
      hints.push(`Broadening discipline shows ${cf.ifAnyDiscipline} open ${cf.ifAnyDiscipline === 1 ? "role" : "roles"}.`);
    }
    if (!hints.length && cf.totalOpenRoles > 0) {
      hints.push(`${cf.totalOpenRoles} open ${cf.totalOpenRoles === 1 ? "role is" : "roles are"} recruiting across Foundry right now.`);
    }
    return hints.join(" ");
  })();
  const signedIn = Boolean(data.session.profileId);
  const profileCtaTo = signedIn
    ? "/workspace/settings"
    : authenticationPath("/register", "foundry");

  const projectFiltersContent = (
    <div className="project-filters-grid">
      <MultiSelect
        label="Project Categories"
        options={categoryOptions}
        value={(params.get("categories") || "").split(",").filter(Boolean)}
        onChange={values => set("categories", values.join(","))}
      />
      <DisciplineSelect
        resetKey={filterReset}
        includeLegacy={
          !!result?.legacyDisciplineAvailable ||
          (params.get("disciplines") || params.get("discipline") || "")
            .split(",")
            .includes("AI workflows")
        }
        value={(params.get("disciplines") || params.get("discipline") || "")
          .split(",")
          .filter(Boolean)}
        onChange={values => {
          params.delete("discipline");
          set("disciplines", values.join(","));
        }}
      />
      <div className="project-filters-col">
        <BrowseFilterSection label="Stage & Commitment" open>
          <MultiSelect
            label="Development Stage"
            sort={false}
            options={[
              ...STAGE_OPTIONS,
              ["beta", "Beta"],
              ["released / maintenance", "Released / Maintenance"]
            ].map(([value, label]) => ({ value, label }))}
            value={(params.get("stages") || params.get("stage") || "")
              .split(",")
              .filter(Boolean)}
            onChange={values => {
              params.delete("stage");
              set("stages", values.join(","));
            }}
          />
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={params.get("earlyAccess") === "true"}
              onChange={event => set("earlyAccess", event.target.checked ? "true" : "")}
            />
            <span>Early Access Only</span>
          </label>
          {select("compensation", "Compensation", [...COMPENSATION_KINDS])}
          <MultiSelect
            label="Weekly Commitment"
            sort={false}
            options={COMMITMENT_OPTIONS}
            value={(params.get("commitments") || "").split(",").filter(Boolean)}
            onChange={values => {
              params.delete("hours");
              set("commitments", values.join(","));
            }}
          />
        </BrowseFilterSection>
      </div>
      <div className="project-filters-col">
        <BrowseFilterSection label="Recruitment & Owner Quality" open>
          <MultiSelect
            label="Recruitment Status"
            options={RECRUITMENT_OPTIONS.filter(
              ([value]) => value === "active" || value === "interest"
            ).map(([value, label]) => ({
              value,
              label
            }))}
            value={(params.get("recruitments") || params.get("recruitment") || "")
              .split(",")
              .filter(Boolean)}
            onChange={values => {
              params.delete("recruitment");
              set("recruitments", values.join(","));
            }}
          />
          {select(
            "applicationAccess",
            "Application Access",
            APPLICATION_ACCESS.map(([value, label]) => ({
              value,
              label
            }))
          )}
          {select(
            "recruitmentType",
            "Recruitment Type",
            RECRUITMENT_TYPES.map(([value, label]) => ({
              value,
              label
            }))
          )}
          {select("aiFilter", "AI Policy", [
            { value: "no-ai", label: "Human-Only Work (No AI)" },
            { value: "human-reviewed", label: "Human Review Policy Stated" }
          ])}
          <label className="check-row project-filter-check">
            <input
              type="checkbox"
              checked={params.get("responsiveOwners") === "true"}
              onChange={e => set("responsiveOwners", e.target.checked ? "true" : "")}
            />
            <span>Responsive Owners Only (replied within 48 hours)</span>
          </label>
          <label className="check-row project-filter-check">
            <input
              type="checkbox"
              checked={params.get("hideSponsored") === "1"}
              onChange={e => set("hideSponsored", e.target.checked ? "1" : "")}
            />
            <span>Pure Organic Feed (hide sponsored slots)</span>
          </label>
          <p className="small muted">
            Discipline and weekly commitment must match the same role.
          </p>
        </BrowseFilterSection>
      </div>
    </div>
  );

  const resultsContent = (
    <div>
      {matchMode && (
        <section className="panel" aria-label="Matched open roles" style={{ marginBottom: "1rem" }}>
          <div className="section-heading">
            <h2>Recommended Open Roles</h2>
            <button type="button" className="text-link small" onClick={() => set("mode", "")}>
              Exit role match view
            </button>
          </div>
          {roleMatchQuery.loading && !roleMatchQuery.data ? (
            <p className="small muted">Finding open roles that fit your filters…</p>
          ) : roleMatchQuery.data?.items.length ? (
            <ul className="plain-list">
              {roleMatchQuery.data.items.map(match => (
                <li
                  key={match.roleId}
                  className="row-between"
                  style={{
                    paddingBlock: "0.5rem",
                    borderBottom: "1px solid var(--line)"
                  }}
                >
                  <div>
                    <strong>
                      <Link to={match.href}>{match.roleTitle}</Link>
                    </strong>{" "}
                    <span className="muted">on {match.projectName}</span>
                    {match.reasons.length > 0 && (
                      <p className="small muted" style={{ margin: "0.2rem 0 0" }}>
                        {match.reasons.join(" · ")}
                      </p>
                    )}
                  </div>
                  <Link className="button subtle small" to={match.href}>
                    Inspect role
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="small muted">
              No open roles match your current discipline, hours, and compensation filters.{" "}
              {counterfactualHint || "Adjust any filter to expand matches."}
            </p>
          )}
        </section>
      )}
      {error && (
        <>
          <ErrorBox error={error} />
          <button className="button" onClick={() => void retrySearch()}>
            Retry Search
          </button>
        </>
      )}
      {pending && !result ? (
        <Loading />
      ) : !result && error ? null : !result?.items.length ? (
        <Empty
          title={
            people
              ? !filterCount && !params.get("search")
                ? "No Public Profiles Yet"
                : "No People Match These Filters"
              : !filterCount && !params.get("search")
                ? "No Public Projects Yet"
                : "No Projects Match These Filters"
          }
          body={
            people
              ? !filterCount && !params.get("search")
                ? "Public profiles appear here once published."
                : "Try another skill or a wider weekly commitment."
              : !filterCount && !params.get("search")
                ? "Post a project and open roles when ready for collaborators."
                : counterfactualHint || "Try fewer filters or a broader search."
          }
          action={
            !filterCount && !params.get("search") ? (
              people ? (
                <div className="actions">
                  {!signedIn && (
                    <Link className="button" to={profileCtaTo}>
                      Create Your Profile
                    </Link>
                  )}
                  <Link className={signedIn ? "button" : "button subtle"} to="/projects">
                    Explore Projects
                  </Link>
                </div>
              ) : (
                <Link className="button" to="/projects/new">
                  + Start a Project
                </Link>
              )
            ) : (
              <button className="button" onClick={resetFilters}>
                Reset Search and Filters
              </button>
            )
          }
        />
      ) : (
        <>
          {people ? (
            <PeopleDirectory people={result.items as Profile[]} />
          ) : (
            <ProjectsDirectory projects={result.items as Project[]} />
          )}
          <PageNavigation
            {...result}
            pending={pending || refreshing}
            onPage={value => set("page", value > 1 ? String(value) : "")}
          />
        </>
      )}
      {!people &&
        result &&
        !error &&
        result.total < FEW_RESULTS &&
        (result.total > 0 || filterCount > 0 || !!params.get("search")) && (
          <BrowseCreatorPrompt
            title="Post your own project"
            body="Share what you're building and open roles when ready."
            action={
              <Link className="button subtle" to="/projects/new">
                + Start a Project
              </Link>
            }
          />
        )}
      {people &&
        !signedIn &&
        result &&
        !error &&
        result.total < FEW_RESULTS &&
        (result.total > 0 || filterCount > 0 || !!params.get("search")) && (
          <BrowseCreatorPrompt
            title="List your public profile"
            body="Publish your skills, availability, and portfolio for teams looking to collaborate."
            action={
              <Link className="button subtle" to={profileCtaTo}>
                Create Your Profile
              </Link>
            }
          />
        )}
    </div>
  );

  return (
    <RelatedData related={result?.related}>
      <PageFrame className={`browse-page${people ? " browse-people-page" : " browse-projects-page"}`}>
        <BrowseHeader
          title={people ? "People" : "Projects & Recruiting"}
          body={
            people
              ? "Find a collaborator for your next project."
              : "Browse active indie projects, compare open role terms, and inspect teams side by side."
          }
          actions={
            people ? (
              !signedIn ? (
                <Link className="button" to={profileCtaTo}>
                  Create Your Profile
                </Link>
              ) : undefined
            ) : (
              <>
                <Link className="button subtle" to="/testing">
                  <Flask size={15} aria-hidden="true" />
                  0% Testing Suite
                </Link>
                <Link className="button" to="/projects/new">
                  + Start a Project
                </Link>
              </>
            )
          }
        />
        {params.get("hideSponsored") !== "1" && (
          <SponsoredSlot
            placement={people ? "people" : "project-discovery"}
            categories={params.get("categories")?.split(",") || []}
            disciplines={params.get("disciplines")?.split(",") || []}
          />
        )}

        {!people ? (
          <div className="project-shell-stack">
            <div className="project-quick-bar" role="group" aria-label="Quick project filters">
              <button
                type="button"
                className={`project-quick-chip${params.get("recruitments") === "active" ? " is-active" : ""}`}
                aria-pressed={params.get("recruitments") === "active"}
                onClick={() =>
                  set("recruitments", params.get("recruitments") === "active" ? "" : "active")
                }
              >
                Actively Recruiting
              </button>
              <button
                type="button"
                className={`project-quick-chip${params.get("categories") === "games" ? " is-active" : ""}`}
                aria-pressed={params.get("categories") === "games"}
                onClick={() => set("categories", params.get("categories") === "games" ? "" : "games")}
              >
                Games
              </button>
              <button
                type="button"
                className={`project-quick-chip${params.get("categories") === "developer-tools" ? " is-active" : ""}`}
                aria-pressed={params.get("categories") === "developer-tools"}
                onClick={() =>
                  set(
                    "categories",
                    params.get("categories") === "developer-tools" ? "" : "developer-tools"
                  )
                }
              >
                Developer Tools
              </button>
              <button
                type="button"
                className={`project-quick-chip${params.get("responsiveOwners") === "true" ? " is-active" : ""}`}
                aria-pressed={params.get("responsiveOwners") === "true"}
                onClick={() =>
                  set(
                    "responsiveOwners",
                    params.get("responsiveOwners") === "true" ? "" : "true"
                  )
                }
              >
                Responsive Owners (48h)
              </button>
              <button
                type="button"
                className={`project-quick-chip${params.get("aiFilter") === "no-ai" ? " is-active" : ""}`}
                aria-pressed={params.get("aiFilter") === "no-ai"}
                onClick={() => set("aiFilter", params.get("aiFilter") === "no-ai" ? "" : "no-ai")}
              >
                Human-Only Work
              </button>
            </div>

            <BrowseToolbar>
              <label className="browse-search">
                <MagnifyingGlass size={21} />
                <span className="sr-only">Search Projects</span>
                <input
                  aria-label="Search Projects"
                  aria-describedby="discovery-search-announcement-help"
                  value={params.get("search") || ""}
                  onChange={e => {
                    setTypingSearch(true);
                    set("search", e.target.value);
                  }}
                  onBlur={() => setTypingSearch(false)}
                  onKeyDown={event => {
                    if (event.key === "Enter") setTypingSearch(false);
                  }}
                  placeholder="Search projects, roles, or skills"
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

              <div className="browse-filter-heading project-inline-filter-head">
                <button
                  type="button"
                  className={`button subtle small${showFilters || filterCount > 0 ? " selected" : ""}`}
                  aria-expanded={showFilters}
                  onClick={() => setShowFilters(open => !open)}
                >
                  <SlidersHorizontal size={15} aria-hidden="true" />
                  Filters {filterCount > 0 && <span className="project-filter-count">{filterCount}</span>}
                </button>
                {filterCount > 0 && (
                  <button type="button" className="text-link small" onClick={resetFilters}>
                    Reset All
                  </button>
                )}
              </div>

              {result && (
                <>
                  <div className="browse-result-count">
                    <span>
                      {`${result.total} ${result.total === 1 ? "Project" : "Projects"}`}
                    </span>
                  </div>
                  <div className="browse-actions">
                    <SavedSearchAccess kind="projects" />
                    {(filterCount > 0 || !!params.get("search")) && (
                      <SaveSearchButton kind="projects" query={key} />
                    )}
                  </div>
                </>
              )}

              <label className="browse-sort">
                <span>Sort By</span>
                <select
                  aria-label="Sort Results"
                  value={params.get("sort") || ""}
                  onChange={e => set("sort", e.target.value)}
                >
                  <option value="">Recently Updated</option>
                  <option value="active">Most Active</option>
                  <option value="name">Project Name</option>
                  <option value="roles">Open Roles</option>
                </select>
              </label>
            </BrowseToolbar>

            <section
              className="project-filters-drawer"
              aria-label="Project filters"
              hidden={!showFilters}
            >
              {projectFiltersContent}
            </section>

            <ActiveFilters
              parameterLabels={{
                search: "Search",
                skill: "Skill",
                technology: "Technology"
              }}
            />
            <span id="discovery-search-announcement-help" className="sr-only">
              Results update as you type. Press Enter to hear the latest result count.
            </span>
            <span className="sr-only" role="status" aria-atomic="true">
              {changedQuery.current && !typingSearch && !error && !pending && !refreshing && result
                ? `${result.total} ${result.total === 1 ? "project" : "projects"} found.`
                : ""}
            </span>

            {resultsContent}
          </div>
        ) : (
          <BrowseLayout
            open={showFilters}
            onClose={closeFilters}
            filters={
              <>
                <div className="browse-filter-heading">
                  <h2>Filters {filterCount > 0 && <span>{filterCount}</span>}</h2>
                  {filterCount > 0 && (
                    <button className="text-link small" onClick={resetFilters}>
                      Reset All
                    </button>
                  )}
                </div>
                {select("availability", "Availability", [
                  { value: "open", label: "Open to Projects" },
                  { value: "limited", label: "Limited Availability" },
                  { value: "unavailable", label: "Unavailable" }
                ])}
                <MultiSelect
                  label="Weekly Commitment"
                  sort={false}
                  options={COMMITMENT_OPTIONS}
                  value={(params.get("commitments") || "").split(",").filter(Boolean)}
                  onChange={values => {
                    params.delete("hours");
                    set("commitments", values.join(","));
                  }}
                />
                <MultiSelect
                  label="Project Interests"
                  options={categoryOptions}
                  value={(params.get("categories") || "").split(",").filter(Boolean)}
                  onChange={values => set("categories", values.join(","))}
                />
                <DisciplineSelect
                  resetKey={filterReset}
                  includeLegacy={
                    !!result?.legacyDisciplineAvailable ||
                    (params.get("disciplines") || params.get("discipline") || "")
                      .split(",")
                      .includes("AI workflows")
                  }
                  value={(params.get("disciplines") || params.get("discipline") || "")
                    .split(",")
                    .filter(Boolean)}
                  onChange={values => {
                    params.delete("discipline");
                    set("disciplines", values.join(","));
                  }}
                />
                <BrowseFilterSection label="Advanced Filters" open={false}>
                  <Field label="Experience with AI or Technology">
                    <input
                      value={params.get("technology") || ""}
                      onChange={e => set("technology", e.target.value)}
                      placeholder="e.g. React, TypeScript"
                    />
                  </Field>
                  {select(
                    "proficiency",
                    "Proficiency",
                    PROFICIENCIES.map(([value, label]) => ({ value, label }))
                  )}
                  <MultiSelect
                    label="Collaboration Types"
                    options={OPENNESS_OPTIONS.map(([value, label]) => ({
                      value,
                      label
                    }))}
                    value={(params.get("openness") || "").split(",").filter(Boolean)}
                    onChange={values => set("openness", values.join(","))}
                  />
                  <Field label="Other Skills & Tools">
                    <input
                      value={params.get("skill") || ""}
                      onChange={e => set("skill", e.target.value)}
                      placeholder="e.g. Figma, Godot"
                    />
                  </Field>
                  {select(
                    "compensation",
                    "Preferred Compensation",
                    [...COMPENSATION_KINDS],
                    "Any Arrangement"
                  )}
                  <Field label="Minimum Working Overlap">
                    <select
                      value={params.get("overlap") || ""}
                      onChange={e => {
                        try {
                          setOverlap(e.target.value);
                        } catch {
                          /* Keep unfinished input. */
                        }
                      }}
                    >
                      <option value="">Any Working Window</option>
                      {[1, 2, 3, 4, 6, 8].map(n => (
                        <option key={n} value={n}>
                          {n}+ Hours
                        </option>
                      ))}
                    </select>
                  </Field>
                  {params.has("overlap") && (
                    <WorkingWindowFields
                      value={windowDraft}
                      onChange={w => {
                        setWindowDraft(w);
                        try {
                          setOverlap(params.get("overlap") || "2", w);
                        } catch {
                          /* Keep unfinished input. */
                        }
                      }}
                    />
                  )}
                </BrowseFilterSection>
              </>
            }
          >
            <BrowseToolbar>
              <label className="browse-search">
                <MagnifyingGlass size={21} />
                <span className="sr-only">Search People</span>
                <input
                  aria-label="Search People"
                  aria-describedby="discovery-search-announcement-help"
                  value={params.get("search") || ""}
                  onChange={e => {
                    setTypingSearch(true);
                    set("search", e.target.value);
                  }}
                  onBlur={() => setTypingSearch(false)}
                  onKeyDown={event => {
                    if (event.key === "Enter") setTypingSearch(false);
                  }}
                  placeholder="Search names, skills, or disciplines"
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
              <BrowseFilterToggle
                open={showFilters}
                onClick={() => setShowFilters(true)}
                count={filterCount}
              />
              {result && (
                <>
                  <div className="browse-result-count">
                    <span>
                      {`${result.total} ${result.total === 1 ? "Person" : "People"}`}
                    </span>
                  </div>
                  <div className="browse-actions">
                    <SavedSearchAccess kind="people" />
                    {(filterCount > 0 || !!params.get("search")) && (
                      <SaveSearchButton kind="people" query={key} />
                    )}
                  </div>
                </>
              )}
              <label className="browse-sort">
                <span>Sort By</span>
                <select
                  aria-label="Sort Results"
                  value={params.get("sort") || ""}
                  onChange={e => set("sort", e.target.value)}
                >
                  <option value="">Name</option>
                  <option value="hours">Weekly Availability</option>
                </select>
              </label>
            </BrowseToolbar>
            <ActiveFilters
              parameterLabels={{
                search: "Search",
                skill: "Skill",
                technology: "Technology"
              }}
            />
            <span id="discovery-search-announcement-help" className="sr-only">
              Results update as you type. Press Enter to hear the latest result count.
            </span>
            <span className="sr-only" role="status" aria-atomic="true">
              {changedQuery.current && !typingSearch && !error && !pending && !refreshing && result
                ? `${result.total} ${result.total === 1 ? "person" : "people"} found.`
                : ""}
            </span>
            {resultsContent}
          </BrowseLayout>
        )}
      </PageFrame>
    </RelatedData>
  );
}
