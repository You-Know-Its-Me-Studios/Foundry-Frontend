import { LockSimple, SquaresFour } from "@/components/icons";
import { Empty } from "../../components/ui";
import type { ManageSubmissionsResponse, ManagedSubmissionItem } from "../../services/testing";
import { SubmissionReviewCard } from "./SubmissionReviewCard";

export interface SubmissionsListProps {
  request: ManageSubmissionsResponse["request"];
  items: ManagedSubmissionItem[];
  viewMode: "tester" | "matrix";
  onViewModeChange: (mode: "tester" | "matrix") => void;
  selectedHubId: string;
  ratings: Record<string, number>;
  notes: Record<string, string>;
  actionBusy: string | null;
  onUpdateTesterList: (
    testerId: string,
    testerHandle: string,
    action: "bench" | "block" | "remove"
  ) => Promise<void>;
  onPromoteKnownIssue: (summary: string) => Promise<void>;
  onExportKanban: (submissionId: string, bugId: string) => Promise<void>;
  onRatingChange: (submissionId: string, next: number) => void;
  onNoteChange: (submissionId: string, next: string) => void;
  onPayAndUnlock: (item: ManagedSubmissionItem) => Promise<void>;
  onOpenRefuseModal: (item: ManagedSubmissionItem) => void;
  onApproveFree: (item: ManagedSubmissionItem) => Promise<void>;
  onOpenRejectModal: (item: ManagedSubmissionItem) => void;
}

