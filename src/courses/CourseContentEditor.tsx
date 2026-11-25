import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import { Node, type Editor, type JSONContent } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";
import {
  NodeSelection,
  TextSelection,
  type SelectionBookmark,
  type Transaction
} from "@tiptap/pm/state";
import { Fragment } from "@tiptap/pm/model";
import { ArrowUp, ArrowDown, Copy, Trash, PencilSimple, Plus } from "@phosphor-icons/react";
import { AppContext } from "../app/state";
import { courseViewStorage } from "./courseEditorPosition";
import { FoundryDocumentEditor } from "../components/FoundryRichTextEditor";
import { ErrorBox, Field, Modal } from "../components/ui";
import type { CourseDocument, CourseFile } from "../domain/courses";
import { CourseMediaContent } from "./CourseContent";
import {
  courseMediaAttributes,
  readCourseMedia,
  type CourseMediaAttributes,
  type CourseMediaKind
} from "./course-content";

export type CourseContentEditorProps = {
  courseId: string;
  lessonId?: string;
  value: CourseDocument;
  onChange: (value: CourseDocument) => void;
  files: CourseFile[];
  exercises: { id: string; title: string }[];
  assessments: { id: string; title: string; kind: "quiz" | "test" }[];
  downloadNames?: Record<string, string>;
  requestMedia: (kind: CourseMediaKind) => Promise<string | string[] | undefined>;
  onCreateExercise: () => string;
  onEditExercise: (id: string) => void;
  onCreateAssessment: (kind: "quiz" | "test") => string;
  onEditAssessment: (id: string) => void;
  label?: string;
  error?: string;
  disabled?: boolean;
  id?: string;
  issuePath?: string;
  issueRequest?: number;
};
type MediaIssueFocus = { position: number; field: string; request: number };
const ContentContext = createContext<
  (CourseContentEditorProps & { mediaIssue?: MediaIssueFocus }) | null
>(null);

function issueNode(editor: Editor, path: string) {
  const parts = path.split(".");
  let node = editor.state.doc,
    position = -1,
    cursor = 0;
  while (parts[cursor] === "content" && /^\d+$/.test(parts[cursor + 1] || "")) {
    const index = Number(parts[cursor + 1]);
    if (index >= node.childCount) break;
    position += 1;
    for (let sibling = 0; sibling < index; sibling++) position += node.child(sibling).nodeSize;
    node = node.child(index);
    cursor += 2;
  }
  return {
    node,
    position: Math.max(0, position),
    field: parts[cursor] === "attrs" ? parts[cursor + 1] : undefined
  };
}

