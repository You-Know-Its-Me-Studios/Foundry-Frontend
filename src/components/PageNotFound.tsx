import { useFleetingBoil } from "../app/fleetingBoil";
import { Link } from "./ApplicationNavigation";
import { PageFrame } from "./PageFrame";
import "./page-not-found.css";

/** The page for an address that matches no route. Its small hand-inked mark is one of the few brand
 * moments whose ink boils (src/app/fleetingBoil.ts); the text and buttons stay still. */
export function PageNotFound() {
  useFleetingBoil(true);
  return (
    <PageFrame className="access-state-frame page-not-found-frame">
      <div className="empty page-not-found">
        <div className="empty-icon">
          <svg className="page-not-found-mark" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
            <path d="M17 7.5h22.5L49 17v39.5H17Z" />
            <path d="M39.5 7.5V17H49" />
            <path d="M23.5 28.5h18M23.5 36h13M23.5 43.5h8" />
          </svg>
        </div>
        <h1>Page Not Found</h1>
        <p>Check the address, or explore current projects.</p>
        <div className="actions">
          <Link className="button" to="/">
            Return Home
          </Link>
          <Link className="button subtle" to="/projects">
            Browse Projects
          </Link>
        </div>
      </div>
    </PageFrame>
  );
}
