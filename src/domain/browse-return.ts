import { safeReturnPath } from "./live-ux";

export const BROWSE_PATHS = [
  "/projects",
  "/people",
  "/marketplace",
  "/learning/resources",
  "/learning/sessions",
  "/learning/challenges",
  "/crews"
] as const;

/** Only supported public directories can supply a contextual return destination. */
export function browseReturn(
  value: unknown,
  allowed: readonly string[] = BROWSE_PATHS
): string | undefined {
  if (typeof value !== "string" || safeReturnPath(value, "") !== value) return;
  const pathname = value.split(/[?#]/, 1)[0];
  return allowed.includes(pathname) ? value : undefined;
}

export function browseLocation(location: {
  pathname: string;
  search: string;
  hash: string;
  state?: unknown;
}): string | undefined {
  const current = browseReturn(location.pathname + location.search + location.hash);
  if (current) return current;
  const state = location.state;
  return state && typeof state === "object" && "browseLocation" in state
    ? browseReturn(state.browseLocation)
    : undefined;
}
