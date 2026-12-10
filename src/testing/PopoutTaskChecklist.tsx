import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowSquareOut, Check, Flag, Warning } from "@/components/icons";
import { formatDurationClock, type TestScenario } from "../services/testing";

interface DocumentPictureInPictureApi {
  requestWindow: (options?: { width?: number; height?: number }) => Promise<Window>;
  window?: Window | null;
}

declare global {
  interface Window {
    documentPictureInPicture?: DocumentPictureInPictureApi;
  }
}

export interface PopoutTaskChecklistProps {
  title: string;
  scenarios: TestScenario[];
  completedFlags: boolean[];
  sequential: boolean;
  unlockedStepIndex: number;
  isRecording: boolean;
  recordingElapsedSec: number;
  silentAlert: boolean;
  onSelectTask: (index: number) => void;
  onMarkBugMoment: () => void;
}

const POPOUT_STYLES = `
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 12px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    background: #0d1016;
    color: #eef2f7;
    font-size: 13px;
    line-height: 1.45;
  }
  .pop-shell { display: grid; gap: 10px; }
  .pop-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .pop-title { font-weight: 700; font-size: 13.5px; margin: 0; }
  .pop-pill {
    display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 999px;
    font-size: 11px; font-weight: 700; border: 1px solid rgba(255,255,255,0.14);
    background: rgba(255,255,255,0.06); font-variant-numeric: tabular-nums;
  }
  .pop-pill.pop-live { color: #ff8e8e; border-color: rgba(255,95,95,0.45); background: rgba(255,95,95,0.14); }
  .pop-pill.pop-warn { color: #ffd080; border-color: rgba(255,190,85,0.45); background: rgba(255,190,85,0.14); }
  .pop-list { display: grid; gap: 8px; }
  .pop-task {
    padding: 9px 10px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.12);
    background: rgba(255,255,255,0.04); display: grid; gap: 4px;
  }
  .pop-task.pop-done { border-color: rgba(70,210,130,0.4); background: rgba(70,210,130,0.08); }
  .pop-task.pop-locked { opacity: 0.52; }
  .pop-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; }
  .pop-muted { color: #a7b1c2; margin: 0; font-size: 12px; }
  .pop-btn {
    cursor: pointer; border: 1px solid rgba(255,255,255,0.18); background: rgba(255,255,255,0.08);
    color: #eef2f7; border-radius: 6px; padding: 5px 9px; font-size: 12px; font-weight: 600;
    display: inline-flex; align-items: center; gap: 5px;
  }
  .pop-btn:hover { background: rgba(255,255,255,0.14); }
  .pop-btn.pop-primary { background: #3b82f6; border-color: #3b82f6; color: #fff; }
`;

export function PopoutTaskChecklist({
  title,
  scenarios,
  completedFlags,
  sequential,
  unlockedStepIndex,
  isRecording,
  recordingElapsedSec,
  silentAlert,
  onSelectTask,
  onMarkBugMoment
}: PopoutTaskChecklistProps) {
  const [popWin, setPopWin] = useState<Window | null>(null);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [openError, setOpenError] = useState("");

  useEffect(() => {
    if (sequential && activeIndex > unlockedStepIndex) {
      setActiveIndex(unlockedStepIndex);
    }
  }, [sequential, unlockedStepIndex, activeIndex]);

  useEffect(() => {
    return () => {
      if (popWin && !popWin.closed) {
        try {
          popWin.close();
        } catch {
          // ignore
        }
      }
    };
  }, [popWin]);

  async function openPopout() {
    setOpenError("");
    if (popWin && !popWin.closed) {
      popWin.focus();
      return;
    }

    try {
      let win: Window | null = null;
      if (window.documentPictureInPicture?.requestWindow) {
        win = await window.documentPictureInPicture.requestWindow({ width: 380, height: 520 });
      } else {
        win = window.open(
          "",
          "foundry-testing-checklist",
          "width=380,height=520,menubar=no,toolbar=no,location=no,status=no"
        );
      }

      if (!win) {
        setOpenError("Popup was blocked by your browser. Allow popups for this tab and try again.");
        return;
      }

      win.document.title = `Tasks: ${title}`;
      win.document.head.innerHTML = `<style>${POPOUT_STYLES}</style>`;
      win.document.body.innerHTML = "";
      const mount = win.document.createElement("div");
      win.document.body.appendChild(mount);

      const handleClose = () => {
        setPopWin(null);
        setContainer(null);
      };
      win.addEventListener("pagehide", handleClose);
      win.addEventListener("unload", handleClose);

      setPopWin(win);
      setContainer(mount);
    } catch {
      setOpenError("Could not open floating task window in this browser.");
    }
  }

  function closePopout() {
    if (popWin && !popWin.closed) {
      popWin.close();
    }
    setPopWin(null);
    setContainer(null);
  }

  const maxSelectable = sequential ? Math.min(scenarios.length - 1, unlockedStepIndex) : scenarios.length - 1;

  return (
    <>
      <button
        type="button"
        className="button subtle small"
        onClick={() => (popWin && !popWin.closed ? closePopout() : void openPopout())}
      >
        <ArrowSquareOut size={14} aria-hidden="true" />
        {popWin && !popWin.closed ? "Close Floating Checklist" : "Pop Out Task List"}
      </button>
      {openError && (
        <span className="testing-muted" role="alert" style={{ fontSize: 12 }}>
          {openError}
        </span>
      )}
      {container &&
        createPortal(
          <div className="pop-shell">
            <div className="pop-head">
              <p className="pop-title">{title}</p>
              {isRecording ? (
                <span className="pop-pill pop-live">REC {formatDurationClock(recordingElapsedSec)}</span>
              ) : (
                <span className="pop-pill">Checklist</span>
              )}
            </div>

            {silentAlert && (
              <div className="pop-pill pop-warn" role="alert">
                <Warning size={13} aria-hidden="true" />
                Mic looks silent (20s+). Check mute.
              </div>
            )}

            <div className="pop-row">
              <button
                type="button"
                className="pop-btn pop-primary"
                onClick={() => {
                  const next = Math.min(maxSelectable, activeIndex + 1);
                  setActiveIndex(next);
                  onSelectTask(next);
                }}
                disabled={activeIndex >= maxSelectable}
              >
                Next Task
              </button>
              <button type="button" className="pop-btn" onClick={onMarkBugMoment}>
                <Flag size={12} aria-hidden="true" />
                Mark Bug Moment
              </button>
            </div>

            <div className="pop-list">
              {scenarios.map((sc, idx) => {
                const locked = sequential && idx > unlockedStepIndex;
                const done = completedFlags[idx];
                return (
                  <div
                    key={sc.id}
                    className={`pop-task ${done ? "pop-done" : ""} ${locked ? "pop-locked" : ""}`.trim()}
                  >
                    <div className="pop-row">
                      <strong>
                        {idx + 1}. {sc.title}
                      </strong>
                      {done ? (
                        <span className="pop-pill">
                          <Check size={11} aria-hidden="true" />
                          Done
                        </span>
                      ) : locked ? (
                        <span className="pop-pill">Locked</span>
                      ) : (
                        <button
                          type="button"
                          className="pop-btn"
                          onClick={() => {
                            setActiveIndex(idx);
                            onSelectTask(idx);
                          }}
                        >
                          Focus &amp; Stamp
                        </button>
                      )}
                    </div>
                    {!locked && <p className="pop-muted">{sc.instructions}</p>}
                  </div>
                );
              })}
            </div>
          </div>,
          container
        )}
    </>
  );
}
