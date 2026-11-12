import { expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { homeProjects, projectSearchPath } from "./home";
import type { Project, Role } from "./models";
import type { LearningSession } from "./expansion";
import { SessionCard } from "../components/SessionCard";
import { chronologicalActivity } from "../components/ActivityTimeline";
vi.mock("../app/state", () => ({ useApp: () => ({ data: { profiles: [] } }) }));
const project = (id: string, extra = {}) =>
  ({
    id,
    ownerId: "owner",
    visibility: "public",
    status: "published",
    recruitment: "active",
    ...extra,
  }) as Project;
it("selects genuine public recruitment opportunities with open seats", () => {
  const projects = [
    project("valid"),
    project("draft", { status: "draft" }),
    project("private", { visibility: "private" }),
    project("hidden", { hidden: true }),
    project("paused", { recruitment: "paused" }),
    project("interest", { recruitment: "interest" }),
    project("blocked", { ownerId: "blocked" }),
    project("no-opening"),
  ];
  const roles = projects
    .filter((p) => p.id !== "no-opening")
    .map((p) => ({
      id: `${p.id}-role`,
      projectId: p.id,
      status: "open",
      seats: 1,
    })) as Role[];
  expect(
    homeProjects(projects, roles, ["blocked"]).map((p) => p.project.id),
  ).toEqual(["valid", "interest"]);
  expect(
    homeProjects([project("interest", { recruitment: "interest" })], []).map(
      (p) => p.project.id,
    ),
  ).toEqual([]);
  expect(homeProjects([project("interest", { recruitment: "interest" })], [
    { id: "interest-role", projectId: "interest", status: "open", seats: 1 },
  ] as Role[]).map(({ project }) => project.id)).toEqual(["interest"]);
  expect(
    homeProjects([project("no-opening")], [
      { projectId: "no-opening", status: "closed" },
    ] as Role[]),
  ).toEqual([]);
});
it("preserves real project search terms in a safe destination", () => {
  expect(projectSearchPath("  ")).toBe("/projects");
  const url = new URL(
    projectSearchPath(" shader & tools "),
    "https://joinfoundry.xyz",
  );
  expect(url.pathname).toBe("/projects");
  expect(url.searchParams.get("search")).toBe("shader & tools");
});
it("renders evergreen challenge routes and one-time prices without event dates", () => {
  const session = {
    id: "real-session",
    kind: "challenge",
    title: "A Rendering Challenge",
    summary: "Review the work",
    access: "paid",
    price: { amount: 500, currency: "usd" },
  } as LearningSession;
  const html = renderToStaticMarkup(
    createElement(MemoryRouter, {}, createElement(SessionCard, { session })),
  );
  expect(html).toContain("/learning/sessions/real-session");
  expect(html).toContain("View Challenge");
  expect(html).toContain("$5.00");
  expect(html).not.toContain("dateTime");
  expect(html).toContain("One-Time Purchase");
  expect(html).not.toContain("Register Free");
});
it("merges project progress and releases chronologically without changing records", () => {
  const entries = [
    {
      id: "older",
      at: "2026-10-01T00:00:00Z",
      title: "Progress",
      body: "Actual update",
      label: "Project Update",
    },
    {
      id: "newer",
      at: "2026-10-26T00:00:00Z",
      title: "Release",
      body: "Actual release",
      label: "Release",
    },
  ];
  expect(chronologicalActivity(entries).map((e) => e.id)).toEqual([
    "newer",
    "older",
  ]);
  expect(entries[0].id).toBe("older");
});