function blockAt(editor: Editor, position: number) {
  const node = editor.state.doc.nodeAt(position);
  if (!node) return undefined;
  const resolved = editor.state.doc.resolve(position),
    parent = resolved.parent,
    index = resolved.index();
  return {
    node,
    parent,
    index,
    previous: index > 0 ? parent.child(index - 1) : undefined,
    next: index + 1 < parent.childCount ? parent.child(index + 1) : undefined
  };
}
function canChangeBlock(
  editor: Editor,
  position: number,
  action: "up" | "down" | "duplicate" | "remove"
) {
  const block = blockAt(editor, position);
  if (!block || !editor.isEditable) return false;
  const { parent, index, node } = block,
    children = Array.from({ length: parent.childCount }, (_, child) => parent.child(child));
  if (action === "up") {
    if (!block.previous) return false;
    [children[index - 1], children[index]] = [node, block.previous];
  } else if (action === "down") {
    if (!block.next) return false;
    [children[index], children[index + 1]] = [block.next, node];
  } else if (action === "duplicate") children.splice(index + 1, 0, node);
  else children.splice(index, 1);
  if (!children.length && parent.type.name === "doc")
    children.push(editor.schema.nodes.paragraph.create());
  return parent.type.validContent(Fragment.fromArray(children));
}
function changeBlock(
  editor: Editor,
  position: number,
  action: "up" | "down" | "duplicate" | "remove"
) {
  const block = blockAt(editor, position);
  if (!block || !canChangeBlock(editor, position, action)) return;
  const { node, previous, next } = block,
    transaction = editor.state.tr;
  let destination = position;
  if (action === "up" && previous) destination -= previous.nodeSize;
  else if (action === "down" && next) destination += next.nodeSize;
  else if (action === "duplicate") destination += node.nodeSize;
  else if (action !== "remove") return;
  if (action !== "duplicate") transaction.delete(position, position + node.nodeSize);
  if (action !== "remove") transaction.insert(destination, node);
  if (!transaction.doc.childCount) transaction.insert(0, editor.schema.nodes.paragraph.create());
  const target = Math.min(destination, transaction.doc.content.size);
  if (action !== "remove" && node.isAtom)
    transaction.setSelection(NodeSelection.create(transaction.doc, target));
  else {
    const offset =
      action === "remove"
        ? 0
        : Math.max(1, Math.min(node.nodeSize - 1, editor.state.selection.from - position));
    transaction.setSelection(
      TextSelection.near(
        transaction.doc.resolve(Math.min(target + offset, transaction.doc.content.size))
      )
    );
  }
  editor.view.dispatch(transaction.scrollIntoView());
  editor.commands.focus();
}
function BlockActions({
  editor,
  position,
  edit
}: {
  editor: Editor;
  position: number;
  edit?: () => void;
}) {
  return (
    <div
      className="course-block-actions"
      contentEditable={false}
      role="group"
      aria-label="Content Block Actions"
    >
      {edit && (
        <button
          type="button"
          title="Edit Block"
          aria-label="Edit Block"
          onMouseDown={event => event.preventDefault()}
          onClick={edit}
        >
          <PencilSimple size={16} />
        </button>
      )}
      <button
        type="button"
        title="Move Block Up"
        aria-label="Move Block Up"
        disabled={!canChangeBlock(editor, position, "up")}
        onMouseDown={event => event.preventDefault()}
        onClick={() => changeBlock(editor, position, "up")}
      >
        <ArrowUp size={16} />
      </button>
      <button
        type="button"
        title="Move Block Down"
        aria-label="Move Block Down"
        disabled={!canChangeBlock(editor, position, "down")}
        onMouseDown={event => event.preventDefault()}
        onClick={() => changeBlock(editor, position, "down")}
      >
        <ArrowDown size={16} />
      </button>
      <button
        type="button"
        title="Duplicate Block"
        aria-label="Duplicate Block"
        disabled={!canChangeBlock(editor, position, "duplicate")}
        onMouseDown={event => event.preventDefault()}
        onClick={() => changeBlock(editor, position, "duplicate")}
      >
        <Copy size={16} />
      </button>
      <button
        type="button"
        title="Remove From Lesson"
        aria-label="Remove From Lesson"
        disabled={!canChangeBlock(editor, position, "remove")}
        onMouseDown={event => event.preventDefault()}
        onClick={() => changeBlock(editor, position, "remove")}
      >
        <Trash size={16} />
      </button>
    </div>
  );
}

