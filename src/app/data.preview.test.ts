import { expect, it } from "vitest";
import { mergeView } from "./data";
import type { Profile, ViewData } from "../domain/models";

const sample = { id: "sample", title: "Previous work", mediaId: "previous-media" };
function view(profile: Partial<Profile>): ViewData {
  const collections = ["projects", "roles", "applications", "expressionsOfInterest", "savedSearches", "invitations", "offers", "memberships", "updates", "milestones", "saved", "follows", "notifications", "media", "reports", "blockedPeople"];
  return { ...Object.fromEntries(collections.map(key => [key, []])), profiles: [{ id: "person", ...profile }] } as unknown as ViewData;
}

it("clears an old directory preview when the authoritative profile removes its work", () => {
  const result = mergeView(view({ portfolio: [], workPreview: sample }), view({ portfolio: [] }));
  expect(result.profiles[0].workPreview).toBeUndefined();
  expect(result.profiles[0].portfolio).toEqual([]);
});

it("does not retain a previous preview when an authorized relationship summary omits it", () => {
  const incoming = view({ visibility: "private" });
  incoming.summaryProjection = { profiles: { ids: ["person"], omittedFields: ["portfolio"] } };
  const result = mergeView(view({ portfolio: [], workPreview: sample }), incoming);
  expect(result.profiles[0].workPreview).toBeUndefined();
});

it("keeps existing authorized work during a shell-only identity update", () => {
  const incoming = view({ name: "Current name" });
  incoming.shellProjection = { profileIds: ["person"], omittedFields: ["portfolio", "workPreview"] };
  const result = mergeView(view({ portfolio: [], workPreview: sample }), incoming);
  expect(result.profiles[0].name).toBe("Current name");
  expect(result.profiles[0].workPreview).toEqual(sample);
});
