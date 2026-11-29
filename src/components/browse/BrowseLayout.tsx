import { useSyncExternalStore, type ReactNode } from "react";
import { SlidersHorizontal, X } from "@/components/icons";
import { Modal } from "../ui";
import "./browse.css";

export function BrowseHeader({
  title,
  body,
  actions
}: {
  title: string;
  body?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="browse-header">
      <div>
        <h1>{title}</h1>
        {body && <p>{body}</p>}
      </div>
      {actions && <div className="browse-actions">{actions}</div>}
    </header>
  );
}

export function BrowseToolbar({ children }: { children: ReactNode }) {
  return <div className="browse-toolbar">{children}</div>;
}

/** Fewer results than one row of the browse grid, so the page invites builders to add theirs. */
export const FEW_RESULTS = 3;

/** A builder's next step beside a sparse or empty result set. */
export function BrowseCreatorPrompt({
  title,
  body,
  action
}: {
  title: string;
  body: string;
  action: ReactNode;
}) {
  return (
    <aside className="browse-creator-prompt" aria-label={title}>
      <div>
        <h2>{title}</h2>
        <p>{body}</p>
      </div>
      {action}
    </aside>
  );
}

export function BrowseFilterToggle({
  open,
  onClick,
  count = 0,
  label = "Filters"
}: {
  open: boolean;
  onClick: () => void;
  count?: number;
  label?: string;
}) {
  return (
    <button
      type="button"
      className={`button subtle browse-filter-toggle${open ? " selected" : ""}`}
      aria-expanded={open}
      aria-controls="browse-filters"
      onClick={onClick}
    >
      <SlidersHorizontal size={16} aria-hidden="true" />
      {label}
      {count > 0 && <span className="browse-filter-badge">{count}</span>}
    </button>
  );
}

const MOBILE_QUERY = "(max-width: 800px)";
const subscribeToMobile = (notify: () => void) => {
  const query = matchMedia(MOBILE_QUERY);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const isMobile = () => matchMedia(MOBILE_QUERY).matches;
const serverIsMobile = () => false;

/** Public catalog layout: full-width centered grid, with optional filters sitting above the grid
 * (anchored panel on wide viewports, bottom/modal sheet on narrow viewports). */
export function BrowseLayout({
  children,
  filters,
  open = false,
  onClose,
  filterTitle = "Filters"
}: {
  children: ReactNode;
  filters?: ReactNode;
  open?: boolean;
  onClose?: () => void;
  filterTitle?: string;
}) {
  const mobile = useSyncExternalStore(subscribeToMobile, isMobile, serverIsMobile);
  return (
    <div className="browse-layout browse-layout-above">
      {open &&
        filters &&
        onClose &&
        (mobile ? (
          <Modal title={filterTitle} onClose={onClose}>
            <div className="browse-filter-content" id="browse-filters">
              {filters}
              <button type="button" className="button browse-filter-done" onClick={onClose}>
                Show Results
              </button>
            </div>
          </Modal>
        ) : (
          <section className="browse-filter-panel" id="browse-filters" aria-label={filterTitle}>
            <div className="browse-filter-panel-bar">
              <strong className="browse-filter-panel-title">{filterTitle}</strong>
              <button
                type="button"
                className="icon-button"
                aria-label={`Close ${filterTitle}`}
                onClick={onClose}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="browse-filter-panel-body">{filters}</div>
          </section>
        ))}
      <div className="browse-results">{children}</div>
    </div>
  );
}
