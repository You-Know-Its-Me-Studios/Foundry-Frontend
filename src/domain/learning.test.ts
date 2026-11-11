import { describe, expect, it } from "vitest";
import {
  LEARNING_TABS,
  RESOURCE_TYPES,
  SESSION_TYPES,
  directoryCountLabel,
  resourceFormats,
  resourceFormatLabel,
  resourceTypeLabel,
  sessionTypeFromEntry,
} from "./learning";

describe("Learning Labels and Creation Choices", () => {
  it("keeps the directory labels and resource/session terminology distinct", () => {
    expect(LEARNING_TABS.partners.title).toBe("Tools");
    expect(resourceTypeLabel("reference")).toBe("References & Cheat Sheets");
    expect(
      RESOURCE_TYPES.every((option) => option.description.length > 10),
    ).toBe(true);
    expect(directoryCountLabel("partners", 1)).toBe("Tool");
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
});
