import { Outlet, useLocation } from "react-router-dom";
import { SectionNavigation } from "../components/SectionNavigation";

const destinations = [
  ["/workspace/settings", "Profile & Privacy"],
  ["/workspace/account", "Account & Sign-In"],
  ["/workspace/security", "Security"],
  ["/workspace/notifications/preferences", "Notification Preferences"],
  ["/workspace/billing", "Billing & Introductions"],
  ["/workspace/publishing", "Portfolio Publishing"],
] as const;

const normalizedPath = (pathname: string) => pathname.replace(/\/+$/, "");

export function isAccountDestination(pathname: string) {
  if (pathname.startsWith("/workspace/portfolio/")) return true;
  return destinations.some(([path]) => path === normalizedPath(pathname));
}

export function AccountLayout() {
  const { pathname } = useLocation();
  const current = pathname.startsWith("/workspace/portfolio/") ? "/workspace/publishing" : normalizedPath(pathname);
  return (
    <div className={`account-workspace${current === "/workspace/notifications/preferences" ? " account-workspace-preferences" : ""}`}>
      <SectionNavigation label="Profile and Account" value={current} items={destinations.map(([href, label]) => ({ value: href, href, label }))} />
      <Outlet />
    </div>
  );
}
