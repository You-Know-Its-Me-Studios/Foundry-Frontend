import { describe, expect, it } from "vitest";
import {
  isStrongPassword,
  PASSWORD_REQUIREMENTS_MESSAGE,
  passwordRequirementsError,
  passwordRules
} from "./password";

describe("password policy", () => {
  it("rejects all-numeric passwords even when 12+ characters", () => {
    expect(isStrongPassword("123456789012")).toBe(false);
    expect(passwordRequirementsError("123456789012")).toBe(PASSWORD_REQUIREMENTS_MESSAGE);
    const rules = Object.fromEntries(passwordRules("123456789012").map(rule => [rule.id, rule.met]));
    expect(rules).toEqual({
      length: true,
      upper: false,
      lower: false,
      number: true,
      special: false
    });
  });

  it("rejects passwords missing any required character class or length", () => {
    expect(isStrongPassword("Short1!a")).toBe(false);
    expect(isStrongPassword("alllowercase1!")).toBe(false);
    expect(isStrongPassword("ALLUPPERCASE1!")).toBe(false);
    expect(isStrongPassword("NoNumbersHere!")).toBe(false);
    expect(isStrongPassword("NoSpecialChar12")).toBe(false);
    expect(isStrongPassword("Spaces Are Not Special 12")).toBe(false);
  });

  it("accepts strong passwords meeting all five criteria", () => {
    expect(isStrongPassword("Foundry2026!Secure")).toBe(true);
    expect(passwordRequirementsError("Foundry2026!Secure")).toBe("");
    expect(passwordRules("Foundry2026!Secure").every(rule => rule.met)).toBe(true);
  });
});
