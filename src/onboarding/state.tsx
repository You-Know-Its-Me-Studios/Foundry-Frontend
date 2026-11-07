import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useExpansion } from "../app/expansion";
import { useApp, usePerson } from "../app/state";
import { isLocalMockMode, request } from "../services/api";
import type { Profile } from "../domain/models";
import { currentApplication } from "../services/application";
import type { Application } from "../domain/application";
import { isAuthenticationPath } from "../domain/application";
import { useLocation } from "react-router-dom";

export type Goal = NonNullable<Profile["intentions"]>[number];
export type SetupDraft = Pick<
  Profile,
  "name" | "handle" | "headline" | "bio" | "disciplines" | "visibility"
> &
  Partial<Pick<Profile, "timezone" | "showTimezone">> & {
    avatarMediaId?: string | null;
  };
export type SetupStep =
  | "goals"
  | "email"
  | "profile"
  | "identity"
  | "seller-agreement"
  | "storefront"
  | "finish";
export type SalesIntent = "free" | "paid";
export type SetupInput = {
  goals: Goal[];
  salesIntent?: SalesIntent;
  profile: SetupDraft;
  legalName?: string;
  storefront?: { name: string; handle: string };
};
export type SetupState = {
  application: Application;
  profileId: string;
  revision: number;
  input: SetupInput;
  required: boolean;
  complete: boolean;
  activeStep: SetupStep;
  options: { id: Goal; label: string; description: string; href: string }[];
  steps: {
    id: SetupStep;
    label: string;
    complete: boolean;
    available: boolean;
    detail?: string;
  }[];
  history: Record<string, string>;
};
export type SetupSave = {
  revision: number;
  requestId: string;
  action: "draft" | "continue";
  step: SetupStep;
  goals?: Goal[];
  salesIntent?: SalesIntent;
  profile?: SetupDraft;
  legalName?: string;
  storefront?: { name: string; handle: string };
};
export const setupServices = {
  state: (application = currentApplication()) =>
    request<SetupState>("/workspace/onboarding", "GET", undefined, {
      application,
    }),
  save: (input: SetupSave, application = currentApplication()) =>
    request<SetupState>("/workspace/onboarding", "PUT", input, { application }),
};
const Context = createContext<ReturnType<
  typeof useExpansion<SetupState | undefined>
> | null>(null);
export function OnboardingProvider({ children }: { children: ReactNode }) {
  const person = usePerson(),
    { account } = useApp(),
    required = account?.onboardingRequired === true;
  const application = currentApplication();
  const location = useLocation(),
    setupRoute = ["/onboarding", "/alloy/onboarding"].includes(
      location.pathname,
    ),
    enabled =
      (required || setupRoute) && !isAuthenticationPath(location.pathname);
  const state = useExpansion<SetupState | undefined>(
    `onboarding:${application}:${person?.id || "public"}:${enabled}`,
    () => setupServices.state(application),
    {
      enabled: !!person && enabled && !isLocalMockMode,
      automatic: application !== "foundry",
    },
  );
  useEffect(() => {
    if (enabled && person && !isLocalMockMode)
      void state.refresh({ background: true, reportError: true });
  }, [enabled, account?.identityRevision, account?.emailVerified]);
  return <Context.Provider value={state}>{children}</Context.Provider>;
}
export function useOnboarding() {
  const value = useContext(Context);
  if (!value) throw new Error("OnboardingProvider is missing");
  return value;
}
