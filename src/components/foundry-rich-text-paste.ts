import {
  parseFragment,
  serialize,
  defaultTreeAdapter,
  html as htmlConstants,
  type DefaultTreeAdapterTypes
} from "parse5";
import { foundryTextLink } from "./foundry-rich-text-format";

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
