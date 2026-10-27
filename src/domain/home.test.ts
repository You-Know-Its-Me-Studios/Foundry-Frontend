import { expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { homePeople, homeProjects, projectSearchPath } from "./home";
import type { Profile, Project, Role } from "./models";
import type { MemberSession } from "./expansion";
import { SessionCard } from "../components/SessionCard";
import { chronologicalActivity } from "../components/ActivityTimeline";
const person = (id: string, extra = {}) =>
  ({ id, visibility: "public", availability: "open", ...extra }) as Profile;
const project = (id: string, extra = {}) =>
  ({
    id,
    ownerId: "owner",
    visibility: "public",
    status: "published",
    recruitment: "active",
    ...extra,
  }) as Project;
it("selects genuine public recruitment and explicit availability without leaking retained private or hidden records", () => {
  expect(
    homePeople(
      [
        person("self"),
        person("blocked"),
        person("hidden", { moderationHidden: true }),
        person("private", { visibility: "private" }),
        person("unset", { availability: "unset" }),
        person("available"),
      ],
      ["self", "blocked"],
    ).map((p) => p.id),
  ).toEqual(["available"]);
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
    })) as Role[];
  expect(
    homeProjects(projects, roles, ["blocked"]).map((p) => p.project.id),
  ).toEqual(["valid", "interest"]);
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
it("renders event-specific routes, actual dates, prices and challenge actions", () => {
  const session = {
    id: "real-session",
    kind: "challenge",
    title: "A Rendering Challenge",
    summary: "Review the work",
    startsAt: "2026-11-01T15:00:00Z",
    price: { amount: 500, currency: "usd" },
  } as MemberSession;
  const html = renderToStaticMarkup(
    createElement(MemoryRouter, {}, createElement(SessionCard, { session })),
  );
  expect(html).toContain("/learning/sessions/real-session");
  expect(html).toContain("View Challenge");
  expect(html).toContain("$5.00");
  expect(html).toContain('dateTime="2026-11-01T15:00:00Z"');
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
