/* Code block support for Alloy Home. This module and the libraries it loads are imported only when
 * a post shows or edits code, so the feed itself stays small.
 *
 * - CodeMirror language support: editing (indentation on Enter, closing brackets) and highlighting.
 * - highlight.js: language detection only.
 * - Prettier (JavaScript, TypeScript, JSON, HTML, CSS) and clang-format (C#, C++, Java): formatting. */
import type { Language, LanguageSupport, StreamLanguage } from "@codemirror/language";
import { classHighlighter, highlightCode } from "@lezer/highlight";
import type { CodeLanguage } from "./homeText";
import { normalizeCode } from "./homeText";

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

/** highlight.js names for the languages it can recognise. HLSL and GDScript are chosen by hand. */
const detectable: Partial<Record<CodeLanguage, string>> = {
  csharp: "csharp",
  cpp: "cpp",
  javascript: "javascript",
  typescript: "typescript",
  python: "python",
  java: "java",
  lua: "lua",
  glsl: "glsl",
  json: "json",
  shell: "bash",
  html: "xml",
  css: "css",
  sql: "sql",
  powershell: "powershell"
};
let detector: Promise<typeof import("highlight.js/lib/core").default> | undefined;
function hljs() {
  detector ??= Promise.all([
    import("highlight.js/lib/core"),
    import("highlight.js/lib/languages/csharp"),
    import("highlight.js/lib/languages/cpp"),
    import("highlight.js/lib/languages/javascript"),
    import("highlight.js/lib/languages/typescript"),
    import("highlight.js/lib/languages/python"),
    import("highlight.js/lib/languages/java"),
    import("highlight.js/lib/languages/lua"),
    import("highlight.js/lib/languages/glsl"),
    import("highlight.js/lib/languages/json"),
    import("highlight.js/lib/languages/bash"),
    import("highlight.js/lib/languages/xml"),
    import("highlight.js/lib/languages/css"),
    import("highlight.js/lib/languages/sql"),
    import("highlight.js/lib/languages/powershell")
  ]).then(([core, ...languages]) => {
    const names = [
      "csharp",
      "cpp",
      "javascript",
      "typescript",
      "python",
      "java",
      "lua",
      "glsl",
      "json",
      "bash",
      "xml",
      "css",
      "sql",
      "powershell"
    ];
    languages.forEach((module, index) =>
      core.default.registerLanguage(names[index], module.default)
    );
    return core.default;
  });
  detector.catch(() => {
    detector = undefined;
  });
  return detector;
}
/** C#, Java and JavaScript look alike in a few lines, so a language is named only once there is
 * enough code and the best match clearly leads the next one. */
export async function detectLanguage(code: string): Promise<CodeLanguage | undefined> {
  const meaningful = code.replace(/\s/g, "");
  if (meaningful.length < 40 || code.split("\n").filter(line => line.trim()).length < 3)
    return undefined;
  const engine = await hljs();
  const result = engine.highlightAuto(code, Object.values(detectable));
  if (!result.language || result.relevance < 10) return undefined;
  if (result.secondBest && result.relevance - result.secondBest.relevance < 4) return undefined;
  return (
    (Object.entries(detectable).find(
      ([, name]) => name === result.language
    )?.[0] as CodeLanguage) || undefined
  );
}

const prettierParsers: Partial<Record<CodeLanguage, string>> = {
  javascript: "babel",
  typescript: "typescript",
  json: "json",
  html: "html",
  css: "css"
};
const clangFiles: Partial<Record<CodeLanguage, [string, string]>> = {
  csharp: ["main.cs", JSON.stringify({ BasedOnStyle: "Microsoft", ColumnLimit: 100 })],
  cpp: ["main.cpp", JSON.stringify({ BasedOnStyle: "LLVM", IndentWidth: 4, ColumnLimit: 100 })],
  java: ["Main.java", JSON.stringify({ BasedOnStyle: "Google", IndentWidth: 4, ColumnLimit: 100 })]
};
let clang: Promise<typeof import("@wasm-fmt/clang-format/vite")> | undefined;
export const canFormat = (language: CodeLanguage) =>
  !!prettierParsers[language] || !!clangFiles[language];
/** The language's usual style. Code that cannot be formatted, as incomplete snippets often cannot,
 * comes back exactly as it was. */
export async function formatCode(code: string, language: CodeLanguage) {
  if (!code.trim()) return code;
  try {
    let formatted: string | undefined;
    const parser = prettierParsers[language];
    if (parser) {
      const [prettier, plugins] = await Promise.all([
        import("prettier/standalone"),
        parser === "babel" || parser === "json"
          ? Promise.all([import("prettier/plugins/babel"), import("prettier/plugins/estree")])
          : parser === "typescript"
            ? Promise.all([import("prettier/plugins/typescript"), import("prettier/plugins/estree")])
            : parser === "css"
              ? Promise.all([import("prettier/plugins/postcss")])
              : Promise.all([import("prettier/plugins/html")])
      ]);
      formatted = await prettier.format(code, {
        parser,
        plugins,
        printWidth: 100
      });
    }
    const target = clangFiles[language];
    if (target) {
      clang ??= import("@wasm-fmt/clang-format/vite").then(async module => {
        await module.default();
        return module;
      });
      clang.catch(() => {
        clang = undefined;
      });
      formatted = (await clang).format(code, target[0], target[1]);
    }
    return formatted === undefined ? code : normalizeCode(formatted).replace(/\n+$/, "");
  } catch {
    return code;
  }
}
