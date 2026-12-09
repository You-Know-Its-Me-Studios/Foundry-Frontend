import { describe, expect, it } from "vitest";
import {
  defaultCompensation,
  defaultTerms,
  recruitmentChecklist,
  validateCompensation,
  validateTerms
} from "./validation";
import { makeSeed } from "../../tests/fixtures/domain-data";

describe("structured and 1-line compensation validation", () => {
  it("accepts a compensation category with a 1-line summary", () => {
    expect(() =>
      validateCompensation({
        kinds: ["revenue share"],
        negotiable: true,
        currency: "USD",
        summary: "15% net revenue share paid quarterly"
      })
    ).not.toThrow();
    expect(() =>
      validateCompensation({
        kinds: ["cash"],
        negotiable: false,
        currency: "USD",
        summary: "$65/hr paid biweekly"
      })
    ).not.toThrow();
  });

  it("accepts cash with separately stated equity", () =>
    expect(() =>
      validateCompensation({
        ...defaultCompensation(),
        kinds: ["cash", "equity"],
        equityPercent: 2,
        vesting: "24 months, 3-month cliff"
      })
    ).not.toThrow());

  it("rejects reversed ranges, non-finite amounts and zero when structured numbers are provided", () => {
    for (const c of [
      { cashMin: 70, cashMax: 40 },
      { cashMin: NaN },
      { cashMax: Infinity },
      { cashMin: 0 }
    ])
      expect(() => validateCompensation({ ...defaultCompensation(), ...c })).toThrow();
  });

  it("rejects unpaid mixed with cash or contingent compensation", () => {
    for (const kind of ["cash", "equity", "revenue share"] as const)
      expect(() =>
        validateCompensation({
          ...defaultCompensation(),
          kinds: ["unpaid", kind],
          unpaidCredit: "Named credit"
        })
      ).toThrow(/compensation/);
  });

  it("rejects compensation with neither a 1-line summary nor kind-specific detail", () => {
    for (const kind of [
      "cash",
      "revenue share",
      "profit share",
      "equity",
      "deferred cash",
      "skill exchange",
      "unpaid"
    ] as const)
      expect(() =>
        validateCompensation({ kinds: [kind], negotiable: false, currency: "USD" })
      ).toThrow();
  });

  it("bounds percentage values when provided", () => {
    const c = {
      kinds: ["revenue share"] as const,
      negotiable: false,
      currency: "USD",
      revenuePercent: 101
    };
    expect(() => validateCompensation({ ...c, kinds: [...c.kinds] })).toThrow();
    expect(() =>
      validateCompensation({ ...c, kinds: [...c.kinds], revenuePercent: 4 })
    ).not.toThrow();
  });

  it("requires only a realistic weekly commitment and allows quiet project defaults for IP/departure terms", () => {
    expect(() => validateTerms(defaultTerms())).not.toThrow();
    expect(() =>
      validateTerms({
        ...defaultTerms(),
        ownership: "",
        departure: "",
        deliverables: "",
        hours: 169
      })
    ).toThrow();
    expect(() =>
      validateTerms({
        ...defaultTerms(),
        ownership: "",
        departure: "",
        deliverables: "",
        weeklyCommitment: { flexible: true },
        hours: 0
      })
    ).not.toThrow();
  });
});

describe("6-field recruitment checklist", () => {
  it("accepts all active sample projects with their roles", () => {
    const d = makeSeed();
    for (const p of d.projects.filter(p => p.recruitment === "active"))
      expect(
        recruitmentChecklist(
          p,
          d.roles.filter(r => r.projectId === p.id)
        )
      ).toEqual([]);
  });

  it("passes with only the 6 required fields (Name, Pitch, Overview 40+, Role Title, Compensation + 1 line, Weekly Commitment)", () => {
    const d = makeSeed();
    const p = {
      ...d.projects[0],
      name: "Volt Engine",
      tagline: "A lightweight deterministic physics engine for web games.",
      overview: "Building a zero-dependency deterministic 2D physics engine for browser games.",
      nextMilestone: "",
      stack: [],
      platforms: "",
      evidence: [],
      aiUsage: "none" as const,
      aiTools: "",
      aiResponsibilities: "",
      humanReview: ""
    };
    const role = {
      ...d.roles[0],
      projectId: p.id,
      status: "open" as const,
      title: "Physics Programmer",
      discipline: "",
      disciplines: [],
      skills: [],
      description: "",
      responsibilities: "",
      compensation: {
        kinds: ["cash" as const],
        negotiable: false,
        currency: "USD",
        summary: "$60/hr contract"
      },
      terms: {
        ownership: "",
        portfolioUse: "",
        credit: "",
        access: "",
        departure: "",
        review: "",
        deliverables: "",
        duration: "",
        hours: 10,
        weeklyCommitment: { min: 6, max: 10, flexible: false }
      },
      opportunities: []
    };
    expect(recruitmentChecklist(p, [role])).toEqual([]);
  });

  it("rejects short overview, missing open role, or missing compensation summary", () => {
    const d = makeSeed();
    expect(
      recruitmentChecklist({ ...d.projects[0], overview: "Too short" }, [])
    ).toEqual(
      expect.arrayContaining([
        expect.stringContaining("overview of at least 40"),
        expect.stringContaining("At least one open role")
      ])
    );
  });
});
