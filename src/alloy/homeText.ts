/* Alloy Home content rules. The server (Backend src/alloy/home-text.ts) applies the same rules and
 * is the authority; the composer mirrors them so the counter and the text match what is saved. */
import tlds from "tlds";

export const CODE_LANGUAGES = [
  "plaintext",
  "csharp",
  "cpp",
  "javascript",
  "typescript",
  "python",
  "java",
  "lua",
  "gdscript",
  "glsl",
  "hlsl",
  "json",
  "shell",
  "html",
  "css",
  "sql",
  "powershell"
] as const;
export type CodeLanguage = (typeof CODE_LANGUAGES)[number];
export const CODE_LANGUAGE_LABELS: Record<CodeLanguage, string> = {
  plaintext: "Plain Text",
  csharp: "C#",
  cpp: "C++",
  javascript: "JavaScript",
  typescript: "TypeScript",
  python: "Python",
  java: "Java",
  lua: "Lua",
  gdscript: "GDScript",
  glsl: "GLSL",
  hlsl: "HLSL",
  json: "JSON",
  shell: "Shell",
  html: "HTML",
  css: "CSS",
  sql: "SQL",
  powershell: "PowerShell"
};

/** Visible characters a post or reply may hold. Spaces, line breaks and links never count. */
export const POST_LIMIT = 280;
export const MAX_BLOCKS = 10;
/** Stored characters a post may hold, whatever they count as; stacked combining marks add no
 * visible character, so the visible limit alone does not bound a post. */
export const MAX_POST_UNITS = 4000;
export const postUnits = (blocks: PostBlock[]) =>
  blocks.reduce(
    (total, block) => total + (block.kind === "text" ? block.text.length : block.code.length),
    0
  );

export type PostBlock =
  { kind: "text"; text: string } | { kind: "code"; language: CodeLanguage; code: string };

const lineEnds = (value: string) => value.replace(/\r\n?/g, "\n");

/** One space at a time, no spaces at the edges of a line, at most one blank line between
 * paragraphs. Applied while typing and on paste. */
export function normalizeText(value: string) {
  return lineEnds(value)
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n");
}

/** Each line keeps its leading indentation; after it the text rules apply. */
export function normalizeCode(value: string) {
  return lineEnds(value)
    .split("\n")
    .map(line => {
      const indent = /^[^\S\n]*/.exec(line)![0];
      const rest = line
        .slice(indent.length)
        .replace(/[^\S\n]+/g, " ")
        .replace(/ $/, "");
      return rest ? indent + rest : "";
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
}

/** What publish sends: each section normalized and trimmed, empty sections dropped. */
export function publishBlocks(blocks: PostBlock[]): PostBlock[] {
  return blocks.flatMap((block): PostBlock[] => {
    if (block.kind === "text") {
      const text = normalizeText(block.text).trim();
      return text ? [{ kind: "text", text }] : [];
    }
    const code = normalizeCode(block.code).replace(/^\n+/, "").replace(/\n+$/, "");
    return code.trim() ? [{ kind: "code", language: block.language, code }] : [];
  });
}

/** IANA's top-level domains, from the tlds package; the server reads the same pinned version. */
const TOP_LEVEL = new Set(tlds);
/** Endings that are also file types. Written bare, readme.md or build.sh is a file name, so these
 * link only with http(s)://, a leading www. or a path after the domain. */
const FILE_ENDINGS = new Set(["md", "sh", "py", "ts", "rs", "pl", "cc", "ps", "zip", "mov", "so", "ml", "cr"]);
/** A link written with http(s)://, or a bare domain such as joinfoundry.xyz, www.example.com or
 * github.com/user/repo. A bare domain never continues the letters, digits or address characters
 * around it, so an email address or a domain glued to a word is not a link. */
const LINK =
  /[Hh][Tt][Tt][Pp][Ss]?:\/\/[^\s<>"'`]+|(?<![\p{L}\p{N}_.@\/:-])(?:[A-Za-z\d](?:[A-Za-z\d-]{0,61}[A-Za-z\d])?\.)+[A-Za-z]{2,63}(?::\d{1,5})?(?:[\/?#][^\s<>"'`]*)?(?![\p{L}\p{N}_@-])/gu;
/** A link ends before trailing sentence punctuation, as it would when read. */
const trimLink = (value: string) => value.replace(/[.,;:!?)\]}]+$/, "");
/** A bare domain links when it ends in a real top-level domain; one ending like a file type also
 * needs a leading www. or a path after the domain. */
