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
  expect(foundryPageLabel("/people")).toBe("Find Game Dev & Software Creators");
  expect(brandedTitle(foundryPageLabel("/marketplace", "?page=3"))).toBe(
    "Indie Game Assets, Tools & Templates Marketplace – Page 3 | Foundry"
  );
  expect(foundryPageLabel("/learning/courses", "?q=godot&page=2")).toBe(
    "Game Dev & Software Development Courses"
  );
  expect(foundryPageLabel("/help")).toBe("Help Center");
});

it("titles Live & Play and Workspace Channel routes cleanly", () => {
  expect(brandedTitle(foundryPageLabel("/creator"))).toBe("Watch | Foundry");
  expect(brandedTitle(foundryPageLabel("/live"))).toBe("Code with Me | Foundry");
  expect(brandedTitle(foundryPageLabel("/showdowns"))).toBe("Showdowns | Foundry");
  expect(brandedTitle(foundryPageLabel("/build-together"))).toBe("Build Together | Foundry");
  expect(brandedTitle(foundryPageLabel("/series"))).toBe("Weekly Episodes | Foundry");
  expect(brandedTitle(foundryPageLabel("/sprints"))).toBe("Micro-Sprints | Foundry");
  expect(brandedTitle(foundryPageLabel("/channel/josh"))).toBe("@josh · Channel | Foundry");
  expect(brandedTitle(foundryPageLabel("/watch/vid_123"))).toBe("Watch Video | Foundry");
  expect(brandedTitle(foundryPageLabel("/workspace/channel"))).toBe("My Channel | Foundry");
});
