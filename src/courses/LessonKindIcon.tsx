import {
  BookOpen,
  ClipboardText,
  Code,
  FileText,
  Flask,
  Trophy,
  type Icon
} from "@/components/icons";
import type { LessonKind } from "../domain/courses";

const icons: Record<LessonKind, Icon> = {
  lesson: FileText,
  lab: Flask,
  exercise: Code,
  exam: ClipboardText,
  capstone: Trophy,
  reference: BookOpen
};

/** The mark for a lesson's unit type, shown to authors and learners alike. */
export function LessonKindIcon({ kind, size = 16 }: { kind: LessonKind; size?: number }) {
  const Mark = icons[kind];
  return <Mark size={size} aria-hidden="true" />;
}
