import { lazy, Suspense, useEffect } from "react";
import { useApp } from "../app/state";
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

/** Mobile-only (<720px) top-bar icon trigger for Amity AI. Hidden on desktop where the floating
 * bottom-right launcher sits. */
export function AmityHeaderButton({ surface }: { surface: AmityWidgetSurface }) {
  const open = useAmityWidgetOpen();
  const { account, mfaChallenge } = useApp();
  if (!account || mfaChallenge) return null;
  if (surface === "foundry" && account.onboardingRequired) return null;

  if (surface === "play") {
    return (
      <button
        type="button"
        className={`play-amity-header-btn amity-mobile-header-btn${open ? " is-open" : ""}`}
        aria-label={open ? "Close Amity AI" : "Open Amity AI"}
        aria-expanded={open}
        aria-controls="amity-widget-dialog"
        onClick={toggleAmityWidget}
      >
        <AmityAvatarMark />
      </button>
    );
  }

  if (surface === "play-studio") {
    return (
      <button
        type="button"
        className={`studio-amity-header-btn amity-mobile-header-btn${open ? " is-open" : ""}`}
        aria-label={open ? "Close Amity AI" : "Open Amity AI"}
        aria-expanded={open}
        aria-controls="amity-widget-dialog"
        onClick={toggleAmityWidget}
      >
        <AmityAvatarMark />
      </button>
    );
  }

  return (
    <span className="notification-menu amity-mobile-header-slot">
      <button
        type="button"
        className={`icon-button notification-link amity-mobile-header-btn${open ? " is-open" : ""}`}
        aria-label={open ? "Close Amity AI" : "Open Amity AI"}
        aria-expanded={open}
        aria-controls="amity-widget-dialog"
        onClick={toggleAmityWidget}
      >
        <AmityAvatarMark />
      </button>
    </span>
  );
}

/** Mounted once per host shell (Foundry, Play Arcade, or Glint Studio). Renders the desktop
 * bottom-right floating launcher and lazily mounts the dialog when opened. */
export function AmityWidgetHost({ surface }: { surface: AmityWidgetSurface }) {
  const open = useAmityWidgetOpen();
  const { account, mfaChallenge } = useApp();
  const allowed = Boolean(account && !mfaChallenge && (surface !== "foundry" || !account.onboardingRequired));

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
