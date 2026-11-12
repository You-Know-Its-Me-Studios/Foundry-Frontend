import { Field } from "./ui";
import { MultiSelect } from "./ProfileMultiSelect";
import { skillOptions } from "../domain/profile-options";
import { BOARD_COLUMN_TITLES, type TemplateContent } from "./MembershipTools";
import { useRef } from "react";

type Task = Extract<TemplateContent, { kind: "task" }>["task"];
function EditableList({
  label,
  values,
  max,
  update
}: {
  label: string;
  values: string[];
  max: number;
  update: (values: string[]) => void;
}) {
  const keys = useRef<string[]>([]);
  while (keys.current.length < values.length) keys.current.push(crypto.randomUUID());
  keys.current.length = values.length;
  return (
    <fieldset>
      <legend>{label}</legend>
      <ul className="editable-list">
        {values.map((value, index) => (
          <li key={keys.current[index]}>
            <input
              aria-label={`${label} ${index + 1}`}
              required={label !== "Responsibilities"}
              maxLength={label === "Labels" ? 40 : 500}
              value={value}
              onChange={e => update(values.map((row, i) => (i === index ? e.target.value : row)))}
            />
            <button
              type="button"
              className="icon-button"
              aria-label={`Remove ${label.toLowerCase()} ${index + 1}`}
              onClick={() => {
                keys.current.splice(index, 1);
                update(values.filter((_, i) => i !== index));
              }}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <button
        className="text-link"
        type="button"
        disabled={values.length >= max}
        onClick={() => {
          keys.current.push(crypto.randomUUID());
          update([...values, ""]);
        }}
      >
        Add Item
      </button>
    </fieldset>
  );
}
function TaskEditor({ task, update }: { task: Task; update: (value: Task) => void }) {
  return (
    <>
      <Field label="Task Title">
        <input
          required
          maxLength={160}
          value={task.title}
          onChange={e => update({ ...task, title: e.target.value })}
        />
      </Field>
      <Field label="Description">
        <textarea
          rows={3}
          maxLength={12000}
          value={task.description}
          onChange={e => update({ ...task, description: e.target.value })}
        />
      </Field>
      <Field label="Priority">
        <select
          value={task.priority}
          onChange={e => update({ ...task, priority: e.target.value as Task["priority"] })}
        >
          {["low", "medium", "high", "urgent"].map(value => (
            <option key={value} value={value}>
              {value[0].toUpperCase() + value.slice(1)}
            </option>
          ))}
        </select>
      </Field>
      <EditableList
        label="Labels"
        values={task.labels}
        max={30}
        update={labels => update({ ...task, labels })}
      />
      <EditableList
        label="Checklist"
        values={task.checklist}
        max={100}
        update={checklist => update({ ...task, checklist })}
      />
    </>
  );
}
export function TemplateEditor({
  content,
  update
}: {
  content: TemplateContent;
  update: (value: TemplateContent) => void;
}) {
  const questionKeys = useRef<string[]>([]);
  const taskKeys = useRef<string[]>([]);
  if (content.kind === "screening") {
    while (questionKeys.current.length < content.questions.length)
      questionKeys.current.push(crypto.randomUUID());
    questionKeys.current.length = content.questions.length;
  }
  if (content.kind === "board") {
    while (taskKeys.current.length < content.tasks.length)
      taskKeys.current.push(crypto.randomUUID());
    taskKeys.current.length = content.tasks.length;
  }
  return (
    <div className="template-editor">
      {content.kind === "role" ? (
        <>
          <Field label="Role Title">
            <input
              required
              maxLength={160}
              value={content.title}
              onChange={e => update({ ...content, title: e.target.value })}
            />
          </Field>
          <Field label="Role Description">
            <textarea
              rows={4}
              maxLength={12000}
              value={content.description}
              onChange={e => update({ ...content, description: e.target.value })}
            />
          </Field>
          <EditableList
            label="Responsibilities"
            max={50}
            values={content.responsibilities.split("\n")}
            update={values => update({ ...content, responsibilities: values.join("\n") })}
          />
          <MultiSelect
            label="Skills"
            searchable
            options={skillOptions}
            value={content.skills}
            onChange={skills => update({ ...content, skills })}
          />
        </>
      ) : content.kind === "screening" ? (
        <>
          {content.questions.map((question, index) => (
            <fieldset key={questionKeys.current[index]}>
              <legend>Question {index + 1}</legend>
              <Field label="Question">
                <input
                  maxLength={12000}
                  value={question.question}
                  onChange={e =>
                    update({
                      ...content,
                      questions: content.questions.map((row, i) =>
                        i === index ? { ...row, question: e.target.value } : row
                      )
                    })
                  }
                />
              </Field>
              {(
                [
                  ["rationale", "Why Ask This?"],
                  ["evidence", "Evidence to Request"],
                  ["strongAnswer", "What a Strong Answer Includes"],
                  ["followUp", "Follow-up Question"]
                ] as const
              ).map(([key, label]) => (
                <Field key={key} label={label}>
                  <textarea
                    rows={2}
                    maxLength={12000}
                    value={question[key]}
                    onChange={e =>
                      update({
                        ...content,
                        questions: content.questions.map((row, i) =>
                          i === index ? { ...row, [key]: e.target.value } : row
                        )
                      })
                    }
                  />
                </Field>
              ))}
              <Field label="Qualification">
                <select
                  value={question.qualification}
                  onChange={e =>
                    update({
                      ...content,
                      questions: content.questions.map((row, i) =>
                        i === index
                          ? { ...row, qualification: e.target.value as "required" | "preferred" }
                          : row
                      )
                    })
                  }
                >
                  <option value="required">Required</option>
                  <option value="preferred">Preferred</option>
                </select>
              </Field>
              <button
                type="button"
                className="text-link"
                disabled={content.questions.length === 1}
                onClick={() => {
                  questionKeys.current.splice(index, 1);
                  update({
                    ...content,
                    questions: content.questions.filter((_, i) => i !== index)
                  });
                }}
              >
                Remove Question
              </button>
            </fieldset>
          ))}
          <button
            type="button"
            className="button subtle"
            disabled={content.questions.length >= 30}
            onClick={() => {
              questionKeys.current.push(crypto.randomUUID());
              update({
                ...content,
                questions: [
                  ...content.questions,
                  {
                    question: "",
                    rationale: "",
                    evidence: "",
                    strongAnswer: "",
                    followUp: "",
                    qualification: "required"
                  }
                ]
              });
            }}
          >
            Add Question
          </button>
        </>
      ) : content.kind === "task" ? (
        <TaskEditor task={content.task} update={task => update({ ...content, task })} />
      ) : (
        <>
          <fieldset>
            <legend>Board Columns</legend>
            {content.columns.map((column, index) => {
              const standard = BOARD_COLUMN_TITLES[column.key as keyof typeof BOARD_COLUMN_TITLES];
              return (
                <Field
                  key={column.key}
                  label={`Column ${index + 1}`}
                  hint={`Leave blank to use “${standard}”.`}
                >
                  <input
                    maxLength={160}
                    placeholder={standard}
                    value={column.title === standard ? "" : column.title}
                    onChange={e =>
                      update({
                        ...content,
                        columns: content.columns.map((row, i) =>
                          i === index ? { ...row, title: e.target.value } : row
                        )
                      })
                    }
                  />
                </Field>
              );
            })}
          </fieldset>
          {content.tasks.map((task, index) => (
            <fieldset key={taskKeys.current[index]}>
              <legend>Task {index + 1}</legend>
              <TaskEditor
                task={task}
                update={next =>
                  update({
                    ...content,
                    tasks: content.tasks.map((row, i) => (i === index ? next : row))
                  })
                }
              />
              <button
                className="text-link"
                type="button"
                onClick={() => {
                  taskKeys.current.splice(index, 1);
                  update({ ...content, tasks: content.tasks.filter((_, i) => i !== index) });
                }}
              >
                Remove Task
              </button>
            </fieldset>
          ))}
          <button
            type="button"
            className="button subtle"
            disabled={content.tasks.length >= 50}
            onClick={() => {
              taskKeys.current.push(crypto.randomUUID());
              update({
                ...content,
                tasks: [
                  ...content.tasks,
                  { title: "", description: "", priority: "medium", labels: [], checklist: [] }
                ]
              });
            }}
          >
            Add Task
          </button>
        </>
      )}
    </div>
  );
}
