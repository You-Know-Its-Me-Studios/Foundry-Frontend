import type { JSONContent } from "@tiptap/core";
import {
  lessonKind,
  newCourseLesson,
  type CourseData,
  type CourseAssessment,
  type CourseDocument,
  type LessonKind
} from "../domain/courses";

export type OutlineEntry = {
  id: string;
  kind: "section" | "lesson" | "assessment";
  sectionId?: string;
  title: string;
  /** Lessons only: the unit type. */
  lessonKind?: LessonKind;
};
const copyTitle = (value: string) => (value ? `${value.slice(0, 193)} (copy)` : "");
export function documentReferences(body: JSONContent, type: string, attribute: string): string[] {
  return [
    ...(body.type === type && typeof body.attrs?.[attribute] === "string"
      ? [body.attrs[attribute]]
      : []),
    ...(body.content || []).flatMap(node => documentReferences(node, type, attribute))
  ];
}
export function outlineOrder(data: CourseData) {
  const valid = new Set(
    [...data.sections, ...data.lessons, ...data.assessments].map(item => item.id)
  );
  return [...new Set([...(data.outlineOrder || []), ...valid])].filter(id => valid.has(id));
}
export function outlineEntries(data: CourseData): OutlineEntry[] {
  const embedded = new Set(
    data.lessons.flatMap(lesson =>
      documentReferences(lesson.body, "courseAssessment", "assessmentId")
    )
  );
  const all: OutlineEntry[] = [
    ...data.sections.map(item => ({ ...item, kind: "section" as const })),
    ...data.lessons.map(item => ({
      id: item.id,
      title: item.title,
      sectionId: item.sectionId,
      kind: "lesson" as const,
      lessonKind: lessonKind(item)
    })),
    ...data.assessments
      .filter(item => !embedded.has(item.id))
      .map(item => ({
        id: item.id,
        title: item.title,
        sectionId: item.sectionId,
        kind: "assessment" as const
      }))
  ];
  const rank = outlineOrder(data);
  return all.sort((a, b) => rank.indexOf(a.id) - rank.indexOf(b.id));
}
export function orderedCourse(data: CourseData, order: string[]): CourseData {
  const ids = [...new Set([...order, ...outlineOrder(data)])],
    rank = new Map(ids.map((id, index) => [id, index]));
  const sort = <T extends { id: string }>(items: T[]) =>
    [...items].sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
  return {
    ...data,
    outlineOrder: ids,
    sections: sort(data.sections),
    lessons: sort(data.lessons),
    assessments: sort(data.assessments)
  };
}
export function insertOutline(
  data: CourseData,
  entry: string,
  sectionId?: string,
  afterId?: string
): CourseData {
  const order = outlineOrder(data).filter(id => id !== entry);
  const siblings = outlineEntries(data)
    .filter(item => item.id !== entry && item.sectionId === sectionId)
    .map(item => item.id);
  const anchor = afterId || siblings.at(-1) || sectionId;
  const section = data.sections.find(item => item.id === anchor);
  const anchors = section
    ? [
        section.id,
        ...data.lessons.filter(item => item.sectionId === section.id).map(item => item.id),
        ...data.assessments.filter(item => item.sectionId === section.id).map(item => item.id)
      ]
    : [anchor];
  const index = anchor ? Math.max(...anchors.map(id => order.indexOf(id || ""))) + 1 : order.length;
  order.splice(Math.max(0, index), 0, entry);
  return orderedCourse(data, order);
}
export function moveOutline(data: CourseData, id: string, delta: number): CourseData {
  const entries = outlineEntries(data),
    item = entries.find(value => value.id === id);
  if (!item) return data;
  const siblings = entries.filter(
    value =>
      value.sectionId === item.sectionId &&
      (item.sectionId || value.kind === "section" || !value.sectionId)
  );
  const target = siblings[siblings.findIndex(value => value.id === id) + delta];
  if (!target) return data;
  const members = (entry: OutlineEntry) => [
    entry.id,
    ...(entry.kind === "section"
      ? outlineOrder(data).filter(
          id =>
            data.lessons.some(value => value.id === id && value.sectionId === entry.id) ||
            data.assessments.some(value => value.id === id && value.sectionId === entry.id)
        )
      : [])
  ];
  const moving = members(item),
    targetIds = members(target),
    remaining = outlineOrder(data).filter(value => !moving.includes(value));
  const at =
    delta < 0
      ? remaining.indexOf(target.id)
      : Math.max(...targetIds.map(value => remaining.indexOf(value))) + 1;
  remaining.splice(Math.max(0, at), 0, ...moving);
  return orderedCourse(data, remaining);
}
export function moveToSection(data: CourseData, id: string, sectionId?: string): CourseData {
  const current = {
    ...data,
    lessons: data.lessons.map(item => (item.id === id ? { ...item, sectionId } : item)),
    assessments: data.assessments.map(item =>
      item.id === id || item.afterLessonId === id ? { ...item, sectionId } : item
    )
  };
  const moved = insertOutline(current, id, sectionId);
  const linked = new Set(
    data.assessments.filter(item => item.afterLessonId === id).map(item => item.id)
  );
  if (!linked.size) return moved;
  const order = outlineOrder(moved).filter(value => !linked.has(value)),
    following = outlineOrder(data).filter(value => linked.has(value));
  order.splice(order.indexOf(id) + 1, 0, ...following);
  return orderedCourse(moved, order);
}
function remapBody(
  node: JSONContent,
  exercises: Map<string, string>,
  assessments: Map<string, string>
): JSONContent {
  const attrs = { ...node.attrs };
  if (node.type === "courseExercise" && exercises.has(attrs.exerciseId))
    attrs.exerciseId = exercises.get(attrs.exerciseId);
  if (node.type === "courseAssessment" && assessments.has(attrs.assessmentId))
    attrs.assessmentId = assessments.get(attrs.assessmentId);
  return {
    ...node,
    ...(node.attrs ? { attrs } : {}),
    ...(node.content
      ? { content: node.content.map(child => remapBody(child, exercises, assessments)) }
      : {})
  };
}
function cloneAssessment(
  item: CourseAssessment,
  id: string,
  lessonMap: Map<string, string>
): CourseAssessment {
  return {
    ...structuredClone(item),
    id,
    afterLessonId: item.afterLessonId
      ? lessonMap.get(item.afterLessonId) || item.afterLessonId
      : undefined,
    questions: item.questions.map(question => {
      const choices = new Map(
        question.choices.map(choice => [
          choice.id,
          question.kind === "boolean" ? choice.id : crypto.randomUUID()
        ])
      );
      return {
        ...structuredClone(question),
        id: crypto.randomUUID(),
        choices: question.choices.map(choice => ({ ...choice, id: choices.get(choice.id)! })),
        correctIds: question.correctIds.map(choice => choices.get(choice)!),
        lessonIds: question.lessonIds.map(lesson => lessonMap.get(lesson) || lesson)
      };
    })
  };
}
export function duplicateLesson(
  data: CourseData,
  id: string,
  sectionId = data.lessons.find(item => item.id === id)?.sectionId,
  nextId = crypto.randomUUID()
): { data: CourseData; id: string } {
  const original = data.lessons.find(item => item.id === id);
  if (!original) return { data, id };
  const exerciseMap = new Map(
    data.exercises.filter(item => item.lessonId === id).map(item => [item.id, crypto.randomUUID()])
  );
  const referenced = new Set(documentReferences(original.body, "courseAssessment", "assessmentId"));
  const assessments = data.assessments.filter(
      item => referenced.has(item.id) || item.afterLessonId === id
    ),
    assessmentMap = new Map(assessments.map(item => [item.id, crypto.randomUUID()]));
  const lesson = {
    ...structuredClone(original),
    id: nextId,
    sectionId,
    title: copyTitle(original.title),
    body: remapBody(original.body, exerciseMap, assessmentMap) as CourseDocument
  };
  const result = {
    ...data,
    lessons: [...data.lessons, lesson],
    exercises: [
      ...data.exercises,
      ...data.exercises
        .filter(item => exerciseMap.has(item.id))
        .map(item => ({
          ...structuredClone(item),
          id: exerciseMap.get(item.id)!,
          lessonId: nextId
        }))
    ],
    assessments: [
      ...data.assessments,
      ...assessments.map(item => ({
        ...cloneAssessment(item, assessmentMap.get(item.id)!, new Map([[id, nextId]])),
        sectionId
      }))
    ]
  };
  return {
    data: insertOutline(
      result,
      nextId,
      sectionId,
      sectionId === original.sectionId ? id : undefined
    ),
    id: nextId
  };
}
export function removeLesson(data: CourseData, id: string): CourseData {
  const assessmentIds = new Set(
    data.assessments
      .filter(
        item =>
          item.afterLessonId === id &&
          !data.lessons
            .filter(lesson => lesson.id !== id)
            .some(lesson =>
              documentReferences(lesson.body, "courseAssessment", "assessmentId").includes(item.id)
            )
      )
      .map(item => item.id)
  );
  const removeNodes = (node: JSONContent): JSONContent => ({
    ...node,
    ...(node.content
      ? {
          content: node.content
            .filter(
              child =>
                !(child.type === "courseAssessment" && assessmentIds.has(child.attrs?.assessmentId))
            )
            .map(removeNodes)
        }
      : {})
  });
  return {
    ...data,
    lessons: data.lessons
      .filter(item => item.id !== id)
      .map(item => ({ ...item, body: removeNodes(item.body) as CourseDocument })),
    exercises: data.exercises.filter(item => item.lessonId !== id),
    assessments: data.assessments
      .filter(item => !assessmentIds.has(item.id))
      .map(item => ({
        ...item,
        afterLessonId: item.afterLessonId === id ? undefined : item.afterLessonId,
        questions: item.questions.map(question => ({
          ...question,
          lessonIds: question.lessonIds.filter(value => value !== id)
        }))
      })),
    outlineOrder: outlineOrder(data).filter(value => value !== id && !assessmentIds.has(value))
  };
}
export function duplicateAssessment(
  data: CourseData,
  id: string,
  sectionId?: string,
  lessonMap = new Map<string, string>(),
  nextId = crypto.randomUUID()
) {
  const original = data.assessments.find(item => item.id === id);
  if (!original) return { data, id };
  const item = {
    ...cloneAssessment(original, nextId, lessonMap),
    sectionId,
    title: copyTitle(original.title)
  };
  return {
    id: nextId,
    data: insertOutline(
      { ...data, assessments: [...data.assessments, item] },
      nextId,
      sectionId,
      id
    )
  };
}
export function duplicateSection(data: CourseData, id: string, nextId = crypto.randomUUID()) {
  const original = data.sections.find(item => item.id === id);
  if (!original) return { data, id };
  const lessons = data.lessons.filter(item => item.sectionId === id),
    lessonMap = new Map(lessons.map(item => [item.id, crypto.randomUUID()]));
  const exercises = data.exercises.filter(item => lessonMap.has(item.lessonId)),
    exerciseMap = new Map(exercises.map(item => [item.id, crypto.randomUUID()]));
  const embedded = new Set(
    lessons.flatMap(lesson => documentReferences(lesson.body, "courseAssessment", "assessmentId"))
  );
  const assessments = data.assessments.filter(
      item =>
        item.sectionId === id ||
        (!!item.afterLessonId && lessonMap.has(item.afterLessonId)) ||
        embedded.has(item.id)
    ),
    assessmentMap = new Map(assessments.map(item => [item.id, crypto.randomUUID()]));
  const next = {
    ...data,
    sections: [...data.sections, { ...original, id: nextId, title: copyTitle(original.title) }],
    lessons: [
      ...data.lessons,
      ...lessons.map(item => ({
        ...structuredClone(item),
        id: lessonMap.get(item.id)!,
        sectionId: nextId,
        body: remapBody(item.body, exerciseMap, assessmentMap) as CourseDocument
      }))
    ],
    exercises: [
      ...data.exercises,
      ...exercises.map(item => ({
        ...structuredClone(item),
        id: exerciseMap.get(item.id)!,
        lessonId: lessonMap.get(item.lessonId)!
      }))
    ],
    assessments: [
      ...data.assessments,
      ...assessments.map(item => ({
        ...cloneAssessment(item, assessmentMap.get(item.id)!, lessonMap),
        sectionId: nextId
      }))
    ]
  };
  const originalOrder = outlineOrder(data),
    sourceIds = new Set([id, ...lessonMap.keys(), ...assessmentMap.keys()]);
  const copies = originalOrder
    .filter(item => sourceIds.has(item))
    .map(item => (item === id ? nextId : lessonMap.get(item) || assessmentMap.get(item)!));
  const after = Math.max(...originalOrder.map((item, index) => (sourceIds.has(item) ? index : -1)));
  return {
    data: orderedCourse(next, [
      ...originalOrder.slice(0, after + 1),
      ...copies,
      ...originalOrder.slice(after + 1)
    ]),
    id: nextId
  };
}
export function removeDocumentNode(
  body: CourseDocument,
  type: string,
  attribute: string,
  id: string
): CourseDocument {
  const walk = (node: JSONContent): JSONContent => ({
    ...node,
    ...(node.content
      ? {
          content: node.content
            .filter(child => !(child.type === type && child.attrs?.[attribute] === id))
            .map(walk)
        }
      : {})
  });
  return walk(body) as CourseDocument;
}
export function addLesson(
  data: CourseData,
  sectionId?: string,
  afterId?: string,
  id = crypto.randomUUID()
) {
  const lesson = { ...newCourseLesson(), id, sectionId };
  return {
    id: lesson.id,
    data: insertOutline(
      { ...data, lessons: [...data.lessons, lesson] },
      lesson.id,
      sectionId,
      afterId
    )
  };
}

