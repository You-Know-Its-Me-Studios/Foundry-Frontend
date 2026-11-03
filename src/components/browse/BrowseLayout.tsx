import { useEffect, useState, type ReactNode } from "react";
import { SlidersHorizontal } from "@phosphor-icons/react";
import { Modal } from "../ui";
import "./browse.css";

export function BrowseHeader({
  title,
  body,
  actions,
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
  label = "Filters",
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

export function BrowseLayout({
  children,
  filters,
  open,
  onClose,
  filterTitle = "Filters",
}: {
  children: ReactNode;
  filters: ReactNode;
  open: boolean;
  onClose: () => void;
  filterTitle?: string;
}) {
  const [mobile, setMobile] = useState(
    () => typeof matchMedia === "function" && matchMedia("(max-width: 800px)").matches,
  );
  useEffect(() => {
    const query = matchMedia("(max-width: 800px)");
    const update = () => setMobile(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return (
    <div className="browse-layout">
      {mobile ? (
        open && (
          <Modal title={filterTitle} onClose={onClose}>
            <div className="browse-filter-content" id="browse-filters">
              {filters}
              <button
                type="button"
                className="button browse-filter-done"
                onClick={onClose}
              >
                Show Results
              </button>
            </div>
          </Modal>
        )
      ) : (
        <aside
          className="browse-sidebar"
          id="browse-filters"
          aria-label={filterTitle}
        >
          {filters}
        </aside>
      )}
      <div className="browse-results">{children}</div>
    </div>
  );
}
