import { lazy, Suspense, useEffect } from "react";
import {
  closeAmityWidget,
  toggleAmityWidget,
  useAmityAvailability,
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

/** Amity AI trigger in the shared family bar across Foundry (signed-in), Alloy, and Glint Studio.
 * Opens the in-browser Amity dialog without a persistent floating corner bubble. */
export function AmityHeaderButton({
  surface,
  desktopVisible: _desktopVisible = true
}: {
  surface: AmityWidgetSurface;
  /** Kept for caller compatibility; the top-bar header button is always visible across viewports. */
  desktopVisible?: boolean;
}) {
  const open = useAmityWidgetOpen();
  const availability = useAmityAvailability(surface);
  if (!availability.enabled) return null;
  return (
    <button
      type="button"
      className="family-bar-icon family-bar-amity"
      data-surface={surface}
      aria-label={open ? "Close Amity AI" : "Open Amity AI"}
      title="Amity AI"
      aria-expanded={open}
      aria-controls="amity-widget-dialog"
      onClick={toggleAmityWidget}
    >
      <AmityAvatarMark />
    </button>
  );
}

/** Mounted once per authorized host shell (Foundry signed-in, Alloy, and Glint Studio). Lazily
 * mounts the in-browser dialog when toggled from `AmityHeaderButton`. */
export function AmityWidgetHost({
  surface,
  hideLauncher: _hideLauncher = true
}: {
  surface: AmityWidgetSurface;
  /** Kept for caller compatibility; the floating corner launcher has been replaced by the top-bar button. */
  hideLauncher?: boolean;
}) {
  const open = useAmityWidgetOpen();
  const availability = useAmityAvailability(surface);
  const allowed = availability.enabled;

  useEffect(() => {
    if (!allowed && open) closeAmityWidget();
  }, [allowed, open]);

  if (!allowed || !open) return null;

  return (
    <Suspense fallback={null}>
      <AmityWidgetDialog surface={surface} />
    </Suspense>
  );
}
