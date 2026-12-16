import type {
  ScenarioVerdict,
  TestBugCategory,
  TestBugSeverity
} from "../../services/testing";

export type ScenarioDraftState = {
  scenarioId: string;
  verdict: ScenarioVerdict;
  rating: number;
  yesNo: boolean | null;
  skipped: boolean;
  note: string;
  evidenceMediaIds: string[];
};

export type BugDraftState = {
  id: string;
  category: TestBugCategory;
  severity: TestBugSeverity;
  summary: string;
  reproSteps: string;
  clipTimestampSec: string;
};

export type AttachedProof = {
  id: string;
  mime: string;
  name: string;
  inspectionState?: string;
  validationError?: string;
  localUrl?: string;
};

export const isPendingProofState = (state?: string) => state === "pending" || state === "inspecting";
export const isFailedProofState = (state?: string) =>
  state === "failed" || state === "threat_detected" || state === "review_required";

export const DRAFT_STORAGE_PREFIX = "foundry:testing-draft:";

export interface SavedWorkbenchDraft {
  scenarioDrafts: ScenarioDraftState[];
  bugs: BugDraftState[];
  attachedMedia: Array<{ id: string; mime: string; name: string; inspectionState?: string }>;
  unlockedStepIndex: number;
  savedAt: string;
}

export function readLocalDraft(claimId: string): SavedWorkbenchDraft | null {
  if (!claimId || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${DRAFT_STORAGE_PREFIX}${claimId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedWorkbenchDraft>;
    if (!Array.isArray(parsed.scenarioDrafts)) return null;
    return {
      scenarioDrafts: parsed.scenarioDrafts,
      bugs: Array.isArray(parsed.bugs) ? parsed.bugs : [],
      attachedMedia: Array.isArray(parsed.attachedMedia) ? parsed.attachedMedia : [],
      unlockedStepIndex:
        typeof parsed.unlockedStepIndex === "number" && parsed.unlockedStepIndex >= 0
          ? parsed.unlockedStepIndex
          : 0,
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : ""
    };
  } catch {
    return null;
  }
}

export function clearLocalDraft(claimId: string) {
  if (!claimId || typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(`${DRAFT_STORAGE_PREFIX}${claimId}`);
  } catch {
    // ignore storage errors
  }
}

export function createSafeObjectUrl(file: File): string | undefined {
  try {
    return typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
      ? URL.createObjectURL(file)
      : undefined;
  } catch {
    return undefined;
  }
}
