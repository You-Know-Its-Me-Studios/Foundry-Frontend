import type { Project } from "./models";

/** Uploads remain evidence attachments and use the normal authorized delivery path. */
export function projectCoverMediaId(project: Project): string | undefined {
  return project.coverMediaId || project.evidence?.find(item => item.kind === "cover" && item.visibility === "public" && item.mediaId)?.mediaId;
}
