import {
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent
} from "react";
import { useLocation } from "react-router-dom";
import {
  ArrowUpRight,
  BookOpen,
  Folder,
  GameController,
  MagnifyingGlass,
  ShoppingBag,
  Users,
  X
} from "@/components/icons";
import { AppContext } from "../app/state";
import { Link, useNavigate } from "./ApplicationNavigation";
import type { MarketProduct } from "../domain/marketplace";
import type { Profile, Project } from "../domain/models";
import { playUrl } from "../domain/origins";
import { profilePath } from "../domain/profile-path";
import type { PlayCard } from "../play/api";
import type { CourseCatalogueItem } from "../services/courses";
import styles from "./HeaderSearch.module.css";

type Scope = "all" | "projects" | "people" | "marketplace" | "courses" | "games";

type SearchHit = {
  key: string;
  group: Exclude<Scope, "all">;
  title: string;
  meta: string;
  tag?: string;
  to: string;
  external?: boolean;
};

type Snapshot = {
  projects: Project[];
  people: Profile[];
  marketplace: MarketProduct[];
  courses: CourseCatalogueItem[];
  games: PlayCard[];
};

const EMPTY_SNAPSHOT: Snapshot = {
  projects: [],
  people: [],
  marketplace: [],
  courses: [],
  games: []
};

const SCOPES: { id: Scope; label: string }[] = [
  { id: "all", label: "All" },
  { id: "projects", label: "Projects" },
  { id: "people", label: "People" },
  { id: "marketplace", label: "Marketplace" },
  { id: "courses", label: "Courses" },
  { id: "games", label: "Glint" }
];

const QUICK_DESTINATIONS = [
  { to: "/projects", label: "Projects" },
  { to: "/people", label: "People" },
  { to: "/marketplace", label: "Marketplace" },
  { to: "/learning", label: "Learning" }
];

function formatProductPrice(product: MarketProduct) {
  if (product.pricing === "free") return "Free";
  const amounts = (product.licenses || []).map(l => l.price || l.minimum).filter(n => n > 0);
  if (!amounts.length) return "Free";
  return `$${(Math.min(...amounts) / 100).toFixed(2)}`;
}

function formatGamePrice(cents: number) {
  return cents > 0 ? `$${(cents / 100).toFixed(2)}` : "Free";
}

