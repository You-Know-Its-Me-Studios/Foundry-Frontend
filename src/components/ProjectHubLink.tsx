import { ArrowUpRight } from "@/components/icons";
import { useExpansion } from "../app/expansion";
import { request } from "../services/api";
import { Link } from "./ApplicationNavigation";

/** Opens the project's Alloy Hub in a new tab. Shown only to a member of that Hub who can use it. */
export function ProjectHubLink({
  projectId,
  label,
  primary = false,
  enabled = true
}: {
  projectId: string;
  label?: string;
  primary?: boolean;
  enabled?: boolean;
}) {
  const state = useExpansion(
    `project-hub:${projectId}`,
    () => request<{ hub: { id: string; name: string } | null }>(`/alloy/projects/${encodeURIComponent(projectId)}/hub`),
    { enabled: enabled && !!projectId }
  );
  const hub = state.data?.hub;
  if (!hub) return null;
  return (
    <Link
      className={primary ? "button" : "button secondary"}
      to={`/alloy/communities/${encodeURIComponent(hub.id)}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      {label || "Open Project Hub in Alloy"} <ArrowUpRight size={16} aria-hidden="true" />
    </Link>
  );
}
