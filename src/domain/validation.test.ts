import { describe, expect, it } from "vitest";
import {
  defaultCompensation,
  defaultTerms,
  recruitmentChecklist,
  validateCompensation,
  validateTerms
} from "./validation";
import { makeSeed } from "../../tests/fixtures/domain-data";
describe("structured compensation validation", () => {
  it("accepts cash with separately stated equity", () =>
    expect(() =>
      validateCompensation({
        ...defaultCompensation(),
        kinds: ["cash", "equity"],
        equityPercent: 2,
        vesting: "24 months, 3-month cliff"
      })
    ).not.toThrow());
  it("rejects reversed ranges, non-finite amounts and zero", () => {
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
  it("requires the calculation basis and conditions for every contingent category", () => {
    for (const kind of [
      "revenue share",
      "profit share",
      "equity",
      "deferred cash",
      "skill exchange",
      "unpaid"
    ] as const)
      expect(() => validateCompensation({ ...defaultCompensation(), kinds: [kind] })).toThrow();
  });
  it("bounds percentage values and validates all required fields", () => {
    const c = {
      ...defaultCompensation(),
      kinds: ["revenue share"] as const,
      revenuePercent: 101,
      revenueBasis: "Gross receipts",
      revenueDeductions: "None",
      revenueDuration: "24 months"
    };
    expect(() => validateCompensation({ ...c, kinds: [...c.kinds] })).toThrow();
    expect(() =>
      validateCompensation({ ...c, kinds: [...c.kinds], revenuePercent: 4 })
    ).not.toThrow();
  });
  it("requires concrete deliverables and a realistic commitment", () => {
    expect(() => validateTerms(defaultTerms())).toThrow();
    expect(() =>
      validateTerms({
        ...defaultTerms(),
        deliverables: "Ship the review panel",
        hours: 169
      })
    ).toThrow();
    expect(() =>
      validateTerms({
        ...defaultTerms(),
        deliverables: "Ship the review panel"
      })
    ).not.toThrow();
  });
});
describe("recruitment checklist", () => {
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
  it("allows recruiting projects without a separate work sample and requires zero AI textareas for No AI", () => {
    const d = makeSeed();
    const p = d.projects[0];
    const roles = d.roles.filter(r => r.projectId === p.id);
    expect(
      recruitmentChecklist(
        { ...p, evidence: [], aiUsage: "none", aiTools: "", aiResponsibilities: "", humanReview: "" },
        roles
      )
    ).toEqual([]);
    expect(
      recruitmentChecklist(
        { ...p, aiUsage: "assisted", aiTools: "", aiResponsibilities: "", humanReview: "" },
        roles
      )
    ).toContainEqual(expect.stringContaining("AI tools"));
  });
  it("rejects whitespace-only stack and incomplete roles", () => {
    const d = makeSeed();
    expect(recruitmentChecklist({ ...d.projects[0], stack: [" "] }, [])).toContain(
      "Tools or stack and target platforms"
    );
  });
});
