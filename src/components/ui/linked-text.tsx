import type { ReactNode } from "react";
import { Link } from "../ApplicationNavigation";

const REFERENCE_TOKEN =
  /(https?:\/\/[^\s<>()]+|(?:www\.)?(?:joinfoundry\.xyz|stripe\.com)\/[^\s<>()]+|[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,})/gi;

function splitTrailingPunctuation(token: string): [string, string] {
  let clean = token;
  let trailing = "";
  while (/[.,;:!?)}\]]$/.test(clean)) {
    const last = clean.slice(-1);
    if (last === ")" && (clean.match(/\(/g)?.length || 0) >= (clean.match(/\)/g)?.length || 0)) {
      break;
    }
    trailing = last + trailing;
    clean = clean.slice(0, -1);
  }
  return [clean, trailing];
}

/** Turns URLs, Foundry/Stripe page references, and allowed email addresses into clickable links.
 * Reference links open in a new tab so readers keep their place. */
export function renderLinkedText(
  text: string,
  options?: { allowedEmails?: readonly string[] }
): ReactNode[] {
  const allowedEmails = options?.allowedEmails?.map(value => value.toLowerCase());
  const parts = text.split(REFERENCE_TOKEN);
  return parts.flatMap((part, index) => {
    if (!part) return [];
    const [clean, trailing] = splitTrailingPunctuation(part);
    if (!clean) return [part];

    if (/^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(clean)) {
      if (!allowedEmails || allowedEmails.includes(clean.toLowerCase())) {
        return [
          <a key={`link-${index}`} className="text-link" href={`mailto:${clean}`}>
            {clean}
          </a>,
          ...(trailing ? [trailing] : [])
        ];
      }
      return [part];
    }

    const foundryMatch = clean.match(/^(?:https?:\/\/)?(?:www\.)?joinfoundry\.xyz(\/[^\s]*)$/i);
    if (foundryMatch) {
      return [
        <Link
          key={`link-${index}`}
          className="text-link"
          to={foundryMatch[1]}
          target="_blank"
          rel="noopener noreferrer"
        >
          {clean}
        </Link>,
        ...(trailing ? [trailing] : [])
      ];
    }

    if (/^(?:https?:\/\/|(?:www\.)?stripe\.com\/)/i.test(clean)) {
      const href = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
      return [
        <a
          key={`link-${index}`}
          className="text-link"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
        >
          {clean}
        </a>,
        ...(trailing ? [trailing] : [])
      ];
    }

    return [part];
  });
}
