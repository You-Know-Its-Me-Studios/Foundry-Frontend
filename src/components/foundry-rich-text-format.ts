import { Lexer, type Token, type Tokens } from "marked";
import { decodeHTML } from "entities";
import {
  parseFragment,
  serialize,
  defaultTreeAdapter,
  html as htmlConstants,
  type DefaultTreeAdapterTypes
} from "parse5";
import type { JSONContent } from "@tiptap/core";

/** Only navigable links are supported; document text never becomes executable HTML. */
export function foundryTextLink(value: string): string | undefined {
  const href = value.trim();
  if (/[\\\u0000-\u0020\u007f]/.test(href)) return undefined;
  if (/^\/(?!\/)/.test(href) || /^#[^\s]*$/.test(href)) return href;
  try {
    const url = new URL(href);
    return ["https:", "http:", "mailto:"].includes(url.protocol) ? href : undefined;
  } catch {
    return undefined;
  }
}

/** Parse clipboard markup as data, then rebuild only supported formatting. No browser DOM sink or resource loading. */
export function sanitizeFoundryPaste(html: string): string {
  const parsed = parseFragment(html),
    clean = defaultTreeAdapter.createDocumentFragment();
  const allowed = new Set([
    "p",
    "br",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "ul",
    "ol",
    "li",
    "blockquote",
    "pre",
    "code",
    "hr",
    "strong",
    "b",
    "em",
    "i",
    "s",
    "del",
    "a",
    "div",
    "section",
    "article",
    "main",
    "aside",
    "header",
    "footer",
    "figure",
    "figcaption"
  ]);
  const blocked = new Set([
    "script",
    "style",
    "iframe",
    "object",
    "embed",
    "img",
    "video",
    "audio",
    "source",
    "svg",
    "math",
    "form",
    "input",
    "button",
    "textarea",
    "select",
    "template"
  ]);
  const pending: {
    node: DefaultTreeAdapterTypes.ChildNode;
    parent: DefaultTreeAdapterTypes.ParentNode;
  }[] = parsed.childNodes
    .slice()
    .reverse()
    .map(node => ({ node, parent: clean }));
  while (pending.length) {
    const next = pending.pop();
    if (!next) break;
    const { node, parent } = next;
    if (defaultTreeAdapter.isTextNode(node)) {
      defaultTreeAdapter.insertText(parent, node.value);
      continue;
    }
    if (!defaultTreeAdapter.isElementNode(node) || blocked.has(node.tagName)) continue;
    let destination = parent;
    if (allowed.has(node.tagName)) {
      const attrs = node.attrs
        .filter(
          attr =>
            !attr.namespace &&
            ((node.tagName === "a" &&
              (attr.name === "title" || (attr.name === "href" && !!foundryTextLink(attr.value)))) ||
              (node.tagName === "ol" && attr.name === "start" && /^\d{1,6}$/.test(attr.value)) ||
              (node.tagName === "code" &&
                attr.name === "class" &&
                /^language-[a-z0-9_+-]{1,40}$/i.test(attr.value)))
        )
        .map(({ name, value }) => ({ name, value }));
      const tag = [
        "section",
        "article",
        "main",
        "aside",
        "header",
        "footer",
        "figure",
        "figcaption"
      ].includes(node.tagName)
        ? "div"
        : node.tagName === "h1"
          ? "h2"
          : node.tagName;
      destination = defaultTreeAdapter.createElement(tag, htmlConstants.NS.HTML, attrs);
      defaultTreeAdapter.appendChild(parent, destination as DefaultTreeAdapterTypes.Element);
    }
    for (let index = node.childNodes.length - 1; index >= 0; index--)
      pending.push({ node: node.childNodes[index], parent: destination });
  }
  return serialize(clean);
}

/** Code viewers and plain editors wrap copied characters in markup that carries no formatting. */
function wrapsPlainText(html: string): boolean {
  const wrappers = new Set(["meta", "style", "pre", "code", "div", "span", "br", "font"]);
  const pending = parseFragment(html).childNodes.map(node => ({ node, inPre: false }));
  for (let next = pending.pop(); next; next = pending.pop()) {
    const { node, inPre } = next;
    if (!defaultTreeAdapter.isElementNode(node)) continue;
    // Editor copies and <pre><code> blocks are code, not Markdown source.
    if (
      !wrappers.has(node.tagName) ||
      (inPre && node.tagName === "code") ||
      node.attrs.some(attr => attr.name === "data-pm-slice")
    )
      return false;
    for (const child of node.childNodes)
      pending.push({ node: child, inPre: inPre || node.tagName === "pre" });
  }
  return true;
}

const markdownStructure = /\n\s*\n|^ {0,3}(?:`{3,}|~{3,}|#{1,6}[ \t]|[-*+][ \t]|\d{1,9}[.)][ \t])/m;

/** Plain clipboard text, or Markdown behind a plain wrapper, is read as Foundry text instead of HTML. */
export function pastesAsFoundryText(text: string, html: string): boolean {
  return (
    !!text.trim() && (!html.trim() || (markdownStructure.test(text) && wrapsPlainText(html)))
  );
}

const textNodes = (text: string): JSONContent[] => (text ? [{ type: "text", text }] : []);

function inline(tokens: Token[] = [], depth = 0): JSONContent[] {
  if (depth > 48) throw new Error("Formatting nesting limit exceeded.");
  return tokens.flatMap((token): JSONContent[] => {
    switch (token.type) {
      case "text":
        return token.tokens ? inline(token.tokens, depth + 1) : textNodes(decodeHTML(token.text));
      case "escape":
        return textNodes(decodeHTML(token.text));
      case "strong":
      case "em":
      case "del": {
        const type = { strong: "bold", em: "italic", del: "strike" }[token.type];
        return inline(token.tokens, depth + 1).map(node => ({
          ...node,
          marks: [...(node.marks || []), { type }]
        }));
      }
      case "codespan":
        return textNodes(token.text).map(node => ({ ...node, marks: [{ type: "code" }] }));
      case "link": {
        const nodes = inline(token.tokens, depth + 1),
          href = foundryTextLink(token.href);
        return href
          ? nodes.map(node => ({
              ...node,
              marks: [
                ...(node.marks || []),
                { type: "link", attrs: { href, title: token.title || null } }
              ]
            }))
          : nodes;
      }
      case "br":
        return [{ type: "hardBreak" }];
      default:
        // Raw HTML, image syntax, and unsupported tokens remain literal content.
        // Images/files continue through Foundry's existing authorized media controls.
        return textNodes(token.raw);
    }
  });
}

function blocks(tokens: Token[] = [], depth = 0): JSONContent[] {
  if (depth > 48) throw new Error("Formatting nesting limit exceeded.");
  return tokens.flatMap((token): JSONContent[] => {
    switch (token.type) {
      case "space":
        return [];
      case "heading":
        // Existing Foundry teaching content uses one # for its in-page Heading 2.
        return [
          {
            type: "heading",
            attrs: { level: Math.min(token.depth + 1, 6) },
            content: inline(token.tokens, depth + 1)
          }
        ];
      case "paragraph":
      case "text":
        // The editor saves the second of two adjacent empty paragraphs as &nbsp;.
        if (/^(?:&nbsp;|\xa0)$/.test(token.text)) return [{ type: "paragraph", content: [] }];
        return [
          {
            type: "paragraph",
            content: token.tokens
              ? inline(token.tokens, depth + 1)
              : textNodes(decodeHTML(token.text))
          }
        ];
      case "blockquote":
        return [{ type: "blockquote", content: blocks(token.tokens, depth + 1) }];
      case "code":
        return [
          {
            type: "codeBlock",
            attrs: { language: token.lang || null },
            content: textNodes(token.text)
          }
        ];
      case "hr":
        return [{ type: "horizontalRule" }];
      case "list": {
        const list = token as Tokens.List;
        const groups: JSONContent[] = [];
        let expected = typeof list.start === "number" ? list.start : 1;
        for (const item of list.items) {
          const number = list.ordered
            ? Number(/^\s*(\d+)[.)]\s/.exec(item.raw)?.[1] ?? expected)
            : 0;
          if (!groups.length || (list.ordered && number !== expected))
            groups.push({
              type: list.ordered ? "orderedList" : "bulletList",
              ...(list.ordered ? { attrs: { start: number } } : {}),
              content: []
            });
          const content = blocks(item.tokens, depth + 1);
          if (!content.length || content[0].type !== "paragraph")
            content.unshift({ type: "paragraph", content: [] });
          groups[groups.length - 1].content!.push({ type: "listItem", content });
          expected = number + 1;
        }
        return groups;
      }
      default:
        return [{ type: "paragraph", content: textNodes(token.raw) }];
    }
  });
}

const trailingBlankLines = /\n[^\S\n]*(?:\n[^\S\n]*)+$/;

/**
 * The editor saves each empty paragraph as one extra blank line between blocks, so blank lines
 * beyond the single separator become empty paragraphs again, as Tiptap's own parser reads them.
 */
function documentBlocks(tokens: Token[]): JSONContent[] {
  // Some blocks, such as headings, absorb the blank lines that follow them.
  const split = tokens.flatMap((token, index): Token[] => {
    const blank =
      token.type !== "space" && tokens[index + 1]?.type !== "space"
        ? trailingBlankLines.exec(token.raw)
        : null;
    return blank
      ? [
          { ...token, raw: token.raw.slice(0, -blank[0].length) } as Token,
          { type: "space", raw: blank[0] }
        ]
      : [token];
  });
  let first = -1,
    last = -1;
  split.forEach((token, index) => {
    if (token.type === "space") return;
    if (first < 0) first = index;
    last = index;
  });
  return split.flatMap((token, index): JSONContent[] => {
    if (token.type !== "space") return blocks([token]);
    const separators = token.raw.match(/\n\n/g)?.length ?? 0,
      between = index > first && index < last;
    return Array.from({ length: Math.max(separators - (between ? 1 : 0), 0) }, () => ({
      type: "paragraph",
      content: []
    }));
  });
}

/**
 * Shared, DOM-independent conversion for visual authoring, previews and SSR. Markdown files from
 * outside the editor pass `keepBlankLines: false` to collapse extra blank lines like standard Markdown.
 */
export function readFoundryText(
  value: string,
  { keepBlankLines = true }: { keepBlankLines?: boolean } = {}
): { document: JSONContent; notice?: string } {
  try {
    const tokens = Lexer.lex(value.replace(/\r\n?/g, "\n"), { gfm: true, breaks: true });
    const content = keepBlankLines ? documentBlocks(tokens) : blocks(tokens);
    return {
      document: {
        type: "doc",
        content: content.length ? content : [{ type: "paragraph", content: [] }]
      }
    };
  } catch {
    return {
      document: { type: "doc", content: [{ type: "paragraph", content: textNodes(value) }] },
      notice: "Formatting could not be loaded. The original text is preserved below."
    };
  }
}
