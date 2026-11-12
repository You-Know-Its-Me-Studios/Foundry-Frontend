import { useRef } from "react";
import { ArrowDown, ArrowUp, Plus, Trash } from "@phosphor-icons/react";
import { FoundryRichTextEditor } from "../components/FoundryRichTextEditor";
import { uploadBatchPosition } from "../components/ListingImages";
import { Field } from "../components/ui";
import { UploadField } from "../components/ui/upload-field";
import { label } from "../components/ExpansionUI";
import { isDemoMode } from "../services/api";
type EditorEntry = { id?: string; [field: string]: string | number | boolean | undefined };
export function ArrayEditor({
  type,
  value,
  onChange,
  errors = {},
  disabled = false
}: {
  type: string;
  value: EditorEntry[];
  onChange: (v: EditorEntry[]) => void;
  errors?: Record<string, string>;
  disabled?: boolean;
}) {
  const definition: Record<
    string,
    { key: string; title: string; options?: string[]; type?: string }[]
  > = {
    questions: [
      { key: "question", title: "Question", type: "area" },
      { key: "rationale", title: "Why It Matters", type: "area" },
      { key: "evidence", title: "Evidence to Request", type: "area" },
      { key: "strongAnswer", title: "Strong Answer Indicators", type: "area" },
      { key: "followUp", title: "Follow-Up Questions", type: "area" },
      {
        key: "qualification",
        title: "Qualification",
        options: ["required", "preferred"]
      }
    ],
    rubric: [
      { key: "label", title: "Criterion" },
      { key: "weight", title: "Weight", type: "number" },
      { key: "guidance", title: "Evaluation Guidance", type: "area" }
    ],
    files: [
      { key: "version", title: "Version" },
      { key: "notes", title: "Release Notes", type: "area" }
    ],
    requirements: [
      { key: "name", title: "Requirement" },
      {
        key: "kind",
        title: "Type",
        options: ["tool", "subscription", "hardware", "access"]
      },
      { key: "provided", title: "Access Provided", type: "boolean" },
      {
        key: "costPayer",
        title: "Usage Costs Paid By",
        options: ["owner", "contributor", "none"]
      },
      { key: "details", title: "Details", type: "area" }
    ]
  };
  const current = useRef(value);
  current.current = value;
  const change = useRef(onChange);
  change.current = onChange;
  const batches = useRef(new Map<string, Map<number, string>>());
  const activeBatches = useRef(new Map<string, string>());
  const localIds = useRef(new WeakMap<object, string>());
  const entryKey = (entry: { id?: string }) => {
    if (entry.id) return entry.id;
    let key = localIds.current.get(entry);
    if (!key) {
      key = crypto.randomUUID();
      localIds.current.set(entry, key);
    }
    return key;
  };
  const commit = (next: EditorEntry[]) => {
    current.current = next;
    change.current(next);
  };
  const update = (id: string | number, patch: object) =>
    commit(
      current.current.map((v, index) => {
        if ((v.id ?? index) !== id && entryKey(v) !== id) return v;
        const next = { ...v, ...patch };
        if (!next.id) localIds.current.set(next, entryKey(v));
        return next;
      })
    );
  const attach = (
    anchorId: string,
    mediaId: string,
    name: string,
    index = 0,
    batchId: string = crypto.randomUUID()
  ) => {
    const key = `${anchorId}:${batchId}`,
      batch = batches.current.get(key) || new Map<number, string>();
    if (batch.has(index)) return;
    const anchor = current.current.find(v => entryKey(v) === anchorId);
    if (!anchor)
      throw new Error(
        "This file-version entry was removed. Your uploaded file remains in My Files."
      );
    if (
      !index &&
      (!activeBatches.current.has(anchorId) || activeBatches.current.get(anchorId) === batchId)
    ) {
      batch.set(0, anchorId);
      batches.current.set(key, batch);
      update(anchorId, {
        mediaId,
        notes: anchor.notes || name,
        createdAt: new Date().toISOString()
      });
      return;
    }
    if (current.current.length >= 30)
      throw new Error(
        "This resource already has 30 file versions. Remove an entry before adding another. Your upload remains in My Files."
      );
    const entry = {
      id: crypto.randomUUID(),
      mediaId,
      notes: name,
      version: "",
      createdAt: new Date().toISOString()
    };
    const peers = new Map(batch);
    if (index && !peers.has(0)) peers.set(0, anchorId);
    const next = [...current.current];
    next.splice(
      uploadBatchPosition(
        next.map(v => entryKey(v)),
        peers,
        index
      ),
      0,
      entry
    );
    batch.set(index, entry.id);
    batches.current.set(key, batch);
    commit(next);
  };
  const add = () =>
    commit([
      ...current.current,
      {
        id: crypto.randomUUID(),
        ...(type === "questions"
          ? { qualification: "required" }
          : type === "rubric"
            ? { weight: 1 }
            : type === "requirements"
              ? { kind: "tool", provided: false, costPayer: "none" }
              : {})
      }
    ]);
  return (
    <div className="array-editor">
      {value.map((item, i) => (
        <details
          key={entryKey(item)}
          className={`editor-record${Object.keys(errors).some(path => path.startsWith(`${type}.${i}.`)) ? " editor-record-invalid" : ""}`}
          data-resource-field={`${type}.${i}`}
          open={
            value.length < 3 || Object.keys(errors).some(path => path.startsWith(`${type}.${i}.`))
          }
        >
          <summary>
            {item.question ||
              item.label ||
              item.name ||
              item.version ||
              (!isDemoMode
                ? (
                    {
                      questions: "New Question",
                      rubric: "New Criterion",
                      files: "New File Version",
                      requirements: "New Requirement"
                    } as Record<string, string>
                  )[type]
                : "New Entry")}
          </summary>
          <div className="actions end">
            <button
              type="button"
              className="icon-button"
              aria-label={`Move Entry ${i + 1} Up`}
              disabled={!i}
              onClick={() => {
                const n = [...current.current];
                [n[i - 1], n[i]] = [n[i], n[i - 1]];
                commit(n);
              }}
            >
              <ArrowUp size={17} />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label={`Move Entry ${i + 1} Down`}
              disabled={i === value.length - 1}
              onClick={() => {
                const n = [...current.current];
                [n[i + 1], n[i]] = [n[i], n[i + 1]];
                commit(n);
              }}
            >
              <ArrowDown size={17} />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label={`Remove Entry ${i + 1}`}
              onClick={() =>
                commit(current.current.filter((v, index) => (v.id ?? index) !== (item.id ?? i)))
              }
            >
              <Trash size={17} />
            </button>
          </div>
          {definition[type]?.map(f => (
            <Field
              key={f.key}
              label={f.title}
              name={`${type}.${i}.${f.key}`}
              error={errors[`${type}.${i}.${f.key}`]}
            >
              {f.options ? (
                <select
                  value={String(item[f.key] || f.options[0])}
                  onChange={e => update(item.id ?? i, { [f.key]: e.target.value })}
                >
                  {f.options.map(v => (
                    <option key={v} value={v}>
                      {label(v)}
                    </option>
                  ))}
                </select>
              ) : f.type === "area" && f.key !== "question" ? (
                <FoundryRichTextEditor
                  value={String(item[f.key] || "")}
                  onChange={value => update(item.id ?? i, { [f.key]: value })}
                  disabled={disabled}
                />
              ) : f.type === "area" ? (
                <textarea
                  rows={3}
                  value={String(item[f.key] || "")}
                  onChange={e => update(item.id ?? i, { [f.key]: e.target.value })}
                />
              ) : f.type === "boolean" ? (
                <input
                  type="checkbox"
                  checked={!!item[f.key]}
                  onChange={e => update(item.id ?? i, { [f.key]: e.target.checked })}
                />
              ) : (
                <input
                  type={f.type || "text"}
                  value={String(item[f.key] ?? "")}
                  min={f.type === "number" ? 1 : undefined}
                  max={f.type === "number" ? 100 : undefined}
                  step={f.type === "number" ? 1 : undefined}
                  onChange={e =>
                    update(item.id ?? i, {
                      [f.key]: f.type === "number" ? Number(e.target.value) : e.target.value
                    })
                  }
                />
              )}
            </Field>
          ))}
          {type === "files" && (
            <>
              {(isDemoMode || item.mediaId) && (
                <p className="small">{item.mediaId ? "Stored File Attached" : "Choose a File"}</p>
              )}
              <UploadField
                destinationKey={`community-file:${item.id}`}
                archive
                multiple
                maxFiles={1 + Math.max(0, 30 - value.length)}
                onSelection={batchId => activeBatches.current.set(entryKey(item), batchId)}
                name={`${type}.${i}.mediaId`}
                error={errors[`${type}.${i}.mediaId`]}
                initialMediaId={typeof item.mediaId === "string" ? item.mediaId : undefined}
                required
                label={!isDemoMode ? "File" : undefined}
                onStored={(mediaId, name, index, batchId) =>
                  attach(entryKey(item), mediaId, name, index, batchId)
                }
              />
            </>
          )}
        </details>
      ))}
      <button
        type="button"
        className="button subtle"
        disabled={type === "files" && value.length >= 30}
        onClick={add}
      >
        <Plus size={16} />
        {type === "questions"
          ? "Add Question"
          : type === "rubric"
            ? "Add Criterion"
            : type === "files"
              ? "Add File Version"
              : type === "requirements"
                ? "Add Requirement"
                : "Add Item"}
      </button>
      {type === "files" && value.length >= 30 && (
        <p role="status">30-file-version limit reached. Remove an entry to add another.</p>
      )}
    </div>
  );
}
