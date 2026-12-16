import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties
} from "react";
import { useLocation } from "react-router-dom";
import {
  ArrowRight,
  ClipboardText,
  Code,
  GameController,
  MagnifyingGlass,
  WarningCircle,
  X
} from "@/components/icons";
import { useApp, usePerson } from "../app/state";
import { useNavigate } from "../components/ApplicationNavigation";
import {
  PackageXRayBadge,
  PROOFLINE_APPROVED_LABEL,
  ProoflineBadge
} from "../components/BrandMarks";
import { setTourRailExpanded } from "../components/shell/railState";
import { onboardingApi, type TourStatus } from "./api";
import { FirstVisitPicker } from "./FirstVisitPicker";
import {
  GUIDED_TOUR_STEPS,
  PROJECT_ALTERNATIVES_DESKTOP,
  PROJECT_ALTERNATIVES_MOBILE,
  PROOFLINE_MILESTONES,
  SPACE_ROWS,
  WORKSPACE_CHIPS,
  XRAY_CHECKS,
  type TourPlacement,
  type TourStepDef
} from "./tourSteps";
import {
  clearTourTargetPath,
  closeGuidedTour,
  dismissHelpNudge,
  openFirstVisitPicker,
  readLocalPickerSeen,
  setTourStepIndex,
  startGuidedTour,
  useOnboardingOverlayState,
  writeLocalPickerSeen,
  writeLocalTourStatus
} from "./tourStore";
import "./guided-tour.css";

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

function isMobileViewport(): boolean {
  if (typeof window === "undefined") return false;
  if (typeof window.matchMedia === "function") {
    return window.matchMedia("(max-width: 959px)").matches;
  }
  return window.innerWidth < 960;
}

function isVisibleElement(node: Element | null): node is HTMLElement {
  if (!(node instanceof HTMLElement)) return false;
  const style = window.getComputedStyle(node);
  if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
    return false;
  }
  const rect = node.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function findTargetElement(selectors: readonly string[]): HTMLElement | null {
  for (const selector of selectors) {
    const matches = document.querySelectorAll(selector);
    for (const node of matches) {
      if (node.closest(".guided-tour-root")) continue;
      if (isVisibleElement(node)) return node;
    }
  }
  return null;
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.max(min, Math.min(value, max));
}

function computePopoverGeometry(
  rect: RectBox | null,
  preferred: TourPlacement,
  popoverWidth: number,
  popoverHeight: number
): {
  placement: TourPlacement;
  top: number;
  left: number;
  arrowX?: number;
  arrowY?: number;
} {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const margin = 12;
  const gap = 14;

  if (!rect || preferred === "center") {
    return {
      placement: "center",
      top: clamp(Math.round((vh - popoverHeight) / 2), margin, vh - popoverHeight - margin),
      left: clamp(Math.round((vw - popoverWidth) / 2), margin, vw - popoverWidth - margin)
    };
  }

  let placement: TourPlacement = preferred;
  const spaceRight = vw - (rect.left + rect.width) - margin;
  const spaceBottom = vh - (rect.top + rect.height) - margin;
  const spaceTop = rect.top - margin;

  if (placement === "right" && spaceRight < popoverWidth + gap) {
    placement = spaceBottom >= popoverHeight + gap ? "bottom" : spaceTop >= popoverHeight + gap ? "top" : "center";
  } else if (placement === "bottom" && spaceBottom < popoverHeight + gap && spaceTop > spaceBottom) {
    placement = "top";
  } else if (placement === "top" && spaceTop < popoverHeight + gap && spaceBottom > spaceTop) {
    placement = "bottom";
  }

  if (placement === "right") {
    const left = clamp(rect.left + rect.width + gap, margin, vw - popoverWidth - margin);
    const idealTop =
      rect.height > popoverHeight
        ? rect.top + 8
        : rect.top + rect.height / 2 - Math.min(popoverHeight / 2, 120);
    const top = clamp(Math.round(idealTop), margin, vh - popoverHeight - margin);
    const targetCenterY = rect.top + Math.min(rect.height / 2, 140);
    const arrowY = clamp(Math.round(targetCenterY - top - 6), 20, Math.max(20, popoverHeight - 32));
    return { placement, top, left, arrowY };
  }

  if (placement === "bottom") {
    const top = clamp(Math.round(rect.top + rect.height + gap), margin, vh - popoverHeight - margin);
    const targetCenterX = rect.left + rect.width / 2;
    const idealLeft =
      targetCenterX > vw * 0.65
        ? rect.left + rect.width - popoverWidth
        : targetCenterX - popoverWidth / 2;
    const left = clamp(Math.round(idealLeft), margin, vw - popoverWidth - margin);
    const arrowX = clamp(Math.round(targetCenterX - left - 6), 20, Math.max(20, popoverWidth - 32));
    return { placement, top, left, arrowX };
  }

  if (placement === "top") {
    const top = clamp(Math.round(rect.top - gap - popoverHeight), margin, vh - popoverHeight - margin);
    const targetCenterX = rect.left + rect.width / 2;
    const left = clamp(Math.round(targetCenterX - popoverWidth / 2), margin, vw - popoverWidth - margin);
    const arrowX = clamp(Math.round(targetCenterX - left - 6), 20, Math.max(20, popoverWidth - 32));
    return { placement, top, left, arrowX };
  }

  return {
    placement: "center",
    top: clamp(Math.round((vh - popoverHeight) / 2), margin, vh - popoverHeight - margin),
    left: clamp(Math.round((vw - popoverWidth) / 2), margin, vw - popoverWidth - margin)
  };
}

