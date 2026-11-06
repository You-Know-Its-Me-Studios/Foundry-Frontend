import { expect, it } from "vitest";
import { versionNotes } from "./ExportVersion";
import type { WorkDetail, WorkVersion } from "./models";

it("exports only the selected snapshot and its loaded feedback without adjacent source context", () => {
  const version: WorkVersion = { id: "v1", workId: "work", number: 1, authorId: "creator", createdAt: "2026-11-06T12:00:00Z", title: "First experiment", url: "", text: "Selected excerpt", changes: "", aiUse: "Assisted first draft", checks: "Not run", limitations: "Untested", credits: "", license: "", visibility: "private", meaningful: false, source: { artifactId: "private-source", versionId: "private-version", conversationId: "private-conversation" } };
  const review: WorkDetail["feedback"][number] = { id: "review1", workId: "work", versionId: "v1", requestId: "request", authorId: "reviewer", audience: "workspace", createdAt: version.createdAt, kind: "observation", examined: "First screen", body: "Selected observation", impact: "", suggestion: "", notChecked: "Playback", location: "Start control", relationship: "community", helpful: true, response: { state: "addressed", explanation: "Changed the control", versionId: "v2", at: version.createdAt, audience: "workspace" }, rechecks: [] };
  const data: WorkDetail = { work: { id: "work", ownerId: "creator", name: "Timer", tagline: "", overview: "A timer experiment", stage: "prototype", categories: ["web-apps"], visibility: "private", recruitment: "closed", status: "published" }, versions: [version, { ...version, id: "v2", number: 2, text: "OtherVersionCanary" }], feedback: [review, { ...review, id: "other", versionId: "v2", body: "OtherFeedbackCanary" }], requests: [], people: [{ id: "creator", name: "Creator", handle: "creator" }, { id: "reviewer", name: "Reviewer", handle: "reviewer" }], canEdit: true, following: false, muted: false, paging: { versionsPage: 1, requestsPage: 1, feedbackPage: 1, moreVersions: false, moreRequests: false, moreFeedback: true } };
  const notes = versionNotes(data, version);
  expect(notes).toContain("Visibility: Private");
  expect(notes).toContain("Selected excerpt");
  expect(notes).toContain("Selected observation");
  expect(notes).toContain("Reviewer recheck is separate");
  expect(notes).toContain("feedback currently loaded");
  expect(notes).not.toMatch(/OtherVersionCanary|OtherFeedbackCanary|private-source|private-version|private-conversation/);
  expect(notes).toContain("Creator-described checks\n\nNot run");
});
