import { useSyncExternalStore } from "react";
import type { OnboardingGoal, TourStatus } from "./api";

export const START_TOUR_EVENT = "foundry:start-tour";
export const OPEN_PICKER_EVENT = "foundry:open-picker";

const LOCAL_TOUR_KEY_PREFIX = "foundry:guided-tour:v2:";
const LOCAL_PICKER_SEEN_KEY_PREFIX = "foundry:first-visit-picker:v2:";

export type PickerGoalId =
  | "launch-project"
  | "testing"
  | "sell"
  | "glint"
  | "community"
  | "business-card";

export type GlintSubChoice = "play" | "publish";

export type PickerOpenSource = "welcome" | "auto" | "manual";
export type TourStartSource = "manual" | "picker" | "auto";

export interface SelectedGoalIntent {
  goalId: PickerGoalId;
  backendGoal: OnboardingGoal;
  destinationLabel: string;
  destinationPath: string;
  subChoice?: GlintSubChoice;
}

export interface PickerOptionDef {
  id: PickerGoalId;
  backendGoal: OnboardingGoal;
  title: string;
  description: string;
  pathLabel: string;
  destinationLabel: string;
  destinationPath: string;
  subChoices?: ReadonlyArray<{
    id: GlintSubChoice;
    label: string;
    destinationLabel: string;
    destinationPath: string;
  }>;
}

export const PICKER_OPTIONS: readonly PickerOptionDef[] = [
  {
    id: "launch-project",
    backendGoal: "launch-project",
    title: "Start a project & recruit",
    description: "Show what you're building and post open roles with written terms.",
    pathLabel: "Foundry › Projects",
    destinationLabel: "New project draft",
    destinationPath: "/projects/new"
  },
  {
    id: "testing",
    backendGoal: "testing",
    title: "Get playtesters",
    description: "Test Glint, web, TestFlight, APK, or desktop ZIP builds with human testers. $0 Foundry cut.",
    pathLabel: "Foundry › UX Testing",
    destinationLabel: "New test request",
    destinationPath: "/testing/new"
  },
  {
    id: "sell",
    backendGoal: "sell",
    title: "Sell tools, assets or courses",
    description: "Open a store for dev tools, game assets, templates or self-paced courses.",
    pathLabel: "Your Studio › Workspace",
    destinationLabel: "My Store",
    destinationPath: "/workspace/store"
  },
  {
    id: "glint",
    backendGoal: "glint",
    title: "Play or publish browser games",
    description: "Play instantly with cloud saves and leaderboards, or ship your own HTML5 or WebGL game.",
    pathLabel: "Glint › Arcade · Studio & SDK",
    destinationLabel: "Arcade",
    destinationPath: "/glint",
    subChoices: [
      {
        id: "play",
        label: "Play games",
        destinationLabel: "Arcade",
        destinationPath: "/glint"
      },
      {
        id: "publish",
        label: "Publish a game",
        destinationLabel: "Studio & SDK",
        destinationPath: "/glint/studio"
      }
    ]
  },
  {
    id: "community",
    backendGoal: "community",
    title: "Work with my team",
    description: "A Hub with Rooms, a Kanban board, and visual build diffs with signed Contribution Receipts.",
    pathLabel: "Alloy › Hubs",
    destinationLabel: "Alloy Hubs",
    destinationPath: "/alloy"
  },
  {
    id: "business-card",
    backendGoal: "business-card",
    title: "Set up my profile & card",
    description: "Show your work, skills and availability, and get a 3D business card to share.",
    pathLabel: "Your Studio › Workspace",
    destinationLabel: "Profile & Card",
    destinationPath: "/workspace/profile"
  }
];

export function resolveSelectedGoalIntent(
  goalId: PickerGoalId | null,
  glintSubChoice: GlintSubChoice
): SelectedGoalIntent | null {
  if (!goalId) return null;
  const option = PICKER_OPTIONS.find(item => item.id === goalId);
  if (!option) return null;
  if (option.subChoices?.length) {
    const choice = option.subChoices.find(entry => entry.id === glintSubChoice) ?? option.subChoices[0];
    return {
      goalId: option.id,
      backendGoal: option.backendGoal,
      destinationLabel: choice.destinationLabel,
      destinationPath: choice.destinationPath,
      subChoice: choice.id
    };
  }
  return {
    goalId: option.id,
    backendGoal: option.backendGoal,
    destinationLabel: option.destinationLabel,
    destinationPath: option.destinationPath
  };
}

export interface OnboardingOverlayState {
  pickerOpen: boolean;
  pickerSource: PickerOpenSource;
  selectedGoalId: PickerGoalId | null;
  glintSubChoice: GlintSubChoice;
  tourOpen: boolean;
  stepIndex: number;
  tourSource: TourStartSource;
  tourTargetPath: string | null;
  pendingGoal: SelectedGoalIntent | null;
  nudgeOpen: boolean;
}

const INITIAL_STATE: OnboardingOverlayState = {
  pickerOpen: false,
  pickerSource: "manual",
  selectedGoalId: null,
  glintSubChoice: "play",
  tourOpen: false,
  stepIndex: 0,
  tourSource: "manual",
  tourTargetPath: null,
  pendingGoal: null,
  nudgeOpen: false
};

let state: OnboardingOverlayState = INITIAL_STATE;
const listeners = new Set<() => void>();
let bridgeInstalled = false;

function emit() {
  for (const listener of listeners) listener();
}

function setState(next: OnboardingOverlayState) {
  state = next;
  emit();
}