function CourseBlockView({ node, editor, getPos, updateAttributes, selected }: ReactNodeViewProps) {
  const context = useContext(ContentContext);
  const [editing, setEditing] = useState(false);
  const [focusField, setFocusField] = useState<{ field: string; request: number }>();
  const handledIssue = useRef<number | undefined>(undefined);
  useEffect(() => {
    const issue = context?.mediaIssue;
    if (
      !issue ||
      issue.request === handledIssue.current ||
      context?.disabled ||
      node.type.name !== "courseMedia" ||
      issue.position !== getPos()
    )
      return;
    handledIssue.current = issue.request;
    setFocusField({ field: issue.field, request: issue.request });
    setEditing(true);
  }, [context?.mediaIssue, context?.disabled, getPos, node.type.name]);
  if (!context) return <NodeViewWrapper />;
  const attrs = node.type.name === "courseMedia" ? readCourseMedia(node.attrs) : undefined;
  const id =
    node.type.name === "courseExercise"
      ? String(node.attrs.exerciseId)
      : String(node.attrs.assessmentId);
  const record =
    node.type.name === "courseExercise"
      ? context.exercises.find(item => item.id === id)
      : context.assessments.find(item => item.id === id);
  const label =
    node.type.name === "courseExercise"
      ? "Exercise"
      : record && "kind" in record && record.kind === "test"
        ? "Test"
        : "Quiz";
  const edit = attrs
    ? () => {
        setFocusField(undefined);
        setEditing(true);
      }
    : () =>
        node.type.name === "courseExercise"
          ? context.onEditExercise(id)
          : context.onEditAssessment(id);
  const position = getPos();
  return (
    <NodeViewWrapper
      className={`course-content-block${selected ? " is-selected" : ""}`}
      contentEditable={false}
      data-course-node={node.type.name}
    >
      {typeof position === "number" && !context.disabled && (
        <BlockActions editor={editor} position={position} edit={edit} />
      )}
      {attrs ? (
        <CourseMediaContent
          key={attrs.mediaId}
          attrs={attrs}
          courseId={context.courseId}
          preview
          files={context.files}
          downloadNames={context.downloadNames}
        />
      ) : (
        <div className="course-interaction-block">
          <strong>{label}</strong>
          <span>{record?.title || `Untitled ${label.toLowerCase()}`}</span>
          <button
            type="button"
            className="text-link"
            disabled={context.disabled || !record}
            onClick={edit}
          >
            Edit {label}
          </button>
          {!record && (
            <p role="status">
              This {label.toLowerCase()} is unavailable. Remove this block or insert an existing
              one.
            </p>
          )}
        </div>
      )}
      {attrs?.kind === "image" && !attrs.decorative && !attrs.alt.trim() && (
        <p className="field-error">Add alternative text or mark this image as decorative.</p>
      )}
      {editing && attrs && (
        <MediaProperties
          value={attrs}
          disabled={context.disabled}
          focusField={focusField?.field}
          focusRequest={focusField?.request}
          onApply={value => {
            if (!context.disabled) {
              updateAttributes(value);
              setEditing(false);
            }
          }}
          onClose={() => setEditing(false)}
        />
      )}
    </NodeViewWrapper>
  );
}

