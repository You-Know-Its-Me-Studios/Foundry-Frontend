import { useCallback, useEffect, useRef, useState } from "react";
import { courseServices } from "../services/courses";
import type { Course, CourseData, CourseDraft, CourseChecklist } from "../domain/courses";

type State = { course?: Course; draft?: CourseDraft; form?: CourseData; checklist?: CourseChecklist; hasDraft?: boolean; saved: string; loading: boolean; saving: boolean; error?: Error };
export function useCourseDraft(id: string) {
  const [state, setState] = useState<State>({ saved: "", loading: true, saving: false });
  const current = useRef(state), generation = useRef(0), flight = useRef<Promise<CourseDraft> | undefined>(undefined);
  const uncertain = useRef<{ requestId: string; revision: number; data: CourseData } | undefined>(undefined);
  const publish = useCallback((patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current); }, []);
  const load = useCallback(async (rethrow = false) => {
    const run = ++generation.current;
    flight.current = undefined;
    publish({ loading: !current.current.form, saving: false, error: undefined });
    try {
      const managed = await courseServices.manage(id);
      if (run === generation.current) {
        uncertain.current = undefined;
        publish({ ...managed, form: managed.draft.data, saved: JSON.stringify(managed.draft.data), loading: false, saving: false });
      }
    } catch (error) {
      if (run === generation.current) publish({ error: error as Error, loading: false });
      if (rethrow) throw error;
    }
  }, [id, publish]);
  useEffect(() => { void load(); return () => { generation.current++; flight.current = undefined; }; }, [load]);
  const update = (fn: (data: CourseData) => CourseData) => {
    if (current.current.form) publish({ form: fn(current.current.form), ...(current.current.error && "code" in current.current.error && current.current.error.code === "VALIDATION" ? { error: undefined } : {}) });
  };
  const save = useCallback(async (): Promise<CourseDraft> => {
    if (flight.current) return flight.current;
    const snapshot = current.current, run = generation.current;
    if (!snapshot.draft || !snapshot.form) throw new Error("Open the course draft before saving.");
    const pending = uncertain.current || { requestId: crypto.randomUUID(), revision: snapshot.draft.revision, data: structuredClone(snapshot.form) };
    const body = pending.data, encoded = JSON.stringify(body);
    if (encoded === snapshot.saved) return snapshot.draft;
    publish({ saving: true, error: undefined });
    uncertain.current = pending;
    const work = courseServices.save(id, pending.revision, body, pending.requestId).then(saved => {
      // A save acknowledges its own snapshot, never replaces newer input.
      if (run === generation.current) { uncertain.current = undefined; publish({ draft: saved, hasDraft: true, saved: encoded, saving: false }); }
      return saved;
    }).catch(error => {
      if (run === generation.current) {
        if (error && typeof error === "object" && "code" in error && ["VALIDATION", "CONFLICT", "PERMISSION", "NOT_FOUND"].includes(String(error.code))) uncertain.current = undefined;
        publish({ error: error as Error, saving: false });
      }
      throw error;
    }).finally(() => { if (flight.current === work) flight.current = undefined; });
    flight.current = work;
    return work;
  }, [id, publish]);
  const flush = async () => {
    const run = generation.current;
    let saved = await save();
    if (JSON.stringify(current.current.form) !== current.current.saved) saved = await save();
    if (run !== generation.current) throw new DOMException("The course changed.", "AbortError");
    if (JSON.stringify(current.current.form) !== current.current.saved) throw new Error("New changes arrived while saving. Your work is still here; save again to include them.");
    return saved;
  };
  useEffect(() => {
    const autosave = setInterval(() => {
      const value = current.current;
      const blocked = value.error && "code" in value.error && ["CONFLICT", "PERMISSION", "NOT_FOUND", "AUTH", "UNAUTHENTICATED"].includes(String(value.error.code));
      if (value.form && JSON.stringify(value.form) !== value.saved && !blocked) {
        const run = generation.current;
        const autosaveCurrent = async () => {
          await save();
          if (run === generation.current && current.current.form && JSON.stringify(current.current.form) !== current.current.saved) await save();
        };
        void autosaveCurrent().catch(error => { if (run === generation.current) publish({ error: error as Error }); });
      }
    }, 5 * 60000);
    const warn = (event: BeforeUnloadEvent) => {
      if (current.current.form && JSON.stringify(current.current.form) !== current.current.saved) { event.preventDefault(); event.returnValue = ""; }
    };
    window.addEventListener("beforeunload", warn);
    return () => { clearInterval(autosave); window.removeEventListener("beforeunload", warn); };
  }, [save, publish]);
  return { ...state, dirty: !!state.form && JSON.stringify(state.form) !== state.saved, hasUnsaved: () => !!current.current.form && JSON.stringify(current.current.form) !== current.current.saved, update, save, flush, reload: load };
}
