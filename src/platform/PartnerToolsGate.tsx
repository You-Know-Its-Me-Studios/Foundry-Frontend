import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { PageLoader } from "../components/loading/Loaders";
import { PARTNER_TOOLS_FEATURE, usePlatformState } from "./state";

/** Partner tools stay hidden until the partner-tools flag is turned on in the local Admin app. */
export function PartnerToolsGate({ children }: { children: ReactNode }) {
  const platform = usePlatformState();
  if (!platform) return <PageLoader label="Loading tools" />;
  return platform.features.includes(PARTNER_TOOLS_FEATURE) ? <>{children}</> : <Navigate replace to="/learning" />;
}
