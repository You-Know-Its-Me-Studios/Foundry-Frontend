/** Holidays an operator can turn on from Admin settings (Backend `admin-center/settings.ts`). */
export const HOLIDAY_THEMES = ["thanksgiving", "christmas", "valentines", "celebration"] as const;
export type HolidayTheme = (typeof HOLIDAY_THEMES)[number];

export const HOLIDAY_LABELS: Record<HolidayTheme, string> = {
  thanksgiving: "Thanksgiving",
  christmas: "Christmas",
  valentines: "Valentine's Day",
  celebration: "Celebration Day"
};

export const isHolidayTheme = (value: unknown): value is HolidayTheme =>
  (HOLIDAY_THEMES as readonly unknown[]).includes(value);
