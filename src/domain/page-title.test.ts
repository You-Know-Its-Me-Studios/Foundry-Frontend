import { expect, it } from "vitest";
import { brandedTitle, foundryPageLabel } from "./page-title";

it("distinguishes public, account, nested and operational tasks with Foundry branding", () => {
  expect(brandedTitle(foundryPageLabel("/projects"))).toBe(
    "Game & Software Projects Looking for Team Members | Foundry"
  );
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

it("titles listing pages with their search titles and numbers a plain page", () => {
  expect(foundryPageLabel("/people")).toBe("Find Game Dev & Software Collaborators");
  expect(foundryPageLabel("/crews")).toBe("Hubs: Indie Game & Software Dev Teams");
  expect(brandedTitle(foundryPageLabel("/marketplace", "?page=3"))).toBe(
    "Indie Game Assets, Tools & Templates Marketplace – Page 3 | Foundry"
  );
  expect(foundryPageLabel("/learning/courses", "?q=godot&page=2")).toBe(
    "Game Dev & Software Development Courses"
  );
  expect(foundryPageLabel("/help")).toBe("Help & Support");
});
