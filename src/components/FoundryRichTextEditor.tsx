import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Editor, Extensions, JSONContent } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Heading from "@tiptap/extension-heading";
import CodeBlockExtension from "@tiptap/extension-code-block";
import LinkExtension from "@tiptap/extension-link";
import { Markdown } from "@tiptap/markdown";
import { Fragment, Slice, type Node as ProseMirrorNode } from "@tiptap/pm/model";
import {
  ArrowCounterClockwise,
  ArrowClockwise,
  TextB,
  TextItalic,
  TextStrikethrough,
  ListBullets,
  ListNumbers,
  LinkSimple,
  Code,
  CodeBlock,
  Quotes,
  Minus
} from "@/components/icons";
import { ErrorBox, Field, Modal, useFieldControl } from "./ui";
import { foundryTextLink, readFoundryText } from "./foundry-rich-text-format";
import { pastesAsFoundryText, sanitizeFoundryPaste } from "./foundry-rich-text-paste";
import "./foundry-rich-text.css";
import "../courses/course-lesson-editor.css";

// Keep Foundry's established in-page heading levels when old content is reopened.
const FoundryHeading = Heading.extend({
  parseMarkdown(token, helpers) {
    return helpers.createNode(
      "heading",
      { level: Math.min((token.depth || 1) + 1, 6) },
      helpers.parseInline(token.tokens || [])
    );
  },
  renderMarkdown(node, helpers) {
    return `${"#".repeat(Math.max(1, Number(node.attrs?.level || 2) - 1))} ${helpers.renderChildren(node.content || [])}`;
  }
}).configure({ levels: [2, 3, 4, 5, 6] });

