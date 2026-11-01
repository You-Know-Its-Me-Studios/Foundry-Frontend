import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useExpansion } from "../app/expansion";
import { useApp, usePerson } from "../app/state";
import { isLocalMockMode, request } from "../services/api";
import type { Profile } from "../domain/models";

export type Goal = NonNullable<Profile["intentions"]>[number];
export type SetupDraft = Pick<Profile, "headline" | "bio" | "disciplines" | "visibility">;
export type SetupStep = "goals" | "email" | "profile" | "identity" | "seller-agreement" | "storefront" | "finish";
export type SetupInput = { goals: Goal[]; profile: SetupDraft; legalName?: string; storefront?: { name: string; handle: string } };
export type SetupState = {
  profileId: string; revision: number; input: SetupInput; required: boolean; complete: boolean; activeStep: SetupStep;
  options: { id: Goal; label: string; description: string; href: string }[];
  steps: { id: SetupStep; label: string; complete: boolean; available: boolean; detail?: string }[];
  history: Record<string, string>;
};
export type SetupSave = { revision: number; requestId: string; action: "draft" | "continue"; step: SetupStep; goals?: Goal[]; profile?: SetupDraft; legalName?: string; storefront?: { name: string; handle: string } };
export const setupServices = {
  state: () => request<SetupState>("/workspace/onboarding"),
  save: (input: SetupSave) => request<SetupState>("/workspace/onboarding", "PUT", input),
};
const Context = createContext<ReturnType<typeof useExpansion<SetupState | undefined>> | null>(null);
export function OnboardingProvider({ children }: { children: ReactNode }) {
  const person = usePerson(), { account } = useApp(), required = account?.onboardingRequired === true;
  const state = useExpansion(`onboarding:${person?.id || "public"}:${required}`, () => person && required && !isLocalMockMode ? setupServices.state() : Promise.resolve(undefined));
  useEffect(() => {
    if (!person || !required || isLocalMockMode) return;
    const changed = () => { void state.refresh({ background: true, reportError: true }); };
    window.addEventListener("focus", changed);
    return () => window.removeEventListener("focus", changed);
  }, [person?.id, required, state.refresh]);
  useEffect(() => { if (required && person && !isLocalMockMode) void state.refresh({ background: true, reportError: true }); }, [account?.identityRevision, account?.emailVerified]);
  return <Context.Provider value={state}>{children}</Context.Provider>;
}
export function useOnboarding() {
  const value = useContext(Context);
  if (!value) throw new Error("OnboardingProvider is missing");
  return value;
}
