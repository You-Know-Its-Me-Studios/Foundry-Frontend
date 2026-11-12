// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
vi.mock("./ProfileMultiSelect", () => ({ MultiSelect: () => null }));
import { TemplateEditor } from "./TemplateEditor";
import { TemplatePreview, type TemplateContent } from "./MembershipTools";

const board = (titles: string[]): TemplateContent => ({
  kind: "board",
  tasks: [],
  columns: (["backlog", "in-progress", "in-review", "done"] as const).map((key, index) => ({
    key,
    title: titles[index]
  }))
});

it("starts board columns empty with the standard names as muted placeholders", () => {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(
    <TemplateEditor content={board(["", "", "", ""])} update={() => {}} />
  );
  const inputs = [...host.querySelectorAll<HTMLInputElement>("fieldset input")].slice(0, 4);
  expect(inputs.map(input => input.getAttribute("value") || "")).toEqual(["", "", "", ""]);
  expect(inputs.map(input => input.getAttribute("placeholder"))).toEqual([
    "Backlog",
    "In Progress",
    "In Review",
    "Done"
  ]);
  expect(inputs.some(input => input.hasAttribute("required"))).toBe(false);
});

it("shows custom titles and previews the names that will be saved", () => {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(
    <>
      <TemplateEditor content={board(["", "Doing", "", "Shipped"])} update={() => {}} />
      <TemplatePreview content={board(["", "Doing", "", "Shipped"])} />
    </>
  );
  expect(
    [...host.querySelectorAll<HTMLInputElement>("fieldset input")]
      .slice(0, 4)
      .map(input => input.getAttribute("value") || "")
  ).toEqual(["", "Doing", "", "Shipped"]);
  expect(host.textContent).toContain("Columns: Backlog · Doing · In Review · Shipped");
});
