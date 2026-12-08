// @vitest-environment jsdom
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CourseOverview as Overview } from "../domain/courses";

const { enrollMock, navigateMock } = vi.hoisted(() => ({
  enrollMock: vi.fn(),
  navigateMock: vi.fn()
}));

vi.mock("../app/state", () => ({
  usePerson: () => ({ id: "learner-1", name: "Learner" })
}));
vi.mock("../app/expansion", () => ({
  useExpansion: () => ({ data: undefined, loading: false, error: undefined, refresh: vi.fn() })
}));
vi.mock("../components/ApplicationNavigation", () => ({
  Link: ({ to, children, className }: { to: string; children?: ReactNode; className?: string }) =>
    createElement("a", { href: to, className }, children),
  useNavigate: () => navigateMock
}));
vi.mock("../services/courses", () => ({
  courseFileUrl: () => "",
  courseServices: {
    enroll: enrollMock,
    progress: vi.fn()
  }
}));

import { CourseEnrollment } from "./CourseOverview";

const overview = {
  course: {
    id: "course-1",
    ownerId: "creator-1",
    pricingMode: "free",
    state: "published",
    enrollmentsPaused: false
  },
  version: 1,
  enrolled: false,
  entitled: false,
  preview: false,
  details: {
    title: "Intro to Shaders",
    summary: "Learn shaders.",
    difficulty: "beginner",
    aiUses: [],
    teachesAiWorkflow: false
  },
  lessons: [
    { id: "lesson-1", title: "First Shader" },
    { id: "lesson-2", title: "Lighting" }
  ],
  assessments: [],
  sections: [],
  stats: { lessons: 2, exercises: 0, tests: 0 }
} as unknown as Overview;

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  enrollMock.mockReset().mockResolvedValue({});
  navigateMock.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

describe("CourseEnrollment", () => {
  it("enrolls and opens the first lesson in one click when openOnEnroll is set", async () => {
    const refresh = vi.fn();
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/learning/courses/course-1"] },
          createElement(CourseEnrollment, { overview, refresh, openOnEnroll: true })
        )
      );
    });

    const button = host.querySelector("button");
    expect(button?.textContent).toBe("Start Free Course");

    await act(async () => {
      button?.click();
    });

    expect(enrollMock).toHaveBeenCalledWith("course-1");
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(navigateMock).toHaveBeenCalledWith("/learning/courses/course-1/lessons/lesson-1?version=1");
  });

  it("refreshes in place without navigating when openOnEnroll is omitted (CourseReader)", async () => {
    const refresh = vi.fn();
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/learning/courses/course-1/lessons/lesson-2"] },
          createElement(CourseEnrollment, { overview, refresh })
        )
      );
    });

    const button = host.querySelector("button");
    await act(async () => {
      button?.click();
    });

    expect(enrollMock).toHaveBeenCalledWith("course-1");
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(navigateMock).not.toHaveBeenCalled();
  });
});
