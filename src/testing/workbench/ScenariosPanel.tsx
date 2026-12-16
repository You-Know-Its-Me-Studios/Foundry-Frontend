import type { RefObject } from "react";
import { Check, LockSimple } from "@/components/icons";
import {
  SCENARIO_EVIDENCE_TYPE_LABELS,
  TESTING_LIMITS,
  type ClaimWorkbenchResponse,
  type ScenarioVerdict
} from "../../services/testing";
import type { SessionRecorderHandle } from "../SessionRecorderBar";
import { StarRatingInput } from "../shared";
import type { AttachedProof, ScenarioDraftState } from "./draft";

interface ScenariosPanelProps {
  scenarios: ClaimWorkbenchResponse["request"]["scenarios"];
  isSequential: boolean;
  unlockedStepIndex: number;
  setUnlockedStepIndex: (nextIdx: number) => void;
  scenarioDrafts: ScenarioDraftState[];
  setScenarioDrafts: React.Dispatch<React.SetStateAction<ScenarioDraftState[]>>;
  stepCompletionFlags: boolean[];
  attachedMedia: AttachedProof[];
  uploadingTaskIndex: number | null;
  taskCardRefs: RefObject<Record<number, HTMLDivElement | null>>;
  sessionRecorderRef: RefObject<SessionRecorderHandle | null>;
  onTaskEvidenceUpload: (taskIdx: number, files: FileList | null) => void;
}

