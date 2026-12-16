import {
  ALLOY_ORIGIN,
  FOUNDRY_ORIGIN,
  GLINT_ORIGIN,
  alloyPath,
  foundryUrl,
  glintUrl
} from "../domain/origins";

export const FOUNDRY_SITES = [FOUNDRY_ORIGIN, ALLOY_ORIGIN, GLINT_ORIGIN] as const;

export const ALLOWED_RELATIVE_PREFIX =
  /^\/(?:alloy|glint|projects|manage|people|marketplace|stores|learning|profiles|workspace|testing|pricing|help|live|try|card|portfolio)(?:\/|$)/;

export type AmityNavAction = {
  label: string;
  to: string;
  external: boolean;
};

function resolveSameDomainDestination(target: URL): string {
  const pathWithQuery = `${target.pathname}${target.search}${target.hash}`;
  if (target.origin === ALLOY_ORIGIN) {
    return alloyPath(pathWithQuery);
  }
  if (target.origin === GLINT_ORIGIN) {
    return glintUrl(pathWithQuery);
  }
  if (/^\/alloy(?:\/|$)/.test(target.pathname)) {
    return alloyPath(pathWithQuery);
  }
  if (/^\/glint(?:\/|$)/.test(target.pathname)) {
    return glintUrl(pathWithQuery);
  }
  return foundryUrl(pathWithQuery);
}

/** Validates and resolves a Foundry/Alloy/Glint destination for inline links and nav buttons. */
export function resolveAmityDestination(raw: string): { to: string; external: boolean } | null {
  const value = raw.trim();
  if (!value || /[\s\u0000-\u001f]/.test(value)) return null;
  if (value.startsWith("//")) return null;

  if (value.startsWith("/")) {
    const pathnameOnly = value.split(/[?#]/, 1)[0] || "";
    if (!ALLOWED_RELATIVE_PREFIX.test(pathnameOnly)) return null;
    try {
      const target = new URL(value, FOUNDRY_ORIGIN);
      if (
        target.origin !== FOUNDRY_ORIGIN ||
        !ALLOWED_RELATIVE_PREFIX.test(target.pathname) ||
        /%(?:2f|5c)/i.test(target.pathname) ||
        /(?:^|\/)\.\.(?:\/|$)/.test(value)
      ) {
        return null;
      }
      const resolved = resolveSameDomainDestination(target);
      return { to: resolved, external: !resolved.startsWith("/") };
    } catch {
      return null;
    }
  }

  if (value.startsWith("https://") && URL.canParse(value)) {
    const target = new URL(value);
    if (
      !(FOUNDRY_SITES as readonly string[]).includes(target.origin) ||
      target.username ||
      target.password ||
      /%(?:2f|5c)/i.test(target.pathname)
    ) {
      return null;
    }
    const resolved = resolveSameDomainDestination(target);
    return { to: resolved, external: !resolved.startsWith("/") };
  }

  return null;
}

const NAV_TAG_RE = /\[\[nav:([^\]|\n]{1,64})\|([^\s\]\n]{1,500})\]\]/g;
const MAX_NAV_ACTIONS = 3;

/**
 * Extracts `[[nav:Label|/route]]` tokens outside fenced code blocks into validated navigation
 * actions and returns the cleaned message body. Any malformed or non-Foundry URL is dropped.
 */
export function extractAmityNavActions(body: string): {
  text: string;
  actions: AmityNavAction[];
} {
  const actions: AmityNavAction[] = [];
  const seen = new Set<string>();
  const segments = body.split(/(```[\s\S]*?```)/g);

  const cleaned = segments
    .map((segment, index) => {
      // Odd segments are fenced code blocks; leave them untouched.
      if (index % 2 === 1) return segment;
      return segment.replace(NAV_TAG_RE, (_full, rawLabel: string, rawDest: string) => {
        const label = rawLabel.trim();
        const resolved = resolveAmityDestination(rawDest);
        if (label && resolved && !seen.has(resolved.to) && actions.length < MAX_NAV_ACTIONS) {
          seen.add(resolved.to);
          actions.push({ label, ...resolved });
        }
        return "";
      });
    })
    .join("")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { text: cleaned, actions };
}
