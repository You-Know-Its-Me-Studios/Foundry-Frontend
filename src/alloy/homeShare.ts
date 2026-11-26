import { alloyPath } from "../domain/origins";
import { normalizeText } from "./homeText";

/* The "share to Alloy" link, which any website can open:
 *   https://alloy.joinfoundry.xyz/share?url=<encoded URL>&text=<encoded text>
 * (/alloy/share where Alloy runs under Foundry's host). Home opens with its composer holding the
 * text and then the link on its own line. Both values are plain text, and nothing is posted until
 * the member presses Post. */

/** A longer value keeps only its start. */
export const SHARE_URL_LIMIT = 1000;
export const SHARE_TEXT_LIMIT = 500;
/** Sign-in returns only to addresses up to this length (safeApplicationDestination). */
const RETURN_LIMIT = 2048;

export type ShareValues = { url: string; text: string };

export const isSharePath = (pathname: string) =>
  (pathname.replace(/^\/alloy(?=\/|$)/, "").replace(/\/+$/, "") || "/") === "/share";

/** Only an http or https address is kept; anything else (javascript:, data:, file:…) is dropped. */
function shareUrl(value: string | null) {
  try {
    const url = new URL((value || "").trim().slice(0, SHARE_URL_LIMIT));
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

/** The share link's url and text, capped, with an unsafe url dropped. */
export function shareValues(params: URLSearchParams): ShareValues {
  return {
    url: shareUrl(params.get("url")),
    text: Array.from(params.get("text") || "")
      .slice(0, SHARE_TEXT_LIMIT)
      .join("")
  };
}

/** The composer's starting text: the text, then the link on its own line, under Home's text rules. */
export const shareDraft = ({ url, text }: ShareValues) =>
  normalizeText([text.trim(), url].filter(Boolean).join("\n")).trim();

/** The share screen for these values, each encoded with encodeURIComponent. */
export function sharePath({ url, text }: Partial<ShareValues>) {
  const query = [url && `url=${encodeURIComponent(url)}`, text && `text=${encodeURIComponent(text)}`]
    .filter(Boolean)
    .join("&");
  return alloyPath("/alloy/share") + (query ? `?${query}` : "");
}

/** The share screen to come back to after signing in. When the encoded text would make the
 * address too long for sign-in to keep, the text loses its end instead of the whole share. */
export function shareReturnPath({ url, text }: ShareValues) {
  const characters = Array.from(text);
  const fits = (count: number) =>
    sharePath({ url, text: characters.slice(0, count).join("") }).length <= RETURN_LIMIT;
  let kept = characters.length;
  if (!fits(kept)) {
    let low = 0;
    while (low < kept) {
      const middle = Math.ceil((low + kept) / 2);
      if (fits(middle)) low = middle;
      else kept = middle - 1;
    }
  }
  return sharePath({ url, text: characters.slice(0, kept).join("") });
}