export function ScenariosPanel({
  scenarios,
  isSequential,
  unlockedStepIndex,
  setUnlockedStepIndex,
  scenarioDrafts,
  setScenarioDrafts,
  stepCompletionFlags,
  attachedMedia,
  uploadingTaskIndex,
  taskCardRefs,
  sessionRecorderRef,
  onTaskEvidenceUpload
}: ScenariosPanelProps) {
  return (
    <section className="testing-panel" aria-labelledby="workbench-scenarios-heading">
      <div className="testing-row-between">
        <div>
          <h2 id="workbench-scenarios-heading">
            3. Curated Task Results ({scenarios.length})
          </h2>
          <p className="testing-muted">
            {isSequential
              ? `Sequential Blind-Step Mode: complete step ${Math.min(unlockedStepIndex + 1, scenarios.length)} of ${scenarios.length} to reveal the next task without spoilers.`
              : "Complete every required task using its requested format and character floor. Do not pad responses or copy-paste task instructions."}
          </p>
        </div>
        {isSequential && (
          <span className="testing-chip is-info testing-num">
            Step {Math.min(unlockedStepIndex + 1, scenarios.length)} /{" "}
            {scenarios.length}
          </span>
        )}
      </div>

      <div className="testing-stack-sm">
        {scenarios.map((scenario, idx) => {
          const lockedStep = isSequential && idx > unlockedStepIndex;
          if (lockedStep) {
            return (
              <div key={scenario.id} className="testing-locked-card" aria-label={`Locked step ${idx + 1}`}>
                <div className="testing-row-between">
                  <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <LockSimple size={14} aria-hidden="true" />
                    Step {idx + 1} locked until previous task is complete
                  </strong>
                  <span className="testing-chip">Blind-Step Mode</span>
                </div>
              </div>
            );
          }
          const draft = scenarioDrafts[idx] || {
            scenarioId: scenario.id,
            verdict: "pass" as ScenarioVerdict,
            rating: 4,
            yesNo: null,
            skipped: false,
            note: "",
            evidenceMediaIds: []
          };
          const count = draft.note.trim().length;
          const minChars = scenario.minChars || TESTING_LIMITS.minScenarioNoteChars;
          const isOver = Boolean(scenario.maxChars && count > scenario.maxChars);
          const isValid = count >= minChars && !isOver;
          const stepComplete = stepCompletionFlags[idx];
          const taskMedia = draft.evidenceMediaIds
            .map(id => attachedMedia.find(m => m.id === id))
            .filter((item): item is AttachedProof => Boolean(item));

          return (
            <div
              key={scenario.id}
              ref={el => {
                taskCardRefs.current[idx] = el;
              }}
              className="testing-subpanel"
            >
              <div className="testing-row-between">
                <div className="testing-stack-sm" style={{ gap: 4 }}>
                  <div className="testing-row" style={{ gap: 6 }}>
                    <strong>
                      {idx + 1}. {scenario.title}
                    </strong>
                    <span className={`testing-chip ${scenario.required ? "is-info" : ""}`}>
                      {scenario.required ? "Required" : "Optional"}
                    </span>
                    {scenario.evidenceType !== "none" && (
                      <span className="testing-chip is-warning">
                        {SCENARIO_EVIDENCE_TYPE_LABELS[scenario.evidenceType]}
                      </span>
                    )}
                  </div>
                  <p className="testing-muted">{scenario.instructions}</p>
                  {scenario.expectedOutcome && (
                    <p className="testing-muted">
                      <strong>Check for:</strong> {scenario.expectedOutcome}
                    </p>
                  )}
                </div>

                {!scenario.required && (
                  <label className="testing-task-toggle">
                    <input
                      type="checkbox"
                      checked={draft.skipped}
                      onChange={e =>
                        setScenarioDrafts(prev =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, skipped: e.target.checked } : item
                          )
                        )
                      }
                    />
                    <span>Skip optional task</span>
                  </label>
                )}
              </div>

              {!draft.skipped && (
                <>
                  <div className="testing-row-between">
                    {scenario.responseType === "verdict" && (
                      <div
                        className="testing-outcome-group"
                        role="group"
                        aria-label={`Verdict for ${scenario.title}`}
                      >
                        {(["pass", "fail", "blocked"] as const).map(verdict => (
                          <button
                            key={verdict}
                            type="button"
                            className={`testing-outcome-btn is-${verdict}`}
                            aria-pressed={draft.verdict === verdict}
                            onClick={() =>
                              setScenarioDrafts(prev =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, verdict } : item
                                )
                              )
                            }
                          >
                            {verdict === "pass"
                              ? "Pass"
                              : verdict === "fail"
                                ? "Fail"
                                : "Blocked"}
                          </button>
                        ))}
                      </div>
                    )}

                    {scenario.responseType === "rating" && (
                      <div className="testing-row">
                        <span className="testing-muted">Rating (1-5):</span>
                        <StarRatingInput
                          label={`Rating for ${scenario.title}`}
                          value={draft.rating}
                          onChange={next =>
                            setScenarioDrafts(prev =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, rating: next } : item
                              )
                            )
                          }
                        />
                      </div>
                    )}

                    {scenario.responseType === "yes_no" && (
                      <div
                        className="testing-outcome-group"
                        role="group"
                        aria-label={`Yes or No for ${scenario.title}`}
                      >
                        <button
                          type="button"
                          className="testing-outcome-btn is-pass"
                          aria-pressed={draft.yesNo === true}
                          onClick={() =>
                            setScenarioDrafts(prev =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, yesNo: true } : item
                              )
                            )
                          }
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          className="testing-outcome-btn is-fail"
                          aria-pressed={draft.yesNo === false}
                          onClick={() =>
                            setScenarioDrafts(prev =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, yesNo: false } : item
                              )
                            )
                          }
                        >
                          No
                        </button>
                      </div>
                    )}
                  </div>

                  <textarea
                    rows={3}
                    aria-label={`Task ${idx + 1} notes`}
                    value={draft.note}
                    onFocus={() => {
                      sessionRecorderRef.current?.stampChapter(
                        `Task ${idx + 1}: ${scenario.title}`,
                        "task",
                        scenario.id
                      );
                    }}
                    onChange={e =>
                      setScenarioDrafts(prev =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, note: e.target.value } : item
                        )
                      )
                    }
                    placeholder={`Report exact behavior observed (min ${minChars} characters${scenario.maxChars ? `, max ${scenario.maxChars}` : ""})...`}
                  />

                  <div className="testing-row-between">
                    <span
                      className={`testing-char-meter ${
                        isOver ? "is-over" : isValid ? "is-valid" : "is-short"
                      }`}
                    >
                      {count} / {minChars} min characters
                      {scenario.maxChars ? ` (max ${scenario.maxChars})` : ""}
                    </span>

                    {scenario.evidenceType !== "none" && (
                      <label className="button subtle small" style={{ cursor: "pointer" }}>
                        <span>
                          {uploadingTaskIndex === idx
                            ? "Uploading..."
                            : scenario.evidenceType === "screenshot"
                              ? "Attach Task Screenshot"
                              : "Attach Task Clip"}
                        </span>
                        <input
                          type="file"
                          accept={
                            scenario.evidenceType === "screenshot"
                              ? "image/png,image/jpeg,image/webp,image/gif"
                              : "video/webm,video/mp4,audio/webm"
                          }
                          disabled={uploadingTaskIndex !== null}
                          onChange={e => {
                            onTaskEvidenceUpload(idx, e.target.files);
                            e.target.value = "";
                          }}
                          style={{ display: "none" }}
                        />
                      </label>
                    )}
                  </div>

                  {taskMedia.length > 0 && (
                    <div className="testing-row">
                      {taskMedia.map(m => (
                        <span key={m.id} className="testing-chip is-success">
                          <Check size={12} aria-hidden="true" />
                          {m.name}
                        </span>
                      ))}
                    </div>
                  )}

                  {isSequential && idx === unlockedStepIndex && idx < scenarios.length - 1 && (
                    <div className="testing-row">
                      <button
                        type="button"
                        className="button small"
                        disabled={!stepComplete}
                        onClick={() => {
                          const nextIdx = idx + 1;
                          setUnlockedStepIndex(nextIdx);
                          const nextSc = scenarios[nextIdx];
                          if (nextSc) {
                            sessionRecorderRef.current?.stampChapter(
                              `Task ${nextIdx + 1}: ${nextSc.title}`,
                              "task",
                              nextSc.id
                            );
                          }
                        }}
                      >
                        <Check size={14} aria-hidden="true" />
                        Complete Step {idx + 1} &amp; Reveal Step {idx + 2}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
