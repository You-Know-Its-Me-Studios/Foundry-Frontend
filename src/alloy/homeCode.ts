/* Code block support for Alloy Pulse. This module and its CodeMirror language packages are imported
 * only when a post shows or edits code, so the feed bundle stays small. */
import type { Language, LanguageSupport, StreamLanguage } from "@codemirror/language";
import { classHighlighter, highlightCode } from "@lezer/highlight";
import type { CodeLanguage } from "./homeText";

type Loaded = Language | LanguageSupport | StreamLanguage<unknown>;
const loaders: Record<Exclude<CodeLanguage, "plaintext">, () => Promise<Loaded>> = {
  csharp: async () => stream((await import("@codemirror/legacy-modes/mode/clike")).csharp),
  cpp: async () => (await import("@codemirror/lang-cpp")).cpp(),
  javascript: async () => (await import("@codemirror/lang-javascript")).javascript(),
  typescript: async () =>
    (await import("@codemirror/lang-javascript")).javascript({ typescript: true }),
  python: async () => (await import("@codemirror/lang-python")).python(),
  java: async () => (await import("@codemirror/lang-java")).java(),
  lua: async () => stream((await import("@codemirror/legacy-modes/mode/lua")).lua),
  // GDScript is close enough to Python for indentation and highlighting.
  gdscript: async () => (await import("@codemirror/lang-python")).python(),
  glsl: async () => stream((await import("@codemirror/legacy-modes/mode/clike")).shader),
  hlsl: async () => stream((await import("@codemirror/legacy-modes/mode/clike")).shader),
  json: async () => (await import("@codemirror/lang-json")).json(),
  shell: async () => stream((await import("@codemirror/legacy-modes/mode/shell")).shell),
  html: async () => (await import("@codemirror/lang-html")).html(),
  css: async () => (await import("@codemirror/lang-css")).css(),
  sql: async () => (await import("@codemirror/lang-sql")).sql(),
  powershell: async () =>
    stream((await import("@codemirror/legacy-modes/mode/powershell")).powerShell)
};
let StreamLanguageClass: typeof StreamLanguage | undefined;
const stream = (mode: Parameters<typeof StreamLanguage.define>[0]) =>
  StreamLanguageClass!.define(mode);
const cache = new Map<CodeLanguage, Promise<Loaded | undefined>>();
/** The CodeMirror language for a code block, or nothing for plain text. */
export function codeLanguage(language: CodeLanguage) {
  if (language === "plaintext") return Promise.resolve(undefined);
  let pending = cache.get(language);
  if (!pending) {
    pending = import("@codemirror/language").then(async module => {
      StreamLanguageClass = module.StreamLanguage;
      return loaders[language]();
    });
    // A failed load (a stale chunk after a release, say) is forgotten so the next use retries.
    pending.catch(() => cache.delete(language));
    cache.set(language, pending);
  }
  return pending;
}
const parserOf = (loaded: Loaded) => ("language" in loaded ? loaded.language : loaded).parser;

/** Highlighted pieces of code for display, as plain text with token classes; no HTML is built. */
export async function highlightPieces(code: string, language: CodeLanguage) {
  const loaded = await codeLanguage(language);
  if (!loaded) return [{ text: code, className: "" }];
  const pieces: { text: string; className: string }[] = [];
  highlightCode(
    code,
    parserOf(loaded).parse(code),
    classHighlighter,
    (text, className) => pieces.push({ text, className }),
    () => pieces.push({ text: "\n", className: "" })
  );
  return pieces;
}
