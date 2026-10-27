import type { Profile, Project, Role } from "./models";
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
        (r) => r.projectId === project.id && r.status === "open",
      ),
    }))
    .filter(({ project, role }) => role || project.recruitment === "interest")
    .slice(0, 3);
}
export function homePeople(
  people: Profile[],
  excludedPeople: readonly string[] = [],
) {
  return people
    .filter(
      (p) =>
        p.visibility === "public" &&
        !p.moderationHidden &&
        !excludedPeople.includes(p.id) &&
        ["open", "limited"].includes(p.availability),
    )
    .slice(0, 3);
}
