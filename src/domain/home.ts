import { isRecruitingRole } from "./collaboration";
import type { Project, Role } from "./models";
export function projectSearchPath(query: string) {
  const value = query.trim();
  return value
    ? `/projects?${new URLSearchParams({ search: value })}`
    : "/projects";
}
export function homeProjects(
  projects: Project[],
  roles: Role[],
  excludedPeople: readonly string[] = [],
  counts: Record<string, number> = {},
  limit = 8,
) {
  return projects
    .filter(
      (p) =>
        p.status === "published" &&
        p.visibility === "public" &&
        !p.hidden &&
        !excludedPeople.includes(p.ownerId) &&
        ["active", "interest"].includes(p.recruitment),
    )
    .map((project) => ({
      project,
      role: roles.find(
        (r) => r.projectId === project.id && isRecruitingRole(project, r, counts[`role:${r.id}`] || 0),
      ),
    }))
    .filter(({ role }) => !!role)
    .slice(0, limit);
}
