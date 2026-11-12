import type { Project } from "./models";

type ProjectImages = Pick<Project, "imageMediaIds" | "coverMediaId" | "evidence">;
/** Only public legacy covers can become presentation images implicitly. */
export function projectListingImageIds(project: ProjectImages): string[] {
  if (project.imageMediaIds) return project.imageMediaIds;
  const covers =
    project.evidence
      ?.filter(item => item.kind === "cover" && item.visibility === "public" && item.mediaId)
      .map(item => item.mediaId!) || [];
  return [...new Set(covers.length ? covers : project.coverMediaId ? [project.coverMediaId] : [])];
}
export function projectCoverMediaId(project: ProjectImages): string | undefined {
  return projectListingImageIds(project)[0];
}