export function openFirstVisitPicker(options: { source?: PickerOpenSource } = {}) {
  setState({
    ...INITIAL_STATE,
    pickerOpen: true,
    pickerSource: options.source ?? "manual"
  });
}

export function selectPickerGoal(goalId: PickerGoalId, subChoice?: GlintSubChoice) {
  setState({
    ...state,
    selectedGoalId: goalId,
    glintSubChoice: subChoice ?? state.glintSubChoice
  });
}

export function setGlintSubChoice(subChoice: GlintSubChoice) {
  setState({
    ...state,
    selectedGoalId: "glint",
    glintSubChoice: subChoice
  });
}

export function closeFirstVisitPicker(options: { showNudge?: boolean } = {}) {
  if (!state.pickerOpen && !options.showNudge) return;
  setState({
    ...INITIAL_STATE,
    nudgeOpen: Boolean(options.showNudge)
  });
}

export function startGuidedTour(options: {
  source?: TourStartSource;
  stepIndex?: number;
  targetPath?: string | null;
  pendingGoal?: SelectedGoalIntent | null;
} = {}) {
  setState({
    ...INITIAL_STATE,
    tourOpen: true,
    stepIndex: options.stepIndex ?? 0,
    tourSource: options.source ?? "manual",
    tourTargetPath: options.targetPath ?? null,
    pendingGoal: options.pendingGoal ?? null
  });
}

export function clearTourTargetPath() {
  if (state.tourTargetPath === null) return;
  setState({ ...state, tourTargetPath: null });
}

export function setTourStepIndex(stepIndex: number) {
  if (!state.tourOpen || state.stepIndex === stepIndex) return;
  setState({ ...state, stepIndex });
}

export function closeGuidedTour(options: { showNudge?: boolean } = {}) {
  if (!state.tourOpen && !options.showNudge) return;
  setState({
    ...INITIAL_STATE,
    nudgeOpen: Boolean(options.showNudge)
  });
}

export function showHelpNudge() {
  if (state.pickerOpen || state.tourOpen || state.nudgeOpen) return;
  setState({ ...state, nudgeOpen: true });
}

export function dismissHelpNudge() {
  if (!state.nudgeOpen) return;
  setState({ ...state, nudgeOpen: false });
}

export function resetOnboardingStoreForTests() {
  state = INITIAL_STATE;
  emit();
}

export function requestGuidedTour(options: {
  source?: TourStartSource;
  targetPath?: string | null;
  pendingGoal?: SelectedGoalIntent | null;
} = {}) {
  if (typeof window !== "undefined" && typeof CustomEvent !== "undefined") {
    window.dispatchEvent(new CustomEvent(START_TOUR_EVENT, { detail: options }));
  } else {
    startGuidedTour(options);
  }
}

export function requestFirstVisitPicker(options: { source?: PickerOpenSource } = {}) {
  if (typeof window !== "undefined" && typeof CustomEvent !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_PICKER_EVENT, { detail: options }));
  } else {
    openFirstVisitPicker(options);
  }
}

function ensureBridge() {
  if (bridgeInstalled || typeof window === "undefined") return;
  bridgeInstalled = true;
  window.addEventListener(START_TOUR_EVENT, event => {
    const detail = (
      event as CustomEvent<
        | {
            source?: TourStartSource;
            targetPath?: string | null;
            pendingGoal?: SelectedGoalIntent | null;
          }
        | undefined
      >
    ).detail;
    startGuidedTour({
      source: detail?.source ?? "manual",
      targetPath: detail?.targetPath ?? null,
      pendingGoal: detail?.pendingGoal ?? null
    });
  });
  window.addEventListener(OPEN_PICKER_EVENT, event => {
    const detail = (event as CustomEvent<{ source?: PickerOpenSource } | undefined>).detail;
    openFirstVisitPicker({ source: detail?.source ?? "manual" });
  });
}

function subscribe(listener: () => void) {
  ensureBridge();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function snapshot() {
  ensureBridge();
  return state;
}

export function useOnboardingOverlayState(): OnboardingOverlayState {
  return useSyncExternalStore(subscribe, snapshot, () => INITIAL_STATE);
}

export function readLocalTourStatus(profileId: string | null | undefined): TourStatus | null {
  if (!profileId || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${LOCAL_TOUR_KEY_PREFIX}${profileId}`);
    if (raw === "completed" || raw === "dismissed" || raw === "unseen") return raw;
    return null;
  } catch {
    return null;
  }
}

export function writeLocalTourStatus(
  profileId: string | null | undefined,
  status: TourStatus
) {
  if (!profileId || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${LOCAL_TOUR_KEY_PREFIX}${profileId}`, status);
  } catch {
    // Storage optional; server state stays authoritative.
  }
}

export function readLocalPickerSeen(profileId: string | null | undefined): boolean {
  if (!profileId || typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(`${LOCAL_PICKER_SEEN_KEY_PREFIX}${profileId}`) === "1";
  } catch {
    return false;
  }
}

export function writeLocalPickerSeen(profileId: string | null | undefined, seen = true) {
  if (!profileId || typeof window === "undefined") return;
  try {
    if (seen) {
      window.localStorage.setItem(`${LOCAL_PICKER_SEEN_KEY_PREFIX}${profileId}`, "1");
    } else {
      window.localStorage.removeItem(`${LOCAL_PICKER_SEEN_KEY_PREFIX}${profileId}`);
    }
  } catch {
    // Storage optional; server state stays authoritative.
  }
}
