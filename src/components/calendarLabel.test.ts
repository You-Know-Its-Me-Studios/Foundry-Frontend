import { expect, it } from "vitest";
import { calendarLabel } from "./ui";

it("shows entered months and days as the same calendar date for every viewer", () => {
  expect(calendarLabel("2024-01")).toBe("Jan 2024");
  expect(calendarLabel("2024-01-01")).toBe("Jan 1, 2024");
  expect(calendarLabel("not a date")).toBe("not a date");
});
