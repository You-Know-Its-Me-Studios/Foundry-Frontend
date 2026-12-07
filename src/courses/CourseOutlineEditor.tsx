import {
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from "react";
import {
  Plus,
  DotsThree,
  FolderSimple,
  Exam,
  CaretDown,
  MagnifyingGlass,
  ArrowUp,
  ArrowDown
} from "@/components/icons";
import { Field, Modal } from "../components/ui";
import {
  LESSON_KINDS,
  LESSON_KIND_LABELS,
  lessonKind,
  type CourseData,
  type LessonKind
} from "../domain/courses";
import { AppContext } from "../app/state";
import { courseViewStorage } from "./courseEditorPosition";
import {
  addLesson,
  duplicateOutlineEntry,
  insertOutline,
  moveOutline,
  moveSelectedOutline,
  moveToSection,
  orderedCourse,
  outlineEntries,
  renameOutlineEntry,
  removeOutlineEntry,
  selectedOutlineEntries,
  setLessonKind,
  type OutlineEntry
} from "./courseOutline";
import { readFoundryText } from "../components/foundry-rich-text-format";
import { LessonKindIcon } from "./LessonKindIcon";
import "./course-lesson-editor.css";

type Change = (update: (data: CourseData) => CourseData) => void;
type Select = (kind: "lesson" | "assessment", id: string) => void;
const kindNouns: Record<LessonKind, [string, string]> = {
  lesson: ["lesson", "lessons"],
  lab: ["lab", "labs"],
  exercise: ["exercise", "exercises"],
  exam: ["exam", "exams"],
  capstone: ["capstone", "capstones"],
  reference: ["reference", "references"]
};
/** "4 lessons", "3 lessons · 1 exam", or "6 items" once three or more types are mixed. */
function outlineCount(data: CourseData) {
  const counts = LESSON_KINDS.map(
    kind => [kind, data.lessons.filter(item => lessonKind(item) === kind).length] as const
  ).filter(([, count]) => count > 0);
  if (counts.length > 2) return `${data.lessons.length} items`;
  return (
    counts.map(([kind, count]) => `${count} ${kindNouns[kind][count === 1 ? 0 : 1]}`).join(" · ") ||
    "0 lessons"
  );
}
const entryLabel = (item: OutlineEntry) =>
  item.title ||
  (item.kind === "section"
    ? "Untitled section"
    : item.kind === "lesson"
      ? "Untitled lesson"
      : "Untitled assessment");

function OutlineMenu({
  label,
  children,
  text = false
}: {
  label: string;
  children: ReactNode;
  text?: boolean;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: Event) => {
      if (ref.current && !ref.current.contains(event.target as Node)) ref.current.open = false;
    };
    const resize = () => {
      if (ref.current) ref.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("scroll", close, true);
    window.addEventListener("resize", resize);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", resize);
    };
  }, []);
  return (
    <details
      ref={ref}
      className={`lesson-outline-menu${text ? " lesson-outline-menu-labelled" : ""}`}
      onToggle={event => {
        if (!event.currentTarget.open) {
          // Its submenus start collapsed the next time it opens.
          for (const submenu of event.currentTarget.querySelectorAll<HTMLDetailsElement>(
            "details[open]"
          ))
            submenu.open = false;
          return;
        }
        const menu = event.currentTarget.querySelector<HTMLDivElement>(":scope > div"),
          trigger = event.currentTarget.querySelector("summary");
        if (!menu || !trigger) return;
        const anchor = trigger.getBoundingClientRect(),
          box = menu.getBoundingClientRect();
        menu.style.left = `${Math.max(12, Math.min(window.innerWidth - box.width - 12, anchor.right - box.width))}px`;
        menu.style.top = `${Math.max(12, anchor.bottom + box.height + 8 <= window.innerHeight ? anchor.bottom + 4 : anchor.top - box.height - 4)}px`;
      }}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node))
          event.currentTarget.open = false;
      }}
      onKeyDown={event => {
        if (event.key === "Escape" && ref.current?.open) {
          event.stopPropagation();
          ref.current.open = false;
          ref.current.querySelector("summary")?.focus();
        }
      }}
    >
      <summary aria-label={label}>
        {text && <span>{label}</span>}
        <DotsThree size={18} aria-hidden="true" />
      </summary>
      <div
        onClick={event => {
          if ((event.target as HTMLElement).closest("button") && ref.current)
            ref.current.open = false;
        }}
      >
        {children}
      </div>
    </details>
  );
}
/** A list inside an outline menu. Opening it can make the menu taller, so the menu is moved back
 * inside the window when it would now run past the bottom edge. */
function OutlineSubmenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details
      className="lesson-outline-submenu"
      onToggle={event => {
        const menu = event.currentTarget.closest<HTMLElement>(".lesson-outline-menu > div");
        if (!menu || !event.currentTarget.open) return;
        const box = menu.getBoundingClientRect();
        if (box.bottom > window.innerHeight - 12)
          menu.style.top = `${Math.max(12, window.innerHeight - box.height - 12)}px`;
      }}
    >
      <summary>
        {label}
        <CaretDown size={13} aria-hidden="true" />
      </summary>
      <div role="group" aria-label={label}>
        {children}
      </div>
    </details>
  );
}
function InlineName({
  item,
  done,
  change,
  disabled
}: {
  item: OutlineEntry;
  done: () => void;
  change: Change;
  disabled: boolean;
}) {
  const [value, setValue] = useState(item.title),
    finished = useRef(false);
  const commit = () => {
    if (finished.current) return;
    finished.current = true;
    change(current => renameOutlineEntry(current, item.id, value));
    done();
  };
  return (
    <input
      className="lesson-outline-name"
      aria-label={`Rename ${item.kind}`}
      autoFocus
      value={value}
      maxLength={200}
      disabled={disabled}
      onFocus={event => event.target.select()}
      onChange={event => setValue(event.target.value)}
      onBlur={commit}
      onKeyDown={event => {
        if (event.key === "Enter") {
          event.preventDefault();
          commit();
        }
        if (event.key === "Escape") {
          event.preventDefault();
          finished.current = true;
          done();
        }
      }}
    />
  );
}
function EntryActions({
  data,
  item,
  change,
  select,
  disabled,
  rename,
  created,
  labelled = false,
  addAfter,
  addInside,
  moved
}: {
  data: CourseData;
  item: OutlineEntry;
  change: Change;
  select: Select;
  disabled: boolean;
  rename: () => void;
  created?: (item: OutlineEntry, id: string) => void;
  labelled?: boolean;
  addAfter?: () => void;
  /** Sections only: add a new item inside this section. */
  addInside?: () => void;
  moved?: (sectionId?: string) => void;
}) {
  const [removing, setRemoving] = useState(false);
  const entries = outlineEntries(data),
    siblings = entries.filter(value => value.sectionId === item.sectionId),
    index = siblings.findIndex(value => value.id === item.id),
    contents = item.kind === "section" ? entries.filter(value => value.sectionId === item.id) : [];
  const move = (sectionId?: string) => {
    change(current => moveToSection(current, item.id, sectionId));
    moved?.(sectionId);
  };
  function duplicate() {
    const id = crypto.randomUUID();
    change(current => duplicateOutlineEntry(current, item, id).data);
    if (item.kind !== "section") select(item.kind, id);
    created?.(item, id);
  }
  return (
    <>
      <OutlineMenu
        label={labelled ? "Lesson Actions" : `Actions for ${entryLabel(item)}`}
        text={labelled}
      >
        <button type="button" disabled={disabled} onClick={rename}>
          Rename
        </button>
        {addAfter && (
          <button type="button" disabled={disabled} onClick={addAfter}>
            Add Lesson After
          </button>
        )}
        {addInside && (
          <button type="button" disabled={disabled} onClick={addInside}>
            Add Item to Section
          </button>
        )}
        <button type="button" disabled={disabled} onClick={duplicate}>
          Duplicate{" "}
          {item.kind === "section" ? "Section" : item.kind === "lesson" ? "Lesson" : "Assessment"}
        </button>
        <button
          type="button"
          disabled={disabled || index <= 0}
          onClick={() => change(current => moveOutline(current, item.id, -1))}
        >
          Move Up
        </button>
        <button
          type="button"
          disabled={disabled || index < 0 || index === siblings.length - 1}
          onClick={() => change(current => moveOutline(current, item.id, 1))}
        >
          Move Down
        </button>
        {item.kind === "lesson" && (
          <OutlineSubmenu label="Change Type">
            {LESSON_KINDS.map(kind => (
              <button
                key={kind}
                type="button"
                className="lesson-outline-kind-option"
                disabled={disabled || item.lessonKind === kind}
                aria-current={item.lessonKind === kind || undefined}
                onClick={() => change(current => setLessonKind(current, item.id, kind))}
              >
                <LessonKindIcon kind={kind} size={15} />
                {LESSON_KIND_LABELS[kind]}
              </button>
            ))}
          </OutlineSubmenu>
        )}
        {item.kind !== "section" && (
          <OutlineSubmenu label="Move to Section">
            <button
              type="button"
              disabled={disabled || !item.sectionId}
              aria-current={!item.sectionId || undefined}
              onClick={() => move(undefined)}
            >
              No Section (Ungrouped)
            </button>
            {data.sections.map(section => (
              <button
                key={section.id}
                type="button"
                disabled={disabled || item.sectionId === section.id}
                aria-current={item.sectionId === section.id || undefined}
                onClick={() => move(section.id)}
              >
                {section.title || "Untitled section"}
              </button>
            ))}
          </OutlineSubmenu>
        )}
        <button
          type="button"
          className="danger-text"
          disabled={disabled}
          onClick={() => setRemoving(true)}
        >
          {item.kind === "section"
            ? "Remove Section"
            : `Delete ${item.kind === "lesson" ? "Lesson" : "Assessment"}`}
        </button>
      </OutlineMenu>
      {removing && (
        <Modal
          title={
            item.kind === "section"
              ? "Remove Section"
              : `Delete ${item.kind === "lesson" ? "Lesson" : "Assessment"}`
          }
          onClose={() => setRemoving(false)}
        >
          {item.kind === "section" ? (
            <p>
              Remove the section “{entryLabel(item)}”?{" "}
              {contents.length === 1
                ? "Its item will stay in the course as ungrouped."
                : contents.length
                  ? `Its ${contents.length} items will stay in the course as ungrouped.`
                  : "It has no items."}
            </p>
          ) : (
            <p>
              Delete “{entryLabel(item)}” from this draft? Published versions and shared files
              remain unchanged.
            </p>
          )}
          <div className="actions">
            <button
              type="button"
              className="button subtle"
              autoFocus
              onClick={() => setRemoving(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button danger"
              disabled={disabled}
              onClick={() => {
                // A section is removed on its own; its items move outside sections.
                change(current => removeOutlineEntry(current, item));
                setRemoving(false);
              }}
            >
              {item.kind === "section" ? "Remove Section" : "Delete"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
export function CourseLessonActions({
  data,
  lessonId,
  change,
  selectLesson,
  rename,
  disabled = false
}: {
  data: CourseData;
  lessonId: string;
  change: Change;
  selectLesson?: (id: string) => void;
  rename: () => void;
  disabled?: boolean;
}) {
  const lesson = data.lessons.find(item => item.id === lessonId);
  return lesson ? (
    <EntryActions
      data={data}
      item={{ ...lesson, kind: "lesson", lessonKind: lessonKind(lesson) }}
      change={change}
      select={(_, id) => selectLesson?.(id)}
      disabled={disabled}
      rename={rename}
      labelled
    />
  ) : null;
}

export function CourseOutlineEditor({
  courseId,
  data,
  change,
  selected,
  select,
  disabled = false
}: {
  courseId?: string;
  data: CourseData;
  change: Change;
  selected?: string;
  select: Select;
  disabled?: boolean;
}) {
  const appCtx = useContext(AppContext);
  const profileId = appCtx?.data.session.profileId;
  const storage = useMemo(() => courseViewStorage(profileId, courseId), [profileId, courseId]);
  const [position] = useState(() => {
    const raw = storage.read("outline");
    return raw && typeof raw === "object"
      ? (raw as { expanded?: unknown; search?: unknown; scrollTop?: unknown })
      : {};
  });
  const entries = outlineEntries(data),
    [expanded, setExpanded] = useState<string[]>(() =>
      Array.isArray(position.expanded)
        ? position.expanded.filter((id): id is string => typeof id === "string")
        : data.sections.map(item => item.id)
    );
  const [renaming, setRenaming] = useState<string>(),
    [search, setSearch] = useState(() =>
      typeof position.search === "string" ? position.search.slice(0, 200) : ""
    ),
    [selecting, setSelecting] = useState(false),
    [chosen, setChosen] = useState<string[]>([]);
  const list = useRef<HTMLUListElement>(null);
  const [bulk, setBulk] = useState<"move" | "delete">(),
    [destination, setDestination] = useState("");
  const searchId = useId(),
    query = search.trim().toLocaleLowerCase(),
    selectedItems = selectedOutlineEntries(data, chosen),
    usefulTools = entries.length >= 8 || selecting || !!search;
  const selectedSection = entries.find(value => value.id === selected)?.sectionId;
  useEffect(() => {
    if (selectedSection)
      setExpanded(current =>
        current.includes(selectedSection) ? current : [...current, selectedSection]
      );
  }, [selected, selectedSection]);
  useLayoutEffect(() => {
    if (
      list.current &&
      typeof position.scrollTop === "number" &&
      Number.isFinite(position.scrollTop)
    )
      list.current.scrollTop = Math.max(0, position.scrollTop);
  }, [position]);
  useEffect(() => {
    storage.write("outline", { expanded, search, scrollTop: list.current?.scrollTop || 0 });
  }, [storage, expanded, search]);
  function createLesson(sectionId?: string, afterId?: string) {
    const id = crypto.randomUUID();
    change(current => addLesson(current, sectionId, afterId, id).data);
    if (sectionId) setExpanded(current => [...new Set([...current, sectionId])]);
    select("lesson", id);
  }
  function createSection() {
    const id = crypto.randomUUID();
    change(current =>
      insertOutline({ ...current, sections: [...current.sections, { id, title: "" }] }, id)
    );
    setExpanded(current => [...current, id]);
    setRenaming(id);
  }
  function importMarkdownOutline(rawMarkdown: string) {
    const normalized = rawMarkdown.replace(/\r\n?/g, "\n").replace(/^---\n[\s\S]*?\n---\n?/, "").trim();
    if (!normalized) return;
    const lines = normalized.split("\n");
    const newSections: { id: string; title: string }[] = [];
    const newLessons: CourseData["lessons"] = [];
    const addedOrder: string[] = [];
    const hasH2 = lines.some(line => /^##\s+\S/.test(line));
    let currentSectionId: string | undefined;
    let currentLessonTitle: string | null = null;
    let currentLessonLines: string[] = [];
    const flushLesson = () => {
      const cleanBody = currentLessonLines.join("\n").trim();
      if (!currentLessonTitle && !cleanBody) return;
      const lessonId = crypto.randomUUID();
      const doc = readFoundryText(cleanBody, { keepBlankLines: false }).document;
      newLessons.push({
        id: lessonId,
        ...(currentSectionId ? { sectionId: currentSectionId } : {}),
        kind: "lesson",
        title: (currentLessonTitle || "Imported Lesson").slice(0, 200),
        body: { type: "doc", content: doc.content || [{ type: "paragraph", content: [] }] }
      });
      addedOrder.push(lessonId);
      currentLessonTitle = null;
      currentLessonLines = [];
    };
    for (const line of lines) {
      const h1 = /^#\s+(.+)$/.exec(line);
      const h2 = /^##\s+(.+)$/.exec(line);
      if (h1 && hasH2) {
        flushLesson();
        const secId = crypto.randomUUID();
        newSections.push({ id: secId, title: h1[1].trim().slice(0, 200) });
        addedOrder.push(secId);
        currentSectionId = secId;
      } else if ((h2 && hasH2) || (h1 && !hasH2)) {
        flushLesson();
        currentLessonTitle = (h2 ? h2[1] : h1![1]).trim();
      } else {
        currentLessonLines.push(line);
      }
    }
    flushLesson();
    if (!newLessons.length && !newSections.length) return;
    change(current =>
      orderedCourse(
        {
          ...current,
          sections: [...current.sections, ...newSections],
          lessons: [...current.lessons, ...newLessons]
        },
        [...(current.outlineOrder || []), ...addedOrder]
      )
    );
    if (newSections.length) {
      setExpanded(current => [...new Set([...current, ...newSections.map(s => s.id)])]);
    }
    if (newLessons[0]) select("lesson", newLessons[0].id);
    appCtx?.toast(`Imported ${newLessons.length} lesson(s) from Markdown.`);
  }
  function createTest(sectionId?: string) {
    const id = crypto.randomUUID();
    change(current =>
      insertOutline(
        {
          ...current,
          assessments: [
            ...current.assessments,
            { id, title: "", kind: "test", questions: [], requiredForCompletion: false, sectionId }
          ]
        },
        id,
        sectionId
      )
    );
    select("assessment", id);
  }
  const matches = (item?: OutlineEntry) =>
    !query || (!!item && entryLabel(item).toLocaleLowerCase().includes(query));
  const roots = entries.filter(
    item =>
      !item.sectionId &&
      (matches(item) ||
        (item.kind === "section" &&
          entries.some(child => child.sectionId === item.id && matches(child))))
  );
  const visible = entries.filter(
    item =>
      matches(item) ||
      (!!item.sectionId && matches(entries.find(section => section.id === item.sectionId)))
  );
  function toggle(id: string) {
    setChosen(current =>
      current.includes(id) ? current.filter(value => value !== id) : [...current, id]
    );
  }
  function duplicateSelected() {
    const copies = selectedItems.map(item => ({ item, id: crypto.randomUUID() }));
    change(current =>
      copies.reduce((next, copy) => duplicateOutlineEntry(next, copy.item, copy.id).data, current)
    );
    setExpanded(current => [
      ...current,
      ...copies.filter(copy => copy.item.kind === "section").map(copy => copy.id)
    ]);
    setChosen(copies.map(copy => copy.id));
  }
  const actions = (item: OutlineEntry) => (
    <EntryActions
      data={data}
      item={item}
      change={change}
      select={select}
      disabled={disabled}
      rename={() => setRenaming(item.id)}
      created={(source, id) => {
        if (source.kind === "section") setExpanded(current => [...current, id]);
      }}
      addAfter={item.kind === "lesson" ? () => createLesson(item.sectionId, item.id) : undefined}
      addInside={item.kind === "section" ? () => createLesson(item.id) : undefined}
      moved={sectionId => {
        if (sectionId) setExpanded(current => [...new Set([...current, sectionId])]);
      }}
    />
  );
  const selection = (item: OutlineEntry) =>
    selecting && (
      <input
        className="lesson-outline-check"
        type="checkbox"
        aria-label={`Select ${entryLabel(item)}`}
        checked={chosen.includes(item.id) || (!!item.sectionId && chosen.includes(item.sectionId))}
        disabled={disabled || (!!item.sectionId && chosen.includes(item.sectionId))}
        onChange={() => toggle(item.id)}
      />
    );
  const row = (item: OutlineEntry) => (
    <li key={item.id} className="lesson-outline-row">
      {selection(item)}
      {renaming === item.id ? (
        <InlineName
          key={item.id}
          item={item}
          change={change}
          disabled={disabled}
          done={() => setRenaming(undefined)}
        />
      ) : (
        <button
          type="button"
          className="lesson-outline-link"
          aria-current={selected === item.id ? "page" : undefined}
          onClick={() => select(item.kind as "lesson" | "assessment", item.id)}
          onDoubleClick={() => setRenaming(item.id)}
        >
          {item.kind === "lesson" ? (
            <LessonKindIcon kind={item.lessonKind || "lesson"} />
          ) : (
            <Exam size={16} aria-hidden="true" />
          )}
          <span>{entryLabel(item)}</span>
          {item.lessonKind && item.lessonKind !== "lesson" && (
            <small className="lesson-outline-kind">{LESSON_KIND_LABELS[item.lessonKind]}</small>
          )}
        </button>
      )}
      {actions(item)}
    </li>
  );
  if (!entries.length) return null;
  return (
    <section className="lesson-outline" aria-label="Course outline">
      <header className="lesson-outline-heading">
        <h2>Outline</h2>
        <span>{outlineCount(data)}</span>
        <OutlineMenu label="Add to course outline">
          <button type="button" disabled={disabled} onClick={() => createLesson()}>
            Add Lesson
          </button>
          <button type="button" disabled={disabled} onClick={createSection}>
            Add Section
          </button>
          <button type="button" disabled={disabled} onClick={() => createTest()}>
            Add Test (Optional)
          </button>
        </OutlineMenu>
      </header>
      {usefulTools && (
        <div className="lesson-outline-tools">
          <label className="lesson-outline-search" htmlFor={searchId}>
            <MagnifyingGlass size={15} aria-hidden="true" />
            <input
              id={searchId}
              type="search"
              placeholder="Find a lesson or section"
              aria-label="Search course outline"
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="text-link"
            onClick={() => {
              setSelecting(value => !value);
              setChosen([]);
            }}
          >
            {selecting ? "Done Selecting" : "Select"}
          </button>
        </div>
      )}
      {selecting && (
        <div className="lesson-outline-bulk">
          <label className="checkbox-row">
            <input
              type="checkbox"
              disabled={disabled || !visible.length}
              checked={
                visible.length > 0 &&
                visible.every(
                  item =>
                    chosen.includes(item.id) ||
                    (!!item.sectionId && chosen.includes(item.sectionId))
                )
              }
              onChange={event =>
                setChosen(event.target.checked ? visible.map(item => item.id) : [])
              }
            />
            Select visible items
          </label>
          {selectedItems.length > 0 && (
            <>
              <p role="status">{selectedItems.length} selected</p>
              <div className="lesson-outline-bulk-actions">
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Move selected items up"
                  disabled={disabled}
                  onClick={() => change(current => moveSelectedOutline(current, chosen, -1))}
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Move selected items down"
                  disabled={disabled}
                  onClick={() => change(current => moveSelectedOutline(current, chosen, 1))}
                >
                  <ArrowDown size={16} />
                </button>
                <OutlineMenu label="Selected item actions">
                  {selectedItems.every(item => item.kind !== "section") && (
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        setDestination("");
                        setBulk("move");
                      }}
                    >
                      Move to Section
                    </button>
                  )}
                  <button type="button" disabled={disabled} onClick={duplicateSelected}>
                    Duplicate Selected
                  </button>
                  <button
                    type="button"
                    className="danger-text"
                    disabled={disabled}
                    onClick={() => setBulk("delete")}
                  >
                    Delete Selected
                  </button>
                </OutlineMenu>
              </div>
            </>
          )}
        </div>
      )}
      <ul
        ref={list}
        className="lesson-outline-list"
        onScroll={event =>
          storage.write("outline", { expanded, search, scrollTop: event.currentTarget.scrollTop })
        }
      >
        {roots.map(item =>
          item.kind !== "section" ? (
            row(item)
          ) : (
            <li key={item.id} className="lesson-outline-section">
              <div className="lesson-outline-section-heading">
                {selection(item)}
                <button
                  type="button"
                  className="lesson-outline-collapse"
                  aria-label={`${expanded.includes(item.id) ? "Collapse" : "Expand"} ${entryLabel(item)}`}
                  aria-expanded={!!query || expanded.includes(item.id)}
                  aria-controls={`outline-${item.id}`}
                  onClick={() =>
                    setExpanded(current =>
                      current.includes(item.id)
                        ? current.filter(id => id !== item.id)
                        : [...current, item.id]
                    )
                  }
                >
                  <CaretDown size={15} data-expanded={!!query || expanded.includes(item.id)} />
                </button>
                {renaming === item.id ? (
                  <InlineName
                    key={item.id}
                    item={item}
                    change={change}
                    disabled={disabled}
                    done={() => setRenaming(undefined)}
                  />
                ) : (
                  <button
                    type="button"
                    className="lesson-outline-section-name"
                    onClick={() => setRenaming(item.id)}
                  >
                    <FolderSimple size={15} aria-hidden="true" />
                    <span>{entryLabel(item)}</span>
                  </button>
                )}
                {actions(item)}
              </div>
              {(query || expanded.includes(item.id)) && (
                <div id={`outline-${item.id}`} className="lesson-outline-children">
                  <ul>
                    {entries
                      .filter(
                        child => child.sectionId === item.id && (matches(item) || matches(child))
                      )
                      .map(row)}
                  </ul>
                  <button
                    type="button"
                    className="lesson-outline-context-add"
                    disabled={disabled}
                    onClick={() => createLesson(item.id)}
                  >
                    <Plus size={14} />
                    Add Lesson
                  </button>
                </div>
              )}
            </li>
          )
        )}
      </ul>
      {!roots.length && (
        <p className="lesson-outline-no-matches">No matching lessons or sections.</p>
      )}
      <div className="lesson-outline-add-row">
        <button
          type="button"
          className="lesson-outline-add"
          disabled={disabled}
          onClick={() => createLesson()}
        >
          <Plus size={16} />
          Add Lesson
        </button>
        <button
          type="button"
          className="lesson-outline-add"
          disabled={disabled}
          onClick={createSection}
        >
          <Plus size={16} />
          Add Section
        </button>
        <label
          className="lesson-outline-add"
          style={{ cursor: disabled ? "not-allowed" : "pointer" }}
          title="Import # Sections and ## Lessons from a .md file"
        >
          <Plus size={16} />
          Import .md
          <input
            type="file"
            accept=".md,.markdown,text/markdown,text/plain"
            hidden
            disabled={disabled}
            onChange={event => {
              const file = event.target.files?.[0];
              event.currentTarget.value = "";
              if (!file) return;
              void file.text().then(importMarkdownOutline);
            }}
          />
        </label>
      </div>
      {bulk === "move" && (
        <Modal title="Move Selected Content" onClose={() => setBulk(undefined)}>
          <Field label="Section">
            <select value={destination} onChange={event => setDestination(event.target.value)}>
              <option value="">No Section (Ungrouped)</option>
              {data.sections.map(item => (
                <option key={item.id} value={item.id}>
                  {item.title || "Untitled section"}
                </option>
              ))}
            </select>
          </Field>
          <div className="actions">
            <button
              type="button"
              className="button"
              disabled={disabled}
              onClick={() => {
                change(current =>
                  selectedOutlineEntries(current, chosen).reduce(
                    (next, item) => moveToSection(next, item.id, destination || undefined),
                    current
                  )
                );
                if (destination) setExpanded(current => [...current, destination]);
                setBulk(undefined);
              }}
            >
              Move
            </button>
            <button type="button" className="button subtle" onClick={() => setBulk(undefined)}>
              Cancel
            </button>
          </div>
        </Modal>
      )}
      {bulk === "delete" && (
        <Modal title="Delete Selected Content" onClose={() => setBulk(undefined)}>
          <p>
            Delete {selectedItems.length} selected {selectedItems.length === 1 ? "item" : "items"}{" "}
            from this draft? Published versions and shared files remain unchanged.
          </p>
          {selectedItems.some(item => item.kind === "section") && (
            <p>
              Only the section headers will be removed. Their lessons and assessments will stay in
              the course as ungrouped.
            </p>
          )}
          <div className="actions">
            <button
              type="button"
              className="button subtle"
              autoFocus
              onClick={() => setBulk(undefined)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button danger"
              disabled={disabled}
              onClick={() => {
                change(current =>
                  selectedOutlineEntries(current, chosen).reduce(
                    (next, item) => removeOutlineEntry(next, item),
                    current
                  )
                );
                setChosen([]);
                setBulk(undefined);
              }}
            >
              Delete Selected
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
