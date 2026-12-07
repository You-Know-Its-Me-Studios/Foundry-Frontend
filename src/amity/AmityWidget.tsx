import { lazy, Suspense, useEffect } from "react";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import {
  closeAmityWidget,
  toggleAmityWidget,
  useAmityWidgetOpen,
  type AmityWidgetSurface
} from "./amityWidgetStore";
import "./amity-widget.css";

const AmityWidgetDialog = lazy(() =>
  import("./AmityWidgetDialog").then(module => ({ default: module.AmityWidgetDialog }))
);

function AmityAvatarMark() {
  return (
    <img
      src="/media/amity-ai.png"
      alt=""
      aria-hidden="true"
      className="amity-launcher-avatar"
      width={22}
      height={22}
    />
  );
}

/** Amity in the family bar of apps that mount the floating widget (Foundry, Glint Arcade, and
 * Glint Studio). Hidden on desktop (>=720px) where the bottom-right floating launcher is visible;
 * shown on mobile (<720px) where the floating launcher is hidden. */
export function AmityHeaderButton({ surface }: { surface: AmityWidgetSurface }) {
  const open = useAmityWidgetOpen();
  const { account, mfaChallenge } = useApp();
  if (!account || mfaChallenge) return null;
  return (
    <button
      type="button"
      className="family-bar-icon family-bar-amity amity-mobile-header-btn"
      data-surface={surface}
      aria-label={open ? "Close Amity AI" : "Open Amity AI"}
      aria-expanded={open}
      aria-controls="amity-widget-dialog"
      onClick={toggleAmityWidget}
    >
      <AmityAvatarMark />
    </button>
  );
}

/** Amity in Alloy's family bar, where Amity is a conversation of its own: the same mark, as a link. */
export function AmityHeaderLink({ to, current }: { to: string; current?: boolean }) {
  return (
    <Link
      className="family-bar-icon family-bar-amity"
      to={to}
      aria-label="Amity AI"
      aria-current={current ? "page" : undefined}
    >
      <AmityAvatarMark />
    </Link>
  );
}

/** Mounted once per host shell (Foundry, Glint Arcade, or Glint Studio). Renders the desktop
 * bottom-right floating launcher and lazily mounts the dialog when opened. */
export function AmityWidgetHost({ surface }: { surface: AmityWidgetSurface }) {
  const open = useAmityWidgetOpen();
  const { account, mfaChallenge } = useApp();
  const allowed = Boolean(account && !mfaChallenge);

  useEffect(() => {
    if (!allowed && open) closeAmityWidget();
  }, [allowed, open]);

  if (!allowed) return null;

  return (
    <>
      {!open && (
        <button
          type="button"
          className="amity-floating-launcher"
          data-surface={surface}
          aria-label="Open Amity AI"
          aria-expanded={false}
          aria-controls="amity-widget-dialog"
          onClick={toggleAmityWidget}
        >
          <AmityAvatarMark />
          <span>Amity AI</span>
        </button>
      )}
      {open && (
        <Suspense fallback={null}>
          <AmityWidgetDialog surface={surface} />
        </Suspense>
      )}
    </>
  );
}