function MediaProperties({
  value,
  onApply,
  onClose,
  disabled,
  focusField,
  focusRequest
}: {
  value: CourseMediaAttributes;
  onApply: (value: CourseMediaAttributes) => void;
  onClose: () => void;
  disabled?: boolean;
  focusField?: string;
  focusRequest?: number;
}) {
  const [form, setForm] = useState(value);
  const fields = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (disabled) return;
    const frame = requestAnimationFrame(() => {
      const name = focusField || (value.kind === "image" ? "alt" : "caption");
      const control = fields.current?.querySelector<HTMLInputElement | HTMLSelectElement>(
        `[data-media-field="${name}"]`
      );
      const target = control?.disabled
        ? fields.current?.querySelector<HTMLInputElement>("[data-media-field=decorative]")
        : control;
      target?.focus();
      target?.scrollIntoView({ block: "nearest" });
    });
    return () => cancelAnimationFrame(frame);
  }, [disabled, focusField, focusRequest, value.kind]);
  return (
    <Modal title={value.kind === "image" ? "Image Settings" : "Media Settings"} onClose={onClose}>
      <div ref={fields}>
        {value.kind === "image" && (
          <>
            <Field label="Alternative Text" required={!form.decorative}>
              <input
                data-media-field="alt"
                value={form.alt}
                disabled={disabled || form.decorative}
                maxLength={2000}
                onChange={event => setForm(current => ({ ...current, alt: event.target.value }))}
              />
            </Field>
            <label className="checkbox-row">
              <input
                data-media-field="decorative"
                type="checkbox"
                checked={form.decorative}
                disabled={disabled}
                onChange={event =>
                  setForm(current => ({ ...current, decorative: event.target.checked }))
                }
              />
              This image is decorative
            </label>
            <p className="muted small">
              Describe the information conveyed by the image. Decorative images are skipped by
              screen readers.
            </p>
          </>
        )}
        <Field label="Caption">
          <input
            data-media-field="caption"
            value={form.caption}
            disabled={disabled}
            maxLength={2000}
            onChange={event => setForm(current => ({ ...current, caption: event.target.value }))}
          />
        </Field>
        <Field label="Width">
          <select
            data-media-field="width"
            disabled={disabled}
            value={form.width}
            onChange={event =>
              setForm(current => ({
                ...current,
                width: Number(event.target.value) as CourseMediaAttributes["width"]
              }))
            }
          >
            {[25, 50, 75, 100].map(width => (
              <option key={width} value={width}>
                {width}%
              </option>
            ))}
          </select>
        </Field>
        <Field label="Alignment">
          <select
            data-media-field="alignment"
            disabled={disabled}
            value={form.alignment}
            onChange={event =>
              setForm(current => ({
                ...current,
                alignment: event.target.value as CourseMediaAttributes["alignment"]
              }))
            }
          >
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
          </select>
        </Field>
      </div>
      <div className="actions">
        <button type="button" className="button" disabled={disabled} onClick={() => onApply(form)}>
          Apply
        </button>
        <button type="button" className="button subtle" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Modal>
  );
}

function courseNode(
  name: "courseMedia" | "courseExercise" | "courseAssessment",
  attributes: Record<string, unknown>
) {
  return Node.create({
    name,
    group: "block",
    atom: true,
    draggable: true,
    addAttributes: () =>
      Object.fromEntries(
        Object.entries(attributes).map(([key, value]) => [key, { default: value }])
      ),
    // Course references may only be inserted through the authorized picker or JSON.
    parseHTML: () => [],
    renderHTML: () => ["div", { "data-course-node": name }],
    addNodeView: () => ReactNodeViewRenderer(CourseBlockView, { trackNodeViewPosition: true })
  });
}

