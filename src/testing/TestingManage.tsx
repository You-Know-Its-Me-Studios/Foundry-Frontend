import {
  ArrowLeft,
  ArrowSquareOut,
  Copy,
  DownloadSimple,
  Warning
} from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { AssetActionRail, AssetEditorShell } from "../components/AssetActionRail";
import { ContentLoading, ErrorBox, PageHead } from "../components/ui";
import { formatCents, formatTargetBadge } from "../services/testing";
import { RequestStatusBadge } from "./shared";
import { ManageModals } from "./manage/ManageModals";
import { ManageOverviewPanels } from "./manage/ManageOverviewPanels";
import { SubmissionsList } from "./manage/SubmissionsList";
import { useTestingManage } from "./manage/useTestingManage";
import "./testing.css";

export function TestingManage() {
  const {
    data,
    inviteCodes,
    selectedHubId,
    loading,
    error,
    checkoutNotice,
    ratings,
    notes,
    actionBusy,
    viewMode,
    setViewMode,
    rejectTarget,
    setRejectTarget,
    rejectReason,
    setRejectReason,
    rejectNote,
    setRejectNote,
    refuseTarget,
    setRefuseTarget,
    refuseAckChecked,
    setRefuseAckChecked,
    refuseNote,
    setRefuseNote,
    showCloseModal,
    setShowCloseModal,
    load,
    handleApproveFree,
    handlePayAndUnlock,
    handleUpdateTesterList,
    handlePromoteKnownIssue,
    handleExportCsv,
    handleExportMarkdown,
    handleRefusePaymentConfirm,
    handleRejectConfirm,
    handleExportKanban,
    handleResume,
    handleClose,
    handleGenerateInviteCodes,
    handleUploadReplacementBuild,
    handleCopyInviteCode,
    setRatingFor,
    setNoteFor,
    openRefuseModal,
    openRejectModal
  } = useTestingManage();

  if (loading) {
    return (
      <PageFrame>
        <ContentLoading label="Loading creator review desk..." />
      </PageFrame>
    );
  }

  if (!data) {
    return (
      <PageFrame>
        <div className="testing-root">
          <ErrorBox error={error || "Manage view unavailable."} retry={() => void load()} />
          <Link className="text-link" to="/workspace/testing">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to My Tests
          </Link>
        </div>
      </PageFrame>
    );
  }

  const { request, items, paidTestingBanned } = data;
  const isPaid = request.bountyPerTesterCents > 0;
  const canClose = ["open", "paused_broken_build", "draft"].includes(request.status);
  const awaitingCount = items.filter(i => i.claim.status === "submitted").length;
  const paidCount = items.filter(i => i.paymentStatus === "paid").length;
  const totalPaidCents = items
    .filter(i => i.paymentStatus === "paid")
    .reduce((sum, i) => sum + (i.paidAmountCents ?? i.claim.bountyCents), 0);

  const testingRail = (
    <AssetActionRail
      eyebrow={`Playtest · v${request.versionLabel}`}
      ariaLabel="Playtest summary and actions"
      status={<RequestStatusBadge status={request.status} />}
      summary={[
        { label: "Target", value: formatTargetBadge(request) },
        {
          label: "Bounty",
          value: isPaid ? `${formatCents(request.bountyPerTesterCents, true)} / report` : "Free"
        },
        {
          label: "Slots",
          value: `${request.completedSlots}/${request.totalSlots} done · ${request.openSlots} open`
        },
        {
          label: isPaid ? "Awaiting Payment" : "Awaiting Review",
          value: String(awaitingCount)
        },
        ...(isPaid
          ? [{ label: `Paid (${paidCount})`, value: formatCents(totalPaidCents) }]
          : [])
      ]}
      actions={
        <>
          {request.status === "draft" && (request.draftOnly || !request.buildFileId) && (
            <Link className="button" to={`/testing/new?draft=${encodeURIComponent(request.id)}`}>
              Continue Editing Draft
            </Link>
          )}
          {request.status === "paused_broken_build" && (
            <button
              type="button"
              className="button"
              disabled={actionBusy === "resume"}
              onClick={() => void handleResume()}
            >
              {actionBusy === "resume" ? "Resuming..." : "Resume Paused Build"}
            </button>
          )}
          <Link className="button subtle" to={`/testing/new?clone=${encodeURIComponent(request.id)}`}>
            <Copy size={14} aria-hidden="true" />
            Clone for New Version
          </Link>
          <Link className="button subtle" to={`/testing/${request.id}`}>
            Public Listing
            <ArrowSquareOut size={14} aria-hidden="true" />
          </Link>
          {items.length > 0 && (
            <div className="asset-rail-actions-row">
              <button type="button" className="button subtle small" onClick={handleExportCsv}>
                <DownloadSimple size={14} aria-hidden="true" />
                Export CSV
              </button>
              <button type="button" className="button subtle small" onClick={handleExportMarkdown}>
                <DownloadSimple size={14} aria-hidden="true" />
                Export Markdown
              </button>
            </div>
          )}
        </>
      }
      footerActions={
        canClose ? (
          <button
            type="button"
            className="asset-rail-footer-link is-danger"
            disabled={Boolean(actionBusy)}
            onClick={() => setShowCloseModal(true)}
          >
            Close Request
          </button>
        ) : undefined
      }
    />
  );

  return (
    <PageFrame>
      <div className="testing-root">
        <Link className="text-link" to="/workspace/testing">
          <ArrowLeft size={15} aria-hidden="true" />
          Back to My Tests
        </Link>

        <PageHead
          eyebrow={`Creator Review Desk · v${request.versionLabel}`}
          title={request.title}
        />

        <AssetEditorShell rail={testingRail}>
          <ErrorBox error={error} />

          {checkoutNotice && (
            <div className="testing-banner is-warning" role="status">
              <strong>Checkout Incomplete</strong>
              <p>{checkoutNotice}</p>
            </div>
          )}

          {paidTestingBanned && (
            <div className="testing-banner is-error" role="alert">
              <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Warning size={16} aria-hidden="true" />
                Paid Testing Permanently Disabled on Your Account
              </strong>
              <p>
                Under the One-Strike Rule, your account is permanently banned from creating paid tests. Open paid requests have been closed.
              </p>
            </div>
          )}

          {/* Broken build auto-pause banner */}
          {request.status === "paused_broken_build" && (
            <section className="testing-banner is-error" role="alert">
              <div>
                <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Warning size={16} aria-hidden="true" />
                  Request Paused: Broken Build Circuit Breaker ({request.brokenFlagsCount} Flags)
                </strong>
                <p>
                  Two or more independent testers flagged this build as broken. Fix the hosted build or upload a replacement binary, then resume from the action panel to reopen claims.
                </p>
              </div>
            </section>
          )}

          <ManageOverviewPanels
            request={request}
            isPaid={isPaid}
            awaitingCount={awaitingCount}
            paidCount={paidCount}
            totalPaidCents={totalPaidCents}
            inviteCodes={inviteCodes}
            actionBusy={actionBusy}
            onUploadReplacementBuild={handleUploadReplacementBuild}
            onGenerateInviteCodes={handleGenerateInviteCodes}
            onCopyInviteCode={handleCopyInviteCode}
          />

          <SubmissionsList
            request={request}
            items={items}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            selectedHubId={selectedHubId}
            ratings={ratings}
            notes={notes}
            actionBusy={actionBusy}
            onUpdateTesterList={handleUpdateTesterList}
            onPromoteKnownIssue={handlePromoteKnownIssue}
            onExportKanban={handleExportKanban}
            onRatingChange={setRatingFor}
            onNoteChange={setNoteFor}
            onPayAndUnlock={handlePayAndUnlock}
            onOpenRefuseModal={openRefuseModal}
            onApproveFree={handleApproveFree}
            onOpenRejectModal={openRejectModal}
          />
        </AssetEditorShell>

        <ManageModals
          isPaid={isPaid}
          actionBusy={actionBusy}
          refuseTarget={refuseTarget}
          refuseAckChecked={refuseAckChecked}
          refuseNote={refuseNote}
          onCloseRefuse={() => setRefuseTarget(null)}
          onRefuseAckChange={setRefuseAckChecked}
          onRefuseNoteChange={setRefuseNote}
          onConfirmRefuse={handleRefusePaymentConfirm}
          rejectTarget={rejectTarget}
          rejectReason={rejectReason}
          rejectNote={rejectNote}
          onCloseReject={() => setRejectTarget(null)}
          onRejectReasonChange={setRejectReason}
          onRejectNoteChange={setRejectNote}
          onConfirmReject={handleRejectConfirm}
          showCloseModal={showCloseModal}
          onCloseRequestModal={() => setShowCloseModal(false)}
          onConfirmClose={handleClose}
        />
      </div>
    </PageFrame>
  );
}
