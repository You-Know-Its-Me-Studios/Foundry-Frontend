import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useLocation } from "react-router-dom";
import { Link } from "../ApplicationNavigation";
import { PageFrame } from "../PageFrame";
import { List, MagnifyingGlass, X } from "@/components/icons";
import { helpArticlePath, helpSectionPath, type HelpHeading, type HelpIndex } from "../../domain/help";
import { HelpSearchDialog, useHelpSearchShortcut } from "./HelpSearch";
import "../../help.css";

/** The left column: every section's groups and articles, filtered as you type. The current
 * section starts open; on narrow screens it is a drawer. */
function HelpSidebar({ index, sectionId, pathname, open, onClose, closeRef }: { index: HelpIndex; sectionId?: string; pathname: string; open: boolean; onClose: () => void; closeRef: RefObject<HTMLButtonElement | null> }) {
  const [filter, setFilter] = useState("");
  const words = filter.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const titles = new Map(index.articles.map(article => [`${article.section}/${article.slug}`, article.title]));
  const matches = (value: string) => words.every(word => value.toLowerCase().includes(word));
  return (
    <aside className="help-sidebar" data-open={open || undefined} aria-label="Help Center">
      <div className="help-sidebar-head">
        <Link to="/help" className="help-sidebar-home">
          Help Center
        </Link>
        <button ref={closeRef} type="button" className="icon-button help-drawer-close" onClick={onClose} aria-label="Close Navigation">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <label className="help-filter">
        <span className="sr-only">Filter articles</span>
        <input type="search" placeholder="Filter articles" value={filter} onChange={event => setFilter(event.target.value)} />
      </label>
      <nav id="help-nav" aria-label="Help Articles">
        {index.sections.map(section => {
          const groups = section.groups
            .map(group => ({
              title: group.title,
              articles: group.articles.filter(slug => !words.length || matches(`${titles.get(`${section.id}/${slug}`) || ""} ${group.title} ${section.title}`))
            }))
            .filter(group => group.articles.length);
          if (words.length && !groups.length) return null;
          return (
            <details key={section.id} className="help-nav-section" open={words.length > 0 || section.id === sectionId || undefined}>
              <summary>{section.title}</summary>
              <Link className="help-nav-overview" to={helpSectionPath(section.id)} aria-current={pathname === helpSectionPath(section.id) ? "page" : undefined} onClick={onClose}>
                Overview
              </Link>
              {groups.map(group => (
                <div key={group.title} className="help-nav-group">
                  <p className="help-nav-group-title">{group.title}</p>
                  <ul>
                    {group.articles.map(slug => {
                      const path = helpArticlePath(section.id, slug);
                      return (
                        <li key={slug}>
                          <Link to={path} aria-current={pathname === path ? "page" : undefined} onClick={onClose}>
                            {titles.get(`${section.id}/${slug}`) || slug}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </details>
          );
        })}
        {words.length > 0 && !index.sections.some(section => section.groups.some(group => group.articles.some(slug => matches(`${titles.get(`${section.id}/${slug}`) || ""} ${group.title} ${section.title}`)))) && (
          <p className="help-nav-empty">No article titles match. Try search for headings and error codes.</p>
        )}
      </nav>
    </aside>
  );
}

/** The right column: the article's headings, with the one being read highlighted. */
function HelpToc({ headings }: { headings: HelpHeading[] }) {
  const [active, setActive] = useState(headings[0]?.id);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      // The last heading above the reading line is the section being read.
      let current = headings[0]?.id;
      for (const heading of headings) {
        const element = document.getElementById(heading.id);
        if (element && element.getBoundingClientRect().top <= 120) current = heading.id;
      }
      // At the very bottom, the last heading may never reach the line; the end of the page wins.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = headings[headings.length - 1]?.id;
      setActive(current);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [headings]);
  return (
    <nav className="help-toc" aria-labelledby="on-this-page">
      <p id="on-this-page" className="help-toc-title">
        On This Page
      </p>
      <ul>
        {headings.map(heading => (
          <li key={heading.id} data-depth={heading.depth}>
            <a href={`#${heading.id}`} aria-current={active === heading.id ? "location" : undefined}>
              {heading.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * The Help Center's documentation layout: the section tree on the left, the page in the middle
 * and, for articles, "On This Page" on the right. Search opens from the toolbar, "/" or Cmd/Ctrl+K.
 */
export function HelpLayout({ index, sectionId, headings, children }: { index: HelpIndex; sectionId?: string; headings?: HelpHeading[]; children: ReactNode }) {
  const { pathname } = useLocation();
  const [drawer, setDrawer] = useState(false);
  const [searching, setSearching] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const browse = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);
  const openSearch = useCallback(() => setSearching(true), []);
  const shortcut = useHelpSearchShortcut(root, openSearch);
  useEffect(() => setDrawer(false), [pathname]);
  // Opening the drawer moves focus into it; closing it returns focus to Browse.
  useEffect(() => {
    if (drawer) close.current?.focus();
    else if (opened.current) browse.current?.focus();
    opened.current = drawer;
    if (!drawer) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawer(false);
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [drawer]);
  const toc = headings && headings.length > 1 ? headings : undefined;
  return (
    <PageFrame className="help-docs-page">
      <div ref={root} className="help-docs" data-toc={toc ? "" : undefined}>
        <HelpSidebar index={index} sectionId={sectionId} pathname={pathname} open={drawer} onClose={() => setDrawer(false)} closeRef={close} />
        {drawer && <div className="help-drawer-backdrop" aria-hidden="true" onClick={() => setDrawer(false)} />}
        {/* While the drawer is open, the page behind it can't be reached by keyboard or screen reader. */}
        <div className="help-main" inert={drawer}>
          <div className="help-toolbar">
            <button ref={browse} type="button" className="button subtle help-drawer-open" aria-controls="help-nav" aria-expanded={drawer} onClick={() => setDrawer(true)}>
              <List size={18} aria-hidden="true" />
              Browse
            </button>
            <button type="button" className="help-search-button" onClick={openSearch} aria-keyshortcuts={shortcut ? `${shortcut} /` : "/"}>
              <MagnifyingGlass size={18} aria-hidden="true" />
              <span>Search docs</span>
              <kbd aria-hidden="true">{shortcut?.startsWith("Meta") ? "⌘K" : "Ctrl K"}</kbd>
            </button>
          </div>
          {children}
        </div>
        {toc && <HelpToc headings={toc} />}
      </div>
      <HelpSearchDialog index={index} open={searching} onClose={() => setSearching(false)} />
    </PageFrame>
  );
}
