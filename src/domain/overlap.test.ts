import { describe, expect, it } from "vitest";
import { coveredHours, sharedCompensation, sharedHours, weeklyFit } from "./overlap";

const winter = new Date("2026-01-15T12:00:00Z"),
  summer = new Date("2026-07-15T12:00:00Z");

describe("daily overlap", () => {
  it("shows a window in the viewer's time zone and counts shared hours the same from either side", () => {
    const newYork = { start: "09:00", end: "17:00", timeZone: "America/New_York" },
      london = { start: "09:00", end: "17:00", timeZone: "Europe/London" };
    const hours = coveredHours(london, "America/New_York", winter);
    expect(hours.slice(4, 12)).toEqual(Array(8).fill(true));
    expect(hours[3] || hours[12]).toBe(false);
    expect(sharedHours(newYork, london, winter)).toBe(3);
    expect(sharedHours(london, newYork, winter)).toBe(3);
  });
  it("handles windows that cross midnight and half-hour time zones", () => {
    const night = { start: "22:00", end: "02:00", timeZone: "UTC" };
    const hours = coveredHours(night, "UTC", winter);
    expect([hours[22], hours[23], hours[0], hours[1], hours[2]]).toEqual([
      true,
      true,
      true,
      true,
      false
    ]);
    const india = { start: "09:00", end: "17:00", timeZone: "Asia/Kolkata" },
      utc = { start: "09:00", end: "17:00", timeZone: "UTC" };
    expect(sharedHours(india, utc, winter)).toBe(2.5);
  });
  it("follows daylight saving time on the viewer's side", () => {
    const utc = { start: "12:00", end: "13:00", timeZone: "UTC" };
    expect(coveredHours(utc, "America/New_York", winter).indexOf(true)).toBe(7);
    expect(coveredHours(utc, "America/New_York", summer).indexOf(true)).toBe(8);
  });
});

describe("weekly hours and compensation", () => {
  it("matches overlapping ranges, treats flexible as a match and unstated as unknown", () => {
    expect(
      weeklyFit(
        { hours: 0, weeklyCommitment: { min: 10, max: 20, flexible: false } },
        { hours: 0, weeklyCommitment: { min: 15, max: 30, flexible: false } }
      )
    ).toBe("match");
    expect(
      weeklyFit(
        { hours: 0, weeklyCommitment: { min: 1, max: 5, flexible: false } },
        { hours: 0, weeklyCommitment: { min: 20, max: 30, flexible: false } }
      )
    ).toBe("differ");
    expect(
      weeklyFit(
        { hours: 0, weeklyCommitment: { min: 1, max: 5, flexible: true } },
        { hours: 0, weeklyCommitment: { min: 20, max: 30, flexible: false } }
      )
    ).toBe("match");
    expect(weeklyFit({ hours: 0, weeklyCommitment: { flexible: false } }, { hours: 10 })).toBe(
      "unknown"
    );
  });
  it("lists the compensation types both sides have in common", () => {
    expect(sharedCompensation(["cash", "revenue share"], ["revenue share", "equity"])).toEqual([
      "revenue share"
    ]);
    expect(sharedCompensation(["cash"], [])).toEqual([]);
  });
});
