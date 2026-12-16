import { useParams } from "react-router-dom";
import { ArrowLeft, Check, Clock, Flag, Warning } from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { ContentLoading, ErrorBox, PageHead } from "../components/ui";
import {
  formatCents,
  formatCountdown,
  formatDurationClock,
  formatTargetBadge
} from "../services/testing";
import { PopoutTaskChecklist } from "./PopoutTaskChecklist";
import { ScreenshotAnnotatorModal } from "./ScreenshotAnnotatorModal";
import { SessionRecorderBar } from "./SessionRecorderBar";
import { BrokenBuildModal } from "./workbench/BrokenBuildModal";
import { BugsPanel } from "./workbench/BugsPanel";
import { FinalSubmissionPanel } from "./workbench/FinalSubmissionPanel";
import { ProofEvidencePanel } from "./workbench/ProofEvidencePanel";
import { ScenariosPanel } from "./workbench/ScenariosPanel";
import { SubmittedReportView } from "./workbench/SubmittedReportView";
import { TargetAccessPanel } from "./workbench/TargetAccessPanel";
import { useClaimWorkbench } from "./workbench/useClaimWorkbench";
import "./testing.css";
import "../components/NextStepBar.css";

export function TestingClaimWorkbench() {
  const { claimId = "" } = useParams();
  const wb = useClaimWorkbench(claimId);

  if (wb.loading) {
    return (
      <PageFrame>
        <ContentLoading label="Loading claim workbench..." />
      </PageFrame>
    );
  }

  if (!wb.data) {
    return (
      <PageFrame>
        <div className="testing-root">
          <ErrorBox error={wb.error || "Claim not found."} retry={() => void wb.load()} />
          <Link className="text-link" to="/workspace/testing">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to My Tests
          </Link>
        </div>
      </PageFrame>
    );
  }

  const { claim, request, submission, crashes, canPenaltyFreeRelease, penaltyFreeEndsAt } = wb.data;

  return (
    <PageFrame>
      <div className="testing-root">
        <div className="testing-row-between">
          <Link className="text-link" to={`/testing/${request.id}`}>
            <ArrowLeft size={15} aria-hidden="true" />
            Back to Test Brief
          </Link>
          <div className="testing-row">
            <span className={`testing-bounty-pill ${claim.bountyCents > 0 ? "is-paid" : "is-free"}`}>
              {claim.bountyCents > 0 ? `${formatCents(claim.bountyCents)} Direct Pay` : "Free ($0)"}
            </span>
            <span className="testing-chip">{claim.status.replace(/_/g, " ")}</span>
          </div>
        </div>

        <PageHead
          eyebrow={`Claim Workbench · v${request.versionLabel} · ${formatTargetBadge(request)}`}
          title={request.title}
          actions={
            wb.isClaimed ? (
              <div className="testing-row">
                <span className="testing-chip is-info testing-num" role="status">
                  <Clock size={14} aria-hidden="true" />
                  {formatCountdown(claim.expiresAt, wb.nowMs)}
                </span>
                <PopoutTaskChecklist
                  title={request.title}
                  scenarios={request.scenarios}
                  completedFlags={wb.stepCompletionFlags}
                  sequential={wb.isSequential}
                  unlockedStepIndex={wb.unlockedStepIndex}
                  isRecording={wb.liveRecState.recording}
                  recordingElapsedSec={wb.liveRecState.elapsedSec}
                  silentAlert={wb.liveRecState.silentAlert}
                  onSelectTask={wb.handleFocusAndStampTask}
                  onMarkBugMoment={wb.addTimestampedBugDraft}
                />
                <button
                  type="button"
                  className="button subtle small"
                  disabled={wb.releasing}
                  onClick={() => void wb.handleRelease(false)}
                >
                  {canPenaltyFreeRelease ? "Release Slot (Penalty-Free)" : "Release Slot"}
                </button>
                <button
                  type="button"
                  className="button subtle small"
                  disabled={wb.releasing}
                  onClick={() => wb.setShowBrokenModal(true)}
                >
                  <Flag size={14} aria-hidden="true" />
                  Flag Broken Build
                </button>
              </div>
            ) : undefined
          }
        />

        <ErrorBox error={wb.error || wb.validationError} />

        {wb.isClaimed && (wb.draftRestored || wb.draftSavedAt) && (
          <div className="testing-row-between" style={{ fontSize: 12.5 }}>
            <span className="testing-chip is-success">
              <Check size={12} aria-hidden="true" />
              {wb.draftRestored ? "Restored unsent local draft" : "Draft auto-saved locally"}
            </span>
            {wb.draftSavedAt && (
              <span className="testing-muted">
                Crash-safe backup saved at {new Date(wb.draftSavedAt).toLocaleTimeString()}
              </span>
            )}
          </div>
        )}

        {wb.isClaimed && wb.deviceMismatch && (
          <div className="testing-banner is-error" role="alert">
            <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Warning size={16} aria-hidden="true" />
              {request.webDeviceTarget === "desktop"
                ? "Desktop Browser Required to Submit"
                : "Mobile Browser Required to Submit"}
            </strong>
            <p>{wb.deviceMismatch}</p>
          </div>
        )}

        {wb.isClaimed && wb.minRequiredSeconds > 0 && (
          <div className={`testing-banner ${wb.minTimeRemainingSec > 0 ? "is-warning" : "is-success"}`}>
            <div className="testing-row-between">
              <strong className="testing-num">
                {wb.minTimeRemainingSec > 0
                  ? `Minimum Testing Time: ${formatDurationClock(wb.elapsedSeconds)} / ${formatDurationClock(wb.minRequiredSeconds)} (${formatDurationClock(wb.minTimeRemainingSec)} left)`
                  : `Minimum Testing Time Met (${formatDurationClock(wb.elapsedSeconds)} elapsed)`}
              </strong>
              <span className="testing-muted">
                Submit unlocks once you spend at least {request.minTestMinutes} min on the build.
              </span>
            </div>
          </div>
        )}

        {wb.isClaimed && (
          <div className="testing-banner is-info">
            <div className="testing-row-between">
              <strong>
                {canPenaltyFreeRelease
                  ? `30-minute penalty-free release active (${formatCountdown(penaltyFreeEndsAt, wb.nowMs)})`
                  : "Penalty-free 30-minute window has ended"}
              </strong>
              <span className="testing-muted">
                Flagging a broken build is always penalty-free and helps pause broken builds automatically.
              </span>
            </div>
          </div>
        )}

        <TargetAccessPanel
          claim={claim}
          request={request}
          crashes={crashes}
          glintLaunch={wb.glintLaunch}
          glintLaunching={wb.glintLaunching}
          verifiedSeconds={wb.verifiedSeconds}
          minGlintSeconds={wb.minGlintSeconds}
          playtimeRatio={wb.playtimeRatio}
          onGlintLaunch={() => void wb.handleGlintLaunch()}
          onRefresh={() => void wb.load()}
          onCopyCredentials={credential => {
            void navigator.clipboard?.writeText(credential);
            wb.toast("Test credentials copied.");
          }}
        />

        {wb.isClaimed ? (
          <form className="testing-stack" onSubmit={event => void wb.handleSubmitReport(event)}>
            {/* Full-Session Direct-to-R2 Screen & Audio Recorder */}
            <SessionRecorderBar
              ref={wb.sessionRecorderRef}
              claimId={claim.id}
              requirement={request.recordingRequirement || "optional"}
              initialRecording={wb.sessionRecording}
              onRecordingChange={wb.setSessionRecording}
              onBusyChange={wb.setRecordingBusy}
              onLiveStateChange={wb.setLiveRecState}
              disabled={wb.submitting}
            />

            <ProofEvidencePanel
              targetKind={request.targetKind}
              mediaRequirementMet={wb.mediaRequirementMet}
              activeRecorder={wb.activeRecorder}
              setActiveRecorder={wb.setActiveRecorder}
              uploadingFiles={wb.uploadingFiles}
              attachedMedia={wb.attachedMedia}
              onFileInput={files => void wb.handleFileInput(files)}
              onPickAnnotateFile={file => wb.setAnnotatingFile({ file })}
              onUploadProofFile={wb.handleUploadProofFile}
              onRemoveProofMedia={wb.removeProofMedia}
            />

            <ScenariosPanel
              scenarios={request.scenarios}
              isSequential={wb.isSequential}
              unlockedStepIndex={wb.unlockedStepIndex}
              setUnlockedStepIndex={wb.setUnlockedStepIndex}
              scenarioDrafts={wb.scenarioDrafts}
              setScenarioDrafts={wb.setScenarioDrafts}
              stepCompletionFlags={wb.stepCompletionFlags}
              attachedMedia={wb.attachedMedia}
              uploadingTaskIndex={wb.uploadingTaskIndex}
              taskCardRefs={wb.taskCardRefs}
              sessionRecorderRef={wb.sessionRecorderRef}
              onTaskEvidenceUpload={(idx, files) => void wb.handleTaskEvidenceUpload(idx, files)}
            />

            <BugsPanel
              knownIssues={request.knownIssues}
              bugs={wb.bugs}
              setBugs={wb.setBugs}
              onAddTimestampedBugDraft={wb.addTimestampedBugDraft}
            />

            <FinalSubmissionPanel
              envInfo={wb.envInfo}
              webDeviceTarget={request.webDeviceTarget}
              submitting={wb.submitting}
              hasPendingProof={wb.hasPendingProof}
              deviceMismatch={wb.deviceMismatch}
              minTimeRemainingSec={wb.minTimeRemainingSec}
            />
          </form>
        ) : (
          <SubmittedReportView
            claim={claim}
            request={request}
            submission={submission}
            sessionRecording={wb.sessionRecording}
            nowMs={wb.nowMs}
            justSubmitted={wb.justSubmitted}
            nextStepsDismissed={wb.nextStepsDismissed}
            onDismissNextSteps={() => wb.setNextStepsDismissed(true)}
            isReviewed={wb.isReviewed}
            appealNote={wb.appealNote}
            setAppealNote={wb.setAppealNote}
            appealing={wb.appealing}
            onAppeal={event => void wb.handleAppeal(event)}
            stability={wb.stability}
            setStability={wb.setStability}
            clarity={wb.clarity}
            setClarity={wb.setClarity}
            fairness={wb.fairness}
            setFairness={wb.setFairness}
            creatorNote={wb.creatorNote}
            setCreatorNote={wb.setCreatorNote}
            ratingBusy={wb.ratingBusy}
            onRateCreator={event => void wb.handleRateCreator(event)}
          />
        )}

        {wb.annotatingFile && (
          <ScreenshotAnnotatorModal
            file={wb.annotatingFile.file}
            onCancel={() => wb.setAnnotatingFile(null)}
            onSave={annotated => void wb.handleSaveAnnotatedScreenshot(annotated)}
          />
        )}

        {wb.showBrokenModal && (
          <BrokenBuildModal
            brokenReason={wb.brokenReason}
            setBrokenReason={wb.setBrokenReason}
            releasing={wb.releasing}
            onConfirm={() => void wb.handleRelease(true)}
            onClose={() => wb.setShowBrokenModal(false)}
          />
        )}
      </div>
    </PageFrame>
  );
}