function StepBody({
  step,
  mobile
}: {
  step: TourStepDef;
  mobile: boolean;
}) {
  const variant = mobile ? step.mobile : step.desktop;
  switch (step.kind) {
    case "spaces":
      return (
        <>
          {variant.body && <p className="guided-tour-body">{variant.body}</p>}
          <div className="guided-tour-table" role="list">
            {SPACE_ROWS.map(row => (
              <div className="guided-tour-space-row" role="listitem" key={row.name}>
                <span className="guided-tour-space-name">{row.name}</span>
                <span className="guided-tour-space-desc">{row.summary}</span>
              </div>
            ))}
          </div>
          <p className="guided-tour-footnote">Global search covers all four areas.</p>
        </>
      );
    case "project": {
      const rows = mobile ? PROJECT_ALTERNATIVES_MOBILE : PROJECT_ALTERNATIVES_DESKTOP;
      return (
        <>
          {variant.body && <p className="guided-tour-body">{variant.body}</p>}
          <p className="guided-tour-sublabel">Other areas</p>
          <div className="guided-tour-table" role="list">
            {rows.map(row => (
              <div className="guided-tour-map-row" role="listitem" key={row.need}>
                <span className="guided-tour-map-need">{row.need}</span>
                <span className="guided-tour-path-pill">{row.where}</span>
              </div>
            ))}
          </div>
        </>
      );
    }
    case "workspace":
      return (
        <>
          {variant.body && <p className="guided-tour-body">{variant.body}</p>}
          <div className="guided-tour-chips">
            {WORKSPACE_CHIPS.map(label => (
              <span className="guided-tour-chip" key={label}>
                {label}
              </span>
            ))}
          </div>
          <div className="guided-tour-note-box">
            <WarningCircle className="guided-tour-note-icon" size={16} aria-hidden="true" />
            <span>
              <strong>Separate from Glint Studio &amp; SDK,</strong> which is used to upload HTML5
              and WebGL builds.
            </span>
          </div>
        </>
      );
    case "build-doors":
      return (
        <>
          {variant.body && <p className="guided-tour-body">{variant.body}</p>}
          <div className="guided-tour-doors">
            <div className="guided-tour-door">
              <span className="guided-tour-door-icon guided-tour-door-icon-accent" aria-hidden="true">
                {mobile ? <Code size={16} /> : <GameController size={16} />}
              </span>
              <div className="guided-tour-door-copy">
                <span className="guided-tour-door-title">Publish a browser game</span>
                <span className="guided-tour-path-pill">
                  {mobile ? "More › Glint › Studio & SDK" : "Glint › Studio & SDK"}
                </span>
                <p className="guided-tour-door-text">
                  Upload HTML5 or WebGL builds with cloud saves, leaderboards, and multiplayer
                  Rooms.
                </p>
              </div>
            </div>
            <div className="guided-tour-door">
              <span className="guided-tour-door-icon" aria-hidden="true">
                <ClipboardText size={16} />
              </span>
              <div className="guided-tour-door-copy">
                <span className="guided-tour-door-title">Run a playtest</span>
                <span className="guided-tour-path-pill">
                  {mobile ? "More › Foundry › UX Testing" : "Foundry › UX Testing"}
                </span>
                <p className="guided-tour-door-text">
                  Test Glint, web, TestFlight, APK, or desktop ZIP builds with human testers. $0
                  Foundry cut on tester payouts.
                </p>
              </div>
            </div>
          </div>
        </>
      );
    case "xray":
      return (
        <>
          {variant.body && <p className="guided-tour-body">{variant.body}</p>}
          <p className="guided-tour-sublabel">Report contents</p>
          <div className="guided-tour-xray-grid">
            {XRAY_CHECKS.map(item => (
              <span className="guided-tour-xray-item" key={item}>
                {item}
              </span>
            ))}
          </div>
          <p className="guided-tour-footnote">
            Static inspection summary, not a security guarantee.
          </p>
        </>
      );
    case "proofline":
      return (
        <>
          {variant.body && <p className="guided-tour-body">{variant.body}</p>}
          <p className="guided-tour-sublabel">How it is earned</p>
          <div className="guided-tour-xray-grid">
            {PROOFLINE_MILESTONES.map(item => (
              <span className="guided-tour-xray-item" key={item}>
                {item}
              </span>
            ))}
          </div>
          <p className="guided-tour-footnote">
            Earned automatically and cannot be bought. Track progress in Profile Settings.
          </p>
        </>
      );
    case "replay":
      return (
        <>
          {variant.body && <p className="guided-tour-body">{variant.body}</p>}
          <div className="guided-tour-shortcut">
            <span className="guided-tour-kbd" aria-hidden="true">
              {mobile ? <MagnifyingGlass size={15} /> : "/"}
            </span>
            <span>
              {mobile
                ? "Use search to find projects, people, games, and tools across all four areas."
                : "Press / anywhere to search projects, people, games, and tools."}
            </span>
          </div>
        </>
      );
  }
}

