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

/** Amity AI trigger in the shared family bar. Opens the in-browser floating widget across every
 * app. On apps with a bottom-right floating launcher (Foundry and Glint), this stays mobile-only;
 * pass `desktopVisible` (Alloy) to keep it in the navbar on desktop too. */
export function AmityHeaderButton({
  surface,
  desktopVisible = false
}: {
  surface: AmityWidgetSurface;
  desktopVisible?: boolean;
}) {
  const open = useAmityWidgetOpen();
  const { account, mfaChallenge } = useApp();
  if (!account || mfaChallenge) return null;
  return (
    <button
      type="button"
      className={
        desktopVisible
          ? "family-bar-icon family-bar-amity"
          : "family-bar-icon family-bar-amity amity-mobile-header-btn"
      }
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

/** Mounted once per host shell (Foundry, Alloy, Glint Arcade, or Glint Studio). Renders the
 * floating launcher (unless `hideLauncher` is set) and lazily mounts the in-browser dialog. */
export function AmityWidgetHost({
  surface,
  hideLauncher = false
}: {
  surface: AmityWidgetSurface;
  hideLauncher?: boolean;
}) {
  const open = useAmityWidgetOpen();
  const { account, mfaChallenge } = useApp();
  const allowed = Boolean(account && !mfaChallenge);

  useEffect(() => {
    if (!allowed && open) closeAmityWidget();
  }, [allowed, open]);

  if (!allowed) return null;

  return (
    <>
      {!open && !hideLauncher && (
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
