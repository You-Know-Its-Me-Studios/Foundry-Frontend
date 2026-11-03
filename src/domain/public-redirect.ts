import { CANONICAL_ORIGIN } from "./public-routes";

/** Resolve a published link-out without credentials or protocol-relative targets. */
export function publicRedirect(
  value: unknown,
  current?: string,
): string | undefined {
  if (
    typeof value !== "string" ||
    !value ||
    value.length > 2048 ||
    value.startsWith("//") ||
    /[\\\u0000-\u0020\u007f]/.test(value)
  )
    return;
  try {
    const target = value.startsWith("/")
      ? new URL(value, CANONICAL_ORIGIN)
      : new URL(value);
    if (
      !["http:", "https:"].includes(target.protocol) ||
      target.username ||
      target.password
    )
      return;
    if (current) {
      const here = new URL(current);
      if (
        target.origin === here.origin &&
        target.pathname === here.pathname &&
        target.search === here.search
      )
        return;
    }
    return target.href;
  } catch {
    return;
  }
}
