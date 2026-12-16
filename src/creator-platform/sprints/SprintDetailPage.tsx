import { CreatorShell } from "../CreatorShell";
import { SprintContentSections } from "./SprintContentSections";
import { SprintDetailHero } from "./SprintDetailHero";
import { SprintRightRail } from "./SprintRightRail";
import { useSprintDetail } from "./useSprintDetail";

export function MicroSprintDetailPage() {
  const vm = useSprintDetail();
  const { detail, sprint } = vm;

  return (
    <CreatorShell surface="sprints" register="editorial">
      <div className="cp-container ms-page">
        {vm.error && <div className="cp-error">{vm.error}</div>}
        {vm.notice && <div className="cp-notice">{vm.notice}</div>}
        {!detail || !sprint ? (
          <p className="cp-muted">Loading micro-sprint…</p>
        ) : (
          <div className="ms-detail-shell" data-mobile-tab={vm.mobileTab}>
            {/* Left Desktop Column (uses display: contents on mobile for exact ordering) */}
            <div className="ms-detail-left">
              <SprintDetailHero
                detail={detail}
                isShipped={Boolean(vm.isShipped)}
                countdown={vm.countdown}
                logsByDay={vm.logsByDay}
                milestonesByDay={vm.milestonesByDay}
                showStudio={vm.showStudio}
                onToggleStudio={() => vm.setShowStudio((v) => !v)}
                onJumpToDayLog={vm.jumpToDayLog}
                logForm={vm.logForm}
                setLogForm={vm.setLogForm}
                voteForm={vm.voteForm}
                setVoteForm={vm.setVoteForm}
                deliverableUrlInput={vm.deliverableUrlInput}
                setDeliverableUrlInput={vm.setDeliverableUrlInput}
                onPostLog={vm.handlePostLog}
                onCreateVote={vm.handleCreateVote}
                onUnlockBuild={vm.handleUnlockBuild}
              />

              {/* Mobile 3-Tab Switcher (hidden on desktop) */}
              <nav className="ms-mobile-tabs" role="tablist" aria-label="Sprint sections">
                <button
                  type="button"
                  role="tab"
                  aria-selected={vm.mobileTab === "logs"}
                  className={`ms-mobile-tab ${vm.mobileTab === "logs" ? "is-active" : ""}`}
                  onClick={() => vm.setMobileTab("logs")}
                >
                  Build Logs ({detail.logs.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={vm.mobileTab === "vote"}
                  className={`ms-mobile-tab ${vm.mobileTab === "vote" ? "is-active" : ""}`}
                  onClick={() => vm.setMobileTab("vote")}
                >
                  Today&apos;s Vote
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={vm.mobileTab === "milestones"}
                  className={`ms-mobile-tab ${vm.mobileTab === "milestones" ? "is-active" : ""}`}
                  onClick={() => vm.setMobileTab("milestones")}
                >
                  Milestones ({vm.milestonesDone}/{sprint.milestones.length})
                </button>
              </nav>

              <SprintContentSections
                detail={detail}
                isShipped={Boolean(vm.isShipped)}
                milestonesDone={vm.milestonesDone}
                hasFreeRsvpTier={vm.hasFreeRsvpTier}
                logsByDay={vm.logsByDay}
                milestoneIndexByTitle={vm.milestoneIndexByTitle}
                onToggleMilestone={vm.handleToggleMilestone}
              />
            </div>

            {/* Right Desktop Rail (displays as contents on mobile for exact ordering) */}
            <SprintRightRail
              detail={detail}
              signedIn={vm.signedIn}
              isShipped={Boolean(vm.isShipped)}
              countdown={vm.countdown}
              fundedPct={vm.fundedPct}
              hasFreeRsvpTier={vm.hasFreeRsvpTier}
              selectedTier={vm.selectedTier}
              setSelectedTier={vm.setSelectedTier}
              onBack={vm.handleBack}
              voteTab={vm.voteTab}
              setVoteTab={vm.setVoteTab}
              voteCloseDelta={vm.voteCloseDelta}
              onBallot={vm.handleBallot}
            />
          </div>
        )}
      </div>
    </CreatorShell>
  );
}
