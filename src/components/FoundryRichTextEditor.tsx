import { useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Heading from "@tiptap/extension-heading";
import CodeBlockExtension from "@tiptap/extension-code-block";
import LinkExtension from "@tiptap/extension-link";
import { Markdown } from "@tiptap/markdown";
import { ArrowCounterClockwise, ArrowClockwise, TextB, TextItalic, TextStrikethrough, ListBullets, ListNumbers, LinkSimple, Code, CodeBlock, Quotes, Minus } from "@phosphor-icons/react";
import { ErrorBox, Field, Modal, useFieldControl } from "./ui";
import { foundryTextLink, readFoundryText } from "./foundry-rich-text-format";
import "./foundry-rich-text.css";

// Keep Foundry's established in-page heading levels when old content is reopened.
const FoundryHeading = Heading.extend({
  parseMarkdown(token, helpers) {
    return helpers.createNode("heading", { level: Math.min((token.depth || 1) + 1, 6) }, helpers.parseInline(token.tokens || []));
  },
  renderMarkdown(node, helpers) {
    return `${"#".repeat(Math.max(1, Number(node.attrs?.level || 2) - 1))} ${helpers.renderChildren(node.content || [])}`;
  },
}).configure({ levels: [2, 3, 4, 5, 6] });

const FoundryCodeBlock = CodeBlockExtension.extend({
  renderMarkdown(node) {
    const code = node.content?.map(child => child.text || "").join("") || "";
    const fence = "`".repeat(Math.max(3, ...Array.from(code.matchAll(/`+/g), match => match[0].length + 1)));
    const language = String(node.attrs?.language || "").replace(/[`\r\n]/g, "");
    return `${fence}${language}\n${code}\n${fence}`;
  },
});

const FoundryLink = LinkExtension.extend({
  renderMarkdown(node, helpers) {
    const href = String(node.attrs?.href || "").replace(/([\\()<>])/g, "\\$1");
    const title = String(node.attrs?.title || "").replace(/([\\"])/g, "\\$1").replace(/[\r\n]/g, " ");
    const text = helpers.renderChildren(node);
    return title ? `[${text}](${href} "${title}")` : `[${text}](${href})`;
  },
}).configure({ openOnClick: false, autolink: false, HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" }, isAllowedUri: href => !!foundryTextLink(href) });

export type FoundryRichTextEditorProps = {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  required?: boolean;
  error?: string;
  disabled?: boolean;
  id?: string;
};

/** Visual authoring only. Existing string storage is retained for safe round trips. */
export function FoundryRichTextEditor({ value, onChange, label = "Content", required, error, disabled = false, id }: FoundryRichTextEditorProps) {
  const field = useFieldControl(), latest = useRef({ onChange }), lastValue = useRef(value);
  latest.current.onChange = onChange;
  const [initial] = useState(() => readFoundryText(value));
  const [notice, setNotice] = useState(initial.notice), [linkOpen, setLinkOpen] = useState(false), [link, setLink] = useState(""), [linkError, setLinkError] = useState<Error>();
  const linkSelection = useRef({ from: 1, to: 1 });
  const extensions = useMemo(() => [
    StarterKit.configure({
      heading: false,
      codeBlock: false,
      underline: false,
      link: false,
    }),
    FoundryHeading,
    FoundryCodeBlock,
    FoundryLink,
    Markdown,
  ], []);
  const editor = useEditor({
    extensions,
    content: initial.document,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editable: !disabled,
    onUpdate: ({ editor: current }) => {
      const next = current.isEmpty ? "" : current.getMarkdown();
      lastValue.current = next;
      setNotice(undefined);
      latest.current.onChange(next);
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled, false);
    editor.setOptions({ editorProps: { attributes: {
      class: "foundry-rich-text foundry-rich-text-input",
      role: "textbox",
      tabindex: "0",
      "aria-multiline": "true",
      "aria-label": field ? "" : label,
      ...(field ? Object.fromEntries(Object.entries(field).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)])) : {}),
      ...(id ? { id } : {}),
      "aria-required": required || field?.["aria-required"] ? "true" : "false",
      "aria-invalid": error || field?.["aria-invalid"] ? "true" : "false",
      "aria-disabled": String(disabled),
    } } });
  }, [editor, disabled, field, label, required, error, id]);

  useEffect(() => {
    // A save/parent render must never reset the document, caret or undo history.
    if (!editor || value === lastValue.current) return;
    lastValue.current = value;
    const { from, to } = editor.state.selection;
    const next = readFoundryText(value);
    setNotice(next.notice);
    editor.chain().setContent(next.document, { emitUpdate: false }).setMeta("addToHistory", false).run();
    const end = editor.state.doc.content.size;
    editor.commands.setTextSelection({ from: Math.min(from, end), to: Math.min(to, end) });
  }, [editor, value]);

  const heading = [2, 3, 4, 5, 6].find(level => editor?.isActive("heading", { level }));
  const controls = [
    { label: "Bold", icon: TextB, active: editor?.isActive("bold"), run: () => editor?.chain().focus().toggleBold().run() },
    { label: "Italic", icon: TextItalic, active: editor?.isActive("italic"), run: () => editor?.chain().focus().toggleItalic().run() },
    { label: "Strikethrough", icon: TextStrikethrough, active: editor?.isActive("strike"), run: () => editor?.chain().focus().toggleStrike().run() },
    { label: "Bulleted List", icon: ListBullets, active: editor?.isActive("bulletList"), run: () => editor?.chain().focus().toggleBulletList().run() },
    { label: "Numbered List", icon: ListNumbers, active: editor?.isActive("orderedList"), run: () => editor?.chain().focus().toggleOrderedList().run() },
    { label: "Inline Code", icon: Code, active: editor?.isActive("code"), run: () => editor?.chain().focus().toggleCode().run() },
    { label: "Code Block", icon: CodeBlock, active: editor?.isActive("codeBlock"), run: () => editor?.chain().focus().toggleCodeBlock().run() },
    { label: "Blockquote", icon: Quotes, active: editor?.isActive("blockquote"), run: () => editor?.chain().focus().toggleBlockquote().run() },
  ];
  function openLink() {
    if (!editor) return;
    linkSelection.current = { from: editor.state.selection.from, to: editor.state.selection.to };
    setLink(String(editor.getAttributes("link").href || "")); setLinkError(undefined); setLinkOpen(true);
  }
  function saveLink(remove = false) {
    if (!editor) return;
    const href = foundryTextLink(link);
    if (!remove && !href) { setLinkError(new Error("Enter a full http or https address, an email link, or a link within Foundry.")); return; }
    const command = editor.chain().focus().setTextSelection(linkSelection.current).extendMarkRange("link");
    if (remove) command.unsetLink().run();
    else command.setLink({ href: href! }).run();
    setLinkOpen(false);
    requestAnimationFrame(() => editor.commands.focus());
  }
  return <div className={`foundry-rich-text-editor${error ? " is-invalid" : ""}`}>
    <div className="foundry-rich-text-toolbar" role="toolbar" aria-label={`${label} Formatting`}>
      <select aria-label="Text Style" disabled={!editor || disabled} value={heading ? `h${heading}` : "paragraph"} onChange={event => {
        if (event.target.value === "paragraph") editor?.chain().focus().setParagraph().run();
        else editor?.chain().focus().setHeading({ level: Number(event.target.value.slice(1)) as 2 | 3 | 4 | 5 | 6 }).run();
      }}><option value="paragraph">Paragraph</option>{[2, 3, 4, 5, 6].map(level => <option key={level} value={`h${level}`}>Heading {level}</option>)}</select>
      {controls.map(({ label, icon: Icon, active, run }) => <button key={label} type="button" title={label} aria-label={label} aria-pressed={!!active} disabled={!editor || disabled} onMouseDown={event => event.preventDefault()} onClick={run}><Icon size={17} /></button>)}
      <button type="button" title="Insert or Edit Link" aria-label="Insert or Edit Link" aria-pressed={!!editor?.isActive("link")} disabled={!editor || disabled} onMouseDown={event => event.preventDefault()} onClick={openLink}><LinkSimple size={17} /></button>
      <button type="button" title="Horizontal Rule" aria-label="Horizontal Rule" disabled={!editor || disabled} onMouseDown={event => event.preventDefault()} onClick={() => editor?.chain().focus().setHorizontalRule().run()}><Minus size={17} /></button>
      <button type="button" title="Undo" aria-label="Undo" disabled={!editor || disabled || !editor.can().undo()} onMouseDown={event => event.preventDefault()} onClick={() => editor?.chain().focus().undo().run()}><ArrowCounterClockwise size={17} /></button>
      <button type="button" title="Redo" aria-label="Redo" disabled={!editor || disabled || !editor.can().redo()} onMouseDown={event => event.preventDefault()} onClick={() => editor?.chain().focus().redo().run()}><ArrowClockwise size={17} /></button>
    </div>
    {notice && <p className="field-error" role="status">{notice}</p>}
    <EditorContent editor={editor} />
    {linkOpen && <Modal title="Insert or Edit Link" onClose={() => setLinkOpen(false)}><Field label="Link Address" required><input type="text" value={link} onChange={event => { setLink(event.target.value); setLinkError(undefined); }} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); saveLink(); } }} placeholder="https://" /></Field><ErrorBox error={linkError} /><div className="actions"><button type="button" className="button" onClick={() => saveLink()}>Apply Link</button><button type="button" className="button subtle" onClick={() => saveLink(true)}>Remove Link</button><button type="button" className="button subtle" onClick={() => setLinkOpen(false)}>Cancel</button></div></Modal>}
  </div>;
}
