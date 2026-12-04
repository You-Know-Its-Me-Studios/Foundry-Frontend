import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Folder,
  GameController,
  MagnifyingGlass,
  ShoppingBag,
  Users
} from "@/components/icons";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { SectionLoader } from "../components/loading/Loaders";
import { Avatar } from "../components/ui/avatar";
import { Badge, Empty, PageHead } from "../components/ui/core";
import { ErrorBox } from "../components/ui/errors";
import type { MarketProduct } from "../domain/marketplace";
import type { Profile, Project } from "../domain/models";
import { playUrl } from "../domain/origins";
import { profilePath } from "../domain/profile-path";
import { playApi, priceLabel, type PlayCard } from "../play/api";
import { courseServices, type CourseCatalogueItem } from "../services/courses";
import { marketplaceServices } from "../services/marketplace";
import styles from "./GlobalSearch.module.css";

type Scope = "all" | "projects" | "people" | "marketplace" | "courses" | "games";

type SectionState<T> = {
  items: T[];
  total: number;
  error?: string;
};

type SearchSnapshot = {
  projects: SectionState<Project>;
  people: SectionState<Profile>;
  marketplace: SectionState<MarketProduct>;
  courses: SectionState<CourseCatalogueItem>;
  games: SectionState<PlayCard>;
};

const emptySection = <T,>(): SectionState<T> => ({ items: [], total: 0 });
const emptySnapshot = (): SearchSnapshot => ({
  projects: emptySection(),
  people: emptySection(),
  marketplace: emptySection(),
  courses: emptySection(),
  games: emptySection()
});

const SCOPES: { id: Scope; label: string }[] = [
  { id: "all", label: "All" },
  { id: "projects", label: "Projects" },
  { id: "people", label: "People" },
  { id: "marketplace", label: "Marketplace" },
  { id: "courses", label: "Courses" },
  { id: "games", label: "Glint Games" }
];

const productPriceLabel = (product: MarketProduct) => {
  if (product.pricing === "free") return "Free";
  const amounts = product.licenses.map(l => l.price || l.minimum).filter(n => n > 0);
  if (!amounts.length) return "Free";
  return `$${(Math.min(...amounts) / 100).toFixed(2)}`;
};

