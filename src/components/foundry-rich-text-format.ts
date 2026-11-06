import { Lexer, type Token, type Tokens } from "marked";
import { decodeHTML } from "entities";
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

/** Pasted HTML contributes text formatting, never embeds, remote media or handlers. */
export function sanitizeFoundryPaste(html: string): string {
  const template = document.createElement("template");
  template.innerHTML = html;
  const allowed = new Set(["P", "BR", "H1", "H2", "H3", "H4", "H5", "H6", "UL", "OL", "LI", "BLOCKQUOTE", "PRE", "CODE", "HR", "STRONG", "B", "EM", "I", "S", "DEL", "A"]);
  for (const element of Array.from(template.content.querySelectorAll("*"))) {
    if (["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "IMG", "VIDEO", "AUDIO", "SOURCE", "SVG", "MATH", "FORM", "INPUT", "BUTTON", "TEXTAREA", "SELECT"].includes(element.tagName)) { element.remove(); continue; }
    if (!allowed.has(element.tagName)) { element.replaceWith(...Array.from(element.childNodes)); continue; }
    for (const attr of Array.from(element.attributes)) {
      const permitted = element.tagName === "A" && ["href", "title"].includes(attr.name) || element.tagName === "OL" && attr.name === "start" && /^\d{1,6}$/.test(attr.value) || element.tagName === "CODE" && attr.name === "class" && /^language-[a-z0-9_+-]{1,40}$/i.test(attr.value);
      if (!permitted || attr.name === "href" && !foundryTextLink(attr.value)) element.removeAttribute(attr.name);
    }
  }
  return template.innerHTML;
}

const textNodes = (text: string): JSONContent[] => text ? [{ type: "text", text }] : [];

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
        return inline(token.tokens, depth + 1).map(node => ({ ...node, marks: [...node.marks || [], { type }] }));
      }
      case "codespan":
        return textNodes(token.text).map(node => ({ ...node, marks: [{ type: "code" }] }));
      case "link": {
        const nodes = inline(token.tokens, depth + 1), href = foundryTextLink(token.href);
        return href ? nodes.map(node => ({ ...node, marks: [...node.marks || [], { type: "link", attrs: { href, title: token.title || null } }] })) : nodes;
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
        return [{ type: "heading", attrs: { level: Math.min(token.depth + 1, 6) }, content: inline(token.tokens, depth + 1) }];
      case "paragraph":
      case "text":
        return [{ type: "paragraph", content: token.tokens ? inline(token.tokens, depth + 1) : textNodes(decodeHTML(token.text)) }];
      case "blockquote":
        return [{ type: "blockquote", content: blocks(token.tokens, depth + 1) }];
      case "code":
        return [{ type: "codeBlock", attrs: { language: token.lang || null }, content: textNodes(token.text) }];
      case "hr":
        return [{ type: "horizontalRule" }];
      case "list": {
        const list = token as Tokens.List;
        const groups: JSONContent[] = [];
        let expected = typeof list.start === "number" ? list.start : 1;
        for (const item of list.items) {
          const number = list.ordered ? Number(/^\s*(\d+)[.)]\s/.exec(item.raw)?.[1] ?? expected) : 0;
          if (!groups.length || list.ordered && number !== expected) groups.push({ type: list.ordered ? "orderedList" : "bulletList", ...(list.ordered ? { attrs: { start: number } } : {}), content: [] });
          const content = blocks(item.tokens, depth + 1);
          if (!content.length || content[0].type !== "paragraph") content.unshift({ type: "paragraph", content: [] });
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

/** Shared, DOM-independent conversion for visual authoring, previews and SSR. */
export function readFoundryText(value: string): { document: JSONContent; notice?: string } {
  try {
    const content = blocks(Lexer.lex(value.replace(/\r\n?/g, "\n"), { gfm: true, breaks: true }));
    return { document: { type: "doc", content: content.length ? content : [{ type: "paragraph", content: [] }] } };
  } catch {
    return {
      document: { type: "doc", content: [{ type: "paragraph", content: textNodes(value) }] },
      notice: "Formatting could not be loaded. The original text is preserved below.",
    };
  }
}
