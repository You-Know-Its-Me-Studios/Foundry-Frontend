// @vitest-environment jsdom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { CourseLessonNavigation } from "./CourseReader";
import { newCourseLesson, type CourseOverview } from "../domain/courses";

it("server-renders deterministic responsive outlines with supported current destinations", () => {
  const overview: CourseOverview = {
    course: {
      id: "public-course",
      ownerId: "author",
      revision: 1,
      draftRevision: 1,
      title: "Navigation Course",
      summary: "Outline fixture",
      state: "published",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      publishedVersion: 1,
      everEnrolled: false,
      categories: []
    },
    version: 1,
    preview: false,
    details: {
      schemaVersion: 2,
      outlineOrder: ["first", "second", "final"],
      title: "Navigation Course",
      summary: "Outline fixture",
      description: "",
      categories: [],
      disciplines: [],
      outcomes: [],
      prerequisites: "",
      tools: [],
      aiUses: [],
      teachesAiWorkflow: false,
      rightsAttested: true,
      testedAttested: true,
      outcomeCompleteAttested: true,
      reuse: "code-commercial",
      attribution: "",
      buildOriented: false,
      finishedResult: "",
      sections: [],
      pricing: { mode: "free", amount: 0 }
    },
    enrolled: false,
    exercises: [],
    license: {
      id: "course-license",
      title: "Course License",
      version: "1",
      text: "Fixture license."
    },
    publishedAt: "2026-01-01T00:00:00.000Z",
    updateMessage: "",
    entitled: false,
    lessons: [
      { ...newCourseLesson(), id: "first", title: "First Lesson" },
      { ...newCourseLesson(), id: "second", title: "Second Lesson" }
    ],
    assessments: [{ id: "final", kind: "test", title: "Final Test" }]
  };
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      {},
      createElement(CourseLessonNavigation, { overview, lessonId: "first" })
    )
  );
  const document = new DOMParser().parseFromString(html, "text/html");
  expect(document.querySelector(".course-outline-desktop .learning-reader-outline")).not.toBeNull();
  expect(document.querySelector(".course-outline-mobile")?.hasAttribute("open")).toBe(false);
  for (const mode of ["desktop", "mobile"]) {
    const outline = document.querySelector(`.course-outline-${mode}`)!;
    expect(outline.querySelector('[aria-current="page"]')?.getAttribute("href")).toBe(
      "/learning/courses/public-course/lessons/first?version=1"
    );
    expect(outline.querySelector('a[href*="/tests/final"]')?.textContent).toContain("Final Test");
  }
});
