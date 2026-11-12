import { describe, expect, it } from "vitest";
import { projectCoverMediaId, projectListingImageIds } from "./project-media";
import type { Project } from "./models";
const evidence: Project["evidence"] = [
  {
    id: "private-cover",
    kind: "cover",
    visibility: "private",
    mediaId: "private-file",
    title: "Private",
    description: "Not a public preview."
  },
  {
    id: "public-cover",
    kind: "cover",
    visibility: "public",
    mediaId: "public-file",
    title: "Public",
    description: "Public preview."
  }
];
describe("project listing image audience", () => {
  it("does not silently promote private legacy cover evidence when editing a gallery", () => {
    expect(projectListingImageIds({ evidence })).toEqual(["public-file"]);
    expect(projectCoverMediaId({ evidence })).toBe("public-file");
    expect(projectListingImageIds({ evidence: evidence.slice(0, 1) })).toEqual([]);
  });
  it("preserves explicit image order and an explicitly emptied gallery", () => {
    expect(projectListingImageIds({ evidence, imageMediaIds: ["second", "first"] })).toEqual([
      "second",
      "first"
    ]);
    expect(
      projectCoverMediaId({ evidence, imageMediaIds: [], coverMediaId: "old-cover" })
    ).toBeUndefined();
  });
});