export function GlobalSearch() {
  const { services } = useApp();
  const [params, setParams] = useSearchParams();
  const query = (params.get("q") || params.get("search") || "").trim();
  const rawType = params.get("type") as Scope | null;
  const scope: Scope = SCOPES.some(item => item.id === rawType) ? (rawType as Scope) : "all";

  const [draft, setDraft] = useState(query);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchSnapshot>(emptySnapshot);

  useEffect(() => {
    setDraft(query);
  }, [query]);

  useEffect(() => {
    if (!query) {
      setResults(emptySnapshot());
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    const limit = scope === "all" ? 6 : 12;

    void Promise.allSettled([
      services.catalog.projects({ search: query, page: 1, pageSize: limit }),
      services.catalog.people({ search: query, page: 1, pageSize: limit }),
      marketplaceServices.search({ q: query, page: 1, pageSize: limit }),
      courseServices.list(1, false, { q: query }),
      playApi.list({ q: query, page: 1 })
    ]).then(([projectsRes, peopleRes, marketRes, coursesRes, gamesRes]) => {
      if (!active) return;
      setResults({
        projects:
          projectsRes.status === "fulfilled"
            ? { items: projectsRes.value.items.slice(0, limit), total: projectsRes.value.total }
            : { items: [], total: 0, error: "Projects could not be searched right now." },
        people:
          peopleRes.status === "fulfilled"
            ? { items: peopleRes.value.items.slice(0, limit), total: peopleRes.value.total }
            : { items: [], total: 0, error: "People could not be searched right now." },
        marketplace:
          marketRes.status === "fulfilled"
            ? { items: marketRes.value.items.slice(0, limit), total: marketRes.value.total }
            : { items: [], total: 0, error: "Marketplace could not be searched right now." },
        courses:
          coursesRes.status === "fulfilled"
            ? { items: coursesRes.value.items.slice(0, limit), total: coursesRes.value.total }
            : { items: [], total: 0, error: "Courses could not be searched right now." },
        games:
          gamesRes.status === "fulfilled"
            ? { items: gamesRes.value.items.slice(0, limit), total: gamesRes.value.total }
            : { items: [], total: 0, error: "Glint games could not be searched right now." }
      });
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [query, scope, services]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = draft.trim();
    const next = new URLSearchParams();
    if (trimmed) next.set("q", trimmed);
    if (scope !== "all") next.set("type", scope);
    setParams(next);
  };

  const selectScope = (nextScope: Scope) => {
    const next = new URLSearchParams();
    if (query) next.set("q", query);
    if (nextScope !== "all") next.set("type", nextScope);
    setParams(next, { preventScrollReset: true });
  };

  const counts: Record<Scope, number> = {
    all:
      results.projects.total +
      results.people.total +
      results.marketplace.total +
      results.courses.total +
      results.games.total,
    projects: results.projects.total,
    people: results.people.total,
    marketplace: results.marketplace.total,
    courses: results.courses.total,
    games: results.games.total
  };

  const show = (id: Exclude<Scope, "all">) => scope === "all" || scope === id;
  const hasAnyResults =
    (show("projects") && results.projects.items.length > 0) ||
    (show("people") && results.people.items.length > 0) ||
    (show("marketplace") && results.marketplace.items.length > 0) ||
    (show("courses") && results.courses.items.length > 0) ||
    (show("games") && results.games.items.length > 0);
  const hasAnyError =
    (show("projects") && !!results.projects.error) ||
    (show("people") && !!results.people.error) ||
    (show("marketplace") && !!results.marketplace.error) ||
    (show("courses") && !!results.courses.error) ||
    (show("games") && !!results.games.error);

  return (
    <PageFrame>
      <div className={`container ${styles.page}`}>
        <PageHead
          eyebrow="Search"
          title={query ? `Results for "${query}"` : "Search Foundry"}
          body="Search projects, builders, marketplace tools, courses, and Glint browser games in one place."
        />

        <form className={styles.searchBar} role="search" aria-label="Search Foundry" onSubmit={submit}>
          <div className={styles.inputWrap}>
            <MagnifyingGlass size={18} className={styles.inputIcon} aria-hidden="true" />
            <input
              type="search"
              name="q"
              value={draft}
              maxLength={200}
              placeholder="Search projects, people, tools, courses, or games"
              aria-label="Search Foundry"
              onChange={event => setDraft(event.target.value)}
            />
          </div>
          <button type="submit" className="button">
            Search
          </button>
        </form>

        {query ? (
          <>
            <div className={styles.tabs} role="tablist" aria-label="Filter search results">
              {SCOPES.map(item => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={scope === item.id}
                  className={`${styles.tab}${scope === item.id ? ` ${styles.tabActive}` : ""}`}
                  onClick={() => selectScope(item.id)}
                >
                  <span>{item.label}</span>
                  {!loading && <span className={styles.count}>{counts[item.id]}</span>}
                </button>
              ))}
            </div>

            {loading ? (
              <SectionLoader label="Searching Foundry…" />
            ) : !hasAnyResults && !hasAnyError ? (
              <Empty
                icon="search"
                title={`No matches for "${query}"`}
                body="Try a broader keyword, a tool name, a discipline, or browse one of the directories directly."
                action={
                  <div className={styles.quickLinks}>
                    <Link className="button subtle" to="/projects">
                      Browse Projects
                    </Link>
                    <Link className="button subtle" to="/people">
                      Browse People
                    </Link>
                    <Link className="button subtle" to="/marketplace">
                      Browse Marketplace
                    </Link>
                    <Link className="button subtle" to="/learning">
                      Browse Learning
                    </Link>
                  </div>
                }
              />
            ) : (
              <div className={styles.sections}>
                {show("projects") && (results.projects.items.length > 0 || results.projects.error) && (
                  <section className={styles.section} aria-labelledby="search-projects">
                    <div className={styles.sectionHead}>
                      <h2 id="search-projects">
                        <Folder size={18} aria-hidden="true" />
                        Projects ({results.projects.total})
                      </h2>
                      <Link className="text-link" to={`/projects?search=${encodeURIComponent(query)}`}>
                        All matching projects <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                    </div>
                    {results.projects.error && <ErrorBox error={results.projects.error} variant="inline" />}
                    <div className={styles.grid}>
                      {results.projects.items.map(project => (
                        <Link key={project.id} to={`/projects/${project.id}`} className={styles.card}>
                          <div className={styles.cardTitle}>
                            <span>{project.name}</span>
                            {project.stage && <Badge>{project.stage}</Badge>}
                          </div>
                          {project.tagline && <p className={styles.cardSummary}>{project.tagline}</p>}
                          {project.stack?.length > 0 && (
                            <span className={styles.cardMeta}>{project.stack.slice(0, 4).join(" · ")}</span>
                          )}
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

                {show("people") && (results.people.items.length > 0 || results.people.error) && (
                  <section className={styles.section} aria-labelledby="search-people">
                    <div className={styles.sectionHead}>
                      <h2 id="search-people">
                        <Users size={18} aria-hidden="true" />
                        People ({results.people.total})
                      </h2>
                      <Link className="text-link" to={`/people?search=${encodeURIComponent(query)}`}>
                        All matching people <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                    </div>
                    {results.people.error && <ErrorBox error={results.people.error} variant="inline" />}
                    <div className={styles.grid}>
                      {results.people.items.map(person => (
                        <Link key={person.id} to={profilePath(person)} className={styles.card}>
                          <div className={styles.personRow}>
                            <Avatar person={person} size="medium" />
                            <div>
                              <div className={styles.cardTitle}>
                                <span>{person.name}</span>
                              </div>
                              {person.handle && <span className={styles.cardMeta}>@{person.handle}</span>}
                            </div>
                          </div>
                          {person.headline && <p className={styles.cardSummary}>{person.headline}</p>}
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

                {show("marketplace") && (results.marketplace.items.length > 0 || results.marketplace.error) && (
                  <section className={styles.section} aria-labelledby="search-marketplace">
                    <div className={styles.sectionHead}>
                      <h2 id="search-marketplace">
                        <ShoppingBag size={18} aria-hidden="true" />
                        Marketplace ({results.marketplace.total})
                      </h2>
                      <Link className="text-link" to={`/marketplace?q=${encodeURIComponent(query)}`}>
                        All matching tools &amp; assets <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                    </div>
                    {results.marketplace.error && <ErrorBox error={results.marketplace.error} variant="inline" />}
                    <div className={styles.grid}>
                      {results.marketplace.items.map(product => (
                        <Link key={product.id} to={`/marketplace/products/${product.id}`} className={styles.card}>
                          <div className={styles.cardTitle}>
                            <span>{product.title}</span>
                            <Badge>{productPriceLabel(product)}</Badge>
                          </div>
                          {product.summary && <p className={styles.cardSummary}>{product.summary}</p>}
                          <span className={styles.cardMeta}>
                            {product.category.replace(/-/g, " ")}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

                {show("courses") && (results.courses.items.length > 0 || results.courses.error) && (
                  <section className={styles.section} aria-labelledby="search-courses">
                    <div className={styles.sectionHead}>
                      <h2 id="search-courses">
                        <BookOpen size={18} aria-hidden="true" />
                        Courses ({results.courses.total})
                      </h2>
                      <Link className="text-link" to={`/learning?q=${encodeURIComponent(query)}`}>
                        All matching courses <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                    </div>
                    {results.courses.error && <ErrorBox error={results.courses.error} variant="inline" />}
                    <div className={styles.grid}>
                      {results.courses.items.map(course => (
                        <Link key={course.id} to={`/learning/courses/${course.id}`} className={styles.card}>
                          <div className={styles.cardTitle}>
                            <span>{course.title}</span>
                            {course.difficulty && <Badge>{course.difficulty}</Badge>}
                          </div>
                          {course.summary && <p className={styles.cardSummary}>{course.summary}</p>}
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

                {show("games") && (results.games.items.length > 0 || results.games.error) && (
                  <section className={styles.section} aria-labelledby="search-games">
                    <div className={styles.sectionHead}>
                      <h2 id="search-games">
                        <GameController size={18} aria-hidden="true" />
                        Glint Games ({results.games.total})
                      </h2>
                      <a
                        className="text-link"
                        href={playUrl(`/search?q=${encodeURIComponent(query)}`)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Browse on Glint <ArrowUpRight size={15} aria-hidden="true" />
                      </a>
                    </div>
                    {results.games.error && <ErrorBox error={results.games.error} variant="inline" />}
                    <div className={styles.grid}>
                      {results.games.items.map(game => (
                        <a
                          key={game.id}
                          href={playUrl(`/games/${encodeURIComponent(game.slug)}`)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.card}
                        >
                          <div className={styles.cardTitle}>
                            <span>{game.title}</span>
                            <Badge>{priceLabel(game.price)}</Badge>
                          </div>
                          {game.description && <p className={styles.cardSummary}>{game.description}</p>}
                          <span className={styles.cardMeta}>
                            by {game.creator.name} · Play in browser on Glint
                          </span>
                        </a>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}
          </>
        ) : (
          <section className={styles.emptyPrompt}>
            <p>Search across every catalog in the Foundry workshop or jump straight into a directory:</p>
            <div className={styles.quickLinks}>
              <Link className="button subtle" to="/projects">
                <Folder size={16} aria-hidden="true" /> Projects &amp; Roles
              </Link>
              <Link className="button subtle" to="/people">
                <Users size={16} aria-hidden="true" /> People
              </Link>
              <Link className="button subtle" to="/marketplace">
                <ShoppingBag size={16} aria-hidden="true" /> Marketplace
              </Link>
              <Link className="button subtle" to="/learning">
                <BookOpen size={16} aria-hidden="true" /> Learning
              </Link>
              <a
                className="button subtle"
                href={playUrl("/")}
                target="_blank"
                rel="noopener noreferrer"
              >
                <GameController size={16} aria-hidden="true" /> Glint Games
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>
          </section>
        )}
      </div>
    </PageFrame>
  );
}
