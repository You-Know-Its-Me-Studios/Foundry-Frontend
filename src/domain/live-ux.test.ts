import { describe, it, expect } from "vitest";
import {
  blankCompensation,
  blankRole,
  blankTerms,
  checklistDestination,
  editorReturn,
  interfaceLabel,
  safeReturnPath,
} from "./live-ux";
import {
  defaultCompensation,
  defaultTerms,
  validateCompensation,
  validateTerms,
} from "./validation";
import {
  localClock,
  overlapHours,
  timezoneOffset,
  utcWindow,
} from "./working-time";
describe("Live UX Defaults and Navigation", () => {
  it("requires deliberate compensation, discipline, hours and legal terms", () => {
    const role = blankRole();
    expect(role.disciplines).toEqual([]);
    expect(role.compensation.kinds).toEqual([]);
    expect(role.compensation.cashMin).toBeUndefined();
    expect(role.terms.weeklyCommitment).toEqual({ flexible: false });
    expect(role.terms.ownership).toBe("");
    expect(() => validateCompensation(blankCompensation())).toThrow();
    expect(() => validateTerms(blankTerms())).toThrow();
  });
  it("leaves demo factories unchanged and never shares mutable defaults", () => {
    expect(defaultCompensation()).toMatchObject({
      cashMin: 40,
      cashMax: 60,
      kinds: ["cash"],
    });
    expect(defaultTerms().hours).toBe(8);
    const a = blankRole();
    a.compensation.kinds.push("cash");
    expect(blankRole().compensation.kinds).toEqual([]);
  });
  it("returns to the correct workspace section and preserves publishing as one destination", () => {
    expect(editorReturn("alerts").to).toBe("/workspace/saved?tab=searches");
    expect(editorReturn("engagements").to).toBe(
      "/workspace/projects?activity=engagements",
    );
    expect(editorReturn("portfolios").to).toBe("/workspace/publishing");
  });
  it("keeps return destinations on Foundry", () => {
    for (const path of [
      "https://example.test",
      "//example.test",
      "/\\example.test",
      "/\n/example.test",
    ])
      expect(safeReturnPath(path, "/workspace")).toBe("/workspace");
    expect(safeReturnPath("/people?search=TypeScript", "/workspace")).toBe(
      "/people?search=TypeScript",
    );
  });
  it("routes missing publication requirements to their actual steps", () => {
    expect(checklistDestination("A public evidence artifact with a link")).toBe(
      2,
    );
    expect(
      checklistDestination(
        "Role “Engineer”: valid compensation and complete collaboration terms",
      ),
    ).toBe(6);
    expect(checklistDestination("A defined next milestone")).toBe(3);
    expect(
      checklistDestination(
        "AI tools, responsibilities and human review process",
      ),
    ).toBe(4);
  });
  it("preserves product spellings while correcting unit labels", () =>
    expect(
      interfaceLabel("Price (usd), Starts At (utc), TypeScript, iOS and C++"),
    ).toBe("Price (USD), Starts At (UTC), TypeScript, iOS and C++"));
});
describe("Local Working Windows", () => {
  const winter = new Date("2026-01-15T12:00:00Z"),
    summer = new Date("2026-07-15T12:00:00Z");
  it("converts fractional fixed offsets and preserves local clocks", () => {
    expect(timezoneOffset("UTC+05:30", winter)).toBe(330);
    expect(
      utcWindow(
        { start: "09:00", end: "17:00", timeZone: "UTC+05:30" },
        winter,
      ),
    ).toEqual([3.5, 11.5]);
    expect(localClock(3.5, "UTC+05:30", winter)).toBe("09:00");
  });
  it("recomputes IANA offsets for seasonal changes", () => {
    const w = { start: "09:00", end: "17:00", timeZone: "America/New_York" };
    expect(utcWindow(w, winter)).toEqual([14, 22]);
    expect(utcWindow(w, summer)).toEqual([13, 21]);
  });
  it("matches overnight windows and disjoint ranges", () => {
    expect(overlapHours([22, 6], [23, 3])).toBe(4);
    expect(overlapHours([9, 17], [18, 21])).toBe(0);
    expect(overlapHours([0, 24], [9, 17])).toBe(8);
  });
  it("rejects malformed, equal and invalid-timezone windows", () => {
    for (const w of [
      { start: "25:00", end: "17:00", timeZone: "UTC" },
      { start: "09:00", end: "09:00", timeZone: "UTC" },
      { start: "09:00", end: "17:00", timeZone: "Unknown/Place" },
    ])
      expect(() => utcWindow(w)).toThrow();
  });
});
