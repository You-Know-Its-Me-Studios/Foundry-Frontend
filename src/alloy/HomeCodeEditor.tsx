import { useEffect, useRef, useState } from "react";
import { Compartment, EditorSelection, EditorState, StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView, keymap, placeholder, type DecorationSet } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import {
  bracketMatching,
  indentOnInput,
  indentUnit,
  syntaxHighlighting
} from "@codemirror/language";
import { classHighlighter } from "@lezer/highlight";
import { CODE_LANGUAGES, CODE_LANGUAGE_LABELS, normalizeCode, type CodeLanguage } from "./homeText";
import { canFormat, codeLanguage, detectLanguage, formatCode } from "./homeCode";
import "./alloy.css";
import "./home-feed.css";

/** Typing may not add a second space after text or a second blank line. Deleting is never
 * refused; publish normalizes whatever deleting leaves. */
const violations = (text: string) =>
  (text.match(/\S[^\S\n]{2,}/g)?.length || 0) +
  (text.match(/\n[^\S\n]*\n[^\S\n]*\n/g)?.length || 0);
const whitespaceRules = EditorState.transactionFilter.of(tr => {
  if (!tr.docChanged) return tr;
  if (tr.isUserEvent("input.paste") || tr.isUserEvent("input.drop")) {
    const changes: { from: number; to: number; insert: string }[] = [];
    tr.changes.iterChanges((from, to, _fromB, _toB, inserted) =>
      changes.push({ from, to, insert: normalizeCode(inserted.toString()) })
    );
    const set = tr.startState.changes(changes),
      last = changes.at(-1)!;
    return {
      changes: set,
      selection: EditorSelection.cursor(set.mapPos(last.to, 1)),
      scrollIntoView: true,
      userEvent: "input.paste"
    };
  }
  if (
    tr.isUserEvent("input") &&
    violations(tr.newDoc.toString()) > violations(tr.startState.doc.toString())
  )
    return [];
  return tr;
});

/** Code past the post limit shows in red, from where the composer says it starts. Display only. */
const setOverFrom = StateEffect.define<number | undefined>();
const overMark = Decoration.mark({ class: "alloy-home-code-over" });
const overLimit = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(marks, tr) {
    for (const effect of tr.effects)
      if (effect.is(setOverFrom))
        return effect.value === undefined || effect.value >= tr.state.doc.length
          ? Decoration.none
          : Decoration.set([overMark.range(effect.value, tr.state.doc.length)]);
    return marks.map(tr.changes);
  },
  provide: field => EditorView.decorations.from(field)
});

/** One code block in the composer. Once a language is known, Enter keeps the right indentation
 * and a closing bracket returns to its level. The block is formatted when it loses focus, when
 * its language changes and on publish. */
export default function HomeCodeEditor({
  value,
  language,
  onChange,
  onLanguage,
  disabled = false,
  label,
  overFrom
}: {
  value: string;
  language: CodeLanguage;
  onChange: (code: string) => void;
  onLanguage: (language: CodeLanguage) => void;
  disabled?: boolean;
  label: string;
  /** Where this code passes the post limit. */
  overFrom?: number;
}) {
  const host = useRef<HTMLDivElement>(null),
    view = useRef<EditorView | null>(null);
  const languageSlot = useRef(new Compartment()),
    editableSlot = useRef(new Compartment());
  const latest = useRef({ onChange, onLanguage, language });
  latest.current = { onChange, onLanguage, language };
  // Detection stops once the member picks a language, or once one is found.
  const [manual, setManual] = useState(language !== "plaintext");
  const manualRef = useRef(manual);
  manualRef.current = manual;
  const [formatting, setFormatting] = useState(false);

  const replace = (code: string) => {
    const current = view.current;
    if (!current || current.state.doc.toString() === code) return;
    current.dispatch({ changes: { from: 0, to: current.state.doc.length, insert: code } });
  };
  const format = async (target: CodeLanguage) => {
    const current = view.current;
    if (!current) return;
    const before = current.state.doc.toString();
    setFormatting(canFormat(target));
    const after = canFormat(target) ? await formatCode(before, target) : normalizeCode(before);
    setFormatting(false);
    // A member who kept typing while formatting ran keeps what they typed.
    if (view.current?.state.doc.toString() === before) replace(after);
  };

  useEffect(() => {
    if (!host.current) return;
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          history(),
          // No Tab binding, so keyboard users can leave the editor. Enter keeps indentation, and
          // Ctrl+] or Cmd+] indents a line further.
          keymap.of([...defaultKeymap, ...historyKeymap]),
          indentOnInput(),
          bracketMatching(),
          indentUnit.of("    "),
          syntaxHighlighting(classHighlighter),
          whitespaceRules,
          overLimit,
          placeholder("Paste or type code"),
          languageSlot.current.of([]),
          editableSlot.current.of(EditorView.editable.of(!disabled)),
          EditorView.contentAttributes.of({ "aria-label": label }),
          EditorView.lineWrapping,
          EditorView.updateListener.of(update => {
            if (update.docChanged) latest.current.onChange(update.state.doc.toString());
          }),
          EditorView.domEventHandlers({
            blur: () => {
              void format(latest.current.language);
            }
          })
        ]
      })
    });
    view.current = editor;
    return () => {
      editor.destroy();
      view.current = null;
    };
    // The editor is created once; later props are applied by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    replace(value);
  }, [value]);
  // Applied after the text, so the mark covers what was just typed.
  useEffect(() => {
    view.current?.dispatch({ effects: setOverFrom.of(overFrom) });
  }, [overFrom, value]);
  useEffect(() => {
    view.current?.dispatch({
      effects: editableSlot.current.reconfigure(EditorView.editable.of(!disabled))
    });
  }, [disabled]);
  useEffect(() => {
    let alive = true;
    codeLanguage(language)
      .then(loaded => {
        if (alive)
          view.current?.dispatch({ effects: languageSlot.current.reconfigure(loaded || []) });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [language]);
  // Detection waits for a pause in typing.
  useEffect(() => {
    if (manual || language !== "plaintext") return;
    const timer = setTimeout(() => {
      detectLanguage(value)
        .then(found => {
          if (found && !manualRef.current && latest.current.language === "plaintext") {
            setManual(true);
            latest.current.onLanguage(found);
          }
        })
        .catch(() => undefined);
    }, 600);
    return () => clearTimeout(timer);
  }, [value, language, manual]);

  return (
    <div className="alloy-home-code-editor">
      <div className="alloy-home-code-bar">
        <select
          aria-label="Code Language"
          value={language}
          disabled={disabled}
          onChange={event => {
            const next = event.target.value as CodeLanguage;
            setManual(true);
            onLanguage(next);
            void format(next);
          }}
        >
          {CODE_LANGUAGES.map(item => (
            <option key={item} value={item}>
              {CODE_LANGUAGE_LABELS[item]}
            </option>
          ))}
        </select>
        {formatting && <span className="alloy-muted">Formatting…</span>}
      </div>
      <div ref={host} className="alloy-home-code-host" />
    </div>
  );
}