export function HeaderSearch({ id, className }: { id: string; className: string }) {
  const app = useContext(AppContext);
  const catalog = app?.services?.catalog;
  const navigate = useNavigate();
  const location = useLocation();
  const listboxId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const requestSeq = useRef(0);

  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<Scope>("all");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY_SNAPSHOT);
  const [activeIndex, setActiveIndex] = useState(-1);

  const trimmed = query.trim();

  useEffect(() => {
    setOpen(false);
    setActiveIndex(-1);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!trimmed) {
      requestSeq.current += 1;
      setSnapshot(EMPTY_SNAPSHOT);
      setLoading(false);
      setActiveIndex(-1);
      return;
    }

    const seq = ++requestSeq.current;
    setLoading(true);

    const timer = window.setTimeout(() => {
      if (seq !== requestSeq.current) return;
      setSnapshot(EMPTY_SNAPSHOT);
      let remaining = 5;
      const done = () => {
        remaining -= 1;
        if (remaining <= 0 && seq === requestSeq.current) {
          setLoading(false);
        }
      };

      const run = <K extends keyof Snapshot>(key: K, task: () => Promise<Snapshot[K]>) => {
        void Promise.resolve()
          .then(task)
          .then(items => {
            if (seq !== requestSeq.current) return;
            setSnapshot(current => ({ ...current, [key]: Array.isArray(items) ? items.slice(0, 4) : [] }));
            setActiveIndex(-1);
          })
          .catch(() => {
            // Keep other categories responsive if one catalog is unavailable.
          })
          .finally(done);
      };

      run("people", async () => {
        if (!catalog) return [];
        const res = await catalog.people({ search: trimmed, page: 1, pageSize: 4 });
        return res.items || [];
      });

      run("projects", async () => {
        if (!catalog) return [];
        const res = await catalog.projects({ search: trimmed, page: 1, pageSize: 4 });
        return res.items || [];
      });

      run("marketplace", async () => {
        const { marketplaceServices } = await import("../services/marketplace");
        const res = await marketplaceServices.search({ q: trimmed, page: 1, pageSize: 4 });
        return res.items || [];
      });

      run("courses", async () => {
        const { courseServices } = await import("../services/courses");
        const res = await courseServices.list(1, false, { q: trimmed });
        return res.items || [];
      });

      run("games", async () => {
        const { playApi } = await import("../play/api");
        const res = await playApi.list({ q: trimmed, page: 1 });
        return res.items || [];
      });
    }, 150);

    return () => window.clearTimeout(timer);
  }, [trimmed, catalog]);

  const groupedHits = useMemo(() => {
    const projectHits: SearchHit[] = snapshot.projects.map(project => ({
      key: `project:${project.id}`,
      group: "projects",
      title: project.name,
      meta: project.tagline || project.overview || project.category || "Project",
      tag: project.stage || "Project",
      to: `/projects/${project.id}`
    }));
    const peopleHits: SearchHit[] = snapshot.people.map(person => ({
      key: `person:${person.id}`,
      group: "people",
      title: person.name,
      meta: person.headline || (person.handle ? `@${person.handle}` : "Builder"),
      tag: person.handle ? `@${person.handle}` : undefined,
      to: profilePath(person)
    }));
    const marketHits: SearchHit[] = snapshot.marketplace.map(product => ({
      key: `market:${product.id}`,
      group: "marketplace",
      title: product.title,
      meta: product.summary || product.category || "Marketplace listing",
      tag: formatProductPrice(product),
      to: `/marketplace/products/${product.id}`
    }));
    const courseHits: SearchHit[] = snapshot.courses.map(course => ({
      key: `course:${course.id}`,
      group: "courses",
      title: course.title,
      meta: course.summary || "Course",
      tag: course.difficulty || "Course",
      to: `/learning/courses/${course.id}`
    }));
    const gameHits: SearchHit[] = snapshot.games.map(game => ({
      key: `game:${game.id}`,
      group: "games",
      title: game.title,
      meta: Array.isArray(game.genres) && game.genres.length ? game.genres.join(" · ") : "Browser game on Glint",
      tag: formatGamePrice(game.price),
      to: playUrl(`/games/${game.slug}`),
      external: true
    }));

    return {
      projects: projectHits,
      people: peopleHits,
      marketplace: marketHits,
      courses: courseHits,
      games: gameHits
    };
  }, [snapshot]);

  const visibleSections = useMemo(() => {
    const all: Array<{
      id: Exclude<Scope, "all">;
      label: string;
      Icon: typeof Folder;
      items: SearchHit[];
    }> = [
      { id: "projects", label: "Projects", Icon: Folder, items: groupedHits.projects },
      { id: "people", label: "People", Icon: Users, items: groupedHits.people },
      { id: "marketplace", label: "Marketplace", Icon: ShoppingBag, items: groupedHits.marketplace },
      { id: "courses", label: "Courses", Icon: BookOpen, items: groupedHits.courses },
      { id: "games", label: "Glint Games", Icon: GameController, items: groupedHits.games }
    ];
    return all.filter(section => (scope === "all" || scope === section.id) && section.items.length > 0);
  }, [groupedHits, scope]);

  const flatHits = useMemo(() => visibleSections.flatMap(section => section.items), [visibleSections]);

  const counts: Record<Scope, number> = {
    all:
      groupedHits.projects.length +
      groupedHits.people.length +
      groupedHits.marketplace.length +
      groupedHits.courses.length +
      groupedHits.games.length,
    projects: groupedHits.projects.length,
    people: groupedHits.people.length,
    marketplace: groupedHits.marketplace.length,
    courses: groupedHits.courses.length,
    games: groupedHits.games.length
  };

  const openHit = (hit: SearchHit) => {
    setOpen(false);
    setActiveIndex(-1);
    if (hit.external) {
      window.open(hit.to, "_blank", "noopener,noreferrer");
    } else {
      navigate(hit.to);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!trimmed) {
      setOpen(true);
      return;
    }
    const chosen = activeIndex >= 0 ? flatHits[activeIndex] : flatHits[0];
    if (chosen) {
      openHit(chosen);
    } else {
      setOpen(true);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      setOpen(true);
      return;
    }
    if (!flatHits.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex(current => (current + 1) % flatHits.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(current => (current <= 0 ? flatHits.length - 1 : current - 1));
    } else if (event.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <div ref={rootRef} className={`${styles.wrap} ${className}`}>
      <form
        onSubmit={handleSubmit}
        className={`search-input ${styles.field}`}
        role="search"
        aria-label="Search Foundry"
      >
        <MagnifyingGlass size={18} aria-hidden="true" />
        <label className="sr-only" htmlFor={id}>
          Search Foundry
        </label>
        <input
          ref={inputRef}
          id={id}
          name="q"
          type="text"
          inputMode="search"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          aria-activedescendant={activeIndex >= 0 && flatHits[activeIndex] ? `${listboxId}-${activeIndex}` : undefined}
          value={query}
          onFocus={() => setOpen(true)}
          onChange={event => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search projects, people, tools, courses"
          maxLength={200}
        />
        {query && (
          <button
            type="button"
            className={styles.clearBtn}
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              setSnapshot(EMPTY_SNAPSHOT);
              setScope("all");
              setActiveIndex(-1);
              inputRef.current?.focus();
            }}
          >
            <X size={15} aria-hidden="true" />
          </button>
        )}
      </form>

      {open && (
        <div id={listboxId} className={styles.panel} role="listbox" aria-label="Search suggestions">
          {!trimmed ? (
            <>
              <p className={styles.groupTitle}>Quick jump</p>
              <div className={styles.quickLinks}>
                {QUICK_DESTINATIONS.map(dest => (
                  <Link
                    key={dest.to}
                    to={dest.to}
                    className={styles.quickLink}
                    onClick={() => setOpen(false)}
                  >
                    {dest.label}
                  </Link>
                ))}
                <a
                  href={playUrl("/")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.quickLink}
                  onClick={() => setOpen(false)}
                >
                  Glint Games
                  <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              </div>
            </>
          ) : (
            <>
              <div className={styles.scopes} role="group" aria-label="Filter search results">
                {SCOPES.map(item => {
                  const count = counts[item.id];
                  const active = scope === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      className={`${styles.scopeBtn}${active ? ` ${styles.scopeBtnActive}` : ""}`}
                      onMouseDown={event => event.preventDefault()}
                      onClick={() => {
                        setScope(item.id);
                        setActiveIndex(-1);
                      }}
                    >
                      <span>{item.label}</span>
                      {count > 0 && <span>({count})</span>}
                    </button>
                  );
                })}
              </div>

              {loading && flatHits.length === 0 ? (
                <div className={styles.status} role="status">
                  Searching for “{trimmed}”…
                </div>
              ) : flatHits.length === 0 ? (
                <div className={styles.status} role="status">
                  No matches for “{trimmed}”. Try another keyword or switch category.
                </div>
              ) : (
                visibleSections.map(section => (
                  <div className={styles.group} key={section.id}>
                    <p className={styles.groupTitle}>
                      <section.Icon size={13} aria-hidden="true" />
                      <span>{section.label}</span>
                    </p>
                    {section.items.map(hit => {
                      const flatIndex = flatHits.indexOf(hit);
                      const isActive = flatIndex === activeIndex;
                      const body = (
                        <>
                          <span className={styles.itemCopy}>
                            <span className={styles.itemTitle}>{hit.title}</span>
                            <span className={styles.itemMeta}>{hit.meta}</span>
                          </span>
                          {hit.tag && (
                            <span className={styles.itemTag}>
                              {hit.tag}
                              {hit.external ? " ↗" : ""}
                            </span>
                          )}
                        </>
                      );

                      return hit.external ? (
                        <a
                          key={hit.key}
                          id={`${listboxId}-${flatIndex}`}
                          role="option"
                          aria-selected={isActive}
                          href={hit.to}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`${styles.item}${isActive ? ` ${styles.itemActive}` : ""}`}
                          onMouseEnter={() => setActiveIndex(flatIndex)}
                          onClick={() => setOpen(false)}
                        >
                          {body}
                        </a>
                      ) : (
                        <Link
                          key={hit.key}
                          id={`${listboxId}-${flatIndex}`}
                          role="option"
                          aria-selected={isActive}
                          to={hit.to}
                          className={`${styles.item}${isActive ? ` ${styles.itemActive}` : ""}`}
                          onMouseEnter={() => setActiveIndex(flatIndex)}
                          onClick={() => setOpen(false)}
                        >
                          {body}
                        </Link>
                      );
                    })}
                  </div>
                ))
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
