import { describe, expect, it } from "vitest";
import {
  LEARNING_TABS,
  RESOURCE_TYPES,
  SESSION_TYPES,
  directoryCountLabel,
  professionalFeedbackAvailable,
  resourceFormats,
  resourceFormatLabel,
  resourceTypeLabel,
  sessionTypeFromEntry,
} from "./learning";

describe("Learning Labels and Creation Choices", () => {
  it("keeps the four directory labels and resource/session terminology distinct", () => {
    expect(LEARNING_TABS.reviews.title).toBe("Get Feedback");
    expect(LEARNING_TABS.partners.title).toBe("Tools");
    expect(resourceTypeLabel("reference")).toBe("References & Cheat Sheets");
    expect(
      RESOURCE_TYPES.every((option) => option.description.length > 10),
    ).toBe(true);
    expect(directoryCountLabel("partners", 1)).toBe("Tool");
    expect(directoryCountLabel("reviews", 1)).toBe("Feedback Request");
  });
  it("omits Course for new formats while retaining existing records", () => {
    expect(resourceFormats().map((option) => option.value)).not.toContain(
      "course",
    );
    expect(resourceFormats("course").map((option) => option.value)).toContain(
      "course",
    );
    expect(resourceFormatLabel("course")).toBe("Course");
    expect(resourceFormatLabel("video")).toBe("Video Links & Downloads");
  });
  it("offers only timed Session types and rejects unrelated types", () => {
    expect(SESSION_TYPES.map(option => option.value)).toEqual(["demonstration", "workshop", "troubleshooting"]);
    expect(sessionTypeFromEntry("challenge")).toBe("demonstration");
    expect(sessionTypeFromEntry("workshop")).toBe("workshop");
    expect(sessionTypeFromEntry("invented")).toBe("demonstration");
  });
  it("does not expose Professional feedback until the payment capability is known and available", () => {
    expect(professionalFeedbackAvailable()).toBe(false);
    expect(professionalFeedbackAvailable("disabled")).toBe(false);
    expect(professionalFeedbackAvailable("demo")).toBe(true);
    expect(professionalFeedbackAvailable("test")).toBe(true);
    expect(professionalFeedbackAvailable("live")).toBe(true);
  });
});