export function CourseContentEditor(props: CourseContentEditorProps) {
  const profileId = useContext(AppContext)?.data.session.profileId;
  const storage = useMemo(
    () => courseViewStorage(profileId, props.courseId),
    [profileId, props.courseId]
  );
  const [insertOpen, setInsertOpen] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState<Error>();
  const [readyEditor, setReadyEditor] = useState<Editor | null>(null),
    [mediaIssue, setMediaIssue] = useState<MediaIssueFocus>();
  const issueSerial = useRef(0);
  const focusedIssue = useRef<{ editor: Editor; path: string; request?: number } | undefined>(
    undefined
  );
  const editor = useRef<Editor | null>(null),
    bookmark = useRef<SelectionBookmark | undefined>(undefined),
    alive = useRef(true);
  const detachEditor = useRef<(() => void) | undefined>(undefined);
  const latest = useRef(props);
  latest.current = props;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const extensions = useMemo(
    () => [
      courseNode("courseMedia", courseMediaAttributes("", "image")),
      courseNode("courseExercise", { exerciseId: "" }),
      courseNode("courseAssessment", { assessmentId: "" })
    ],
    []
  );
  const editorReady = useCallback((current: Editor | null) => {
    detachEditor.current?.();
    editor.current = current;
    setReadyEditor(current);
    if (!current) {
      detachEditor.current = undefined;
      return;
    }
    const mapSelection = ({ transaction }: { transaction: Transaction }) => {
      if (bookmark.current) bookmark.current = bookmark.current.map(transaction.mapping);
    };
    current.on("transaction", mapSelection);
    detachEditor.current = () => {
      current.off("transaction", mapSelection);
    };
  }, []);
  useEffect(() => {
    if (!readyEditor || !props.lessonId) return;
    const key = `lesson:${props.lessonId}`,
      raw = storage.read(key);
    if (
      raw &&
      typeof raw === "object" &&
      "from" in raw &&
      "to" in raw &&
      Number.isSafeInteger(raw.from) &&
      Number.isSafeInteger(raw.to)
    ) {
      const end = readyEditor.state.doc.content.size;
      readyEditor.commands.setTextSelection({
        from: Math.max(0, Math.min(Number(raw.from), end)),
        to: Math.max(0, Math.min(Number(raw.to), end))
      });
    }
    const retain = () =>
      storage.write(key, {
        from: readyEditor.state.selection.from,
        to: readyEditor.state.selection.to
      });
    readyEditor.on("selectionUpdate", retain);
    readyEditor.on("update", retain);
    return () => {
      retain();
      readyEditor.off("selectionUpdate", retain);
      readyEditor.off("update", retain);
    };
  }, [readyEditor, props.lessonId, storage]);
  useEffect(() => {
    if (!readyEditor || props.issuePath === undefined || props.disabled) return;
    if (
      focusedIssue.current?.editor === readyEditor &&
      focusedIssue.current.path === props.issuePath &&
      focusedIssue.current.request === props.issueRequest
    )
      return;
    focusedIssue.current = {
      editor: readyEditor,
      path: props.issuePath,
      request: props.issueRequest
    };
    const target = issueNode(readyEditor, props.issuePath),
      transaction = readyEditor.state.tr;
    if (target.node.isAtom && !target.node.isText && target.node.type.name !== "doc")
      transaction.setSelection(NodeSelection.create(transaction.doc, target.position));
    else
      transaction.setSelection(
        TextSelection.near(
          transaction.doc.resolve(
            Math.min(target.position + (target.node.isText ? 0 : 1), transaction.doc.content.size)
          )
        )
      );
    readyEditor.view.dispatch(transaction.scrollIntoView());
    readyEditor.commands.focus();
    if (
      target.node.type.name === "courseMedia" &&
      target.field &&
      ["alt", "decorative", "caption", "width", "alignment"].includes(target.field)
    )
      setMediaIssue({
        position: target.position,
        field: target.field,
        request: ++issueSerial.current
      });
    else setMediaIssue(undefined);
  }, [readyEditor, props.issuePath, props.issueRequest, props.disabled]);
  function openInsert(current: Editor) {
    bookmark.current = current.state.selection.getBookmark();
    setError(undefined);
    setInsertOpen(true);
  }
  function insertNamed(type: string) {
    const current = editor.current;
    if (!current || props.disabled || pending) return;
    bookmark.current = current.state.selection.getBookmark();
    void choose(type);
  }
  function insert(node: JSONContent | JSONContent[]) {
    const current = editor.current;
    if (!current || !alive.current || !current.isEditable) return;
    const selection = bookmark.current?.resolve(current.state.doc) || current.state.selection;
    current
      .chain()
      .focus()
      .command(({ tr }) => {
        tr.setSelection(selection);
        return true;
      })
      .insertContent([...(Array.isArray(node) ? node : [node]), { type: "paragraph" }])
      .run();
    bookmark.current = undefined;
  }
  async function choose(type: string) {
    setInsertOpen(false);
    setError(undefined);
    try {
      if (["image", "video", "audio", "download"].includes(type)) {
        setPending(true);
        const selection = await latest.current.requestMedia(type as CourseMediaKind);
        const mediaIds = typeof selection === "string" ? [selection] : selection || [];
        if (mediaIds.length)
          insert(
            mediaIds.map(mediaId => ({
              type: "courseMedia",
              attrs: courseMediaAttributes(mediaId, type as CourseMediaKind)
            }))
          );
      } else if (type === "exercise")
        insert({
          type: "courseExercise",
          attrs: { exerciseId: latest.current.onCreateExercise() }
        });
      else if (type === "quiz" || type === "test")
        insert({
          type: "courseAssessment",
          attrs: { assessmentId: latest.current.onCreateAssessment(type) }
        });
      else if (type === "heading") insert({ type, attrs: { level: 2 } });
      else insert({ type });
    } catch (cause) {
      if (alive.current)
        setError(
          cause instanceof Error
            ? cause
            : new Error("This content could not be inserted. Try again.")
        );
    } finally {
      if (alive.current) setPending(false);
    }
  }
  return (
    <ContentContext.Provider value={{ ...props, mediaIssue }}>
      <div
        className="course-content-editor lesson-writing-editor"
        data-empty={
          props.value.content?.every(node => node.type === "paragraph" && !node.content?.length) ||
          undefined
        }
      >
        <FoundryDocumentEditor
          compact
          value={props.value}
          onChange={value => props.onChange(value as CourseDocument)}
          label={props.label || "Lesson Content"}
          required
          error={props.error}
          disabled={props.disabled}
          id={props.id}
          extensions={extensions}
          onEditor={editorReady}
          header={
            <div className="lesson-insert-bar" role="group" aria-label="Insert lesson content">
              <span>Insert</span>
              {[
                ["image", "Image"],
                ["video", "Video"],
                ["audio", "Audio"],
                ["codeBlock", "Code Block"],
                ["download", "Download"],
                ["quiz", "Quiz"],
                ["exercise", "Practical Exercise"]
              ].map(([type, label]) => (
                <button
                  key={type}
                  type="button"
                  disabled={!readyEditor || props.disabled || pending}
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => insertNamed(type)}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                disabled={!readyEditor || props.disabled || pending}
                onMouseDown={event => event.preventDefault()}
                onClick={() => readyEditor && openInsert(readyEditor)}
                aria-haspopup="dialog"
                aria-expanded={insertOpen}
              >
                More
                <Plus size={14} />
              </button>
            </div>
          }
          toolbar={current => {
            const selection = current.state.selection,
              position = selection.$from.depth ? selection.$from.before(1) : selection.from;
            return !props.disabled && !current.state.doc.nodeAt(position)?.isAtom ? (
              <details className="lesson-current-block">
                <summary>Block Actions</summary>
                <BlockActions editor={current} position={position} />
              </details>
            ) : null;
          }}
        />
        {pending && (
          <p className="muted" role="status">
            Choose a file to insert.
          </p>
        )}
        <ErrorBox error={error} />
        {insertOpen && (
          <Modal title="Insert Content" onClose={() => setInsertOpen(false)}>
            <div className="course-insert-options">
              {[
                ["paragraph", "Text"],
                ["heading", "Heading"],
                ["test", "Test (Optional)"],
                ["horizontalRule", "Divider"]
              ].map(([type, label]) => (
                <button
                  type="button"
                  className="button subtle"
                  key={type}
                  onClick={() => void choose(type)}
                >
                  {label}
                </button>
              ))}
            </div>
            {(props.exercises.length > 0 || props.assessments.length > 0) && (
              <Field label="Insert Existing Activity">
                <select
                  value=""
                  onChange={event => {
                    const [type, id] = event.target.value.split(":");
                    if (id) {
                      setInsertOpen(false);
                      insert(
                        type === "exercise"
                          ? { type: "courseExercise", attrs: { exerciseId: id } }
                          : { type: "courseAssessment", attrs: { assessmentId: id } }
                      );
                    }
                  }}
                >
                  <option value="">Choose an activity</option>
                  {props.exercises.map(item => (
                    <option key={item.id} value={`exercise:${item.id}`}>
                      Exercise: {item.title || "Untitled"}
                    </option>
                  ))}
                  {props.assessments.map(item => (
                    <option key={item.id} value={`assessment:${item.id}`}>
                      {item.kind === "test" ? "Test" : "Quiz"}: {item.title || "Untitled"}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </Modal>
        )}
      </div>
    </ContentContext.Provider>
  );
}
