import { useEffect, useState } from "react";
import { isDemoMode } from "../services/api";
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
export function Learning({ kind = "resources" }: { kind?: CommunityKind }) {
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
  const state = useExpansion(`learning:${kind}:${params}`, () =>
    expansionServices.community.list(kind, f),
  );
  const heading =
    kind === "resources"
      ? "Learning"
      : kind === "partners"
        ? "Tools & Deals"
        : kind === "reviews"
          ? "Review Requests"
          : kind === "crews"
            ? "Crews & Studios"
            : "Member Sessions";
  return (
    <div className="container section expansion-page">
      <PageHead
        eyebrow={kind === "resources" ? "Foundry Learning" : "Community"}
        title={heading}
        actions={
          kind === "partners" ? undefined : (
            <Link
              className="button subtle"
              to={
                person
                  ? `/workspace/editor/${kind}/new`
                  : `/sign-in?next=${encodeURIComponent(`/workspace/editor/${kind}/new`)}`
              }
            >
              {kind === "resources"
                ? "Write a Resource"
                : kind === "reviews"
                  ? "Request Feedback"
                  : kind === "crews"
                    ? "Create a Crew"
                    : "Host a Session"}
              <Plus size={17} />
            </Link>
          )
        }
      />
      <SponsoredSlot
        placement="learning"
        categories={params.get("categories")?.split(",") || []}
        disciplines={params.get("discipline")?.split(",") || []}
      />
      <nav className="tab-bar" aria-label="Learning">
        <Link to="/learning" className={kind === "resources" ? "active" : ""}>
          Resources
        </Link>
        <Link
          to="/learning/sessions"
          className={kind === "sessions" ? "active" : ""}
        >
          Sessions & Challenges
        </Link>
        <Link
          to="/learning/reviews"
          className={kind === "reviews" ? "active" : ""}
        >
          Review Requests
        </Link>
        <Link
          to="/learning/tools"
          className={kind === "partners" ? "active" : ""}
        >
          Tools & Deals
        </Link>
      </nav>
      <div className="learning-layout">
        <details
          className="learning-filters"
          open={filtersOpen}
          onToggle={(e) => setFiltersOpen(e.currentTarget.open)}
        >
          <summary>Filters</summary>
          <Field label="Search">
            <div className="search-input">
              <MagnifyingGlass size={18} />
              <input
                value={params.get("q") || ""}
                onChange={(e) => set("q", e.target.value)}
                placeholder={
                  isDemoMode
                    ? "Search Resources"
                    : `Search ${kind === "resources" ? "Resources" : kind === "sessions" ? "Sessions" : kind === "reviews" ? "Review Requests" : kind === "crews" ? "Crews" : "Tools & Deals"}`
                }
              />
            </div>
          </Field>
          {kind === "resources" && (
            <>
              <Field label="Resource Type">
                <select
                  value={f.kind || ""}
                  onChange={(e) => set("kind", e.target.value)}
                >
                  <option value="">All Types</option>
                  {[
                    "guide",
                    "screening",
                    "workflow",
                    "breakdown",
                    "practice",
                    "workshop",
                  ].map((v) => (
                    <option key={v} value={v}>
                      {label(v)}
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
          <button className="text-link" onClick={() => setParams({})}>
            Reset Filters
          </button>
        </details>
        <section aria-live="polite">
          <div className="results-toolbar">
            <p>
              {state.data?.total ?? 0}{" "}
              {kind === "resources" ? "Resources" : "Results"}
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
                    !isDemoMode &&
                    ![
                      "q",
                      "kind",
                      "disciplines",
                      "categories",
                      "access",
                      "difficulty",
                      "tools",
                    ].some((k) => params.get(k))
                      ? `No ${kind === "resources" ? "Resources" : kind === "sessions" ? "Sessions" : kind === "reviews" ? "Review Requests" : kind === "crews" ? "Crews" : "Deals"} Published Yet`
                      : "No Matching Results"
                  }
                  body={
                    params.size
                      ? "Try fewer filters or reset your search."
                      : kind === "partners"
                        ? "No current offers are published."
                        : "No published entries are available yet."
                  }
                  action={
                    params.size ? (
                      <button
                        className="button subtle"
                        onClick={() => setParams({})}
                      >
                        Reset Filters
                      </button>
                    ) : !isDemoMode && kind !== "partners" ? (
                      <Link
                        className="button subtle"
                        to={`/workspace/editor/${kind}/new`}
                      >
                        {kind === "sessions"
                          ? "Host a Session"
                          : kind === "reviews"
                            ? "Request Feedback"
                            : kind === "crews"
                              ? "Create a Crew"
                              : "Write a Resource"}
                      </Link>
                    ) : undefined
                  }
                />
              ) : (
                <>
                  <div
                    className={
                      kind === "resources" ? "learning-grid" : "directory-list"
                    }
                  >
                    {state.data.items.map((r: any) =>
                      kind === "resources" ? (
                        <ResourceCard
                          key={r.id}
                          resource={r as LearningResource}
                        />
                      ) : (
                        <article key={r.id} className="record-row">
                          <div>
                            <div className="tags">
                              {r.demo && <span>Demo</span>}
                              <span>
                                {label(r.kind || r.status || "published")}
                              </span>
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
    </div>
  );
}