/** Non-blocking Page 11 popover anchored beneath the top-right Help (?) button after skipping. */
function HelpNudge() {
  const overlay = useOnboardingOverlayState();
  const cardRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [coords, setCoords] = useState<{ top: number; left: number; arrowX: number } | null>(null);

  useLayoutEffect(() => {
    if (!overlay.nudgeOpen || overlay.pickerOpen || overlay.tourOpen) {
      setCoords(null);
      return;
    }
    const place = () => {
      const anchor = document.querySelector<HTMLElement>(".family-bar-help");
      const width = Math.min(304, window.innerWidth - 24);
      if (!anchor || !isVisibleElement(anchor)) {
        setCoords({
          top: 58,
          left: Math.max(12, window.innerWidth - width - 12),
          arrowX: Math.max(20, width - 36)
        });
        return;
      }
      const box = anchor.getBoundingClientRect();
      const top = Math.round(box.bottom + 12);
      const left = clamp(
        Math.round(box.right - width + 10),
        12,
        window.innerWidth - width - 12
      );
      const arrowX = clamp(
        Math.round(box.left + box.width / 2 - left - 6),
        20,
        Math.max(20, width - 28)
      );
      setCoords({ top, left, arrowX });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [overlay.nudgeOpen, overlay.pickerOpen, overlay.tourOpen]);

  useEffect(() => {
    if (!overlay.nudgeOpen || overlay.pickerOpen || overlay.tourOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (cardRef.current?.contains(target)) return;
      if (target.closest(".family-bar-help")) return;
      dismissHelpNudge();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        dismissHelpNudge();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [overlay.nudgeOpen, overlay.pickerOpen, overlay.tourOpen]);

  if (!overlay.nudgeOpen || overlay.pickerOpen || overlay.tourOpen || !coords) return null;

  return (
    <div
      ref={cardRef}
      role="dialog"
      aria-labelledby={titleId}
      className="help-nudge-popover"
      data-testid="help-tour-nudge"
      data-shortcut-boundary
      style={
        {
          top: `${coords.top}px`,
          left: `${coords.left}px`,
          "--nudge-arrow-x": `${coords.arrowX}px`
        } as CSSProperties
      }
    >
      <span className="help-nudge-arrow" aria-hidden="true" />
      <h2 id={titleId} className="help-nudge-title">
        Tour available in Help
      </h2>
      <p className="help-nudge-body">
        Reopen the tour or start picker anytime from Help.
      </p>
      <div className="help-nudge-actions">
        <button
          type="button"
          className="guided-tour-btn-back"
          onClick={() => dismissHelpNudge()}
        >
          Got it
        </button>
        <button
          type="button"
          className="guided-tour-btn-next"
          onClick={() => startGuidedTour({ source: "manual", stepIndex: 0 })}
        >
          Start tour
        </button>
      </div>
    </div>
  );
}

/** Coordinates first-visit intent picker, 7-step Shepherd.js-style guided tour, and
 * post-skip Help nudge across the unified Foundry shell. */
export function GuidedTourHost() {
  const overlay = useOnboardingOverlayState();
  const person = usePerson();
  const { resources } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const maskId = useId();
  const titleId = useId();
  const tourRootRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const autoCheckedProfileRef = useRef<string | null>(null);
  const scrolledTargetRef = useRef<{ stepKey: string; node: HTMLElement | null } | null>(null);
  const fallbackNavigatedStepRef = useRef<string | null>(null);

  const [mobile, setMobile] = useState<boolean>(isMobileViewport);
  const [spotlightRect, setSpotlightRect] = useState<RectBox | null>(null);
  const [popoverSize, setPopoverSize] = useState<{ width: number; height: number }>({
    width: 392,
    height: 320
  });

  // Navigate to targetPath before measuring step 0 (e.g. moving from /welcome to /).
  useEffect(() => {
    if (!overlay.tourOpen || !overlay.tourTargetPath) return;
    if (location.pathname !== overlay.tourTargetPath) {
      navigate(overlay.tourTargetPath, { replace: true });
    }
    clearTourTargetPath();
  }, [overlay.tourOpen, overlay.tourTargetPath, location.pathname, navigate]);

  // Auto-open the first-visit intent picker ONCE for brand-new accounts landing on `/`
  // who have neither completed onboarding nor created any active work.
  useEffect(() => {
    if (!person?.id) return;
    if (location.pathname !== "/") return;
    if (overlay.pickerOpen || overlay.tourOpen) return;
    if (autoCheckedProfileRef.current === person.id) return;
    if (readLocalPickerSeen(person.id)) {
      autoCheckedProfileRef.current = person.id;
      return;
    }

    const controller = new AbortController();
    void onboardingApi
      .status(controller.signal)
      .then(status => {
        if (controller.signal.aborted) return;
        autoCheckedProfileRef.current = person.id;
        if (status.onboardingComplete || status.hasActiveWork) {
          writeLocalPickerSeen(person.id, true);
          return;
        }
        openFirstVisitPicker({ source: "auto" });
      })
      .catch(() => {
        // Non-blocking: failed onboarding check must never disrupt Discover.
      });
    return () => controller.abort();
  }, [person?.id, location.pathname, overlay.pickerOpen, overlay.tourOpen]);

  // Temporarily expand collapsed/theater desktop rail while the tour runs so sidebar targets are visible.
  useEffect(() => {
    if (!overlay.tourOpen) {
      setTourRailExpanded(false);
      scrolledTargetRef.current = null;
      fallbackNavigatedStepRef.current = null;
      return;
    }
    setTourRailExpanded(true);
    return () => setTourRailExpanded(false);
  }, [overlay.tourOpen]);

  const currentStep = GUIDED_TOUR_STEPS[overlay.stepIndex] ?? GUIDED_TOUR_STEPS[0];
  const currentVariant = mobile ? currentStep.mobile : currentStep.desktop;

  // If a step targets an in-page mark (such as Package X-Ray) that is absent on the current page,
  // navigate once to its fallback route so the user can see the real icon in place.
  useEffect(() => {
    if (!overlay.tourOpen) {
      fallbackNavigatedStepRef.current = null;
      return;
    }
    if (fallbackNavigatedStepRef.current && fallbackNavigatedStepRef.current !== currentStep.id) {
      fallbackNavigatedStepRef.current = null;
    }
    if (overlay.tourTargetPath || !currentStep.fallbackPath) return;
    const isMob = isMobileViewport();
    const variant = isMob ? currentStep.mobile : currentStep.desktop;
    if (findTargetElement(variant.selectors)) return;
    if (location.pathname === currentStep.fallbackPath) return;
    if (fallbackNavigatedStepRef.current === currentStep.id) return;
    fallbackNavigatedStepRef.current = currentStep.id;
    navigate(currentStep.fallbackPath);
  }, [overlay.tourOpen, overlay.tourTargetPath, currentStep, location.pathname, navigate]);

  const measureTarget = useCallback(() => {
    const isMob = isMobileViewport();
    setMobile(isMob);
    if (!overlay.tourOpen) {
      setSpotlightRect(null);
      return;
    }
    const step = GUIDED_TOUR_STEPS[overlay.stepIndex] ?? GUIDED_TOUR_STEPS[0];
    const variant = isMob ? step.mobile : step.desktop;
    const node = findTargetElement(variant.selectors);
    if (!node) {
      setSpotlightRect(null);
      return;
    }
    // For in-page trust marks (Package X-Ray, Proofline), scroll the resolved target into view once.
    const stepKey = `${step.id}:${isMob ? "m" : "d"}`;
    if (step.kind === "xray" || step.kind === "proofline") {
      if (scrolledTargetRef.current?.stepKey !== stepKey || scrolledTargetRef.current.node !== node) {
        scrolledTargetRef.current = { stepKey, node };
        const initialBox = node.getBoundingClientRect();
        if (
          (initialBox.top < 72 || initialBox.bottom > window.innerHeight - 160) &&
          typeof node.scrollIntoView === "function"
        ) {
          node.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior });
        }
      }
    } else if (step.kind === "replay" && scrolledTargetRef.current?.stepKey !== stepKey) {
      scrolledTargetRef.current = { stepKey, node };
      if (window.scrollY > 0 && typeof window.scrollTo === "function") {
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      }
    }
    const box = node.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0) {
      setSpotlightRect(null);
      return;
    }
    const pad = variant.spotlightPadding ?? 4;
    const nextRect: RectBox = {
      top: Math.max(2, Math.round(box.top - pad)),
      left: Math.max(2, Math.round(box.left - pad)),
      width: Math.round(box.width + pad * 2),
      height: Math.round(box.height + pad * 2)
    };
    setSpotlightRect(prev =>
      prev &&
      prev.top === nextRect.top &&
      prev.left === nextRect.left &&
      prev.width === nextRect.width &&
      prev.height === nextRect.height
        ? prev
        : nextRect
    );
  }, [overlay.tourOpen, overlay.stepIndex]);

  useLayoutEffect(() => {
    if (!overlay.tourOpen) return;
    measureTarget();
    const raf = window.requestAnimationFrame(measureTarget);
    const onViewportChange = () => measureTarget();
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("scroll", onViewportChange, true);

    // Watch for async route content (e.g. Marketplace cards after navigating for Step 5)
    // so the spotlight locks onto the in-page badge as soon as it mounts.
    let observer: MutationObserver | undefined;
    let mutationRaf: number | null = null;
    if (
      typeof MutationObserver !== "undefined" &&
      (currentStep.kind === "xray" || currentStep.kind === "proofline")
    ) {
      observer = new MutationObserver(records => {
        const externalMutation = records.some(
          record =>
            !(record.target instanceof Node && tourRootRef.current?.contains(record.target))
        );
        if (!externalMutation || mutationRaf !== null) return;
        mutationRaf = window.requestAnimationFrame(() => {
          mutationRaf = null;
          measureTarget();
        });
      });
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class", "style", "hidden", "data-earned"]
      });
    }

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("scroll", onViewportChange, true);
      observer?.disconnect();
      if (mutationRaf !== null) window.cancelAnimationFrame(mutationRaf);
    };
  }, [overlay.tourOpen, overlay.stepIndex, currentStep.kind, location.pathname, measureTarget]);

  useLayoutEffect(() => {
    if (!overlay.tourOpen || !popoverRef.current) return;
    const measurePopover = () => {
      const node = popoverRef.current;
      if (!node) return;
      const w = node.offsetWidth || 392;
      const h = node.offsetHeight || 320;
      setPopoverSize(prev => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    measurePopover();
    const observer =
      typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measurePopover);
    observer?.observe(popoverRef.current);
    return () => observer?.disconnect();
  }, [overlay.tourOpen, overlay.stepIndex, mobile, overlay.pendingGoal]);

  const persistTourStatus = useCallback(
    (status: TourStatus) => {
      writeLocalTourStatus(person?.id, status);
      if (person?.id) {
        void onboardingApi
          .saveTourState(status)
          .then(() => {
            resources.invalidate(key => key.startsWith("onboarding:"));
          })
          .catch(() => {
            // Local status protects against repeated prompts if offline.
          });
      }
    },
    [person?.id, resources]
  );

  const handleDismissTour = useCallback(() => {
    const cameFromPicker = overlay.tourSource === "picker";
    writeLocalPickerSeen(person?.id, true);
    persistTourStatus("dismissed");
    closeGuidedTour({ showNudge: cameFromPicker });
    if (cameFromPicker && person?.id) {
      void onboardingApi.saveGoal({ primaryGoal: "explore" }).catch(() => {});
    }
  }, [overlay.tourSource, person?.id, persistTourStatus]);

  const handleCompleteTour = useCallback(() => {
    const pendingGoal = overlay.pendingGoal;
    writeLocalPickerSeen(person?.id, true);
    persistTourStatus("completed");
    closeGuidedTour({ showNudge: false });
    if (pendingGoal) {
      if (person?.id) {
        void onboardingApi
          .saveGoal({ primaryGoal: pendingGoal.backendGoal })
          .then(() => {
            resources.invalidate(key => key.startsWith("onboarding:"));
          })
          .catch(() => {});
      }
      navigate(pendingGoal.destinationPath);
    } else if (overlay.tourSource === "picker" && person?.id) {
      void onboardingApi
        .saveGoal({ primaryGoal: "explore" })
        .then(() => {
          resources.invalidate(key => key.startsWith("onboarding:"));
        })
        .catch(() => {});
    }
  }, [overlay.pendingGoal, overlay.tourSource, person?.id, persistTourStatus, resources, navigate]);

  useEffect(() => {
    if (!overlay.tourOpen) return;
    popoverRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        handleDismissTour();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        if (overlay.stepIndex < GUIDED_TOUR_STEPS.length - 1) {
          setTourStepIndex(overlay.stepIndex + 1);
        } else {
          handleCompleteTour();
        }
      } else if (event.key === "ArrowLeft" && overlay.stepIndex > 0) {
        event.preventDefault();
        setTourStepIndex(overlay.stepIndex - 1);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [overlay.tourOpen, overlay.stepIndex, handleDismissTour, handleCompleteTour]);

  const isFirst = overlay.stepIndex === 0;
  const isLast = overlay.stepIndex === GUIDED_TOUR_STEPS.length - 1;
  const showInlineMark =
    !spotlightRect && (currentStep.kind === "xray" || currentStep.kind === "proofline");
  const geometry = overlay.tourOpen
    ? computePopoverGeometry(
        spotlightRect,
        currentVariant.placement,
        popoverSize.width,
        popoverSize.height
      )
    : null;

  return (
    <>
      <FirstVisitPicker />
      <HelpNudge />
      {overlay.tourOpen && geometry && (
        <div ref={tourRootRef} className="guided-tour-root" data-testid="guided-tour">
          <svg
            className="guided-tour-scrim"
            aria-hidden="true"
            onClick={handleDismissTour}
          >
            <defs>
              <mask id={maskId}>
                <rect x="0" y="0" width="100%" height="100%" fill="white" />
                {spotlightRect && (
                  <rect
                    x={spotlightRect.left}
                    y={spotlightRect.top}
                    width={spotlightRect.width}
                    height={spotlightRect.height}
                    rx="0"
                    ry="0"
                    fill="black"
                  />
                )}
              </mask>
            </defs>
            <rect
              className="guided-tour-scrim-fill"
              x="0"
              y="0"
              width="100%"
              height="100%"
              mask={`url(#${maskId})`}
            />
          </svg>

          {spotlightRect && (
            <div
              className="guided-tour-ring"
              aria-hidden="true"
              style={{
                top: `${spotlightRect.top}px`,
                left: `${spotlightRect.left}px`,
                width: `${spotlightRect.width}px`,
                height: `${spotlightRect.height}px`
              }}
            />
          )}

          <div
            ref={popoverRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className="guided-tour-popover"
            data-placement={geometry.placement}
            data-step-id={currentStep.id}
            data-shortcut-boundary
            style={
              {
                top: `${geometry.top}px`,
                left: `${geometry.left}px`,
                ...(geometry.arrowX !== undefined ? { "--tour-arrow-x": `${geometry.arrowX}px` } : {}),
                ...(geometry.arrowY !== undefined ? { "--tour-arrow-y": `${geometry.arrowY}px` } : {})
              } as CSSProperties
            }
          >
            <span className="guided-tour-arrow" aria-hidden="true" />
            <div className="guided-tour-inner">
              <div className="guided-tour-head">
                <p className="guided-tour-counter">
                  Quick tour · {overlay.stepIndex + 1} of {GUIDED_TOUR_STEPS.length}
                </p>
                <button
                  type="button"
                  className="guided-tour-close"
                  aria-label="Close tour"
                  onClick={handleDismissTour}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>

              <div className="guided-tour-title-row">
                {showInlineMark && (
                  <span
                    className="guided-tour-title-mark"
                    data-testid={`tour-inline-mark-${currentStep.kind}`}
                  >
                    {currentStep.kind === "xray" ? (
                      <PackageXRayBadge size="icon" iconSize={20} label="" title="Package X-Ray" />
                    ) : (
                      <ProoflineBadge
                        size="icon"
                        earned
                        iconSize={20}
                        label=""
                        title={PROOFLINE_APPROVED_LABEL}
                      />
                    )}
                  </span>
                )}
                <h2 id={titleId} className="guided-tour-title">
                  {currentVariant.title}
                </h2>
              </div>

              <StepBody step={currentStep} mobile={mobile} />

              {isLast && overlay.pendingGoal ? (
                <div className="guided-tour-foot guided-tour-foot-final">
                  <button
                    type="button"
                    className="guided-tour-btn-back"
                    onClick={() => setTourStepIndex(overlay.stepIndex - 1)}
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    className="guided-tour-btn-next guided-tour-btn-goal"
                    onClick={handleCompleteTour}
                  >
                    <span>Go to {overlay.pendingGoal.destinationLabel}</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <div className="guided-tour-foot">
                  <div className="guided-tour-progress" role="group" aria-label="Tour progress">
                    {GUIDED_TOUR_STEPS.map((step, index) => (
                      <button
                        key={step.id}
                        type="button"
                        className="guided-tour-dot"
                        data-active={index <= overlay.stepIndex ? "true" : undefined}
                        aria-label={`Go to step ${index + 1} of ${GUIDED_TOUR_STEPS.length}`}
                        aria-current={index === overlay.stepIndex ? "step" : undefined}
                        onClick={() => setTourStepIndex(index)}
                      />
                    ))}
                  </div>
                  <div className="guided-tour-actions">
                    {!isFirst && (
                      <button
                        type="button"
                        className="guided-tour-btn-back"
                        onClick={() => setTourStepIndex(overlay.stepIndex - 1)}
                      >
                        Back
                      </button>
                    )}
                    <button
                      type="button"
                      className="guided-tour-btn-next"
                      onClick={() => {
                        if (isLast) {
                          handleCompleteTour();
                        } else {
                          setTourStepIndex(overlay.stepIndex + 1);
                        }
                      }}
                    >
                      {isLast ? "Done" : "Next"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
