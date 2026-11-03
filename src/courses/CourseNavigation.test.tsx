// @vitest-environment jsdom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { CourseLessonNavigation } from "./CourseReader";
import type { CourseOverview } from "../domain/courses";

it("server-renders deterministic responsive outlines with supported current destinations", () => {
  const overview = { course: { id: "public-course" }, version: 1, preview: false,
    lessons: [{ id: "first", title: "First Lesson" }, { id: "second", title: "Second Lesson" }],
    assessments: [{ id: "final", kind: "test", title: "Final Test" }],
  } as CourseOverview;
  const html = renderToStaticMarkup(createElement(MemoryRouter, {}, createElement(CourseLessonNavigation, { overview, lessonId: "first" })));
  const document = new DOMParser().parseFromString(html, "text/html");
  expect(document.querySelector(".course-outline-desktop")?.hasAttribute("open")).toBe(true);
  expect(document.querySelector(".course-outline-mobile")?.hasAttribute("open")).toBe(false);
  for (const mode of ["desktop", "mobile"]) {
    const outline = document.querySelector(`.course-outline-${mode}`)!;
    expect(outline.querySelector('[aria-current="page"]')?.getAttribute("href")).toBe("/learning/courses/public-course/lessons/first?version=1");
    expect(outline.querySelector('a[href*="/tests/final"]')?.textContent).toBe("Final Test");
  }
});
