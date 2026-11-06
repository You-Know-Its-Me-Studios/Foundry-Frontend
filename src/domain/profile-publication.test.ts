import { describe, it, expect } from "vitest";
import {
  profileIssues,
  textIssue,
  needsPublicationRequirements,
} from "./profile-publication";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { ErrorBox, Field } from "../components/ui";
import { ServiceError } from "./models";
const privateProfile = {
  name: "New Member",
  handle: "newmember",
  headline: "",
  bio: "",
  disciplines: [],
  portfolio: [],
};
describe("Publication validation and accessible errors", () => {
  it("collects missing publication fields while allowing private saves", () => {
    expect(profileIssues(privateProfile, false)).toEqual({});
    expect(Object.keys(profileIssues(privateProfile, true))).toEqual([
      "headline",
      "bio",
      "disciplines",
    ]);
  });
  it("distinguishes missing, minimum and maximum failures", () => {
    expect(textIssue("", 3, 200, "Headline")).toBe("Headline is required.");
    expect(textIssue("ab", 3, 200, "Headline")).toContain("at least 3");
    expect(textIssue("h".repeat(201), 3, 200, "Headline")).toContain(
      "no more than 200",
    );
  });
  it("keeps private and legacy profiles free of publication-only requirements", () => {
    expect(
      needsPublicationRequirements(
        { visibility: "private", profileSetupVersion: 2 },
        { visibility: "private" },
      ),
    ).toBe(false);
    expect(
      needsPublicationRequirements(
        { visibility: "private" },
        { visibility: "members" },
      ),
    ).toBe(false);
    expect(
      needsPublicationRequirements(
        { visibility: "private", profileSetupVersion: 2 },
        { visibility: "members" },
      ),
    ).toBe(true);
  });
  it("associates field hints and errors with controls", () => {
    const html = renderToStaticMarkup(
      createElement(Field, {
        label: "Headline",
        name: "headline",
        required: true,
        hint: "3–200 characters.",
        error: "Headline is required.",
        children: createElement("input"),
      }),
    );
    expect(html).toContain('aria-invalid="true"');
    expect(html).toMatch(/aria-describedby="[^" ]+-hint [^" ]+-error [^" ]+-required"/);
    expect(html).toContain('data-field="headline"');
  });
  it("retains field identifiers and shows a repeated general error only once", () => {
    const html = renderToStaticMarkup(
      createElement(ErrorBox, {
        error: new ServiceError("VALIDATION", "Headline is required.", {
          headline: "Headline is required.",
        }),
      }),
    );
    expect(html.match(/Headline is required/g)).toHaveLength(1);
    expect(html).toContain('data-error-field="headline"');
  });
});
