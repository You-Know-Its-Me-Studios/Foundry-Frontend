import { useApp } from "../app/state";
import { usePageResource } from "../app/usePageResource";
import { isDemoMode, request } from "../services/api";

/** The server's own decision. The browser only chooses what to show and connect. */
export type AlloyAccess = {
  /** Plus, Pro or an equivalent account entitlement. */
  full: boolean;
  /** An accepted offer with a surviving project membership. */
  active: boolean;
  fluxConversationId?: string;
};
export const ALLOY_ACCESS_KEY = "alloy-membership-access";

/** May open the Alloy workspace, fully or within active project collaborations. */
export const hasAlloyWorkspace = (access?: AlloyAccess) =>
  !!access && (access.full || access.active);
/** May hold a live connection. A retained Flux conversation keeps its own delivery. */
export const hasAlloyLive = (access?: AlloyAccess) =>
  hasAlloyWorkspace(access) || !!access?.fluxConversationId;

/** One shared read for navigation, the workspace boundary and live delivery. */
export function useAlloyAccess() {
  const { data, account } = useApp();
  const enabled =
    !isDemoMode &&
    !!data.session.profileId &&
    !account?.onboardingRequired &&
    account?.emailVerified !== false;
  const state = usePageResource<AlloyAccess>(
    ALLOY_ACCESS_KEY,
    signal => request<AlloyAccess>("/membership-tools/alloy-access", "GET", undefined, { signal }),
    { enabled }
  );
  return { ...state, enabled };
}
