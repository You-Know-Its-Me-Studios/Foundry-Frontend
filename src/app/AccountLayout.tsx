import { Link, Outlet, useLocation } from "react-router-dom";
import { useLayoutEffect, useRef } from "react";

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
  const navigation = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const reveal = () => {
      const nav = navigation.current;
      const current = nav?.querySelector<HTMLElement>('[aria-current="page"]');
      if (!nav || !current || nav.scrollWidth <= nav.clientWidth) return;
      const area = nav.getBoundingClientRect(),
        item = current.getBoundingClientRect();
      // Reveal only the horizontal destination strip; do not move page scroll or focus.
      if (item.left < area.left) nav.scrollLeft -= area.left - item.left + 12;
      else if (item.right > area.right)
        nav.scrollLeft += item.right - area.right + 12;
    };
    reveal();
    window.addEventListener("resize", reveal);
    return () => window.removeEventListener("resize", reveal);
  }, [pathname]);
  return (
    <>
      <nav
        ref={navigation}
        className="account-navigation"
        aria-label="Profile and Account"
      >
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
