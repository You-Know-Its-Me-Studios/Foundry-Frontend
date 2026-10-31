import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useExpansion } from "../app/expansion";
import { usePerson } from "../app/state";
import { isLocalMockMode, request } from "../services/api";
import type { Profile } from "../domain/models";

export type Goal = NonNullable<Profile["intentions"]>[number];
export type SetupDraft = Pick<Profile, "headline" | "bio" | "disciplines" | "visibility">;
export type SetupState = {
  profileId: string; revision: number; goals: Goal[]; draft?: SetupDraft;
  options: { id: Goal; label: string; description: string; href: string }[];
  steps: { id: string; label: string; href: string; complete: boolean; optional?: boolean; detail?: string; firstCompletedAt?: string }[];
  history: Record<string, string>; complete: boolean;
};
export const setupServices = {
  state: () => request<SetupState>("/workspace/onboarding"),
  save: (input: { revision: number; requestId: string; goals: Goal[]; draft?: SetupDraft }) => request<SetupState>("/workspace/onboarding", "PUT", input),
  clearDraft: (revision: number) => request<SetupState>("/workspace/onboarding/draft", "DELETE", { revision }),
};
const Context = createContext<ReturnType<typeof useExpansion<SetupState | undefined>> | null>(null);
export function OnboardingProvider({ children }: { children: ReactNode }) {
  const person = usePerson();
  const state = useExpansion(`onboarding:${person?.id || "public"}`, () => person && !isLocalMockMode ? setupServices.state() : Promise.resolve(undefined));
  useEffect(() => {
    if (!person || isLocalMockMode) return;
    const changed = () => { void state.refresh({ background: true, reportError: true }); };
    window.addEventListener("foundry-onboarding-changed", changed);
    window.addEventListener("focus", changed);
    return () => { window.removeEventListener("foundry-onboarding-changed", changed); window.removeEventListener("focus", changed); };
  }, [person?.id, state.refresh]);
  return <Context.Provider value={state}>{children}</Context.Provider>;
}
export function useOnboarding() {
  const value = useContext(Context);
  if (!value) throw new Error("OnboardingProvider is missing");
  return value;
}
export function setupLink(href: string) {
  const url = new URL(href, "https://joinfoundry.xyz");
  url.searchParams.set("setup", "1");
  return `${url.pathname}${url.search}${url.hash}`;
}
