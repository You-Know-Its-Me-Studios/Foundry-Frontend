import { useSyncExternalStore, type ReactNode } from "react";
import { SlidersHorizontal } from "@/components/icons";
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

// Matches mobile.css: at 800px and under the filters move into a dialog opened from the toolbar.
const MOBILE_QUERY = "(max-width: 800px)";
const subscribeToMobile = (notify: () => void) => {
  const query = matchMedia(MOBILE_QUERY);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const isMobile = () => matchMedia(MOBILE_QUERY).matches;
const serverIsMobile = () => false;

/** Public catalog layout: the filters in a column on the left and the toolbar and results on the
 * right. On narrow viewports the column gives way to a dialog the toolbar's Filters button opens;
 * the server always renders the column and the stylesheet hides it there until startup. */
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
    <div className={`browse-layout${filters ? " has-filters" : ""}`}>
      {filters && !mobile && (
        <aside className="browse-filter-panel" id="browse-filters" aria-label={filterTitle}>
          {filters}
        </aside>
      )}
      {open && filters && onClose && mobile && (
        <Modal title={filterTitle} onClose={onClose}>
          <div className="browse-filter-content" id="browse-filters">
            {filters}
            <button type="button" className="button browse-filter-done" onClick={onClose}>
              Show Results
            </button>
          </div>
        </Modal>
      )}
      <div className="browse-results">{children}</div>
    </div>
  );
}
