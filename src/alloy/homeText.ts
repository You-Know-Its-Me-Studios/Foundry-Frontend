/* Alloy Home content rules. The server (Backend src/alloy/home-text.ts) applies the same rules and
 * is the authority; the composer mirrors them so the counter and the text match what is saved. */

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

export const POST_LIMIT = 280;
export const LINK_LENGTH = 23;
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

const LINK = /https?:\/\/[^\s<>"'`]+/gi;
const trimLink = (value: string) => value.replace(/[.,;:!?)\]}]+$/, "");
const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
/** What counts in a text, in order, with where each piece starts: every visible character
 * (grapheme) counts one and, in post text, every link counts LINK_LENGTH. Whitespace never counts,
 * so leading indentation in code does not either. The one counting rule for posts. */
function countedPieces(text: string, links: boolean) {
  const pieces: { index: number; count: number }[] = [];
  const characters = (from: number, to: number) => {
    for (const { segment, index } of graphemes.segment(text.slice(from, to)))
      if (/\S/u.test(segment)) pieces.push({ index: from + index, count: 1 });
  };
  let last = 0;
  for (const link of links ? textLinks(text) : []) {
    characters(last, link.index);
    pieces.push({ index: link.index, count: LINK_LENGTH });
    last = link.index + link.url.length;
  }
  characters(last, text.length);
  return pieces;
}
const total = (pieces: { count: number }[]) => pieces.reduce((sum, piece) => sum + piece.count, 0);
const visible = (value: string) => total(countedPieces(value, false));
/** Links in text, in order, with where each starts. */
export function textLinks(text: string) {
  const links: { url: string; index: number }[] = [];
  for (const match of text.matchAll(LINK)) {
    const url = trimLink(match[0]);
    try {
      if (url.length > 8 && ["http:", "https:"].includes(new URL(url).protocol))
        links.push({ url, index: match.index! });
    } catch {
      /* Not a link; it counts as ordinary characters. */
    }
  }
  return links;
}
export const textLength = (text: string) => total(countedPieces(text, true));
/** Visible characters: text with each link at a fixed length, plus code. Whitespace never counts. */
export function postLength(blocks: PostBlock[]) {
  return blocks.reduce(
    (total, block) =>
      total + (block.kind === "text" ? textLength(block.text) : visible(block.code)),
    0
  );
}
/** For each section, where its first counted character past POST_LIMIT starts, counting the
 * sections in order; undefined while the post is within the limit there. A link that crosses the
 * limit is marked from its start. */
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
export function firstLink(blocks: PostBlock[]) {
  for (const block of blocks)
    if (block.kind === "text") {
      const link = textLinks(block.text)[0];
      if (link) return link.url;
    }
  return undefined;
}