const FoundryCodeBlock = CodeBlockExtension.extend({
  renderMarkdown(node) {
    const code = node.content?.map(child => child.text || "").join("") || "";
    const fence = "`".repeat(
      Math.max(3, ...Array.from(code.matchAll(/`+/g), match => match[0].length + 1))
    );
    const language = String(node.attrs?.language || "").replace(/[`\r\n]/g, "");
    return `${fence}${language}\n${code}\n${fence}`;
  }
});

const FoundryLink = LinkExtension.extend({
  renderMarkdown(node, helpers) {
    const href = String(node.attrs?.href || "").replace(/([\\()<>])/g, "\\$1");
    const title = String(node.attrs?.title || "")
      .replace(/([\\"])/g, "\\$1")
      .replace(/[\r\n]/g, " ");
    const text = helpers.renderChildren(node);
    return title ? `[${text}](${href} "${title}")` : `[${text}](${href})`;
  }
}).configure({
  openOnClick: false,
  autolink: false,
  HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
  isAllowedUri: href => !!foundryTextLink(href)
});

export type FoundryRichTextEditorProps = {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  required?: boolean;
  error?: string;
  disabled?: boolean;
  id?: string;
  /** A row shown above the formatting toolbar that sticks with it as one block while the text
   * scrolls, such as the lesson Insert bar. */
  header?: ReactNode;
};

export type FoundryDocumentEditorProps = Omit<FoundryRichTextEditorProps, "value" | "onChange"> & {
  value: JSONContent;
  onChange: (value: JSONContent, editor: Editor) => void;
  extensions?: Extensions;
  toolbar?: (editor: Editor) => ReactNode;
  onEditor?: (editor: Editor | null) => void;
  compact?: boolean;
};
const noExtensions: Extensions = [];

/** Both storage formats use the same visual editor, selection and history. */
export function FoundryRichTextEditor({ value, onChange, ...props }: FoundryRichTextEditorProps) {
  const acknowledged = useRef<{ text: string; document: JSONContent } | null>(null);
  const parsed = useMemo(
    () =>
      acknowledged.current?.text === value
        ? { document: acknowledged.current.document }
        : readFoundryText(value),
    [value]
  );
  return (
    <>
      {parsed.notice && (
        <p className="field-error" role="status">
          {parsed.notice}
        </p>
      )}
      <FoundryDocumentEditor
        {...props}
        value={parsed.document}
        onChange={(document, editor) => {
          const text = editor.isEmpty ? "" : editor.getMarkdown();
          acknowledged.current = { text, document };
          onChange(text);
        }}
      />
    </>
  );
}

export function FoundryDocumentEditor({
  value,
  onChange,
  label = "Content",
  required,
  error,
  disabled = false,
  id,
  extensions: extraExtensions = noExtensions,
  toolbar,
  onEditor,
  compact = false,
  header
}: FoundryDocumentEditorProps) {
  const field = useFieldControl(),
    latest = useRef({ onChange }),
    lastValue = useRef(JSON.stringify(value));
  latest.current.onChange = onChange;
  const [initial] = useState(value);
  const [linkOpen, setLinkOpen] = useState(false),
    [link, setLink] = useState(""),
    [linkError, setLinkError] = useState<Error>();
  const [copyNotice, setCopyNotice] = useState("");
  const linkSelection = useRef({ from: 1, to: 1 });
  const extensions = useMemo(
    () => [
      StarterKit.configure({
        heading: false,
        codeBlock: false,
        underline: false,
        link: false
      }),
      FoundryHeading,
      FoundryCodeBlock,
      FoundryLink,
      Markdown,
      ...extraExtensions
    ],
    [extraExtensions]
  );
  const editor = useEditor({
    extensions,
    content: initial,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editable: !disabled,
    editorProps: {
      transformPastedHTML: sanitizeFoundryPaste,
      handlePaste: (view, event) => {
        const text = event.clipboardData?.getData("text/plain") || "",
          html = event.clipboardData?.getData("text/html") || "",
          { selection, schema } = view.state;
        if (selection.$from.parent.type.spec.code || !pastesAsFoundryText(text, html)) return false;
        // A single word pasted over selected text is left to the Link extension, which links
        // addresses such as example.com.
        if (!selection.empty && !/\s/.test(text.trim())) return false;
        // Blank lines now load as empty paragraphs, so the clipboard's leading and trailing
        // newlines are dropped to keep a paste from adding empty lines around it.
        const parsed = readFoundryText(text.replace(/^(?:[^\S\n]*\n)+|(?:\n[^\S\n]*)+$/g, ""));
        if (parsed.notice) return false;
        event.preventDefault();
        let content = Fragment.fromJSON(schema, parsed.document.content);
        const marks = selection.$from.marks(),
          only = content.childCount === 1 ? content.firstChild : null;
        if (marks.length && only?.type.name === "paragraph") {
          // One pasted line takes on the formatting at the cursor, as ProseMirror's text paste does.
          const inline: ProseMirrorNode[] = [];
          only.forEach(child =>
            inline.push(child.mark(marks.reduce((set, mark) => mark.addToSet(set), child.marks)))
          );
          content = Fragment.from(only.copy(Fragment.from(inline)));
        }
        // Same open slice as ProseMirror's own paste, so edge paragraphs join the surrounding text.
        // No "uiEvent: paste" meta: the text is already parsed, and Tiptap's paste rules would
        // turn escaped Markdown such as \*\*literal\*\* into formatting.
        view.dispatch(
          view.state.tr
            .replaceSelection(Slice.maxOpen(content))
            .scrollIntoView()
            .setMeta("paste", true)
        );
        return true;
      },
      attributes: {
        class: "foundry-rich-text foundry-rich-text-input",
        role: "textbox",
        tabindex: "0",
        "aria-multiline": "true",
        "aria-label": label,
        ...(field
          ? Object.fromEntries(
              Object.entries(field)
                .filter(([, value]) => value !== undefined)
                .map(([key, value]) => [key, String(value)])
            )
          : {}),
        ...(id ? { id } : {}),
        "aria-required": required || field?.["aria-required"] ? "true" : "false",
        "aria-invalid": error || field?.["aria-invalid"] ? "true" : "false",
        "aria-disabled": String(disabled)
      }
    },
    onUpdate: ({ editor: current }) => {
      const next = current.getJSON();
      lastValue.current = JSON.stringify(next);
      latest.current.onChange(next, current);
    }
  });
  useEffect(() => {
    onEditor?.(editor);
    return () => onEditor?.(null);
  }, [editor, onEditor]);

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled, false);
  }, [editor, disabled]);

  useEffect(() => {
    // A save/parent render must never reset the document, caret or undo history.
    if (!editor || JSON.stringify(value) === lastValue.current) return;
    lastValue.current = JSON.stringify(value);
    const { from, to } = editor.state.selection;
    editor.chain().setContent(value, { emitUpdate: false }).setMeta("addToHistory", false).run();
    const end = editor.state.doc.content.size;
    editor.commands.setTextSelection({ from: Math.min(from, end), to: Math.min(to, end) });
  }, [editor, value]);

  const heading = [2, 3, 4, 5, 6].find(level => editor?.isActive("heading", { level }));
  const controls = [
    {
      label: "Bold",
      icon: TextB,
      active: editor?.isActive("bold"),
      run: () => editor?.chain().focus().toggleBold().run()
    },
    {
      label: "Italic",
      icon: TextItalic,
      active: editor?.isActive("italic"),
      run: () => editor?.chain().focus().toggleItalic().run()
    },
    {
      label: "Strikethrough",
      icon: TextStrikethrough,
      active: editor?.isActive("strike"),
      run: () => editor?.chain().focus().toggleStrike().run()
    },
    {
      label: "Bulleted List",
      icon: ListBullets,
      active: editor?.isActive("bulletList"),
      run: () => editor?.chain().focus().toggleBulletList().run()
    },
    {
      label: "Numbered List",
      icon: ListNumbers,
      active: editor?.isActive("orderedList"),
      run: () => editor?.chain().focus().toggleOrderedList().run()
    },
    {
      label: "Inline Code",
      icon: Code,
      active: editor?.isActive("code"),
      run: () => editor?.chain().focus().toggleCode().run()
    },
    {
      label: "Code Block",
      icon: CodeBlock,
      active: editor?.isActive("codeBlock"),
      run: () => editor?.chain().focus().toggleCodeBlock().run()
    },
    {
      label: "Blockquote",
      icon: Quotes,
      active: editor?.isActive("blockquote"),
      run: () => editor?.chain().focus().toggleBlockquote().run()
    }
  ];
  function openLink() {
    if (!editor) return;
    linkSelection.current = { from: editor.state.selection.from, to: editor.state.selection.to };
    setLink(String(editor.getAttributes("link").href || ""));
    setLinkError(undefined);
    setLinkOpen(true);
  }
  function saveLink(remove = false) {
    if (!editor) return;
    const href = foundryTextLink(link);
    if (!remove && !href) {
      setLinkError(
        new Error("Enter a full http or https address, an email link, or a link within Foundry.")
      );
      return;
    }
    const command = editor
      .chain()
      .focus()
      .setTextSelection(linkSelection.current)
      .extendMarkRange("link");
    if (remove) command.unsetLink().run();
    else command.setLink({ href: href! }).run();
    setLinkOpen(false);
    requestAnimationFrame(() => editor.commands.focus());
  }
  const formatting = (
    <div className="foundry-rich-text-toolbar" role="toolbar" aria-label={`${label} Formatting`}>
      <select
        aria-label="Text Style"
        disabled={!editor || disabled}
        value={heading ? `h${heading}` : "paragraph"}
        onChange={event => {
          if (event.target.value === "paragraph") editor?.chain().focus().setParagraph().run();
          else
            editor
              ?.chain()
              .focus()
              .setHeading({ level: Number(event.target.value.slice(1)) as 2 | 3 | 4 | 5 | 6 })
              .run();
        }}
      >
        <option value="paragraph">Paragraph</option>
        {[2, 3, 4, 5, 6].map(level => (
          <option key={level} value={`h${level}`}>
            Heading {level}
          </option>
        ))}
      </select>
      {controls
        .filter(
          control =>
            !compact ||
            ["Bold", "Italic", "Bulleted List", "Numbered List"].includes(control.label)
        )
        .map(({ label, icon: Icon, active, run }) => (
          <button
            key={label}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={!!active}
            disabled={!editor || disabled}
            onMouseDown={event => event.preventDefault()}
            onClick={run}
          >
            <Icon size={17} />
          </button>
        ))}
      <button
        type="button"
        title="Insert or Edit Link"
        aria-label="Insert or Edit Link"
        aria-pressed={!!editor?.isActive("link")}
        disabled={!editor || disabled}
        onMouseDown={event => event.preventDefault()}
        onClick={openLink}
      >
        <LinkSimple size={17} />
      </button>
      {!compact && (
        <button
          type="button"
          title="Horizontal Rule"
          aria-label="Horizontal Rule"
          disabled={!editor || disabled}
          onMouseDown={event => event.preventDefault()}
          onClick={() => editor?.chain().focus().setHorizontalRule().run()}
        >
          <Minus size={17} />
        </button>
      )}
      {compact && (
        <details
          className="lesson-formatting-more"
          onBlur={event => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node))
              event.currentTarget.open = false;
          }}
          onKeyDown={event => {
            if (event.key === "Escape") {
              event.currentTarget.open = false;
              event.currentTarget.querySelector("summary")?.focus();
            }
          }}
        >
          <summary>More Formatting</summary>
          <div
            onClick={event => {
              if ((event.target as HTMLElement).closest("button"))
                event.currentTarget.parentElement?.removeAttribute("open");
            }}
          >
            {controls
              .filter(
                control =>
                  !["Bold", "Italic", "Bulleted List", "Numbered List"].includes(control.label)
              )
              .map(({ label, icon: Icon, active, run }) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={!!active}
                  disabled={!editor || disabled}
                  onMouseDown={event => event.preventDefault()}
                  onClick={run}
                >
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            <button
              type="button"
              disabled={!editor || disabled}
              onMouseDown={event => event.preventDefault()}
              onClick={() => editor?.chain().focus().setHorizontalRule().run()}
            >
              <Minus size={16} />
              Divider
            </button>
          </div>
        </details>
      )}
      <button
        type="button"
        title="Undo"
        aria-label="Undo"
        disabled={!editor || disabled || !editor.can().undo()}
        onMouseDown={event => event.preventDefault()}
        onClick={() => editor?.chain().focus().undo().run()}
      >
        <ArrowCounterClockwise size={17} />
      </button>
      <button
        type="button"
        title="Redo"
        aria-label="Redo"
        disabled={!editor || disabled || !editor.can().redo()}
        onMouseDown={event => event.preventDefault()}
        onClick={() => editor?.chain().focus().redo().run()}
      >
        <ArrowClockwise size={17} />
      </button>
      {editor && toolbar?.(editor)}
    </div>
  );
  return (
    <div className={`foundry-rich-text-editor${error ? " is-invalid" : ""}`}>
      {header ? (
        <div className="foundry-rich-text-sticky-head">
          {header}
          {formatting}
        </div>
      ) : (
        formatting
      )}
      {editor?.isActive("codeBlock") && (
        <div className="foundry-code-options">
          <label>
            Code Language{" "}
            <input
              value={String(editor.getAttributes("codeBlock").language || "")}
              maxLength={200}
              placeholder="Plain text"
              onChange={event =>
                editor.commands.updateAttributes("codeBlock", {
                  language: event.target.value.replace(/[`\r\n]/g, "")
                })
              }
              disabled={disabled}
            />
          </label>
          <button
            type="button"
            className="text-link"
            onMouseDown={event => event.preventDefault()}
            onClick={async () => {
              const selection = editor.state.selection;
              const node =
                selection.$from.parent.type.name === "codeBlock"
                  ? selection.$from.parent
                  : editor.state.doc.nodeAt(selection.from);
              try {
                await navigator.clipboard.writeText(
                  node?.type.name === "codeBlock" ? node.textContent : ""
                );
                setCopyNotice("Code copied.");
              } catch {
                setCopyNotice("Copy was unavailable. Select and copy the code in the editor.");
              }
            }}
          >
            Copy Code
          </button>
          {copyNotice && <span role="status">{copyNotice}</span>}
        </div>
      )}
      <EditorContent editor={editor} />
      {linkOpen && (
        <Modal title="Insert or Edit Link" onClose={() => setLinkOpen(false)}>
          <Field label="Link Address" required>
            <input
              type="text"
              value={link}
              onChange={event => {
                setLink(event.target.value);
                setLinkError(undefined);
              }}
              onKeyDown={event => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  saveLink();
                }
              }}
              placeholder="https://"
            />
          </Field>
          <ErrorBox error={linkError} />
          <div className="actions">
            <button type="button" className="button" onClick={() => saveLink()}>
              Apply Link
            </button>
            <button type="button" className="button subtle" onClick={() => saveLink(true)}>
              Remove Link
            </button>
            <button type="button" className="button subtle" onClick={() => setLinkOpen(false)}>
              Cancel
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