export function SubmissionsList({
  request,
  items,
  viewMode,
  onViewModeChange,
  selectedHubId,
  ratings,
  notes,
  actionBusy,
  onUpdateTesterList,
  onPromoteKnownIssue,
  onExportKanban,
  onRatingChange,
  onNoteChange,
  onPayAndUnlock,
  onOpenRefuseModal,
  onApproveFree,
  onOpenRejectModal
}: SubmissionsListProps) {
  return (
    <section className="testing-stack" aria-labelledby="manage-submissions-heading">
      <div className="testing-row-between">
        <h2 id="manage-submissions-heading">Tester Submissions ({items.length})</h2>
        {items.length > 0 && (
          <div className="testing-pills" role="group" aria-label="Submissions layout">
            <button
              type="button"
              className="testing-pill"
              aria-pressed={viewMode === "tester"}
              onClick={() => onViewModeChange("tester")}
            >
              By Tester
            </button>
            <button
              type="button"
              className="testing-pill"
              aria-pressed={viewMode === "matrix"}
              onClick={() => onViewModeChange("matrix")}
            >
              <SquaresFour size={13} aria-hidden="true" />
              By Task Matrix
            </button>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <Empty
          icon="files"
          title="No submissions yet"
          body="Once testers claim slots and submit Proof-of-Work reports, they appear here for review."
        />
      ) : viewMode === "matrix" ? (
        <div className="testing-stack" aria-label="Side-by-side task matrix">
          {request.scenarios.map((scenario, scIdx) => {
            const unlockedEntries = items
              .map(item => ({
                item,
                result: item.scenarioResults.find(r => r.scenarioId === scenario.id)
              }))
              .filter(entry => Boolean(entry.result));
            const readable = unlockedEntries.filter(
              e => e.result && !e.result.locked && !e.result.skipped
            );
            const passCount = readable.filter(e => e.result?.verdict === "pass").length;
            const failCount = readable.filter(e => e.result?.verdict === "fail").length;
            const blockedCount = readable.filter(e => e.result?.verdict === "blocked").length;
            const ratingVals = readable
              .map(e => e.result?.rating)
              .filter((v): v is number => typeof v === "number");
            const avgRating = ratingVals.length
              ? (ratingVals.reduce((s, n) => s + n, 0) / ratingVals.length).toFixed(2)
              : null;
            const yesCount = readable.filter(e => e.result?.yesNo === true).length;
            const noCount = readable.filter(e => e.result?.yesNo === false).length;

            return (
              <article key={scenario.id} className="testing-panel testing-stack-sm">
                <div className="testing-row-between">
                  <div>
                    <strong>
                      Task {scIdx + 1}: {scenario.title}
                    </strong>
                    <p className="testing-muted">{scenario.instructions}</p>
                  </div>
                  <div className="testing-row">
                    {scenario.responseType === "verdict" && readable.length > 0 && (
                      <>
                        <span className="testing-chip is-success testing-num">
                          Pass {Math.round((passCount / readable.length) * 100)}% ({passCount})
                        </span>
                        <span className="testing-chip is-error testing-num">
                          Fail {Math.round((failCount / readable.length) * 100)}% ({failCount})
                        </span>
                        <span className="testing-chip is-warning testing-num">
                          Blocked {Math.round((blockedCount / readable.length) * 100)}% ({blockedCount})
                        </span>
                      </>
                    )}
                    {scenario.responseType === "rating" && avgRating && (
                      <span className="testing-chip is-info testing-num">
                        Avg {avgRating} / 5* ({ratingVals.length})
                      </span>
                    )}
                    {scenario.responseType === "yes_no" && readable.length > 0 && (
                      <>
                        <span className="testing-chip is-success testing-num">
                          Yes {Math.round((yesCount / readable.length) * 100)}% ({yesCount})
                        </span>
                        <span className="testing-chip is-error testing-num">
                          No {Math.round((noCount / readable.length) * 100)}% ({noCount})
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="testing-matrix-grid">
                  {unlockedEntries.map(({ item, result }) => (
                    <div
                      key={`${scenario.id}-${item.id}`}
                      className={result?.locked ? "testing-locked-card" : "testing-subpanel"}
                    >
                      <div className="testing-row-between">
                        <strong>@{item.tester.handle}</strong>
                        {result?.locked ? (
                          <span className="testing-chip">
                            <LockSimple size={11} aria-hidden="true" />
                            Locked
                          </span>
                        ) : result?.skipped ? (
                          <span className="testing-chip">SKIPPED</span>
                        ) : result?.verdict ? (
                          <span
                            className={`testing-chip ${
                              result.verdict === "pass"
                                ? "is-success"
                                : result.verdict === "fail"
                                  ? "is-error"
                                  : "is-warning"
                            }`}
                          >
                            {result.verdict.toUpperCase()}
                          </span>
                        ) : typeof result?.rating === "number" ? (
                          <span className="testing-chip is-info">{result.rating}/5*</span>
                        ) : typeof result?.yesNo === "boolean" ? (
                          <span className={`testing-chip ${result.yesNo ? "is-success" : "is-error"}`}>
                            {result.yesNo ? "YES" : "NO"}
                          </span>
                        ) : null}
                      </div>
                      {result?.locked ? (
                        <p className="testing-muted" style={{ fontSize: 12 }}>
                          Pay to unlock this tester&apos;s answer.
                        </p>
                      ) : !result?.skipped ? (
                        <p className="testing-muted" style={{ whiteSpace: "pre-wrap" }}>
                          {result?.note}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        items.map(item => (
          <SubmissionReviewCard
            key={item.id}
            request={request}
            item={item}
            selectedHubId={selectedHubId}
            chosenRating={ratings[item.id] ?? 5}
            chosenNote={notes[item.id] ?? ""}
            actionBusy={actionBusy}
            onUpdateTesterList={onUpdateTesterList}
            onPromoteKnownIssue={onPromoteKnownIssue}
            onExportKanban={onExportKanban}
            onRatingChange={next => onRatingChange(item.id, next)}
            onNoteChange={next => onNoteChange(item.id, next)}
            onPayAndUnlock={onPayAndUnlock}
            onOpenRefuseModal={onOpenRefuseModal}
            onApproveFree={onApproveFree}
            onOpenRejectModal={onOpenRejectModal}
          />
        ))
      )}
    </section>
  );
}