/** A standard lesson stores no kind, so switching back leaves the lesson as it was saved before. */
export function setLessonKind(data: CourseData, id: string, kind: LessonKind): CourseData {
  return {
    ...data,
    lessons: data.lessons.map(item => {
      if (item.id !== id) return item;
      const { kind: _previous, ...lesson } = item;
      return kind === "lesson" ? lesson : { ...lesson, kind };
    })
  };
}

export function renameOutlineEntry(data: CourseData, id: string, title: string): CourseData {
  return {
    ...data,
    sections: data.sections.map(item => (item.id === id ? { ...item, title } : item)),
    lessons: data.lessons.map(item => (item.id === id ? { ...item, title } : item)),
    assessments: data.assessments.map(item => (item.id === id ? { ...item, title } : item))
  };
}

export function duplicateOutlineEntry(
  data: CourseData,
  item: OutlineEntry,
  id = crypto.randomUUID()
) {
  return item.kind === "section"
    ? duplicateSection(data, item.id, id)
    : item.kind === "lesson"
      ? duplicateLesson(data, item.id, item.sectionId, id)
      : duplicateAssessment(data, item.id, item.sectionId, undefined, id);
}

export function removeOutlineEntry(
  data: CourseData,
  item: OutlineEntry,
  deleteContents = false
): CourseData {
  if (item.kind === "lesson") return removeLesson(data, item.id);
  if (item.kind === "assessment")
    return {
      ...data,
      assessments: data.assessments.filter(value => value.id !== item.id),
      lessons: data.lessons.map(value => ({
        ...value,
        body: removeDocumentNode(value.body, "courseAssessment", "assessmentId", item.id)
      })),
      outlineOrder: outlineOrder(data).filter(id => id !== item.id)
    };
  let next = data;
  if (deleteContents) {
    for (const lesson of data.lessons.filter(value => value.sectionId === item.id))
      next = removeLesson(next, lesson.id);
    for (const assessment of next.assessments.filter(value => value.sectionId === item.id))
      next = removeOutlineEntry(next, { ...assessment, kind: "assessment" });
  }
  return {
    ...next,
    sections: next.sections.filter(value => value.id !== item.id),
    lessons: next.lessons.map(value =>
      value.sectionId === item.id ? { ...value, sectionId: undefined } : value
    ),
    assessments: next.assessments.map(value =>
      value.sectionId === item.id ? { ...value, sectionId: undefined } : value
    ),
    outlineOrder: outlineOrder(next).filter(id => id !== item.id)
  };
}

/** Selecting a section already includes its descendants; bulk actions must not apply twice. */
export function selectedOutlineEntries(data: CourseData, ids: readonly string[]): OutlineEntry[] {
  const selected = new Set(ids);
  return outlineEntries(data).filter(
    item => selected.has(item.id) && (!item.sectionId || !selected.has(item.sectionId))
  );
}

export function moveSelectedOutline(
  data: CourseData,
  ids: readonly string[],
  direction: -1 | 1
): CourseData {
  const chosen = selectedOutlineEntries(data, ids),
    selected = new Set(chosen.map(item => item.id));
  let next = data;
  for (const item of direction < 0 ? chosen : [...chosen].reverse()) {
    const siblings = outlineEntries(next).filter(value => value.sectionId === item.sectionId),
      index = siblings.findIndex(value => value.id === item.id),
      neighbour = siblings[index + direction];
    if (neighbour && !selected.has(neighbour.id)) next = moveOutline(next, item.id, direction);
  }
  return next;
}
