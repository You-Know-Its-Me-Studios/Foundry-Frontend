import { Link, Outlet, useLocation } from "react-router-dom";

const destinations = [
  ["/workspace/settings", "Profile & Privacy"],
  ["/workspace/account", "Account & Sign-In"],
  ["/workspace/security", "Security"],
  ["/workspace/goals", "Goals & Setup"],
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
  return (
    <>
      <nav className="account-navigation" aria-label="Profile and Account">
        {destinations.map(([to, label]) => (
          <Link
            key={to}
            to={to}
            aria-current={
              normalizedPath(pathname) === to ||
              (to === "/workspace/publishing" &&
                pathname.startsWith("/workspace/portfolio/"))
                ? "page"
                : undefined
            }
          >
            {label}
          </Link>
        ))}
      </nav>
      <Outlet />
    </>
  );
}
