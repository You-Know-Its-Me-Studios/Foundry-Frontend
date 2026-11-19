/** Holidays an operator can turn on from Admin settings (Backend `admin-center/settings.ts`). */
export const HOLIDAY_THEMES = ["halloween", "thanksgiving", "christmas", "valentines", "celebration"] as const;
export type HolidayTheme = (typeof HOLIDAY_THEMES)[number];

export const isHolidayTheme = (value: unknown): value is HolidayTheme =>
  (HOLIDAY_THEMES as readonly unknown[]).includes(value);
