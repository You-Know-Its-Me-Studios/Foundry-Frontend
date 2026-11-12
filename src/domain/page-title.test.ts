import { expect, it } from "vitest";
import { brandedTitle, foundryPageLabel } from "./page-title";

it("distinguishes public, account, nested and operational tasks with Foundry branding", () => {
  expect(brandedTitle(foundryPageLabel("/projects"))).toBe("Projects | Foundry");
  expect(foundryPageLabel("/workspace/settings", "?tab=experience")).toBe(
    "Experience · Your Profile"
  );
  expect(foundryPageLabel("/workspace/settings", "?tab=portfolio")).toBe(
    "Work Samples · Your Profile"
  );
  expect(foundryPageLabel("/workspace/notifications/preferences")).toBe("Notification Preferences");
  expect(foundryPageLabel("/manage/project-private/team")).toBe("Team · Project Management");
  expect(foundryPageLabel("/learning/courses/private/lessons/lesson-private")).toBe(
    "Course Lesson"
  );
  expect(foundryPageLabel("/learning/courses/private/tests/test-private")).toBe(
    "Course Assessment"
  );
});

it("does not interpret generic Learning filters as a change of content family", () => {
  for (const query of ["", "?q=guide", "?sort=title&page=2", "?categories=software&access=free"])
    expect(foundryPageLabel("/learning", query)).toBe("Courses");
  expect(foundryPageLabel("/learning", "?kind=guide&q=code")).toBe("Resources");
  expect(foundryPageLabel("/learning/resources")).toBe("Resources");
});
