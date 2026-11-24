import { lazy, Suspense, type ComponentProps } from "react";
import { useHoliday } from "./state";

// The holiday art loads only while a holiday theme is on; on other days nothing is fetched.
const Garland = lazy(() => import("./HolidayGarland").then(module => ({ default: module.HolidayGarland })));
const Gutters = lazy(() => import("./HolidayGutters").then(module => ({ default: module.HolidayGutters })));
const SidebarScene = lazy(() => import("./HolidayGutters").then(module => ({ default: module.HolidaySidebarScene })));

export function HolidayGarland(props: ComponentProps<typeof Garland>) {
  return useHoliday() ? <Suspense fallback={null}><Garland {...props} /></Suspense> : null;
}
export function HolidayGutters() {
  return useHoliday() ? <Suspense fallback={null}><Gutters /></Suspense> : null;
}
export function HolidaySidebarScene() {
  return useHoliday() ? <Suspense fallback={null}><SidebarScene /></Suspense> : null;
}
