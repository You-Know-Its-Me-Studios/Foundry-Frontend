import { describe, it, expect } from "vitest";
import { displayLabels, decimalCents, recordPath } from "../components/ExpansionUI";
describe("Expansion display and purchase inputs", () => {
  it("keeps explicit labels for financial and editorial states", () => {
    expect(displayLabels["plus-annual"]).toBe("Membership Annual");
    expect(displayLabels["needs-review"]).toBe("Needs Review");
    expect(displayLabels["one-year"]).toBe("One Year");
    expect(displayLabels["hosting-pending"]).toBe("Hosting Pending");
  });
  it("parses integer currency amounts without accepting ambiguous precision", () => {
    expect(decimalCents("4.99")).toBe(499);
    expect(decimalCents("0.01")).toBe(1);
    expect(decimalCents("1500")).toBe(150000);
    expect(decimalCents("4.999")).toBeUndefined();
    expect(decimalCents("-5")).toBeUndefined();
    expect(decimalCents("abc")).toBeUndefined();
  });
  it("uses direct public destinations for learning, products and sessions", () => {
    expect(recordPath("resources", "reviewing-ai-work")).toBe("/learning/resources/reviewing-ai-work");
    expect(recordPath("sessions", "fix-the-form", "challenge")).toBe("/learning/challenges/fix-the-form");
    expect(recordPath("submissions", "my-fix")).toBe("/learning/submissions/my-fix");
    expect(recordPath("products", "kit")).toBe("/products/kit");
    expect(recordPath("sessions", "workshop")).toBe("/learning/sessions/workshop");
  });
});
