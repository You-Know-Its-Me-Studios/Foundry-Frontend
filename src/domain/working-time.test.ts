import { expect, it } from "vitest";
import { endOfLocalDay } from "./working-time";

it("turns a picked target date into the last moment of that day in local time", () => {
  const end = new Date(endOfLocalDay("2026-12-05"));
  expect([end.getFullYear(), end.getMonth(), end.getDate(), end.getHours(), end.getMinutes()]).toEqual([2026, 11, 5, 23, 59]);
  expect(endOfLocalDay("2026-12-05")).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
});

it("keeps a two-digit year as typed instead of reading it as the 1900s", () => {
  expect(new Date(endOfLocalDay("0050-12-05")).getFullYear()).toBe(50);
});
