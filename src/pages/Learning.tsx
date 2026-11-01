import { RelatedData } from "../app/data";
import { BeginnerPaths } from "./BeginLearning";
import { LearningNavigation } from "../courses/LearningNavigation";
import { SessionCard } from "../components/SessionCard";
import { useEffect, useState } from "react";
import { SponsoredSlot } from "../components/SponsoredSlot";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  MagnifyingGlass,
  Plus,
} from "@phosphor-icons/react";
import { useExpansion, expansionServices } from "../app/expansion";
import { usePerson } from "../app/state";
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
import { categoryOptions, MultiSelect } from "../components/ProfileFeatures";
import { DisciplineSelect } from "../components/CollaborationFields";
import { Badge, Empty, Field, PageHead, DateLabel } from "../components/ui";
import {
  DataState,
  ResourceCard,
  label,
  recordPath,
  dollars,
} from "../components/ExpansionUI";
export function Learning({ kind = "resources", challenges = false }: { kind?: CommunityKind; challenges?: boolean }) {
  const [params, setParams] = useSearchParams(),
    person = usePerson();
  const [filtersOpen, setFiltersOpen] = useState(
    () => window.matchMedia("(min-width:901px)").matches,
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
    setParams(next, { replace: true });
  };
  const f: CommunityFilters = {
    scope: "directory",
    ...(kind === "sessions" ? { sessionGroup: challenges ? "challenges" as const : "sessions" as const } : {}),
    q: params.get("q") || undefined,
    kind: params.get("kind") || undefined,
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
  );
  const account = useExpansion(`learning-account:${person?.id}`, async () =>
    person ? expansionServices.commerce.account() : undefined,
  );
  const directory = LEARNING_TABS[kind as keyof typeof LEARNING_TABS];
  const heading = kind === "sessions" ? challenges ? "Challenges" : "Sessions" : kind === "reviews" ? "Previous Feedback Requests" : directory?.title || "Crews & Studios";
  const canCreate = kind !== "partners" || !!account.data?.administrator;
  const createLabel =
    kind === "resources"
      ? "Create Resource"
      : kind === "reviews"
        ? "Request Feedback"
        : kind === "crews"
          ? "Create a Crew"
          : kind === "partners"
            ? "Add Tool"
            : challenges ? "Create a Challenge" : "Host a Session";
  const entry = (challenge = false) => {
    if (kind === "reviews") return "/alloy/messages";
    const path = `/workspace/editor/${kind}/new?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}${kind === "sessions" ? `&sessionType=${challenge ? "challenge" : "demonstration"}` : ""}`;
    return person ? path : `/sign-in?next=${encodeURIComponent(path)}`;
  };
  return (<RelatedData related={state.data?.related}>
    <div className="container section expansion-page learning-page">
      <PageHead
        eyebrow={kind === "resources" ? "Foundry Learning" : "Community"}
        title={heading}
        body={kind === "sessions" ? challenges ? "Organized activities for building and practicing." : "Hosted, participatory learning." : kind === "reviews" ? undefined : directory?.intro}
        actions={
          canCreate ? (
            <>
              <Link className="button subtle" to={entry(challenges)}>
                {createLabel}
                <Plus size={17} />
              </Link>
            </>
          ) : undefined
        }
      />
      <SponsoredSlot
        placement="learning"
        categories={params.get("categories")?.split(",") || []}
        disciplines={params.get("disciplines")?.split(",") || []}
      />
      {kind !== "crews" && <LearningNavigation active={kind === "sessions" ? challenges ? "challenges" : "sessions" : kind === "reviews" ? "reviews" : "resources"} />}

      <div className="directory-search">
        {" "}
        <Field label="Search">
          <div className="search-input">
            <MagnifyingGlass size={18} />
            <input
              value={params.get("q") || ""}
              onChange={(e) => set("q", e.target.value)}
              placeholder={kind === "sessions" ? challenges ? "Search Challenges" : "Search Sessions" : directory?.search || "Search Crews"}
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
            onToggle={(e) => setFiltersOpen(e.currentTarget.open)}
          >
            <summary>Filters</summary>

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
            {kind === "sessions" && !challenges && (
              <Field label="Session Type">
                <select
                  value={f.kind || ""}
                  onChange={(event) => set("kind", event.target.value)}
                >
                  <option value="">All Types</option>
                  {SESSION_TYPES.filter(option => option.value !== "challenge").map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <button className="text-link" onClick={() => setParams({})}>
              Reset Filters
            </button>
          </details>
        )}
        <section aria-live="polite">
          {kind === "reviews" && (
            <p className="learning-context">
              Other members can respond to community requests. You can mark your
              request resolved.
            </p>
          )}
          <div className="results-toolbar">
            <p>
              {state.data?.total ?? 0}{" "}
              {kind === "sessions" ? challenges ? state.data?.total === 1 ? "Challenge" : "Challenges" : state.data?.total === 1 ? "Session" : "Sessions" : directoryCountLabel(kind, state.data?.total || 0)}
            </p>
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
          </div>
          <DataState
            loading={state.loading}
            error={state.error}
            retry={() => void state.refresh()}
          >
            {state.data &&
              (!state.data.items.length ? (
                <Empty
                  title={
                    ![
                      "q",
                      "kind",
                      "disciplines",
                      "categories",
                      "access",
                      "difficulty",
                      "tools",
                    ].some((k) => params.get(k))
                      ? kind === "sessions" ? challenges ? "No Challenges Published Yet" : "No Sessions Published Yet" : directory?.empty || "No Crews Published Yet"
                      : kind === "sessions"
                        ? challenges ? "No Matching Challenges" : "No Matching Sessions"
                        : "No Matching Results"
                  }
                  body={
                    params.size ? "Try fewer filters or reset your search." : ""
                  }
                  action={
                    params.size ? (
                      <button
                        className="button subtle"
                        onClick={() => setParams({})}
                      >
                        Reset Filters
                      </button>
                    ) : (
                      <Link
                        className="button subtle"
                        to={
                          kind === "resources"
                            ? "/learning/start/join"
                            : kind === "sessions"
                              ? "/learning/resources"
                              : kind === "reviews"
                                ? entry()
                                : "/projects"
                        }
                      >
                        {kind === "resources"
                          ? "Prepare to Join a Project"
                          : kind === "sessions"
                            ? "Explore Resources"
                            : kind === "reviews"
                              ? "Request Feedback"
                              : "Explore Projects"}
                      </Link>
                    )
                  }
                />
              ) : (
                <>
                  <div
                    className={
                      kind === "resources" ? "learning-grid" : kind === "sessions" ? "session-board" : "directory-list"
                    }
                  >
                    {state.data.items.map((r: any) =>
                      kind === "resources" ? (
                        <ResourceCard
                          key={r.id}
                          resource={r as LearningResource}
                        />
                      ) : kind === "sessions" ? (
                        <SessionCard session={r} key={r.id} />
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
      </div>
      {kind === "resources" && !params.size && <BeginnerPaths />}
    </div>
  </RelatedData>);
}
