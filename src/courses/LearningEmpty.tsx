import type { ReactNode } from "react";
import { Link } from "../components/ApplicationNavigation";
import { Empty } from "../components/ui";

/** Empty content follows a successful read; loading and failures stay in DataState. */
export function LearningEmpty({
  title,
  matching,
  filtered = false,
  pageEmpty = false,
  startSessionTo,
  action
}: {
  title: string;
  matching?: string;
  filtered?: boolean;
  pageEmpty?: boolean;
  startSessionTo?: string;
  /** The next step offered when nothing exists yet (not when filters or paging hide results). */
  action?: ReactNode;
}) {
  return (
    <Empty
      icon="learning"
      title={
        pageEmpty
          ? "No results on this page."
          : filtered
            ? matching || "No matching results"
            : title
      }
      body={
        pageEmpty
          ? "Choose another page using the pagination controls."
          : filtered
            ? "Try adjusting your search or filters."
            : ""
      }
      action={
        !filtered && !pageEmpty && action ? (
          action
        ) : !filtered && !pageEmpty && startSessionTo ? (
          <Link className="button subtle" to={startSessionTo}>
            Start a Session
          </Link>
        ) : undefined
      }
    />
  );
}