function bareDomain(url: string) {
  const host = /^[^/?#:]+/.exec(url)![0],
    ending = host.slice(host.lastIndexOf(".") + 1);
  // A capitalized ending is a sentence run together (Hello.World), not an address.
  if (ending !== ending.toLowerCase() || !TOP_LEVEL.has(ending)) return false;
  return (
    !FILE_ENDINGS.has(ending) ||
    host.toLowerCase().startsWith("www.") ||
    /^(?::\d+)?\/[^/]/.test(url.slice(host.length))
  );
}
/** Where the email addresses are: whitespace-separated words with an @ before any path. No part
 * of one is a link. */
const emailWords = (text: string) =>
  [...text.matchAll(/\S+/g)]
    .filter(word => /^[^/]*@/.test(word[0]))
    .map(word => [word.index!, word.index! + word[0].length] as const);

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
/** What counts in a text, in order, with where each piece starts: every visible character
 * (grapheme) counts one, except that links in post text count none. Whitespace never counts, so
 * leading indentation in code does not either. The one counting rule for posts. */
function countedPieces(text: string, links: boolean) {
  const pieces: { index: number; count: number }[] = [];
  const characters = (from: number, to: number) => {
    for (const { segment, index } of graphemes.segment(text.slice(from, to)))
      if (/\S/u.test(segment)) pieces.push({ index: from + index, count: 1 });
  };
  let last = 0;
  for (const link of links ? textLinks(text) : []) {
    characters(last, link.index);
    last = link.index + link.url.length;
  }
  characters(last, text.length);
  return pieces;
}
const total = (pieces: { count: number }[]) => pieces.reduce((sum, piece) => sum + piece.count, 0);
const visible = (value: string) => total(countedPieces(value, false));
/** Links in text, in order: each as typed (`url`), the address it opens (`href`; a bare domain
 * opens over https://) and where it starts. */
export function textLinks(text: string) {
  const links: { url: string; href: string; index: number }[] = [];
  const emails = text.includes("@") ? emailWords(text) : [];
  for (const match of text.matchAll(LINK)) {
    const url = trimLink(match[0]),
      schemed = /^https?:\/\//i.test(url),
      at = match.index!;
    if (
      schemed
        ? url.length <= 8
        : !bareDomain(url) || emails.some(([start, end]) => at >= start && at < end)
    )
      continue;
    const href = schemed ? url : `https://${url}`;
    try {
      if (["http:", "https:"].includes(new URL(href).protocol))
        links.push({ url, href, index: match.index! });
    } catch {
      /* Not a link; it counts as ordinary characters. */
    }
  }
  return links;
}
export const textLength = (text: string) => total(countedPieces(text, true));
/** Visible characters: text, where links count none, plus code. Whitespace never counts.
 * MAX_POST_UNITS still bounds what is stored. */
export function postLength(blocks: PostBlock[]) {
  return blocks.reduce(
    (total, block) =>
      total + (block.kind === "text" ? textLength(block.text) : visible(block.code)),
    0
  );
}
/** For each section, where its first counted character past POST_LIMIT starts, counting the
 * sections in order; undefined while the post is within the limit there. Links count none, so a
 * link is only marked when it comes after the limit has already passed. */
export function overLimitFrom(blocks: PostBlock[]): (number | undefined)[] {
  let count = 0;
  return blocks.map(block => {
    let from: number | undefined;
    for (const piece of block.kind === "text"
      ? countedPieces(block.text, true)
      : countedPieces(block.code, false)) {
      count += piece.count;
      if (from === undefined && count > POST_LIMIT) from = piece.index;
    }
    return from;
  });
}
/** The address of a post's first link, which gives the post its card. */
export function firstLink(blocks: PostBlock[]) {
  for (const block of blocks)
    if (block.kind === "text") {
      const link = textLinks(block.text)[0];
      if (link) return link.href;
    }
  return undefined;
}
const CLOSERS: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
/** The text left when a trailing link, from `from`, and what follows it give way to the link's
 * card. A bracket the hidden part closes loses its opening half too, so "(see example.com)"
 * leaves "see". */
export function textBeforeCard(text: string, from: number) {
  let shown = text.slice(0, from);
  for (const closer of text.slice(from)) {
    const opener = CLOSERS[closer];
    if (!opener) continue;
    for (let index = shown.length - 1, depth = 0; index >= 0; index--) {
      if (shown[index] === closer) depth++;
      else if (shown[index] === opener && depth-- === 0) {
        shown = shown.slice(0, index) + shown.slice(index + 1);
        break;
      }
    }
  }
  return shown.replace(/ {2,}/g, " ").trim();
}
/** Where a post ends in its first link: the link is in the last section with anything in it, and
 * only whitespace or punctuation follows it. That link (and what follows) can give way to its
 * card; `block` is the section's index and `from` where the link starts in its text. */
export function trailingLink(blocks: PostBlock[]): { block: number; from: number } | undefined {
  const filled = (block: PostBlock) => (block.kind === "text" ? block.text : block.code).trim();
  let last = blocks.length - 1;
  while (last >= 0 && !filled(blocks[last])) last--;
  const block = blocks[last];
  if (block?.kind !== "text") return undefined;
  const links = textLinks(block.text);
  if (
    links.length !== 1 ||
    blocks.slice(0, last).some(earlier => earlier.kind === "text" && textLinks(earlier.text).length)
  )
    return undefined;
  const [link] = links;
  return /^[\s\p{P}]*$/u.test(block.text.slice(link.index + link.url.length))
    ? { block: last, from: link.index }
    : undefined;
}
