/* Alloy Home content rules. The server (Backend src/alloy/home-text.ts) applies the same rules and
 * is the authority; the composer mirrors them so the counter and the text match what is saved.
 * Link detection itself is link-rules.ts, the same generated file in both repos. */
import { textLinks } from "./link-rules";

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
const OPENERS: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
/** What in a text gives way to a trailing link's card, as ordered [start, end) ranges: the link,
 * from `from`, and everything after it; the opening half of any bracket that part closes, so
 * "(see example.com)" leaves "see"; and the spaces that leaves doubled, and any whitespace left at
 * either end. The one rule for both: posts hide these ranges and the composer fades them. */
export function hiddenForCard(text: string, from: number): [number, number][] {
  const hidden = new Set<number>(),
    open: string[] = [];
  for (const char of text.slice(from)) {
    if (Object.values(OPENERS).includes(char)) open.push(char);
    const opener = OPENERS[char];
    if (!opener) continue;
    // A bracket closed inside the hidden part, as in a link's own "(bar)", stays with it.
    if (open[open.length - 1] === opener) {
      open.pop();
      continue;
    }
    for (let index = from - 1, depth = 0; index >= 0; index--) {
      if (hidden.has(index)) continue;
      if (text[index] === char) depth++;
      else if (text[index] === opener && depth-- === 0) {
        hidden.add(index);
        break;
      }
    }
  }
  let kept: number[] = [];
  for (let index = 0; index < from; index++) if (!hidden.has(index)) kept.push(index);
  kept = kept.filter((index, at) => !(text[index] === " " && at > 0 && text[kept[at - 1]] === " "));
  let start = 0,
    end = kept.length;
  while (start < end && /\s/.test(text[kept[start]])) start++;
  while (end > start && /\s/.test(text[kept[end - 1]])) end--;
  const shown = new Set(kept.slice(start, end)),
    ranges: [number, number][] = [];
  for (let index = 0; index < text.length; index++) {
    if (shown.has(index)) continue;
    const last = ranges[ranges.length - 1];
    if (last && last[1] === index) last[1]++;
    else ranges.push([index, index + 1]);
  }
  return ranges;
}
/** The text a post shows when its trailing link, from `from`, gives way to the link's card. */
export function textBeforeCard(text: string, from: number) {
  let shown = "",
    last = 0;
  for (const [start, end] of hiddenForCard(text, from)) {
    shown += text.slice(last, start);
    last = end;
  }
  return shown + text.slice(last);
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
