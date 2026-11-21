import { useSyncExternalStore, type ReactNode } from "react";
import { SlidersHorizontal } from "@phosphor-icons/react";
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
      className="button subtle browse-filter-toggle"
      aria-expanded={open}
      aria-controls="browse-filters"
      onClick={onClick}
    >
      <SlidersHorizontal size={16} />
      {label}
      {count > 0 && <span>{count}</span>}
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
// The server cannot know the screen width. Hydration starts from the server's desktop markup, which
// browse.css already hides at this width, and switches to the filter dialog right after.
const serverIsMobile = () => false;

export function BrowseLayout({
  children,
  filters,
  open,
  onClose,
  filterTitle = "Filters"
}: {
  children: ReactNode;
  filters: ReactNode;
  open: boolean;
  onClose: () => void;
  filterTitle?: string;
}) {
  const mobile = useSyncExternalStore(subscribeToMobile, isMobile, serverIsMobile);
  return (
    <div className="browse-layout">
      {mobile ? (
        open && (
          <Modal title={filterTitle} onClose={onClose}>
            <div className="browse-filter-content" id="browse-filters">
              {filters}
              <button type="button" className="button browse-filter-done" onClick={onClose}>
                Show Results
              </button>
            </div>
          </Modal>
        )
      ) : (
        <aside className="browse-sidebar" id="browse-filters" aria-label={filterTitle}>
          {filters}
        </aside>
      )}
      <div className="browse-results">{children}</div>
    </div>
  );
}
